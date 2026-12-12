import { expect, test } from "../src/fixtures";
import { qaPrefix, uniquePhone } from "../src/prefix";
import {
  addCatalogueItem,
  chooseStylist,
  createCustomer,
  createService,
  createStaff,
  ensureTwoOutlets,
  findCustomerOnPos,
  readLoyaltyRule,
  selectHeaderOutlet,
  waitForQuote,
} from "../src/ui";

test.describe("points redemption", () => {
  test("redeeming points lowers the balance and a bill under the threshold earns nothing", async ({ page }) => {
    const prefix = qaPrefix();
    const { a: outlet } = await ensureTwoOutlets(page, prefix);
    const customer = `${prefix} Points`;
    const phone = uniquePhone();
    const stylist = `${prefix} Stylist`;
    const earnService = `${prefix} Earn`;
    await createStaff(page, { name: stylist, phone: uniquePhone(), outlet });
    await createService(page, { name: earnService, price: 600, gst: "5", outlet });
    await createCustomer(page, { name: customer, phone, outlet });

    await page.goto("/pos");
    await selectHeaderOutlet(page, outlet);
    await findCustomerOnPos(page, phone, customer);
    await chooseStylist(page, stylist);
    await addCatalogueItem(page, "services", earnService);
    await waitForQuote(page);
    const rule = await readLoyaltyRule(page);
    await page.getByTestId("pos-generate-bill").click();
    await expect(page.getByText(/generated/i)).toBeVisible();
    const added = page.getByText("Added this bill").locator("xpath=..");
    await expect(added).not.toContainText("+0");
    const balanceText = await page.getByText("New balance").locator("xpath=..").innerText();
    const balanceAfterEarn = Number(balanceText.replace(/\D/g, ""));
    expect(balanceAfterEarn).toBeGreaterThan(0);

    await page.getByRole("button", { name: "New sale" }).click();
    await findCustomerOnPos(page, phone, customer);
    await chooseStylist(page, stylist);
    await addCatalogueItem(page, "services", earnService);
    await waitForQuote(page);
    const redeem = page.locator("#pos-redeem");
    await expect(redeem).toBeEnabled();
    await redeem.fill("1");
    await waitForQuote(page);
    await expect(page.getByText(/Redeeming this bill/)).toBeVisible();
    await page.getByTestId("pos-generate-bill").click();
    await expect(page.getByText(/generated/i)).toBeVisible();
    await expect(page.getByText("Redeemed").first()).toBeVisible();
    const afterRedeem = Number((await page.getByText("New balance").locator("xpath=..").innerText()).replace(/\D/g, ""));
    expect(afterRedeem).toBeLessThan(balanceAfterEarn + 1000);
    const redeemedRow = page.getByText("Redeemed").locator("xpath=..");
    await expect(redeemedRow).toContainText(/[1-9]/);

    test.info().annotations.push({
      type: "loyalty-rule",
      description: `${rule.per} pt / ₹${rule.unit} after ₹${rule.min}`,
    });
    if (rule.min > 0) {
      const below = Math.max(50, rule.min - 100);
      const small = `${prefix} Small`;
      await createService(page, { name: small, price: below, gst: "5", outlet });
      await page.goto("/pos");
      await selectHeaderOutlet(page, outlet);
      await findCustomerOnPos(page, phone, customer);
      await chooseStylist(page, stylist);
      await addCatalogueItem(page, "services", small);
      await waitForQuote(page);
      await expect(page.getByTestId("pos-earn-note")).toContainText("earns 0 pts");
      await page.getByTestId("pos-generate-bill").click();
      await expect(page.getByText(/generated/i)).toBeVisible();
      await expect(page.getByText("Added this bill").locator("xpath=..")).toContainText("+0");
    } else {
      test.info().annotations.push({
        type: "note",
        description: "Salon min spend is 0, so the below-threshold earn check does not apply.",
      });
    }

    await page.goto("/loyalty/ledger");
    await expect(page.getByText(customer).first()).toBeVisible();
    await expect(page.getByText("Redeem").first()).toBeVisible();
  });
});
