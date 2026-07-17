/**
 * useActivities.ts - Hook for Supabase-backed wallet activity history.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This hook manages activity fetch state only. Supabase access stays in the
 * service layer and rendering stays in PortfolioScreen/ActivityItem.
 *
 * OOP: Encapsulation
 * Loading flags, errors, and refresh behavior are private to this hook. The
 * Portfolio screen receives a small, stable interface.
 */

import { useCallback, useEffect, useState } from "react";
import { fetchActivities } from "../services/supabase";
import { Activity } from "../types/portfolio";

type UseActivitiesState = {
  activities: Activity[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const DEFAULT_ACTIVITY_ERROR_MESSAGE = "Could not load wallet activity.";

const formatShortWallet = (walletAddress: string): string =>
  `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`;

/**
 * useActivities - Loads Supabase activity rows for one wallet address.
 *
 * WHAT it does:
 * Fetches wallet activities on mount/address change and exposes refresh.
 *
 * WHY it exists:
 * PortfolioScreen should not directly call Supabase or manage activity fetch
 * state inside its render flow.
 *
 * HOW it connects to portfolio/wallet:
 * The returned rows are the Activity tab's wallet history.
 */
export const useActivities = (
  walletAddress: string | null | undefined,
): UseActivitiesState => {
  const normalizedWalletAddress = walletAddress?.trim() ?? "";
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(normalizedWalletAddress));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    if (!normalizedWalletAddress) {
      setActivities([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const shortWallet = formatShortWallet(normalizedWalletAddress);

    if (__DEV__) {
      console.log("[useActivities] Fetch start", { shortWallet });
    }

    try {
      const data = await fetchActivities(normalizedWalletAddress);
      setActivities(data);

      if (__DEV__) {
        console.log("[useActivities] Fetch success", { count: data.length });
      }
    } catch {
      const safeMessage = DEFAULT_ACTIVITY_ERROR_MESSAGE;

      if (__DEV__) {
        console.warn("[useActivities] Fetch failed", { safeMessage });
      }

      setActivities([]);
      setError(safeMessage);
    } finally {
      setLoading(false);
    }
  }, [normalizedWalletAddress]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    activities,
    loading,
    error,
    refresh,
  };
};
