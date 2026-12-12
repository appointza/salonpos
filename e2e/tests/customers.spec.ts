import { expect, test } from "../src/fixtures";
import { qaPrefix, uniquePhone } from "../src/prefix";
import { createCustomer, ensureTwoOutlets, selectHeaderOutlet } from "../src/ui";

test.describe.configure({ mode: "serial" });

test.describe("customers", () => {
  const prefix = qaPrefix();
  const phone = uniquePhone();
  const nameA = `${prefix} Outlet A`;
  const nameB = `${prefix} Outlet B`;
  let outletA = "";
  let outletB = "";

  test("same phone is allowed at a second outlet and rejected again at the first", async ({ page }) => {
    const outlets = await ensureTwoOutlets(page, prefix);
    outletA = outlets.a;
    outletB = outlets.b;

    await createCustomer(page, { name: nameA, phone, outlet: outletA });
    await selectHeaderOutlet(page, outletA);
    await expect(page.getByRole("link", { name: nameA })).toBeVisible();

    await createCustomer(page, { name: nameB, phone, outlet: outletB });
    await selectHeaderOutlet(page, outletB);
    await expect(page.getByRole("link", { name: nameB })).toBeVisible();
    await expect(page.getByRole("link", { name: nameA })).toHaveCount(0);

    await page.getByRole("button", { name: "Create customer" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Full name").fill(`${prefix} Duplicate`);
    await dialog.locator("#customer-phone").fill(phone);
    await dialog.getByTestId("customer-outlet").click();
    await page.getByRole("option", { name: outletA, exact: true }).click();
    await dialog.getByRole("button", { name: "Create customer" }).click();
    await expect(dialog.getByRole("alert")).toContainText(/already has a customer at this outlet/i);
    await expect(dialog).toBeVisible();
  });
});
