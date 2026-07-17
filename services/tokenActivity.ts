/**
 * SOLID: Single Responsibility Principle - this service owns only the Birdeye
 * token-trades HTTP request and provider-to-app normalization.
 *
 * OOP: Encapsulation - Worker URL handling, response shape guards, status
 * mapping, and market-row normalization stay private to this service.
 */

import {
  TokenMarketActivity,
  TokenMarketActivityErrorCode,
  TokenMarketActivitySide,
} from "../types/tokenActivity";

type FetchTokenMarketActivityParams = {
  tokenAddress: string;
  tokenSymbol?: string;
  limit?: number;
  signal?: AbortSignal;
};

export type FetchTokenMarketActivityResult = {
  activities: TokenMarketActivity[];
  errorCode?: TokenMarketActivityErrorCode;
  errorMessage?: string;
  status?: number;
};

type TokenTradeTxType = "swap" | "all";

type TokenLeg = {
  address?: string;
  symbol?: string;
  amount?: number;
};

const BIRDEYE_WORKER_URL =
  process.env.EXPO_PUBLIC_BIRDEYE_WORKER_URL?.trim() ?? "";
const BIRDEYE_BASE_URL = BIRDEYE_WORKER_URL.replace(/\/$/, "");
const DEFAULT_ACTIVITY_LIMIT = 20;
const MAX_ACTIVITY_LIMIT = 50;
const REQUEST_TIMEOUT_MS = 12_000;
const WARNING_DEDUPE_MS = 30 * 1000;

let lastMissingConfigWarningAt = 0;
const lastWarningByKey = new Map<string, number>();

/**
 * isRecord - Narrows external JSON values to object records.
 *
 * WHAT it does:
 * Checks that a value is object-like and not an array.
 *
 * WHY it exists:
 * Birdeye response payloads are external data and cannot be trusted as typed.
 *
 * HOW it connects to MoonTradr:
 * The normalizer can safely inspect common provider fields without `any`.
 */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

/**
 * getRecordValue - Safely reads one key from an unknown provider object.
 *
 * WHAT it does:
 * Returns a field only after the value has been narrowed to a record.
 *
 * WHY it exists:
 * Birdeye token-trade rows can vary by route/version and must not crash UI.
 *
 * HOW it connects to MoonTradr:
 * Market activity rows tolerate missing provider fields honestly.
 */
const getRecordValue = (value: unknown, key: string): unknown =>
  isRecord(value) ? value[key] : undefined;

const getStringFromKeys = (
  value: unknown,
  keys: string[],
): string | undefined => {
  for (const key of keys) {
    const fieldValue = getRecordValue(value, key);

    if (typeof fieldValue === "string" && fieldValue.trim()) {
      return fieldValue.trim();
    }
  }

  return undefined;
};

const getFirstRecordFromKeys = (
  value: unknown,
  keys: string[],
): Record<string, unknown> | null => {
  for (const key of keys) {
    const fieldValue = getRecordValue(value, key);

    if (isRecord(fieldValue)) {
      return fieldValue;
    }
  }

  return null;
};

const toFiniteNumber = (value: unknown): number | undefined => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return undefined;
  }

  const parsedValue = Number(trimmedValue);
  return Number.isFinite(parsedValue) ? parsedValue : undefined;
};

const clampLimit = (limit: number | undefined): number => {
  const numericLimit = Math.floor(limit ?? DEFAULT_ACTIVITY_LIMIT);

  if (!Number.isFinite(numericLimit)) {
    return DEFAULT_ACTIVITY_LIMIT;
  }

  return Math.min(MAX_ACTIVITY_LIMIT, Math.max(1, numericLimit));
};

const shortAddress = (value: string): string =>
  value.length <= 12 ? value : `${value.slice(0, 4)}...${value.slice(-4)}`;

const shortTokenAddress = (value: string): string =>
  value.length <= 12 ? value : `${value.slice(0, 4)}...${value.slice(-4)}`;

const normalizeSymbol = (value: string | undefined): string =>
  value?.trim().toUpperCase() || "TOKEN";

const formatDateGroupLabel = (blockTime: number | undefined): string => {
  if (!blockTime) {
    return "Unknown date";
  }

  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(blockTime * 1000));
};

const formatTimestampLabel = (blockTime: number | undefined): string => {
  if (!blockTime) {
    return "Time unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(blockTime * 1000));
};

const formatAmount = (value: number | undefined): string | undefined => {
  if (value === undefined || !Number.isFinite(value)) {
    return undefined;
  }

  if (Math.abs(value) >= 1_000_000) {
    return value.toLocaleString("en-US", {
      maximumFractionDigits: 2,
    });
  }

  if (Math.abs(value) >= 1) {
    return value.toLocaleString("en-US", {
      maximumFractionDigits: 4,
    });
  }

  return value.toLocaleString("en-US", {
    maximumFractionDigits: 8,
  });
};

const formatTokenAmountLabel = (
  amount: number | undefined,
  symbol: string,
): string => {
  const formattedAmount = formatAmount(amount);
  return formattedAmount ? `${formattedAmount} ${symbol}` : "Amount unavailable";
};

const formatQuoteAmountLabel = (
  amount: number | undefined,
  symbol: string | undefined,
): string | undefined => {
  const formattedAmount = formatAmount(amount);

  if (!formattedAmount || !symbol) {
    return undefined;
  }

  return `${formattedAmount} ${symbol.toUpperCase()}`;
};

const getStatusErrorCode = (status: number): TokenMarketActivityErrorCode => {
  if (status === 401) {
    return "unauthorized";
  }

  if (status === 403) {
    return "forbidden";
  }

  if (status === 404) {
    return "not_found";
  }

  if (status === 408) {
    return "network";
  }

  if (status === 422 || status === 400) {
    return "bad_request";
  }

  if (status === 429) {
    return "rate_limited";
  }

  if (status >= 500 && status <= 599) {
    return "provider_unavailable";
  }

  return "unknown";
};

const getSafeErrorMessage = (
  code: TokenMarketActivityErrorCode,
): string => {
  if (
    code === "missing_config" ||
    code === "unauthorized" ||
    code === "forbidden"
  ) {
    return "Token activity is unavailable with the current configuration.";
  }

  if (code === "rate_limited") {
    return "Activity is rate limited. Try again shortly.";
  }

  if (code === "parse") {
    return "Token activity could not be read safely.";
  }

  if (code === "missing_token") {
    return "No recent token activity available.";
  }

  return "Token activity is unavailable right now.";
};

const shouldLogWarning = (key: string): boolean => {
  const lastWarningAt = lastWarningByKey.get(key) ?? 0;

  if (Date.now() - lastWarningAt < WARNING_DEDUPE_MS) {
    return false;
  }

  lastWarningByKey.set(key, Date.now());
  return true;
};

const logRequestStart = (
  shortToken: string,
  txType: TokenTradeTxType,
  limit: number,
): void => {
  if (!__DEV__) {
    return;
  }

  console.log("[TokenActivityService] request start", {
    shortToken,
    txType,
    limit,
  });
};

const logResponse = (
  status: number,
  ok: boolean,
  txType: TokenTradeTxType,
  itemCount: number | undefined,
): void => {
  if (!__DEV__) {
    return;
  }

  console.log("[TokenActivityService] response", {
    status,
    ok,
    txType,
    itemCount,
  });
};

const logSafeError = (
  shortToken: string,
  code: TokenMarketActivityErrorCode,
  status?: number,
): void => {
  if (!__DEV__) {
    return;
  }

  const warningKey = `${shortToken}:${code}:${status ?? "none"}`;

  if (!shouldLogWarning(warningKey)) {
    return;
  }

  console.warn("[TokenActivityService] safe error", {
    status,
    code,
    shortToken,
  });
};

const isAbortError = (error: unknown): boolean =>
  isRecord(error) && getRecordValue(error, "name") === "AbortError";

const createTimedAbortController = (
  signal: AbortSignal | undefined,
): {
  controller: AbortController;
  cleanup: () => void;
} => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const abortFromExternalSignal = (): void => {
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", abortFromExternalSignal);
    }
  }

  return {
    controller,
    cleanup: () => {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", abortFromExternalSignal);
    },
  };
};

const getBlockTime = (item: unknown): number | undefined => {
  const rawTime =
    getRecordValue(item, "blockTime") ??
    getRecordValue(item, "block_time") ??
    getRecordValue(item, "blockUnixTime") ??
    getRecordValue(item, "block_unix_time") ??
    getRecordValue(item, "unixTime") ??
    getRecordValue(item, "timestamp") ??
    getRecordValue(item, "time");

  if (typeof rawTime === "string" && Number.isNaN(Number(rawTime))) {
    const parsedDate = Date.parse(rawTime);

    if (Number.isFinite(parsedDate)) {
      return Math.floor(parsedDate / 1000);
    }
  }

  const numericTime = toFiniteNumber(rawTime);

  if (!numericTime || numericTime <= 0) {
    return undefined;
  }

  return numericTime > 1_000_000_000_000
    ? Math.floor(numericTime / 1000)
    : Math.floor(numericTime);
};

const getTxHash = (item: unknown): string | undefined =>
  getStringFromKeys(item, [
    "txHash",
    "tx_hash",
    "txId",
    "tx_id",
    "signature",
    "txSignature",
    "transactionHash",
    "transactionSignature",
    "hash",
  ]);

const getWalletAddress = (item: unknown): string | undefined =>
  getStringFromKeys(item, [
    "owner",
    "ownerAddress",
    "wallet",
    "walletAddress",
    "trader",
    "traderAddress",
    "maker",
    "makerAddress",
    "signer",
    "signerAddress",
    "userAddress",
  ]);

const getWalletLabel = (
  item: unknown,
  walletAddress: string | undefined,
): string => {
  const providerLabel = getStringFromKeys(item, [
    "walletLabel",
    "ownerLabel",
    "traderLabel",
    "label",
  ]);

  if (providerLabel) {
    return providerLabel;
  }

  return walletAddress ? shortAddress(walletAddress) : "Unknown wallet";
};

const getSide = (item: unknown): TokenMarketActivitySide => {
  const sideValue = getStringFromKeys(item, [
    "side",
    "tradeSide",
    "txSide",
    "swapSide",
    "direction",
    "action",
  ])?.toLowerCase();

  if (sideValue === "buy" || sideValue === "bought") {
    return "buy";
  }

  if (sideValue === "sell" || sideValue === "sold") {
    return "sell";
  }

  return "unknown";
};

const getAddressFromLeg = (leg: unknown): string | undefined =>
  getStringFromKeys(leg, [
    "address",
    "mint",
    "mintAddress",
    "tokenAddress",
    "token_address",
  ]);

const getSymbolFromLeg = (leg: unknown): string | undefined =>
  getStringFromKeys(leg, ["symbol", "tokenSymbol", "token_symbol"]);

const getAmountFromLeg = (leg: unknown): number | undefined =>
  toFiniteNumber(
    getRecordValue(leg, "uiAmount") ??
      getRecordValue(leg, "ui_amount") ??
      getRecordValue(leg, "amountUi") ??
      getRecordValue(leg, "amount_ui") ??
      getRecordValue(leg, "tokenAmount") ??
      getRecordValue(leg, "token_amount") ??
      getRecordValue(leg, "quantity") ??
      getRecordValue(leg, "amount"),
  );

const legMatchesToken = (
  leg: unknown,
  tokenAddress: string,
  tokenSymbol: string,
): boolean => {
  const legAddress = getAddressFromLeg(leg);

  if (legAddress && legAddress === tokenAddress) {
    return true;
  }

  const legSymbol = getSymbolFromLeg(leg);
  return Boolean(
    !legAddress &&
      legSymbol &&
      tokenSymbol &&
      legSymbol.toUpperCase() === tokenSymbol.toUpperCase(),
  );
};

const getCandidateLegs = (item: unknown): TokenLeg[] => {
  const legKeys = [
    "base",
    "quote",
    "token",
    "tokenIn",
    "tokenOut",
    "from",
    "to",
    "fromToken",
    "toToken",
    "baseToken",
    "quoteToken",
  ];
  const arrayKeys = ["tokens", "tokenTransfers", "transfers", "legs"];
  const candidates: TokenLeg[] = [];

  legKeys.forEach((key) => {
    const value = getRecordValue(item, key);

    if (!isRecord(value)) {
      return;
    }

    candidates.push({
      address: getAddressFromLeg(value),
      symbol: getSymbolFromLeg(value),
      amount: getAmountFromLeg(value),
    });
  });

  arrayKeys.forEach((key) => {
    const value = getRecordValue(item, key);

    if (!Array.isArray(value)) {
      return;
    }

    value.forEach((entry) => {
      if (!isRecord(entry)) {
        return;
      }

      candidates.push({
        address: getAddressFromLeg(entry),
        symbol: getSymbolFromLeg(entry),
        amount: getAmountFromLeg(entry),
      });
    });
  });

  return candidates;
};

const getTokenLeg = (
  item: unknown,
  tokenAddress: string,
  tokenSymbol: string,
): TokenLeg | null => {
  const candidateLegs = getCandidateLegs(item);
  const matchingLeg = candidateLegs.find((leg) =>
    legMatchesToken(leg, tokenAddress, tokenSymbol),
  );

  if (matchingLeg) {
    return matchingLeg;
  }

  const rootTokenAmount = toFiniteNumber(
    getRecordValue(item, "tokenAmount") ??
      getRecordValue(item, "token_amount") ??
      getRecordValue(item, "baseUiAmount") ??
      getRecordValue(item, "base_ui_amount"),
  );

  if (rootTokenAmount !== undefined) {
    return {
      symbol: tokenSymbol,
      amount: rootTokenAmount,
    };
  }

  return null;
};

const getQuoteLeg = (
  item: unknown,
  tokenAddress: string,
  tokenSymbol: string,
): TokenLeg | null => {
  const explicitQuoteLeg = getFirstRecordFromKeys(item, ["quote", "quoteToken"]);

  if (
    explicitQuoteLeg &&
    !legMatchesToken(explicitQuoteLeg, tokenAddress, tokenSymbol)
  ) {
    return {
      address: getAddressFromLeg(explicitQuoteLeg),
      symbol: getSymbolFromLeg(explicitQuoteLeg),
      amount: getAmountFromLeg(explicitQuoteLeg),
    };
  }

  const candidateLegs = getCandidateLegs(item);
  const quoteLeg = candidateLegs.find(
    (leg) =>
      !legMatchesToken(leg, tokenAddress, tokenSymbol) &&
      (leg.amount !== undefined || leg.symbol !== undefined),
  );

  if (quoteLeg) {
    return quoteLeg;
  }

  const rootQuoteAmount = toFiniteNumber(
    getRecordValue(item, "quoteAmount") ??
      getRecordValue(item, "quote_amount") ??
      getRecordValue(item, "quoteUiAmount") ??
      getRecordValue(item, "quote_ui_amount"),
  );

  if (rootQuoteAmount === undefined) {
    return null;
  }

  return {
    symbol: getStringFromKeys(item, ["quoteSymbol", "quote_symbol"]),
    amount: rootQuoteAmount,
  };
};

const getUsdValue = (item: unknown): number | undefined =>
  toFiniteNumber(
    getRecordValue(item, "usdValue") ??
      getRecordValue(item, "valueUsd") ??
      getRecordValue(item, "value_usd") ??
      getRecordValue(item, "amountUsd") ??
      getRecordValue(item, "amount_usd") ??
      getRecordValue(item, "volumeUsd") ??
      getRecordValue(item, "volume_usd"),
  );

const getResponseItems = (json: unknown): unknown[] | null => {
  if (Array.isArray(json)) {
    return json;
  }

  if (!isRecord(json)) {
    return null;
  }

  const directItems = getRecordValue(json, "items");

  if (Array.isArray(directItems)) {
    return directItems;
  }

  const data = getRecordValue(json, "data");

  if (Array.isArray(data)) {
    return data;
  }

  if (isRecord(data)) {
    const dataItems = getRecordValue(data, "items");

    if (Array.isArray(dataItems)) {
      return dataItems;
    }

    const nestedData = getRecordValue(data, "data");

    if (isRecord(nestedData)) {
      const nestedDataItems = getRecordValue(nestedData, "items");

      if (Array.isArray(nestedDataItems)) {
        return nestedDataItems;
      }
    }

    const dataResult = getRecordValue(data, "result");

    if (isRecord(dataResult)) {
      const resultItems = getRecordValue(dataResult, "items");

      if (Array.isArray(resultItems)) {
        return resultItems;
      }
    }
  }

  const result = getRecordValue(json, "result");

  if (isRecord(result)) {
    const resultItems = getRecordValue(result, "items");

    if (Array.isArray(resultItems)) {
      return resultItems;
    }
  }

  return null;
};

const isProviderSuccessFalse = (json: unknown): boolean =>
  getRecordValue(json, "success") === false ||
  getRecordValue(getRecordValue(json, "data"), "success") === false;

const normalizeTradeItem = (
  item: unknown,
  tokenAddress: string,
  tokenSymbol: string,
  index: number,
): TokenMarketActivity | null => {
  if (!isRecord(item)) {
    return null;
  }

  const txHash = getTxHash(item);
  const blockTime = getBlockTime(item);
  const walletAddress = getWalletAddress(item);
  const walletLabel = getWalletLabel(item, walletAddress);
  const side = getSide(item);
  const tokenLeg = getTokenLeg(item, tokenAddress, tokenSymbol);
  const quoteLeg = getQuoteLeg(item, tokenAddress, tokenSymbol);
  const tokenAmount = tokenLeg?.amount;
  const tokenSymbolForRow = normalizeSymbol(tokenLeg?.symbol ?? tokenSymbol);
  const quoteSymbol = quoteLeg?.symbol?.toUpperCase();
  const quoteAmount = quoteLeg?.amount;
  const usdValue = getUsdValue(item);

  if (
    !txHash &&
    !blockTime &&
    !walletAddress &&
    side === "unknown" &&
    tokenAmount === undefined
  ) {
    return null;
  }

  const fallbackIdParts = [
    blockTime?.toString() ?? "no-time",
    walletAddress ?? "no-wallet",
    index.toString(),
  ];

  return {
    id: txHash ?? fallbackIdParts.join(":"),
    txHash,
    blockTime,
    timestampLabel: formatTimestampLabel(blockTime),
    dateGroupLabel: formatDateGroupLabel(blockTime),
    walletAddress,
    walletLabel,
    side,
    tokenSymbol: tokenSymbolForRow,
    tokenAmount,
    tokenAmountLabel: formatTokenAmountLabel(tokenAmount, tokenSymbolForRow),
    quoteSymbol,
    quoteAmount,
    quoteAmountLabel: formatQuoteAmountLabel(quoteAmount, quoteSymbol),
    usdValue,
    explorerUrl: txHash
      ? `https://explorer.solana.com/tx/${encodeURIComponent(txHash)}`
      : undefined,
    source: "birdeye_token_trades",
  };
};

const normalizeTradeItems = (
  items: unknown[],
  tokenAddress: string,
  tokenSymbol: string,
): TokenMarketActivity[] => {
  const seenTxHashes = new Set<string>();
  const activities: TokenMarketActivity[] = [];

  items.forEach((item, index) => {
    const normalizedItem = normalizeTradeItem(
      item,
      tokenAddress,
      tokenSymbol,
      index,
    );

    if (!normalizedItem) {
      return;
    }

    if (normalizedItem.txHash) {
      if (seenTxHashes.has(normalizedItem.txHash)) {
        return;
      }

      seenTxHashes.add(normalizedItem.txHash);
    }

    activities.push(normalizedItem);
  });

  return activities;
};

const requestTokenTrades = async (
  tokenAddress: string,
  tokenSymbol: string,
  limit: number,
  txType: TokenTradeTxType,
  signal: AbortSignal | undefined,
): Promise<FetchTokenMarketActivityResult> => {
  const shortToken = shortTokenAddress(tokenAddress);
  const url =
    `${BIRDEYE_BASE_URL}/defi/txs/token` +
    `?address=${encodeURIComponent(tokenAddress)}` +
    `&offset=0` +
    `&limit=${limit}` +
    `&tx_type=${txType}` +
    `&sort_type=desc` +
    `&ui_amount_mode=scaled`;

  logRequestStart(shortToken, txType, limit);

  const { controller, cleanup } = createTimedAbortController(signal);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const code = getStatusErrorCode(response.status);
      logResponse(response.status, response.ok, txType, undefined);
      logSafeError(shortToken, code, response.status);

      return {
        activities: [],
        errorCode: code,
        errorMessage: getSafeErrorMessage(code),
        status: response.status,
      };
    }

    let json: unknown;

    try {
      json = await response.json();
    } catch {
      logResponse(response.status, response.ok, txType, undefined);
      logSafeError(shortToken, "parse", response.status);

      return {
        activities: [],
        errorCode: "parse",
        errorMessage: getSafeErrorMessage("parse"),
        status: response.status,
      };
    }

    if (isProviderSuccessFalse(json)) {
      logResponse(response.status, response.ok, txType, undefined);
      logSafeError(shortToken, "provider_unavailable", response.status);

      return {
        activities: [],
        errorCode: "provider_unavailable",
        errorMessage: getSafeErrorMessage("provider_unavailable"),
        status: response.status,
      };
    }

    const items = getResponseItems(json);

    if (!items) {
      logResponse(response.status, response.ok, txType, undefined);
      logSafeError(shortToken, "parse", response.status);

      return {
        activities: [],
        errorCode: "parse",
        errorMessage: getSafeErrorMessage("parse"),
        status: response.status,
      };
    }

    const activities = normalizeTradeItems(items, tokenAddress, tokenSymbol);
    logResponse(response.status, response.ok, txType, items.length);

    return {
      activities,
      status: response.status,
    };
  } catch (error: unknown) {
    if (isAbortError(error) && signal?.aborted) {
      return {
        activities: [],
        errorCode: "network",
        errorMessage: getSafeErrorMessage("network"),
      };
    }

    const code: TokenMarketActivityErrorCode = "network";
    logSafeError(shortToken, code);

    return {
      activities: [],
      errorCode: code,
      errorMessage: getSafeErrorMessage(code),
    };
  } finally {
    cleanup();
  }
};

/**
 * fetchTokenMarketActivity - Loads market-wide token trades from Birdeye.
 *
 * WHAT it does:
 * Calls MoonTradr's Birdeye Worker for `/defi/txs/token`, maps real provider
 * rows into `TokenMarketActivity[]`, and returns safe typed errors.
 *
 * WHY it exists:
 * TokenDetails Activity is public market activity for the selected token, not
 * Supabase current-user wallet history.
 *
 * HOW it connects to MoonTradr:
 * `useTokenMarketActivity` calls this service; TokenDetails renders only the
 * normalized rows and never sees raw Birdeye payloads or API keys.
 */
export const fetchTokenMarketActivity = async ({
  tokenAddress,
  tokenSymbol,
  limit,
  signal,
}: FetchTokenMarketActivityParams): Promise<FetchTokenMarketActivityResult> => {
  const normalizedTokenAddress = tokenAddress.trim();
  const normalizedTokenSymbol = normalizeSymbol(tokenSymbol);
  const normalizedLimit = clampLimit(limit);

  if (!BIRDEYE_BASE_URL) {
    if (__DEV__ && Date.now() - lastMissingConfigWarningAt > WARNING_DEDUPE_MS) {
      lastMissingConfigWarningAt = Date.now();
      console.warn("[TokenActivityService] safe error", {
        code: "missing_config",
        env: "EXPO_PUBLIC_BIRDEYE_WORKER_URL",
      });
    }

    return {
      activities: [],
      errorCode: "missing_config",
      errorMessage: getSafeErrorMessage("missing_config"),
    };
  }

  if (!normalizedTokenAddress) {
    return {
      activities: [],
      errorCode: "missing_token",
      errorMessage: getSafeErrorMessage("missing_token"),
    };
  }

  const swapResult = await requestTokenTrades(
    normalizedTokenAddress,
    normalizedTokenSymbol,
    normalizedLimit,
    "swap",
    signal,
  );

  if (
    swapResult.status !== undefined &&
    swapResult.status >= 500 &&
    swapResult.status <= 599
  ) {
    const fallbackResult = await requestTokenTrades(
      normalizedTokenAddress,
      normalizedTokenSymbol,
      normalizedLimit,
      "all",
      signal,
    );

    if (
      fallbackResult.errorCode === "provider_unavailable" ||
      fallbackResult.errorCode === "network"
    ) {
      return {
        ...fallbackResult,
        errorCode: "provider_unavailable",
        errorMessage: getSafeErrorMessage("provider_unavailable"),
      };
    }

    return fallbackResult;
  }

  return swapResult;
};
