import { describe, expect, it } from "vitest";
import {
  describePendingReward,
  refereeIdFromReference,
} from "@/pages/Loyalty/rewards/pending-reward-label";
import type { Db } from "@/store";

describe("pending reward labels", () => {
  const db: Db = {
    customers: [
      { id: 17, orgId: 4, name: "Priya", phone: "9000000017" },
      { id: 15, orgId: 4, name: "Host", phone: "9000000015" },
    ],
    organizations: [{ id: 4, orgId: 4, name: "Salon" }],
    wheelSpins: [
      {
        id: 11,
        orgId: 4,
        customerId: 15,
        label: "Referral · Flat discount",
        status: "Pending",
        source: "referral",
        referenceId: 170,
        createdAt: "2026-12-01",
      },
      {
        id: 12,
        orgId: 4,
        customerId: 15,
        label: "Referral · Flat discount",
        status: "Pending",
        source: "referral",
        referenceId: 180,
        createdAt: "2026-12-03",
      },
      {
        id: 13,
        orgId: 4,
        customerId: 15,
        label: "10% off",
        status: "Pending",
        source: "walk-in",
        spunAt: "2026-12-04",
        expiresAt: "2027-01-03",
      },
    ],
  };

  it("decodes referral guest id from referenceId", () => {
    expect(refereeIdFromReference(170)).toBe("17");
    expect(refereeIdFromReference(171)).toBe("17");
  });

  it("distinguishes identical referral rewards by referee, date, and id", () => {
    const a = describePendingReward(db, db.wheelSpins![0]!, "wheel");
    const b = describePendingReward(db, db.wheelSpins![1]!, "wheel");
    expect(a.title).toBe(b.title);
    expect(a.detail).toContain("Referral · Priya");
    expect(a.detail).toContain("won 2026-12-01");
    expect(a.detail).toContain("#11");
    expect(b.detail).toContain("#12");
    expect(a.detail).not.toBe(b.detail);
  });

  it("shows game source, won date, expiry, and short id for walk-in wheel prizes", () => {
    const c = describePendingReward(db, db.wheelSpins![2]!, "wheel");
    expect(c.detail).toContain("Walk in");
    expect(c.detail).toContain("won 2026-12-04");
    expect(c.detail).toContain("exp 2027-01-03");
    expect(c.detail).toContain("#13");
  });
});
