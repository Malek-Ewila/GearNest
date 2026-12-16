import { expect, request as playwrightRequest, type APIRequestContext } from "@playwright/test";
import { loadGuardedTestEnv } from "../scripts/test-env";

export function testEnv() {
  loadGuardedTestEnv();
  return {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100",
    staffEmail: process.env.SEED_STAFF_EMAIL ?? "",
    staffPassword: process.env.SEED_STAFF_PASSWORD ?? "",
    memberEmail: process.env.SEED_MEMBER_EMAIL ?? "",
    memberPassword: process.env.SEED_MEMBER_PASSWORD ?? "",
  };
}

export async function newApiContext(): Promise<APIRequestContext> {
  const { baseURL } = testEnv();
  return playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: { origin: baseURL },
  });
}

const MAX_AUTH_RETRIES = 4;

async function withRateLimitRetry(action: () => Promise<{ status(): number; text(): Promise<string>; headers(): Record<string, string> }>) {
  for (let attempt = 0; attempt <= MAX_AUTH_RETRIES; attempt += 1) {
    const response = await action();
    const status = response.status();
    if (status !== 429 || attempt === MAX_AUTH_RETRIES) return response;
    const retryAfterHeader = Number(response.headers()["x-retry-after"] ?? "10");
    const waitMs = (Number.isFinite(retryAfterHeader) ? retryAfterHeader : 10) * 1000 + 500;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  throw new Error("Auth request retry loop failed unexpectedly.");
}

export async function signInApi(context: APIRequestContext, email: string, password: string) {
  const response = await withRateLimitRetry(() => context.post("/api/auth/sign-in/email", { data: { email, password } }));
  expect(response.status(), await response.text()).toBe(200);
}

export async function signUpApi(
  context: APIRequestContext,
  input: { name: string; email: string; password: string },
) {
  const response = await withRateLimitRetry(() => context.post("/api/auth/sign-up/email", { data: input }));
  expect(response.status(), await response.text()).toBe(200);
}

export function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

export function isoDateOffset(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function findEquipmentByName(context: APIRequestContext, name: string) {
  const response = await context.get("/api/equipment");
  expect(response.status(), await response.text()).toBe(200);
  const body = (await response.json()) as {
    items: Array<{ id: number; name: string; quantity: number; available: number }>;
  };
  const item = body.items.find((entry) => entry.name === name);
  expect(item, `Seeded equipment "${name}" must exist`).toBeTruthy();
  return item!;
}

export async function availabilityFor(
  context: APIRequestContext,
  equipmentId: number,
  from: string,
  to: string,
) {
  const response = await context.get(`/api/equipment?from=${from}&to=${to}`);
  expect(response.status(), await response.text()).toBe(200);
  const body = (await response.json()) as {
    items: Array<{ id: number; quantity: number; available: number }>;
  };
  const item = body.items.find((entry) => entry.id === equipmentId);
  expect(item).toBeTruthy();
  return item!;
}
