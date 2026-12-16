import { expect, test } from "@playwright/test";

test.describe("Public smoke checks", () => {
  test("home page renders its primary heading", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page).not.toHaveTitle(/error/i);
  });

  test("catalog lists seeded equipment", async ({ page }) => {
    await page.goto("/catalog");
    await expect(page.getByRole("heading", { level: 1, name: /find your next tool/i })).toBeVisible();
    await expect(page.getByText("Mirrorless Camera Kit")).toBeVisible({ timeout: 15_000 });
  });

  test("sign-in form exposes labelled email and password fields", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
    await expect(page.getByLabel(/email address/i)).toBeVisible();
    await expect(page.getByLabel(/^password/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i }).first()).toBeVisible();
  });
});
