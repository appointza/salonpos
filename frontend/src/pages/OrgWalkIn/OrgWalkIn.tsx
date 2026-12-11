import { useEffect, useState } from "react";
import { useParams, useSearch } from "@tanstack/react-router";
import { WalkInTerminal } from "@/components/WalkInTerminal";
import { CollectionErrorBoundary } from "@/components/CollectionErrorBoundary";
import { matchTenantBySlug, useTenant } from "@/tenant";

export function Page() {
  const { orgSlug } = useParams({ from: "/$orgSlug/walk-in" });
  const { loc, ref } = useSearch({ from: "/$orgSlug/walk-in" });
  const { tenants, org, setOrgId, loading, ensureTenantBySlug } = useTenant();
  const match = matchTenantBySlug(tenants, orgSlug);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (match && match.orgId !== org.orgId) setOrgId(match.orgId);
  }, [match, org.orgId, setOrgId]);

  useEffect(() => {
    if (match || loading) return;
    void ensureTenantBySlug(orgSlug);
  }, [loading, match, orgSlug, ensureTenantBySlug]);

  return (
    <CollectionErrorBoundary
      key={retryKey}
      title="Walk-in check-in could not load"
      onRetry={() => setRetryKey((k) => k + 1)}
    >
      <WalkInTerminal
        publicMode
        bookingOrgId={match?.orgId}
        orgSlug={orgSlug}
        initialLocationId={loc != null ? String(loc) : undefined}
        initialReferralCode={ref}
      />
    </CollectionErrorBoundary>
  );
}