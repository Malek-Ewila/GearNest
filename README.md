# GearNest

Community equipment inventory and reservation platform built with Next.js, Better Auth, Drizzle ORM, and MySQL.

## Features

- **Public & Member Catalog**: Search by keyword, filter by category, check real-time or date-range availability, and view equipment details and usage guidelines.
- **Reservation Workflow**: Members request equipment for specific dates and quantities, cancel pending requests, and track reservation status timelines.
- **Staff Desk & Inventory Control**: Staff manage equipment and categories (create, edit, rename, archive/restore), review pending requests with optional notes, record check-out and return, and monitor overdue loans.
- **Overbooking Prevention**: Server-side transactions lock equipment rows and compute peak daily availability across `[startDate, endDate]` before approving any request.

## Tech Stack

- **Framework**: Next.js 16 (App Router, React 19, TypeScript)
- **Styling**: Tailwind CSS v4
- **Auth**: Better Auth (`emailAndPassword` + role field `member | staff`)
- **Database**: MySQL 8.4 + Drizzle ORM (`mysql2`)

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` (or `.env.local`) and set your MySQL connection string and auth secret:

   ```env
   DATABASE_URL=mysql://gearnest:gearnest-dev@localhost:3306/gearnest
   BETTER_AUTH_SECRET=replace-with-a-random-secret-at-least-32-characters
   BETTER_AUTH_URL=http://localhost:3000
   SEED_STAFF_EMAIL=staff@gearnest.local
   SEED_STAFF_PASSWORD=gearnest-staff-demo-123
   SEED_MEMBER_EMAIL=member@gearnest.local
   SEED_MEMBER_PASSWORD=gearnest-member-demo-123
   ```

   Google sign-in is optional. Create an OAuth 2.0 Web application in the Google Cloud Console, add
   `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI, then set:

   ```env
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   ```

3. **Start MySQL** (or point `DATABASE_URL` to your own MySQL 8+ server)

   ```bash
   docker compose up -d
   ```

4. **Run migrations & seed demo data**

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   If you modify `lib/db/schema.ts`, regenerate migrations with `npm run db:generate`.

5. **Run the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Demo Accounts (after `npm run db:seed`)

Credentials are read from `.env` (`SEED_STAFF_*` and `SEED_MEMBER_*`):
- **Staff / Admin**: `staff@gearnest.local` / `gearnest-staff-demo-123`
- **Member**: `member@gearnest.local` / `gearnest-member-demo-123`

## Scripts

- `npm run dev` — Start Next.js dev server
- `npm run build` — Production build
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm test` — Run unit tests (`tsx --test tests/*.test.ts`)
- `npm run db:generate` — Generate Drizzle SQL migrations
- `npm run db:migrate` — Apply Drizzle SQL migrations
- `npm run db:seed` — Seed categories, equipment, and demo staff/member accounts

## Key Routes & APIs

- Pages: `/`, `/catalog`, `/equipment/[id]`, `/sign-in`, `/sign-up`, `/dashboard`, `/staff`, `/staff/equipment`, `/staff/reservations`
- Member APIs: `GET /api/equipment`, `GET /api/equipment/[id]`, `GET/POST /api/reservations`, `POST /api/reservations/[id]/cancel`
- Staff APIs: `GET /api/staff/overview`, `GET/POST /api/staff/equipment`, `PATCH/DELETE /api/staff/equipment/[id]`, `GET/POST/DELETE /api/staff/categories`, `PATCH /api/staff/categories/[id]`, `GET /api/staff/reservations`, `POST /api/staff/reservations/[id]/action`

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for database, concurrency, and access-control details.
