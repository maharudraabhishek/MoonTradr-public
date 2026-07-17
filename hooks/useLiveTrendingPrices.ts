/**
 * useLiveTrendingPrices.ts - Visible-row price refresh for Trending.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This hook owns one screen-level timer for real provider value refreshes. It
 * does not render rows, fetch token pages, or invent missing market fields.
 *
 * OOP: Encapsulation
 * Timer cleanup, abort handling, and address normalization are private to this
 * hook. The screen only passes visible addresses and receives merged updates.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import type { AppStateStatus } from "react-native";
import { fetchTrendingTokenPriceUpdates } from "../services/birdeye";
import type { TrendingTokenPriceUpdates } from "../services/birdeye";

type UseLiveTrendingPricesParams = {
  visibleTokenAddresses: string[];
  enabled: boolean;
  onUpdate: (updates: TrendingTokenPriceUpdates) => void;
  intervalMs?: number;
};

const MIN_REFRESH_INTERVAL_MS = 5_000;
const DEFAULT_REFRESH_INTERVAL_MS = 5_000;
const MAX_VISIBLE_PRICE_ADDRESSES = 100;

const normalizeAddresses = (addresses: string[]): string[] => {
  const seen = new Set<string>();
  const normalizedAddresses: string[] = [];

  addresses.forEach((address) => {
    const trimmedAddress = address.trim();
    const addressKey = trimmedAddress.toLowerCase();

    if (!addressKey || seen.has(addressKey)) {
      return;
    }

    seen.add(addressKey);
    normalizedAddresses.push(trimmedAddress);
  });

  return normalizedAddresses.slice(0, MAX_VISIBLE_PRICE_ADDRESSES);
};

/**
 * useLiveTrendingPrices - Refreshes only visible row values on one timer.
 *
 * WHAT:
 * Calls Worker-proxied multi_price for visible tokens while Trending is active.
 *
 * WHY:
 * The Home feed should feel live without per-row timers, one-second polling, or
 * fake values when Birdeye omits a field.
 *
 * HOW:
 * A single interval fetches the deduped visible address set, aborts stale
 * requests on screen blur/unmount, and merges only returned provider fields.
 */
export const useLiveTrendingPrices = ({
  visibleTokenAddresses,
  enabled,
  onUpdate,
  intervalMs = DEFAULT_REFRESH_INTERVAL_MS,
}: UseLiveTrendingPricesParams): void => {
  const safeIntervalMs = Math.max(intervalMs, MIN_REFRESH_INTERVAL_MS);
  const normalizedAddresses = useMemo(
    () => normalizeAddresses(visibleTokenAddresses),
    [visibleTokenAddresses],
  );
  const addressKey = normalizedAddresses.join("|");
  const onUpdateRef = useRef(onUpdate);
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const isAppActive = appState === "active";

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", setAppState);

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!enabled || !isAppActive || normalizedAddresses.length === 0) {
      return undefined;
    }

    let cancelled = false;
    let activeController: AbortController | null = null;

    const refreshVisiblePrices = async (): Promise<void> => {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      const updates = await fetchTrendingTokenPriceUpdates(
        normalizedAddresses,
        controller.signal,
      );

      if (cancelled || controller.signal.aborted || Object.keys(updates).length === 0) {
        return;
      }

      onUpdateRef.current(updates);
    };

    void refreshVisiblePrices();
    const intervalId = setInterval(refreshVisiblePrices, safeIntervalMs);

    return () => {
      cancelled = true;
      activeController?.abort();
      clearInterval(intervalId);
    };
  }, [addressKey, enabled, isAppActive, normalizedAddresses, safeIntervalMs]);
};
