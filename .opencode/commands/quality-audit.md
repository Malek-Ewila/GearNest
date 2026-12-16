---
description: Run the complete project quality audit and analyze all reports
---

Run a complete project quality audit for GearNest.

Follow `TESTING.md` and execute:

`npm run quality:audit`

Then read `reports/quality-audit/latest-summary.json` (or the newest `reports/quality-audit/<timestamp>/summary.md`) and the detailed reports it references. Produce a concise report containing:

1. Test/tool name and explicit status (`passed`, `failed`, `skipped`, `unavailable`, `config_error`). Never turn a failure into a pass.
2. Counts of passed/failed/skipped tests when available, plus exact error messages and relevant file locations.
3. Findings classified as Critical, High, Medium, Low, or Informational, with plain-English impact, likely root cause (clearly marked as hypothesis vs confirmed fact), recommended fix, and whether it blocks deployment.
4. Clear separation of application defects, test/configuration problems, environment failures, tool limitations, and non-blocking recommendations.
5. The configured quality-gate outcome and deployment-readiness assessment (`ready`, `ready_with_warnings`, or `not_ready`). Do not claim deployment readiness unless the configured gates actually passed.

Include the run directory path and key report locations. Do not print secrets or environment variable values. Do not modify files unless the user asks for fixes.
