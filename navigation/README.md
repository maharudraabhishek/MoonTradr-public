# Navigation

MoonTradr uses Privy auth state to switch between the signed-out auth stack and
the signed-in app stack.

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

## Route Ownership

- `AuthStack` contains `Splash` and `Login`. Splash is the first signed-out
  screen and navigates to Login from its green sign-in CTA. Login starts real
  Privy Google OAuth and does not navigate across the auth boundary manually.
- `AppTabs` contains `Home`, `Feed`, `Search`, and `Account`.
- `TokenDetails` is a stack screen above tabs so Home and Search can push a
  selected real Birdeye token.
- `LaunchMemecoin` is a stack screen opened from the TokenDetails rocket icon.
  It is a draft launch form only; it does not mint tokens or fake launch
  payments.
- `Menu` is a stack screen opened from Account. Menu owns real Privy sign out.

## Tab Truthfulness

The four tabs map to real or honestly empty surfaces:

- `Home` shows live Birdeye trending token data.
- `Feed` shows Supabase `user_activities` for the connected wallet, or an
  empty state if none exist.
- `Search` filters the real Birdeye-loaded token list by name/symbol.
- `Account` shows real Privy wallet identity, Solana RPC holdings, Supabase
  activity, and disabled rewards/launches where no backend exists.

Unsupported product concepts are not represented as fake routes. The
Block 5.8 wallet routes now live above tabs so Account and TokenDetails can
enter real wallet flows without adding fake tab destinations.

```txt
[Account Floating Wallet Button]
        |
        v
[Wallet Action Overlay]
        |
        +--> Receive -----> [WalletReceive]
        |
        +--> Deposit -----> [WalletDepositNetwork]
        |                      |
        |                      v
        |                 [WalletDepositToken]
        |                      |
        |                      v
        |                 [WalletDepositAmount]
        |                      |
        |                      v
        |              [request devnet SOL + confirm]
        |
        +--> Send --------> [WalletSendToken]
        |                      |
        |                      v
        |                 [WalletSendAmount]
        |                      |
        |                      v
        |              [sign + broadcast + confirm]
        |
        +--> Withdraw ----> [WalletWithdraw]
                               |
                               v
                           [Continue to Send]
```

Shared deposit ownership:

```txt
[FAB Deposit] ----------------------+
                                    |
                                    v
[TokenDetails Deposit/Fund CTA] --> [Shared Deposit Flow]
                                    |
                                    v
                 [Network -> Token -> Amount/Fund -> Confirm]
```

## Devnet Rule

The signed-in shell remains devnet-first. Navigation changes do not switch the
app to mainnet, do not fake trades, and do not alter the Block 5 trading
services or `useSwap` ownership.

Wallet routes are devnet-only in Block 5.8:

- `WalletReceive` shows the real Privy Solana embedded wallet address.
- `WalletDepositNetwork`, `WalletDepositToken`, and `WalletDepositAmount`
  implement the shared devnet SOL funding flow used by both FAB Deposit and
  TokenDetails Deposit.
- `WalletSendToken` and `WalletSendAmount` support native SOL only, validate
  addresses and balance, sign with Privy, broadcast through Solana RPC, and
  show success only after finality.
- `WalletWithdraw` is an honest crypto-send explanation and routes to Send;
  fiat/bank withdrawal remains disabled.
