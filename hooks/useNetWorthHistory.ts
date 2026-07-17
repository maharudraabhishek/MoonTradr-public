/**
 * useNetWorthHistory.ts - Real local portfolio net worth snapshot history.
 *
 * The account screen has no server-backed portfolio-history table yet, so this
 * hook stores real observed wallet totals locally per wallet address. It never
 * generates synthetic growth or fake chart points.
 */

import { useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { NetWorthRange, NetWorthSnapshot } from "../types/portfolio";

type UseNetWorthHistoryState = {
  historyPoints: number[];
  hasHistory: boolean;
};

const STORAGE_KEY_PREFIX = "moontradr.netWorthHistory";
const LEGACY_SAFE_STORAGE_KEY_PREFIX = "moontradr.net-worth-history";
const UNSAFE_STORAGE_KEY_CHARACTER_PATTERN = /[^A-Za-z0-9._-]/g;
const MAX_SNAPSHOTS = 180;
const MIN_SNAPSHOT_INTERVAL_MS = 30 * 60 * 1000;

const RANGE_TO_MS: Record<NetWorthRange, number> = {
  "1D": 24 * 60 * 60 * 1000,
  "1W": 7 * 24 * 60 * 60 * 1000,
  "1M": 30 * 24 * 60 * 60 * 1000,
  "3M": 90 * 24 * 60 * 60 * 1000,
  "1Y": 365 * 24 * 60 * 60 * 1000,
};

/**
 * sanitizeWalletForStorageKey - Keeps SecureStore keys inside Expo's charset.
 *
 * WHAT it does:
 * Replaces unsupported key characters with `_`.
 *
 * WHY it exists:
 * Expo SecureStore keys may contain only letters, numbers, `.`, `-`, and `_`.
 *
 * HOW it connects to MoonTradr:
 * Net-worth snapshots are wallet-scoped without reintroducing invalid `:`
 * separators or unsafe wallet-derived characters.
 */
const sanitizeWalletForStorageKey = (walletAddress: string): string => {
  const sanitizedWallet = walletAddress
    .trim()
    .replace(UNSAFE_STORAGE_KEY_CHARACTER_PATTERN, "_");

  return sanitizedWallet || "unknown";
};

const getStorageKey = (walletAddress: string): string =>
  `${STORAGE_KEY_PREFIX}.${sanitizeWalletForStorageKey(walletAddress)}`;

const getLegacySafeStorageKey = (walletAddress: string): string =>
  `${LEGACY_SAFE_STORAGE_KEY_PREFIX}.${sanitizeWalletForStorageKey(walletAddress)}`;

const isSnapshot = (value: unknown): value is NetWorthSnapshot => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.timestamp === "string" &&
    record.timestamp.trim().length > 0 &&
    typeof record.totalUsd === "number" &&
    Number.isFinite(record.totalUsd)
  );
};

const sanitizeSnapshots = (value: unknown): NetWorthSnapshot[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(isSnapshot)
    .sort(
      (left, right) =>
        new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime(),
    )
    .slice(-MAX_SNAPSHOTS);
};

const shouldAppendSnapshot = (
  snapshots: NetWorthSnapshot[],
  totalUsd: number,
): boolean => {
  if (snapshots.length === 0) {
    return true;
  }

  const lastSnapshot = snapshots[snapshots.length - 1];
  const lastTimestamp = new Date(lastSnapshot.timestamp).getTime();

  if (!Number.isFinite(lastTimestamp)) {
    return true;
  }

  const enoughTimePassed =
    Date.now() - lastTimestamp >= MIN_SNAPSHOT_INTERVAL_MS;
  const valueChanged = Math.abs(lastSnapshot.totalUsd - totalUsd) >= 0.005;

  return enoughTimePassed || valueChanged;
};

const persistSnapshots = async (
  walletAddress: string,
  snapshots: NetWorthSnapshot[],
): Promise<void> => {
  try {
    await SecureStore.setItemAsync(
      getStorageKey(walletAddress),
      JSON.stringify(snapshots),
    );
  } catch (error: unknown) {
    if (__DEV__) {
      console.warn("[useNetWorthHistory] Failed to persist snapshots.", error);
    }
  }
};

/**
 * readStoredSnapshots - Loads wallet history and migrates the prior safe key.
 *
 * WHAT it does:
 * Reads the new safe key first, then the previous hyphenated safe key, and
 * copies valid old snapshots into the new key when needed.
 *
 * WHY it exists:
 * MoonTradr can fix the SecureStore key format without discarding real local
 * history collected by earlier safe builds.
 *
 * HOW it connects to MoonTradr:
 * Only sanitized, real observed snapshots are returned; no synthetic history
 * points are created during migration.
 */
const readStoredSnapshots = async (
  walletAddress: string,
): Promise<NetWorthSnapshot[]> => {
  const storageKey = getStorageKey(walletAddress);
  const storedValue = await SecureStore.getItemAsync(storageKey);

  if (storedValue) {
    return sanitizeSnapshots(JSON.parse(storedValue));
  }

  const legacySafeStorageKey = getLegacySafeStorageKey(walletAddress);

  if (legacySafeStorageKey === storageKey) {
    return [];
  }

  const legacyStoredValue = await SecureStore.getItemAsync(legacySafeStorageKey);

  if (!legacyStoredValue) {
    return [];
  }

  const legacySnapshots = sanitizeSnapshots(JSON.parse(legacyStoredValue));

  if (legacySnapshots.length > 0) {
    await persistSnapshots(walletAddress, legacySnapshots);
  }

  return legacySnapshots;
};

export const useNetWorthHistory = (
  walletAddress: string | null | undefined,
  totalUsd: number,
  selectedRange: NetWorthRange,
): UseNetWorthHistoryState => {
  const normalizedWalletAddress = walletAddress?.trim() ?? "";
  const [snapshots, setSnapshots] = useState<NetWorthSnapshot[]>([]);
  const [loadedWalletAddress, setLoadedWalletAddress] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadSnapshots = async (): Promise<void> => {
      setLoadedWalletAddress(null);

      if (!normalizedWalletAddress) {
        setSnapshots([]);
        return;
      }

      try {
        const storedSnapshots = await readStoredSnapshots(normalizedWalletAddress);

        if (cancelled) {
          return;
        }

        setSnapshots(storedSnapshots);
        setLoadedWalletAddress(normalizedWalletAddress);
      } catch (error: unknown) {
        if (__DEV__) {
          console.warn("[useNetWorthHistory] Failed to load snapshots.", error);
        }

        if (!cancelled) {
          setSnapshots([]);
          setLoadedWalletAddress(normalizedWalletAddress);
        }
      }
    };

    void loadSnapshots();

    return () => {
      cancelled = true;
    };
  }, [normalizedWalletAddress]);

  useEffect(() => {
    /**
     * Storage readiness guard:
     * The append effect waits for this exact wallet to load so a fresh current
     * total cannot overwrite older real snapshots during app startup.
     */
    if (
      !normalizedWalletAddress ||
      loadedWalletAddress !== normalizedWalletAddress ||
      !Number.isFinite(totalUsd) ||
      totalUsd <= 0
    ) {
      return;
    }

    setSnapshots((currentSnapshots) => {
      if (!shouldAppendSnapshot(currentSnapshots, totalUsd)) {
        return currentSnapshots;
      }

      const nextSnapshots = [
        ...currentSnapshots,
        {
          timestamp: new Date().toISOString(),
          totalUsd,
        },
      ].slice(-MAX_SNAPSHOTS);

      void persistSnapshots(normalizedWalletAddress, nextSnapshots);
      return nextSnapshots;
    });
  }, [loadedWalletAddress, normalizedWalletAddress, totalUsd]);

  const historyPoints = useMemo(() => {
    if (snapshots.length === 0) {
      return [];
    }

    const rangeWindowMs = RANGE_TO_MS[selectedRange];
    const cutoffTimestamp = Date.now() - rangeWindowMs;

    return snapshots
      .filter((snapshot) => {
        const snapshotTime = new Date(snapshot.timestamp).getTime();
        return Number.isFinite(snapshotTime) && snapshotTime >= cutoffTimestamp;
      })
      .map((snapshot) => snapshot.totalUsd);
  }, [selectedRange, snapshots]);

  const hasMeaningfulHistory = historyPoints.some((point) => point > 0);

  return {
    historyPoints,
    hasHistory: historyPoints.length >= 2 && hasMeaningfulHistory,
  };
};
