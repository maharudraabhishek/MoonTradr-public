<!-- SOLID: Single Responsibility Principle - asset docs define usage boundaries only. -->
# Assets

## Runtime Brand Assets

- `assets/moontradr-splash.png` is the full-bleed artwork behind the signed-out
  `SplashScreen`. Product copy and controls are rendered natively above it.
- `assets/moontradr-mark.png` is MoonTradr's square crescent-orbit mark. Login,
  the native Expo splash plugin, and other compact brand placements may use it.
- `assets/icon.png` and the Android icon layers are the installed-app identity.

Brand artwork must not contain competitor names, mascots, screenshots, or
embedded UI copy. Keep important splash composition away from the lower third,
where native copy and the authentication CTA are rendered.

## Product Reference Assets

The remaining screenshots document MoonTradr product flows and are not imported
at runtime. Screens must be built with native components rather than pasted
screenshot backgrounds.

## Auth Asset Flow

```txt
[moontradr-mark.png]       [moontradr-splash.png]
          |                         |
          v                         v
    [LoginScreen]             [SplashScreen]
          |                         |
          +------------+------------+
                       v
              [Privy Google OAuth]
```
