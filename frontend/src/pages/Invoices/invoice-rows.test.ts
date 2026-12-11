import { describe, expect, it } from "vitest";
import { enrichInvoiceRows, invoiceInLocationScope } from "@/pages/Invoices/invoice-rows";

const org = {
  orgId: 4,
  locations: [{ locationId: 4, name: "DAZZLER Unisex Beauty Salon" } as const],
};

describe("invoice rows", () => {
  it("backfills locationId from outlet name", () => {
    const [row] = enrichInvoiceRows(
      [{ id: 33, orgId: 4, outlet: "DAZZLER Unisex Beauty Salon", customer: "Test" }],
      org,
    );
    expect(String(row.locationId)).toBe("4");
  });

  it("keeps rows in outlet scope when locationId was missing before enrich", () => {
    const row = { id: 1, orgId: 4, outlet: "DAZZLER Unisex Beauty Salon" };
    expect(invoiceInLocationScope(row, 4, org.locations)).toBe(true);
  });
});