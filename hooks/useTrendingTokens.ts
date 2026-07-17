/**
 * useTrendingTokens.ts - Paginated trending-token state for Home/Search.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This hook owns list state, pagination guards, refresh state, and safe merging
 * of real provider updates. Services perform HTTP calls and components render.
 *
 * OOP: Abstraction
 * Screens consume this hook's interface instead of knowing Birdeye request
 * details, pagination offsets, or duplicate-prevention rules.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchTrendingTokens,
  getBirdeyeUserFacingError,
  getTrendingTokenDataWarning,
} from "../services/birdeye";
import type {
  BirdeyeUserFacingError,
  TrendingTokenPriceUpdates,
} from "../services/birdeye";
import { Token } from "../types/token";

const DEFAULT_PAGE_SIZE = 20;

type UseTrendingTokensOptions = {
  pageSize?: number;
  enabled?: boolean;
};

interface TrendingTokensState {
  tokens: Token[];
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  error: string | null;
  errorDetails: BirdeyeUserFacingError | null;
  loadMoreError: string | null;
  loadMoreErrorDetails: BirdeyeUserFacingError | null;
  hasNextPage: boolean;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  mergeTokenUpdates: (updates: TrendingTokenPriceUpdates) => void;
}

const normalizeAddressKey = (address: string): string =>
  address.trim().toLowerCase();

const getPageSize = (value: number | undefined): number => {
  if (!Number.isFinite(value)) {
    return DEFAULT_PAGE_SIZE;
  }

  return Math.min(Math.max(Math.trunc(value ?? DEFAULT_PAGE_SIZE), 1), 50);
};

const mergeUniqueTokens = (existingTokens: Token[], incomingTokens: Token[]): Token[] => {
  const seen = new Set<string>();
  const mergedTokens: Token[] = [];

  [...existingTokens, ...incomingTokens].forEach((token) => {
    const addressKey = normalizeAddressKey(token.address);

    if (!addressKey || seen.has(addressKey)) {
      return;
    }

    seen.add(addressKey);
    mergedTokens.push(token);
  });

  return mergedTokens;
};

/**
 * useTrendingTokens - Loads Birdeye token_trending pages safely.
 *
 * WHAT:
 * Fetches the first Trending page, supports pull refresh, and loads next pages
 * with offset pagination.
 *
 * WHY:
 * MoonTradr's Home feed needs more than the first 20 rows without duplicating
 * tokens or wiping existing rows during refresh/provider failures.
 *
 * HOW:
 * Refs guard in-flight requests, stale responses, and unmounted screens. The
 * offset is the current unique token count, matching Birdeye offset/limit pages.
 */
export const useTrendingTokens = (
  options: UseTrendingTokensOptions = {},
): TrendingTokensState => {
  const pageSize = getPageSize(options.pageSize);
  const enabled = options.enabled ?? true;
  const [tokens, setTokens] = useState<Token[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] =
    useState<BirdeyeUserFacingError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [loadMoreErrorDetails, setLoadMoreErrorDetails] =
    useState<BirdeyeUserFacingError | null>(null);
  const [hasNextPage, setHasNextPage] = useState(true);
  const mountedRef = useRef(false);
  const tokensRef = useRef<Token[]>([]);
  const refreshingRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const hasNextPageRef = useRef(true);
  const replaceRequestIdRef = useRef(0);
  const refreshControllerRef = useRef<AbortController | null>(null);
  const loadMoreControllerRef = useRef<AbortController | null>(null);

  const setTokenList = useCallback((nextTokens: Token[]) => {
    tokensRef.current = nextTokens;
    setTokens(nextTokens);
  }, []);

  const setNextPageAvailable = useCallback((nextValue: boolean) => {
    hasNextPageRef.current = nextValue;
    setHasNextPage(nextValue);
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    if (!enabled) {
      refreshControllerRef.current?.abort();
      setLoading(false);
      setRefreshing(false);
      refreshingRef.current = false;
      return;
    }

    if (refreshingRef.current) {
      return;
    }

    const requestId = replaceRequestIdRef.current + 1;
    replaceRequestIdRef.current = requestId;
    refreshControllerRef.current?.abort();
    const controller = new AbortController();
    refreshControllerRef.current = controller;
    refreshingRef.current = true;
    setError(null);
    setErrorDetails(null);
    setLoadMoreError(null);
    setLoadMoreErrorDetails(null);
    setRefreshing(tokensRef.current.length > 0);
    setLoading(tokensRef.current.length === 0);

    try {
      const firstPage = await fetchTrendingTokens({
        offset: 0,
        limit: pageSize,
        signal: controller.signal,
      });

      if (!mountedRef.current || replaceRequestIdRef.current !== requestId) {
        return;
      }

      const uniqueTokens = mergeUniqueTokens([], firstPage);
      setTokenList(uniqueTokens);
      setNextPageAvailable(firstPage.length >= pageSize && uniqueTokens.length > 0);
      const warning = getTrendingTokenDataWarning();
      setError(warning?.message ?? null);
      setErrorDetails(warning);
    } catch (caughtError: unknown) {
      if (controller.signal.aborted) {
        return;
      }

      if (mountedRef.current && replaceRequestIdRef.current === requestId) {
        const details = getBirdeyeUserFacingError(
          caughtError,
          "/defi/token_trending",
        );
        setError(details.message);
        setErrorDetails(details);
      }
    } finally {
      if (mountedRef.current && replaceRequestIdRef.current === requestId) {
        setLoading(false);
        setRefreshing(false);
      }

      if (replaceRequestIdRef.current === requestId) {
        refreshingRef.current = false;
      }
    }
  }, [enabled, pageSize, setNextPageAvailable, setTokenList]);

  const loadMore = useCallback(async (): Promise<void> => {
    if (
      !enabled ||
      loadingMoreRef.current ||
      refreshingRef.current ||
      !hasNextPageRef.current ||
      tokensRef.current.length === 0
    ) {
      return;
    }

    const offset = tokensRef.current.length;
    loadMoreControllerRef.current?.abort();
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);
    setLoadMoreErrorDetails(null);

    try {
      const nextPage = await fetchTrendingTokens({
        offset,
        limit: pageSize,
        signal: controller.signal,
      });

      if (!mountedRef.current || controller.signal.aborted) {
        return;
      }

      const previousCount = tokensRef.current.length;
      const nextTokens = mergeUniqueTokens(tokensRef.current, nextPage);
      setTokenList(nextTokens);
      setNextPageAvailable(
        nextPage.length >= pageSize && nextTokens.length > previousCount,
      );
      const warning = getTrendingTokenDataWarning();
      setError(warning?.message ?? null);
      setErrorDetails(warning);
    } catch (caughtError: unknown) {
      if (!controller.signal.aborted && mountedRef.current) {
        const details = getBirdeyeUserFacingError(
          caughtError,
          "/defi/token_trending",
        );
        setLoadMoreError(details.message);
        setLoadMoreErrorDetails(details);
      }
    } finally {
      if (mountedRef.current) {
        setLoadingMore(false);
      }

      loadingMoreRef.current = false;
    }
  }, [enabled, pageSize, setNextPageAvailable, setTokenList]);

  const mergeTokenUpdates = useCallback((updates: TrendingTokenPriceUpdates): void => {
    const updateEntries = Object.entries(updates);

    if (updateEntries.length === 0) {
      return;
    }

    setTokens((currentTokens) => {
      const nextTokens = currentTokens.map((token) => {
        const update = updates[normalizeAddressKey(token.address)];

        if (!update) {
          return token;
        }

        return {
          ...token,
          ...update,
        };
      });

      tokensRef.current = nextTokens;
      return nextTokens;
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();

    return () => {
      mountedRef.current = false;
      refreshControllerRef.current?.abort();
      loadMoreControllerRef.current?.abort();
    };
  }, [refresh]);

  return {
    tokens,
    loading,
    refreshing,
    loadingMore,
    error,
    errorDetails,
    loadMoreError,
    loadMoreErrorDetails,
    hasNextPage,
    refresh,
    loadMore,
    mergeTokenUpdates,
  };
};
