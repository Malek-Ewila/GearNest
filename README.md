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
- **Database**: MySQL 8.4 hosted on Railway + Drizzle ORM (`mysql2`)
- **Hosting**: Next.js on Vercel with a Railway MySQL database

## Environment Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Provision Railway MySQL**

   Create a MySQL service in Railway. For connections from Vercel or local development, enable **Public Networking / TCP Proxy** and use the public connection URL (`MYSQL_PUBLIC_URL`), not the private `*.railway.internal` hostname.

   Use a separate Railway test service or a dedicated `*_test` database for tests. Do not point test scripts at the production database.

3. **Configure environment variables**

   Copy `.env.example` to `.env` (or `.env.local`) and fill in the values for your environment. Never commit `.env` files or real credentials.

   | Variable | Required | Purpose |
   | --- | --- | --- |
   | `DATABASE_URL` | Yes | Railway public MySQL URL (`MYSQL_PUBLIC_URL`). URL-encode special characters in the password. |
   | `BETTER_AUTH_SECRET` | Yes | Long random secret (at least 32 characters). Required in production. |
   | `BETTER_AUTH_URL` | Yes in production | Public app URL: `http://localhost:3000` locally or `https://<your-vercel-domain>` on Vercel. |
   | `BETTER_AUTH_TRUSTED_ORIGINS` | Optional | Comma-separated extra origins, e.g. custom domains or trusted preview URLs. |
   | `ALLOWED_DEV_ORIGINS` | Optional | Comma-separated extra origins allowed to reach the Next.js dev server. |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth credentials. Add `<BETTER_AUTH_URL>/api/auth/callback/google` as an authorized redirect URI. |
   | `SEED_STAFF_*`, `SEED_MEMBER_*` | Seed only | Demo credentials used by `npm run db:seed`. Not needed for normal runtime. |
   | `NEXT_PUBLIC_APP_URL` | Not used | There is currently no code reading this variable. |

4. **Apply migrations and optionally seed**

   ```bash
   npm run db:migrate
   ```

   `drizzle/` migrations are the source of schema changes. If you modify `lib/db/schema.ts`, generate a new migration with `npm run db:generate` and review it before applying. Do not run destructive/reset commands against an existing or production database without explicit approval and a backup.

   To seed demo data into the database selected by `DATABASE_URL`:

   ```bash
   npm run db:seed
   ```

   Only run the seed against a database where demo data is intended. Use unique, non-production seed passwords.

5. **Run the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). No local Docker or local MySQL server is required when `DATABASE_URL` points at Railway.

### Optional local MySQL fallback

`docker-compose.yml` remains available for offline development or local test runs, but it is not required for normal development or deployment. If you choose to use it, set `MYSQL_PASSWORD` and `MYSQL_ROOT_PASSWORD` (and optionally `MYSQL_DATABASE`/`MYSQL_USER`) in `.env`, start the container, and point `DATABASE_URL` at the local MySQL instance you configured. Do not delete existing Docker volumes or local databases when moving to Railway.

## Deploying to Vercel

1. Push the repository to your Git provider and import it into Vercel as a Next.js project.
2. Add the Vercel environment variables:
   - `DATABASE_URL` — Railway public MySQL URL for the production database.
   - `BETTER_AUTH_SECRET` — strong production secret.
   - `BETTER_AUTH_URL` — the production URL, for example `https://your-app.vercel.app` (and update after assigning a custom domain).
   - Optional: `BETTER_AUTH_TRUSTED_ORIGINS`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
3. Apply Drizzle migrations to the Railway production database from a trusted environment with `DATABASE_URL` set to that database, or through an approved deployment workflow. Apply and verify migrations against an isolated test database first.
4. Deploy. `next build` does not require a live database connection; database connections are created at runtime by server routes and server-side auth.
5. Add the production callback URL to Google OAuth if Google sign-in is enabled.
6. Verify sign-in, catalog loading, reservations, and staff pages against the deployed URL.

### Moving existing local data safely

1. Take a backup/export of the existing local database without deleting the local database or Docker volume.
2. Provision Railway MySQL and apply the Drizzle migrations to a new empty database.
3. Import the exported data if needed, then verify row counts and key records.
4. Update local/Vercel `DATABASE_URL` values to Railway and verify the app before retiring the local database.

## Demo Accounts

After `npm run db:seed`, the staff and member accounts are created from the `SEED_STAFF_EMAIL`, `SEED_STAFF_PASSWORD`, `SEED_MEMBER_EMAIL`, and `SEED_MEMBER_PASSWORD` environment variables. Credentials are not stored in the repository.

## Scripts

- `npm run dev` — Start Next.js dev server
- `npm run build` — Production build
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run lint` — Run ESLint
- `npm test` — Run unit tests (`tsx --test tests/*.test.ts`)
- `npm run db:generate` — Generate Drizzle SQL migrations
- `npm run db:migrate` — Apply Drizzle SQL migrations
- `npm run db:seed` — Seed categories, equipment, and demo accounts
- `npm run db:studio` — Open Drizzle Studio
- `npm run test:e2e` — Reset/migrate/seed the isolated `*_test` database and run Playwright tests (requires an existing build)
- `npm run quality:audit` — Run the full local quality audit (see `TESTING.md`)

## Key Routes & APIs

- Pages: `/`, `/catalog`, `/equipment/[id]`, `/sign-in`, `/sign-up`, `/dashboard`, `/staff`, `/staff/equipment`, `/staff/reservations`
- Member APIs: `GET /api/equipment`, `GET /api/equipment/[id]`, `GET/POST /api/reservations`, `POST /api/reservations/[id]/cancel`
- Staff APIs: `GET /api/staff/overview`, `GET/POST /api/staff/equipment`, `PATCH/DELETE /api/staff/equipment/[id]`, `GET/POST/DELETE /api/staff/categories`, `PATCH /api/staff/categories/[id]`, `GET /api/staff/reservations`, `POST /api/staff/reservations/[id]/action`

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for database, concurrency, and access-control details, and [TESTING.md](TESTING.md) for test database safeguards and verification commands.
