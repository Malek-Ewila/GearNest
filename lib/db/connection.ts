
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { getDatabaseUrl } from "./config";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: mysql.Pool };

export const pool = globalForDb.pool ?? mysql.createPool({
  uri: getDatabaseUrl(),
  connectionLimit: 10,
  timezone: "Z",
  dateStrings: true,
  allowPublicKeyRetrieval: true,
});

// Reuse the pool across hot reloads and warm serverless invocations.
globalForDb.pool = pool;

export const db = drizzle(pool, { schema, mode: "default" });
