import { expect, test } from "../src/fixtures";
import { istDate, qaPrefix, uniquePhone } from "../src/prefix";
import { createCustomer, ensureTwoOutlets, openCreate, pickOption, submitDialog, tableView } from "../src/ui";

test.describe("memberships", () => {
  test("plan can be created, the member customer dropdown is populated, and the list shows names", async ({ page }) => {
    const prefix = qaPrefix();
    const { a: outlet } = await ensureTwoOutlets(page, prefix);
    const customer = `${prefix} Member`;
    const plan = `${prefix} Plan`;
    const phone = uniquePhone();
    await createCustomer(page, { name: customer, phone, outlet });

    await page.goto("/memberships");
    await page.getByRole("button", { name: "1. Plans" }).click();
    const planDialog = await openCreate(page, "Create Membership plan");
    await planDialog.getByLabel("Plan name").fill(plan);
    await planDialog.getByLabel("Sell price").fill("100");
    await planDialog.getByLabel("Valid for (months)").fill("1");
    await pickOption(page, planDialog.locator("#status"), "Active");
    await submitDialog(planDialog, "Create Membership plan");

    await page.getByRole("button", { name: "2. Members" }).click();
    const memberDialog = await openCreate(page, "Create member");
    await memberDialog.locator("#customerId").click();
    const option = page.getByRole("option", { name: new RegExp(customer) });
    await expect(option).toBeVisible();
    await expect(option).not.toHaveText(/^\d+$/);
    await option.click();
    await pickOption(page, memberDialog.locator("#plan"), new RegExp(plan));
    const start = memberDialog.getByLabel("Starts");
    if (!(await start.inputValue())) await start.fill(istDate(0));
    await submitDialog(memberDialog, "Create member");

    await tableView(page);
    const row = page.getByRole("row", { name: new RegExp(plan) });
    await expect(row).toContainText(customer);
    await expect(row.getByRole("cell", { name: customer, exact: true })).toBeVisible();
  });
});
