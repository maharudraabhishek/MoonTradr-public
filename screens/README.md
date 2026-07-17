# Screens

Screens coordinate layout, navigation, and hook state. Hooks own data
orchestration, services own external APIs, and components render rows/cards.

## Auth

`SplashScreen` is the first signed-out screen. It uses
`assets/moontradr-splash.png` as a full-bleed midnight backdrop, overlays native
MoonTradr copy, and provides a `Get started` CTA that navigates to Login.

`LoginScreen` is the second signed-out screen. It uses the reference login
structure: top back arrow, centered `Welcome!`, centered logo, a Google auth
control, gray Apple/X buttons that toast `please use google sign in for now`,
and a bottom standard `Continue with Google` CTA. It preserves Privy Google
OAuth, loading/error states, and the native build guard.

It does not render Apple, X, Phantom, or email login because those providers are
not implemented.

## Signed-In Tree

```txt
[Privy AuthStack]
        |
        v
[AppStack]
        |
        +--> [AppTabs]
        |       |
        |       +--> [Home: Birdeye token feed]
        |       +--> [Feed: Supabase activity]
        |       +--> [Search: token filtering]
        |       +--> [Account: Portfolio]
        |
        +--> [TokenDetails]
        |       |
        |       v
        |   [LaunchMemecoin]
        |
        +--> [Menu]
```

## Home

`TrendingScreen.tsx` now renders the `Home` tab. The filename is historical;
the route label is Home.

Home uses `useTrendingTokens` for live Birdeye data, preserves pull-to-refresh,
loads more Trending pages near the bottom, and pushes `TokenDetails` when a
real token row is tapped. The source is Birdeye `token_trending`; rankings may
differ from any third-party proprietary list.

Trending row behavior:

- Token image, symbol, name, mini graph area, market cap/value, and 24h change
  are rendered from real provider data.
- Pagination uses offset/limit pages and dedupes token addresses.
- Visible rows request small 24h sparklines through `useTokenSparklines`, which
  reads real Birdeye OHLCV close prices for up to the first 6 visible rows and
  caches them in memory. Rows render immediately before sparkline data arrives.
- Visible row values refresh through `useLiveTrendingPrices` and Birdeye
  `multi_price` on one 5-second screen-level timer, with `token_trending` as a
  real-data fallback while `multi_price` is cooling down. There is no
  per-token-per-second REST polling.
- Missing OHLCV, market cap, or price-change fields do not create fake graphs or
  fake values.
- On first launch, Home seeds the initial visible Trending addresses from the
  first rendered token batch before FlatList viewability reports, so real live
  observations can begin without waiting for a scroll event.

The top tabs are:

- `Trending`: real Birdeye token rows.
- `New`: honest empty state.
- `Soon`: honest empty state.
- `Graduated`: honest empty state.

No fake token rows or fake launch feeds are rendered.

## Search

`SearchScreen` follows MoonTradr's compact in-app search composition: a back
button, dark search pill, clipboard paste action, local
session recents, and a reduced Explore chip set.

Real Search behavior:

- `Trending` uses the live Birdeye token list.
- `Most Traded` sorts the same live token list by `volume24h`.
- Search text filters real token `name` and `symbol`.
- Row sparklines still use cached Birdeye OHLCV data.

Disabled Search behavior:

- `New` is visually present but not connected.
- `Stocks` is visually present but not connected.

No fake recents, stocks, or non-token result rows are rendered.

Real chips:

- `Popular Tokens`
- `Trending`
- `Gainers`

Disabled chips:

- `Watchlist`
- `Address`
- `KOLs`
- `Top Traders`
- `Top Meme Traders`
- `Smart Money`
- `Stocks`

Disabled chips show a coming-soon message and no fake rows.

## Feed

`FeedScreen` uses `usePrivySolanaWallet` and `useActivities` to render real
Supabase `user_activities` for the connected wallet. If the wallet is missing
or no rows exist, it shows an honest empty state. It does not render tweets,
KOLs, social posts, or smart-money placeholders.

Activity source matrix:

| Screen | Activity type | Source |
|---|---|---|
| TokenDetails | Market-wide token trades/users buying/selling selected token | Birdeye `/defi/txs/token` via Worker |
| Feed | Current MoonTradr user's app activity | Supabase `user_activities` |
| Portfolio | Current MoonTradr user's app activity | Supabase `user_activities` |

## Account

`PortfolioScreen` renders the Account tab with MoonTradr's compact Portfolio
layout:

- Portfolio header with notification and hamburger icons.
- Optional `Earn` pill.
- `NetWorthCard` with the real current portfolio total and a non-fake empty
  history wave.
- Empty net worth history text: `No net worth history yet`.
- Visual-only range chips: `1D`, `1W`, `1M`, `3M`, `1Y`.
- Real local net-worth history is now captured per wallet from observed
  portfolio totals and filtered by the selected range. Until at least two real
  snapshots exist, the screen keeps the symmetric three-peak empty wave.
- Net-worth snapshots use safe Expo SecureStore keys and wait for stored
  history to load before appending a new observed total, so the chart does not
  fabricate or accidentally overwrite history.
- Rewards rendered as simple list rows with real `$0.00` empty values.
- Real Solana RPC holdings from `usePortfolio`.
- Empty holdings/launches illustrations when no data exists.
- Real Supabase activity from `useActivities`, rendered after Holdings and
  before Launches so activity stays visible even when there are no rows yet.

There is still no server-backed portfolio-history table. The screen uses real
local wallet snapshots only and does not draw fake chart history, fake growth,
or fake percentage movement.

The floating yellow wallet button now opens the Block 5.8 action overlay:
`Withdraw`, `Deposit`, `Send`, `Receive`, and `X`. The overlay dims the Account
background, uses stacked pill actions, and dismisses through X or the dimmed
background.

Wallet flow screens:

- `WalletReceiveScreen` shows the real Privy Solana wallet address, copy,
  devnet explorer, and a devnet warning. QR receive is deferred.
- `WalletDepositNetworkScreen`, `WalletDepositTokenScreen`, and
  `WalletDepositAmountScreen` are the shared deposit flow used by Account FAB
  Deposit and TokenDetails Deposit. Only Solana/SOL is enabled.
- Network and token selection rows use large visible logos for Solana, BNB,
  Base, Ethereum, USD Coin, and Tether while unsupported rows still show clear
  Solana-only/SOL-only alerts on tap.
- `WalletDepositAmountScreen` requests real devnet SOL through Solana RPC and
  confirms finality before showing success. MoonPay/Coinbase are shown only as
  disabled copy.
- `WalletSendTokenScreen` shows native SOL only when a real sendable balance
  exists. `WalletSendAmountScreen` validates recipient, amount, fee reserve,
  Privy signing, broadcast, confirmation, and post-confirmation activity.
- `WalletWithdrawScreen` explains that crypto withdrawal means Send SOL and
  that fiat/bank withdrawal is not enabled.

## Menu

`MenuScreen` opens from the Account hamburger. It owns:

- Real wallet copy.
- Real devnet explorer link.
- Security/privacy information alert.
- Notifications and app appearance coming-soon/current-theme alerts.
- Real version text from Expo config.
- Real Privy sign out.

Claim Username, Contact Support, and Rewards are displayed as disabled
coming-soon rows. Sign out is not rendered on Home, Feed, Search, or Account.

## TokenDetails Buy, Deposit, And Launch

`TokenDetailsScreen` remains a stack screen above tabs. Its top rocket icon now
pushes `LaunchMemecoinScreen`, a MoonTradr launch draft form. The launch
draft does not mint a token, fake a payment, or insert activity.

The bottom primary CTA is `Buy`. It opens the existing `TradeModal` with the
selected token and does not request a Jupiter route until the user taps
`Get quote`.

Deposit remains separate as the smaller `Need SOL for gas?` helper near the
Buy CTA. It routes to the same shared deposit flow as the Account wallet FAB
Deposit. Deposit funds the wallet; it does not buy the selected token.

Trading is no-money-safe in Phase 3. Devnet shows an honest unavailable state
for mainnet Birdeye tokens. Mainnet may reach Jupiter order validation, where
no funds, missing gas, missing API access, or no executable transaction are
expected safe states. TokenDetails keeps token details, stats, chart, and
trading actions separate from Block 6.1 market activity.

TokenDetails now refreshes chart/price data through `useTokenDetails` while
the screen is focused. The large price uses the latest real OHLCV close only
after a successful refresh; otherwise it falls back to the selected token's
navigation data and shows honest last-updated or refresh-unavailable copy. The
screen does not show a fake live badge. Block 6.12 keeps the TokenDetails chart
path independent from row sparklines and market activity so Activity failures
cannot hide a valid OHLCV chart.

TokenDetails Activity now uses `useTokenMarketActivity` to render market-wide
Birdeye `/defi/txs/token` trades for the selected token. These rows mean public
trader activity for the token, not the connected MoonTradr user's personal app
history. Activity can be empty, rate-limited, plan-limited, unavailable, or
parse-protected; the screen shows honest copy and keeps header, chart, stats,
Buy, and Deposit usable.

Block 6.1 does not complete Block 5 trading, does not add shimmer/skeleton
loading polish, and does not add X, Codex, or social-post activity.

Block 6.12 restores the Portfolio net-worth wave behavior by keeping the
existing `NetWorthCard` and treating zero-valued startup observations as not
meaningful history. Empty history still shows the existing wave; no Portfolio
UI redesign, holdings change, or skeleton replacement is part of this block.

## Launch Memecoin

`LaunchMemecoinScreen` uses MoonTradr's black launch form structure:

- Centered `Launch memecoin` title with back and clear-draft icons.
- Large rounded image area prefilled with the selected token logo when present,
  with image upload still unavailable.
- Name and ticker pill inputs prefilled from the selected TokenDetails token and
  reduced about 20% from the first draft height.
- Optional X, Telegram, and website rows with left-side icons. They prefill only
  if real metadata fields exist; MoonTradr does not invent social links.
- Optional description area.
- Green `Deposit` CTA that opens the existing shared devnet SOL deposit flow.

It is a draft UI only. Token creation, media upload, launch payments, and
mainnet launch flows remain disabled until real services exist. The Deposit CTA
funds devnet SOL only and is not a token launch payment.

## Asset Rules

- Runtime: `assets/moontradr-mark.png` for Login and native splash branding.
- Runtime: `assets/moontradr-splash.png` for the first auth screen artwork.

Screens must not paste screenshots as UI backgrounds or fake social,
payment, reward, or transfer features.
