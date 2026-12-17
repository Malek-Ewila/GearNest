# GearNest Testing & Quality Guide

This project uses local CLI tools orchestrated through npm scripts and OpenCode slash commands. No paid services or global test tooling are required, and the existing Stitch MCP configuration is unchanged.

## Quick Start

```powershell
# One-time: copy the test environment template and fill in test-only values
Copy-Item .env.test.example .env.test

# Ensure the isolated test database exists and the dev DB user has access to it
# (database name MUST end with _test; never point this at `gearnest`)
# Then run the complete audit:
npm run quality:audit
```

In OpenCode you can also type **"Run a complete project quality audit"** or run the slash command **`/quality-audit`**.

## Integrated Tools

| Area | Tool / Version | How it runs | Report location |
| --- | --- | --- | --- |
| Type checking | TypeScript `5.9.3` | `npm run typecheck` (`tsc --noEmit`) | `reports/quality-audit/<run>/typecheck.log` |
| Linting | ESLint `10.17.0` + `eslint-config-next@16.4.6` | `npm run lint` (`eslint.config.mjs`) | `reports/quality-audit/<run>/eslint.json` |
| Production build | Next.js `16.4.6` | `npm run build` | `reports/quality-audit/<run>/build.log` |
| Unit tests | Node `node:test` + `tsx` (current suite, 13 tests) | `npm test` | `reports/quality-audit/<run>/unit-tests.log` |
| E2E, authz, availability | Playwright Test `1.66.0` | `npm run test:e2e` (`e2e/`, `playwright.config.ts`) | `reports/playwright/results.json`, `results.xml`, `html/index.html`, `artifacts/` |
| Accessibility scans | `@axe-core/playwright` `4.14.1` (WCAG A/AA tags) | Part of Playwright (`e2e/accessibility.spec.ts`) or `npm run test:accessibility` | `reports/accessibility/axe-*.json`, traces/screenshots in Playwright artifacts |
| Dependency audit | `npm audit` | `npm run audit:deps` | `reports/quality-audit/<run>/dependency-audit.json` |
| Passive security scan | OWASP ZAP Docker image `ghcr.io/zaproxy/zaproxy:stable` | `npm run audit:zap` | `reports/zap/zap-baseline.{html,json,md}`, `summary.json` |
| Performance / best practices | Lighthouse `13.8.0` | `npm run audit:lighthouse` | `reports/lighthouse/<page>.report.{json,html}`, `summary.json` |
| Runtime monitoring | Sentry | **Not configured** (no package, DSN, or account) | — |

### Playwright diagnostics

`playwright.config.ts` keeps traces, screenshots, and video on failure, plus HTML/JSON/JUnit reports:

```powershell
npx playwright show-report reports/playwright/html
npx playwright show-trace reports/playwright/artifacts/<test-folder>/trace.zip
```

Playwright tests cover public smoke checks, unauthenticated/member/staff authorization boundaries, cross-user reservation access and cancellation denial, pending vs approved availability, conflicting-booking rejection, disjoint-date approvals, and automated axe scans on `/`, `/catalog`, `/sign-in`, and `/sign-up`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run quality:audit` | Complete unified audit; continues after individual failures and writes summary + detailed logs |
| `npm run typecheck` | TypeScript diagnostics |
| `npm run lint` | ESLint |
| `npm run build` | Next.js production build |
| `npm test` | Existing Node `node:test` unit suite |
| `npm run test:e2e:db` | Reset/migrate/seed **only** the isolated `*_test` database |
| `npm run test:e2e` | Reset test DB + Playwright tests (requires an existing build; run `npm run build` first) |
| `npm run test:e2e:full` | Build + reset test DB + Playwright tests |
| `npm run test:accessibility` | Reset test DB + Playwright axe specs only |
| `npm run audit:deps` | `npm audit --json` |
| `npm run audit:lighthouse` | Lighthouse against local test server (requires build) |
| `npm run audit:zap` | Passive ZAP baseline against local test server (requires Docker + build) |

## Isolated Test Database Safeguards

- `.env.test` is gitignored; copy `.env.test.example` and use test-only credentials.
- `DATABASE_URL` in `.env.test` must use `mysql://` and its database name **must end with `_test`** and must not be `gearnest`.
- Local hosts (`localhost`, `127.0.0.1`, or loopback) are allowed by default. A non-local host is rejected unless `.env.test` explicitly sets `ALLOW_REMOTE_TEST_DB=true`, and the `*_test` database-name guard still applies. Use a dedicated remote test database/service; reset scripts drop and recreate the target database.
- `.env.test` values override inherited shell variables for test scripts, preventing accidental fallback to the development database.
- `scripts/test-db-reset.ts` re-validates the database URL and database name immediately before `DROP DATABASE`/`CREATE DATABASE`; it refuses to run otherwise.
- The Playwright web server receives the guarded test `DATABASE_URL`, `BETTER_AUTH_URL`, and `BETTER_AUTH_SECRET`; `reuseExistingServer` is `false`, so an unknown server on port `3100` is rejected rather than reused.
- E2E tests create additional member accounts in the test database at runtime; no production data is used and the development `gearnest` database is never modified.
- The audit script does not print environment variables or credentials.

Local MySQL setup (optional; only needed when `.env.test` points at a local database; run manually with your local MySQL admin account and do not store admin credentials in files):

```sql
CREATE DATABASE IF NOT EXISTS gearnest_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON gearnest_test.* TO 'gearnest'@'%';
FLUSH PRIVILEGES;
```

Remote test database option: provision a Railway test-only MySQL service (or a `gearnest_test` database on a test service), set its public URL as `DATABASE_URL` in `.env.test`, and add `ALLOW_REMOTE_TEST_DB=true`. The user in that URL must be able to create/drop that `*_test` database for `npm run test:e2e:db`. Never set `ALLOW_REMOTE_TEST_DB=true` for a production database URL.

## Unified Audit & Report Analysis

`npm run quality:audit` runs in order: TypeScript → ESLint → production build → unit tests → Playwright (including axe) → npm audit → ZAP passive baseline → Lighthouse → accessibility summary. It always keeps collecting reports when a step fails. If the production build fails, server-dependent steps (Playwright, ZAP, Lighthouse) are marked **skipped** rather than run against stale artifacts.

Step statuses are explicit:

- `passed` — command succeeded and configured gate met.
- `failed` — actual test/lint/build/gate failure.
- `skipped` — not run (e.g., build failed, or no axe reports produced).
- `unavailable` — tool/dependency/service unavailable (e.g., Docker down, npm registry failure, missing build for a standalone audit script).
- `config_error` — tool configuration/fatal error or test setup failure (e.g., test DB reset failed).

Reports:

- Per-run summary: `reports/quality-audit/<timestamp>/summary.md` and `summary.json`
- Latest summary: `reports/quality-audit/latest-summary.json`
- Detailed logs/JSON: same run directory
- Tool reports: `reports/playwright/`, `reports/accessibility/`, `reports/lighthouse/`, `reports/zap/`

Never treat a failed or unavailable check as passing. Automated checks passing also does not prove the application is bug-free or secure.

## Quality Gates & Deployment Readiness

Thresholds live in `quality-gates.json`:

- TypeScript errors: `0`
- ESLint errors: `0` (warnings reported separately, non-blocking)
- Production build: required to pass
- Unit tests: required, `0` failed
- Playwright E2E: required, `0` failed, skipped tests reported as a gate issue when `allowSkipped` is `false`
- npm audit: `0` critical, `0` high (moderate/low reported as warnings)
- ZAP passive baseline: required, `0` high (`maxMedium: null` reports medium without gating; set a number to gate)
- axe accessibility: fail on `critical` / `serious` impacts, max `0` gating violations (configurable)
- Lighthouse: required, desktop preset, pages `/`, `/catalog`, `/sign-in`; thresholds performance `0.8`, accessibility `0.9`, best-practices `0.9`, SEO `0.8` (configurable)

Readiness outcomes:

- **Ready** — all required gates passed, no warnings.
- **Ready with warnings** — all required gates passed, warnings/low-medium findings exist.
- **Not ready** — any required check failed, or a required gate could not be verified (`skipped`, `unavailable`, `config_error`).

The final audit summary never claims readiness unless the configured gates actually passed.

## OpenCode Integration

- Existing Stitch MCP in `opencode.json` is preserved. No testing MCP servers were added; OpenCode uses its native shell tool to run the local npm/CLI workflow.
- Project command **`/quality-audit`** (`.opencode/commands/quality-audit.md`): runs the complete audit, reads reports, classifies findings, and produces the analysis report.
- Project command **`/fix-quality-issues`** (`.opencode/commands/fix-quality-issues.md`): investigates, makes minimal fixes, re-runs affected + regression tests, and reports before/after results without weakening checks.
- `AGENTS.md` maps the phrase “Run a complete project quality audit” to the workflow.
- `TESTING.md` is the source of truth for commands, safeguards, and limitations.

## Environment Requirements

- Node.js `24.20.0` (Lighthouse 13 requires Node `>=22.19`), npm `11.19.0`.
- MySQL 8.4 for tests: either a dedicated Railway test database with `ALLOW_REMOTE_TEST_DB=true` in `.env.test` and a database name ending in `_test`, or an optional local MySQL 8.4 instance/container (for example `docker compose up -d` with `MYSQL_PASSWORD`/`MYSQL_ROOT_PASSWORD` set in `.env`) with the `gearnest_test` database and grants. Normal development uses Railway MySQL and does not require local Docker or local MySQL.
- `.env.test` filled from `.env.test.example` (gitignored).
- Playwright Chromium already installed (`npx playwright install chromium` if missing). Lighthouse uses Playwright's Chromium executable.
- Docker Desktop running for ZAP only. The ZAP image is pulled once (`ghcr.io/zaproxy/zaproxy:stable`); Java 21 is present on this machine but the container includes its own runtime.
- `quality:audit` removes `.next` before `next build` to avoid stale Windows/Turbopack cache errors. Standalone `npm run build` may require deleting `.next` if it has been left in a broken state by an interrupted build.

## Known Limitations

- **Vitest**: `vitest@5.1.2` is present in devDependencies but is not configured or used; the canonical unit suite is the existing `node:test` tests. No duplicate runner setup was added. Use Vitest only if a clear need for its features arises.
- **Sentry**: no package, DSN, or project configuration exists. Runtime error monitoring is not integrated; adding it requires an external account/DSN.
- **OWASP ZAP**: runs only the baseline script (spider + passive rules), unauthenticated, against the local test server via `host.docker.internal:3100`. It performs no active attacks, does not test authenticated/business-logic flows, and a clean result does not prove security.
- **Accessibility**: axe-core and Lighthouse's accessibility category only catch a subset of WCAG issues. Automated pass/fail is not a compliance certification; manual keyboard, screen-reader, and usability review is still required. Axe findings are automated rule results, not confirmed user-reported defects.
- **Lighthouse**: single-run local lab measurements against public pages only; authenticated pages are not audited, and scores vary with machine load.
- **Screenshot/video traces**: retained only on failed Playwright tests; reports live under gitignored `reports/` and are overwritten on later runs (per-run summaries preserve counts/paths).
- **No CI pipeline**: tools run locally; Lighthouse CI (`@lhci/cli`) was intentionally not added because a CI server is not configured.

## Verified Results

Latest local verification of the cloud-migration changes:

- TypeScript (`npm run typecheck`): passed.
- ESLint (`npm run lint`): 0 errors and 4 non-blocking warnings remain (`@next/next/no-img-element`, two `@next/next/no-location-assign-relative-destination`, and `import/no-anonymous-default-export`).
- Production build (`npm run build`): passed. The build also passed with the local MySQL container unavailable, confirming the build does not require a live database connection.
- Node unit tests (`npm test`): 13/13 passed (including new URL/configuration and remote-test-database guard tests).
- Drizzle migration validation: `npx drizzle-kit check` passed; the isolated local `gearnest_test` database was reset, migrated, and seeded successfully against MySQL 8.4.
- Playwright E2E and axe accessibility (`npm run test:e2e`): 14/14 passed; axe-core scans reported 0 violations across `/`, `/catalog`, `/sign-in`, and `/sign-up`.
- Cloud verification: **not performed**. Railway MySQL connectivity, Vercel deployment, production environment variables, and cloud migrations still require real credentials and deployment testing.

Previously recorded local audit findings (not re-run in the latest cloud-migration verification pass):

- npm audit: 4 moderate dev-tooling findings via `drizzle-kit` → `esbuild`; 0 high/critical.
- ZAP passive baseline: 0 high, 2 medium (missing CSP header, missing anti-clickjacking header), 6 low, 2 informational.
- Lighthouse: passed the configured desktop thresholds.

These automated checks do not establish complete WCAG compliance or comprehensive security coverage; manual accessibility review and broader security testing are still required.
