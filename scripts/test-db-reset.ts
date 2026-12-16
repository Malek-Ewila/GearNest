import { spawnSync } from "node:child_process";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { assertTestDatabaseUrl, loadTestEnv, parsedDatabaseUrl } from "./test-env";

async function main() {
  loadTestEnv();
  const { databaseUrl, databaseName } = assertTestDatabaseUrl(process.env.DATABASE_URL);
  const target = parsedDatabaseUrl(databaseUrl);

  // Re-validate immediately before the destructive statements.
  if (!/^[A-Za-z0-9_]+_test$/.test(target.databaseName) || target.databaseName === "gearnest") {
    throw new Error("Refusing to reset a database that is not explicitly named *_test.");
  }

  const admin = await mysql.createConnection({
    host: target.host,
    port: target.port,
    user: target.user,
    password: target.password,
    allowPublicKeyRetrieval: true,
  });
  try {
    await admin.query(`DROP DATABASE IF EXISTS \`${target.databaseName}\``);
    await admin.query(
      `CREATE DATABASE \`${target.databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await admin.end();
  }

  const pool = mysql.createPool({
    uri: databaseUrl,
    connectionLimit: 5,
    timezone: "Z",
    dateStrings: true,
    allowPublicKeyRetrieval: true,
  });
  try {
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder: "drizzle" });
  } finally {
    await pool.end();
  }

  const seed = spawnSync(process.execPath, ["--import", "tsx", "scripts/seed.ts"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
  if (seed.status !== 0) {
    throw new Error("Seeding the isolated test database failed.");
  }

  console.log(`Isolated test database "${databaseName}" reset, migrated, and seeded.`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Test database reset failed: ${message}`);
  process.exitCode = 1;
});
