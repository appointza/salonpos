import type { OrgLocation } from "@/tenant";
import type { Row } from "@/store";

/** Backfill orgId/locationId and keep outlet label usable when API rows omit locationId. */
export function enrichInvoiceRows(
  rows: Row[],
  org: { orgId: number; locations: OrgLocation[] },
): Row[] {
  const byLocId = new Map(org.locations.map((l) => [String(l.locationId), l.name]));
  const byName = new Map(
    org.locations.map((l) => [l.name.trim().toLowerCase(), l.locationId] as const),
  );

  return rows.map((row) => {
    const orgRow = Number(row["orgId"]) > 0 ? Number(row["orgId"]) : org.orgId;
    let locationId = Number(row["locationId"]) || 0;
    const outlet = String(row["outlet"] ?? "").trim();
    if (!locationId && outlet) {
      const exact = byName.get(outlet.toLowerCase());
      if (exact) locationId = exact;
      else {
        const fuzzy = org.locations.find((l) => {
          const n = l.name.trim().toLowerCase();
          const o = outlet.toLowerCase();
          return o.includes(n) || n.includes(o);
        });
        if (fuzzy) locationId = fuzzy.locationId;
      }
    }
    const outletLabel = outlet || (locationId ? (byLocId.get(String(locationId)) ?? "") : "");
    return {
      ...row,
      orgId: orgRow,
      locationId: locationId || row["locationId"] || 0,
      outlet: outletLabel || outlet,
    };
  });
}

export function invoiceOutletName(
  row: Row,
  locations: OrgLocation[],
  locName: (id: string | number | undefined) => string,
) {
  const fromId = locName(row["locationId"]);
  if (fromId !== "—") return fromId;
  const outlet = String(row["outlet"] ?? "").trim();
  return outlet || "—";
}

/** Location scope for invoice list: match id, or unresolved rows still in org. */
export function invoiceInLocationScope(
  row: Row,
  locationId: string | number,
  locations: OrgLocation[],
) {
  if (locationId === "all") return true;
  const want = String(locationId);
  const rowLoc = String(row["locationId"] ?? "");
  if (rowLoc === want) return true;
  if (!rowLoc || rowLoc === "0") {
    const outlet = String(row["outlet"] ?? "").toLowerCase();
    const loc = locations.find((l) => String(l.locationId) === want);
    if (loc && outlet.includes(loc.name.trim().toLowerCase())) return true;
    return true;
  }
  return false;
}