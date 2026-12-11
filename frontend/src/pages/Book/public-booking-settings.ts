import type { EntityId } from "@/ids";
import { useCallback, useMemo } from "react";
import type { Db, Row } from "@/store";
import { useDataOptional } from "@/store";
import { useTenant } from "@/tenant";
import {
  CUSTOMER_TIERS,
  gamesForCustomer,
  readRewardDistribution,
  type RewardDistributionConfig,
} from "@/pages/PrizeWheel/reward-distribution";

/** Salon-wide guest game channels (tier config picks scratch vs wheel vs both). */
export type GuestGameGlobalMode = "off" | "scratch" | "wheel" | "both";

export type WalkInRewardMode = "wheel" | "scratch";

export type PublicBookingSettings = {
  globalMode: GuestGameGlobalMode;
  showPrizeWheel: boolean;
  showScratchCard: boolean;
  /** Default when global mode is Both but UI needs a single choice. */
  walkInReward: WalkInRewardMode;
};

const FIELD_PRIZE_WHEEL = "publicBookingShowPrizeWheel";
const FIELD_SCRATCH_CARD = "publicBookingShowScratchCard";
const FIELD_WALK_IN_REWARD = "walkInRewardMode";
const STORAGE_KEY = "krios-public-booking-settings";

function readAllStored(): Record<string, PublicBookingSettings> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PublicBookingSettings>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStored(orgId: EntityId, settings: PublicBookingSettings) {
  if (typeof window === "undefined") return;
  try {
    const all = readAllStored();
    all[orgId] = settings;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    /* ignore quota / private mode */
  }
}

/** Merge saved public-booking toggles into organization rows after API load. */
export function hydratePublicBookingSettings(db: Db, options?: { serverOnly?: boolean }): Db {
  const stored = options?.serverOnly ? {} : readAllStored();
  if (!Object.keys(stored).length) return db;

  const organizations = (db.organizations ?? []).map((row) => {
    const saved = stored[String(row.orgId)];
    if (!saved) return row;
    return { ...row, ...serializePublicBookingSettings(saved) };
  });

  return { ...db, organizations };
}

function parseWalkInReward(value: string | number | undefined): WalkInRewardMode {
  return String(value ?? "wheel").toLowerCase() === "scratch" ? "scratch" : "wheel";
}

function parseYesNo(raw: unknown, fallback: boolean): boolean {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "yes") return true;
  if (s === "no") return false;
  return fallback;
}

export function globalModeFromOrgFields(
  walkInRewardMode: unknown,
  showPrizeWheel?: unknown,
  showScratchCard?: unknown,
): GuestGameGlobalMode {
  const raw = String(walkInRewardMode ?? "").trim().toLowerCase();
  if (raw === "off" || raw === "scratch" || raw === "wheel" || raw === "both") return raw;
  const wheel = parseYesNo(showPrizeWheel, true);
  const scratch = parseYesNo(showScratchCard, true);
  if (!wheel && !scratch) return "off";
  if (wheel && scratch) return "both";
  if (scratch && !wheel) return "scratch";
  return "wheel";
}

export function globalModeToLegacyFlags(mode: GuestGameGlobalMode) {
  return {
    showPrizeWheel: mode === "wheel" || mode === "both",
    showScratchCard: mode === "scratch" || mode === "both",
  };
}

export function resolveWalkInRewardMode(settings: PublicBookingSettings): WalkInRewardMode | null {
  if (settings.globalMode === "off") return null;
  if (settings.globalMode === "scratch") return "scratch";
  if (settings.globalMode === "wheel") return "wheel";
  return settings.walkInReward;
}

/** Exactly one guest game (or none) — legacy helper for single-channel salons. */
/** Admin copy for Guest prizes page — reflects global mode + per-tier games. */
export function guestPrizesPageGameBlurb(
  settings: PublicBookingSettings,
  rewardDist: RewardDistributionConfig,
): string {
  const mode = settings.globalMode;
  if (mode === "off") return "Guest games are off (change that in Settings).";
  if (mode === "scratch") return "Customers currently play the scratch card (change that in Settings).";
  if (mode === "wheel") return "Customers currently play the spin wheel (change that in Settings).";
  const bits = CUSTOMER_TIERS.map((tier) => {
    const g = guestRewardGamesForTier(settings, rewardDist, tier);
    if (g.scratch && g.wheel) return `${tier}: scratch + wheel`;
    if (g.scratch) return `${tier}: scratch`;
    if (g.wheel) return `${tier}: wheel`;
    return `${tier}: none`;
  });
  return `Global mode is Both. ${bits.join(" · ")} (change in Settings).`;
}

export function guestRewardGames(settings: PublicBookingSettings): { scratch: boolean; wheel: boolean } {
  const mode = settings.globalMode;
  if (mode === "off") return { scratch: false, wheel: false };
  if (mode === "scratch") return { scratch: true, wheel: false };
  if (mode === "wheel") return { scratch: false, wheel: true };
  const pick = resolveWalkInRewardMode(settings);
  return {
    scratch: pick === "scratch",
    wheel: pick === "wheel",
  };
}

/** Global mode enables channels; per-tier config chooses scratch / wheel / both. */
export function guestRewardGamesForTier(
  settings: PublicBookingSettings,
  rewardDist: RewardDistributionConfig,
  guestTier: string,
): { scratch: boolean; wheel: boolean } {
  const mode = settings.globalMode;
  if (mode === "off") return { scratch: false, wheel: false };

  const tierGames = gamesForCustomer(rewardDist, guestTier || "Bronze");
  const allowScratch = mode === "scratch" || mode === "both";
  const allowWheel = mode === "wheel" || mode === "both";

  return {
    scratch: allowScratch && tierGames.scratch,
    wheel: allowWheel && tierGames.wheel,
  };
}

/** Warnings when a tier's game is disabled by the global guest setting. */
export function guestRewardGlobalWarnings(
  settings: PublicBookingSettings,
  rewardDist: RewardDistributionConfig,
): string[] {
  const mode = settings.globalMode;
  if (mode === "off") return [];
  const warnings: string[] = [];
  for (const tier of CUSTOMER_TIERS) {
    const tierGames = gamesForCustomer(rewardDist, tier);
    const effective = guestRewardGamesForTier(settings, rewardDist, tier);
    if (tierGames.scratch && !effective.scratch) {
      const channel = mode === "wheel" ? "Scratch card is off" : `Scratch is disabled globally (${mode})`;
      warnings.push(`${tier} uses Scratch card, but ${channel} — ${tier} guests will get no scratch game.`);
    }
    if (tierGames.wheel && !effective.wheel) {
      const channel = mode === "scratch" ? "Wheel is off" : `Wheel is disabled globally (${mode})`;
      warnings.push(`${tier} uses Wheel, but ${channel} — ${tier} guests will get no wheel game.`);
    }
  }
  return warnings;
}

export function guestRewardGamesForOrgRow(
  allRows: Record<string, Row[]>,
  orgId: EntityId,
  guestTier: string,
): { scratch: boolean; wheel: boolean } {
  const orgRow = (allRows["organizations"] ?? []).find((r) => String(r["orgId"]) === String(orgId));
  const settings = readPublicBookingSettings(orgRow, orgId);
  const rewardDist = readRewardDistribution(orgRow);
  return guestRewardGamesForTier(settings, rewardDist, guestTier);
}

export function readPublicBookingSettings(orgRow: Row | undefined | null, orgId?: EntityId): PublicBookingSettings {
  const id = orgId ?? (orgRow ? String(orgRow["orgId"]) : "");
  const stored = id ? readAllStored()[String(id)] : undefined;
  const globalMode =
    stored?.globalMode ??
    globalModeFromOrgFields(orgRow?.[FIELD_WALK_IN_REWARD], orgRow?.[FIELD_PRIZE_WHEEL], orgRow?.[FIELD_SCRATCH_CARD]);
  const flags = globalModeToLegacyFlags(globalMode);
  return {
    globalMode,
    showPrizeWheel: stored?.showPrizeWheel ?? flags.showPrizeWheel,
    showScratchCard: stored?.showScratchCard ?? flags.showScratchCard,
    walkInReward: parseWalkInReward(orgRow?.[FIELD_WALK_IN_REWARD] || stored?.walkInReward),
  };
}

export function serializePublicBookingSettings(settings: PublicBookingSettings) {
  const mode = settings.globalMode;
  const flags = globalModeToLegacyFlags(mode);
  return {
    [FIELD_WALK_IN_REWARD]: mode,
    [FIELD_PRIZE_WHEEL]: flags.showPrizeWheel ? "Yes" : "No",
    [FIELD_SCRATCH_CARD]: flags.showScratchCard ? "Yes" : "No",
  };
}

export function usePublicBookingSettings() {
  const { orgId } = useTenant();
  const ctx = useDataOptional();
  const allRows = ctx?.allRows ?? {};
  const update = ctx?.update;

  const orgRow = useMemo(
    () => (allRows["organizations"] ?? []).find((r) => String(r["orgId"]) === String(orgId)),
    [allRows, orgId],
  );

  const settings = useMemo(() => readPublicBookingSettings(orgRow, orgId), [orgRow, orgId]);

  const save = useCallback(
    (next: PublicBookingSettings) => {
      writeStored(orgId, next);
      if (!orgRow || !update) return;
      update("organizations", String(orgRow.id), {
        ...orgRow,
        ...serializePublicBookingSettings(next),
      });
    },
    [orgRow, orgId, update],
  );

  return { settings, save, orgRow };
}

/** Read booking feature flags for a public guest page (any org). */
export function publicBookingSettingsForOrg(allRows: Record<string, Row[]>, orgId: EntityId): PublicBookingSettings {
  const orgRow = (allRows["organizations"] ?? []).find((r) => String(r["orgId"]) === String(orgId));
  return readPublicBookingSettings(orgRow, orgId);
}