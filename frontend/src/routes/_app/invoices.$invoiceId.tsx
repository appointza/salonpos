import { useLayoutEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { InvoiceDetailPage } from "@/pages/Invoices/InvoiceDetail";

const title = "Invoice detail — Krios";

export const Route = createFileRoute("/_app/invoices/$invoiceId")({
  head: () => ({
    meta: [{ title }],
  }),
  component: function InvoiceDetailRoute() {
    useLayoutEffect(() => {
      document.title = title;
    }, []);
    return <InvoiceDetailPage />;
  },
});