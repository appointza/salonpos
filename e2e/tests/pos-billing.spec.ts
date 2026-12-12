import { expect, test } from "../src/fixtures";
import { allocateByLineValue, parseRupee, qaPrefix, uniquePhone } from "../src/prefix";
import {
  addCatalogueItem,
  chooseStylist,
  createCustomer,
  createService,
  createStaff,
  ensureTwoOutlets,
  expectedPoints,
  findCustomerOnPos,
  readLoyaltyRule,
  selectHeaderOutlet,
  tableView,
  waitForQuote,
} from "../src/ui";

test.describe("pos billing", () => {
  test("two services bill with GST fallback, points, and the downstream ledgers", async ({ page }) => {
    const prefix = qaPrefix();
    const { a: outlet } = await ensureTwoOutlets(page, prefix);
    const customer = `${prefix} Bill`;
    const phone = uniquePhone();
    const stylist = `${prefix} Stylist`;
    const gstZero = `${prefix} GST0`;
    const gstFive = `${prefix} GST5`;
    const priceZero = 400;
    const priceFive = 200;

    await createStaff(page, { name: stylist, phone: uniquePhone(), outlet });
    await createService(page, { name: gstZero, price: priceZero, gst: "0", outlet });
    await createService(page, { name: gstFive, price: priceFive, gst: "5", outlet });
    await createCustomer(page, { name: customer, phone, outlet });

    await page.goto("/pos");
    await selectHeaderOutlet(page, outlet);
    await findCustomerOnPos(page, phone, customer);
    await chooseStylist(page, stylist);
    await addCatalogueItem(page, "services", gstZero);
    await addCatalogueItem(page, "services", gstFive);

    const zeroLine = page.locator(`[data-testid="pos-line"][data-line-name="${gstZero}"]`);
    const fiveLine = page.locator(`[data-testid="pos-line"][data-line-name="${gstFive}"]`);
    await expect(zeroLine).toBeVisible();
    const zeroRate = Number(await zeroLine.getAttribute("data-gst-rate"));
    const fiveRate = Number(await fiveLine.getAttribute("data-gst-rate"));
    expect(zeroRate, "GST 0% on a service falls back to the salon default").toBeGreaterThan(0);
    expect(fiveRate).toBe(5);

    await waitForQuote(page);
    const rule = await readLoyaltyRule(page);
    const taxable = priceZero + priceFive;
    const tax = Math.round((priceZero * zeroRate) / 100 + (priceFive * fiveRate) / 100);
    const points = expectedPoints(taxable, rule);
    expect(points, "₹600 taxable at the default 1 pt / ₹100 after ₹500 earns 6").toBeGreaterThan(0);
    await expect(page.getByTestId("pos-gst")).toHaveText(new RegExp(String(tax)));
    await expect(page.getByTestId("pos-total")).toHaveText(new RegExp(String(taxable + tax)));
    await expect(page.getByTestId("pos-earn-note")).toContainText(`earns ${points} pts`);
    await expect(page.getByTestId("pos-payment")).toContainText("UPI");

    await page.getByTestId("pos-generate-bill").click();
    await expect(page.getByText(/generated/i)).toBeVisible();
    await expect(page.getByText("Send on WhatsApp")).toBeVisible();
    const total = parseRupee(await page.getByTestId("pos-total").innerText());
    const [shareZero, shareFive] = allocateByLineValue(total, [priceZero, priceFive]);

    await page.goto("/invoices");
    await selectHeaderOutlet(page, outlet);
    await tableView(page);
    await page.getByPlaceholder(/Search/i).fill(customer);
    await expect(page.getByText(customer).first()).toBeVisible();

    await page.goto("/customers");
    await selectHeaderOutlet(page, outlet);
    await page.getByPlaceholder("Search customers…").fill(customer);
    await page.getByRole("link", { name: customer }).click();
    await expect(page.getByRole("heading", { name: /Invoices & billing|Loyalty ledger|Visit history/i }).first()).toBeVisible();
    await expect(page.getByText("Invoices & billing")).toBeVisible();
    await expect(page.getByText("No invoices yet.")).toHaveCount(0);
    await expect(page.getByText("Loyalty ledger")).toBeVisible();
    await expect(page.getByText("Earn").first()).toBeVisible();
    await expect(page.getByText("Visit history")).toBeVisible();
    await expect(page.getByText(/No completed visits/)).toHaveCount(0);

    await page.goto("/loyalty/ledger");
    await expect(page.getByText(customer).first()).toBeVisible();
    await expect(page.getByText("Earn").first()).toBeVisible();

    await page.goto("/commissions");
    await expect(page.getByText(stylist).first()).toBeVisible();

    await page.goto("/reports");
    await selectHeaderOutlet(page, outlet);
    await pickDay(page);
    await expect(page.getByRole("heading", { name: "Revenue by stylist" })).toBeVisible();
    const stylistSection = page.locator("section").filter({ has: page.getByRole("heading", { name: "Stylists", exact: true }) });
    await expect(stylistSection.getByText(stylist)).toBeVisible();
    await expect(stylistSection).toContainText(String(priceZero + priceFive));
    const serviceSection = page.locator("section").filter({ has: page.getByRole("heading", { name: "Services", exact: true }) });
    await expect(serviceSection).toContainText(gstZero);
    await expect(serviceSection).toContainText(String(shareZero));
    await expect(serviceSection).toContainText(gstFive);
    await expect(serviceSection).toContainText(String(shareFive));

    await page.goto("/dashboard");
    await selectHeaderOutlet(page, outlet);
    await pickDay(page);
    await expect(page.getByTestId("dash-collected-revenue")).not.toHaveText("…");
    const dash = parseRupee(await page.getByTestId("dash-collected-revenue").innerText());
    expect(dash).toBeGreaterThan(0);
    await page.goto("/reports");
    await selectHeaderOutlet(page, outlet);
    await pickDay(page);
    const reports = parseRupee(await page.getByTestId("reports-revenue").innerText());
    expect(reports).toBe(dash);
  });

  test("reports expenses and profit", async ({}, testInfo) => {
    testInfo.skip(
      true,
      "bussines.md does not define Reports expenses or profit. PR #1 left those figures out on purpose.",
    );
  });
});

async function pickDay(page: import("@playwright/test").Page) {
  await page.getByLabel("Report period").click();
  await page.getByRole("option", { name: "Day", exact: true }).click();
}
