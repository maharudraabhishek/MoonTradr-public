/**
 * useTokenDetails.ts - Focus-safe TokenDetails market history hook.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This hook owns TokenDetails market-data lifecycle only: initial load, safe
 * polling, refresh metadata, range cache, cooldowns, and stale-request
 * protection. Screens render the returned state and services own Birdeye HTTP.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppStateStatus } from "react-native";
import {
  BirdeyePriceHistoryError,
  fetchTokenPriceHistory,
  getBirdeyeUserFacingError,
} from "../services/birdeye";
import type {
  BirdeyeUserFacingError,
  TokenPriceHistoryInterval,
} from "../services/birdeye";
import { PricePoint } from "../types/token";

type UseTokenDetailsOptions = {
  enabled?: boolean;
  interval?: TokenPriceHistoryInterval;
  pollIntervalMs?: number;
};

type LoadMode = "initial" | "refresh" | "poll";

type TokenDetailsState = {
  priceHistory: PricePoint[];
  latestPrice: number | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  errorDetails: BirdeyeUserFacingError | null;
  lastUpdatedAt: number | null;
  refresh: () => Promise<void>;
};

type PriceHistoryCacheEntry = {
  priceHistory: PricePoint[];
  latestPrice: number | null;
  lastUpdatedAt: number;
};

type PriceHistoryCooldownEntry = {
  until: number;
  status?: number;
};

const DEFAULT_INTERVAL: TokenPriceHistoryInterval = "1D";
const DEFAULT_POLL_INTERVAL_MS = 30 * 1000;
const MIN_POLL_INTERVAL_MS = 30 * 1000;
const PRICE_HISTORY_CACHE_TTL_MS = 30 * 1000;
const RATE_LIMIT_COOLDOWN_MS = 3 * 60 * 1000;
const PROVIDER_COOLDOWN_MS = 5 * 60 * 1000;
const TOKEN_DETAILS_ERROR_MESSAGE = "Price data unavailable.";

const cacheByTokenRange = new Map<string, PriceHistoryCacheEntry>();
const cooldownByTokenRange = new Map<string, PriceHistoryCooldownEntry>();

const getCacheKey = (
  mintAddress: string,
  interval: TokenPriceHistoryInterval,
): string => `${mintAddress.trim().toLowerCase()}:${interval}`;

const getLatestValidPrice = (priceHistory: PricePoint[]): number | null => {
  for (let index = priceHistory.length - 1; index >= 0; index -= 1) {
    const price = priceHistory[index]?.price;

    if (Number.isFinite(price) && price > 0) {
      return price;
    }
  }

  return null;
};

const isAbortError = (error: unknown): boolean =>
  Boolean(
    error &&
      typeof error === "object" &&
      "name" in error &&
      error.name === "AbortError",
  );

const isFreshCache = (entry: PriceHistoryCacheEntry | undefined): boolean =>
  Boolean(entry && Date.now() - entry.lastUpdatedAt < PRICE_HISTORY_CACHE_TTL_MS);

const getActiveCooldown = (
  cacheKey: string,
): PriceHistoryCooldownEntry | null => {
  const cooldown = cooldownByTokenRange.get(cacheKey);

  if (!cooldown) {
    return null;
  }

  if (Date.now() >= cooldown.until) {
    cooldownByTokenRange.delete(cacheKey);
    return null;
  }

  return cooldown;
};

const storeCooldown = (cacheKey: string, error: unknown): void => {
  if (!(error instanceof BirdeyePriceHistoryError) || !error.status) {
    return;
  }

  if (error.status === 429) {
    cooldownByTokenRange.set(cacheKey, {
      status: error.status,
      until: Date.now() + RATE_LIMIT_COOLDOWN_MS,
    });
    return;
  }

  if (error.status >= 500 && error.status <= 599) {
    cooldownByTokenRange.set(cacheKey, {
      status: error.status,
      until: Date.now() + PROVIDER_COOLDOWN_MS,
    });
  }
};

/**
 * useTokenDetails - Loads range-aware TokenDetails chart data while focused.
 *
 * WHAT it does:
 * Fetches real Birdeye OHLCV close prices for the selected chart range, exposes
 * the latest fetched price, records refresh metadata, and polls conservatively.
 *
 * WHY it exists:
 * TokenDetails needs honest chart range switching without blanking existing
 * chart data or hammering Birdeye's 60-rpm plan limit.
 *
 * HOW it connects to MoonTradr:
 * TokenDetailsScreen passes the selected mint/range. The hook calls the Birdeye
 * service, keeps per-range cache/cooldown state, and PriceChart renders the
 * returned PricePoint[].
 */
export const useTokenDetails = (
  mintAddress: string,
  options: UseTokenDetailsOptions = {},
): TokenDetailsState => {
  const enabled = options.enabled ?? true;
  const interval = options.interval ?? DEFAULT_INTERVAL;
  const pollIntervalMs = Math.max(
    options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
    MIN_POLL_INTERVAL_MS,
  );
  const normalizedMintAddress = useMemo(() => mintAddress.trim(), [mintAddress]);
  const cacheKey = useMemo(
    () => getCacheKey(normalizedMintAddress, interval),
    [interval, normalizedMintAddress],
  );
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const cachedInitialEntry = cacheByTokenRange.get(cacheKey);
  const [priceHistory, setPriceHistory] = useState<PricePoint[]>(
    () => cachedInitialEntry?.priceHistory ?? [],
  );
  const [latestPrice, setLatestPrice] = useState<number | null>(
    () => cachedInitialEntry?.latestPrice ?? null,
  );
  const [loading, setLoading] = useState<boolean>(
    Boolean(normalizedMintAddress && !cachedInitialEntry),
  );
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] =
    useState<BirdeyeUserFacingError | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(
    () => cachedInitialEntry?.lastUpdatedAt ?? null,
  );
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const isAppActive = appState === "active";

  useEffect(() => {
    const subscription = AppState.addEventListener("change", setAppState);

    return () => {
      subscription.remove();
    };
  }, []);

  const applyCacheEntry = useCallback((entry: PriceHistoryCacheEntry): void => {
    setPriceHistory(entry.priceHistory);
    setLatestPrice(entry.latestPrice);
    setLastUpdatedAt(entry.lastUpdatedAt);
  }, []);

  const loadPriceHistory = useCallback(
    async (mode: LoadMode): Promise<void> => {
      requestIdRef.current += 1;
      const requestId = requestIdRef.current;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;

      if (!enabled || !normalizedMintAddress) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const cachedEntry = cacheByTokenRange.get(cacheKey);
      const activeCooldown = getActiveCooldown(cacheKey);

      if (cachedEntry && mode === "initial") {
        applyCacheEntry(cachedEntry);

        if (isFreshCache(cachedEntry)) {
          setLoading(false);
          setRefreshing(false);
          setError(null);
          setErrorDetails(null);
          return;
        }
      }

      if (activeCooldown) {
        if (cachedEntry) {
          applyCacheEntry(cachedEntry);
        }

        setLoading(false);
        setRefreshing(false);
        setError(TOKEN_DETAILS_ERROR_MESSAGE);
        setErrorDetails(null);
        return;
      }

      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      setError(null);
      setErrorDetails(null);

      if (mode === "initial") {
        setLoading(!cachedEntry);
      } else {
        setRefreshing(true);
      }

      try {
        const data = await fetchTokenPriceHistory(normalizedMintAddress, {
          interval,
          signal: abortController.signal,
        });

        if (
          abortController.signal.aborted ||
          requestIdRef.current !== requestId
        ) {
          return;
        }

        const cacheEntry: PriceHistoryCacheEntry = {
          priceHistory: data,
          latestPrice: getLatestValidPrice(data),
          lastUpdatedAt: Date.now(),
        };
        cacheByTokenRange.set(cacheKey, cacheEntry);
        applyCacheEntry(cacheEntry);
        setError(null);
        setErrorDetails(null);
      } catch (caughtError: unknown) {
        if (
          isAbortError(caughtError) ||
          abortController.signal.aborted ||
          requestIdRef.current !== requestId
        ) {
          return;
        }

        storeCooldown(cacheKey, caughtError);

        if (__DEV__) {
          console.warn("[useTokenDetails] Price history refresh failed.", caughtError);
        }

        if (cachedEntry) {
          applyCacheEntry(cachedEntry);
        }

        const details = getBirdeyeUserFacingError(caughtError, "/defi/ohlcv");
        setError(details.message);
        setErrorDetails(details);
      } finally {
        if (requestIdRef.current === requestId) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      applyCacheEntry,
      cacheKey,
      enabled,
      interval,
      normalizedMintAddress,
    ],
  );

  useEffect(() => {
    if (!enabled || !isAppActive || !normalizedMintAddress) {
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setLoading(false);
      setRefreshing(false);
      return undefined;
    }

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const schedulePoll = (): void => {
      timeoutId = setTimeout(() => {
        void (async () => {
          await loadPriceHistory("poll");

          if (!cancelled) {
            schedulePoll();
          }
        })();
      }, pollIntervalMs);
    };

    void loadPriceHistory("initial");
    schedulePoll();

    return () => {
      cancelled = true;
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [
    enabled,
    isAppActive,
    loadPriceHistory,
    normalizedMintAddress,
    pollIntervalMs,
  ]);

  const refresh = useCallback(async (): Promise<void> => {
    await loadPriceHistory("refresh");
  }, [loadPriceHistory]);

  return {
    priceHistory,
    latestPrice,
    loading,
    refreshing,
    error,
    errorDetails,
    lastUpdatedAt,
    refresh,
  };
};
