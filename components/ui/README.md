<!-- SOLID: Single Responsibility Principle - UI primitives render reusable surfaces only. -->
# UI Primitives

The `components/ui` folder contains prop-only visual primitives.

These components must not call Privy, Jupiter, Supabase, Birdeye, or Solana RPC.
They receive strings, callbacks, booleans, and children from screens or feature
components, then render consistent NativeWind-first UI.

## Primitives

- `PrimaryButton` renders high-contrast actions, including the neon-green trade
  CTA used in Block 5.5.
- `NetworkChip` renders the devnet-first safety badge.
- `SectionCard` renders compact rounded card surfaces.
- `StatPill` renders dense label/value metadata.

## Why They Exist

Block 5.5 makes MoonTradr feel like a coherent wallet/trading product without
creating a broad theme system. The primitives keep repeated card, chip, and CTA
styles consistent while preserving the existing screen/hook/service boundaries.

```txt
[Screen or Feature Component]
 |
 +-- passes display props/callbacks
     |
     v
 [UI primitive]
     |
     +-- renders NativeWind classes only
```

## Rules

- NativeWind classes first.
- `useTheme()` only for native style props that cannot use classes.
- No wallet extraction, API calls, activity writes, quote fetching, or route
  decisions in this folder.
- No competitor assets, screenshots, logos, or exact branding.
- No fake success, fake balances, fake watchlists, or fake activity rows.
