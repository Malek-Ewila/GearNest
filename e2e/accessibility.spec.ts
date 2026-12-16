import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

type QualityGates = {
  accessibility: {
    failOnImpacts: string[];
    maxViolations: number;
  };
};

function gates(): QualityGates {
  return JSON.parse(readFileSync("quality-gates.json", "utf8")) as QualityGates;
}

const pagesToScan = [
  { name: "home", path: "/" },
  { name: "catalog", path: "/catalog" },
  { name: "sign-in", path: "/sign-in" },
  { name: "sign-up", path: "/sign-up" },
];

test.describe("Automated accessibility scans (axe-core)", () => {
  for (const target of pagesToScan) {
    test(`${target.path} has no unexpected serious or critical axe violations`, async ({ page }, testInfo) => {
      await page.goto(target.path);
      await page.waitForLoadState("networkidle");

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      const config = gates().accessibility;
      const report = {
        page: target.path,
        scannedAt: new Date().toISOString(),
        standard: "WCAG 2.0/2.1/2.2 A + AA automated rules subset (axe-core)",
        limitation:
          "Automated scans detect only a subset of accessibility issues and do not establish full WCAG compliance.",
        violationCount: results.violations.length,
        violationsByImpact: results.violations.reduce<Record<string, number>>((acc, violation) => {
          const impact = violation.impact ?? "unknown";
          acc[impact] = (acc[impact] ?? 0) + 1;
          return acc;
        }, {}),
        violations: results.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact ?? null,
          help: violation.help,
          description: violation.description,
          helpUrl: violation.helpUrl,
          nodes: violation.nodes.map((node) => ({
            target: node.target,
            failureSummary: node.failureSummary ?? null,
          })),
        })),
      };

      mkdirSync("reports/accessibility", { recursive: true });
      const reportPath = `reports/accessibility/axe-${target.name}.json`;
      writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");
      await testInfo.attach(`axe-${target.name}`, {
        path: reportPath,
        contentType: "application/json",
      });

      const gatingViolations = results.violations.filter((violation) =>
        config.failOnImpacts.includes(violation.impact ?? ""),
      );
      const details = gatingViolations
        .map((violation) => `${violation.id} (${violation.impact}): ${violation.help}`)
        .join("\n");
      expect(
        gatingViolations.length,
        `Axe violations at configured failure impacts (${config.failOnImpacts.join(", ")}):\n${details}\nFull report: ${reportPath}`,
      ).toBeLessThanOrEqual(config.maxViolations);
    });
  }
});
