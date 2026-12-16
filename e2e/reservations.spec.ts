import { expect, test, type APIRequestContext } from "@playwright/test";
import {
  availabilityFor,
  findEquipmentByName,
  isoDateOffset,
  newApiContext,
  signInApi,
  signUpApi,
  testEnv,
  uniqueEmail,
} from "./helpers";

test.describe("Reservation availability and conflicts", () => {
  let memberA: APIRequestContext;
  let memberB: APIRequestContext;
  let staff: APIRequestContext;

  test.beforeAll(async () => {
    const env = testEnv();
    memberA = await newApiContext();
    memberB = await newApiContext();
    staff = await newApiContext();

    await signInApi(memberA, env.memberEmail, env.memberPassword);
    await signUpApi(memberB, {
      name: "Booking Member B",
      email: uniqueEmail("booking-member"),
      password: `Booking-${Math.random().toString(36).slice(2, 12)}`,
    });
    await signInApi(staff, env.staffEmail, env.staffPassword);
  });

  test.afterAll(async () => {
    await Promise.all([memberA.dispose(), memberB.dispose(), staff.dispose()]);
  });

  test("pending requests do not reduce stock; approved bookings block conflicting approvals", async () => {
    const projector = await findEquipmentByName(memberA, "Portable Projector");
    expect(projector.quantity).toBe(1);

    const startDate = isoDateOffset(70);
    const endDate = isoDateOffset(72);

    const before = await availabilityFor(memberA, projector.id, startDate, endDate);
    expect(before.available).toBe(1);

    const firstRequest = await memberA.post("/api/reservations", {
      data: { equipmentId: projector.id, quantity: 1, startDate, endDate },
    });
    expect(firstRequest.status()).toBe(201);
    const first = (await firstRequest.json()) as { id: number };

    // A pending request does not reserve stock.
    const afterPending = await availabilityFor(memberA, projector.id, startDate, endDate);
    expect(afterPending.available).toBe(1);

    const approveFirst = await staff.post(`/api/staff/reservations/${first.id}/action`, {
      data: { action: "approve" },
    });
    expect(approveFirst.status(), await approveFirst.text()).toBe(200);
    expect(((await approveFirst.json()) as { item: { status: string } }).item.status).toBe("approved");

    const afterApproval = await availabilityFor(memberA, projector.id, startDate, endDate);
    expect(afterApproval.available).toBe(0);

    // A second member can submit a pending request, but approving it must fail
    // because the overlapping dates have no remaining stock.
    const secondRequest = await memberB.post("/api/reservations", {
      data: { equipmentId: projector.id, quantity: 1, startDate, endDate },
    });
    expect(secondRequest.status()).toBe(201);
    const second = (await secondRequest.json()) as { id: number };

    const approveSecond = await staff.post(`/api/staff/reservations/${second.id}/action`, {
      data: { action: "approve" },
    });
    expect(approveSecond.status()).toBe(409);
    const conflictBody = (await approveSecond.json()) as { error: string };
    expect(conflictBody.error).toMatch(/not enough equipment is available/i);

    const staffList = await staff.get("/api/staff/reservations");
    expect(staffList.status()).toBe(200);
    const reservations = (await staffList.json()) as {
      items: Array<{ reservation: { id: number; status: string } }>;
    };
    const conflicting = reservations.items.find((entry) => entry.reservation.id === second.id);
    expect(conflicting?.reservation.status).toBe("pending");

    // Disjoint future dates remain bookable despite the earlier approved booking.
    const disjointStart = isoDateOffset(80);
    const disjointEnd = isoDateOffset(81);
    const disjointRequest = await memberB.post("/api/reservations", {
      data: { equipmentId: projector.id, quantity: 1, startDate: disjointStart, endDate: disjointEnd },
    });
    expect(disjointRequest.status()).toBe(201);
    const disjoint = (await disjointRequest.json()) as { id: number };
    const approveDisjoint = await staff.post(`/api/staff/reservations/${disjoint.id}/action`, {
      data: { action: "approve" },
    });
    expect(approveDisjoint.status(), await approveDisjoint.text()).toBe(200);

    const disjointAvailability = await availabilityFor(memberB, projector.id, disjointStart, disjointEnd);
    expect(disjointAvailability.available).toBe(0);
  });

  test("availability endpoint reports the full seeded quantity for untouched dates", async () => {
    const drill = await findEquipmentByName(memberA, "Cordless Drill Set");
    expect(drill.quantity).toBe(3);
    const rangeStart = isoDateOffset(100);
    const rangeEnd = isoDateOffset(101);
    const availability = await availabilityFor(memberA, drill.id, rangeStart, rangeEnd);
    expect(availability.available).toBe(3);
  });
});
