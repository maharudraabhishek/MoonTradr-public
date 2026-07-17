<!-- SOLID: Dependency Inversion Principle - screens depend on hook contracts instead of API services. -->
# Hooks

The `hooks` folder manages screen data state. Hooks fetch, map, aggregate, and
expose actions. Screens render the returned state.

## Existing Market Hooks

- `useTrendingTokens` loads live trending Solana tokens through Birdeye
  `token_trending`, paginates with offset/limit pages, dedupes token mints, and
  keeps stale rows visible when refresh or load-more fails.
- `useLiveTrendingPrices` refreshes only visible Trending rows every 5 seconds
  through Birdeye `multi_price` on one screen-level timer. It never starts
  per-row timers or invents values when the provider omits a field.
- `useTokenDetails` loads 24h token price history through Birdeye, polls at a
  conservative interval only while TokenDetails is focused, exposes the latest
  real OHLCV close price when available, and reports the last successful
  refresh time.
- `useTokenSparklines` loads tiny 24h close-price arrays for up to the first 6
  visible token rows through Birdeye OHLCV. It caches results for 5 minutes,
  reuses duplicate in-flight requests, pauses during Birdeye 429/5xx cooldown,
  returns cached real points during cooldown when present, and returns empty
  arrays when no real sparkline data exists.
- `useTokenMarketActivity` loads market-wide Birdeye token trades for the
  selected TokenDetails mint. It is token-scoped, not wallet-scoped, caches rows
  for 60 seconds, dedupes in-flight requests, uses a 3-minute 429 cooldown and
  5-minute 5xx cooldown, and exposes safe unavailable reasons.

TokenDetails market activity flow:

```txt
[TokenDetailsScreen]
        |
        v
[useTokenMarketActivity]
        |
        v
[services/tokenActivity.ts]
        |
        v
[Birdeye Worker]
        |
        v
[Birdeye /defi/txs/token]
```

Trending row flow:

```txt
[TrendingScreen FlatList visible rows]
 |
 +--> [useTokenSparklines] --> [services/birdeye.ts] --> [Birdeye OHLCV]
 |
 +--> [useLiveTrendingPrices] --> [services/birdeye.ts] --> [Birdeye multi_price]
 |
 +--> [useTrendingTokens] --> [services/birdeye.ts] --> [Birdeye token_trending]
```

## Portfolio Hooks

- `usePrivySolanaWallet` extracts the active Privy embedded Solana wallet
  address for Feed, Account, Menu, holdings, and activity. It preserves the
  restored-session fallback by checking `useEmbeddedSolanaWallet` and creating
  the wallet once when Privy reports `not-created`.
- `usePortfolio` accepts a wallet address and returns holdings, portfolio
  summary totals, loading/error state, and `refresh`. It reads native SOL and
  SPL token accounts from Solana RPC. Prices are intentionally `0` until a
  pricing source is added later.
- `useActivities` accepts a wallet address and returns Supabase-backed activity
  rows, loading/error state, and `refresh`.
- `useNetWorthHistory` stores real observed portfolio totals locally per wallet
  in Expo SecureStore, filters them by `1D`/`1W`/`1M`/`3M`/`1Y`, and returns
  only real history points. It uses safe
  `moontradr.netWorthHistory.<sanitizedWallet>` keys, migrates the prior safe
  hyphenated key, waits for stored snapshots to load before appending, and does
  not generate synthetic growth.

Portfolio data flow:

```txt
[Feed / Account / Menu]
 |
 +--> [usePrivySolanaWallet] --> [Privy embedded Solana wallet]
 |
[Account]
 |
 +--> [usePortfolio] --> [Solana RPC]
 |
 +--> [useActivities] --> [Supabase activities]
 |
 +--> [useNetWorthHistory] --> [Expo SecureStore wallet snapshots]
```

## Trading Hook

`useSwap` owns Block 5 trading orchestration.

Responsibilities:

- Extract the Privy Solana embedded wallet address using the same defensive
  linked-account patterns as Portfolio.
- Validate wallet, token mint, SOL amount, and configured network state.
- Convert human SOL input to integer lamports.
- Request a Jupiter order/transaction through `services/jupiter.ts`.
- Ask the Privy embedded Solana wallet to sign only when Jupiter returned a
  non-empty unsigned transaction.
- Execute the signed Jupiter order only when the order includes a request id.
- Wait for transaction finality before writing Supabase activity.
- Expose a warning if activity logging fails after a confirmed transaction.

Why the hook owns this:

UI components should not coordinate external APIs. Keeping quote, signing,
broadcast, confirmation, and logging in `useSwap` prevents TradeModal from
creating fake success states or writing activity before finality.

Trading flow:

```txt
[TokenDetailsScreen]
 |
 v
[TradeModal]
 |
 v
[useSwap hook]
 |
 v
[Jupiter service] ---> [Jupiter API]
 |
 v
[Privy Solana wallet signs]
 |
 v
[Solana RPC service] ---> [Alchemy / Solana RPC]
 |
 v
[Confirmed transaction]
 |
 v
[Supabase insertActivity]
 |
 v
[Portfolio Activity tab]
```

Phase 3 network behavior:

Devnet mode fails honestly for the mainnet Birdeye tokens shown in
TokenDetails before signing. Mainnet mode may request a real Jupiter order, but
no-funds, no-gas, missing API access, or no executable transaction are valid
safe outcomes. `useSwap` never requests Privy signing without a non-empty
transaction and never inserts activity until execution returns a success
signature and Solana confirmation passes.

## Wallet Action Hook

`useWalletActions` owns Block 5.8 devnet wallet action orchestration.

Responsibilities:

- Request devnet SOL airdrops through `services/walletActions.ts`.
- Validate native SOL send addresses and amount text before signing.
- Check spendable SOL balance with a small fee reserve before sending.
- Use the Privy embedded Solana wallet provider to sign a native SOL transfer.
- Broadcast through Solana RPC and wait for finality before success.
- Insert Supabase `transfer` activity only after confirmed send success.
- Refresh portfolio/activity through a caller-provided `onConfirmed` callback.

It does not render UI and does not fake deposit, send, withdraw, or activity
success.
