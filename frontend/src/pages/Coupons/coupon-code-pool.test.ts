import { describe, expect, it } from "vitest";
import { couponPoolStats } from "@/pages/Coupons/coupon-code-pool";

describe("couponPoolStats", () => {
  it("derives issued from total minus used, available, expired, and cancelled", () => {
    const stats = couponPoolStats({}, "1", {
      poolTotal: 10,
      poolUsed: 2,
      poolAvailable: 5,
      poolExpired: 1,
      poolCancelled: 0,
    } as never);
    expect(stats.total).toBe(10);
    expect(stats.used).toBe(2);
    expect(stats.available).toBe(5);
    expect(stats.issued).toBe(2);
    expect(stats.expired).toBe(1);
  });
});