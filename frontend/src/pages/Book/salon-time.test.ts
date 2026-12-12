import { describe, expect, it } from "vitest";
import { salonTimestamp, salonToday } from "@/pages/Book/salon-time";

describe("salon time", () => {
  it("treats 14:30 as 09:00 UTC, not the browser zone", () => {
    expect(salonTimestamp("2026-12-12", "14:30")).toBe(Date.UTC(2026, 11, 12, 9, 0, 0));
  });

  it("uses the India calendar date around UTC midnight", () => {
    expect(salonToday(new Date("2026-12-12T20:00:00.000Z"))).toBe("2026-12-13");
    expect(salonToday(new Date("2026-12-12T06:44:00.000Z"))).toBe("2026-12-12");
  });
});
