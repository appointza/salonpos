import type { EntityId } from "@/ids";
import type { Row } from "@/store";

/** Match URL `?loc=` or picker value to a location row (supports both `id` and `locationId`). */
export function resolveLocationQuery(
  locations: Row[],
  orgId: EntityId,
  queryId: EntityId | undefined | null,
): EntityId | "" {
  if (queryId === undefined || queryId === null || queryId === "") return "";
  const q = String(queryId);
  const orgLocs = locations.filter((l) => String(l["orgId"]) === String(orgId));
  const hit = orgLocs.find(
    (l) => String(l["locationId"]) === q || String(l.id) === q,
  );
  if (!hit) return "";
  const lid = hit["locationId"];
  if (lid !== undefined && lid !== null && String(lid) !== "" && Number(lid) !== 0) {
    return String(lid);
  }
  return String(hit.id);
}

export function locationNameForId(locations: Row[], locationId: EntityId): string {
  const q = String(locationId);
  const hit = locations.find(
    (l) => String(l["locationId"]) === q || String(l.id) === q,
  );
  return String(hit?.["name"] ?? "");
}