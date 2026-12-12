import { expect, test } from "../src/fixtures";
import { login, signOut } from "../src/auth";
import { requireAdmin } from "../src/env";

test.describe("auth", () => {
  test("login reaches the workspace and sign out returns home", async ({ page }) => {
    const admin = requireAdmin();
    await login(page, admin);
    await expect(page).toHaveURL(/\/(dashboard|platform)/);
    await signOut(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("a wrong password shows an error and stays on login", async ({ page }) => {
    const admin = requireAdmin();
    await page.goto("/login");
    await page.getByLabel("Mobile number or business email").fill(admin.mobile);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: "Enter password" })).toBeVisible();
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in to workspace" }).click();
    await expect(page.locator("[data-sonner-toast]")).toContainText(/invalid|password|incorrect|unauthorized|denied/i);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Enter password" })).toBeVisible();
  });
});
