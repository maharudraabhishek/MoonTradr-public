/**
 * token.ts — Core type definitions for MoonTradr's token data model.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * We define TWO separate interfaces instead of one big type:
 *   - BirdeyeTrendingItem: the raw shape Birdeye API returns (we don't control this)
 *   - Token: the clean app-internal type our UI components use
 * WHY: If Birdeye ever changes their response shape, we update ONE place
 * (the mapper in birdeye.ts). Every screen and component stays untouched.
 *
 * OOP: Abstraction
 * The Token interface hides WHERE data came from. Components never care
 * whether it's Birdeye, Codex, or a local cache — they just use Token objects.
 */

/**
 * BirdeyeTrendingItem — Raw shape of one token from Birdeye's trending endpoint.
 *
 *  * GET /defi/token_trending endpoint.
 *
 * WHY this exists separately from Token:
 * Birdeye controls this shape, not us. We never pass this raw type to
 * UI components — we always map it to Token first. This quarantines
 * any API breaking changes to the service layer only.
 * 
 * IMPORTANT: Every field name here must be spelled EXACTLY as Birdeye sends it.
 * TypeScript only protects us if the names match the real API — a wrong name
 * compiles fine but reads as undefined at runtime (the silent bug we just fixed).
 *
 * Verified against live API response 2025-06-27.
 *
 * OOP: Abstraction — this type is ONLY used in birdeye.ts. Nothing else in the
 * app ever imports it; everything else works with the clean Token type below.
 */
export interface BirdeyeTrendingItem {
  address: string;                // Solana mint address — the token's unique on-chain ID
  symbol: string;                 // Ticker, e.g. "BONK"
  name: string;                   // Full name, e.g. "Bonk"
  decimals: number;               // Token decimal places (9 for most Solana tokens)
  price: number;                  // Current price in USD
  // WHY two separate change fields:
  // Birdeye distinguishes price movement from trading activity.
  // price24hChangePercent = how much the TOKEN'S VALUE moved (what users care about).
  // volume24hChangePercent = how much TRADING ACTIVITY changed (useful for analytics).
  // Previous code mapped volume change as price change — that's why everything showed 0%.
  price24hChangePercent: number;   // 24h price change % — RED/GREEN badge data
  volume24hChangePercent: number;  // 24h volume change % — trading activity delta
  volume24hUSD: number;            // 24h trading volume in USD
  // WHY lowercase 'c' in marketcap:
  // Birdeye spells it "marketcap" — not "mc", not "marketCap". Matching the API's
  // exact spelling is the only way TypeScript's type safety can protect us here.
  marketcap: number;              // Market cap in USD
  fdv: number;                    // Fully Diluted Valuation (market cap if all tokens circulated)
  liquidity: number;              // Total liquidity in USD across all pools
  logoURI: string;                // URL to the token logo image
  rank: number;                   // Trending rank — 1 = most trending (always present)
  isScaledUiToken: boolean;       // Birdeye internal — not used in MoonTradr
  multiplier: number | null;      // Birdeye internal — not used in MoonTradr
}

/**
 * BirdeyeTrendingResponse — Top-level shape of the full Birdeye API response.
 *
 * WHY: We type the FULL response object (not just the inner items) so TypeScript
 * validates that we access the right nested fields when we parse the JSON
 * in birdeye.ts. Without this, a typo like `data.token` instead of
 * `data.tokens` would be a silent runtime bug.
 */
export interface BirdeyeTrendingResponse {
  data: {
    tokens: BirdeyeTrendingItem[];
    updateUnixTime: number; // Unix timestamp of when Birdeye last updated this list
  };
  success: boolean; // false = API returned an error we should handle
}

/**
 * Token — Clean, app-internal representation of a token.
 *
 * WHY different from BirdeyeTrendingItem:
 * This is what every component, hook, and screen in MoonTradr works with.
 * Field names are human-readable and consistent across our whole codebase.
 *
 * If we add a second data source (e.g. Codex), we map THAT response to Token too.
 * Screens never change because they depend on THIS stable interface,
 * not on whichever external API is powering it today.
 *
 * CONCEPT CONNECTION: This is the "contract" pattern. TypeScript will now
 * catch any mismatch — if a component expects `priceChange24h` and the service
 * sends `v24hChangePercent` by accident, TypeScript errors immediately.
 * That's the whole point of types in React Native.
 */
export interface Token {
  address: string;        // Unique identifier — Solana mint address
  symbol: string;         // Ticker shown in the UI, e.g. "BONK"
  name: string;           // Full name shown in the UI, e.g. "Bonk"
  price: number;          // Current price in USD
  priceChange24h: number; // 24h % change — positive = green, negative = red
  logoURI: string;        // Logo URL for the Image component
  marketCap: number;      // Market cap in USD
  volume24h: number;      // 24h volume in USD
  liquidity: number;      // Total liquidity in USD across all pools
  rank?: number;          // Optional trending rank
}

// ─────────────────────────────────────────────────────────────────────────────
// PRICE HISTORY TYPES
// Used by: services/birdeye.ts → hooks/useTokenDetails.ts → components/PriceChart.tsx
// Block 2, Steps 2–4
// ─────────────────────────────────────────────────────────────────────────────

/**
 * OHLCVItem — Raw shape of one candlestick from Birdeye's OHLCV endpoint.
 *
 * OHLCV stands for: Open, High, Low, Close, Volume.
 * Each item represents one time-slice of price action (e.g. one 15-minute candle).
 *
 * IMPORTANT: Field names here are Birdeye's actual field names, verified against
 * the API. The one-letter fields (o, h, l, c, v) are Birdeye's own abbreviations
 * — they are not our choice. We accept them here and rename them in PricePoint.
 *
 * WHY we only use 'c' (close):
 * A line chart needs one price per time slot. Close price is the industry
 * standard for this — it's the last traded price before the candle closed,
 * making it the most representative value of that period.
 *
 * OOP: Abstraction — OHLCVItem is ONLY used inside birdeye.ts.
 * Nothing else in the app imports it; the hook and chart work with PricePoint.
 *
 * SOLID: ISP — this interface only carries what the OHLCV endpoint sends.
 * It doesn't mix in any app-level concerns.
 */
export interface OHLCVItem {
  o: number;         // Open price at the start of this candle
  h: number;         // Highest price during this candle
  l: number;         // Lowest price during this candle
  c: number;         // Close price at the end of this candle — THE ONE WE PLOT
  v: number;         // Volume traded during this candle (USD)
  unixTime: number;  // Candle open timestamp — seconds since Unix epoch (NOT milliseconds)
  type: string;      // Interval string Birdeye echoes back, e.g. "15m"
  address: string;   // Token mint address — Birdeye echoes this back in each item
}

/**
 * OHLCVResponse — Top-level wrapper for Birdeye's OHLCV endpoint response.
 *
 * WHY this wrapper type exists (same reason as BirdeyeTrendingResponse):
 * When we call response.json(), TypeScript needs to know the full shape
 * of the object — not just the inner array. Without this, accessing
 * `.data.items` would be typed as `any`, and we'd lose all type safety.
 *
 * Pattern: every Birdeye endpoint wraps its payload in { success, data: { ... } }.
 */
export interface OHLCVResponse {
  data: {
    items: OHLCVItem[]; // The array of candlesticks we care about
  };
  success: boolean;     // false = API returned a logical error (e.g. invalid address)
}

/**
 * PricePoint — Clean, chart-ready representation of a single price sample.
 *
 * WHY a separate type from OHLCVItem:
 * The chart component (PriceChart.tsx) has no reason to know about 'o', 'h', 'l', 'v'.
 * It only needs a timestamp and a price. PricePoint is that minimal contract.
 * If we ever switch from Birdeye to another provider, we map THAT response to
 * PricePoint[] — the chart component never changes.
 *
 * WHY timestamp in seconds (not milliseconds):
 * Birdeye sends unixTime in seconds. JavaScript's Date uses milliseconds.
 * We keep it in seconds here and multiply by 1000 only at the point of display
 * (e.g. new Date(point.timestamp * 1000)). This keeps the type honest about
 * what it holds — no invisible unit conversions buried in mapping code.
 *
 * SOLID: ISP — this is the smallest possible interface the chart needs.
 *   No volume, no OHLC, no API metadata. Just what's required.
 *
 * OOP: Abstraction — hides whether the data came from OHLCV candles,
 *   a tick stream, or a mock array. The chart doesn't care.
 */
export interface PricePoint {
  timestamp: number; // Unix time in SECONDS (multiply × 1000 for JS Date)
  price: number;     // Close price in USD at this timestamp
}