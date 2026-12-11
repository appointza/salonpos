import { describe, expect, it } from "vitest";
import { parseLocationSearchParam } from "@/pages/Book/parse-loc-search";

describe("parseLocationSearchParam", () => {
  it("strips JSON-style quotes", () => {
    expect(parseLocationSearchParam('"4"')).toBe(4);
  });

  it("accepts numbers", () => {
    expect(parseLocationSearchParam(4)).toBe(4);
  });

  it("rejects zero", () => {
    expect(parseLocationSearchParam(0)).toBeUndefined();
  });
});