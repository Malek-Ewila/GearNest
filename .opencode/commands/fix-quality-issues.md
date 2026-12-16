---
description: Investigate and fix issues found by the quality audit, then retest
---

Fix the identified quality issues in GearNest using this workflow:

1. Read the latest `reports/quality-audit/latest-summary.json` and the relevant detailed reports/logs referenced by it. Investigate before editing.
2. Explain the root cause briefly, distinguishing confirmed facts from likely causes.
3. Implement the smallest appropriate fix. Do not weaken security checks, remove assertions, skip tests, or lower quality thresholds to make results pass. Do not edit tests to pass unless the tests themselves are demonstrably wrong.
4. Re-run the affected test/tool and relevant regression tests (typecheck, lint, unit, E2E, and related audit steps).
5. Confirm whether the fix resolved the original finding and report before/after results.
6. Ask for approval before destructive operations, database resets outside the isolated `*_test` database, major architectural changes, or anything affecting real user data.

Never print secrets, tokens, credentials, or environment variable values.
