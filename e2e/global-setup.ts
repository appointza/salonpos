import { chromium, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { loginWithGuard } from "./src/auth";
import { authFile, baseURL, requireAdmin } from "./src/env";

export default async function globalSetup() {
  const admin = requireAdmin();
  mkdirSync(path.dirname(authFile), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL: baseURL(), ignoreHTTPSErrors: true });
  try {
    await loginWithGuard(page, admin);
    await expect(page).toHaveURL(/\/(dashboard|platform)/);
    await page.context().storageState({ path: authFile });
  } finally {
    await browser.close();
  }
}
