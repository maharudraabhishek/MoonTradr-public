/**
 * supabase.ts - Supabase client and user activity access for MoonTradr.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This service owns exactly one concern: talking to Supabase. It does not render
 * UI, manage React state, or know how the Portfolio screen is arranged.
 *
 * OOP: Encapsulation
 * Environment validation, snake_case column names, and Supabase errors stay
 * inside this service. Hooks receive clean Activity objects.
 */

import { createClient } from "@supabase/supabase-js";
import {
  Activity,
  ActivityType,
  InsertActivityInput,
} from "../types/portfolio";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const SUPABASE_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

/**
 * assertSupabaseEnv - Validates public Supabase config before client creation.
 *
 * WHAT it does:
 * Throws a developer-facing setup error when required public env vars are absent.
 *
 * WHY it exists:
 * A missing URL/key otherwise appears later as a vague network or auth failure.
 *
 * HOW it connects to portfolio/wallet:
 * Portfolio activity history cannot load until the app can reach Supabase.
 */
const assertSupabaseEnv = (): void => {
  const missingNames: string[] = [];

  if (!SUPABASE_URL) {
    missingNames.push("EXPO_PUBLIC_SUPABASE_URL");
  }

  if (!SUPABASE_PUBLISHABLE_KEY) {
    missingNames.push("EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }

  if (missingNames.length > 0) {
    throw new Error(
      `[SupabaseService] Missing ${missingNames.join(
        ", ",
      )}. Add public Supabase config to .env before opening Portfolio.`,
    );
  }
};

assertSupabaseEnv();

/**
 * supabase - Public Supabase client configured with the publishable key.
 *
 * WHAT it does:
 * Creates the client used for Data API reads and future safe writes.
 *
 * WHY it exists:
 * Centralising the client prevents duplicate setup and keeps service-role keys
 * out of the mobile app.
 *
 * HOW it connects to portfolio/wallet:
 * It powers the Activity tab's user_activities reads.
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

type ActivityRow = {
  id: string | null;
  wallet_address: string | null;
  type: string | null;
  token_address: string | null;
  token_symbol: string | null;
  token_logo_uri: string | null;
  amount: number | string | null;
  price_usd: number | string | null;
  value_usd: number | string | null;
  tx_signature: string | null;
  created_at: string | null;
};

/**
 * isActivityType - Narrows a database string into MoonTradr's activity union.
 *
 * WHAT it does:
 * Accepts only buy, sell, and transfer.
 *
 * WHY it exists:
 * Supabase rows are external data, so TypeScript cannot trust the database
 * value until runtime code checks it.
 *
 * HOW it connects to portfolio/wallet:
 * Valid activity types drive the ActivityItem badge and wallet history meaning.
 */
const isActivityType = (value: string | null): value is ActivityType =>
  value === "buy" || value === "sell" || value === "transfer";

/**
 * toNumber - Converts Supabase numeric values into finite JavaScript numbers.
 *
 * WHAT it does:
 * Handles Postgres numeric columns returned as strings by some clients.
 *
 * WHY it exists:
 * Portfolio rows must never render NaN for token amounts or USD values.
 *
 * HOW it connects to portfolio/wallet:
 * Activity amounts and values are the numbers users scan in wallet history.
 */
const toNumber = (value: number | string | null | undefined): number => {
  const parsedValue = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsedValue) ? parsedValue : 0;
};

/**
 * mapActivityRow - Converts a Supabase user_activities row to Activity.
 *
 * WHAT it does:
 * Maps snake_case database columns into camelCase app fields.
 *
 * WHY it exists:
 * Screens and components should not know database column naming conventions.
 *
 * HOW it connects to portfolio/wallet:
 * It turns persisted wallet history into rows the Activity tab can render.
 */
const mapActivityRow = (row: ActivityRow): Activity | null => {
  if (!isActivityType(row.type)) {
    return null;
  }

  return {
    id: row.id ?? "",
    walletAddress: row.wallet_address ?? "",
    type: row.type,
    tokenAddress: row.token_address ?? "",
    tokenSymbol: row.token_symbol ?? "UNKNOWN",
    tokenLogoURI: row.token_logo_uri,
    amount: toNumber(row.amount),
    priceUsd: row.price_usd === null ? null : toNumber(row.price_usd),
    valueUsd: row.value_usd === null ? null : toNumber(row.value_usd),
    txSignature: row.tx_signature,
    createdAt: row.created_at ?? new Date(0).toISOString(),
  };
};

/**
 * assertInsertActivityIsReal - Prevents future fake trade activity writes.
 *
 * WHAT it does:
 * Requires buy/sell activity rows to include a non-empty transaction signature.
 *
 * WHY it exists:
 * Trade history must represent confirmed chain activity, not optimistic UI
 * state, quote attempts, demo data, or local tests.
 *
 * HOW it connects to MoonTradr:
 * useSwap passes a finalized signature before insertActivity. Transfer rows
 * remain compatible with the existing wallet action flow.
 */
const assertInsertActivityIsReal = (
  activityInput: InsertActivityInput,
): void => {
  if (
    (activityInput.type === "buy" || activityInput.type === "sell") &&
    !activityInput.txSignature?.trim()
  ) {
    throw new Error(
      "[SupabaseService] Refusing to insert trade activity without a confirmed transaction signature.",
    );
  }
};

/**
 * fetchActivities - Reads wallet activity from public.user_activities.
 *
 * WHAT it does:
 * Queries rows for one wallet address ordered newest first.
 *
 * WHY it exists:
 * The Activity tab should be backed by Supabase while safely tolerating an
 * empty table and surfacing RLS/Data API errors separately from no rows.
 *
 * HOW it connects to portfolio/wallet:
 * The returned Activity[] is the wallet history shown beside holdings.
 */
export const fetchActivities = async (
  walletAddress: string,
): Promise<Activity[]> => {
  const trimmedWalletAddress = walletAddress.trim();

  if (!trimmedWalletAddress) {
    return [];
  }

  const { data, error } = await supabase
    .from("user_activities")
    .select(
      "id,wallet_address,type,token_address,token_symbol,token_logo_uri,amount,price_usd,value_usd,tx_signature,created_at",
    )
    .eq("wallet_address", trimmedWalletAddress)
    .order("created_at", { ascending: false });

  if (error) {
    if (__DEV__) {
      console.warn("[SupabaseService] Activity read failed.", {
        code: error.code,
        message: error.message,
      });
    }

    throw new Error("Could not load wallet activity.");
  }

  return ((data ?? []) as ActivityRow[])
    .map(mapActivityRow)
    .filter((activity): activity is Activity => activity !== null);
};

/**
 * insertActivity - Persists one wallet activity row to Supabase.
 *
 * WHAT it does:
 * Maps camelCase Activity input into snake_case user_activities columns.
 *
 * WHY it exists:
 * Block 5 can record real trades through one service boundary instead of
 * spreading database details across screens.
 *
 * HOW it connects to portfolio/wallet:
 * Inserted rows become the Activity tab history for the active wallet.
 */
export const insertActivity = async (
  activityInput: InsertActivityInput,
): Promise<void> => {
  assertInsertActivityIsReal(activityInput);

  const { error } = await supabase.from("user_activities").insert({
    wallet_address: activityInput.walletAddress,
    type: activityInput.type,
    token_address: activityInput.tokenAddress,
    token_symbol: activityInput.tokenSymbol,
    token_logo_uri: activityInput.tokenLogoURI ?? null,
    amount: activityInput.amount,
    price_usd: activityInput.priceUsd ?? null,
    value_usd: activityInput.valueUsd ?? null,
    tx_signature: activityInput.txSignature ?? null,
  });

  if (error) {
    throw new Error(
      `[SupabaseService] Could not insert wallet activity. Check secure write policy or server function setup. ${error.message}`,
    );
  }
};
