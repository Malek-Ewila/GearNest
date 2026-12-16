import { mkdirSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { loadGuardedTestEnv } from "./scripts/test-env";

loadGuardedTestEnv();

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100";
const parsedBaseUrl = new URL(baseURL);
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsedBaseUrl.hostname)) {
  throw new Error("E2E_BASE_URL must point to a local test server.");
}
const port = parsedBaseUrl.port || "3100";

const webServerEnv: Record<string, string> = {};
for (const [key, value] of Object.entries(process.env)) {
  if (typeof value === "string") webServerEnv[key] = value;
}
delete webServerEnv.npm_config_allow_scripts;
webServerEnv.DATABASE_URL = process.env.DATABASE_URL ?? "";
webServerEnv.BETTER_AUTH_URL = baseURL;
webServerEnv.BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? "";
webServerEnv.NODE_ENV = "production";

mkdirSync("reports/playwright", { recursive: true });

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: "reports/playwright/artifacts",
  reporter: [
    ["list"],
    ["html", { outputFolder: "reports/playwright/html", open: "never" }],
    ["json", { outputFile: "reports/playwright/results.json" }],
    ["junit", { outputFile: "reports/playwright/results.xml" }],
  ],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run start -- -p ${port}`,
    url: baseURL,
    env: webServerEnv,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
