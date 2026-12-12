import path from "node:path";
import { expect, test } from "../src/fixtures";
import { repoRoot } from "../src/env";
import { smokePaths } from "../src/routes";
import { orgSlug } from "../src/ui";

const ignoredConsole = /favicon|qrserver|Download the React DevTools|ResizeObserver|Failed to load resource|net::ERR_|blocked by e2e|chrome-extension/i;

test("every router screen loads without a blank page, a 5xx, or an uncaught error", async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const slug = await orgSlug(page);
  const paths = smokePaths(path.join(repoRoot, "frontend/src/routes"), { orgSlug: slug });
  expect(paths.length).toBeGreaterThan(20);
  expect(paths).toContain("/dashboard");
  expect(paths).toContain("/pos");
  expect(paths).toContain(`/${slug}`);

  const problems: string[] = [];
  for (const route of paths) {
    const errors: string[] = [];
    const onPageError = (error: Error) => errors.push(error.message);
    const onConsole = (msg: { type: () => string; text: () => string }) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (ignoredConsole.test(text)) return;
      errors.push(text);
    };
    const onResponse = (res: { status: () => number; url: () => string }) => {
      if (res.status() >= 500) errors.push(`${res.status()} ${res.url()}`);
    };
    page.on("pageerror", onPageError);
    page.on("console", onConsole);
    page.on("response", onResponse);
    try {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      if (response && response.status() >= 500) errors.push(`document ${response.status()}`);
      await expect
        .poll(async () => (await page.locator("body").innerText()).trim().length, { timeout: 20_000 })
        .toBeGreaterThan(8);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    } finally {
      page.off("pageerror", onPageError);
      page.off("console", onConsole);
      page.off("response", onResponse);
    }
    if (errors.length) problems.push(`${route}: ${[...new Set(errors)].join(" | ")}`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});
