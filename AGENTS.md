# GearNest Agent Notes

## Quality workflow

- When the user asks to "Run a complete project quality audit" (or similar), use the workflow in `.opencode/commands/quality-audit.md` and run `npm run quality:audit`.
- When the user asks to fix audit findings, follow `.opencode/commands/fix-quality-issues.md`.
- Testing setup, tools, report locations, safeguards, and limitations are documented in `TESTING.md`.
- Never point test or audit commands at the development `gearnest` database. Playwright/audit runs must use the isolated `*_test` database.
- Never print secrets, API keys, passwords, tokens, or environment variable values in logs or responses.
