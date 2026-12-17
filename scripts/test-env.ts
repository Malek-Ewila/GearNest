import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

export const TEST_ENV_FILE = ".env.test";

type TestEnv = Record<string, string | undefined>;

/**
 * Loads `.env.test` into process.env. Values from the file override the current
 * process environment so test tooling can never silently fall back to the
 * development database configured in `.env`.
 */
export function loadTestEnv(): TestEnv {
  if (!existsSync(TEST_ENV_FILE)) {
    throw new Error(`Missing ${TEST_ENV_FILE}. Copy .env.test.example to .env.test and fill in test-only values.`);
  }
  const parsed = parseEnv(readFileSync(TEST_ENV_FILE, "utf8"));
  const loaded: TestEnv = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value !== "string") continue;
    process.env[key] = value;
    loaded[key] = value;
  }
  return loaded;
}

/**
 * Validates that a database URL points at an explicitly isolated test
 * database. Remote hosts require an explicit opt-in so test tooling cannot
 * accidentally reset a production database. Throws without echoing credentials.
 */
export function assertTestDatabaseUrl(
  rawUrl: string | undefined,
  env: Record<string, string | undefined> = process.env,
): { databaseUrl: string; databaseName: string } {
  if (!rawUrl) throw new Error("DATABASE_URL is not set for the test environment.");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL.");
  }

  if (url.protocol !== "mysql:" && url.protocol !== "mysql2:") {
    throw new Error("Test DATABASE_URL must use the mysql: protocol.");
  }

  const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
  if (!localHosts.has(url.hostname) && env.ALLOW_REMOTE_TEST_DB !== "true") {
    throw new Error(
      `Refusing test database access on non-local host "${url.hostname}". Use a local isolated *_test database, or explicitly set ALLOW_REMOTE_TEST_DB=true for a dedicated remote test database.`,
    );
  }

  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!/^[A-Za-z0-9_]+_test$/.test(databaseName) || databaseName === "gearnest") {
    throw new Error(
      `Refusing destructive test setup: database name must end with "_test" (got "${databaseName || "<empty>"}").`,
    );
  }

  return { databaseUrl: rawUrl, databaseName };
}

export function loadGuardedTestEnv(): TestEnv & { databaseName: string } {
  const env = loadTestEnv();
  const { databaseName } = assertTestDatabaseUrl(process.env.DATABASE_URL);
  return { ...env, databaseName };
}

export function parsedDatabaseUrl(databaseUrl: string): {
  host: string;
  port: number;
  user: string;
  password: string;
  databaseName: string;
} {
  const { databaseName } = assertTestDatabaseUrl(databaseUrl);
  const url = new URL(databaseUrl);
  return {
    host: url.hostname,
    port: Number(url.port || "3306"),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    databaseName,
  };
}
