/**
 * useTokenSparklines.ts - Lazy cached sparkline loading for token rows.
 *
 * The hook fetches only a limited set of visible token addresses and never
 * blocks list rendering. Failures become empty arrays, not UI errors.
 */

import { useEffect, useMemo, useState } from "react";
import {
  fetchTokenSparkline,
  isTokenSparklineRateLimited,
} from "../services/birdeye";

type SparklineRange = "24h";

type SparklineCacheEntry = {
  points: number[];
  fetchedAt: number;
};

type UseTokenSparklinesState = {
  sparklinesByAddress: Record<string, number[]>;
};

type UseTokenSparklinesOptions = {
  enabled?: boolean;
};

const MAX_VISIBLE_SPARKLINES = 6;
const SPARKLINE_CACHE_TTL_MS = 5 * 60 * 1000;
const SPARKLINE_RANGE: SparklineRange = "24h";

const sparklineCache = new Map<string, SparklineCacheEntry>();
const inFlightRequests = new Map<string, Promise<number[]>>();
const loggedCachedSparklineKeys = new Set<string>();

const getCacheKey = (address: string, range: SparklineRange): string =>
  `${range}:${address}`;

const isCacheFresh = (entry: SparklineCacheEntry | undefined): boolean => {
  if (!entry) {
    return false;
  }

  return Date.now() - entry.fetchedAt < SPARKLINE_CACHE_TTL_MS;
};

const logCachedSparkline = (cacheKey: string, pointCount: number): void => {
  if (!__DEV__ || pointCount === 0 || loggedCachedSparklineKeys.has(cacheKey)) {
    return;
  }

  loggedCachedSparklineKeys.add(cacheKey);
  console.log("[useTokenSparklines] Using cached sparkline.", {
    cacheKey,
    pointCount,
  });
};

const normalizeAddresses = (addresses: string[]): string[] => {
  const seen = new Set<string>();
  const normalized: string[] = [];

  addresses.forEach((address) => {
    const trimmedAddress = address.trim();

    if (!trimmedAddress || seen.has(trimmedAddress)) {
      return;
    }

    seen.add(trimmedAddress);
    normalized.push(trimmedAddress);
  });

  return normalized.slice(0, MAX_VISIBLE_SPARKLINES);
};

const loadSparklineWithCache = (
  address: string,
  range: SparklineRange,
): Promise<number[]> => {
  const cacheKey = getCacheKey(address, range);
  const cachedEntry = sparklineCache.get(cacheKey);

  if (isCacheFresh(cachedEntry)) {
    logCachedSparkline(cacheKey, cachedEntry?.points.length ?? 0);
    return Promise.resolve(cachedEntry?.points ?? []);
  }

  /**
   * Cooldown fallback:
   * A stale real sparkline is safer than retrying Birdeye during a 429 pause.
   * If no real data exists, the row gets [] and Sparkline renders empty.
   */
  if (isTokenSparklineRateLimited()) {
    if (cachedEntry) {
      logCachedSparkline(cacheKey, cachedEntry.points.length);
      return Promise.resolve(cachedEntry.points);
    }

    return Promise.resolve([]);
  }

  const inFlightRequest = inFlightRequests.get(cacheKey);

  if (inFlightRequest) {
    return inFlightRequest;
  }

  const request = fetchTokenSparkline(address, range)
    .then((points) => {
      /**
       * If this request is what triggered cooldown, keep the older real cache
       * instead of overwriting it with a rate-limit empty response.
       */
      if (points.length === 0 && isTokenSparklineRateLimited()) {
        if (cachedEntry) {
          logCachedSparkline(cacheKey, cachedEntry.points.length);
          return cachedEntry.points;
        }

        return [];
      }

      sparklineCache.set(cacheKey, {
        points,
        fetchedAt: Date.now(),
      });

      return points;
    })
    .catch((error: unknown) => {
      if (__DEV__) {
        console.warn("[useTokenSparklines] Sparkline fetch failed.", error);
      }

      sparklineCache.set(cacheKey, {
        points: [],
        fetchedAt: Date.now(),
      });

      return [];
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, request);
  return request;
};

/**
 * useTokenSparklines - Returns cached 24h close-price arrays by token address.
 *
 * It accepts visible token addresses, limits them to the first 6, and updates
 * state as cached/fetched data becomes available.
 */
export const useTokenSparklines = (
  visibleTokenAddresses: string[],
  options: UseTokenSparklinesOptions = {},
): UseTokenSparklinesState => {
  const enabled = options.enabled ?? true;
  const addresses = useMemo(
    () => (enabled ? normalizeAddresses(visibleTokenAddresses) : []),
    [enabled, visibleTokenAddresses],
  );
  const addressKey = addresses.join("|");
  const [sparklinesByAddress, setSparklinesByAddress] = useState<
    Record<string, number[]>
  >({});

  useEffect(() => {
    let isMounted = true;

    if (addresses.length === 0) {
      setSparklinesByAddress({});
      return () => {
        isMounted = false;
      };
    }

    const cachedSparklines: Record<string, number[]> = {};
    const missingAddresses: string[] = [];

    addresses.forEach((address) => {
      const cacheKey = getCacheKey(address, SPARKLINE_RANGE);
      const cachedEntry = sparklineCache.get(cacheKey);

      if (isCacheFresh(cachedEntry)) {
        cachedSparklines[address] = cachedEntry?.points ?? [];
        logCachedSparkline(cacheKey, cachedEntry?.points.length ?? 0);
        return;
      }

      missingAddresses.push(address);
    });

    if (Object.keys(cachedSparklines).length > 0) {
      setSparklinesByAddress((current) => ({
        ...current,
        ...cachedSparklines,
      }));
    }

    const loadMissingSparklines = async (): Promise<void> => {
      for (const address of missingAddresses) {
        const points = await loadSparklineWithCache(address, SPARKLINE_RANGE);

        if (!isMounted) {
          return;
        }

        setSparklinesByAddress((current) => ({
          ...current,
          [address]: points,
        }));
      }
    };

    void loadMissingSparklines();

    return () => {
      isMounted = false;
    };
  }, [addressKey, addresses]);

  return { sparklinesByAddress };
};
