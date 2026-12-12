import { expect, test } from "../src/fixtures";
import { istDate, qaPrefix, uniquePhone } from "../src/prefix";
import {
  createCustomer,
  createService,
  createStaff,
  ensureTwoOutlets,
  openCreate,
  pickOption,
  selectHeaderOutlet,
  submitDialog,
  tableView,
} from "../src/ui";

test.describe("appointments", () => {
  test("customer dropdown is populated, a booking can be created, and status changes", async ({ page }) => {
    const prefix = qaPrefix();
    const { a: outlet } = await ensureTwoOutlets(page, prefix);
    const customer = `${prefix} Guest`;
    const service = `${prefix} Cut`;
    const stylist = `${prefix} Stylist`;
    await createService(page, { name: service, price: 500, gst: "18", outlet });
    await createStaff(page, { name: stylist, phone: uniquePhone(), outlet });
    await createCustomer(page, { name: customer, phone: uniquePhone(), outlet });

    await page.goto("/appointments");
    await selectHeaderOutlet(page, outlet);
    const dialog = await openCreate(page, "Create Appointment");
    await pickOption(page, dialog.locator("#customer"), new RegExp(customer));
    await dialog.locator("#appointment-service").click();
    await page.getByPlaceholder("Type to search services…").fill(service);
    await page.getByRole("option", { name: new RegExp(service) }).click();
    await pickOption(page, dialog.locator("#staff"), new RegExp(stylist));
    await dialog.getByLabel("Date").fill(istDate(1));
    await dialog.locator('input[type="time"]').fill("11:00");
    await submitDialog(dialog, "Create Appointment");

    await tableView(page);
    const row = page.getByRole("row", { name: new RegExp(customer) });
    await expect(row).toContainText("Pending");
    await row.getByRole("button", { name: /^Edit / }).click();
    const edit = page.getByRole("dialog");
    await pickOption(page, edit.locator("#status"), "Confirmed");
    await submitDialog(edit, "Save changes");
    await expect(page.getByRole("row", { name: new RegExp(customer) })).toContainText("Confirmed");
  });
});
