<p align="center">
  <img src="assets/moontradr-mark.png" width="112" alt="MoonTradr crescent-orbit logo" />
</p>

<h1 align="center">MoonTradr</h1>

<p align="center">
  Follow Solana momentum, inspect real market activity, and manage a
  Privy-powered embedded wallet from one focused mobile interface.
</p>

<p align="center">
  <a href="https://docs.expo.dev/versions/v56.0.0/" title="Expo SDK 56 application runtime"><img alt="Expo SDK 56" src="https://img.shields.io/badge/Expo-56-000020?logo=expo&logoColor=white" /></a>
  <a href="https://reactnative.dev/" title="React Native mobile framework"><img alt="React Native 0.85" src="https://img.shields.io/badge/React_Native-0.85-20232A?logo=react&logoColor=61DAFB" /></a>
  <a href="https://react.dev/" title="React user-interface runtime"><img alt="React 19.2" src="https://img.shields.io/badge/React-19.2-20232A?logo=react&logoColor=61DAFB" /></a>
  <a href="https://www.typescriptlang.org/" title="Strict TypeScript application code"><img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" /></a>
  <a href="https://www.nativewind.dev/" title="Tailwind-style React Native utilities"><img alt="NativeWind 4" src="https://img.shields.io/badge/NativeWind-4-06B6D4?logo=tailwindcss&logoColor=white" /></a>
</p>

<p align="center">
  <a href="https://solana.com/" title="Solana wallet, RPC, and transaction network"><img alt="Solana" src="https://img.shields.io/badge/Solana-14F195?logo=solana&logoColor=111111" /></a>
  <a href="https://www.privy.io/" title="Authentication and embedded Solana wallet"><img alt="Privy" src="https://img.shields.io/badge/Privy-Auth_%26_Wallet-6C5CE7" /></a>
  <a href="https://birdeye.so/" title="Solana token discovery, prices, OHLCV, and activity"><img alt="Birdeye" src="https://img.shields.io/badge/Birdeye-Market_Data-FF6B35" /></a>
  <a href="https://hub.jup.ag/" title="Jupiter quote and transaction routing"><img alt="Jupiter" src="https://img.shields.io/badge/Jupiter-Swap_Routing-28D7A1" /></a>
  <a href="https://supabase.com/" title="Postgres-backed confirmed activity persistence"><img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-3FCF8E?logo=supabase&logoColor=white" /></a>
  <a href="https://workers.cloudflare.com/" title="Server-side Birdeye credential proxy"><img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white" /></a>
</p>

<p align="center">
  <a href="https://www.alchemy.com/solana" title="Restricted Solana RPC provider"><img alt="Alchemy RPC" src="https://img.shields.io/badge/Alchemy-Solana_RPC-363FF9" /></a>
  <a href="https://expo.dev/eas" title="Expo Application Services cloud builds"><img alt="EAS Build" src="https://img.shields.io/badge/EAS-Preview_APK-000020?logo=expo&logoColor=white" /></a>
  <a href="https://appetize.io/" title="Optional browser-hosted Android demo"><img alt="Appetize" src="https://img.shields.io/badge/Appetize-Android_Demo-2F80ED" /></a>
  <a href="LICENSE" title="GNU Affero General Public License v3.0 only"><img alt="AGPL-3.0-only" src="https://img.shields.io/badge/License-AGPL--3.0--only-3DA639" /></a>
  <img alt="Experimental software" title="Experimental software; not financial advice" src="https://img.shields.io/badge/Status-Experimental-F59E0B" />
</p>

> [!IMPORTANT]
> MoonTradr is experimental software, not financial, investment, tax, or legal
> advice. Blockchain transactions may be irreversible. Verify the network,
> token, address, route, and amount before signing anything.

## What MoonTradr Does

MoonTradr is an Expo/React Native Solana application built around a simple
principle: show real data or show an honest unavailable state. It combines live
token discovery, market charts, market-wide transaction activity, a Privy
embedded wallet, portfolio reads, and a guarded Jupiter trading path without
inventing prices, balances, signatures, or successful transactions.

The signed-in application has four primary tabs:

| Surface | Responsibility |
|---|---|
| Home | Ranked Birdeye trending tokens, live price refreshes, and real OHLCV sparklines |
| Feed | Confirmed wallet activity loaded from the configured persistence layer |
| Search | Filters real token results and opens token details |
| Account | Solana holdings, observed net-worth history, wallet actions, and settings |

### Feature Status

| Capability | Status | Notes |
|---|---|---|
| Google authentication | Implemented | Privy OAuth in an Expo development build |
| Embedded Solana wallet | Implemented | Address discovery, copy, explorer links, and signing boundary |
| Trending token feed | Implemented | Birdeye data through the Cloudflare Worker |
| Token search | Implemented | Searches real loaded tokens; unsupported discovery chips are clearly disabled |
| Token detail and charts | Implemented | Birdeye OHLCV, statistics, refresh state, and token activity |
| Portfolio holdings | Implemented | Solana RPC reads; empty wallets stay honestly empty |
| Net-worth history | Implemented | Stores only locally observed wallet totals in SecureStore |
| Jupiter trading | Network-limited | Mainnet route/transaction path exists; devnet refuses mainnet Birdeye assets |
| SOL deposit | Implemented for devnet | Requests real devnet SOL; mainnet presents the wallet address for manual funding |
| SOL send | Partial | UI and validation exist; signing remains intentionally disabled where unsupported |
| Activity persistence | Integration required | The checked-in RLS baseline denies anonymous writes until Privy is verified server-side |
| Launch memecoin | Draft UI only | No mint, upload, payment, launch, or fabricated activity occurs |
| Fiat on-ramp/withdrawal | Not enabled | The UI states this explicitly |

## App Preview

This public copy does not include a live deployment. Configure your own provider
accounts and follow the build instructions below to create a preview.

<table>
  <tr>
    <td align="center"><img src="assets/screenshots/Screenshot_20260717_200216.png" width="205" alt="MoonTradr welcome screen with the Solana-focused crescent artwork" /><br /><sub><b>Welcome</b><br />Focused Solana onboarding</sub></td>
    <td align="center"><img src="assets/screenshots/Screenshot_20260717_200224.png" width="205" alt="MoonTradr Privy login screen with Google authentication" /><br /><sub><b>Authentication</b><br />Privy-powered sign in</sub></td>
    <td align="center"><img src="assets/screenshots/Screenshot_20260717_200147.png" width="205" alt="MoonTradr home tab showing live trending Solana tokens" /><br /><sub><b>Trending</b><br />Real ranked market data</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/screenshots/Screenshot_20260717_195718.png" width="205" alt="MoonTradr token search and discovery screen" /><br /><sub><b>Discovery</b><br />Search real token rows</sub></td>
    <td align="center"><img src="assets/screenshots/Screenshot_20260717_195850.png" width="205" alt="MoonTradr token detail screen with OHLCV price chart and statistics" /><br /><sub><b>Token Details</b><br />Price, chart, and statistics</sub></td>
    <td align="center"><img src="assets/screenshots/Screenshot_20260717_195921.png" width="205" alt="MoonTradr Jupiter quote interface for a Solana mainnet token" /><br /><sub><b>Trade Guardrails</b><br />Quote before sign and submit</sub></td>
  </tr>
  <tr>
    <td></td>
    <td align="center"><img src="assets/screenshots/Screenshot_20260717_200036.png" width="205" alt="MoonTradr account screen showing an honestly empty Solana portfolio" /><br /><sub><b>Portfolio</b><br />RPC-backed holdings and history</sub></td>
    <td></td>
  </tr>
</table>

The source screenshots remain at their original resolution. The explicit HTML
width keeps the gallery compact and predictable on GitHub.

## Architecture

```mermaid
flowchart TB
    User[Mobile user] --> UI[React Native screens and components]
    UI --> Nav[React Navigation auth, tabs, and stacks]
    Nav --> Hooks[Typed hooks and orchestration]
    Hooks --> Services[Service adapters and runtime validation]

    Services --> Privy[Privy auth and embedded Solana wallet]
    Services --> RPC[Solana RPC / Alchemy]
    Services --> Jupiter[Jupiter quote and transaction APIs]
    Services --> Supabase[Supabase user activity]
    Services --> SecureStore[Expo SecureStore snapshots]
    Services --> Worker[Cloudflare Birdeye proxy]
    Worker -->|BIRDEYE_API_KEY| Birdeye[Birdeye market APIs]

    Privy --> Chain[Solana network]
    RPC --> Chain
    Jupiter --> Chain
```

The mobile bundle contains only public client configuration. The Birdeye API key
stays at the Worker boundary. A production activity write requires verified
identity at a backend/RLS boundary; a wallet address supplied by the client is
not authentication.

### Architecture Provider Deployment Map

| Provider / service | Architecture role | App configuration | Secret or ownership boundary | Deployment responsibility |
|---|---|---|---|---|
| Privy | Google OAuth, session, embedded Solana wallet, signing | Public app/client IDs | Privy dashboard allowlists for callback, scheme, package, and bundle IDs | Configure the Privy application before native builds |
| Cloudflare Workers | Market-data gateway and Birdeye credential boundary | Public Worker URL | `BIRDEYE_API_KEY` is a Worker Secret only | Deploy `workers/birdeye-proxy`; configure rate limits and browser origins |
| Birdeye | Trending tokens, prices, OHLCV, and token activity | None in mobile app | Birdeye API key is never sent to Expo | Create, restrict, rotate, and revoke the upstream key in Birdeye |
| Solana RPC / Alchemy | Balances, token accounts, broadcast, and confirmation | Public, restricted RPC URL | Treat compiled RPC URLs as extractable | Configure devnet/mainnet quotas and application restrictions |
| Jupiter | Mainnet quote, route, and transaction construction | Optional public client key | Confidential access must be proxied | Configure plan access and enforce network guardrails |
| Supabase | Confirmed activity persistence | Public URL and publishable key | Service-role key and identity verification remain server-side | Apply schema/RLS only with a verified Privy/backend bridge |
| Expo / EAS | Native builds, preview APK, environment delivery | Public build configuration | Expo token remains a CI secret | Own the EAS project, preview environment, and build access |
| GitHub Actions | Manual CI build and artifact orchestration | GitHub Variables for public config | `MOONTRADR` and optional Appetize token are Actions Secrets | Run/build from trusted branches only |
| Appetize | Optional browser-hosted Android demo | No mobile runtime config | Appetize API token remains a CI secret | Upload only approved preview APKs |

## Data Flow

```mermaid
sequenceDiagram
    actor User
    participant App as MoonTradr UI
    participant Privy
    participant Worker as Cloudflare Worker
    participant Birdeye
    participant RPC as Solana RPC
    participant Jupiter
    participant DB as Supabase

    User->>App: Sign in with Google
    App->>Privy: OAuth and embedded-wallet session
    Privy-->>App: User, access state, wallet address

    par Market discovery
        App->>Worker: Approved token/OHLCV/activity GET
        Worker->>Birdeye: Same request + server API key
        Birdeye-->>Worker: Market response
        Worker-->>App: Validated JSON response
    and Portfolio
        App->>RPC: SOL and token-account reads
        RPC-->>App: Confirmed balances
    end

    opt Mainnet trade path
        User->>App: Enter amount and request quote
        App->>Jupiter: Quote/order request
        Jupiter-->>App: Route and signable transaction
        App->>Privy: Request wallet signature
        Privy-->>App: Signed transaction
        App->>RPC: Broadcast and await confirmation
        RPC-->>App: Confirmed signature
        App->>DB: Persist confirmed activity
        Note over App,DB: Production writes stay denied until Privy identity is verified server-side
    end
```

## Technology and Service Responsibilities

| Layer | Tools | Responsibility |
|---|---|---|
| Mobile runtime | Expo SDK 56, React Native 0.85, React 19.2 | Native application lifecycle and rendering |
| Language | TypeScript 6, strict mode | Typed navigation, services, provider payloads, and UI contracts |
| Styling | NativeWind, Tailwind CSS, React Native SVG | Theme utilities, responsive layouts, charts, and icons |
| Navigation | React Navigation | Signed-out stack, four-tab shell, and wallet/detail flows |
| Authentication | Privy Expo SDK, Expo WebBrowser | Google OAuth and embedded Solana wallet session |
| Local security | Expo SecureStore | Per-wallet observed net-worth snapshots |
| Chain access | `@solana/web3.js`, Alchemy-compatible RPC | Balances, blockhashes, broadcast, confirmation, explorer links |
| Market data | Birdeye | Trending tokens, prices, OHLCV, and market-wide token transactions |
| Market gateway | Cloudflare Workers | Protects the Birdeye key and constrains the mobile API surface |
| Trading | Jupiter | Mainnet quote, route, and signable transaction construction |
| Persistence | Supabase/Postgres | Confirmed app activity after secure identity integration |
| Delivery | EAS Build, GitHub Actions, Appetize | Preview APK builds and an optional browser demo |

### Provider and Runtime Surface

| Provider / boundary | MoonTradr surface | Secret handling |
|---|---|---|
| Cloudflare Worker | Public Worker URL, `GET /health`, and a validated proxy for the four Birdeye routes below | Worker URL is public; `BIRDEYE_API_KEY` exists only as a Cloudflare Worker Secret |
| Birdeye | `/defi/token_trending`, `/defi/multi_price`, `/defi/ohlcv`, `/defi/txs/token` | API key exists only in the Worker |
| Solana JSON-RPC | Balances, token accounts, blockhash, send, confirmation | RPC URL is extractable from the app; restrict or proxy it |
| Jupiter | Quote/order/execute path for supported mainnet trading | A client-side key is public; proxy confidential credentials |
| Supabase Data API | `user_activities` reads/writes | URL/publishable key are public; RLS/backend owns authorization |
| Privy | OAuth, session, embedded wallet, signature request | App/client IDs are public; dashboard allowlists protect use |

## Repository Layout

```text
MoonTradr/
├── App.tsx                    # Provider composition and navigation trees
├── screens/                   # Auth, market, portfolio, wallet, and draft flows
├── components/                # Reusable UI, charts, cards, and skeletons
├── hooks/                     # Screen orchestration and async state
├── services/                  # Birdeye, Jupiter, Solana, Supabase boundaries
├── types/                     # Token, trade, portfolio, and wallet contracts
├── navigation/                # Typed route definitions
├── theme/                     # Color system and theme provider
├── workers/birdeye-proxy/     # Cloudflare Worker secret boundary
├── supabase/migrations/       # Fail-closed activity schema baseline
├── assets/screenshots/        # Full-resolution product screenshots
├── .github/workflows/         # Manual EAS APK and Appetize workflows
└── docs/                      # Internal, security, and future publication notes
```

## Prerequisites

| Requirement | Version or purpose |
|---|---|
| Node.js | 20.19.0 or newer |
| pnpm | 11.5.3 through Corepack |
| Git | Clone and contribution workflow |
| Android Studio | Android SDK, platform tools, and an emulator |
| Java | Version supported by the installed Expo/Android toolchain |
| macOS + Xcode | Required only for local iOS builds |
| Provider accounts | Privy, Supabase, Cloudflare/Birdeye, and a Solana RPC provider |

Expo SDK 56 targets React Native 0.85 and React 19.2. Use the exact
[Expo SDK 56 documentation](https://docs.expo.dev/versions/v56.0.0/) when
changing native modules or build configuration.

## Quick Start: Android Emulator

Use this ordered path for a fresh clone. It builds a native development client;
OAuth will not work correctly in Expo Go.

1. Clone the repository, enable Corepack, and install the locked dependencies:

   ```powershell
   git clone https://github.com/YOUR_ACCOUNT/moontradr-public.git
   cd moontradr-public
   corepack enable
   corepack prepare pnpm@11.5.3 --activate
   pnpm install --frozen-lockfile
   ```

2. Copy `.env.example` to `.env` and complete the required public client
   configuration below. The template alone is not enough to sign in or load the
   full app.
3. Create and start an Android Studio emulator, then verify it is visible:

   ```powershell
   adb devices
   ```

4. Run the static check and build/install the native client:

   ```powershell
   pnpm typecheck
   pnpm android
   ```

5. Leave that Metro process running. Open the installed **MoonTradr Public**
   app and complete the OAuth test described in
   [docs/android-development.md](docs/android-development.md).

The activity feed is intentionally unavailable until a verified Privy/backend
identity bridge and matching Supabase RLS policies are deployed. That is the
expected secure baseline, not a local setup failure.

## Credentials and Environment Setup

### 1. Create the local environment file

PowerShell:

```powershell
Copy-Item .env.example .env
```

Bash/zsh:

```bash
cp .env.example .env
```

Never commit `.env`. Every `EXPO_PUBLIC_*` value is substituted into the client
bundle and should be treated as discoverable.

| Variable | Required | How to obtain it |
|---|:---:|---|
| `EXPO_PUBLIC_PRIVY_APP_ID` | Yes | Privy dashboard application settings |
| `EXPO_PUBLIC_PRIVY_CLIENT_ID` | Yes | Privy dashboard client configuration |
| `EXPO_PUBLIC_SUPABASE_URL` | Yes | Supabase project API settings |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable/anon client key, never service role |
| `EXPO_PUBLIC_SOLANA_NETWORK` | Yes | Use `devnet` for safe setup or `mainnet-beta` deliberately |
| `EXPO_PUBLIC_ALCHEMY_RPC_URL` | Mainnet: yes | Restricted Alchemy or compatible Solana RPC endpoint |
| `EXPO_PUBLIC_BIRDEYE_WORKER_URL` | Yes | Deployed Worker URL, not the Birdeye URL/key |
| `EXPO_PUBLIC_JUPITER_API_KEY` | No | Leave blank unless the selected Jupiter access plan requires it |

### 2. Configure Privy

1. Create a Privy application and enable Google login.
2. Add a React Native/Expo client and copy its app/client identifiers into
   `.env`.
3. Register this public copy's native identity:
   - scheme: `moontradr-public`;
   - Android package: `com.maharudra.moontradr.public`;
   - iOS bundle identifier: `com.maharudra.moontradr.public`.
4. Add the callback URL emitted by the MoonTradr development build to the Privy
   allowlist.
5. Use a development build for OAuth. Expo Go does not provide MoonTradr's
   stable native scheme and native modules.

The identifiers above are public identifiers, not credentials. A fork that
links to a different app must create its own Privy client and allowlists.

### 3. Configure Supabase safely

1. Create a Supabase project.
2. Copy only the project URL and publishable/anon key into `.env`.
3. Review and run
   `supabase/migrations/20260717000000_user_activities.sql` in the Supabase SQL
   editor.

The migration intentionally enables and forces RLS without granting client
access. This is the safe baseline: direct anonymous inserts based on a supplied
wallet address are not secure. Core market and wallet reads can run, but Feed
and activity persistence require a verified Privy token/backend integration and
corresponding policies. Never solve this by placing a service-role key in Expo.

### 4. Configure and deploy the Cloudflare Birdeye Worker

MoonTradr deliberately routes Birdeye traffic through a Cloudflare Worker. The
mobile app receives only the Worker URL; the private Birdeye API key is stored
as a Cloudflare Worker Secret and must never appear in `.env`, GitHub Variables,
EAS public variables, commits, screenshots, or build logs.

#### Create the Worker account resources

1. Create or sign in to a Cloudflare account and enable **Workers & Pages**.
2. Create a Birdeye API key in the Birdeye dashboard. Keep the value in your
   password manager; it is a server secret.
3. From the repository root, authenticate Wrangler and confirm the intended
   Cloudflare account:

   ```bash
   cd workers/birdeye-proxy
   pnpm dlx wrangler login
   pnpm dlx wrangler whoami
   ```

4. Review `wrangler.jsonc`. The Worker name is
   `moontradr-public-birdeye-proxy`; rename it only if you intentionally operate a
   separate Cloudflare deployment.

#### Run the Worker locally without committing a key

Create the ignored file `workers/birdeye-proxy/.dev.vars` locally. Do not add it
to Git.

```text
BIRDEYE_API_KEY=replace_with_your_birdeye_key
# Optional; needed only for Expo Web/browser requests.
ALLOWED_ORIGINS=http://localhost:8081
```

Start the local Worker:

```bash
cd workers/birdeye-proxy
pnpm dlx wrangler dev --config wrangler.jsonc
```

In a second terminal, verify the health endpoint. Wrangler prints the local URL;
use that exact URL below.

```bash
curl http://localhost:8787/health
```

Expected response:

```json
{"ok":true,"service":"moontradr-public-birdeye-proxy"}
```

Set `EXPO_PUBLIC_BIRDEYE_WORKER_URL` in the root `.env` to the local URL while
testing. Restart Metro with `pnpm start:clear` after changing `.env`.

For the standard Android Studio emulator, use `10.0.2.2` instead of `localhost`
to reach a Worker running on the development machine:

```dotenv
EXPO_PUBLIC_BIRDEYE_WORKER_URL=http://10.0.2.2:8787
```

`10.0.2.2` is the emulator alias for the host machine's loopback interface.
For a physical device, deploy the Worker or use a deliberately secured,
reachable development URL; do not expose a local Worker publicly without rate
limits and key restrictions.

#### Deploy the production Worker and its secret

First deploy the Worker code, then store the upstream key with Cloudflare:

```bash
cd workers/birdeye-proxy
pnpm dlx wrangler deploy --config wrangler.jsonc
pnpm dlx wrangler secret put BIRDEYE_API_KEY --config wrangler.jsonc
```

When prompted, paste the Birdeye key directly into the terminal. Wrangler sends
it to Cloudflare's secret store; it does not write the value into
`wrangler.jsonc` or this repository. The secret update deploys a new Worker
version.

For Expo Web, set `ALLOWED_ORIGINS` in the Cloudflare dashboard:

1. Open **Workers & Pages -> moontradr-public-birdeye-proxy -> Settings -> Variables
   and Secrets**.
2. Add a **text variable** named `ALLOWED_ORIGINS`.
3. Set it to the exact comma-separated browser origins, for example
   `http://localhost:8081,https://your-web-domain.example`.
4. Save and deploy the new version.

Native Android/iOS requests normally have no browser Origin header. CORS is not
authentication: add Cloudflare rate limiting for `/defi/*`, keep the Worker path
allowlist intact, and restrict/rotate the Birdeye key in its provider dashboard.

Copy the production `https://moontradr-public-birdeye-proxy.<subdomain>.workers.dev`
URL printed by Wrangler into the root `.env`:

```dotenv
EXPO_PUBLIC_BIRDEYE_WORKER_URL=https://moontradr-public-birdeye-proxy.your-subdomain.workers.dev
```

Then verify it and restart the app:

```bash
curl https://moontradr-public-birdeye-proxy.your-subdomain.workers.dev/health
pnpm start:clear
```

#### Rotate or revoke the Birdeye key

Create a replacement key at Birdeye first, then overwrite the Worker Secret with
the same command below. Confirm the health endpoint and market feed before
revoking the old upstream key.

```bash
pnpm dlx wrangler secret put BIRDEYE_API_KEY --config workers/birdeye-proxy/wrangler.jsonc
```

Do not put `BIRDEYE_API_KEY` in the mobile app, `EXPO_PUBLIC_*`, GitHub Actions
Variables, EAS public variables, or `.env.example`.

### 5. Configure Solana RPC and Jupiter

- Begin with `EXPO_PUBLIC_SOLANA_NETWORK=devnet`.
- Use a restricted devnet RPC URL while validating login, portfolio, and faucet
  flows.
- Mainnet requires an explicit RPC URL; MoonTradr refuses an implicit public
  mainnet fallback.
- Assume a compiled RPC URL or Jupiter key is public. Apply quotas and provider
  restrictions, or proxy access if confidentiality is required.
- Do not fund a mainnet wallet until all network labels, callbacks, quote paths,
  and signing behavior have been manually verified.

## Install and Run

For the complete Windows emulator, native OAuth, and EAS APK workflow, see
[docs/android-development.md](docs/android-development.md).

### Clone and install

```bash
git clone https://github.com/YOUR_ACCOUNT/moontradr-public.git
cd moontradr-public
corepack enable
corepack prepare pnpm@11.5.3 --activate
pnpm install --frozen-lockfile
pnpm typecheck
```

### Android development build

1. Install Android Studio, an SDK, platform tools, and an emulator.
2. Start the emulator and confirm it appears in `adb devices`.
3. Ensure `.env` contains the required public client configuration.
4. Build, install, and start Metro:

   ```bash
   pnpm android
   ```

After the native development build exists, Metro can be started separately:

```bash
pnpm start
```

If Metro or environment substitution becomes stale:

```bash
pnpm start:clear
```

Only run one Metro server for the project at a time.

### iOS

Local iOS builds require macOS, Xcode, accepted Xcode licenses, CocoaPods, and a
configured simulator or device:

```bash
pnpm ios
```

Windows and Linux cannot run a local Xcode build. Use EAS Build for remote iOS
artifacts after Apple signing is configured.

### Web

```bash
pnpm web
```

Web support is secondary to native. Add the web origin to Privy and the
Worker's `ALLOWED_ORIGINS`, and expect native wallet/auth behavior to differ.

## Build and Deploy

### Local Android development build

Use a local native build while developing authentication, wallet, and Worker
integration:

```bash
pnpm typecheck
pnpm android
```

`pnpm android` generates/uses the local Android project, installs the MoonTradr
development build on the active emulator/device, and starts Metro. Change public
environment values only while Metro is stopped, then restart with
`pnpm start:clear`.

### EAS Preview APK

The `preview` profile in `eas.json` creates an internal-distribution APK.

```bash
pnpm dlx eas-cli@20.0.0 login
pnpm dlx eas-cli@20.0.0 whoami
pnpm dlx eas-cli@20.0.0 build --platform android --profile preview
```

Before an EAS build, configure the public runtime values listed in the
environment table in the EAS **preview** environment. A local `.env` is ignored
by Git and is not automatically available to EAS. Create the `preview` values
in the EAS dashboard or with `eas env:create`; every `EXPO_PUBLIC_*` value is
embedded in the resulting APK. Do not add a Birdeye upstream key, Supabase
service-role key, or signing credential there.

This public copy intentionally has no EAS project ID. Run `eas init` in your
own Expo account before creating a remote build. Run it in a fork or branch you
own: it may write that account's EAS project metadata into app configuration,
which must not be contributed back to this shared public source tree.

The manual **Android APK** workflow performs the same remote build and stores
the APK as a 14-day GitHub artifact. **Deploy to Appetize** can then upload the
latest successful artifact.

### GitHub Actions APK build

Prefer repository **Variables** for the `EXPO_PUBLIC_*` values listed above.
The workflows retain a Secrets fallback for the current configuration.

| Actions secret | Purpose |
|---|---|
| `EXPO_TOKEN` | Expo access token for EAS authentication |
| `APPETIZE_API_TOKEN` | Optional Appetize deployment authentication |

Configure the following as GitHub **Variables**; they are public client
configuration and will be embedded in the APK:

| Variable | Required |
|---|:---:|
| `EXPO_PUBLIC_PRIVY_APP_ID` | Yes |
| `EXPO_PUBLIC_PRIVY_CLIENT_ID` | Yes |
| `EXPO_PUBLIC_SUPABASE_URL` | Yes |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes |
| `EXPO_PUBLIC_SOLANA_NETWORK` | Yes |
| `EXPO_PUBLIC_ALCHEMY_RPC_URL` | Yes |
| `EXPO_PUBLIC_BIRDEYE_WORKER_URL` | Yes |
| `EXPO_PUBLIC_JUPITER_API_KEY` | No |

Run a managed APK build:

1. Open **Actions -> Android APK -> Run workflow** and select the intended
   branch.
2. The workflow validates configuration, runs TypeScript, synchronizes the
   public configuration to the EAS `preview` environment, waits for EAS, and
   uploads `moontradr-android-apk` for 14 days.
3. Download the artifact from the completed run, or open **Actions -> Deploy to
   Appetize -> Run workflow**, choose `latest-artifact`, and run it after adding
   the Appetize secret.

The workflow uses Variables first and retains an Actions Secrets fallback for
the existing repository configuration. Never place a Birdeye upstream key,
Supabase service-role key, wallet key, or signing credential in either location.

GitHub encrypts Actions secret values and does not reveal them again after they
are saved. Changing repository visibility does not print those values, but an
unsafe workflow or dependency could still exfiltrate them. Delete an unused
secret under **Settings → Secrets and variables → Actions**, or with:

```bash
gh secret delete SECRET_NAME --repo YOUR_ACCOUNT/moontradr-public
```

Remove or replace workflow references before deleting a required secret.

## Validation

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm dlx expo-doctor
pnpm dlx wrangler deploy --dry-run --config workers/birdeye-proxy/wrangler.jsonc
```

Manual checks should cover:

- signed-out splash and Privy login;
- trending refresh, token search, details, OHLCV, and provider failure states;
- empty and funded wallet portfolio behavior;
- explicit devnet/mainnet labels and mismatch rejection;
- quote-before-sign behavior and transaction confirmation handling;
- Worker health, endpoint rejection, and missing-secret behavior; and
- RLS failures that remain honest instead of showing fabricated activity.

## Troubleshooting

| Symptom | Likely cause | Resolution |
|---|---|---|
| Privy says redirect scheme is not allowed | Callback/native identity missing in Privy | Add the development build's callback plus current package/bundle IDs |
| Google login stalls or Expo Go fails | Native development client is missing | Run `pnpm android` or use an EAS development/preview build |
| `Missing EXPO_PUBLIC_*` error | `.env` is absent, malformed, or Metro is stale | Copy `.env.example`, fill values, then run `pnpm start:clear` |
| Birdeye returns 403 | Browser origin is not allowed | Set Worker `ALLOWED_ORIGINS`; do not use `*` as a credential substitute |
| Birdeye returns 400 | Endpoint/query is outside MoonTradr's allowlist | Check client/Worker versions and the four documented routes |
| Market service returns 503 | Worker secret is absent | Run `wrangler secret put BIRDEYE_API_KEY` and redeploy |
| Mainnet portfolio fails | No explicit restricted mainnet RPC | Configure `EXPO_PUBLIC_ALCHEMY_RPC_URL` for mainnet |
| Devnet trade is unavailable | Birdeye tokens are mainnet assets | Expected safety behavior; do not force cross-network routing |
| Activity cannot load or save | Fail-closed RLS has no verified identity policy | Implement Privy verification at a trusted backend before enabling policies |
| Android native dependency error | Native project/build is stale | Re-run `pnpm android`; use `pnpm start:clear` for Metro-only issues |
| EAS reports project access denied | No project has been initialized for this copy | Authenticate with your Expo account and run `eas init` |

For OAuth issues, confirm that the provider allowlist matches this copy's
scheme and native identifiers, then rebuild the native development client after
changing native configuration.

## Security Principles

- No provider key that must remain private belongs in `EXPO_PUBLIC_*`.
- No wallet private key, mnemonic, signing secret, service-role key, or
  production credential belongs in this repository.
- Market rows and charts use provider data or an explicit empty/error state.
- Buy/sell activity requires a confirmed transaction signature.
- Network mismatch stops before signing.
- Supabase authorization must derive identity from verified server-side claims,
  not a wallet string chosen by the caller.
- Worker allowlists reduce attack surface; provider quotas and rate limits still
  matter.

Review [SECURITY.md](SECURITY.md) and the
[public repository checklist](docs/security-hardening.md) before changing
repository visibility.

## Known Limitations

- The product is experimental and unaudited.
- Mainnet trading can incur real loss and has not been represented as production
  ready.
- Activity persistence remains fail-closed until a verified Privy/backend
  integration is deployed.
- SOL send signing, fiat funding, fiat withdrawal, rewards, notifications,
  username claims, and token launch execution are incomplete or disabled.
- Birdeye availability, quota, and plan capabilities affect market features.
- Browser support is secondary to Android/iOS development builds.

## Contributing

Forks and focused pull requests are welcome under
[CONTRIBUTING.md](CONTRIBUTING.md). If MoonTradr is useful to you, consider
giving the repository a star—it helps others discover the project and its
engineering approach.

For vulnerabilities, use [SECURITY.md](SECURITY.md), not a public issue.

## License

Copyright © 2026
[maharudraabhishek](https://github.com/maharudraabhishek).

MoonTradr is open-source software licensed under the
[GNU Affero General Public License v3.0 only](LICENSE) (`AGPL-3.0-only`). If
you convey a modified version, or operate a modified version for users over a
network, the AGPL can require you to make the corresponding source available to
those users. A separate commercial license under alternative proprietary terms
may be available; see [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md). A request
for commercial terms does not itself grant permission.
Third-party packages retain their own licenses as summarized in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
