import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";

for (const envFile of [".env", ".env.local"]) {
  if (existsSync(envFile)) loadEnvFile(envFile);
}

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    url: process.env.DATABASE_URL
      ? `${process.env.DATABASE_URL}?allowPublicKeyRetrieval=true`
      : "mysql://root:password@localhost:3306/gearnest?allowPublicKeyRetrieval=true",
  },
});

