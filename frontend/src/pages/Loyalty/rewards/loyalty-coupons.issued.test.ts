import { describe, expect, it } from "vitest";
import { listLoyaltyCoupons, parseIssuedInvoiceId } from "@/pages/Loyalty/rewards/loyalty-coupons";
import type { Db } from "@/store";

describe("issued coupons (wheel redemptions)", () => {
  const db: Db = {
    customers: [
      { id: 17, orgId: 4, name: "Walkin4", phone: "9000000017" },
      { id: 15, orgId: 4, phone: "9000000015" },
    ],
    wheelSpins: [
      {
        id: 1,
        orgId: 4,
        locationId: 4,
        customerId: 17,
        rewardType: "Discount",
        label: "10% off",
        status: "Redeemed",
        referenceId: 30,
        spunAt: "2026-01-02",
        source: "referral",
      },
      {
        id: 2,
        orgId: 4,
        locationId: 4,
        customerId: 15,
        rewardType: "Gift",
        label: "Free serum",
        status: "Pending",
        spunAt: "2026-01-03",
        source: "walk-in",
      },
      {
        id: 3,
        orgId: 4,
        locationId: 4,
        customerId: 15,
        rewardType: "Gift",
        label: "Free serum",
        status: "Pending",
        spunAt: "2026-01-04",
        source: "referral:Priya",
      },
    ],
  };

  it("maps redeemed invoice to INV display id, not a date", () => {
    const rows = listLoyaltyCoupons(db, { orgId: 4, billSettings: { invoicePrefix: "INV" } as never });
    const redeemed = rows.find((r) => r.id === "1");
    expect(redeemed?.customerName).toBe("Walkin4");
    expect(redeemed?.redeemedAt).toMatch(/^Invoice INV-30$/);
    expect(redeemed?.redeemedInvoiceId).toBe("30");
    expect(redeemed?.redeemedAt).not.toMatch(/2026-12-05/);
  });

  it("shows phone or Deleted customer instead of Customer #", () => {
    const rows = listLoyaltyCoupons(db, { orgId: 4 });
    const phoneOnly = rows.find((r) => r.customerId === "15");
    expect(phoneOnly?.customerName).toBe("9000000015");
    const missing = listLoyaltyCoupons(
      { ...db, customers: db.customers?.filter((c) => c.id !== 17) },
      { orgId: 4 },
    ).find((r) => r.id === "1");
    expect(missing?.customerName).toBe("Deleted customer");
  });

  it("pending rewards stay distinguishable by detail (source/date)", () => {
    const rows = listLoyaltyCoupons(db, { orgId: 4 }).filter((r) => r.status === "Pending");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.detail).not.toBe(rows[1]?.detail);
  });

  it("parseIssuedInvoiceId strips Invoice prefix", () => {
    expect(parseIssuedInvoiceId("Invoice INV-30")).toBe("INV-30");
  });

  it("scheme vouchers show INV link id, not redeemedAt date", () => {
    const withVoucher: Db = {
      ...db,
      vouchers: [
        {
          id: 9,
          orgId: 4,
          locationId: 4,
          customerId: 17,
          code: "SAVE50",
          status: "Redeemed",
          invoiceId: 42,
          billId: 42,
          redeemedAt: "2026-12-05",
          schemeTitle: "Festive",
          schemeCode: "FEST",
        },
      ],
      qrOfferRedemptions: [
        {
          id: 5,
          orgId: 4,
          locationId: 4,
          customerId: 17,
          status: "Redeemed",
          invoiceId: 33,
          redeemedAt: "2026-12-05",
          offerTitle: "QR welcome",
          couponCode: "QR-1",
        },
      ],
    };
    const rows = listLoyaltyCoupons(withVoucher, { orgId: 4, billSettings: { invoicePrefix: "INV" } as never });
    const voucher = rows.find((r) => r.id === "9");
    expect(voucher?.status).toBe("Redeemed");
    expect(voucher?.redeemedAt).toBe("Invoice INV-42");
    expect(voucher?.redeemedInvoiceId).toBe("42");
    expect(voucher?.redeemedAt).not.toMatch(/2026-12-05/);
    const offer = rows.find((r) => r.id === "5");
    expect(offer?.redeemedAt).toBe("Invoice INV-33");
    expect(offer?.redeemedInvoiceId).toBe("33");
  });
});