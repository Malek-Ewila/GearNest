import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadGuardedTestEnv } from "./test-env";
import { assertProductionBuildExists, startTestServer } from "./test-server";

const ZAP_IMAGE = "ghcr.io/zaproxy/zaproxy:stable";

function writeSummary(summary: Record<string, unknown>) {
  mkdirSync("reports/zap", { recursive: true });
  writeFileSync("reports/zap/summary.json", JSON.stringify(summary, null, 2), "utf8");
}

function dockerAvailable() {
  try {
    return spawnSync("docker", ["version", "--format", "{{.Server.Version}}"], { encoding: "utf8" }).status === 0;
  } catch {
    return false;
  }
}

function imageExists() {
  return spawnSync("docker", ["image", "inspect", ZAP_IMAGE], { stdio: "ignore" }).status === 0;
}

type ZapAlert = { riskcode?: string; alert?: string; name?: string; confidence?: string; count?: number | string };

function summarizeAlerts(reportPath: string) {
  if (!existsSync(reportPath)) return null;
  const report = JSON.parse(readFileSync(reportPath, "utf8")) as {
    site?: Array<{ alerts?: ZapAlert[] }>;
  };
  const alerts = (report.site ?? []).flatMap((site) => site.alerts ?? []);
  const byRisk: Record<string, number> = { high: 0, medium: 0, low: 0, informational: 0, unknown: 0 };
  for (const alert of alerts) {
    const risk = alert.riskcode === "3" ? "high" : alert.riskcode === "2" ? "medium" : alert.riskcode === "1" ? "low" : alert.riskcode === "0" ? "informational" : "unknown";
    byRisk[risk] += 1;
  }
  return {
    total: alerts.length,
    byRisk,
    alerts: alerts.map((alert) => ({
      name: alert.name ?? alert.alert ?? "unknown",
      risk: alert.riskcode ?? null,
      confidence: alert.confidence ?? null,
    })),
  };
}

async function main() {
  loadGuardedTestEnv();
  const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100";
  const parsedBase = new URL(baseURL);
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsedBase.hostname)) {
    throw new Error("ZAP target must be the local test application.");
  }
  const port = Number(parsedBase.port || "3100");

  if (!dockerAvailable()) {
    const reason = "Docker CLI/daemon is not available; OWASP ZAP Docker scan was skipped.";
    writeSummary({ status: "unavailable", reason });
    console.error(`UNAVAILABLE: ${reason}`);
    process.exitCode = 2;
    return;
  }

  try {
    assertProductionBuildExists();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    writeSummary({ status: "unavailable", reason });
    console.error(`UNAVAILABLE: ${reason}`);
    process.exitCode = 2;
    return;
  }

  if (!imageExists()) {
    console.log(`Pulling OWASP ZAP image ${ZAP_IMAGE} (one-time download)...`);
    const pull = spawnSync("docker", ["pull", ZAP_IMAGE], { encoding: "utf8", timeout: 600_000 });
    if (pull.status !== 0) {
      const reason = `Could not pull ${ZAP_IMAGE}. Docker output was omitted to avoid noise; check network/registry access.`;
      writeSummary({ status: "unavailable", reason });
      console.error(`UNAVAILABLE: ${reason}`);
      process.exitCode = 2;
      return;
    }
  }

  const gates = JSON.parse(readFileSync("quality-gates.json", "utf8")) as {
    zap: { required?: boolean; maxHigh: number; maxMedium: number | null };
  };
  mkdirSync("reports/zap", { recursive: true });
  const reportDir = resolve("reports/zap");

  const server = await startTestServer({ port, logPath: "reports/zap/server.log" });
  let runStatus: number | null = null;
  let runError = "";
  try {
    // ZAP baseline performs passive scanning only (spider + passive rules),
    // never active attacks, and targets only the local app through the Docker host gateway.
    const containerTarget = `http://host.docker.internal:${port}`;
    const args = [
      "run",
      "--rm",
      "-v",
      `${reportDir}:/zap/wrk:rw`,
      ZAP_IMAGE,
      "zap-baseline.py",
      "-t",
      containerTarget,
      "-r",
      "zap-baseline.html",
      "-J",
      "zap-baseline.json",
      "-w",
      "zap-baseline.md",
      "-I",
    ];
    const result = spawnSync("docker", args, { encoding: "utf8", timeout: 300_000 });
    runStatus = result.status;
    if (result.error) runError = result.error.message;
    else if (result.stderr) runError = result.stderr.slice(-1000);
  } finally {
    await server.stop();
  }

  const alertSummary = summarizeAlerts(resolve("reports/zap/zap-baseline.json"));
  if (!alertSummary || runStatus === null) {
    const summary = {
      status: "error",
      required: gates.zap.required !== false,
      target: baseURL,
      scanType: "passive-baseline-only",
      limitation:
        "ZAP baseline is an unauthenticated passive scan. It cannot find authenticated-only issues, business-logic flaws, or active injection vulnerabilities, and a clean result does not prove the app is secure.",
      error: runError || `ZAP container exited with code ${runStatus}`,
    };
    writeSummary(summary);
    console.error("ZAP scan did not produce a JSON report. See reports/zap/ for output if present.");
    process.exitCode = 2;
    return;
  }

  const high = alertSummary.byRisk.high;
  const medium = alertSummary.byRisk.medium;
  const gatePassed =
    high <= gates.zap.maxHigh && (gates.zap.maxMedium === null || medium <= gates.zap.maxMedium);
  const summary = {
    status: gatePassed ? "passed" : "failed",
    required: gates.zap.required !== false,
    target: baseURL,
    scanType: "passive-baseline-only",
    limitation:
      "ZAP baseline is an unauthenticated passive scan. It cannot find authenticated-only issues, business-logic flaws, or active injection vulnerabilities, and a clean result does not prove the app is secure. No active scan was run and no external targets were contacted.",
    thresholds: { maxHigh: gates.zap.maxHigh, maxMedium: gates.zap.maxMedium },
    alerts: alertSummary,
    reports: [
      "reports/zap/zap-baseline.html",
      "reports/zap/zap-baseline.json",
      "reports/zap/zap-baseline.md",
    ],
  };
  writeSummary(summary);
  console.log(
    `${gatePassed ? "PASS" : "FAIL"} ZAP passive baseline: high=${high} medium=${medium} low=${alertSummary.byRisk.low} info=${alertSummary.byRisk.informational}`,
  );
  console.log("Detailed reports: reports/zap/");
  if (!gatePassed) process.exitCode = 1;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  writeSummary({ status: "error", reason: message });
  console.error(`ZAP audit error: ${message}`);
  process.exitCode = 2;
});
