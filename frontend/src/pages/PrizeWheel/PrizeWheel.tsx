import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CrudPage } from "@/components/CrudPage";
import { GrowthTabsLayout } from "@/components/GrowthTabsLayout";
import { guestPrizesPageGameBlurb, usePublicBookingSettings } from "@/pages/Book/public-booking-settings";
import { useRewardDistribution } from "@/pages/PrizeWheel/reward-distribution";
import { PRIZE_COLOURS, prizeColourName } from "@/pages/PrizeWheel/prize-colours";
import {
  backfillGuestPrizeCatalog,
  deleteGuestPrizeTwin,
  ensureGuestPrizeKey,
  resetGuestPrizeBackfillLock,
  syncGuestPrizeTwin,
  WHEEL_SEGMENTS,
} from "@/pages/PrizeWheel/guest-prize-sync";
import { CUSTOMER_TIERS } from "@/pages/PrizeWheel/reward-distribution";
import { formatPrizeValue, prizeTypeLabel, requirePrizeServiceId } from "@/pages/PrizeWheel/prize-help";
import { PrizeRewardFields } from "@/pages/PrizeWheel/PrizeRewardFields";
import { CollectionErrorBoundary } from "@/components/CollectionErrorBoundary";
import { useData } from "@/store";
import { useTenant } from "@/tenant";

function guestGameModeLabel(mode: string) {
  if (mode === "off") return "Off";
  if (mode === "scratch") return "Scratch";
  if (mode === "wheel") return "Wheel";
  if (mode === "both") return "Both";
  return mode || "—";
}

export function PrizeWheelPage() {
  const { orgId } = useTenant();
  const { allRows, create, update, remove, reloadCollections } = useData();
  const services = allRows["services"] ?? [];
  const { settings } = usePublicBookingSettings();
  const { config: rewardConfig } = useRewardDistribution();
  const guestGameBlurb = guestPrizesPageGameBlurb(settings, rewardConfig);
  const [retryKey, setRetryKey] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const catalogsReady = "wheelSegments" in allRows && "scratchPrizes" in allRows;

  useEffect(() => {
    let cancelled = false;
    setCatalogLoading(true);
    void reloadCollections(["wheelSegments", "scratchPrizes"]).finally(() => {
      if (!cancelled) setCatalogLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [reloadCollections, retryKey]);

  useEffect(() => {
    if (!catalogsReady || catalogLoading) return;
    void backfillGuestPrizeCatalog({ db: allRows, create, update, remove }, orgId).catch((e) => {
      console.error("Guest prize catalog backfill failed", e);
      resetGuestPrizeBackfillLock(orgId);
    });
  }, [orgId, catalogsReady, catalogLoading, allRows, create, update, remove, retryKey]);

  const pageReady = !catalogLoading && catalogsReady;

  return (
    <GrowthTabsLayout>
      <CollectionErrorBoundary
        key={retryKey}
        title="Guest prizes could not load"
        onRetry={() => {
          resetGuestPrizeBackfillLock(orgId);
          setRetryKey((k) => k + 1);
        }}
      >
        {!pageReady ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Loading guest prize catalog…
          </div>
        ) : (
          <CrudPage
            refetchOnMount={false}
            module={{
              key: WHEEL_SEGMENTS,
              title: "Guest prizes",
              subtitle:
                `One prize list for the guest game. % off and ₹ off can apply to the whole bill, or to one service you pick. ${guestGameBlurb} Saving a prize updates both the wheel and the scratch card.`,
              idPrefix: "WS-",
              fields: [
                { name: "label", label: "Name people see", table: true },
                {
                  name: "rewardTier",
                  label: "Who can win this",
                  type: "select",
                  options: [...CUSTOMER_TIERS],
                  table: true,
                  badge: true,
                },
                {
                  name: "prizeType",
                  label: "What gift is this?",
                  type: "select",
                  options: ["Percentage discount", "Flat discount", "Free service", "Bonus points", "Partner offer", "No prize"],
                  table: true,
                },
                { name: "prizeValue", label: "Offer", type: "number", table: true },
                { name: "serviceId", label: "Service", type: "number", table: true, form: false },
                { name: "colorHex", label: "Colour", type: "select", options: PRIZE_COLOURS.map((c) => c.value), table: true },
                { name: "programId", label: "Program ID", form: false },
                { name: "active", label: "Show in game", type: "select", options: ["Yes", "No"], table: true, badge: true },
              ],
            }}
            extraToolbar={() => (
              <Link to="/settings" className="text-xs text-primary hover:underline">
                Guest game: {guestGameModeLabel(settings.globalMode)}
              </Link>
            )}
            newButtonLabel="Create prize"
            selectOptions={(field) => (field.name === "colorHex" ? [...PRIZE_COLOURS] : undefined)}
            displayValue={(field, row) => {
              if (field.name === "colorHex") return prizeColourName(row["colorHex"]);
              if (field.name === "prizeType") return prizeTypeLabel(String(row["prizeType"] ?? ""));
              if (field.name === "prizeValue") {
                const sid =
                  Number(row["serviceId"] ?? 0) ||
                  (String(row["prizeType"]) === "Free service" ? Number(row["prizeValue"] ?? 0) : 0);
                const service = services.find((s) => Number(s.id) === sid);
                return formatPrizeValue(String(row["prizeType"] ?? ""), row["prizeValue"], String(service?.["name"] ?? ""));
              }
              if (field.name === "serviceId") {
                const sid =
                  Number(row["serviceId"] ?? 0) ||
                  (String(row["prizeType"]) === "Free service" ? Number(row["prizeValue"] ?? 0) : 0);
                if (!sid) {
                  const kind = String(row["prizeType"] ?? "");
                  return kind === "Percentage discount" || kind === "Flat discount" ? "Whole bill" : "—";
                }
                const service = services.find((s) => Number(s.id) === sid);
                return service ? String(service["name"]) : `Service ${sid}`;
              }
              return undefined;
            }}
            renderFormField={(field, editing, setEditing) => {
              if (field.name === "label" || field.name === "prizeValue") return null;
              if (field.name !== "prizeType") return undefined;
              return <PrizeRewardFields editing={editing} setEditing={setEditing} namePlaceholder="10% off the bill" />;
            }}
            prepareNew={(row) => ({
              ...row,
              rewardTier: row["rewardTier"] || "Silver",
              prizeType: row["prizeType"] || "Percentage discount",
              prizeValue: Number(row["prizeValue"] ?? 0) || 10,
              serviceId: Number(row["serviceId"] ?? 0) || 0,
              colorHex: row["colorHex"] || PRIZE_COLOURS[0].value,
              programId: Number(row["programId"] ?? 0) || 0,
              winWeight: Number(row["winWeight"] ?? 1) || 1,
              active: row["active"] || "Yes",
              guestPrizeKey: ensureGuestPrizeKey(row),
            })}
            prepareSave={(row) => {
              const prizeType = String(row["prizeType"] ?? "");
              const serviceId =
                Number(row["serviceId"] ?? 0) || (prizeType === "Free service" ? Number(row["prizeValue"] ?? 0) : 0);
              return {
                ...row,
                programId: Number(row["programId"] ?? 0) || 0,
                prizeValue: prizeType === "Free service" ? serviceId : Number(row["prizeValue"] ?? 0),
                serviceId,
                winWeight: Number(row["winWeight"] ?? 1) || 1,
                guestPrizeKey: ensureGuestPrizeKey(row),
              };
            }}
            validate={(row) => requirePrizeServiceId(row)}
            onSaved={(row) => {
              void syncGuestPrizeTwin({ db: allRows, create, update, remove }, row);
            }}
            onDeleted={(row) => {
              void deleteGuestPrizeTwin({ db: allRows, create, update, remove }, row);
            }}
            filterRow={(row) => String(row["active"] ?? "Yes") !== "No"}
          />
        )}
      </CollectionErrorBoundary>
    </GrowthTabsLayout>
  );
}