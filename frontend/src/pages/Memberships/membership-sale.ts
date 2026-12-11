import type { EntityId } from "@/ids";
import { idNum } from "@/ids";
import { invoiceService } from "@/services/invoice.service";
import type { Row } from "@/store";
import { readBillSettings } from "@/pages/Settings/bill-settings";

/** Record a paid membership enrolment as a GST invoice for Reports revenue. */
export async function recordMembershipPlanSale(input: {
  orgId: EntityId;
  locationId: EntityId;
  customer: Row;
  plan: Row;
  membershipId: EntityId;
  outletName: string;
  payment?: string;
  orgRow?: Row | null;
}) {
  const price = Number(input.plan["price"] ?? 0);
  if (!(price > 0)) return null;

  const bill = readBillSettings(input.orgRow ?? null, input.orgId);
  const gstRate = Number(bill.defaultGstRate ?? 18) || 18;
  const planName = String(input.plan["name"] ?? "Membership");

  return invoiceService.completeSale({
    orgId: idNum(input.orgId),
    locationId: idNum(input.locationId),
    customerId: idNum(input.customer.id),
    lines: [
      {
        id: 0,
        kind: "service",
        name: `Membership · ${planName}`,
        price,
        gstRate,
        qty: 1,
        commission: 0,
        staff: "",
        staffId: 0,
      },
    ],
    discount: 0,
    pointsRedeemed: 0,
    payment: input.payment ?? "Cash",
    rewards: {},
    couponCodes: [],
    outletName: input.outletName,
    membershipId: idNum(input.membershipId),
  });
}