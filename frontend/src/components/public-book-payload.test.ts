import { describe, expect, it } from "vitest";
import { publicBookServiceIds, publicBookServiceLabel } from "@/components/public-book-payload";

describe("publicBookServiceLabel", () => {
  it("joins multiple service names", () => {
    expect(publicBookServiceLabel(["BEARD SHAVE", "Kids Haircut"])).toBe("BEARD SHAVE + Kids Haircut");
  });

  it("rejects array shape for API binding", () => {
    const label = publicBookServiceLabel(["BEARD SHAVE"]);
    expect(typeof label).toBe("string");
    expect(Array.isArray(label)).toBe(false);
  });
});

describe("publicBookServiceIds", () => {
  it("comma-separates ids", () => {
    expect(publicBookServiceIds([1, 2])).toBe("1,2");
  });
});