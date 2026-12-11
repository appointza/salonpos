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

/** Shared with tenant.ensureTenantBySlug so cold public loads hit bootstrap once. */
export function loadPublicSalonBootstrapDb(slug: string, locationId = 0, signal?: AbortSignal): Promise<Db> {
  const key = cacheKey(slug, locationId);
  const cached = bootstrapCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return Promise.resolve(cached.db);

  let promise = bootstrapInflight.get(key);
  if (!promise) {
    promise = fetchBootstrapDb(slug, locationId, signal)
      .then((db) => {
        bootstrapCache.set(key, { db, at: Date.now() });
        return db;
      })
      .finally(() => {
        bootstrapInflight.delete(key);
      });
    bootstrapInflight.set(key, promise);
  }
  return promise;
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

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), BOOTSTRAP_TIMEOUT_MS);

    try {
      const next = await loadPublicSalonBootstrapDb(slug, locationId, controller.signal);
      if (attempt !== attemptRef.current) return;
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
      window.clearTimeout(timer);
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