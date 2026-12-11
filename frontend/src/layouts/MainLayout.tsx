import { Suspense } from "react";
import { Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

function RouteFallback() {
  return (
    <div className="animate-pulse space-y-4 p-6">
      <div className="h-8 w-48 rounded-md bg-muted" />
      <div className="h-64 rounded-xl bg-muted/70" />
    </div>
  );
}

/** Authenticated app shell — Angular-style layout with router outlet. */
export function MainLayout() {
  return (
    <AppShell>
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}
