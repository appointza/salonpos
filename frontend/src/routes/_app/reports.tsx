import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

const Page = lazy(() => import("@/pages/Reports/Reports").then((m) => ({ default: m.Page })));


export const Route = createFileRoute("/_app/reports")({
  head: () => ({
    meta: [{ title: "Reports — Krios" }, { name: "description", content: "Revenue reports by service, stylist and period." }],
  }),
  component: Page,
});
