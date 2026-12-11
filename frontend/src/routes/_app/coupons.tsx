import { lazy, useLayoutEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

const CouponsLayout = lazy(() => import("@/pages/Coupons/Coupons").then((m) => ({ default: m.CouponsLayout })));

const title = "Coupon management — Krios";
const description = "Create coupon schemes, generate code pools, and track redemptions at POS.";

export const Route = createFileRoute("/_app/coupons")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: function CouponsRoute() {
    useLayoutEffect(() => {
      document.title = title;
    }, []);
    return <CouponsLayout />;
  },
});
