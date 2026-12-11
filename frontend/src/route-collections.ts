/** Admin routes: collections to fetch on enter (beyond CORE_LOAD_KEYS). */
export function collectionKeysForPath(pathname: string): string[] {
  const base = (pathname.split("?")[0] ?? "").replace(/\/+$/, "") || "/";
  if (base === "/coupons" || /^\/coupons\/[^/]+/.test(base)) {
    return [
      "coupons",
      "vouchers",
      "wheelSpins",
      "scratchPlays",
      "qrOfferRedemptions",
      "partnerCoupons",
      "customers",
    ];
  }
  if (base === "/offers" || base === "/loyalty/offers") {
    return ["qrOffers", "qrOfferRedemptions"];
  }
  if (base === "/memberships") {
    return ["membershipPlans", "memberships", "membershipUsage"];
  }
  if (base === "/invoices" || base.startsWith("/invoices/")) {
    return ["invoices", "customers"];
  }
  if (base === "/franchises" || base.startsWith("/franchises/")) {
    return ["franchises"];
  }
  if (base === "/dashboard") {
    return ["appointments", "customers", "invoices"];
  }
  if (base === "/reports") {
    return ["invoices", "feedback"];
  }
  if (base === "/prize-wheel") {
    return ["wheelSegments", "scratchPrizes", "loyalty"];
  }
  if (base === "/pos") {
    return [
      "customers",
      "inventory",
      "membershipPlans",
      "memberships",
      "qrOfferRedemptions",
      "wheelSpins",
      "scratchPlays",
      "partnerCoupons",
      "coupons",
    ];
  }
  if (base === "/settings") {
    return ["loyalty", "assets"];
  }
  if (base.startsWith("/customers/")) {
    return ["wheelSpins", "scratchPlays", "qrOfferRedemptions", "partnerCoupons"];
  }
  return [];
}