import { useCallback, useEffect, useRef, useState } from "react";
import { bootstrapToDb, publicSalonService } from "@/services/public-salon.service";
import type { Db } from "@/store";
import { hydrateBillSettings } from "@/pages/Settings/bill-settings";
import { hydrateBookingRules } from "@/pages/Book/booking-rules";
import { hydratePublicBookingSettings } from "@/pages/Book/public-booking-settings";
import { hydrateReferralRules } from "@/pages/Loyalty/referral-settings";
import { hydrateServiceDisplaySettings } from "@/pages/Services/service-display-settings";

const BOOTSTRAP_TIMEOUT_MS = 25_000;
const CACHE_TTL_MS = 90_000;

type CacheEntry = { db: Db; at: number };

const bootstrapCache = new Map<string, CacheEntry>();
const bootstrapInflight = new Map<string, Promise<Db>>();

function cacheKey(slug: string, locationId: number) {
  return `${slug.trim().toLowerCase()}:${locationId}`;
}

function hydratePublicDb(raw: Db): Db {
  return hydrateBillSettings(
    hydrateServiceDisplaySettings(
      hydrateBookingRules(hydratePublicBookingSettings(hydrateReferralRules(raw), { serverOnly: true })),
    ),
  );
}

async function fetchBootstrapDb(slug: string, locationId: number, signal?: AbortSignal): Promise<Db> {
  const bootstrap = await publicSalonService.bootstrap(slug, locationId, signal);
  return hydratePublicDb(bootstrapToDb(bootstrap));
}

export function usePublicSalonBootstrap(slug: string | undefined, locationId = 0) {
  const [db, setDb] = useState<Db | null>(null);
  const [loading, setLoading] = useState(Boolean(slug));
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const attemptRef = useRef(0);

  const load = useCallback(async (opts?: { isAutoRetry?: boolean }) => {
    if (!slug?.trim()) {
      setDb(null);
      setLoading(false);
      setError(null);
      return;
    }
    const key = cacheKey(slug, locationId);
    const cached = bootstrapCache.get(key);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      setDb(cached.db);
      setLoading(false);
      setError(null);
      return;
    }

    const attempt = ++attemptRef.current;
    setLoading(true);
    setError(null);

    const run = async (): Promise<Db> => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), BOOTSTRAP_TIMEOUT_MS);
      try {
        return await fetchBootstrapDb(slug, locationId, controller.signal);
      } finally {
        window.clearTimeout(timer);
      }
    };

    let promise = bootstrapInflight.get(key);
    if (!promise) {
      promise = run().finally(() => {
        bootstrapInflight.delete(key);
      });
      bootstrapInflight.set(key, promise);
    }

    try {
      const next = await promise;
      if (attempt !== attemptRef.current) return;
      bootstrapCache.set(key, { db: next, at: Date.now() });
      setDb(next);
      setError(null);
    } catch (e) {
      if (attempt !== attemptRef.current) return;
      setDb(null);
      const aborted = e instanceof DOMException && e.name === "AbortError";
      const msg = aborted
        ? "Salon data is taking too long. Check your connection and try again."
        : e instanceof Error
          ? e.message
          : "Failed to load salon";
      setError(msg);
      if (!opts?.isAutoRetry && aborted) {
        window.setTimeout(() => {
          void load({ isAutoRetry: true });
        }, 1500);
      }
    } finally {
      if (attempt === attemptRef.current) setLoading(false);
    }
  }, [slug, locationId]);

  const reload = useCallback(() => {
    if (!slug?.trim()) return Promise.resolve();
    const key = cacheKey(slug, locationId);
    bootstrapCache.delete(key);
    setRetryCount((c) => c + 1);
    return load();
  }, [slug, locationId, load]);

  useEffect(() => {
    void load();
  }, [load, retryCount]);

  return { db, loading, error, reload, retryCount };
}