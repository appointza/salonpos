import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIER_GAMES,
  DEFAULT_TIER_WEIGHTS,
  DEFAULT_TIER_THRESHOLDS,
  DEFAULT_OFFER_VALIDITY_DAYS,
  type RewardDistributionConfig,
} from "@/pages/PrizeWheel/reward-distribution";
import {
  guestPrizesPageGameBlurb,
  guestRewardGamesForTier,
  type PublicBookingSettings,
} from "@/pages/Book/public-booking-settings";

const dist: RewardDistributionConfig = {
  wheel: DEFAULT_TIER_WEIGHTS,
  scratch: DEFAULT_TIER_WEIGHTS,
  customerTier: DEFAULT_TIER_WEIGHTS,
  tierGames: DEFAULT_TIER_GAMES,
  tierThresholds: DEFAULT_TIER_THRESHOLDS,
  offerValidityDays: DEFAULT_OFFER_VALIDITY_DAYS,
};

function settings(mode: PublicBookingSettings["globalMode"]): PublicBookingSettings {
  return {
    globalMode: mode,
    showPrizeWheel: mode === "wheel" || mode === "both",
    showScratchCard: mode === "scratch" || mode === "both",
    walkInReward: "wheel",
  };
}

describe("guestRewardGamesForTier", () => {
  it("Bronze scratch when global is both even if legacy scratch flag was No", () => {
    const games = guestRewardGamesForTier(settings("both"), dist, "Bronze");
    expect(games.scratch).toBe(true);
    expect(games.wheel).toBe(false);
  });

  it("global off disables all tiers", () => {
    const games = guestRewardGamesForTier(settings("off"), dist, "Silver");
    expect(games.scratch).toBe(false);
    expect(games.wheel).toBe(false);
  });

  it("global wheel-only hides scratch for Bronze", () => {
    const games = guestRewardGamesForTier(settings("wheel"), dist, "Bronze");
    expect(games.scratch).toBe(false);
  });
});

describe("guestPrizesPageGameBlurb", () => {
  it("does not throw when global mode is both and reward config is provided", () => {
    const blurb = guestPrizesPageGameBlurb(settings("both"), dist);
    expect(blurb).toContain("Global mode is Both");
    expect(blurb).toContain("Bronze");
  });
});