<!-- SOLID: Single Responsibility Principle - services isolate external APIs from hooks and screens. -->
# Services

The `services` folder contains modules that talk to external systems. Screens
and components should not call remote APIs directly; hooks call services and
then expose clean state to UI.

## birdeye.ts

`birdeye.ts` owns MoonTradr's existing Birdeye market data calls:

- Trending Solana tokens for `useTrendingTokens` through Worker-proxied
  `/defi/token_trending` with offset/limit pagination.
- Visible Trending row price refreshes through Worker-proxied
  `/defi/multi_price`; missing fields keep prior real row values. When
  `multi_price` is plan-limited or cooling down, Trending falls back to a
  20-row `/defi/token_trending` read for real visible-row values.
- Token OHLCV price history for `useTokenDetails`.
- Small row sparklines for `useTokenSparklines`, with a 429 cooldown that
  pauses bonus sparkline calls instead of spamming Birdeye.

The existing diagnostic `console.log` statements are intentionally preserved
until Block 6 cleanup.

Trending source notes:

- Trending source is Birdeye `token_trending`, so rankings may differ from
  any third-party proprietary list.
- Pagination uses `offset=<current unique token count>` and `limit=20`.
- Mini graphs use real OHLCV close prices only. If OHLCV fails, rows keep their
  layout and render no fake line unless at least two real observed provider
  prices exist.
- Live-feeling values use one visible-row refresh path at a 5-second cadence,
  not per-token-per-second REST polling. Fallback failures cool down by status
  class so unavailable routes do not repeat every timer tick.

Trending/details flow:

```txt
[TrendingScreen]
 |
 v
[useTrendingTokens]
 |
 v
[services/birdeye.ts]
 |
 v
[Birdeye token_trending API]

[TrendingScreen visible rows]
 |
 v
[useLiveTrendingPrices]
 |
 v
[services/birdeye.ts]
 |
 v
[Birdeye multi_price API]

[TokenDetailsScreen]
 |
 v
[useTokenDetails]
 |
 v
[services/birdeye.ts]
 |
 v
[Birdeye OHLCV API]
```

## tokenActivity.ts

`tokenActivity.ts` owns Block 6.1 TokenDetails market activity reads from
Birdeye token trades. It calls MoonTradr's existing Birdeye Worker, not Birdeye
directly from mobile, and maps `/defi/txs/token` rows into
`TokenMarketActivity`.

Responsibilities:

- Request `GET /defi/txs/token` through `EXPO_PUBLIC_BIRDEYE_WORKER_URL`.
- Use `address=<token mint>`, `offset=0`, `limit=20`, `tx_type=swap`,
  `sort_type=desc`, and `ui_amount_mode=scaled`.
- Fall back from `tx_type=swap` to `tx_type=all` once for 5xx provider errors.
- Return safe error codes for missing config, auth/plan issues, rate limiting,
  provider outages, network failures, and parse failures.
- Normalize only real provider rows. No fake trader names, fake social posts,
  fake activity rows, or Supabase inserts are created.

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

Activity source matrix:

| Screen | Activity type | Source |
|---|---|---|
| TokenDetails | Market-wide token trades/users buying/selling selected token | Birdeye `/defi/txs/token` via Worker |
| Feed | Current MoonTradr user's app activity | Supabase `user_activities` |
| Portfolio | Current MoonTradr user's app activity | Supabase `user_activities` |

## jupiter.ts

`jupiter.ts` owns Jupiter API communication only.

Responsibilities:

- Use the current Swap V2 order/execute architecture instead of blindly using
  stale `quote-api.jup.ag/v6/quote` and `/swap` endpoints.
- Request Swap V2 orders with `GET /order` query parameters:
  `inputMint`, `outputMint`, `amount`, and `taker`.
- Execute signed orders through `POST /execute` and treat execution as success
  only when Jupiter returns `status: "Success"`, `code: 0`, and a non-empty
  signature.
- Support optional `EXPO_PUBLIC_JUPITER_API_KEY` without logging or requiring a
  real value in source control.
- Show a safe `Trading API unavailable.` error when the public Jupiter API key
  is missing or still a placeholder.
- Return MoonTradr `TradeQuote` and typed `TradeError` objects instead of raw
  Jupiter payloads.
- Sanitize HTTP/API errors before UI sees them.
- Return safe no-money/no-gas/no-transaction copy such as
  `Not enough SOL to build this trade.` or
  `Jupiter could not build a trade transaction for this wallet/token.`

Trading network behavior:

Current Jupiter Swap V2 docs expose `api.jup.ag/swap/v2` for mainnet
order/execute. In devnet mode, MoonTradr refuses to route mainnet Birdeye token
trades and shows "Trading this mainnet token is unavailable while MoonTradr is
in devnet mode." In mainnet mode, MoonTradr may request a real order, but
missing funds, missing gas, unavailable API access, or no executable
transaction are valid honest outcomes. The service never returns a signable
transaction when Jupiter omitted or emptied the `transaction` field.

## solanaRpc.ts

`solanaRpc.ts` owns Solana RPC communication only.

Responsibilities:

- Read `EXPO_PUBLIC_SOLANA_NETWORK`.
- Use `EXPO_PUBLIC_ALCHEMY_RPC_URL` when configured.
- Allow a public devnet fallback only for devnet testing.
- Refuse mainnet fallback if a real RPC URL is missing.
- Broadcast signed transaction bytes with `sendRawTransaction`.
- Poll `getSignatureStatuses` until finality before the app logs activity.
- Build Solana Explorer URLs with the right devnet cluster parameter.

## walletActions.ts

`walletActions.ts` owns Block 5.8 wallet action chain work:

- `validateSolanaAddress(address)` checks Solana public keys before UI flows
  continue.
- `getSolanaExplorerUrl({ value, type, network })` builds devnet address and
  transaction explorer URLs.
- `requestDevnetSolAirdrop({ address, solAmount })` requests real devnet SOL
  from the configured Solana RPC and waits for finality before returning.
- `sendDevnetSol({ fromAddress, toAddress, solAmount, signTransaction })`
  builds a native SOL transfer, receives a Privy-signed transaction from the
  hook, broadcasts it, and waits for finality before returning.
- `getDevnetSolBalance(address)` reads confirmed native SOL balance for send
  validation.

This service refuses non-devnet wallet actions for Block 5.8 and never writes
Supabase activity. Activity remains hook-owned and post-confirmation only.

## supabase.ts

`supabase.ts` initializes the public Supabase client with:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

It never uses or expects a service-role key.

Responsibilities:

- Export the Supabase client.
- Read wallet activity from `public.user_activities`.
- Map Supabase snake_case columns to app camelCase `Activity` objects.
- Return `[]` only for successful reads with no rows.
- Throw safe read errors so the Activity tab can show failure separately from
  empty history.
- Reject `buy` and `sell` activity inserts without a non-empty transaction
  signature.
- Throw clear write errors from `insertActivity` so Block 5 can surface a
  non-blocking activity-log warning after a confirmed trade.

Activity is logged only after on-chain confirmation. A submitted transaction is
not enough; MoonTradr must not create fake successful activity rows.

## Trading Flow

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

Notes:

- Deposit and Buy remain separate. Deposit funds the wallet; Buy uses Jupiter.
- Devnet cannot trade the mainnet Birdeye tokens shown on TokenDetails.
- Mainnet no-funds validation is expected while the wallet has no SOL.
- No fake trades, fake signatures, fake holdings, or fake Supabase success rows
  are created.

## Portfolio Flows

Portfolio activity flow:

```txt
[PortfolioScreen]
 |
 v
[useActivities hook]
 |
 v
[services/supabase.ts]
 |
 v
[Supabase user_activities table]
```

Portfolio holdings flow:

```txt
[PortfolioScreen]
 |
 v
[usePortfolio hook]
 |
 v
[Solana RPC getBalance + getParsedTokenAccountsByOwner]
 |
 v
[Native SOL + SPL token holdings]
```
