import { useLayoutEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { InvoicePrintPage } from "@/pages/Invoices/InvoicePrint";

const title = "Print invoice — Krios";

export const Route = createFileRoute("/_app/invoices/$invoiceId/print")({
  head: () => ({
    meta: [{ title }],
  }),
  component: function InvoicePrintRoute() {
    useLayoutEffect(() => {
      document.title = title;
    }, []);
    return <InvoicePrintPage />;
  },
});