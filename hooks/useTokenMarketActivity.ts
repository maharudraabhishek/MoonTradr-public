/**
 * SOLID: Single Responsibility Principle - this hook owns TokenDetails market
 * activity state, cache, cooldowns, refresh, and stale-request protection.
 *
 * OOP: Abstraction - TokenDetails receives a stable hook contract and does not
 * coordinate Worker requests, cache entries, or provider error categories.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FetchTokenMarketActivityResult,
  fetchTokenMarketActivity,
} from "../services/tokenActivity";
import {
  TokenMarketActivity,
  TokenMarketActivityErrorCode,
} from "../types/tokenActivity";

type UseTokenMarketActivityState = {
  activities: TokenMarketActivity[];
  loading: boolean;
  refreshing: boolean;
  errorCode: TokenMarketActivityErrorCode | null;
  errorMessage: string | null;
  unavailableReason: string | null;
  refresh: () => Promise<void>;
};

type CacheEntry = FetchTokenMarketActivityResult & {
  fetchedAt: number;
};

type CooldownEntry = {
  until: number;
  errorCode: TokenMarketActivityErrorCode;
  errorMessage: string;
  status?: number;
};

type LoadMode = "initial" | "refresh";

const ACTIVITY_TTL_MS = 60 * 1000;
const RATE_LIMIT_COOLDOWN_MS = 3 * 60 * 1000;
const PROVIDER_COOLDOWN_MS = 5 * 60 * 1000;
const DEFAULT_ACTIVITY_LIMIT = 20;

const cacheByToken = new Map<string, CacheEntry>();
const cooldownByToken = new Map<string, CooldownEntry>();
const inFlightByToken = new Map<string, Promise<FetchTokenMarketActivityResult>>();

const getCacheKey = (tokenAddress: string): string =>
  tokenAddress.trim().toLowerCase();

const getUnavailableReason = (
  errorCode: TokenMarketActivityErrorCode | null,
  errorMessage: string | null,
): string | null => {
  if (!errorCode) {
    return null;
  }

  if (
    errorCode === "missing_config" ||
    errorCode === "unauthorized" ||
    errorCode === "forbidden"
  ) {
    return "Token activity is unavailable with the current configuration.";
  }

  if (errorCode === "rate_limited") {
    return "Activity is rate limited. Try again shortly.";
  }

  if (errorCode === "parse") {
    return "Token activity could not be read safely.";
  }

  if (errorCode === "missing_token") {
    return "No recent token activity available.";
  }

  return errorMessage ?? "Token activity is unavailable right now.";
};

const getCachedEntry = (cacheKey: string): CacheEntry | null =>
  cacheByToken.get(cacheKey) ?? null;

const getActiveCooldown = (cacheKey: string): CooldownEntry | null => {
  const cooldown = cooldownByToken.get(cacheKey);

  if (!cooldown) {
    return null;
  }

  if (Date.now() >= cooldown.until) {
    cooldownByToken.delete(cacheKey);
    return null;
  }

  return cooldown;
};

const storeCooldown = (
  cacheKey: string,
  result: FetchTokenMarketActivityResult,
): void => {
  if (result.errorCode === "rate_limited") {
    cooldownByToken.set(cacheKey, {
      until: Date.now() + RATE_LIMIT_COOLDOWN_MS,
      errorCode: result.errorCode,
      errorMessage:
        result.errorMessage ?? "Activity is rate limited. Try again shortly.",
      status: result.status,
    });
    return;
  }

  if (
    result.errorCode === "provider_unavailable" ||
    (result.status !== undefined && result.status >= 500 && result.status <= 599)
  ) {
    cooldownByToken.set(cacheKey, {
      until: Date.now() + PROVIDER_COOLDOWN_MS,
      errorCode: "provider_unavailable",
      errorMessage: result.errorMessage ?? "Token activity is unavailable right now.",
      status: result.status,
    });
  }
};

const shouldUseFreshCache = (cacheEntry: CacheEntry | null): boolean =>
  Boolean(cacheEntry && Date.now() - cacheEntry.fetchedAt < ACTIVITY_TTL_MS);

const getOrStartFetch = (
  cacheKey: string,
  tokenAddress: string,
  tokenSymbol: string | undefined,
  signal: AbortSignal,
): Promise<FetchTokenMarketActivityResult> => {
  const existingRequest = inFlightByToken.get(cacheKey);

  if (existingRequest) {
    return existingRequest;
  }

  const request = fetchTokenMarketActivity({
    tokenAddress,
    tokenSymbol,
    limit: DEFAULT_ACTIVITY_LIMIT,
    signal,
  }).finally(() => {
    if (inFlightByToken.get(cacheKey) === request) {
      inFlightByToken.delete(cacheKey);
    }
  });

  inFlightByToken.set(cacheKey, request);
  return request;
};

/**
 * useTokenMarketActivity - Loads Birdeye market trades for one token mint.
 *
 * WHAT it does:
 * Fetches market-wide token activity without polling, caches rows for 60
 * seconds, dedupes concurrent requests, and pauses during 429/5xx cooldowns.
 *
 * WHY it exists:
 * TokenDetails needs public trader activity for the selected trending token,
 * while Feed and Portfolio keep using Supabase current-user activity.
 *
 * HOW it connects to MoonTradr:
 * TokenDetails passes the selected token address/symbol and renders the hook's
 * normalized rows, loading state, and safe unavailable reason.
 */
export const useTokenMarketActivity = (
  tokenAddress?: string,
  tokenSymbol?: string,
): UseTokenMarketActivityState => {
  const normalizedTokenAddress = useMemo(
    () => tokenAddress?.trim() ?? "",
    [tokenAddress],
  );
  const normalizedTokenSymbol = useMemo(
    () => tokenSymbol?.trim().toUpperCase(),
    [tokenSymbol],
  );
  const cacheKey = useMemo(
    () => (normalizedTokenAddress ? getCacheKey(normalizedTokenAddress) : ""),
    [normalizedTokenAddress],
  );
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [activities, setActivities] = useState<TokenMarketActivity[]>(() => {
    if (!cacheKey) {
      return [];
    }

    return getCachedEntry(cacheKey)?.activities ?? [];
  });
  const [loading, setLoading] = useState<boolean>(Boolean(normalizedTokenAddress));
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorCode, setErrorCode] =
    useState<TokenMarketActivityErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const applyError = useCallback(
    (
      code: TokenMarketActivityErrorCode | null,
      message: string | null,
    ): void => {
      setErrorCode(code);
      setErrorMessage(message);
    },
    [],
  );

  const loadActivity = useCallback(
    async (mode: LoadMode): Promise<void> => {
      requestIdRef.current += 1;
      const requestId = requestIdRef.current;

      abortControllerRef.current?.abort();
      abortControllerRef.current = null;

      if (!normalizedTokenAddress || !cacheKey) {
        setActivities([]);
        setLoading(false);
        setRefreshing(false);
        applyError(null, null);
        return;
      }

      const cachedEntry = getCachedEntry(cacheKey);
      const activeCooldown = getActiveCooldown(cacheKey);

      if (activeCooldown) {
        setActivities(cachedEntry?.activities ?? []);
        setLoading(false);
        setRefreshing(false);
        applyError(activeCooldown.errorCode, activeCooldown.errorMessage);
        return;
      }

      if (mode === "initial" && shouldUseFreshCache(cachedEntry)) {
        setActivities(cachedEntry?.activities ?? []);
        setLoading(false);
        setRefreshing(false);
        applyError(cachedEntry?.errorCode ?? null, cachedEntry?.errorMessage ?? null);
        return;
      }

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      if (mode === "initial") {
        setLoading((cachedEntry?.activities.length ?? 0) === 0);
      } else {
        setRefreshing(true);
      }

      applyError(null, null);

      try {
        const result = await getOrStartFetch(
          cacheKey,
          normalizedTokenAddress,
          normalizedTokenSymbol,
          abortController.signal,
        );

        if (
          abortController.signal.aborted ||
          requestIdRef.current !== requestId
        ) {
          return;
        }

        storeCooldown(cacheKey, result);

        if (!result.errorCode) {
          const cacheEntry: CacheEntry = {
            ...result,
            fetchedAt: Date.now(),
          };
          cacheByToken.set(cacheKey, cacheEntry);
          setActivities(result.activities);
          applyError(null, null);
          return;
        }

        if (result.activities.length > 0) {
          const cacheEntry: CacheEntry = {
            ...result,
            fetchedAt: Date.now(),
          };
          cacheByToken.set(cacheKey, cacheEntry);
          setActivities(result.activities);
        } else if (cachedEntry) {
          setActivities(cachedEntry.activities);
        } else {
          setActivities([]);
        }

        applyError(
          result.errorCode,
          result.errorMessage ?? getUnavailableReason(result.errorCode, null),
        );
      } catch (error: unknown) {
        if (
          abortController.signal.aborted ||
          requestIdRef.current !== requestId
        ) {
          return;
        }

        const cachedRows = getCachedEntry(cacheKey)?.activities ?? [];
        setActivities(cachedRows);
        applyError("unknown", "Token activity is unavailable right now.");

        if (__DEV__) {
          console.warn("[useTokenMarketActivity] Unexpected activity failure.", {
            cacheKey,
            message: error instanceof Error ? error.message : "unknown",
          });
        }
      } finally {
        if (requestIdRef.current === requestId) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      applyError,
      cacheKey,
      normalizedTokenAddress,
      normalizedTokenSymbol,
    ],
  );

  useEffect(() => {
    void loadActivity("initial");

    return () => {
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, [loadActivity]);

  const refresh = useCallback(async (): Promise<void> => {
    await loadActivity("refresh");
  }, [loadActivity]);

  return {
    activities,
    loading,
    refreshing,
    errorCode,
    errorMessage,
    unavailableReason: getUnavailableReason(errorCode, errorMessage),
    refresh,
  };
};
