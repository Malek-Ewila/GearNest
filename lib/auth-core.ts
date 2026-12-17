import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import type { db as DbType } from "./db/connection";
import { accounts, sessions, users, verifications } from "./db/schema";

export function createAuth(database: typeof DbType) {
  const isProduction = process.env.NODE_ENV === "production";
  const authSecret = process.env.BETTER_AUTH_SECRET;
  if (isProduction && !authSecret) {
    throw new Error("BETTER_AUTH_SECRET is required in production.");
  }

  const baseURL = process.env.BETTER_AUTH_URL ?? (isProduction ? undefined : "http://localhost:3000");
  if (!baseURL) {
    throw new Error("BETTER_AUTH_URL is required in production.");
  }

  const trustedOrigins = [
    baseURL,
    ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean) ?? []),
  ];

  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  return betterAuth({
    appName: "GearNest",
    baseURL,
    secret: authSecret ?? "local-development-secret-do-not-use-in-production-32-chars",
    database: drizzleAdapter(database, {
      provider: "mysql",
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    // Keep members signed in across visits until they explicitly sign out.
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    socialProviders: {
      ...(googleClientId && googleClientSecret
        ? { google: { clientId: googleClientId, clientSecret: googleClientSecret } }
        : {}),
    },
    user: {
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "member", input: false },
      },
    },
    trustedOrigins: [...new Set(trustedOrigins)],
  });
}
