import { lazy, useLayoutEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

const Page = lazy(() => import("@/pages/Pos/Pos").then((m) => ({ default: m.Page })));

const title = "POS — Krios";
const description = "Search customers by phone, bill services and products, and send receipts on WhatsApp.";

function parseAppointmentSearch(raw: unknown): string | undefined {
  if (raw === null || raw === undefined || raw === "") return undefined;
  const text = String(raw).replace(/^["']+|["']+$/g, "").trim();
  return text || undefined;
}

export const Route = createFileRoute("/_app/pos")({
  validateSearch: (search: Record<string, unknown>) => ({
    appointment: parseAppointmentSearch(search.appointment),
  }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: function PosRoute() {
    useLayoutEffect(() => {
      document.title = title;
    }, []);
    return <Page />;
  },
});
