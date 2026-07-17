# Components

Components are presentational unless their file explicitly documents a tiny
piece of local UI state such as image fallback or input text. They must not call
Privy, Birdeye, Jupiter, Solana RPC, or Supabase directly.

## MoonTradr Rows

- `TokenFeedRow` renders one real Birdeye `Token` as a black feed row with a
  Solana marker, large logo, name-first identity, market-cap subtitle,
  sparkline, price, movement, and a thin divider. It accepts optional real
  sparkline points and never renders fake tokens or fake market history.
- `Sparkline` renders a tiny pure SVG path from real close-price points. It
  does not fetch data, generate random points, or hardcode sample arrays. Empty
  or invalid data renders a neutral placeholder line so rows remain stable.
- `HoldingCard` renders one real Solana RPC holding. RPC-only unpriced values
  stay `$0.00`/`Devnet RPC` instead of pretending price history exists.
- `ActivityItem` renders one real Supabase activity row. It never creates fake
  social feed, KOL, or trade history rows.

## Account Components

- `NetWorthCard` renders the current real portfolio total and the required
  `No net worth history yet` empty history state with the muted wave shown in
  MoonTradr's compact portfolio composition.
- `NetWorthCard` exposes range chips for `1D`, `1W`, `1M`, `3M`, and `1Y`.
  When local wallet snapshots exist, it renders a real history line from those
  stored totals. Until then it shows the three-peak symmetric empty-state wave.
- `FloatingWalletButton` renders the yellow Account FAB and opens the Block 5.8
  MoonTradr action overlay. The overlay is dimmed, stacked, pill-shaped,
  and contains `Withdraw`, `Deposit`, `Send`, `Receive`, and `X`.
- `components/wallet/WalletActionOverlay` and `WalletActionButton` are UI-only.
  They receive callbacks from Account and do not fetch wallets, request
  airdrops, sign transactions, or write Supabase activity.
- `components/wallet/WalletFlowLayout` contains shared wallet screen layout
  primitives for Receive, Deposit, Send, and Withdraw screens.

## Auth Components

- `LoginHero` renders the centered logo and decorative auth motifs.
- `AuthButton` renders the one real Google OAuth CTA.
- `AuthDisclaimer` renders devnet and Privy wallet copy.

Auth components do not call Privy directly and do not render fake Apple, X,
Phantom, or email auth buttons.

## UI Primitives

`components/ui` contains generic UI primitives:

- `PrimaryButton`
- `NetworkChip`
- `SectionCard`
- `StatPill`

These primitives receive props and render NativeWind-first UI only.

## Trading Components

`TradeModal` renders Block 5 devnet trading state from `useSwap`.

```txt
[TokenDetailsScreen]
 |
 v
[TradeModal]
 |
 v
[useSwap hook]
 |
 +--> [Jupiter service]
 |
 +--> [Privy Solana wallet signs]
 |
 +--> [Solana RPC service]
 |
 +--> [Confirmed transaction]
 |
 +--> [Supabase insertActivity]
```

`TradeModal` does not fake success, fake signatures, fake explorer links, or
fake Supabase activity.

## Asset Boundaries

- `assets/moontradr-mark.png` is used by Login and the native splash plugin.
- `assets/moontradr-splash.png` is used by the first signed-out screen.
- Legacy competitor artwork is not part of the runtime or reference assets.

## No-Fake-Data Rules

- No fake token rows.
- No fake holdings.
- No fake activity.
- No fake rewards.
- No fake launches.
- No fake net worth chart history.
- No fake token row sparklines.
- No fake payment or transfer flows.

## Wallet Action Rules

Wallet action components never show fake success. Receive and Copy use the real
Privy Solana wallet address. Deposit success comes only after a confirmed
devnet airdrop. Send success comes only after Privy signing, RPC broadcast,
finality, and then optional Supabase activity insertion. Withdraw is an honest
alias to Send and does not render fiat off-ramp providers.
