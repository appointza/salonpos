import { Outlet, createFileRoute } from "@tanstack/react-router";

function InvoicesLayout() {
  return <Outlet />;
}

export const Route = createFileRoute("/_app/invoices")({
  component: InvoicesLayout,
});