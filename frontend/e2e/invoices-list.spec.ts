import { test, expect } from "@playwright/test";

const adminPhone = process.env.E2E_ADMIN_PHONE ?? "9080704227";
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? "";

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel(/mobile|phone/i).fill(adminPhone);
  await page.getByRole("button", { name: /continue|next|identify/i }).click();
  await page.getByLabel(/password/i).fill(adminPassword);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
}

async function expectInvoicesListed(page: import("@playwright/test").Page) {
  await expect(page.getByText(/0 of 0/i)).toHaveCount(0, { timeout: 30_000 });
  await expect(page.getByText("INV-33").first()).toBeVisible({ timeout: 30_000 });
  const countLabel = page.getByText(/\d+ of \d+ records/i);
  await expect(countLabel).toBeVisible();
  const text = await countLabel.innerText();
  const match = text.match(/(\d+) of (\d+) records/i);
  expect(match).not.toBeNull();
  expect(Number(match?.[2])).toBeGreaterThan(0);
}

test.describe("admin invoices list", () => {
  test.beforeEach(() => {
    test.skip(!process.env.E2E_API_URL, "Set E2E_API_URL for live API e2e");
    test.skip(!adminPassword, "Set E2E_ADMIN_PASSWORD for login e2e");
  });

  test("direct load, reload, and navigation keep rows (3 cycles)", async ({ page }) => {
    await login(page);

    for (let cycle = 0; cycle < 3; cycle += 1) {
      await page.goto("/invoices");
      await expectInvoicesListed(page);

      await page.reload();
      await expectInvoicesListed(page);

      await page.goto("/customers");
      await page.goto("/invoices");
      await expectInvoicesListed(page);
    }
  });
});