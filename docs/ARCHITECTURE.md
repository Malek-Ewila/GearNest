# GearNest Architecture & Design Decisions

## 1. Data Model (`lib/db/schema.ts`)

- **Users, Sessions, Accounts, Verifications**: Managed by Better Auth with a custom `role` enum (`member` | `staff`, defaulting to `member` and non-assignable on public sign-up).
- **Categories & Equipment**: One-to-many (`equipment.categoryId -> categories.id` with `onDelete: "restrict"`). Equipment uses soft-archiving (`archived: boolean`) instead of hard deletion so historical reservations remain intact.
- **Reservations & Reservation Events**:
  - `reservations.status` enum: `pending | approved | rejected | cancelled | checked_out | returned`.
  - Every status change writes an immutable row to `reservation_events` recording `changedBy`, `fromStatus`, `toStatus`, optional `note`, and `createdAt`.

## 2. Per-Day Peak Availability & Concurrency (`lib/inventory-math.ts`, `lib/inventory.ts`, `lib/reservations.ts`)

- **Pending requests do not reserve stock**: Only `approved` reservations and unreturned `checked_out` (`returnedAt IS NULL`) reservations reduce availability.
- **Exact per-day peak overlap**: `computeAvailableQuantity` uses a sweep-line over inclusive date intervals `[startDate, endDate]`. Two disjoint bookings inside a broader requested range do not sum against each other; only concurrent commitments on the same day count toward peak usage.
- **Overdue protection**: An unreturned `checked_out` reservation whose `endDate < today` continues to block inventory through the queried window until staff records its return.
- **Transactional locking**: `changeReservationStatus` runs inside `db.transaction` with `FOR UPDATE` row locks on both the reservation and the target equipment record so concurrent approvals cannot overbook stock.

## 3. Access Control (`lib/http.ts`, `app/**/layout.tsx`)

- Server layouts (`app/dashboard/layout.tsx` and `app/staff/layout.tsx`) redirect unauthenticated users to `/sign-in` and enforce role separation.
- API handlers verify session and role (`currentUser` / `requireRole`) on every request; members can only read and cancel their own reservations, and staff-only endpoints enforce `role === "staff"` (`403` otherwise).
