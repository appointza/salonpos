import { Suspense } from "react";
import { Outlet, createFileRoute, redirect, useRouterState } from "@tanstack/react-router";
import { MainLayout } from "@/layouts/MainLayout";
import { getStoredSession } from "@/context/AuthContext";
import { DataProvider } from "@/store";

function AdminAppShell() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const printOnly = /\/invoices\/[^/]+\/print\/?$/.test(pathname);
  return (
    <DataProvider>
      {printOnly ? (
        <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Preparing print…</div>}>
          <Outlet />
        </Suspense>
      ) : (
        <MainLayout />
      )}
    </DataProvider>
  );
}

export const Route = createFileRoute("/_app")({
  beforeLoad: ({ location }) => {
    const user = getStoredSession();
    if (!user) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }
  },
  component: AdminAppShell,
});
