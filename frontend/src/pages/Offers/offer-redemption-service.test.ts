import { describe, expect, it } from "vitest";
import { listOffersForPublicGuest } from "@/pages/Offers/offer-redemption-service";
import type { Db } from "@/store";

describe("listOffersForPublicGuest", () => {
  it("includes New customer offer with title only (value in description path)", () => {
    const db: Db = {
      qrOffers: [
        {
          id: 1,
          orgId: 4,
          locationId: 4,
          title: "Welcome 10% off",
          description: "",
          offerType: "",
          eligibleSegment: "New customer",
          status: "Active",
          value: 10,
        },
      ],
    };
    const offers = listOffersForPublicGuest(db, {
      orgId: 4,
      locationId: 4,
      treatAsNewGuest: true,
    });
    expect(offers).toHaveLength(1);
    expect(String(offers[0]?.["title"])).toBe("Welcome 10% off");
  });
});