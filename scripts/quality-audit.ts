import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type StepStatus = "passed" | "failed" | "skipped" | "unavailable" | "config_error";

type StepResult = {
  id: string;
  title: string;
  status: StepStatus;
  required: boolean;
  requiredOverride?: boolean;
  counts?: Record<string, number | null>;
  details: string[];
  reports: string[];
  exitCode?: number | null;
};

type CommandResult = {
  status: number | null;
  stdout: string;
  stderr: string;
  error?: string;
};

const readJson = <T>(path: string): T | null => {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
};

function shellQuote(arg: string) {
  return /^[A-Za-z0-9_./:=@-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '\\"')}"`;
}

function run(command: string, args: string[], timeout = 600_000): CommandResult {
  const commandLine = [command, ...args].map(shellQuote).join(" ");
  const options = { encoding: "utf8" as const, timeout, maxBuffer: 64 * 1024 * 1024 };
  const childEnv: NodeJS.ProcessEnv = { ...process.env };
  // Prevent OpenCode's npm_config_allow_scripts value from leaking into project npm commands.
  delete childEnv.npm_config_allow_scripts;
  const result =
    process.platform === "win32"
      ? spawnSync(commandLine, { ...options, shell: true, env: childEnv })
      : spawnSync(command, args, { ...options, env: childEnv });
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? result.error?.message ?? "",
    error: result.error?.message,
  };
}

function writeLog(path: string, result: CommandResult) {
  writeFileSync(path, `${result.stdout}${result.stderr ? `\n--- stderr ---\n${result.stderr}` : ""}`, "utf8");
}

function main() {
  const runId = new Date().toISOString().replace(/[:.]/g, "-");
  const runDir = join("reports", "quality-audit", runId);
  mkdirSync(runDir, { recursive: true });

  const gates = readJson<{
    typescript: { maxErrors: number };
    eslint: { maxErrors: number };
    build: { required: boolean };
    unitTests: { required: boolean; maxFailed: number };
    e2eTests: { required: boolean; maxFailed: number; allowSkipped: boolean };
    dependencyAudit: { maxCritical: number; maxHigh: number };
    zap: { required?: boolean; maxHigh: number; maxMedium: number | null };
    accessibility: { failOnImpacts: string[]; maxViolations: number };
    lighthouse: { required?: boolean; pages: string[]; thresholds: Record<string, number> };
  }>("quality-gates.json");
  if (!gates) throw new Error("quality-gates.json is missing or invalid JSON.");

  const checks: StepResult[] = [];
  const warnings: string[] = [];

  // Remove stale report markers so results are never read from a previous run.
  rmSync("reports/accessibility", { recursive: true, force: true });
  rmSync("reports/playwright/results.json", { force: true });
  rmSync("reports/lighthouse/summary.json", { force: true });
  rmSync("reports/zap/summary.json", { force: true });

  // 1. TypeScript
  {
    const result = run("npm", ["run", "typecheck"]);
    const logPath = join(runDir, "typecheck.log");
    writeLog(logPath, result);
    const combined = `${result.stdout}\n${result.stderr}`;
    const errorCount = (combined.match(/error TS\d+/g) ?? []).length;
    const configError = result.status !== 0 && /error TS\d+/.test(combined) === false && /error/i.test(combined);
    const status: StepStatus =
      result.status === 0 ? "passed" : configError ? "config_error" : "failed";
    checks.push({
      id: "typecheck",
      title: "TypeScript typecheck",
      status,
      required: true,
      counts: { errors: result.status === 0 ? 0 : errorCount },
      details:
        result.status === 0
          ? ["tsc --noEmit completed with no diagnostics."]
          : [`tsc --noEmit exited with code ${result.status}; matched ${errorCount} TS error diagnostic(s).`],
      reports: [logPath],
      exitCode: result.status,
    });
  }

  // 2. ESLint
  {
    const eslintJson = join(runDir, "eslint.json");
    const result = run("npx", ["eslint", ".", "--format", "json", "--output-file", eslintJson]);
    const logPath = join(runDir, "eslint.log");
    writeLog(logPath, result);
    const parsed = readJson<
      Array<{ errorCount: number; warningCount: number; fatalErrorCount: number; filePath: string }>
    >(eslintJson);
    if (!parsed) {
      checks.push({
        id: "eslint",
        title: "ESLint",
        status: result.status === 0 ? "passed" : "config_error",
        required: true,
        details: [`ESLint did not produce a parseable report (exit code ${result.status}).`],
        reports: [logPath],
        exitCode: result.status,
      });
    } else {
      const errors = parsed.reduce((sum, entry) => sum + entry.errorCount, 0);
      const warningsCount = parsed.reduce((sum, entry) => sum + entry.warningCount, 0);
      const fatal = parsed.reduce((sum, entry) => sum + entry.fatalErrorCount, 0);
      const status: StepStatus =
        result.status === 2 || fatal > 0
          ? "config_error"
          : errors > gates.eslint.maxErrors || result.status !== 0
            ? "failed"
            : "passed";
      if (warningsCount > 0) warnings.push(`ESLint reported ${warningsCount} warning(s) (non-blocking).`);
      checks.push({
        id: "eslint",
        title: "ESLint",
        status,
        required: true,
        counts: { errors, warnings: warningsCount, fatal },
        details: [
          `errors=${errors} (max ${gates.eslint.maxErrors}), warnings=${warningsCount}, fatal=${fatal}.`,
          ...(result.status === 2 ? ["ESLint reported a configuration/fatal parsing problem."] : []),
        ],
        reports: [eslintJson, logPath],
        exitCode: result.status,
      });
    }
  }

  // 3. Production build (clean .next first to avoid stale Windows/Turbopack cache issues)
  let buildPassed = false;
  {
    rmSync(".next", { recursive: true, force: true });
    const result = run("npm", ["run", "build"], 300_000);
    const logPath = join(runDir, "build.log");
    writeLog(logPath, result);
    buildPassed = result.status === 0;
    checks.push({
      id: "build",
      title: "Next.js production build",
      status: buildPassed ? "passed" : "failed",
      required: gates.build.required,
      details:
        result.status === 0
          ? ["next build completed successfully."]
          : [`next build exited with code ${result.status}.`],
      reports: [logPath],
      exitCode: result.status,
    });
  }

  // 4. Unit tests (existing node:test suite)
  {
    const result = run("npm", ["test"]);
    const logPath = join(runDir, "unit-tests.log");
    writeLog(logPath, result);
    const combined = `${result.stdout}\n${result.stderr}`;
    const readCount = (label: string) => {
      const match = combined.match(new RegExp(`(?:ℹ|i)\\s+${label}\\s+(\\d+)`));
      return match ? Number(match[1]) : null;
    };
    const passed = readCount("pass");
    const failed = readCount("fail");
    const skipped = readCount("skipped");
    const status: StepStatus = result.status === 0 ? "passed" : "failed";
    checks.push({
      id: "unit-tests",
      title: "Unit tests (node:test)",
      status,
      required: gates.unitTests.required,
      counts: { passed, failed, skipped },
      details: [
        passed === null && failed === null
          ? `npm test exited with code ${result.status}.`
          : `passed=${passed ?? "?"}, failed=${failed ?? "?"}, skipped=${skipped ?? "?"}.`,
      ],
      reports: [logPath],
      exitCode: result.status,
    });
  }

  // 5. Playwright E2E + axe accessibility checks
  if (!buildPassed) {
    checks.push({
      id: "e2e",
      title: "Playwright E2E tests",
      status: "skipped",
      required: gates.e2eTests.required,
      details: ["Skipped because the production build failed; Playwright requires a fresh production build."],
      reports: [],
    });
  } else {
    const reset = run("npm", ["run", "test:e2e:db"]);
    const resetLog = join(runDir, "e2e-db-reset.log");
    writeLog(resetLog, reset);
    if (reset.status !== 0) {
      checks.push({
        id: "e2e",
        title: "Playwright E2E tests",
        status: "config_error",
        required: gates.e2eTests.required,
        details: [
          "Isolated test database reset/migrate/seed failed, so Playwright tests were not started.",
          "No production database was touched; see reset log for the safe database-name guard or setup error.",
        ],
        reports: [resetLog],
        exitCode: reset.status,
      });
    } else {
      const result = run("npx", ["playwright", "test"], 900_000);
      const logPath = join(runDir, "e2e-playwright.log");
      writeLog(logPath, result);
      const resultsPath = "reports/playwright/results.json";
      const parsed = readJson<{
        stats?: { expected?: number; unexpected?: number; skipped?: number; flaky?: number };
      }>(resultsPath);
      const stats = parsed?.stats;
      const passed = stats?.expected ?? null;
      const failed = stats?.unexpected ?? null;
      const skipped = stats?.skipped ?? null;
      const flaky = stats?.flaky ?? null;
      let status: StepStatus;
      if (result.status === 0) status = "passed";
      else if (!parsed && result.status !== 1) status = "config_error";
      else status = "failed";
      if (skipped !== null && skipped > 0 && !gates.e2eTests.allowSkipped) {
        warnings.push(`Playwright reported ${skipped} skipped test(s) while allowSkipped=false.`);
      }
      checks.push({
        id: "e2e",
        title: "Playwright E2E tests",
        status,
        required: gates.e2eTests.required,
        counts: { passed, failed, skipped, flaky },
        details: [
          `passed=${passed ?? "?"}, failed=${failed ?? "?"}, skipped=${skipped ?? "?"}, flaky=${flaky ?? "?"}.`,
          `Test DB reset succeeded (isolated *_test database).`,
        ],
        reports: [logPath, resetLog, resultsPath, "reports/playwright/html/index.html"],
        exitCode: result.status,
      });
    }
  }

  // 6. Dependency audit
  {
    const auditJsonPath = join(runDir, "dependency-audit.json");
    const logPath = join(runDir, "dependency-audit.log");
    const result = run("npm", ["audit", "--json"], 180_000);
    // Keep the raw JSON report separate from npm's stderr warnings.
    writeFileSync(auditJsonPath, result.stdout, "utf8");
    writeLog(logPath, result);
    const parsed = readJson<{
      metadata?: { vulnerabilities?: { info: number; low: number; moderate: number; high: number; critical: number; total: number } };
      error?: { summary?: string; detail?: string };
    }>(auditJsonPath);
    if (!parsed?.metadata?.vulnerabilities) {
      checks.push({
        id: "dependency-audit",
        title: "npm dependency audit",
        status: "unavailable",
        required: true,
        details: [
          parsed?.error?.summary ?? `npm audit did not return vulnerability metadata (exit code ${result.status}).`,
        ],
        reports: [logPath, auditJsonPath],
        exitCode: result.status,
      });
    } else {
      const v = parsed.metadata.vulnerabilities;
      const gateFailed = v.critical > gates.dependencyAudit.maxCritical || v.high > gates.dependencyAudit.maxHigh;
      if (v.moderate > 0) warnings.push(`npm audit reported ${v.moderate} moderate vulnerability entry/entries.`);
      if (v.low > 0) warnings.push(`npm audit reported ${v.low} low vulnerability entry/entries.`);
      checks.push({
        id: "dependency-audit",
        title: "npm dependency audit",
        status: gateFailed ? "failed" : "passed",
        required: true,
        counts: { ...v },
        details: [
          `total=${v.total}, critical=${v.critical}, high=${v.high}, moderate=${v.moderate}, low=${v.low}, info=${v.info}.`,
          `Gate: critical<=${gates.dependencyAudit.maxCritical}, high<=${gates.dependencyAudit.maxHigh}.`,
        ],
        reports: [auditJsonPath, logPath],
        exitCode: result.status,
      });
    }
  }

  // 7. OWASP ZAP passive baseline (local test app only)
  if (!buildPassed) {
    checks.push({
      id: "zap",
      title: "OWASP ZAP passive baseline",
      status: "skipped",
      required: gates.zap.required !== false,
      details: ["Skipped because the production build failed; no local test server can be started."],
      reports: [],
    });
  } else {
    const result = run("npx", ["tsx", "scripts/zap-baseline.ts"], 900_000);
    const logPath = join(runDir, "zap.log");
    writeLog(logPath, result);
    const summary = readJson<{
      status?: string;
      reason?: string;
      alerts?: { total: number; byRisk: Record<string, number> };
      limitation?: string;
    }>("reports/zap/summary.json");
    let status: StepStatus;
    if (summary?.status === "passed") status = "passed";
    else if (summary?.status === "failed") status = "failed";
    else if (summary?.status === "unavailable") status = "unavailable";
    else status = result.status === 0 ? "passed" : "config_error";
    if (summary?.alerts && (summary.alerts.byRisk.medium ?? 0) + (summary.alerts.byRisk.low ?? 0) > 0) {
      warnings.push(
        `ZAP passive baseline reported medium=${summary.alerts.byRisk.medium ?? 0}, low=${summary.alerts.byRisk.low ?? 0}, informational=${summary.alerts.byRisk.informational ?? 0}.`,
      );
    }
    checks.push({
      id: "zap",
      title: "OWASP ZAP passive baseline",
      status,
      required: gates.zap.required !== false,
      counts: summary?.alerts?.byRisk,
      details: [
        summary?.status === "unavailable"
          ? `Unavailable: ${summary.reason ?? "ZAP could not run."}`
          : summary?.alerts
            ? `high=${summary.alerts.byRisk.high ?? 0}, medium=${summary.alerts.byRisk.medium ?? 0}, low=${summary.alerts.byRisk.low ?? 0}, informational=${summary.alerts.byRisk.informational ?? 0}.`
            : summary?.reason ?? `ZAP step exited with code ${result.status}.`,
        "Passive baseline only against the local test server; unauthenticated and not a penetration test.",
      ],
      reports: [logPath, "reports/zap/summary.json", "reports/zap/zap-baseline.html", "reports/zap/zap-baseline.json"],
      exitCode: result.status,
    });
  }

  // 8. Lighthouse
  if (!buildPassed) {
    checks.push({
      id: "lighthouse",
      title: "Lighthouse audits",
      status: "skipped",
      required: gates.lighthouse.required !== false,
      details: ["Skipped because the production build failed; no local test server can be started."],
      reports: [],
    });
  } else {
    const result = run("npx", ["tsx", "scripts/lighthouse-audit.ts"], 900_000);
    const logPath = join(runDir, "lighthouse.log");
    writeLog(logPath, result);
    const summary = readJson<{
      status?: string;
      reason?: string;
      pages?: Array<{ path: string; scores: Record<string, number | null>; passedThresholds: boolean; error?: string }>;
      thresholds?: Record<string, number>;
    }>("reports/lighthouse/summary.json");
    let status: StepStatus;
    if (summary?.status === "passed") status = "passed";
    else if (summary?.status === "failed") status = "failed";
    else if (summary?.status === "unavailable") status = "unavailable";
    else status = result.status === 0 ? "passed" : "config_error";
    const scores = summary?.pages?.map((page) =>
      `${page.path}: ${Object.entries(page.scores)
        .map(([key, score]) => `${key}=${score ?? "n/a"}`)
        .join(", ")}${page.error ? ` (error: ${page.error.split("\n")[0]})` : page.passedThresholds ? "" : " [below threshold]"}`,
    );
    checks.push({
      id: "lighthouse",
      title: "Lighthouse audits",
      status,
      required: gates.lighthouse.required !== false,
      details: [
        ...(summary?.status === "unavailable" || summary?.reason
          ? [`Unavailable/error: ${summary.reason ?? "Lighthouse could not run."}`]
          : []),
        ...(scores ?? [`Lighthouse exited with code ${result.status}.`]),
        "Scores are local lab estimates; accessibility category is automated only.",
      ],
      reports: [logPath, "reports/lighthouse/summary.json"],
      exitCode: result.status,
    });
  }

  // 9. Accessibility summary derived from axe JSON written by Playwright specs
  {
    const dir = "reports/accessibility";
    const pages: Array<{
      page: string;
      violationCount: number;
      violationsByImpact: Record<string, number>;
    }> = [];
    if (existsSync(dir)) {
      for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) {
        const report = readJson<{ page: string; violationCount: number; violationsByImpact: Record<string, number> }>(
          join(dir, file),
        );
        if (report) pages.push(report);
      }
    }
    if (pages.length === 0) {
      checks.push({
        id: "accessibility",
        title: "Accessibility scans (axe-core)",
        status: "skipped",
        required: true,
        details: ["No axe JSON reports were produced; Playwright accessibility specs did not complete."],
        reports: [],
      });
    } else {
      const gating = pages.reduce(
        (sum, page) =>
          sum +
          Object.entries(page.violationsByImpact)
            .filter(([impact]) => gates.accessibility.failOnImpacts.includes(impact))
            .reduce((inner, [, count]) => inner + count, 0),
        0,
      );
      const total = pages.reduce((sum, page) => sum + page.violationCount, 0);
      const byImpact: Record<string, number> = {};
      for (const page of pages) {
        for (const [impact, count] of Object.entries(page.violationsByImpact)) {
          byImpact[impact] = (byImpact[impact] ?? 0) + count;
        }
      }
      const passed = gating <= gates.accessibility.maxViolations;
      checks.push({
        id: "accessibility",
        title: "Accessibility scans (axe-core)",
        status: passed ? "passed" : "failed",
        required: true,
        counts: { pages: pages.length, totalViolations: total, gatingViolations: gating, ...byImpact },
        details: [
          `scannedPages=${pages.length}, totalViolations=${total}, gating(${gates.accessibility.failOnImpacts.join("/")})=${gating} (max ${gates.accessibility.maxViolations}).`,
          "Automated axe scans catch only a subset of issues and do not establish WCAG compliance.",
        ],
        reports: ["reports/accessibility"],
      });
    }
  }

  // Gate evaluation / deployment readiness
  const requiredChecks = checks.filter((check) => check.required);
  const failedChecks = requiredChecks.filter((check) => check.status === "failed");
  const skippedE2eGate =
    checks.find((check) => check.id === "e2e")?.status === "passed" &&
    checks.find((check) => check.id === "e2e")?.counts?.skipped !== null &&
    (checks.find((check) => check.id === "e2e")?.counts?.skipped ?? 0) > 0 &&
    !gates.e2eTests.allowSkipped;
  if (skippedE2eGate) failedChecks.push(checks.find((check) => check.id === "e2e")!);
  const unverifiedChecks = requiredChecks.filter((check) =>
    ["unavailable", "config_error", "skipped"].includes(check.status),
  );

  let readiness: "ready" | "ready_with_warnings" | "not_ready";
  if (failedChecks.length > 0) readiness = "not_ready";
  else if (unverifiedChecks.length > 0) readiness = "not_ready";
  else if (warnings.length > 0) readiness = "ready_with_warnings";
  else readiness = "ready";

  const limitations = [
    "Automated checks cannot prove absence of defects or security vulnerabilities.",
    "axe-core and the Lighthouse accessibility category cover only a subset of WCAG criteria; manual accessibility review is still required.",
    "OWASP ZAP baseline is an unauthenticated passive scan against the local test server only and does not cover authenticated flows or active attacks.",
    "Lighthouse scores are single-run local lab measurements and can vary with machine load.",
    "Test execution used the isolated *_test database; no production data was used.",
  ];

  const summary = {
    runId,
    runAt: new Date().toISOString(),
    runDir,
    readiness,
    gatesPassed: readiness === "ready" || readiness === "ready_with_warnings",
    failedRequiredChecks: failedChecks.map((check) => check.id),
    unverifiedRequiredChecks: unverifiedChecks.map((check) => check.id),
    warnings,
    limitations,
    checks,
    reportsDirectory: runDir,
  };
  writeFileSync(join(runDir, "summary.json"), JSON.stringify(summary, null, 2), "utf8");

  const tableRows = checks
    .map(
      (check) =>
        `| ${check.title} | ${check.status.toUpperCase()} | ${check.details.join(" ").replace(/\|/g, "\\|")} | ${check.reports.join(", ") || "-"} |`,
    )
    .join("\n");
  const markdown = [
    `# Quality Audit Summary (${runId})`,
    "",
    `Overall readiness: **${readiness.replace(/_/g, " ")}**`,
    "",
    `- Failed required checks: ${failedChecks.length > 0 ? failedChecks.map((c) => c.id).join(", ") : "none"}`,
    `- Unverified required checks: ${unverifiedChecks.length > 0 ? unverifiedChecks.map((c) => c.id).join(", ") : "none"}`,
    "",
    "| Check | Status | Details | Reports |",
    "| --- | --- | --- | --- |",
    tableRows,
    "",
    "## Warnings",
    warnings.length > 0 ? warnings.map((warning) => `- ${warning}`).join("\n") : "- None",
    "",
    "## Limitations",
    limitations.map((limitation) => `- ${limitation}`).join("\n"),
    "",
    `Detailed run directory: \`${runDir}\``,
    "",
  ].join("\n");
  writeFileSync(join(runDir, "summary.md"), markdown, "utf8");
  writeFileSync("reports/quality-audit/latest-summary.json", JSON.stringify(summary, null, 2), "utf8");

  for (const check of checks) {
    console.log(`${check.status.toUpperCase().padEnd(13)} ${check.title}`);
  }
  console.log(`Overall readiness: ${readiness}`);
  console.log(`Summary: ${join(runDir, "summary.md")}`);
  process.exitCode = readiness === "not_ready" ? 1 : 0;
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
