import { describe, expect, it } from "vitest";
import { rowToEntity } from "@/entity-row";

describe("rowToEntity imageId", () => {
  it("serializes imageId as string not number", () => {
    const entity = rowToEntity<{ imageId?: string }>({ id: 0, imageId: "" });
    expect(typeof entity.imageId).toBe("string");
    expect(entity.imageId).toBe("");
  });
});