/** First URL segment of authenticated admin (and other non-public) routes. */
const ADMIN_FIRST_SEGMENTS = new Set([
  "_app",
  "login",
  "register",
  "forgot-password",
  "privacy",
  "child-safety",
  "platform",
  "nearby",
  "book",
  "walk-in",
  "qr",
  "dashboard",
  "front-desk",
  "pos",
  "invoices",
  "customers",
  "appointments",
  "services",
  "staff",
  "shifts",
  "attendance",
  "leaves",
  "payroll",
  "commissions",
  "inventory",
  "vendors",
  "expenses",
  "feedback",
  "franchises",
  "memberships",
  "growth",
  "loyalty",
  "offers",
  "coupons",
  "prize-wheel",
  "scratch-card",
  "campaigns",
  "reports",
  "settings",
  "setup",
  "bill",
  "roles",
  "users",
  "subscription",
  "brand-apps",
]);

/** True for `/{slug}` and `/{slug}/walk-in` public salon pages (not admin). */
export function isPublicSalonBrowserPath(pathname: string): boolean {
  const path = pathname.split("?")[0]?.replace(/\/+$/, "") || "/";
  if (path === "/") return false;
  const first = path.split("/").filter(Boolean)[0]?.toLowerCase() ?? "";
  if (!first || ADMIN_FIRST_SEGMENTS.has(first)) return false;
  return /^\/[a-z0-9][a-z0-9-]*(\/walk-in)?$/i.test(path);
}
