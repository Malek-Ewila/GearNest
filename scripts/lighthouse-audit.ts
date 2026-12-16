import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadGuardedTestEnv } from "./test-env";
import { assertProductionBuildExists, startTestServer } from "./test-server";

type LighthouseGates = {
  preset: "desktop" | "mobile";
  pages: string[];
  thresholds: Record<string, number>;
};

type PageResult = {
  path: string;
  slug: string;
  reportBase: string;
  scores: Record<string, number | null>;
  passedThresholds: boolean;
  error?: string;
};

const categories = ["performance", "accessibility", "best-practices", "seo"] as const;

function slugFor(path: string) {
  if (path === "/") return "home";
  return path.replace(/^\/+/, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "page";
}

function writeSummary(summary: Record<string, unknown>) {
  mkdirSync("reports/lighthouse", { recursive: true });
  writeFileSync("reports/lighthouse/summary.json", JSON.stringify(summary, null, 2), "utf8");
}

async function main() {
  loadGuardedTestEnv();
  const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100";
  const parsedBase = new URL(baseURL);
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsedBase.hostname)) {
    throw new Error("Lighthouse target must be the local test application.");
  }
  const port = Number(parsedBase.port || "3100");

  try {
    assertProductionBuildExists();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    writeSummary({ status: "unavailable", reason: message });
    console.error(`UNAVAILABLE: ${message}`);
    process.exitCode = 2;
    return;
  }

  const gates = JSON.parse(readFileSync("quality-gates.json", "utf8")) as {
    lighthouse: LighthouseGates;
  };
  const config = gates.lighthouse;
  mkdirSync("reports/lighthouse", { recursive: true });

  const chromePath = chromium.executablePath();
  if (!existsSync(chromePath)) {
    const message = "Playwright Chromium executable not found. Run `npx playwright install chromium`.";
    writeSummary({ status: "unavailable", reason: message });
    console.error(`UNAVAILABLE: ${message}`);
    process.exitCode = 2;
    return;
  }

  const server = await startTestServer({ port, logPath: "reports/lighthouse/server.log" });
  const pages: PageResult[] = [];

  try {
    for (const pagePath of config.pages) {
      const slug = slugFor(pagePath);
      const reportBase = `reports/lighthouse/${slug}`;
      const args = [
        "node_modules/lighthouse/cli/index.js",
        new URL(pagePath, baseURL).toString(),
        "--quiet",
        "--only-categories=performance,accessibility,best-practices,seo",
        "--output=json",
        "--output=html",
        `--output-path=${reportBase}`,
        `--preset=${config.preset}`,
        "--chrome-flags=--headless=new --no-sandbox",
        "--max-wait-for-load=45000",
      ];
      const run = spawnSync(process.execPath, args, {
        encoding: "utf8",
        timeout: 150_000,
        env: { ...process.env, CHROME_PATH: chromePath },
      });
      const jsonPath = `${reportBase}.report.json`;
      if (run.status !== 0 || !existsSync(jsonPath)) {
        const error = (run.stderr || run.stdout || `Lighthouse exited with code ${run.status}`).slice(-1000);
        pages.push({ path: pagePath, slug, reportBase, scores: {}, passedThresholds: false, error });
        continue;
      }

      const report = JSON.parse(readFileSync(jsonPath, "utf8")) as {
        categories?: Record<string, { score: number | null }>;
      };
      const scores: Record<string, number | null> = {};
      for (const category of categories) {
        const score = report.categories?.[category]?.score;
        scores[category] = typeof score === "number" ? Math.round(score * 100) / 100 : null;
      }
      const passedThresholds = Object.entries(config.thresholds).every(([category, threshold]) => {
        const score = scores[category];
        return typeof score === "number" && score >= threshold;
      });
      pages.push({ path: pagePath, slug, reportBase, scores, passedThresholds });
    }
  } finally {
    await server.stop();
  }

  const executionError = pages.some((page) => page.error);
  const gateFailed = pages.some((page) => !page.error && !page.passedThresholds);
  const status = executionError ? "error" : gateFailed ? "failed" : "passed";

  const summary = {
    status,
    required: (gates.lighthouse as { required?: boolean }).required !== false,
    target: baseURL,
    preset: config.preset,
    thresholds: config.thresholds,
    note: "Lighthouse scores are lab measurements against the local production build with the isolated test database. The accessibility category is automated and does not prove full WCAG compliance.",
    pages,
  };
  writeSummary(summary);

  for (const page of pages) {
    if (page.error) console.log(`ERROR ${page.path}: ${page.error.split("\n")[0]}`);
    else
      console.log(
        `${page.passedThresholds ? "PASS" : "FAIL"} ${page.path}: ${Object.entries(page.scores)
          .map(([key, score]) => `${key}=${score === null ? "n/a" : score}`)
          .join(" ")}`,
      );
  }
  console.log("Detailed reports: reports/lighthouse/");
  if (status === "error") process.exitCode = 2;
  else if (status === "failed") process.exitCode = 1;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  writeSummary({ status: "error", reason: message });
  console.error(`Lighthouse audit error: ${message}`);
  process.exitCode = 2;
});
