import { toRow } from "@/entity-row";
import { findCustomerByPhoneInOrg, normalizePhone } from "@/pages/Customers/customer-lookup";
import type { EntityId } from "@/ids";
import type { Db, Row } from "@/store";
import { publicSalonService } from "@/services/public-salon.service";

/** Resolve or create a guest on `/{slug}` using only public APIs. */
export async function resolvePublicGuestCustomer(input: {
  slug: string;
  orgId: EntityId;
  locationId: EntityId;
  name: string;
  phone: string;
  db: Db;
  matched?: Row | null;
}): Promise<Row> {
  if (input.matched?.id) return input.matched;
  const phone = normalizePhone(input.phone);
  const local = findCustomerByPhoneInOrg(input.db["customers"] ?? [], phone, input.orgId, input.locationId);
  if (local) return local;

  const lookup = await publicSalonService.lookupCustomer(input.slug, {
    locationId: Number(input.locationId) || 0,
    phone,
  });
  if (lookup?.customer) return toRow(lookup.customer as Record<string, unknown>);

  const ensured = await publicSalonService.ensureGuest(input.slug, {
    locationId: Number(input.locationId) || 0,
    name: input.name.trim(),
    phone,
  });
  return toRow(ensured.customer as Record<string, unknown>);
}