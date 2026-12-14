# GearNest — Complete Codebase & Architecture Reference (`LLMS.md`)

> **Purpose of this file**: Single-source-of-truth onboarding document for LLMs and coding agents working on **GearNest**. It documents the domain, stack, every file and its exact path, database schema, API contracts, business rules, UI structure, build/test commands, and key invariants.

---

## 1. Project Overview & Domain

**GearNest** is a full-stack community equipment inventory and reservation web application. Members browse shared tools/gear, check real-time or date-range availability, submit reservation requests, cancel pending requests, and track status history. Staff/Admin users manage equipment and categories, approve or decline requests, record physical check-outs and returns, monitor overdue items, and view usage statistics.

### User Roles
- `member` (default on public sign-up): Browse/search catalog, view equipment details, create reservations, view own reservations and status timelines, cancel own `pending` reservations.
- `staff`: All catalog browsing plus staff workspace (`/staff`, `/staff/equipment`, `/staff/reservations`) for equipment/category CRUD, reservation approval/rejection/check-out/return, overdue tracking, and overview stats.

### Core Business Rules
1. `endDate` must be `>= startDate`, and new requests require `startDate >= today` (UTC `YYYY-MM-DD`).
2. `pending`, `rejected`, `cancelled`, and `returned` reservations **do not** reserve stock.
3. Only `approved` reservations and unreturned `checked_out` (`returnedAt IS NULL`) reservations reduce available quantity.
4. Availability is computed per day across `[startDate, endDate]` as `totalQuantity - peakCommittedOnAnyDay` (disjoint bookings inside a wider query window do **not** sum against each other).
5. Unreturned `checked_out` reservations past their `endDate` (`endDate < today`) are **overdue** and block stock for all future dates until staff records a return.
6. Approval re-checks availability inside a MySQL transaction with `FOR UPDATE` row locks on both the reservation and equipment rows to prevent race-condition overbooking.
7. Every status change inserts an immutable row into `reservation_events`.
8. Deleting equipment soft-archives it (`archived = true`) rather than hard-deleting, preserving historical reservations. Categories with equipment assigned cannot be deleted.

---

## 2. Tech Stack & Runtime

From `package.json`:
- **Framework**: `next` (`^16.0.0`, App Router, tested with Next.js `16.4.6`)
- **UI**: `react` (`^19.2.0`), `react-dom` (`^19.2.0`), `lucide-react` (`^0.468.0`), `tailwindcss` (`^4.1.0` via `@tailwindcss/postcss`)
- **Language**: `typescript` (`^5.9.0`, strict mode, `@/*` path alias to repo root `./*`)
- **Auth**: `better-auth` (`^1.6.0`) + `@better-auth/drizzle-adapter` (`^1.6.0`)
- **Database / ORM**: `mysql2` (`^3.15.0`) + `drizzle-orm` (`^0.45.0`) + `drizzle-kit` (`^0.31.0`)
- **Validation**: `zod` (`^4.0.0` — uses Zod v4 APIs such as `z.iso.date()`)
- **Runtime guard**: `server-only` (`^0.0.1`)
- **Test / Script Runner**: `tsx` (`^4.20.0`) + Node built-in `node:test` / `node:assert/strict` (tested on Node `v24.20.0`)

---

## 3. Complete File Tree & Responsibilities

### Root Configuration & Docs
- `package.json` — Scripts (`dev`, `build`, `start`, `typecheck`, `test`, `db:generate`, `db:migrate`, `db:seed`, `db:studio`) and dependencies.
- `tsconfig.json` — Strict TypeScript config (`jsx: "react-jsx"`, `moduleResolution: "bundler"`, path alias `@/* -> ./*`).
- `next.config.ts` — Next.js config; sets `serverExternalPackages: ["mysql2"]`.
- `postcss.config.mjs` — Enables `@tailwindcss/postcss` for Tailwind v4.
- `drizzle.config.ts` — Drizzle Kit config (`schema: "./lib/db/schema.ts"`, `out: "./drizzle"`, `dialect: "mysql"`). Loads `.env` and `.env.local` via `node:process` `loadEnvFile`.
- `docker-compose.yml` — Local MySQL 8.4 container definition (`gearnest` DB, port `3306`, healthcheck).
- `.env.example` — Template for `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `SEED_*` demo account credentials.
- `.env` — Local environment configuration (gitignored via `.env*` in `.gitignore`).
- `.gitignore` — Ignores `node_modules/`, `.next/`, `.env*` (except `!.env.example`), `drizzle/meta/`, `*.log`.
- `README.md` — Setup instructions, demo credentials, npm scripts, and route/API summary.
- `docs/ARCHITECTURE.md` — Concise architecture notes (schema, peak overlap & locking, access control).
- `LLMS.md` — This full codebase reference.

### Core Libraries (`lib/`)
- `lib/db/schema.ts` — Drizzle MySQL schema for all 8 tables (`users`, `sessions`, `accounts`, `verifications`, `categories`, `equipment`, `reservations`, `reservationEvents`).
- `lib/db/connection.ts` — Standalone-safe MySQL connection pool (`mysql.createPool({ uri, connectionLimit: 10, timezone: "Z", dateStrings: true, allowPublicKeyRetrieval: true })`) cached on `globalThis` in non-production, and `db = drizzle(pool, { schema, mode: "default" })`.
- `lib/db/index.ts` — `server-only` wrapper re-exporting `db` and `pool` from `./connection` for Next.js server modules.
- `lib/auth-core.ts` — Standalone-safe Better Auth factory `createAuth(database)` defining email/password auth (`minPasswordLength: 8`) and custom `user.additionalFields.role` (`defaultValue: "member"`, `input: false`).
- `lib/auth.ts` — `server-only` Better Auth instance (`export const auth = createAuth(db)` using `@/lib/db`) for Next.js server routes/layouts.
- `lib/auth-client.ts` — Client Better Auth React helper (`createAuthClient()`), exporting `authClient` (used for `useSession`, `signIn.email`, `signUp.email`, `signOut`).
- `lib/http.ts` — Request/response helpers:
  - `AppRole` (`"member" | "staff"`)
  - `currentUser(headers)` — reads session via `auth.api.getSession({ headers })`
  - `requireRole(headers, role?)` — returns `{ user }` or `{ response }` (`401` / `403`)
  - `fail(status, message)` — throws `Error("APP:<status>:<message>")` for controlled domain errors
  - `errorResponse(error, fallback)` — converts `APP:` errors to JSON HTTP responses or logs & returns `500`
  - `parsePositiveInt(raw)` — validates strict positive safe integer route params (`"12"` -> `12`, `"abc"` / `"0"` -> `null`)
- `lib/inventory-math.ts` — Pure, zero-DB, zero-`server-only` availability calculation module:
  - `InventoryCommitment` interface
  - `parseIsoDateDay(isoDate)` — converts `YYYY-MM-DD` to integer UTC day index
  - `computeAvailableQuantity(totalQuantity, commitments, rangeStart, rangeEnd, today?)` — sweep-line algorithm returning minimum available units across all days in `[rangeStart, rangeEnd]`
- `lib/inventory.ts` — DB-backed inventory queries wrapping `lib/inventory-math.ts`:
  - `availableQuantityForEquipment(executor, equipmentId, totalQuantity, startDate, endDate, excludeReservationId?)` — works with `db` or a Drizzle transaction `tx`
  - `availableQuantity(equipmentId, startDate, endDate)` — single-item lookup (returns `0` if missing or `archived`)
  - `availableQuantitiesBatch(items, startDate, endDate)` — 2-query batch computation for catalog listings
- `lib/reservations.ts` — Transactional state-transition engine:
  - Exports `StaffReservationAction` (`"approve" | "reject" | "checkout" | "return"`) and `ReservationAction` (`StaffReservationAction | "cancel"`)
  - `changeReservationStatus(id, actorId, action, note?)` — executes inside `db.transaction` with `.for("update")` locks, enforces ownership on `"cancel"`, validates state transitions, re-checks availability on `"approve"`, updates timestamps (`checkedOutAt` / `returnedAt`), and inserts into `reservationEvents`.
- `lib/reservation-queries.ts` — Shared query helper:
  - `ReservationEventView` interface
  - `getReservationEventsMap(reservationIds)` — fetches chronological `reservation_events` joined with `user.name` and `user.role`, grouped by `reservationId`.

### App Router Pages & Layouts (`app/`)
- `app/globals.css` — Tailwind v4 import (`@import "tailwindcss";`), CSS custom properties (`--ink`, `--muted`, `--line`, `--paper`, `--surface`, `--green`, `--green-dark`, `--lime`, `--warm`, `--danger`), base typography/focus styles, and shared UI utility classes (`.page-wrap`, `.section-space`, `.card`, `.eyebrow`, `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.field`, `.pill`, `.pill-pending`, `.pill-approved`, `.pill-rejected`, `.pill-cancelled`, `.pill-checked_out`, `.pill-returned`, `.error-box`, `.success-box`, `.skeleton`).
- `app/layout.tsx` — Root layout rendering `<SiteHeader />`, `{children}`, and `<SiteFooter />` with default site metadata.
- `app/page.tsx` — Public landing page: hero section, 4 value cards, `<FeaturedEquipment />`, 3-step "how it works", and CTA banner linking to `/catalog`.
- `app/catalog/page.tsx` — Public equipment catalog page wrapping `<CatalogBrowser />`.
- `app/equipment/[id]/page.tsx` — Equipment details & reservation request page wrapping `<EquipmentDetails />`.
- `app/sign-in/page.tsx` — Sign-in page rendering `<Suspense><AuthForm mode="sign-in" /></Suspense>`.
- `app/sign-up/page.tsx` — Sign-up page rendering `<Suspense><AuthForm mode="sign-up" /></Suspense>`.
- `app/dashboard/layout.tsx` — Server guard for member area: redirects to `/sign-in` if unauthenticated, or `/staff` if `user.role === "staff"`.
- `app/dashboard/page.tsx` — Client Member Dashboard: summary cards (In progress, Waiting for review, Completed), reservation history list, overdue badge, "Cancel request" button on `pending` items, and `<ReservationTimeline />`.
- `app/staff/layout.tsx` — Server guard for staff area: redirects to `/sign-in` if unauthenticated, or `/dashboard` if `user.role !== "staff"`.
- `app/staff/page.tsx` — Client Staff Overview Dashboard: 4 KPI cards (`equipment`, `pending`, `checkedOut`, `overdue`), quick links to `/staff/reservations` and `/staff/equipment`, and "Most borrowed" ranking from `/api/staff/overview`.
- `app/staff/equipment/page.tsx` — Client Collection Manager: create/edit/archive/restore equipment items (`imageUrl` optional) and create/inline-rename/delete categories.
- `app/staff/reservations/page.tsx` — Client Reservation Desk: status filters (`All`, `Pending`, `Approved`, `Checked out`, `Overdue`, `Returned`, `Declined`, `Cancelled`), approve/decline (with optional decline note form)/record checkout/record return actions, and `<ReservationTimeline />`.

### API Route Handlers (`app/api/`)
- `app/api/auth/[...all]/route.ts` — Better Auth Next.js catch-all handler (`GET`, `POST`).
- `app/api/equipment/route.ts` — `GET` public catalog search/filter (`q`, `categoryId`, `from`, `to`) with batch availability.
- `app/api/equipment/[id]/route.ts` — `GET` single non-archived equipment item with today's availability.
- `app/api/reservations/route.ts` — `GET` (current member's reservations + `events`) and `POST` (create `pending` reservation + initial `reservation_events` row).
- `app/api/reservations/[id]/cancel/route.ts` — `POST` member cancellation of own `pending` reservation.
- `app/api/staff/overview/route.ts` — `GET` staff KPI stats + top 5 returned equipment items by usage count.
- `app/api/staff/equipment/route.ts` — `GET` all equipment (including archived) + `POST` create equipment.
- `app/api/staff/equipment/[id]/route.ts` — `PATCH` update/restore equipment + `DELETE` soft-archive equipment (`archived: true`).
- `app/api/staff/categories/route.ts` — `GET` list categories, `POST` create category (409 on duplicate), `DELETE ?id=` delete unreferenced category (409 if equipment exists).
- `app/api/staff/categories/[id]/route.ts` — `PATCH` rename category (409 on duplicate).
- `app/api/staff/reservations/route.ts` — `GET` all reservations joined with equipment, category, member info, and `events`.
- `app/api/staff/reservations/[id]/action/route.ts` — `POST` execute `{ action: "approve" | "reject" | "checkout" | "return", note? }`.

### UI Components (`components/`)
- `components/SiteHeader.tsx` — Sticky header with brand logo, nav links (`Explore gear`, role-aware `Dashboard` -> `/staff` or `/dashboard`), user first name, Sign in/Sign out/Join buttons, and responsive mobile drawer.
- `components/SiteFooter.tsx` — Footer with brand link and community copy.
- `components/AuthForm.tsx` — Split-panel sign-in / sign-up form using `authClient`, supporting `?next=` redirect or role-based redirect (`/staff` vs `/dashboard`).
- `components/FeaturedEquipment.tsx` — Client component fetching `/api/equipment` and rendering up to 3 `<EquipmentCard />` items on `/`.
- `components/CatalogBrowser.tsx` — Client catalog filter bar: keyword search (120ms debounce), category select, availability select, optional `From` / `To` date range pickers, loading skeletons, and empty state.
- `components/EquipmentCard.tsx` — Card displaying `<EquipmentArt />`, category pill, name, clamped description, and availability count (`X available` / `Currently reserved`) out of total.
- `components/EquipmentArt.tsx` — Displays `imageUrl` if set, otherwise renders a category-colored Lucide icon illustration (`Audio & Video`, `Hand Tools`, `Power Tools`, `Lighting`, `Outdoor`, `Electronics`, `Workshop`, or fallback `Package`).
- `components/EquipmentDetails.tsx` — Equipment detail view with live date-range availability lookup, reservation request form (`startDate`, `endDate`, `quantity`), sign-in prompt when unauthenticated, and usage guidelines.
- `components/StatusBadge.tsx` — Renders `.pill.pill-${status}` with icon and label (`pending` -> "Pending", `approved` -> "Approved", `rejected` -> "Declined", `cancelled` -> "Cancelled", `checked_out` -> "Checked out", `returned` -> "Returned").
- `components/ReservationTimeline.tsx` — Collapsible status-history timeline showing latest note preview and full chronological `reservation_events` list.

### Database Migrations, Scripts & Tests
- `drizzle/0000_quick_blur.sql` — Initial MySQL DDL for all 8 tables and foreign keys.
- `drizzle/meta/0000_snapshot.json` & `drizzle/meta/_journal.json` — Drizzle Kit migration metadata.
- `scripts/seed.ts` — Idempotent seed script creating 6 categories, 9 sample equipment items, and 2 demo accounts (`staff` and `member` via `auth.api.signUpEmail` + role update). Uses dynamic `import()` of `lib/auth-core` and `lib/db/connection` after `loadEnvFile` so `process.env` is populated before DB/Auth init and `server-only` is never loaded.
- `tests/inventory-math.test.ts` — 6 unit tests covering `parseIsoDateDay` and `computeAvailableQuantity` edge cases.

---

## 4. Database Schema Details (`lib/db/schema.ts`)

| Table | SQL Name | Key Columns & Constraints |
|---|---|---|
| `users` | `user` | `id` (`varchar(36)` PK), `name`, `email` (unique), `emailVerified` (`boolean`), `image`, `role` (`enum('member','staff')`, default `'member'`), `createdAt`, `updatedAt` |
| `sessions` | `session` | `id` (`varchar(36)` PK), `expiresAt`, `token` (unique), `ipAddress`, `userAgent`, `userId` (FK -> `user.id` `ON DELETE CASCADE`), `createdAt`, `updatedAt` |
| `accounts` | `account` | `id` (`varchar(36)` PK), `accountId`, `providerId`, `userId` (FK -> `user.id` `ON DELETE CASCADE`), token fields, `password`, unique `(providerId, accountId)` |
| `verifications` | `verification` | `id` (`varchar(36)` PK), `identifier`, `value`, `expiresAt`, `createdAt`, `updatedAt` |
| `categories` | `categories` | `id` (`int` AI PK), `name` (`varchar(120)` unique), `description` (`text`), `createdAt` |
| `equipment` | `equipment` | `id` (`int` AI PK), `categoryId` (FK -> `categories.id` `ON DELETE RESTRICT`), `name` (`varchar(180)`), `description` (`text`), `usageGuidelines` (`text`), `quantity` (`int`, default `1`), `imageUrl` (`text`), `archived` (`boolean`, default `false`), `createdAt`, `updatedAt` |
| `reservations` | `reservations` | `id` (`int` AI PK), `memberId` (FK -> `user.id` `ON DELETE RESTRICT`), `equipmentId` (FK -> `equipment.id` `ON DELETE RESTRICT`), `quantity` (`int`), `startDate` (`date`, string `YYYY-MM-DD`), `endDate` (`date`, string `YYYY-MM-DD`), `status` (`enum('pending','approved','rejected','cancelled','checked_out','returned')`), `checkedOutAt` (`datetime`), `returnedAt` (`datetime`), `createdAt`, `updatedAt` |
| `reservationEvents` | `reservation_events` | `id` (`int` AI PK), `reservationId` (FK -> `reservations.id` `ON DELETE CASCADE`), `changedBy` (FK -> `user.id` `ON DELETE RESTRICT`), `fromStatus` (`varchar(32)`), `toStatus` (`varchar(32)`), `note` (`text`), `createdAt` |

---

## 5. Reservation State Machine & Availability Math

### Valid State Transitions (`lib/reservations.ts`)
```text
[new request] ──(POST /api/reservations)──> pending
pending  ──(staff: approve)───────────────> approved     [checks peak daily availability under FOR UPDATE lock]
pending  ──(staff: reject, note?)─────────> rejected
pending  ──(member owner: cancel)─────────> cancelled
approved ──(staff: checkout)──────────────> checked_out  [sets checkedOutAt = now]
checked_out ──(staff: return)─────────────> returned     [sets returnedAt = now; auto-notes if endDate < today]
```
Any other transition returns HTTP `409 Conflict`.

### Peak Daily Availability Sweep-Line (`lib/inventory-math.ts`)
Given `totalQuantity`, `commitments`, and query range `[rangeStart, rangeEnd]`:
1. Filter commitments to:
   - `status === "approved"` -> interval `[startDate, endDate]`
   - `status === "checked_out" && !returnedAt`:
     - If `endDate < today` (overdue): interval `[min(startDate, today), max(rangeEnd, today)]` (blocks through the end of the queried window).
     - Otherwise: interval `[min(startDate, today), endDate]`.
2. Clamp each interval to `[rangeStart, rangeEnd]`, emit `+quantity` at `clampedStart` and `-quantity` at `clampedEnd + 1` (if `clampedEnd < rangeEnd`).
3. Sort event day keys ascending, accumulate active quantity, track `peakCommitted`, and return `Math.max(0, totalQuantity - peakCommitted)`.

---

## 6. HTTP API Reference

### Public & Member Endpoints
- `GET /api/equipment?q=&categoryId=&from=YYYY-MM-DD&to=YYYY-MM-DD`
  - Returns `{ items: EquipmentWithAvailability[], categories: Category[] }`. Defaults `from`/`to` to today. Validates `to >= from` (`400` otherwise). Excludes `archived = true`.
- `GET /api/equipment/[id]`
  - Returns `{ item }` with today's `available` count (`404` if invalid ID, missing, or archived).
- `GET /api/reservations` *(auth required)*
  - Returns `{ items: [{ reservation, equipmentName, categoryName, events }] }` filtered strictly to `reservation.memberId === user.id`.
- `POST /api/reservations` *(auth required)*
  - Body: `{ equipmentId: number, quantity: number, startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD" }`.
  - Validates `endDate >= startDate`, `startDate >= today`, non-archived equipment (`404`), and `quantity <= item.quantity` (`400`). Inserts `pending` reservation + `reservation_events` row (`201 { id, status: "pending" }`).
- `POST /api/reservations/[id]/cancel` *(auth required, owner only)*
  - Cancels own `pending` reservation (`403` if another member's, `409` if not `pending`). Returns `{ item }`.

### Staff Endpoints (`requireRole(headers, "staff")` -> `401` / `403`)
- `GET /api/staff/overview`
  - Returns `{ stats: { equipment, pending, checkedOut, overdue }, popular: [{ name, uses }] }` (top 5 by `returned` reservation count).
- `GET /api/staff/equipment`
  - Returns `{ items: [{ item, categoryName }] }` including archived items.
- `POST /api/staff/equipment`
  - Body: `{ name, categoryId, description, usageGuidelines?, quantity, imageUrl? }`. Validates category exists (`400`). Returns `201 { id }`.
- `PATCH /api/staff/equipment/[id]`
  - Body: `{ name, categoryId, description, usageGuidelines?, quantity, imageUrl?, archived? }`. Returns `{ ok: true }`.
- `DELETE /api/staff/equipment/[id]`
  - Soft-archives (`archived: true`). Returns `{ ok: true }`.
- `GET /api/staff/categories` / `POST /api/staff/categories` (`{ name, description? }`, `409` on duplicate) / `DELETE /api/staff/categories?id=` (`409` if equipment references category).
- `PATCH /api/staff/categories/[id]`
  - Body: `{ name }`. Updates category name (`409` on duplicate).
- `GET /api/staff/reservations`
  - Returns `{ items: [{ reservation, equipmentName, categoryName, memberName, memberEmail, events }] }`.
- `POST /api/staff/reservations/[id]/action`
  - Body: `{ action: "approve" | "reject" | "checkout" | "return", note?: string }`. Executes transactional transition and returns `{ item }`.

---

## 7. Environment, Setup & Commands

### Environment Variables (`.env` / `.env.example`)
- `DATABASE_URL` — MySQL connection URI (e.g., `mysql://gearnest:gearnest-dev@localhost:3306/gearnest`)
- `BETTER_AUTH_SECRET` — Random secret (>= 32 chars; throws in `NODE_ENV === "production"` if omitted)
- `BETTER_AUTH_URL` — Base URL (e.g., `http://localhost:3000`)
- `SEED_STAFF_EMAIL` / `SEED_STAFF_PASSWORD` (min 8 chars) — Demo staff account created by `npm run db:seed`
- `SEED_MEMBER_EMAIL` / `SEED_MEMBER_PASSWORD` (min 8 chars) — Demo member account created by `npm run db:seed`

### Commands
```powershell
npm install                 # Install dependencies
docker compose up -d        # Start MySQL 8.4 (or use your own MySQL server)
npm run db:generate         # Generate Drizzle SQL migrations from lib/db/schema.ts
npm run db:migrate          # Apply migrations in drizzle/ to MySQL
npm run db:seed             # Seed categories, 9 equipment items, and demo staff/member users
npm run dev                 # Start Next.js development server (http://localhost:3000)
npm run typecheck           # tsc --noEmit
npm test                    # tsx --test tests/*.test.ts
npm run build               # Production build (use `npx next build --webpack` if Windows junction permissions block Turbopack)
```

### Current Verification Status
- `npm run typecheck`, `npm test` (6/6 tests), and `npx next build --webpack` (16/16 routes) all pass.
- `drizzle/0000_quick_blur.sql` is generated.
- `npm run db:migrate`, `npm run db:seed`, and live DB end-to-end flows remain to be run once a MySQL server is started/connected in `.env`.

---

## 8. Critical Conventions & Gotchas for Future Agents

1. **`server-only` boundary**: `lib/db/index.ts` imports `"server-only"`. Keep pure domain math in `lib/inventory-math.ts` (never import `lib/db` into it) so Node unit tests (`tsx --test`) and future client-safe helpers remain runnable without Next.js.
2. **Dynamic imports in `scripts/seed.ts`**: `seed.ts` loads `.env`/`.env.local` via `loadEnvFile()` and then dynamically `import()`s `../lib/auth` and `../lib/db`. Do **not** convert those back to static top-level imports, or ES module hoisting will initialize `mysql2` pool and `betterAuth` before `.env` is loaded.
3. **MySQL date strings**: `lib/db/index.ts` configures `timezone: "Z"` and `dateStrings: true` so `DATE` columns (`startDate`, `endDate`) return `"YYYY-MM-DD"` strings rather than local-timezone `Date` objects. Preserve these pool options.
4. **Role security**: `lib/auth.ts` sets `role.input: false` so public sign-up cannot self-assign `staff`. Staff promotion happens via DB update (as in `scripts/seed.ts`). Always check `requireRole(request.headers, "staff")` in `/api/staff/**` handlers.
5. **Windows Turbopack note**: On restricted Windows environments where NTFS junction creation inside `.next/node_modules/` fails with `Access is denied`, build with `npx next build --webpack`.
6. **Drizzle schema changes**: Any edit to `lib/db/schema.ts` requires running `npm run db:generate` and `npm run db:migrate` to keep `drizzle/` SQL migrations in sync.
