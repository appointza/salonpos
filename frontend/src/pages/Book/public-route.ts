const ADMIN_PREFIXES = [
  "/login",
  "/register",
  "/dashboard",
  "/pos",
  "/coupons",
  "/prize-wheel",
  "/settings",
  "/reports",
  "/platform",
  "/nearby",
  "/book",
  "/walk-in",
  "/qr/",
  "/privacy",
  "/forgot-password",
  "/child-safety",
  "/_app",
];

/** True for `/{slug}` and `/{slug}/walk-in` public salon pages (not admin). */
export function isPublicSalonBrowserPath(pathname: string): boolean {
  const path = pathname.split("?")[0]?.replace(/\/+$/, "") || "/";
  if (path === "/" || ADMIN_PREFIXES.some((p) => path.startsWith(p))) return false;
  return /^\/[a-z0-9][a-z0-9-]*(\/walk-in)?$/i.test(path);
}