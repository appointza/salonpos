import { describe, expect, it } from "vitest";
import { publicSalonBookingUrl } from "@/pages/Loyalty/referral-share-url";

describe("publicSalonBookingUrl", () => {
  it("builds slug, loc and ref consistently", () => {
    const url = publicSalonBookingUrl({
      slug: "dazzler",
      locationId: 4,
      code: "QATE0032",
      origin: "https://book.example.com",
    });
    expect(url).toBe("https://book.example.com/dazzler?loc=4&ref=QATE0032");
  });

  it("walk-in variant keeps the same query shape", () => {
    const url = publicSalonBookingUrl({
      slug: "dazzler",
      locationId: 4,
      code: "QATE0032",
      walkIn: true,
      origin: "https://book.example.com",
    });
    expect(url).toBe("https://book.example.com/dazzler/walk-in?loc=4&ref=QATE0032");
  });
});