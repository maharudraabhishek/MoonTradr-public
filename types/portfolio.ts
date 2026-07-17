/**
 * portfolio.ts - Portfolio contracts for wallet holdings and activity rows.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * The wallet portfolio is split into small contracts: Holding for live token
 * balances, Activity for Supabase history rows, and PortfolioSummary for hero
 * totals. Screens can depend only on the contract they render.
 *
 * OOP: Abstraction
 * These types hide whether data came from Birdeye, Supabase, or a future trade
 * engine. Portfolio UI works with MoonTradr-owned shapes, not vendor payloads.
 */

/**
 * ActivityType - Allowed portfolio history event kinds.
 *
 * WHAT it does:
 * Restricts activity rows to trade and movement actions MoonTradr understands.
 *
 * WHY it exists:
 * The Activity tab needs predictable badge colors and labels.
 *
 * HOW it connects to portfolio/wallet:
 * Each value represents a wallet-level event that can affect holdings.
 */
export type ActivityType = "buy" | "sell" | "transfer";

/**
 * Holding - One token balance in the user's Solana wallet.
 *
 * WHAT it does:
 * Describes a wallet-owned token with price, value, and 24h movement.
 *
 * WHY it exists:
 * HoldingCard needs a stable app-level shape regardless of Birdeye response
 * variations.
 *
 * HOW it connects to portfolio/wallet:
 * A list of Holding objects is the visible portfolio inventory.
 */
export interface Holding {
  address: string;
  symbol: string;
  name: string;
  logoURI?: string | null;
  amount: number;
  priceUsd: number;
  valueUsd: number;
  change24h: number;
}

/**
 * Activity - One persisted wallet activity row from Supabase.
 *
 * WHAT it does:
 * Models a buy, sell, or transfer displayed in the Activity tab.
 *
 * WHY it exists:
 * Supabase stores snake_case columns, but the app renders camelCase objects.
 *
 * HOW it connects to portfolio/wallet:
 * Activity records explain how a wallet's visible holdings changed over time.
 */
export interface Activity {
  id: string;
  walletAddress: string;
  type: ActivityType;
  tokenAddress: string;
  tokenSymbol: string;
  tokenLogoURI?: string | null;
  amount: number;
  priceUsd?: number | null;
  valueUsd?: number | null;
  txSignature?: string | null;
  createdAt: string;
}

/**
 * InsertActivityInput - Client-side shape for future activity writes.
 *
 * WHAT it does:
 * Omits database-owned fields so callers cannot invent ids or timestamps.
 *
 * WHY it exists:
 * Block 5 trading can record activity without coupling to Supabase column names.
 *
 * HOW it connects to portfolio/wallet:
 * It is the write-side contract for creating a new wallet history event.
 */
export type InsertActivityInput = Omit<Activity, "id" | "createdAt">;

/**
 * PortfolioSummary - Aggregated values for the portfolio hero.
 *
 * WHAT it does:
 * Carries total USD value, 24h dollar change, 24h percent change, and holdings.
 *
 * WHY it exists:
 * PortfolioScreen can render a hero summary without duplicating aggregation
 * logic in JSX.
 *
 * HOW it connects to portfolio/wallet:
 * It turns raw token balances into the wallet-first view users expect.
 */
export interface PortfolioSummary {
  totalValueUsd: number;
  change24hUsd: number;
  change24hPercent: number;
  holdings: Holding[];
}

export type NetWorthRange = "1D" | "1W" | "1M" | "3M" | "1Y";

export interface NetWorthSnapshot {
  timestamp: string;
  totalUsd: number;
}
