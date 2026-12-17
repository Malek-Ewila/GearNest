/**
 * Shared database URL validation for the app, Drizzle CLI, and tests.
 * Errors intentionally never include the URL or credentials.
 */
export function getDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  const rawUrl = env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("DATABASE_URL is required. Set it to your MySQL connection URL.");
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL.");
  }

  if (url.protocol !== "mysql:" && url.protocol !== "mysql2:") {
    throw new Error("DATABASE_URL must use the mysql: protocol.");
  }
  if (!url.hostname) {
    throw new Error("DATABASE_URL must include a hostname.");
  }
  if (url.pathname === "" || url.pathname === "/") {
    throw new Error("DATABASE_URL must include a database name.");
  }

  return rawUrl;
}

/**
 * drizzle-kit needs allowPublicKeyRetrieval for MySQL 8 authentication, but
 * appending "?" blindly corrupts connection URLs that already have query
 * parameters (for example, Railway URLs with TLS or connection options).
 */
export function drizzleConnectionUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  if (!url.searchParams.has("allowPublicKeyRetrieval")) {
    url.searchParams.set("allowPublicKeyRetrieval", "true");
  }
  return url.toString();
}
