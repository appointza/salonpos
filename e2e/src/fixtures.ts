import { test as base, expect } from "@playwright/test";
import { installMessageGuard } from "./messaging";
import { cleanupCreated, trackFromResponse } from "./registry";

export const test = base.extend({
  page: async ({ page }, use) => {
    const hits = await installMessageGuard(page);
    page.on("response", async (response) => {
      const url = response.url();
      if (response.status() >= 400) return;
      const post = response.request().postData() || "";
      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      const blob = `${post}\n${JSON.stringify(body ?? "")}`;
      if (!/QA TEST E2E/i.test(blob) && !/\/CompleteSale$/i.test(url)) return;
      trackFromResponse(url, body);
    });
    await use(page);
    expect(hits, `A test called a messaging endpoint: ${hits.join(", ")}`).toEqual([]);
  },
});

test.afterAll(async () => {
  await cleanupCreated();
});

export { expect };
