import type { EntityId } from "@/ids";
import type { Db, Row } from "@/store";
import { invoiceDisplayId, type BillSettings } from "@/pages/Settings/bill-settings";

export type ClaimedRewardLine = { label: string; amount: number };

function matchesInvoice(row: Row, invoiceId: EntityId) {
  const id = String(invoiceId ?? "").trim();
  if (!id) return false;
  if (String(row["invoiceId"] ?? "") === id) return true;
  if (String(row["referenceId"] ?? "") === id) return true;
  return false;
}

function redeemedOnInvoice(row: Row, invoiceId: EntityId) {
  const status = String(row["status"] ?? "");
  if (status !== "Redeemed" && status !== "Used") return false;
  return matchesInvoice(row, invoiceId);
}

export function claimedRewardsForInvoice(
  db: Db,
  invoiceId: EntityId,
  billSettings?: BillSettings,
): ClaimedRewardLine[] {
  const lines: ClaimedRewardLine[] = [];
  const prefix = billSettings?.invoicePrefix;

  for (const spin of db["wheelSpins"] ?? []) {
    if (!redeemedOnInvoice(spin, invoiceId)) continue;
    const label = String(spin["label"] ?? "Wheel prize").trim() || "Wheel prize";
    const type = String(spin["rewardType"] ?? "");
    const text = type.toLowerCase().includes("partner") ? label : `Wheel · ${label}`;
    lines.push({ label: text, amount: 0 });
  }
  for (const play of db["scratchPlays"] ?? []) {
    if (!redeemedOnInvoice(play, invoiceId)) continue;
    const label = String(play["label"] ?? "Scratch prize").trim() || "Scratch prize";
    lines.push({ label: `Scratch · ${label}`, amount: 0 });
  }
  for (const pc of db["partnerCoupons"] ?? []) {
    if (!redeemedOnInvoice(pc, invoiceId)) continue;
    const offer = String(pc["offer"] ?? "Partner gift").trim();
    const code = String(pc["couponCode"] ?? pc.id);
    lines.push({ label: `Partner gift: ${offer} · Code ${code}`, amount: 0 });
  }

  if (lines.length === 0) return lines;
  const invLabel = invoiceDisplayId(invoiceId, prefix);
  return lines.map((l) => ({
    ...l,
    label: l.label.includes(invLabel) ? l.label : l.label,
  }));
}

export function claimedRewardFooterNotes(
  db: Db,
  invoiceId: EntityId,
  billSettings?: BillSettings,
): string[] {
  return claimedRewardsForInvoice(db, invoiceId, billSettings).map((l) => l.label);
}