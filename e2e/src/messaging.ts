import type { Page } from "@playwright/test";

/**
 * Outbound WhatsApp, SMS, email and OTP. The suite stubs these and fails the
 * test if any spec actually calls them. Campaign Send / Launch is never clicked.
 */
export function isOutboundMessage(url: string, method: string) {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return false;
  const u = url.toLowerCase();
  if (u.includes("/api/auth/sendotp")) return true;
  if (u.includes("graph.facebook.com")) return true;
  if (u.includes("graph.instagram.com")) return true;
  if (/\/api\/[^/]*(whatsapp|sms|mail|email)[^/]*\/(insert|save|send|launch)/i.test(url)) return true;
  if (/\/api\/campaign\/(send|launch)/i.test(url)) return true;
  if (/twilio|msg91|textlocal|sendgrid/i.test(u)) return true;
  return false;
}

export async function installMessageGuard(page: Page) {
  const hits: string[] = [];
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (!isOutboundMessage(url, request.method())) {
      await route.continue();
      return;
    }
    hits.push(`${request.method()} ${url}`);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ item: { ok: true, hint: "blocked by e2e" } }),
    });
  });
  return hits;
}
