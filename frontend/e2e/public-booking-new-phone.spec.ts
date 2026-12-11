import { test, expect } from "@playwright/test";

const slug = process.env.E2E_ORG_SLUG ?? "dazzler-unisex-beauty-salon";
const loc = process.env.E2E_LOCATION_ID ?? "4";
const newPhone = process.env.E2E_NEW_PHONE ?? `90${String(Date.now()).slice(-8)}`;

test.describe("public booking new guest", () => {
  test.beforeEach(() => {
    test.skip(!process.env.E2E_API_URL, "Set E2E_API_URL for live API e2e");
  });

  test("shows offers for new phone without ref", async ({ page }) => {

    await page.goto(`/${slug}/?loc=${loc}`);
    await page.getByLabel(/mobile|phone/i).fill(newPhone);
    await page.getByLabel(/name/i).fill("QA New Guest");
    await expect(page.getByText(/offers for you/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/checking referral/i)).toBeHidden({ timeout: 5_000 });
    await expect(page.locator("text=This page didn't load")).toHaveCount(0);
  });

  test("shows offers with referral ref", async ({ page }) => {
    await page.goto(`/${slug}/?loc=${loc}&ref=QATE0032`);
    const phone = `91${String(Date.now()).slice(-8)}`;
    await page.getByLabel(/mobile|phone/i).fill(phone);
    await page.getByLabel(/name/i).fill("QA Ref Guest");
    await expect(page.getByText(/offers for you/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/checking referral/i)).toBeHidden({ timeout: 5_000 });
  });
});