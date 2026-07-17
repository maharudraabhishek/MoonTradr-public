/**
 * SOLID: Interface Segregation Principle - TokenDetails market activity uses
 * a narrow contract separate from Supabase wallet activity and trading types.
 *
 * OOP: Interface boundary - screens and hooks consume normalized market rows
 * instead of provider-specific Birdeye payloads.
 */

export type TokenMarketActivitySide = "buy" | "sell" | "unknown";

export type TokenMarketActivity = {
  id: string;
  txHash?: string;
  blockTime?: number;
  timestampLabel: string;
  dateGroupLabel: string;
  walletAddress?: string;
  walletLabel: string;
  side: TokenMarketActivitySide;
  tokenSymbol: string;
  tokenAmount?: number;
  tokenAmountLabel: string;
  quoteSymbol?: string;
  quoteAmount?: number;
  quoteAmountLabel?: string;
  usdValue?: number;
  explorerUrl?: string;
  source: "birdeye_token_trades";
};

export type TokenMarketActivityErrorCode =
  | "missing_config"
  | "missing_token"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "bad_request"
  | "rate_limited"
  | "provider_unavailable"
  | "network"
  | "parse"
  | "unknown";
