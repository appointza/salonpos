import { useEffect } from "react";
import { useParams, useSearch } from "@tanstack/react-router";
import { PublicBooking } from "@/components/PublicBooking";
import { matchTenantBySlug, publicSlug, useTenant } from "@/tenant";

export function Page() {
  const { orgSlug } = useParams({ from: "/$orgSlug/" });
  const { loc, ref } = useSearch({ from: "/$orgSlug/" });
  const { tenants, loading, ensureTenantBySlug } = useTenant();
  const match = matchTenantBySlug(tenants, orgSlug);

  useEffect(() => {
    if (match || loading) return;
    void ensureTenantBySlug(orgSlug);
  }, [loading, match, orgSlug, ensureTenantBySlug]);

  return (
    <PublicBooking
      showSwitcher={false}
      initialLocationId={loc}
      bookingOrgId={match?.orgId ?? tenants.find((t) => publicSlug(t) === orgSlug)?.orgId}
      publicOrgSlug={orgSlug}
      initialReferralCode={ref}
    />
  );
}
