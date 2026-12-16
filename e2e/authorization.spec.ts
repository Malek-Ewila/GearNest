import { expect, test, type APIRequestContext, type Browser } from "@playwright/test";
import {
  findEquipmentByName,
  isoDateOffset,
  newApiContext,
  signInApi,
  signUpApi,
  testEnv,
  uniqueEmail,
} from "./helpers";

test.describe("Authorization boundaries", () => {
  let anonymous: APIRequestContext;
  let member: APIRequestContext;
  let staff: APIRequestContext;
  let otherMember: APIRequestContext;

  test.beforeAll(async () => {
    const env = testEnv();
    anonymous = await newApiContext();
    member = await newApiContext();
    staff = await newApiContext();
    otherMember = await newApiContext();

    await signInApi(member, env.memberEmail, env.memberPassword);
    await signInApi(staff, env.staffEmail, env.staffPassword);
    await signUpApi(otherMember, {
      name: "Other Member",
      email: uniqueEmail("other-member"),
      password: `Other-${Math.random().toString(36).slice(2, 12)}`,
    });
  });

  test.afterAll(async () => {
    await Promise.all([anonymous.dispose(), member.dispose(), staff.dispose(), otherMember.dispose()]);
  });

  test("unauthenticated users cannot access protected routes or APIs", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto("/staff");
    await expect(page).toHaveURL(/\/sign-in$/);

    expect((await anonymous.get("/api/reservations")).status()).toBe(401);
    expect((await anonymous.get("/api/staff/overview")).status()).toBe(401);
    expect((await anonymous.get("/api/staff/reservations")).status()).toBe(401);
    expect((await anonymous.get("/api/staff/equipment")).status()).toBe(401);
    expect(
      (
        await anonymous.post("/api/staff/reservations/1/action", {
          data: { action: "approve" },
        })
      ).status(),
    ).toBe(401);
  });

  test("members are denied staff pages and staff APIs", async ({ browser }) => {
    const memberContext = await browser.newContext({
      baseURL: testEnv().baseURL,
      storageState: await member.storageState(),
    });
    const page = await memberContext.newPage();
    try {
      await page.goto("/staff");
      await expect(page).toHaveURL(/\/dashboard$/);
      await page.goto("/staff/reservations");
      await expect(page).toHaveURL(/\/dashboard$/);
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/dashboard$/);
    } finally {
      await memberContext.close();
    }

    expect((await member.get("/api/staff/overview")).status()).toBe(403);
    expect((await member.get("/api/staff/reservations")).status()).toBe(403);
    expect((await member.get("/api/staff/equipment")).status()).toBe(403);
    expect(
      (
        await member.post("/api/staff/equipment", {
          data: { name: "Unauthorized item", categoryId: 1, description: "x", quantity: 1 },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await member.post("/api/staff/reservations/1/action", {
          data: { action: "approve" },
        })
      ).status(),
    ).toBe(403);
    expect(
      (await member.post("/api/staff/categories", { data: { name: "Unauthorized category" } })).status(),
    ).toBe(403);
  });

  test("staff users are redirected away from the member dashboard", async ({ browser }) => {
    const staffContext = await browser.newContext({
      baseURL: testEnv().baseURL,
      storageState: await staff.storageState(),
    });
    const page = await staffContext.newPage();
    try {
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/staff$/);
      await page.goto("/staff");
      await expect(page).toHaveURL(/\/staff$/);
    } finally {
      await staffContext.close();
    }
    expect((await staff.get("/api/staff/overview")).status()).toBe(200);
  });

  test("User A cannot read, modify, or cancel User B's reservation", async () => {
    const projector = await findEquipmentByName(otherMember, "Portable Projector");
    const startDate = isoDateOffset(45);
    const endDate = isoDateOffset(47);

    const createResponse = await otherMember.post("/api/reservations", {
      data: { equipmentId: projector.id, quantity: 1, startDate, endDate },
    });
    expect(createResponse.status()).toBe(201);
    const created = (await createResponse.json()) as { id: number; status: string };
    expect(created.status).toBe("pending");

    // User A's own reservation list must not include User B's reservation.
    const memberList = await member.get("/api/reservations");
    expect(memberList.status()).toBe(200);
    const memberItems = (await memberList.json()) as { items: Array<{ reservation: { id: number } }> };
    expect(memberItems.items.some((entry) => entry.reservation.id === created.id)).toBe(false);

    // Member cancelling another member's reservation is forbidden.
    const cancelResponse = await member.post(`/api/reservations/${created.id}/cancel`);
    expect(cancelResponse.status()).toBe(403);
    expect((await cancelResponse.json()) as { error: string }).toMatchObject({
      error: "You can only cancel your own reservation requests.",
    });

    // Member must not be able to mutate it through staff-only endpoints either.
    expect(
      (
        await member.post(`/api/staff/reservations/${created.id}/action`, {
          data: { action: "approve" },
        })
      ).status(),
    ).toBe(403);

    // Reservation remains pending for its owner.
    const ownerList = await otherMember.get("/api/reservations");
    expect(ownerList.status()).toBe(200);
    const ownerItems = (await ownerList.json()) as {
      items: Array<{ reservation: { id: number; status: string } }>;
    };
    expect(ownerItems.items.find((entry) => entry.reservation.id === created.id)?.reservation.status).toBe(
      "pending",
    );

    // The owner can still cancel it themselves.
    const ownerCancel = await otherMember.post(`/api/reservations/${created.id}/cancel`);
    expect(ownerCancel.status()).toBe(200);
    expect(((await ownerCancel.json()) as { item: { status: string } }).item.status).toBe("cancelled");
  });

  test("browser session for User A cannot cancel User B's reservation through the UI/API", async ({
    browser,
  }: {
    browser: Browser;
  }) => {
    const projector = await findEquipmentByName(otherMember, "Portable Projector");
    const startDate = isoDateOffset(55);
    const endDate = isoDateOffset(56);
    const createResponse = await otherMember.post("/api/reservations", {
      data: { equipmentId: projector.id, quantity: 1, startDate, endDate },
    });
    expect(createResponse.status()).toBe(201);
    const { id } = (await createResponse.json()) as { id: number };

    const memberBrowser = await browser.newContext({
      baseURL: testEnv().baseURL,
      storageState: await member.storageState(),
    });
    try {
      const page = await memberBrowser.newPage();
      await page.goto("/dashboard");
      const status = await page.evaluate(async (reservationId) => {
        const response = await fetch(`/api/reservations/${reservationId}/cancel`, { method: "POST" });
        return response.status;
      }, id);
      expect(status).toBe(403);
    } finally {
      await memberBrowser.close();
    }
  });
});
