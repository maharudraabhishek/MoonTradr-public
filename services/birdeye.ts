/**
 * birdeye.ts — Birdeye API service for MoonTradr.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This file does exactly ONE thing: communicate with the Birdeye REST API.
 * It does NOT format data for the UI, manage React state, or handle
 * navigation. Each of those concerns lives in its own layer.
 *
 * SOLID: Open/Closed Principle (OCP)
 * If we add Codex.io as a second data source, we create a new service file
 * (codex.ts) that returns the same Token[] shape. Nothing here changes.
 *
 * OOP: Encapsulation
 * The API key and base URL are module-level constants — private to this file.
 * Callers (hooks, screens) never touch the raw HTTP layer. They only call
 * fetchTrendingTokens() and receive a clean Token[].
 *
 * OOP: Abstraction
 * The hook and screen never know we're using Birdeye. They call this
 * function and get Token[] back. Swap the implementation, the interface stays.
 *
 * CONCEPT CONNECTION (React Native):
 * React Native runs on a JS engine that has the Fetch API built in — the
 * same fetch() you'd use in a browser. No extra HTTP library needed.
 * This is why we call fetch() directly instead of installing axios.
 */

import {
  BirdeyeTrendingResponse,
  Token,
  BirdeyeTrendingItem,
  OHLCVResponse,
  PricePoint,
} from "../types/token";

/**
 * BIRDEYE_WORKER_URL — Public Cloudflare Worker URL used by the mobile app.
 *
 * WHAT:
 * The React Native app now calls our Worker instead of calling Birdeye directly.
 *
 * WHY:
 * Block 6 moves the private Birdeye API key out of the mobile bundle. The key
 * lives as a Cloudflare Worker secret, and this app only knows the Worker URL.
 *
 * HOW:
 * services/birdeye.ts keeps the same app-facing functions, but BIRDEYE_BASE_URL
 * now points to the Worker. The Worker injects X-API-KEY and x-chain server-side.
 */
const BIRDEYE_WORKER_URL = process.env.EXPO_PUBLIC_BIRDEYE_WORKER_URL ?? "";

if (!BIRDEYE_WORKER_URL) {
  console.warn(
    "[BirdeyeService] EXPO_PUBLIC_BIRDEYE_WORKER_URL is not set. " +
    "Add your Cloudflare Worker URL to .env."
  );
}

/**
 * BIRDEYE_BASE_URL — Root URL for MoonTradr's Birdeye proxy.
 * Centralised here so the app can switch providers without touching screens/hooks.
 */
const BIRDEYE_BASE_URL = BIRDEYE_WORKER_URL.replace(/\/$/, "");

/**
 * mapBirdeyeItemToToken — Pure mapping function: Birdeye shape → app Token shape.
 *
 * WHY no ?? fallbacks:
 * The old version used `item.field ?? 0` everywhere because we didn't trust our
 * types. Now that the interface matches the real API, these fields are guaranteed
 * non-optional — no fallbacks needed, and removing them means TypeScript will
 * surface any future mismatch as a compile error instead of a silent zero.
 *
 * OOP: Abstraction — nothing outside birdeye.ts ever sees BirdeyeTrendingItem.
 * SOLID: SRP — this function's only job is field translation. No fetching, no state.
 *
 * @param item - Raw token from Birdeye API
 * @returns Clean Token object for hooks and components
 */
const mapBirdeyeItemToToken = (item: BirdeyeTrendingItem): Token => ({
  address: item.address,
  symbol: item.symbol,
  name: item.name,
  price: item.price,
  // WHY price24hChangePercent and not volume24hChangePercent:
  // Birdeye sends both. Volume change = trading activity delta (analytics use).
  // Price change = token value delta (what the user's RED/GREEN badge shows).
  priceChange24h: item.price24hChangePercent,
  logoURI: item.logoURI,
  marketCap: item.marketcap,    // lowercase 'c' — matches Birdeye's field name exactly
  volume24h: item.volume24hUSD,
  liquidity: item.liquidity,
  rank: item.rank,
});

type FetchTrendingTokensParams = {
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
  suppressDiagnosticLog?: boolean;
};

type BirdeyeErrorPayload = {
  success?: boolean;
  message?: string;
  error?: string;
};

type BirdeyeErrorInfo = {
  status: number;
  statusText: string;
  endpoint: string;
  message: string;
};

export type BirdeyeUserFacingError = {
  title: string;
  message: string;
  technicalDetails?: string;
  retryAfterMs?: number;
  isQuotaError?: boolean;
  isAuthError?: boolean;
  isRateLimitError?: boolean;
  isNetworkError?: boolean;
};

export type TrendingTokenPriceUpdates = Record<
  string,
  Partial<Pick<Token, "price" | "marketCap" | "priceChange24h">>
>;

export type TokenPriceHistoryInterval = "1m" | "5m" | "15m" | "1H" | "1D" | "1W";

type TokenPriceHistoryConfig = {
  candleType: "1m" | "5m" | "15m" | "1H";
  lookbackSeconds: number;
};

type FetchTokenPriceHistoryParams = {
  interval?: TokenPriceHistoryInterval;
  signal?: AbortSignal;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isAbortError = (error: unknown): boolean =>
  isRecord(error) && error.name === "AbortError";

const isComputeUnitExceededMessage = (message?: string): boolean =>
  (message ?? "").toLowerCase().includes("compute units usage limit exceeded");

const readBirdeyeErrorInfo = async (
  response: Response,
  endpoint: string,
): Promise<BirdeyeErrorInfo> => {
  let message = `${response.status} ${response.statusText}`.trim();

  try {
    const body = (await response.clone().json()) as BirdeyeErrorPayload;

    if (typeof body.message === "string" && body.message.trim()) {
      message = body.message.trim();
    } else if (typeof body.error === "string" && body.error.trim()) {
      message = body.error.trim();
    }
  } catch {
    // Keep fallback HTTP message when the body is empty or not JSON.
  }

  return {
    status: response.status,
    statusText: response.statusText,
    endpoint,
    message,
  };
};

const buildTechnicalDetails = (
  endpoint: string,
  status: number | undefined,
  statusText: string | undefined,
  providerMessage: string | undefined,
): string => {
  const parts = [`Endpoint: ${endpoint}`];

  if (status !== undefined) {
    parts.push(`HTTP ${status}${statusText ? ` ${statusText}` : ""}`);
  }

  if (providerMessage) {
    parts.push(`Provider message: ${providerMessage}`);
  }

  return parts.join(". ");
};

const createBirdeyeUserFacingError = ({
  endpoint,
  status,
  statusText,
  providerMessage,
  retryAfterMs,
  networkFailure = false,
}: {
  endpoint: string;
  status?: number;
  statusText?: string;
  providerMessage?: string;
  retryAfterMs?: number;
  networkFailure?: boolean;
}): BirdeyeUserFacingError => {
  if (isComputeUnitExceededMessage(providerMessage)) {
    return {
      title: "Market data usage limit reached",
      message:
        "Birdeye has temporarily stopped serving Trending data because the current API key has used its compute-unit quota. MoonTradr paused Trending refresh for 10 minutes to avoid repeated failed requests. Existing token rows may be stale.",
      technicalDetails: buildTechnicalDetails(
        endpoint,
        status,
        statusText,
        providerMessage,
      ),
      retryAfterMs,
      isQuotaError: true,
    };
  }

  if (status === 401 || status === 403) {
    return {
      title: "Market data authentication failed",
      message:
        "MoonTradr could not authenticate with the Birdeye market-data service. This usually means the Worker secret BIRDEYE_API_KEY is missing, invalid, expired, or attached to the wrong Cloudflare Worker.",
      technicalDetails: buildTechnicalDetails(
        endpoint,
        status,
        statusText,
        providerMessage,
      ),
      retryAfterMs,
      isAuthError: true,
    };
  }

  if (status === 429) {
    return {
      title: "Market data rate limit reached",
      message:
        "Birdeye is temporarily rate-limiting requests. MoonTradr will slow down refresh attempts and keep showing the latest available data when possible.",
      technicalDetails: buildTechnicalDetails(
        endpoint,
        status,
        statusText,
        providerMessage,
      ),
      retryAfterMs,
      isRateLimitError: true,
    };
  }

  if (status === 400) {
    return {
      title: "Market data request failed",
      message:
        "Birdeye rejected the market-data request. This may be caused by an unsupported endpoint parameter, missing token address, or invalid request shape.",
      technicalDetails: buildTechnicalDetails(
        endpoint,
        status,
        statusText,
        providerMessage,
      ),
    };
  }

  if (networkFailure) {
    return {
      title: "Market data connection failed",
      message:
        "MoonTradr could not reach the market-data service. Check the internet connection or Worker availability.",
      technicalDetails:
        "Network request failed before receiving a Birdeye response.",
      isNetworkError: true,
    };
  }

  return {
    title: "Market data unavailable",
    message:
      "Birdeye market data is unavailable right now. MoonTradr will keep showing the latest available data when possible.",
    technicalDetails: buildTechnicalDetails(
      endpoint,
      status,
      statusText,
      providerMessage,
    ),
    retryAfterMs,
  };
};

export const getBirdeyeUserFacingError = (
  error: unknown,
  fallbackEndpoint = "Birdeye",
): BirdeyeUserFacingError => {
  if (
    error instanceof BirdeyeTrendingTokensError ||
    error instanceof BirdeyePriceHistoryError
  ) {
    return createBirdeyeUserFacingError({
      endpoint: error.endpoint ?? fallbackEndpoint,
      status: error.status,
      statusText: error.statusText,
      providerMessage: error.providerMessage || error.message,
      retryAfterMs: error.retryAfterMs,
      networkFailure: error.status === 0,
    });
  }

  return createBirdeyeUserFacingError({
    endpoint: fallbackEndpoint,
    providerMessage: error instanceof Error ? error.message : undefined,
    networkFailure: true,
  });
};

const applyBirdeyeErrorMetadata = <
  TError extends BirdeyeTrendingTokensError | BirdeyePriceHistoryError,
>(
  error: TError,
  info: BirdeyeErrorInfo,
  retryAfterMs?: number,
): TError => {
  error.endpoint = info.endpoint;
  error.providerMessage = info.message;
  error.statusText = info.statusText;
  error.retryAfterMs = retryAfterMs;
  error.isComputeUnitError = isComputeUnitExceededMessage(info.message);
  return error;
};

const createTrendingTokensError = (
  info: BirdeyeErrorInfo,
  retryAfterMs?: number,
): BirdeyeTrendingTokensError =>
  applyBirdeyeErrorMetadata(
    new BirdeyeTrendingTokensError(info.message, info.status),
    info,
    retryAfterMs,
  );

const createPriceHistoryError = (
  info: BirdeyeErrorInfo,
): BirdeyePriceHistoryError =>
  applyBirdeyeErrorMetadata(
    new BirdeyePriceHistoryError(info.message, info.status),
    info,
  );

const MULTI_PRICE_AUTH_COOLDOWN_MS = 10 * 60 * 1000;
const MULTI_PRICE_RATE_LIMIT_COOLDOWN_MS = 3 * 60 * 1000;
const MULTI_PRICE_PROVIDER_COOLDOWN_MS = 5 * 60 * 1000;
const MULTI_PRICE_COMPUTE_UNIT_COOLDOWN_MS = 10 * 60 * 1000;
const MULTI_PRICE_LOG_DEDUPE_MS = 60 * 1000;
const TRENDING_FALLBACK_LIMIT = 20;
const TOKEN_TRENDING_ENDPOINT = "/defi/token_trending";
const MULTI_PRICE_ENDPOINT = "/defi/multi_price";
const OHLCV_ENDPOINT = "/defi/ohlcv";
const TRENDING_FALLBACK_ROUTE = TOKEN_TRENDING_ENDPOINT;
const TRENDING_FALLBACK_AUTH_COOLDOWN_MS = 10 * 60 * 1000;
const TRENDING_FALLBACK_RATE_LIMIT_COOLDOWN_MS = 3 * 60 * 1000;
const TRENDING_FALLBACK_PROVIDER_COOLDOWN_MS = 5 * 60 * 1000;
const TRENDING_FALLBACK_UNKNOWN_COOLDOWN_MS = 60 * 1000;
const TRENDING_FALLBACK_MIN_INTERVAL_MS = 60 * 1000;
const TRENDING_PAGE_CACHE_TTL_MS = 60 * 1000;
const TRENDING_COMPUTE_UNIT_COOLDOWN_MS = 10 * 60 * 1000;

type TrendingPageCacheEntry = {
  tokens: Token[];
  fetchedAt: number;
};

let multiPriceCooldownUntil = 0;
let lastMultiPriceCooldownLogAt = 0;
let trendingFallbackCooldownUntil = 0;
let lastTrendingFallbackAt = 0;
let trendingComputeUnitCooldownUntil = 0;
let trendingComputeUnitMessage: string | null = null;
const trendingPageCache = new Map<string, TrendingPageCacheEntry>();
const trendingPageInFlight = new Map<string, Promise<Token[]>>();

export class BirdeyePriceHistoryError extends Error {
  status?: number;
  statusText?: string;
  endpoint?: string;
  providerMessage?: string;
  retryAfterMs?: number;
  isComputeUnitError?: boolean;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "BirdeyePriceHistoryError";
    this.status = status;
  }
}

export class BirdeyeTrendingTokensError extends Error {
  status?: number;
  statusText?: string;
  endpoint?: string;
  providerMessage?: string;
  retryAfterMs?: number;
  isComputeUnitError?: boolean;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "BirdeyeTrendingTokensError";
    this.status = status;
  }
}

const TOKEN_PRICE_HISTORY_CONFIG: Record<
  TokenPriceHistoryInterval,
  TokenPriceHistoryConfig
> = {
  "1m": { candleType: "1m", lookbackSeconds: 60 * 60 },
  "5m": { candleType: "5m", lookbackSeconds: 6 * 60 * 60 },
  "15m": { candleType: "15m", lookbackSeconds: 24 * 60 * 60 },
  "1H": { candleType: "1H", lookbackSeconds: 3 * 24 * 60 * 60 },
  "1D": { candleType: "15m", lookbackSeconds: 24 * 60 * 60 },
  "1W": { candleType: "1H", lookbackSeconds: 7 * 24 * 60 * 60 },
};

const getMultiPriceCooldownMs = (
  status: number,
  providerMessage?: string,
): number => {
  if (isComputeUnitExceededMessage(providerMessage)) {
    return MULTI_PRICE_COMPUTE_UNIT_COOLDOWN_MS;
  }

  if (status === 401 || status === 403) {
    return MULTI_PRICE_AUTH_COOLDOWN_MS;
  }

  if (status === 429) {
    return MULTI_PRICE_RATE_LIMIT_COOLDOWN_MS;
  }

  if (status >= 500) {
    return MULTI_PRICE_PROVIDER_COOLDOWN_MS;
  }

  return 0;
};

const startMultiPriceCooldown = (
  status: number,
  providerMessage?: string,
): void => {
  const cooldownMs = getMultiPriceCooldownMs(status, providerMessage);

  if (cooldownMs <= 0) {
    return;
  }

  multiPriceCooldownUntil = Date.now() + cooldownMs;

  if (
    !__DEV__ ||
    Date.now() - lastMultiPriceCooldownLogAt < MULTI_PRICE_LOG_DEDUPE_MS
  ) {
    return;
  }

  lastMultiPriceCooldownLogAt = Date.now();
  console.warn("[BirdeyeService] Trending multi_price cooldown started.", {
    status,
    cooldownMs,
    isComputeUnitError: isComputeUnitExceededMessage(providerMessage),
  });
};

const isMultiPriceCoolingDown = (): boolean => Date.now() < multiPriceCooldownUntil;

const getTrendingFallbackCooldownMs = (status: number | undefined): number => {
  if (status === 401 || status === 403) {
    return TRENDING_FALLBACK_AUTH_COOLDOWN_MS;
  }

  if (status === 429) {
    return TRENDING_FALLBACK_RATE_LIMIT_COOLDOWN_MS;
  }

  if (status !== undefined && status >= 500) {
    return TRENDING_FALLBACK_PROVIDER_COOLDOWN_MS;
  }

  return TRENDING_FALLBACK_UNKNOWN_COOLDOWN_MS;
};

const startTrendingFallbackCooldown = (
  status: number | undefined,
): number => {
  const cooldownMs = getTrendingFallbackCooldownMs(status);
  trendingFallbackCooldownUntil = Date.now() + cooldownMs;
  return cooldownMs;
};

const isTrendingFallbackCoolingDown = (): boolean =>
  Date.now() < trendingFallbackCooldownUntil;

const getTrendingPageCacheKey = (offset: number, limit: number): string =>
  `${offset}:${limit}`;

const getFreshTrendingPageCache = (
  cacheKey: string,
): TrendingPageCacheEntry | null => {
  const cachedEntry = trendingPageCache.get(cacheKey);

  if (!cachedEntry) {
    return null;
  }

  if (Date.now() - cachedEntry.fetchedAt >= TRENDING_PAGE_CACHE_TTL_MS) {
    return null;
  }

  return cachedEntry;
};

const getStaleTrendingPageCache = (
  cacheKey: string,
): TrendingPageCacheEntry | null => trendingPageCache.get(cacheKey) ?? null;

const isTrendingComputeUnitCoolingDown = (): boolean =>
  Date.now() < trendingComputeUnitCooldownUntil;

const getTrendingComputeUnitRetryAfterMs = (): number =>
  Math.max(0, trendingComputeUnitCooldownUntil - Date.now());

const startTrendingComputeUnitCooldown = (message: string): void => {
  trendingComputeUnitCooldownUntil =
    Date.now() + TRENDING_COMPUTE_UNIT_COOLDOWN_MS;
  trendingComputeUnitMessage = message;

  if (__DEV__) {
    console.warn("[BirdeyeService] token_trending compute cooldown started.", {
      endpoint: TOKEN_TRENDING_ENDPOINT,
      cooldownMs: TRENDING_COMPUTE_UNIT_COOLDOWN_MS,
    });
  }
};

const canRunTrendingFallback = (): boolean =>
  Date.now() - lastTrendingFallbackAt >= TRENDING_FALLBACK_MIN_INTERVAL_MS;

const markTrendingFallbackAttempt = (): void => {
  lastTrendingFallbackAt = Date.now();
};

const logTrendingCache = (
  event: "HIT" | "MISS" | "STALE" | "IN_FLIGHT",
  cacheKey: string,
): void => {
  if (!__DEV__) {
    return;
  }

  console.log("[BirdeyeService] token_trending cache", {
    event,
    cacheKey,
  });
};

const getErrorStatus = (error: unknown): number | undefined => {
  if (!isRecord(error)) {
    return undefined;
  }

  const status = error.status;

  return typeof status === "number" && Number.isFinite(status)
    ? status
    : undefined;
};

const clampInteger = (
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
): number => {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(Math.max(Math.trunc(value ?? fallback), min), max);
};

const normalizeTrendingTokenRequest = (
  params: number | FetchTrendingTokensParams | undefined,
): Required<Pick<FetchTrendingTokensParams, "limit" | "offset">> &
  Pick<FetchTrendingTokensParams, "signal"> => {
  if (typeof params === "number") {
    return {
      limit: clampInteger(params, 1, 50, 20),
      offset: 0,
    };
  }

  return {
    limit: clampInteger(params?.limit, 1, 50, 20),
    offset: clampInteger(params?.offset, 0, 10_000, 0),
    signal: params?.signal,
  };
};

const readFiniteNumber = (
  record: Record<string, unknown>,
  keys: string[],
): number | undefined => {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === "string") {
      const parsedValue = Number(value);

      if (Number.isFinite(parsedValue)) {
        return parsedValue;
      }
    }
  }

  return undefined;
};

const getErrorRetryAfterMs = (error: unknown): number | undefined => {
  if (!isRecord(error)) {
    return undefined;
  }

  const retryAfterMs = error.retryAfterMs;
  return typeof retryAfterMs === "number" && Number.isFinite(retryAfterMs)
    ? retryAfterMs
    : undefined;
};

const getProviderMessageFromPayload = (
  payload: unknown,
  fallback: string,
): string => {
  if (!isRecord(payload)) {
    return fallback;
  }

  if (typeof payload.message === "string" && payload.message.trim()) {
    return payload.message.trim();
  }

  if (typeof payload.error === "string" && payload.error.trim()) {
    return payload.error.trim();
  }

  return fallback;
};

export const getTrendingTokenDataWarning =
  (): BirdeyeUserFacingError | null => {
    if (!isTrendingComputeUnitCoolingDown()) {
      return null;
    }

    return createBirdeyeUserFacingError({
      endpoint: TOKEN_TRENDING_ENDPOINT,
      status: 400,
      statusText: "Bad Request",
      providerMessage:
        trendingComputeUnitMessage ?? "Compute units usage limit exceeded",
      retryAfterMs: getTrendingComputeUnitRetryAfterMs(),
    });
  };

/**
 * fetchTrendingTokens — Fetches the top trending Solana tokens from Birdeye.
 *
 * Calls Worker-proxied GET /defi/token_trending for Solana trending tokens.
 * Returns a clean Token[] array for use in the useTrendingTokens hook.
 *
 * WHY async/await:
 * Network calls are asynchronous — the app doesn't freeze waiting for the
 * response. async/await lets us write that asynchronous code in a
 * readable, linear style instead of chaining .then() callbacks.
 *
 * WHY we throw on failure:
 * The hook (useTrendingTokens) catches this error and puts it in React
 * state, which the screen can display as a user-facing error message.
 * Never silently swallow errors — broken data looks worse than a clear
 * error state.
 *
 * CONCEPT CONNECTION:
 * This is the bottom of the data flow chain:
 * TrendingScreen → useTrendingTokens hook → THIS function → Birdeye API
 * Data flows back up the same chain after this returns.
 *
 * @param limit - Number of tokens to fetch (default 20)
 * @returns Promise resolving to an array of mapped Token objects
 * @throws Error if the network request fails or the API returns an error
 */
export const fetchTrendingTokens = async (
  params: number | FetchTrendingTokensParams = {},
): Promise<Token[]> => {
  const { limit, offset, signal } = normalizeTrendingTokenRequest(params);
  const suppressDiagnosticLog =
    typeof params === "object" && params?.suppressDiagnosticLog === true;
  return fetchTrendingTokensWithSafety({
    limit,
    offset,
    signal,
    suppressDiagnosticLog,
  });

  const query = new URLSearchParams({
    sort_by: "rank",
    sort_type: "asc",
    offset: String(offset),
    limit: String(limit),
    ui_amount_mode: "scaled",
  });
  const url = `${BIRDEYE_BASE_URL}${TOKEN_TRENDING_ENDPOINT}?${query.toString()}`;

  /**
   * WHY these headers:
   * - X-API-KEY: Birdeye requires this for authentication on every request.
   * - x-chain: Locks the response to Solana only — MoonTradr is Solana-only per spec.
   * - accept: Tells the server we expect JSON back.
   */
  const response = await fetch(url, {
    method: "GET",
    signal,
    headers: {
      accept: "application/json",
    },
  });

  /**
   * WHY we check response.ok separately from parsing:
   * fetch() only throws on network failure (no internet, DNS error).
   * A 401 Unauthorized or 429 Rate Limited still "succeeds" from fetch's
   * perspective — response.ok catches those HTTP error codes.
   */
  if (!response.ok) {
    throw new BirdeyeTrendingTokensError(
      `Birdeye API error: ${response.status} ${response.statusText}`,
      response.status,
    );
  }

  const json: BirdeyeTrendingResponse = await response.json();
  // ---------------------------------------------------------------------------
  // DIAGNOSTIC LOG — identify the correct 24h price-change field name.
  //
  // WHY THIS EXISTS:
  //   The trending screen shows +0.00% for every token. The mapper currently
  //   reads `item.v24hChangePercent`, but that field holds 24h VOLUME change,
  //   not price change. The real 24h price-change field has a different name
  //   that only the raw API response can tell us.
  //
  // WHY __DEV__:
  //   __DEV__ is a React Native built-in global — true during development,
  //   false in production builds. This log will NEVER reach a real user.
  //   It's the idiomatic RN way to write dev-only code.
  //
  // REMOVE THIS BLOCK once we identify the correct field and fix mapToken().
  // ---------------------------------------------------------------------------
  if (__DEV__ && !suppressDiagnosticLog) {
    const rawList: unknown[] =
      (json as any).data?.tokens ??
      (json as any).data?.items ??
      [];
    if (rawList.length > 0) {
      const firstToken = rawList[0];

      if (isRecord(firstToken)) {
        const firstTokenRecord = firstToken as Record<string, unknown>;
        console.log("[Birdeye raw token #1 shape]", {
          keys: Object.keys(firstTokenRecord).slice(0, 30),
          hasPrice24hChangePercent:
            typeof firstTokenRecord.price24hChangePercent !== "undefined",
          hasVolume24hChangePercent:
            typeof firstTokenRecord.volume24hChangePercent !== "undefined",
        });
      }
    }
  }

  /**
   * WHY we check json.success:
   * Birdeye wraps responses in { success: boolean, data: ... }.
   * A 200 OK with success: false means the API returned a logical error
   * (e.g. invalid parameters). We treat that as a thrown error too.
   */
  if (!json.success || !json.data?.tokens) {

    throw new BirdeyeTrendingTokensError(
      "Birdeye API returned an unexpected response shape",
    );
  }

  /**
   * Map each raw item to our clean Token type.
   * Array.map() here is a pure data transformation — no side effects.
   */
  return json.data.tokens.map(mapBirdeyeItemToToken);
};

const fetchTrendingTokensWithSafety = async ({
  limit,
  offset,
  signal,
  suppressDiagnosticLog,
}: Required<Pick<FetchTrendingTokensParams, "limit" | "offset">> &
  Pick<FetchTrendingTokensParams, "signal" | "suppressDiagnosticLog">): Promise<
  Token[]
> => {
  const cacheKey = getTrendingPageCacheKey(offset, limit);
  const freshCache = getFreshTrendingPageCache(cacheKey);

  if (freshCache) {
    logTrendingCache("HIT", cacheKey);
    return freshCache.tokens;
  }

  const staleCache = getStaleTrendingPageCache(cacheKey);

  if (isTrendingComputeUnitCoolingDown()) {
    if (staleCache) {
      logTrendingCache("STALE", cacheKey);
      return staleCache.tokens;
    }

    throw createTrendingTokensError(
      {
        status: 400,
        statusText: "Bad Request",
        endpoint: TOKEN_TRENDING_ENDPOINT,
        message: trendingComputeUnitMessage ?? "Compute units usage limit exceeded",
      },
      getTrendingComputeUnitRetryAfterMs(),
    );
  }

  const inFlightRequest = trendingPageInFlight.get(cacheKey);

  if (inFlightRequest) {
    logTrendingCache("IN_FLIGHT", cacheKey);
    return inFlightRequest;
  }

  logTrendingCache("MISS", cacheKey);

  const query = new URLSearchParams({
    sort_by: "rank",
    sort_type: "asc",
    offset: String(offset),
    limit: String(limit),
    ui_amount_mode: "scaled",
  });
  const url = `${BIRDEYE_BASE_URL}${TOKEN_TRENDING_ENDPOINT}?${query.toString()}`;

  const request = (async (): Promise<Token[]> => {
    let response: Response;

    try {
      response = await fetch(url, {
        method: "GET",
        signal,
        headers: {
          accept: "application/json",
        },
      });
    } catch (error: unknown) {
      if (isAbortError(error)) {
        throw error;
      }

      throw createTrendingTokensError({
        status: 0,
        statusText: "",
        endpoint: TOKEN_TRENDING_ENDPOINT,
        message: "Network request failed before receiving a Birdeye response.",
      });
    }

    if (!response.ok) {
      const errorInfo = await readBirdeyeErrorInfo(
        response,
        TOKEN_TRENDING_ENDPOINT,
      );
      const isComputeUnitError = isComputeUnitExceededMessage(errorInfo.message);

      if (isComputeUnitError) {
        startTrendingComputeUnitCooldown(errorInfo.message);

        if (staleCache) {
          logTrendingCache("STALE", cacheKey);
          return staleCache.tokens;
        }
      }

      throw createTrendingTokensError(
        errorInfo,
        isComputeUnitError ? getTrendingComputeUnitRetryAfterMs() : undefined,
      );
    }

    const json: BirdeyeTrendingResponse = await response.json();

    if (__DEV__ && !suppressDiagnosticLog) {
      const rawList: unknown[] =
        (json as any).data?.tokens ??
        (json as any).data?.items ??
        [];

      if (rawList.length > 0) {
        const firstToken = rawList[0];

        if (isRecord(firstToken)) {
          const firstTokenRecord = firstToken as Record<string, unknown>;
          console.log("[Birdeye raw token #1 shape]", {
            keys: Object.keys(firstTokenRecord).slice(0, 30),
            hasPrice24hChangePercent:
              typeof firstTokenRecord.price24hChangePercent !== "undefined",
            hasVolume24hChangePercent:
              typeof firstTokenRecord.volume24hChangePercent !== "undefined",
          });
        }
      }
    }

    if (!json.success || !json.data?.tokens) {
      const message = getProviderMessageFromPayload(
        json,
        "Birdeye API returned an unexpected response shape",
      );
      const errorInfo: BirdeyeErrorInfo = {
        status: 200,
        statusText: "OK",
        endpoint: TOKEN_TRENDING_ENDPOINT,
        message,
      };
      const isComputeUnitError = isComputeUnitExceededMessage(message);

      if (isComputeUnitError) {
        startTrendingComputeUnitCooldown(message);

        if (staleCache) {
          logTrendingCache("STALE", cacheKey);
          return staleCache.tokens;
        }
      }

      throw createTrendingTokensError(
        errorInfo,
        isComputeUnitError ? getTrendingComputeUnitRetryAfterMs() : undefined,
      );
    }

    const tokens = json.data.tokens.map(mapBirdeyeItemToToken);
    trendingPageCache.set(cacheKey, {
      tokens,
      fetchedAt: Date.now(),
    });
    return tokens;
  })().finally(() => {
    trendingPageInFlight.delete(cacheKey);
  });

  trendingPageInFlight.set(cacheKey, request);
  return request;
};

const readStringValue = (
  record: Record<string, unknown>,
  keys: string[],
): string | undefined => {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return undefined;
};

const addPriceUpdateFromRecord = (
  updates: TrendingTokenPriceUpdates,
  requestedAddressKeys: Set<string>,
  address: string | undefined,
  valueRecord: Record<string, unknown>,
): void => {
  const addressKey = address?.trim().toLowerCase();

  if (!addressKey || !requestedAddressKeys.has(addressKey)) {
    return;
  }

  const price = readFiniteNumber(valueRecord, [
    "value",
    "price",
    "priceUsd",
    "price_usd",
  ]);
  const marketCap = readFiniteNumber(valueRecord, [
    "marketcap",
    "marketCap",
    "mc",
    "fdv",
  ]);
  const priceChange24h = readFiniteNumber(valueRecord, [
    "priceChange24h",
    "price24hChangePercent",
    "priceChange24hPercent",
    "price_change_24h_percent",
  ]);
  const nextUpdate: Partial<Pick<Token, "price" | "marketCap" | "priceChange24h">> =
    {};

  if (price !== undefined && price > 0) {
    nextUpdate.price = price;
  }

  if (marketCap !== undefined && marketCap > 0) {
    nextUpdate.marketCap = marketCap;
  }

  if (priceChange24h !== undefined) {
    nextUpdate.priceChange24h = priceChange24h;
  }

  if (Object.keys(nextUpdate).length > 0) {
    updates[addressKey] = nextUpdate;
  }
};

/**
 * extractTrendingPriceUpdates - Safely normalizes Birdeye multi_price output.
 *
 * WHAT:
 * Reads common `/defi/multi_price` response shapes into partial Token updates.
 *
 * WHY:
 * Live-feeling Trending rows should update only with real provider fields and
 * keep previous values when Birdeye omits market cap/change data.
 *
 * HOW:
 * External JSON stays typed as unknown until narrowed through record/array
 * guards at this service boundary.
 */
const extractTrendingPriceUpdates = (
  json: unknown,
  requestedAddresses: string[],
): TrendingTokenPriceUpdates => {
  const requestedAddressKeys = new Set(
    requestedAddresses.map((address) => address.trim().toLowerCase()),
  );
  const updates: TrendingTokenPriceUpdates = {};

  if (!isRecord(json) || json.success === false) {
    return updates;
  }

  const data = json.data;
  const candidates = isRecord(data) && isRecord(data.data) ? data.data : data;

  if (Array.isArray(candidates)) {
    candidates.forEach((item) => {
      if (!isRecord(item)) {
        return;
      }

      addPriceUpdateFromRecord(
        updates,
        requestedAddressKeys,
        readStringValue(item, ["address", "mint", "tokenAddress"]),
        item,
      );
    });

    return updates;
  }

  if (!isRecord(candidates)) {
    return updates;
  }

  if (Array.isArray(candidates.items)) {
    candidates.items.forEach((item) => {
      if (!isRecord(item)) {
        return;
      }

      addPriceUpdateFromRecord(
        updates,
        requestedAddressKeys,
        readStringValue(item, ["address", "mint", "tokenAddress"]),
        item,
      );
    });

    return updates;
  }

  Object.entries(candidates).forEach(([address, value]) => {
    if (!isRecord(value)) {
      return;
    }

    addPriceUpdateFromRecord(updates, requestedAddressKeys, address, value);
  });

  return updates;
};

const getRequestedAddressKeys = (addresses: string[]): Set<string> =>
  new Set(addresses.map((address) => address.trim().toLowerCase()));

const addPriceUpdateFromToken = (
  updates: TrendingTokenPriceUpdates,
  requestedAddressKeys: Set<string>,
  token: Token,
): void => {
  const addressKey = token.address.trim().toLowerCase();

  if (!addressKey || !requestedAddressKeys.has(addressKey)) {
    return;
  }

  updates[addressKey] = {
    price: token.price,
    marketCap: token.marketCap,
    priceChange24h: token.priceChange24h,
  };
};

/**
 * fetchTrendingTokenListPriceUpdates - Uses token_trending as live fallback.
 *
 * WHAT:
 * Reads a fresh Worker-proxied Trending page and extracts real values only for
 * the currently visible token addresses.
 *
 * WHY:
 * Some Birdeye plans reject `/defi/multi_price` even while
 * `/defi/token_trending` works. The list should still refresh statefully from
 * real provider data instead of waiting for manual pull refresh.
 *
 * HOW:
 * The call suppresses the existing raw diagnostic log and returns partial token
 * updates keyed by normalized mint address. Failures return `{}`.
 */
const fetchTrendingTokenListPriceUpdates = async (
  normalizedAddresses: string[],
  signal?: AbortSignal,
): Promise<TrendingTokenPriceUpdates> => {
  const requestedAddressKeys = getRequestedAddressKeys(normalizedAddresses);
  const updates: TrendingTokenPriceUpdates = {};

  if (isTrendingComputeUnitCoolingDown()) {
    if (__DEV__) {
      console.log("[BirdeyeService] token_trending fallback suppressed.", {
        reason: "compute-unit-cooldown",
        retryAfterMs: getTrendingComputeUnitRetryAfterMs(),
      });
    }

    return {};
  }

  if (isTrendingFallbackCoolingDown()) {
    if (__DEV__) {
      console.log("[BirdeyeService] token_trending fallback suppressed.", {
        reason: "provider-cooldown",
      });
    }

    return {};
  }

  if (!canRunTrendingFallback()) {
    if (__DEV__) {
      console.log("[BirdeyeService] token_trending fallback suppressed.", {
        reason: "60-second-throttle",
      });
    }

    return {};
  }

  markTrendingFallbackAttempt();

  try {
    const trendingTokens = await fetchTrendingTokens({
      offset: 0,
      limit: TRENDING_FALLBACK_LIMIT,
      signal,
      suppressDiagnosticLog: true,
    });

    trendingTokens.forEach((token) => {
      addPriceUpdateFromToken(updates, requestedAddressKeys, token);
    });

    return updates;
  } catch (error: unknown) {
    if (isAbortError(error)) {
      return {};
    }

    const status = getErrorStatus(error);
    const isComputeUnitError =
      error instanceof BirdeyeTrendingTokensError && error.isComputeUnitError;
    const cooldownMs = isComputeUnitError
      ? getErrorRetryAfterMs(error) ?? getTrendingComputeUnitRetryAfterMs()
      : startTrendingFallbackCooldown(status);

    if (__DEV__) {
      console.warn("[BirdeyeService] Trending fallback refresh failed.", {
        status,
        route: TRENDING_FALLBACK_ROUTE,
        limit: TRENDING_FALLBACK_LIMIT,
        cooldownMs,
        isComputeUnitError,
        addressCount: normalizedAddresses.length,
      });
    }

    return {};
  }
};

/**
 * fetchTrendingTokenPriceUpdates - Refreshes visible Trending row prices safely.
 *
 * WHAT:
 * Calls Worker-proxied `GET /defi/multi_price` for a deduped visible address
 * list and returns only fields Birdeye actually provides.
 *
 * WHY:
 * The Home feed should feel alive without one timer/request per row or fake
 * market values.
 *
 * HOW:
 * The API key remains Worker-side. Failures return `{}` so the hook can retain
 * stale visible values without crashing or wiping rows.
 */
export const fetchTrendingTokenPriceUpdates = async (
  addresses: string[],
  signal?: AbortSignal,
): Promise<TrendingTokenPriceUpdates> => {
  const normalizedAddresses = Array.from(
    new Set(
      addresses
        .map((address) => address.trim())
        .filter((address) => address.length > 0),
    ),
  ).slice(0, 100);

  if (normalizedAddresses.length === 0 || !BIRDEYE_BASE_URL) {
    return {};
  }

  if (isMultiPriceCoolingDown()) {
    return fetchTrendingTokenListPriceUpdates(normalizedAddresses, signal);
  }

  const query = new URLSearchParams({
    list_address: normalizedAddresses.join(","),
    ui_amount_mode: "scaled",
  });
  const url = `${BIRDEYE_BASE_URL}/defi/multi_price?${query.toString()}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      signal,
      headers: {
        accept: "application/json",
      },
    });

    if (!response.ok) {
      const errorInfo = await readBirdeyeErrorInfo(response, MULTI_PRICE_ENDPOINT);
      startMultiPriceCooldown(errorInfo.status, errorInfo.message);

      if (__DEV__) {
        console.warn("[BirdeyeService] Trending multi_price unavailable.", {
          status: errorInfo.status,
          isComputeUnitError: isComputeUnitExceededMessage(errorInfo.message),
          addressCount: normalizedAddresses.length,
        });
      }

      return fetchTrendingTokenListPriceUpdates(normalizedAddresses, signal);
    }

    const updates = extractTrendingPriceUpdates(await response.json(), normalizedAddresses);

    if (Object.keys(updates).length > 0) {
      if (multiPriceCooldownUntil !== 0 && __DEV__) {
        console.log("[BirdeyeService] multi_price recovered.", {
          endpoint: MULTI_PRICE_ENDPOINT,
          intervalMs: 5_000,
        });
      }

      multiPriceCooldownUntil = 0;
      return updates;
    }

    return fetchTrendingTokenListPriceUpdates(normalizedAddresses, signal);
  } catch (error: unknown) {
    if (isAbortError(error)) {
      return {};
    }

    if (__DEV__) {
      console.warn("[BirdeyeService] Trending multi_price request failed.", {
        endpoint: MULTI_PRICE_ENDPOINT,
        message: error instanceof Error ? error.message : "Unknown fetch error",
      });
    }

    return fetchTrendingTokenListPriceUpdates(normalizedAddresses, signal);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PRICE HISTORY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * fetchTokenPriceHistory — Fetches 24 hours of 15-minute candlestick data
 * for a single token from Birdeye's OHLCV endpoint.
 *
 * Returns a PricePoint[] — one { timestamp, price } per 15-minute candle.
 * 24h ÷ 15min = 96 candles maximum (fewer if the token is very new).
 *
 * WHY 15-minute candles:
 * MoonTradr's chart shows ~24h of price action. 15m gives enough resolution
 * to show meaningful movement without overloading the chart renderer.
 * 1-minute candles (1440 points) would be excessive for a mobile line chart.
 *
 * WHY we only extract the Close price (item.c):
 * A line chart needs ONE price per time slot. Close = last traded price
 * before the candle closed — the industry standard for line charts.
 * OHLC (open/high/low) is only needed for candlestick charts (bonus scope).
 *
 * SOLID: SRP — this function ONLY fetches and maps price history.
 *   No state management, no UI concerns, no caching. Those are the hook's job.
 *
 * SOLID: OCP — if we later want 1h candles or a 7-day window, we add a
 *   parameter with a default value. The existing call sites never break.
 *
 * OOP: Abstraction — callers (useTokenDetails hook) receive PricePoint[].
 *   They never see OHLCVItem or know that Birdeye was the source.
 *
 * CONCEPT CONNECTION:
 * This function sits at the bottom of the Block 2 data flow:
 *   TokenDetailsScreen → useTokenDetails → THIS function → Birdeye OHLCV API
 *   PricePoint[] flows back up to feed PriceChart.tsx in Step 4.
 *
 * @param mintAddress - Solana mint address of the token to fetch history for
 * @returns Promise resolving to an array of { timestamp, price } objects
 * @throws Error if the network request fails or the API returns an error status
 */
export const fetchTokenPriceHistory = async (
  mintAddress: string,
  params: FetchTokenPriceHistoryParams = {},
): Promise<PricePoint[]> => {
  const normalizedAddress = mintAddress.trim();
  const interval = params.interval ?? "1D";
  const config = TOKEN_PRICE_HISTORY_CONFIG[interval];

  if (!normalizedAddress) {
    throw new BirdeyePriceHistoryError("Birdeye OHLCV missing token address");
  }

  if (!BIRDEYE_BASE_URL) {
    throw new BirdeyePriceHistoryError("Birdeye Worker URL is not configured");
  }

  // Calculate the selected chart window as Unix timestamps in SECONDS.
  // WHY Math.floor: Birdeye expects integer timestamps, not decimals.
  // WHY 86_400: 24 × 60 × 60 = 86,400 seconds. The underscore is a JS
  //   numeric separator — purely visual, makes large numbers readable.
  const now = Math.floor(Date.now() / 1000);
  const timeFrom = now - config.lookbackSeconds;
  const query = new URLSearchParams({
    address: normalizedAddress,
    type: config.candleType,
    time_from: String(timeFrom),
    time_to: String(now),
  });

  // Build the URL with query params manually — no URL constructor needed
  // for a fixed set of params. Readable and copy-pasteable for debugging.
  const url = `${BIRDEYE_BASE_URL}/defi/ohlcv?${query.toString()}`;

  let response: Response;

  try {
    response = await fetch(url, {
      method: "GET",
      signal: params.signal,
      headers: {
        // "X-API-KEY": BIRDEYE_API_KEY,
        // WHY x-chain: Birdeye is multi-chain. Without this header the API
        // may return data for the wrong chain or reject the request entirely.
        // "x-chain": "solana",
        accept: "application/json",
      },
    });
  } catch (error: unknown) {
    if (isAbortError(error)) {
      throw error;
    }

    throw createPriceHistoryError({
      status: 0,
      statusText: "",
      endpoint: OHLCV_ENDPOINT,
      message: "Network request failed before receiving a Birdeye response.",
    });
  }

  if (!response.ok) {
    throw createPriceHistoryError(
      await readBirdeyeErrorInfo(response, OHLCV_ENDPOINT),
    );
  }

  const json: OHLCVResponse = await response.json();

  if (!json.success) {
    throw createPriceHistoryError({
      status: 200,
      statusText: "OK",
      endpoint: OHLCV_ENDPOINT,
      message: getProviderMessageFromPayload(
        json,
        "Birdeye OHLCV returned success: false",
      ),
    });
  }

  // WHY ?? [] and not a throw:
  // A brand-new or illiquid token may have zero candles — that's valid data,
  // not an error. The chart will render a "no price data" state gracefully.
  // Throwing here would crash the details screen for legitimate tokens.
  return (json.data?.items ?? []).map((item) => ({
    timestamp: item.unixTime, // seconds — see PricePoint for why we keep it in seconds
    price: item.c,            // Close price — see function doc for why Close, not Open
  })).filter(
    (point) =>
      Number.isFinite(point.timestamp) &&
      Number.isFinite(point.price) &&
      point.price > 0,
  );
};

type TokenSparklineRange = "24h";

const SPARKLINE_POINT_LIMIT = 48;
const SPARKLINE_RATE_LIMIT_COOLDOWN_MS = 3 * 60 * 1000;
const SPARKLINE_WARNING_DEDUPE_MS = 30 * 1000;

let sparklineRateLimitCooldownUntil = 0;
let lastSparklineRateLimitWarningAt = 0;
let lastSparklineRateLimitRequestWarningAt = 0;
const sparklineWarningByAddress = new Map<string, number>();

const isSparklineRateLimited = (): boolean =>
  Date.now() < sparklineRateLimitCooldownUntil;

/**
 * isTokenSparklineRateLimited - Exposes the row-sparkline cooldown state.
 *
 * WHAT it does:
 * Lets hooks know when Birdeye recently returned 429 for sparkline OHLCV.
 *
 * WHY it exists:
 * The hook can reuse cached data or return an empty state without repeatedly
 * calling Birdeye during the cooldown window.
 *
 * HOW it connects to MoonTradr:
 * Home/Search token rows keep rendering while `useTokenSparklines` pauses
 * bonus sparkline requests.
 */
export const isTokenSparklineRateLimited = (): boolean =>
  isSparklineRateLimited();

const shouldLogSparklineWarning = (address: string): boolean => {
  const lastWarningAt = sparklineWarningByAddress.get(address) ?? 0;

  if (Date.now() - lastWarningAt < SPARKLINE_WARNING_DEDUPE_MS) {
    return false;
  }

  sparklineWarningByAddress.set(address, Date.now());
  return true;
};

const startSparklineRateLimitCooldown = (status: number = 429): void => {
  sparklineRateLimitCooldownUntil = Date.now() + SPARKLINE_RATE_LIMIT_COOLDOWN_MS;

  if (
    !__DEV__ ||
    Date.now() - lastSparklineRateLimitWarningAt < SPARKLINE_RATE_LIMIT_COOLDOWN_MS
  ) {
    return;
  }

  lastSparklineRateLimitWarningAt = Date.now();
  console.warn("[BirdeyeService] Sparkline cooldown started.", {
    cooldownMs: SPARKLINE_RATE_LIMIT_COOLDOWN_MS,
    status,
  });
};

const shouldLogSparklineRateLimitRequestWarning = (): boolean => {
  if (
    Date.now() - lastSparklineRateLimitRequestWarningAt <
    SPARKLINE_RATE_LIMIT_COOLDOWN_MS
  ) {
    return false;
  }

  lastSparklineRateLimitRequestWarningAt = Date.now();
  return true;
};

/**
 * fetchTokenSparkline - Reads a small 24h close-price series for feed rows.
 *
 * WHAT it does:
 * Fetches Birdeye OHLCV data with a lightweight 30m interval and returns only
 * valid close prices.
 *
 * WHY it exists:
 * MoonTradr feed rows need tiny real sparklines without blocking token
 * list rendering or pretending unavailable history exists.
 *
 * HOW it stays safe:
 * Failures return [] instead of throwing. The UI can hide/neutralize the
 * sparkline while still rendering the token row.
 */
export const fetchTokenSparkline = async (
  mintAddress: string,
  range: TokenSparklineRange = "24h",
): Promise<number[]> => {
  const normalizedAddress = mintAddress.trim();

  if (!normalizedAddress || range !== "24h") {
    return [];
  }

  if (isSparklineRateLimited()) {
    return [];
  }

  const now = Math.floor(Date.now() / 1000);
  const oneDayAgo = now - 86_400;
  const url =
    `${BIRDEYE_BASE_URL}/defi/ohlcv` +
    `?address=${encodeURIComponent(normalizedAddress)}` +
    `&type=30m` +
    `&time_from=${oneDayAgo}` +
    `&time_to=${now}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        // "X-API-KEY": BIRDEYE_API_KEY,
        // "x-chain": "solana",
        accept: "application/json",
      },
    });

    if (!response.ok) {
      if (response.status === 429 || response.status >= 500) {
        startSparklineRateLimitCooldown(response.status);
      }

      return [];
    }

    const json: OHLCVResponse = await response.json();

    if (!json.success) {
      if (__DEV__) {
        console.warn("[BirdeyeService] Sparkline response was not successful.");
      }

      return [];
    }

    return (json.data?.items ?? [])
      .map((item) => item.c)
      .filter((price) => Number.isFinite(price) && price > 0)
      .slice(-SPARKLINE_POINT_LIMIT);
  } catch (error: unknown) {
    if (__DEV__) {
      console.warn("[BirdeyeService] Sparkline unavailable.", error);
    }

    return [];
  }
};
