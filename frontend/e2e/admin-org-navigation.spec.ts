import { test, expect } from "@playwright/test";

const adminPhone = process.env.E2E_ADMIN_PHONE ?? "9080704227";
const orgName = process.env.E2E_ORG_NAME ?? "Dazzler";

const sidebarPaths = [
  "/dashboard",
  "/pos",
  "/invoices",
  "/customers",
  "/appointments",
  "/coupons",
  "/reports",
  "/settings",
  "/prize-wheel",
  "/memberships",
];

test.describe("admin org context", () => {
  test.beforeEach(() => {
    test.skip(!process.env.E2E_API_URL, "Set E2E_API_URL for live API e2e");
  });

  test("org name persists across navigation loops", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/mobile|phone/i).fill(adminPhone);
    await page.getByRole("button", { name: /sign in|login|continue/i }).click();
    await expect(page.getByText(orgName, { exact: false })).toBeVisible({ timeout: 30_000 });

    for (let loop = 0; loop < 3; loop += 1) {
      for (const path of sidebarPaths) {
        await page.goto(path);
        await expect(page.getByText("No organization")).toHaveCount(0);
        await expect(page.getByText(orgName, { exact: false })).toBeVisible();
      }
      await page.reload();
    }

    await page.goto("/invoices");
    await expect(page.getByText(/0 of 0/)).toHaveCount(0);
    await page.goto("/customers/47");
    await expect(page.getByText(/invoice/i).first()).toBeVisible({ timeout: 20_000 });
  });
});