import { describe, expect, it } from "vitest";
import { isPublicSalonBrowserPath } from "@/pages/Book/public-route";

describe("isPublicSalonBrowserPath", () => {
  it("treats admin module paths as non-public (including invoices)", () => {
    expect(isPublicSalonBrowserPath("/invoices")).toBe(false);
    expect(isPublicSalonBrowserPath("/invoices/")).toBe(false);
    expect(isPublicSalonBrowserPath("/invoices/33")).toBe(false);
    expect(isPublicSalonBrowserPath("/customers")).toBe(false);
    expect(isPublicSalonBrowserPath("/appointments")).toBe(false);
    expect(isPublicSalonBrowserPath("/franchises")).toBe(false);
    expect(isPublicSalonBrowserPath("/dashboard")).toBe(false);
    expect(isPublicSalonBrowserPath("/pos")).toBe(false);
  });

  it("detects public salon slug routes", () => {
    expect(isPublicSalonBrowserPath("/krios-salon-group")).toBe(true);
    expect(isPublicSalonBrowserPath("/krios-salon-group/walk-in")).toBe(true);
    expect(isPublicSalonBrowserPath("/dazzler-unisex")).toBe(true);
  });

  it("excludes root and auth pages", () => {
    expect(isPublicSalonBrowserPath("/")).toBe(false);
    expect(isPublicSalonBrowserPath("/login")).toBe(false);
    expect(isPublicSalonBrowserPath("/register")).toBe(false);
  });
});
