/**
 * jupiter.ts - Jupiter API boundary for MoonTradr swaps.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This service only communicates with Jupiter. It does not sign transactions,
 * broadcast to Solana RPC, write Supabase rows, or manage React state.
 *
 * OOP: Encapsulation
 * Jupiter endpoint paths, optional API-key headers, raw response parsing, and
 * error sanitization stay hidden behind internal MoonTradr trade contracts.
 */

import {
  ExecuteSwapRequest,
  TradeError,
  TradeErrorCode,
  TradeQuote,
  TradeQuoteRequest,
} from "../types/trade";

const CURRENT_SWAP_V2_BASE_URL = "https://api.jup.ag/swap/v2";
const ORDER_ENDPOINT = `${CURRENT_SWAP_V2_BASE_URL}/order`;
const EXECUTE_ENDPOINT = `${CURRENT_SWAP_V2_BASE_URL}/execute`;
const SOLANA_NETWORK_ENV =
  process.env.EXPO_PUBLIC_SOLANA_NETWORK?.trim().toLowerCase() ?? "devnet";
const JUPITER_API_KEY = process.env.EXPO_PUBLIC_JUPITER_API_KEY?.trim() ?? "";
type SupportedSolanaNetwork = "devnet" | "mainnet" | "unsupported";
type ParsedJupiterOrder = {
  transaction: string | null;
  requestId: string | null;
  outAmount: string | null;
  routePlan: unknown[] | null;
  router: string | null;
  mode: string | null;
  errorCode: number | null;
  errorMessage: string | null;
  lastValidBlockHeight: number | null;
  expireAt: string | null;
  priceImpactPct: number | null;
};

/**
 * createTradeError - Builds a sanitized typed trading error.
 *
 * WHAT it does:
 * Creates the app-owned TradeError shape used by hooks and UI.
 *
 * WHY it exists:
 * Vendor exceptions can include noisy implementation details and unstable
 * fields. UI should branch on our code union only.
 *
 * HOW it connects to trading:
 * Jupiter errors become safe TradeModal messages through useSwap.
 */
const createTradeError = (
  code: TradeErrorCode,
  message: string,
  retryable = true,
): TradeError => ({
  code,
  message,
  retryable,
});

const isTradeError = (error: unknown): error is TradeError => {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as Partial<TradeError>;
  return typeof candidate.code === "string" && typeof candidate.message === "string";
};

const isMissingOrPlaceholder = (value: string): boolean =>
  !value || value.startsWith("your_") || value.endsWith("_here");

const getConfiguredSolanaNetwork = (): SupportedSolanaNetwork => {
  if (SOLANA_NETWORK_ENV === "mainnet" || SOLANA_NETWORK_ENV === "mainnet-beta") {
    return "mainnet";
  }

  if (SOLANA_NETWORK_ENV === "devnet") {
    return "devnet";
  }

  return "unsupported";
};

const assertJupiterOrderAllowed = (): void => {
  const network = getConfiguredSolanaNetwork();

  if (network === "devnet") {
    throw createTradeError(
      "wrong_network",
      "Trading this mainnet token is unavailable in devnet mode.",
      false,
    );
  }

  if (network !== "mainnet") {
    throw createTradeError(
      "wrong_network",
      "Trading is unavailable for the configured Solana network.",
      false,
    );
  }
};

const assertJupiterApiAvailable = (): void => {
  if (isMissingOrPlaceholder(JUPITER_API_KEY)) {
    throw createTradeError(
      "jupiter_unavailable",
      "Trading API unavailable. Please try again later.",
      false,
    );
  }
};

/**
 * getJupiterHeaders - Builds request headers without exposing secrets.
 *
 * WHAT it does:
 * Adds JSON headers and an optional x-api-key when configured.
 *
 * WHY it exists:
 * Jupiter API key requirements can differ by endpoint/tier. The app supports
 * the key without printing or requiring it in devnet-unavailable states.
 *
 * HOW it connects to trading:
 * If Jupiter later exposes a devnet-compatible Swap V2 endpoint, the same
 * service can attach the public API key placeholder safely.
 */
const getJupiterHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  if (!isMissingOrPlaceholder(JUPITER_API_KEY)) {
    headers["x-api-key"] = JUPITER_API_KEY;
  }

  return headers;
};

const getRecordValue = (value: unknown, key: string): unknown => {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  return (value as Record<string, unknown>)[key];
};

const getStringField = (value: unknown, key: string): string | null => {
  const fieldValue = getRecordValue(value, key);
  return typeof fieldValue === "string" && fieldValue.trim()
    ? fieldValue
    : null;
};

const getNumberField = (value: unknown, key: string): number | null => {
  const fieldValue = getRecordValue(value, key);

  if (typeof fieldValue === "number") {
    return Number.isFinite(fieldValue) ? fieldValue : null;
  }

  if (typeof fieldValue !== "string" || !fieldValue.trim()) {
    return null;
  }

  const numericValue = Number(fieldValue);
  return Number.isFinite(numericValue) ? numericValue : null;
};

const toBase64Transaction = (value: unknown): string | null =>
  getStringField(value, "transaction") ??
  getStringField(value, "swapTransaction") ??
  getStringField(value, "unsignedTransaction");

const toOutputAmountRaw = (value: unknown): string | null =>
  getStringField(value, "outAmount") ??
  getStringField(value, "outputAmount") ??
  getStringField(getRecordValue(value, "quoteResponse"), "outAmount");

const toPriceImpactPct = (value: unknown): number | null =>
  getNumberField(value, "priceImpactPct") ??
  getNumberField(getRecordValue(value, "quoteResponse"), "priceImpactPct");

const toPriceImpactDecimal = (value: unknown): number | null =>
  getNumberField(value, "priceImpact") ??
  getNumberField(getRecordValue(value, "quoteResponse"), "priceImpact");

const toDisplayPriceImpactPct = (value: unknown): number | null => {
  const percentValue = toPriceImpactPct(value);

  if (percentValue !== null) {
    return percentValue;
  }

  const decimalValue = toPriceImpactDecimal(value);
  return decimalValue === null ? null : decimalValue * 100;
};

const toRequestId = (value: unknown): string | null =>
  getStringField(value, "requestId") ?? getStringField(value, "request_id");

const toLastValidBlockHeight = (value: unknown): number | null =>
  getNumberField(value, "lastValidBlockHeight") ??
  getNumberField(value, "last_valid_block_height");

const toExpireAt = (value: unknown): string | null =>
  getStringField(value, "expireAt") ?? getStringField(value, "expire_at");

const toRoutePlan = (value: unknown): unknown[] | null => {
  const routePlan =
    getRecordValue(value, "routePlan") ??
    getRecordValue(getRecordValue(value, "quoteResponse"), "routePlan");

  return Array.isArray(routePlan) ? routePlan : null;
};

const parseJupiterOrder = (value: unknown): ParsedJupiterOrder => ({
  transaction: toBase64Transaction(value),
  requestId: toRequestId(value),
  outAmount: toOutputAmountRaw(value),
  routePlan: toRoutePlan(value),
  router: getStringField(value, "router"),
  mode: getStringField(value, "mode"),
  errorCode: getNumberField(value, "errorCode"),
  errorMessage: getStringField(value, "errorMessage"),
  lastValidBlockHeight: toLastValidBlockHeight(value),
  expireAt: toExpireAt(value),
  priceImpactPct: toDisplayPriceImpactPct(value),
});

const formatRawTokenAmount = (
  rawAmount: string | null,
  decimals: number | null | undefined,
): { amount: number | null; text: string } => {
  if (!rawAmount) {
    return {
      amount: null,
      text: "Unavailable",
    };
  }

  const numericRawAmount = Number(rawAmount);

  if (
    typeof decimals !== "number" ||
    decimals < 0 ||
    !Number.isFinite(numericRawAmount)
  ) {
    return {
      amount: null,
      text: rawAmount,
    };
  }

  const amount = numericRawAmount / 10 ** decimals;

  if (!Number.isFinite(amount)) {
    return {
      amount: null,
      text: rawAmount,
    };
  }

  return {
    amount,
    text: amount.toLocaleString("en-US", {
      maximumFractionDigits: amount >= 1 ? 6 : 10,
    }),
  };
};

const toRouteSummary = (routePlan: unknown[] | null): string => {
  if (!Array.isArray(routePlan) || routePlan.length === 0) {
    return "Jupiter route";
  }

  const labels = routePlan
    .map((routeStep) => {
      const swapInfo = getRecordValue(routeStep, "swapInfo");
      return getStringField(swapInfo, "label");
    })
    .filter((label): label is string => Boolean(label));

  return labels.length > 0 ? labels.join(" -> ") : "Jupiter route";
};

const getOrderBuildError = (order: ParsedJupiterOrder): TradeError => {
  const router = order.router?.toLowerCase() ?? "";
  const message = order.errorMessage?.toLowerCase() ?? "";

  if (
    order.errorCode === 2 &&
    (router === "metis" || router === "dflow" || router === "okx")
  ) {
    return createTradeError(
      "insufficient_gas",
      "This wallet needs more SOL for network fees before trading.",
    );
  }

  if (message.includes("gas") || message.includes("insufficient sol")) {
    return createTradeError(
      "insufficient_gas",
      "This wallet needs more SOL for network fees before trading.",
    );
  }

  if (
    order.errorCode === 1 &&
    (router === "metis" ||
      router === "dflow" ||
      router === "okx" ||
      router === "jupiterz")
  ) {
    return createTradeError(
      "insufficient_funds",
      "Not enough SOL to build this trade.",
    );
  }

  if (
    message.includes("insufficient") ||
    message.includes("balance") ||
    message.includes("fund")
  ) {
    return createTradeError(
      "insufficient_funds",
      "Not enough SOL to build this trade.",
    );
  }

  return createTradeError(
    "transaction_build_failed",
    "Jupiter could not build a trade transaction for this wallet/token.",
  );
};

const normalizeHttpError = async (response: Response): Promise<TradeError> => {
  const responseText = await response.text().catch(() => "");
  const safeDetail = responseText.trim().slice(0, 220);
  const safeDetailLower = safeDetail.toLowerCase();

  if (response.status === 401 || response.status === 403) {
    return createTradeError(
      "jupiter_unavailable",
      "Trading API unavailable. Please try again later.",
      false,
    );
  }

  if (response.status === 429) {
    return createTradeError(
      "jupiter_unavailable",
      "Trading API is rate limited. Try again later.",
    );
  }

  if (response.status === 404) {
    return createTradeError(
      "quote_unavailable",
      "Quote unavailable for this token.",
    );
  }

  if (response.status >= 500) {
    return createTradeError(
      "jupiter_unavailable",
      "Trading API unavailable. Please try again later.",
    );
  }

  if (safeDetailLower.includes("gas") || safeDetailLower.includes("insufficient sol")) {
    return createTradeError(
      "insufficient_gas",
      "This wallet needs more SOL for network fees before trading.",
    );
  }

  if (
    safeDetailLower.includes("insufficient") ||
    safeDetailLower.includes("balance") ||
    safeDetailLower.includes("fund")
  ) {
    return createTradeError(
      "insufficient_funds",
      "Not enough SOL to build this trade.",
    );
  }

  return createTradeError(
    "quote_unavailable",
    safeDetail ? `Quote unavailable. ${safeDetail}` : "Quote unavailable.",
  );
};

/**
 * normalizeJupiterError - Converts unknown Jupiter failures into TradeError.
 *
 * WHAT it does:
 * Preserves existing TradeError objects and sanitizes every other exception.
 *
 * WHY it exists:
 * The hook needs typed errors, but fetch and JSON parsing can throw anything.
 *
 * HOW it connects to trading:
 * TradeModal receives a stable code/message pair for retry rendering.
 */
export const normalizeJupiterError = (error: unknown): TradeError => {
  if (isTradeError(error)) {
    return error;
  }

  if (error instanceof Error && error.message.trim()) {
    return createTradeError(
      "jupiter_unavailable",
      "Trading API unavailable. Please try again later.",
    );
  }

  return createTradeError(
    "unknown",
    "Trading API unavailable. Please try again later.",
  );
};

/**
 * getSwapOrder - Requests a Jupiter order with an unsigned transaction.
 *
 * WHAT it does:
 * Uses the current Swap V2 order architecture instead of the stale
 * `quote-api.jup.ag/v6/quote` and `/swap` endpoints.
 *
 * WHY it exists:
 * Jupiter should build the signable transaction; MoonTradr signs with Privy
 * and only logs activity after real confirmation.
 *
 * HOW it connects to trading:
 * In devnet mode this returns a typed unavailable state because TokenDetails
 * tokens come from mainnet Birdeye data and must not be routed through mainnet
 * Jupiter from a devnet wallet.
 */
export const getSwapOrder = async (
  request: TradeQuoteRequest,
): Promise<TradeQuote> => {
  assertJupiterOrderAllowed();
  assertJupiterApiAvailable();

  const searchParams = new URLSearchParams({
    inputMint: request.inputMint,
    outputMint: request.outputMint,
    amount: String(request.inputAmountLamports),
    taker: request.walletAddress,
  });

  searchParams.set("slippageBps", String(request.slippageBps));

  const response = await fetch(`${ORDER_ENDPOINT}?${searchParams.toString()}`, {
    method: "GET",
    headers: getJupiterHeaders(),
  });

  if (!response.ok) {
    throw await normalizeHttpError(response);
  }

  const json = (await response.json()) as unknown;
  const order = parseJupiterOrder(json);

  if (!order.transaction) {
    throw getOrderBuildError(order);
  }

  if (!order.requestId) {
    throw createTradeError(
      "transaction_build_failed",
      "Jupiter could not build an executable trade order for this wallet/token.",
    );
  }

  const formattedOutput = formatRawTokenAmount(
    order.outAmount,
    request.outputTokenDecimals,
  );

  return {
    request,
    inputAmountSol: request.inputAmountLamports / 1_000_000_000,
    outputAmountRaw: order.outAmount,
    outputAmount: formattedOutput.amount,
    outputAmountText: formattedOutput.text,
    outputTokenSymbol: request.outputTokenSymbol,
    priceImpactPct: order.priceImpactPct,
    routeSummary: toRouteSummary(order.routePlan),
    router: order.router,
    mode: order.mode,
    slippageBps: request.slippageBps,
    builtTransaction: {
      unsignedTransactionBase64: order.transaction,
      requestId: order.requestId,
      lastValidBlockHeight: order.lastValidBlockHeight,
      expireAt: order.expireAt,
    },
  };
};

/**
 * executeSignedOrder - Executes a signed Jupiter order when API flow requires.
 *
 * WHAT it does:
 * Sends signed transaction bytes plus request metadata to Jupiter execute.
 *
 * WHY it exists:
 * Current Swap V2 order/execute flow can manage landing through Jupiter after
 * the wallet signs the returned transaction.
 *
 * HOW it connects to trading:
 * useSwap can call this and still verify finality through Solana RPC before
 * activity logging.
 */
export const executeSignedOrder = async (
  request: ExecuteSwapRequest,
): Promise<string> => {
  const requestId = request.requestId?.trim();

  if (!requestId) {
    throw createTradeError(
      "transaction_build_failed",
      "Jupiter execute requires a request id.",
    );
  }

  const body: {
    signedTransaction: string;
    requestId: string;
    lastValidBlockHeight?: number;
  } = {
    signedTransaction: request.signedTransactionBase64,
    requestId,
  };

  if (typeof request.lastValidBlockHeight === "number") {
    body.lastValidBlockHeight = request.lastValidBlockHeight;
  }

  const response = await fetch(EXECUTE_ENDPOINT, {
    method: "POST",
    headers: getJupiterHeaders(),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await normalizeHttpError(response);
  }

  const json = (await response.json()) as unknown;
  const signature =
    getStringField(json, "signature") ??
    getStringField(json, "txid") ??
    getStringField(json, "transactionSignature");
  const status = getStringField(json, "status");
  const code = getNumberField(json, "code");

  if (status === "Success" && code === 0 && signature) {
    return signature;
  }

  if (code === -2 || code === -3 || code === -1003) {
    throw createTradeError(
      "broadcast_failed",
      "Jupiter could not execute the signed transaction.",
    );
  }

  throw createTradeError(
    "broadcast_failed",
    "Jupiter execute did not confirm a successful trade.",
  );
};
