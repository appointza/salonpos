import { describe, expect, it } from "vitest";
import { collectionKeysForPath } from "@/route-collections";

describe("collectionKeysForPath", () => {
  it("loads invoices and customers on /invoices", () => {
    expect(collectionKeysForPath("/invoices")).toEqual(["invoices", "customers"]);
    expect(collectionKeysForPath("/invoices/")).toEqual(["invoices", "customers"]);
  });

  it("loads franchises on /franchises (Outlets)", () => {
    expect(collectionKeysForPath("/franchises")).toEqual(["franchises"]);
  });
});