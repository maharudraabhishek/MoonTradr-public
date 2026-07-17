<!-- SOLID: Single Responsibility Principle - auth components render login UI only. -->
# Auth Components

`components/auth` contains visual components from the earlier signed-out
MoonTradr login experience. Block 5.7's latest Splash/Login screens now render
their screen-specific layout directly because the reference screens have very
different compositions.

These components do not call Privy, navigate, create wallets, fetch market data,
or touch trading logic.

```txt
[LoginScreen]
 |
 +-- owns Privy Google OAuth
 |
 +-- passes props
     |
     +-- [LoginHero]
     |
     +-- [AuthButton]
     |
     +-- [AuthDisclaimer]
```

## Asset Rules

- `assets/moontradr-mark.png` is used directly in the runtime login screen.
- `assets/moontradr-splash.png` is runtime artwork for `SplashScreen`.
- No App Store screenshots are rendered as fake app UI.
- No video asset is imported at runtime.

## Auth Rules

- The only rendered provider action is the real Privy Google OAuth flow.
- Apple and X are gray toast-only controls that do not authenticate.
- No Phantom or email buttons are rendered.
- Native/dev Android remains required for the stable OAuth callback.
