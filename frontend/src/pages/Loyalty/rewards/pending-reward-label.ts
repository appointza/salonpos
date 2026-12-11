import type { Db, Row } from "@/store";
import { customerDisplayName } from "@/pages/Customers/customer-lookup";
import {
  issuedAtOf,
  offerExpiryDate,
  offerValidityDaysFromDb,
} from "@/pages/PrizeWheel/reward-distribution";

export type PendingRewardKind = "wheel" | "scratch" | "offer" | "partner";

/** Decode referralReferenceId(guestId, winnerId) → guest customer id. */
export function refereeIdFromReference(referenceId: string | number | undefined) {
  const n = Number(referenceId);
  if (!Number.isFinite(n) || n <= 0) return "";
  return String(Math.floor(n / 10));
}

function wonOn(row: Row) {
  return String(row["spunAt"] ?? row["issuedAt"] ?? row["createdAt"] ?? row["createdon"] ?? "").slice(0, 10);
}

function expiresOn(db: Db, row: Row) {
  const explicit = String(row["expiresAt"] ?? "").slice(0, 10);
  if (explicit) return explicit;
  const start = wonOn(row) || issuedAtOf(row);
  if (!start) return "";
  return offerExpiryDate(start, offerValidityDaysFromDb(db, row["orgId"]));
}

function shortRewardId(id: string | number) {
  const raw = String(id ?? "").trim();
  if (!raw) return "";
  if (/^\d+$/.test(raw)) return `#${raw}`;
  return `#${raw.slice(-6)}`;
}

function sourceLabel(db: Db, row: Row, kind: PendingRewardKind) {
  const raw = String(row["source"] ?? "").trim();
  if (raw.toLowerCase().startsWith("referral")) {
    const named = raw.includes(":") ? raw.split(":").slice(1).join(":").trim() : "";
    if (named) return `Referral · ${named}`;
    const refereeId = refereeIdFromReference(row["referenceId"]);
    if (refereeId && refereeId !== "0") {
      const name = customerDisplayName(db, refereeId);
      if (name && name !== "Unknown customer" && name !== "Deleted customer") {
        return `Referral · ${name}`;
      }
      return `Referral · guest #${refereeId}`;
    }
    return "Referral";
  }
  if (raw) {
    const pretty = raw.replace(/[-_]/g, " ");
    return pretty.charAt(0).toUpperCase() + pretty.slice(1);
  }
  if (kind === "wheel") return "Prize wheel";
  if (kind === "scratch") return "Scratch card";
  if (kind === "offer") return "QR offer";
  if (kind === "partner") return "Partner";
  return "Reward";
}

export function pendingRewardTitle(row: Row, kind: PendingRewardKind) {
  if (kind === "wheel") return `Wheel · ${String(row["label"] ?? "Prize")}`;
  if (kind === "scratch") return `Scratch · ${String(row["label"] ?? "Prize")}`;
  if (kind === "offer") return `Offer · ${String(row["offerTitle"] ?? row.id)}`;
  return `Partner · ${String(row["offer"] ?? row["couponCode"] ?? "Gift")}`;
}

/** Distinguishing line: source · won date · expiry · short id */
export function pendingRewardDetail(db: Db, row: Row, kind: PendingRewardKind) {
  const parts = [
    sourceLabel(db, row, kind),
    wonOn(row) ? `won ${wonOn(row)}` : "",
    expiresOn(db, row) ? `exp ${expiresOn(db, row)}` : "",
    shortRewardId(row.id),
  ].filter(Boolean);
  return parts.join(" · ");
}

export function describePendingReward(db: Db, row: Row, kind: PendingRewardKind) {
  return {
    id: String(row.id),
    title: pendingRewardTitle(row, kind),
    detail: pendingRewardDetail(db, row, kind),
  };
}
