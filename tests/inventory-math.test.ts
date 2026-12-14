import assert from "node:assert/strict";
import test from "node:test";
import { computeAvailableQuantity, parseIsoDateDay, type InventoryCommitment } from "../lib/inventory-math";

test("parseIsoDateDay orders consecutive days cleanly", () => {
  assert.equal(parseIsoDateDay("2026-12-02") - parseIsoDateDay("2026-12-01"), 1);
  assert.equal(parseIsoDateDay("2027-01-01") - parseIsoDateDay("2026-12-31"), 1);
});

test("computeAvailableQuantity calculates peak daily overlap rather than summing disjoint bookings", () => {
  const commitments: InventoryCommitment[] = [
    { quantity: 1, startDate: "2026-12-01", endDate: "2026-12-02", status: "approved" },
    { quantity: 1, startDate: "2026-12-04", endDate: "2026-12-05", status: "approved" },
  ];
  // Total = 2. On every single day in Dec 1..5, at most 1 unit is committed, so 1 remains available.
  assert.equal(computeAvailableQuantity(2, commitments, "2026-12-01", "2026-12-05", "2026-12-01"), 1);
});

test("computeAvailableQuantity detects boundary-day overlap", () => {
  const commitments: InventoryCommitment[] = [
    { quantity: 1, startDate: "2026-12-01", endDate: "2026-12-03", status: "approved" },
    { quantity: 1, startDate: "2026-12-03", endDate: "2026-12-05", status: "approved" },
  ];
  // On Dec 3 both are active -> peak 2 -> 0 left out of 2.
  assert.equal(computeAvailableQuantity(2, commitments, "2026-12-01", "2026-12-05", "2026-12-01"), 0);
  // Outside Dec 3, Dec 4..5 only has 1 committed -> 1 left.
  assert.equal(computeAvailableQuantity(2, commitments, "2026-12-04", "2026-12-05", "2026-12-01"), 1);
});

test("pending, rejected, cancelled, and returned reservations do not reduce availability", () => {
  const commitments: InventoryCommitment[] = [
    { quantity: 2, startDate: "2026-12-01", endDate: "2026-12-05", status: "pending" },
    { quantity: 2, startDate: "2026-12-01", endDate: "2026-12-05", status: "rejected" },
    { quantity: 2, startDate: "2026-12-01", endDate: "2026-12-05", status: "cancelled" },
    { quantity: 2, startDate: "2026-12-01", endDate: "2026-12-05", status: "returned", returnedAt: "2026-12-02T10:00:00Z" },
  ];
  assert.equal(computeAvailableQuantity(2, commitments, "2026-12-01", "2026-12-05", "2026-12-01"), 2);
});

test("checked_out overdue gear blocks future availability until returned", () => {
  const commitments: InventoryCommitment[] = [
    { quantity: 1, startDate: "2026-11-25", endDate: "2026-11-28", status: "checked_out", returnedAt: null },
  ];
  // Today is Dec 1 -> item is overdue and unreturned, so it still occupies 1 unit in Dec 10..12.
  assert.equal(computeAvailableQuantity(1, commitments, "2026-12-10", "2026-12-12", "2026-12-01"), 0);
});

test("checked_out non-overdue gear only blocks its scheduled window", () => {
  const commitments: InventoryCommitment[] = [
    { quantity: 1, startDate: "2026-12-01", endDate: "2026-12-03", status: "checked_out", returnedAt: null },
  ];
  // Today is Dec 1 -> unavailable Dec 2, available Dec 10..12.
  assert.equal(computeAvailableQuantity(1, commitments, "2026-12-02", "2026-12-02", "2026-12-01"), 0);
  assert.equal(computeAvailableQuantity(1, commitments, "2026-12-10", "2026-12-12", "2026-12-01"), 1);
});
