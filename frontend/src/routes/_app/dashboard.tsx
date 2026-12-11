import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const Dashboard = lazy(() => import("@/pages/Dashboard/Dashboard").then((m) => ({ default: m.Dashboard })));

const title = "Dashboard — Krios";
const description = "Role-specific workspace home: owner, front desk, stylist or platform.";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: Dashboard,
});
