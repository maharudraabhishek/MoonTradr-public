/**
 * trade.ts - Internal trading contracts for MoonTradr.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * Trading is split into small contracts for quote requests, quote displays,
 * unsigned transactions, execution requests, results, and typed errors. UI
 * components can depend on only the fields they render.
 *
 * OOP: Abstraction
 * These types hide Jupiter response bodies, Privy provider details, Solana RPC
 * responses, and Supabase rows behind MoonTradr-owned shapes.
 */

/**
 * TradeSide - The direction of a swap.
 *
 * WHAT it does:
 * Restricts trade direction to buy or sell.
 *
 * WHY it exists:
 * The first Block 5 UI supports SOL -> token buys, but the hook and service
 * contracts should still be explicit about side.
 *
 * HOW it connects to trading:
 * Supabase activity logging maps successful SOL -> token swaps to `buy`.
 */
export type TradeSide = "buy" | "sell";

/**
 * TradeStatus - State machine steps for one swap attempt.
 *
 * WHAT it does:
 * Names every user-visible phase from idle through quote, signature,
 * broadcasting, confirmation, success, and error.
 *
 * WHY it exists:
 * Trading must never jump directly to success. Each status maps to a real step
 * in the transaction lifecycle.
 *
 * HOW it connects to trading:
 * TradeModal renders copy and disables controls based on this state.
 */
export type TradeStatus =
  | "idle"
  | "validating_wallet"
  | "fetching_quote"
  | "quote_ready"
  | "awaiting_signature"
  | "broadcasting"
  | "confirming"
  | "success"
  | "error";

/**
 * TradeErrorCode - Stable error categories for trading failures.
 *
 * WHAT it does:
 * Converts provider/API/RPC exceptions into app-owned error codes.
 *
 * WHY it exists:
 * UI should show safe, clear messages without parsing raw vendor errors.
 *
 * HOW it connects to trading:
 * useSwap exposes these codes so TradeModal can render retryable states.
 */
export type TradeErrorCode =
  | "wallet_missing"
  | "invalid_amount"
  | "wrong_network"
  | "insufficient_funds"
  | "insufficient_gas"
  | "jupiter_unavailable"
  | "quote_unavailable"
  | "transaction_build_failed"
  | "signature_rejected"
  | "broadcast_failed"
  | "confirmation_failed"
  | "activity_log_failed"
  | "unknown";

/**
 * TradeQuoteRequest - Input required to request a swap quote/transaction.
 *
 * WHAT it does:
 * Carries wallet, mints, lamports, side, and slippage in app-owned names.
 *
 * WHY it exists:
 * Jupiter request bodies can change. The hook should not leak those details to
 * components or call sites.
 *
 * HOW it connects to trading:
 * useSwap builds this after validating wallet, amount, token mint, and network.
 */
export interface TradeQuoteRequest {
  side: TradeSide;
  walletAddress: string;
  inputMint: string;
  outputMint: string;
  inputAmountLamports: number;
  slippageBps: number;
  outputTokenSymbol: string;
  outputTokenLogoURI?: string | null;
  outputTokenDecimals?: number | null;
}

/**
 * BuiltSwapTransaction - Unsigned transaction returned by the swap builder.
 *
 * WHAT it does:
 * Stores the base64 transaction that Privy must sign plus Jupiter execution
 * metadata when the current API returns it.
 *
 * WHY it exists:
 * A quote is not enough to trade. The app needs a signable transaction or it
 * must stop before showing confirmation.
 *
 * HOW it connects to trading:
 * useSwap deserializes this transaction, asks Privy to sign it, and then either
 * broadcasts it through RPC or sends it back to Jupiter execute.
 */
export interface BuiltSwapTransaction {
  unsignedTransactionBase64: string;
  requestId?: string | null;
  lastValidBlockHeight?: number | null;
  expireAt?: string | null;
}

/**
 * TradeQuote - UI-safe quote and build result.
 *
 * WHAT it does:
 * Describes expected input/output, route summary, slippage, price impact, and
 * the unsigned transaction required for confirmation.
 *
 * WHY it exists:
 * TradeModal should not know Jupiter field names like `outAmount` or raw route
 * plan arrays.
 *
 * HOW it connects to trading:
 * The quote_ready state renders this object and executeSwap signs its
 * `builtTransaction`.
 */
export interface TradeQuote {
  request: TradeQuoteRequest;
  inputAmountSol: number;
  outputAmountRaw?: string | null;
  outputAmount?: number | null;
  outputAmountText: string;
  outputTokenSymbol: string;
  priceImpactPct?: number | null;
  routeSummary: string;
  router?: string | null;
  mode?: string | null;
  slippageBps: number;
  builtTransaction: BuiltSwapTransaction;
}

/**
 * ExecuteSwapRequest - Signed transaction execution input.
 *
 * WHAT it does:
 * Carries signed transaction bytes and optional Jupiter order metadata.
 *
 * WHY it exists:
 * Some current Jupiter flows execute a signed order through Jupiter, while a
 * self-managed flow can broadcast signed bytes through Solana RPC.
 *
 * HOW it connects to trading:
 * services/jupiter.ts accepts this only for the optional execute path.
 */
export interface ExecuteSwapRequest {
  signedTransactionBase64: string;
  requestId?: string | null;
  lastValidBlockHeight?: number | null;
}

/**
 * SwapResult - Confirmed swap outcome.
 *
 * WHAT it does:
 * Stores the confirmed transaction signature, explorer URL, output amount, and
 * whether Supabase activity logging succeeded.
 *
 * WHY it exists:
 * Success must mean the transaction was signed, submitted, and confirmed. A
 * post-confirmation activity warning is separate from trade success.
 *
 * HOW it connects to trading:
 * TradeModal renders this in the success state and opens the explorer URL.
 */
export interface SwapResult {
  signature: string;
  explorerUrl: string;
  inputAmountSol: number;
  outputAmount?: number | null;
  outputTokenSymbol: string;
  activityLogged: boolean;
}

/**
 * TradeError - Typed, sanitized trading error.
 *
 * WHAT it does:
 * Pairs a stable code with safe user-facing copy.
 *
 * WHY it exists:
 * Raw provider errors may contain noisy implementation details and are not
 * stable enough for UI branching.
 *
 * HOW it connects to trading:
 * services and hooks throw or expose TradeError instead of raw vendor payloads.
 */
export interface TradeError {
  code: TradeErrorCode;
  message: string;
  retryable?: boolean;
}
