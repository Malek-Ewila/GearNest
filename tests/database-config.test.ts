import assert from "node:assert/strict";
import test from "node:test";
import { drizzleConnectionUrl, getDatabaseUrl } from "../lib/db/config";
import { assertTestDatabaseUrl } from "../scripts/test-env";

test("getDatabaseUrl requires DATABASE_URL without falling back to localhost", () => {
  assert.throws(() => getDatabaseUrl({}), /DATABASE_URL is required/);
});

test("getDatabaseUrl rejects unsupported protocols and missing database names", () => {
  assert.throws(
    () => getDatabaseUrl({ DATABASE_URL: "postgres://user:password@db.example.com:5432/gearnest" }),
    /mysql: protocol/,
  );
  assert.throws(
    () => getDatabaseUrl({ DATABASE_URL: "mysql://user:password@db.example.com:3306" }),
    /database name/,
  );
});

test("drizzleConnectionUrl preserves existing query parameters", () => {
  const url = new URL(
    drizzleConnectionUrl("mysql://user:password@db.example.com:3306/gearnest?ssl=%7B%22rejectUnauthorized%22%3Atrue%7D"),
  );
  assert.equal(url.searchParams.get("ssl"), '{"rejectUnauthorized":true}');
  assert.equal(url.searchParams.get("allowPublicKeyRetrieval"), "true");
});

test("drizzleConnectionUrl does not duplicate allowPublicKeyRetrieval", () => {
  const url = new URL(
    drizzleConnectionUrl("mysql://user:password@db.example.com:3306/gearnest?allowPublicKeyRetrieval=false"),
  );
  assert.deepEqual(url.searchParams.getAll("allowPublicKeyRetrieval"), ["false"]);
});

test("test database guard allows local *_test databases", () => {
  const result = assertTestDatabaseUrl("mysql://user:password@localhost:3306/gearnest_test", {});
  assert.equal(result.databaseName, "gearnest_test");
});

test("test database guard rejects non-local hosts unless explicitly allowed", () => {
  const rawUrl = "mysql://user:password@db.example.com:3306/gearnest_test";
  assert.throws(() => assertTestDatabaseUrl(rawUrl, {}), /Refusing test database access/);
  assert.equal(assertTestDatabaseUrl(rawUrl, { ALLOW_REMOTE_TEST_DB: "true" }).databaseName, "gearnest_test");
});

test("test database guard rejects non-test database names even with remote opt-in", () => {
  assert.throws(
    () =>
      assertTestDatabaseUrl("mysql://user:password@localhost:3306/gearnest", {
        ALLOW_REMOTE_TEST_DB: "true",
      }),
    /database name must end with "_test"/,
  );
  assert.throws(
    () =>
      assertTestDatabaseUrl("mysql://user:password@db.example.com:3306/production", {
        ALLOW_REMOTE_TEST_DB: "true",
      }),
    /database name must end with "_test"/,
  );
});
