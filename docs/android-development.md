# Android Development Guide

This guide covers local Android development, Expo development builds, Privy
OAuth testing, and APK builds for the public MoonTradr copy. It documents the
workflow only; it does not define application, authentication, or trading
behavior.

## Public App Identity

This repository has an independent native identity. Configure any OAuth provider
or backend allowlist for this copy, rather than reusing another deployment's
settings.

| Setting | Value |
| --- | --- |
| Expo scheme | `moontradr-public` |
| Android package | `com.maharudra.moontradr.public` |
| iOS bundle identifier | `com.maharudra.moontradr.public` |

Expo Linking uses the scheme declared in `app.json` for development and
production builds. Expo Go development URLs are not stable or predictable
enough for an authorization callback, so test OAuth in an installed development
build instead. A root callback may be represented as
`moontradr-public:///`; register the exact callback URL emitted by the running
app with your OAuth provider.

## Prerequisites

1. Install Node.js 20.19 or later, Corepack, Android Studio, an Android SDK, and
   Android platform-tools.
2. Create and start an Android emulator, then verify that `adb devices` lists
   it.
3. Create a local `.env` from `.env.example` and supply your own public client
   configuration. Never add server secrets, private keys, or service-role keys.
4. Install dependencies from the repository root:

   ```powershell
   corepack enable
   pnpm install --frozen-lockfile
   ```

## Build and Run a Native Development Client

Use one Metro server per project. The normal Windows flow builds the native app,
installs it on the selected emulator/device, and starts Metro:

```powershell
pnpm android
```

If the native client is already installed and Metro is not running, start only
the bundler:

```powershell
pnpm start
```

Clear the Metro cache after changing JavaScript environment values:

```powershell
pnpm start:clear
```

Do not start a second Metro process while `pnpm android` is already running.

## Rebuild After Native Configuration Changes

Changes to `app.json` native settings, including the scheme, Android package,
or config plugins, require a new native development build. Remove the stale
emulator app and rebuild it:

```powershell
adb uninstall com.maharudra.moontradr.public
pnpm android
```

An uninstall failure is harmless when the app was not installed. If `adb` is not
available in the current PowerShell session, add Android platform-tools first:

```powershell
$env:Path += ";$env:LOCALAPPDATA\Android\Sdk\platform-tools"
adb uninstall com.maharudra.moontradr.public
pnpm android
```

## Privy OAuth Test

Before testing, configure your own Privy mobile client with the public Android
package and the callback URL produced by this development build. Do not reuse a
private app/client ID or allowlist.

1. Start exactly one Metro process and open the installed MoonTradr Public app.
2. Confirm the signed-out login screen is shown.
3. Start Google sign-in and complete consent.
4. Confirm the browser returns to the installed app, not Expo Go.
5. Confirm the authenticated app state loads, then sign out and confirm the
   login screen returns.

If the browser does not return to the app, rebuild the native client and verify
that the provider allowlist matches the current scheme and Android package. Do
not paste app IDs, OAuth codes, access tokens, sessions, or complete wallet
addresses into logs or issues.

## Build an APK with EAS

`eas.json` contains a `preview` profile that produces an installable Android
APK. Before the first remote build, initialize this copy in your own Expo
account and configure only the public client values required by the app:

```powershell
pnpm dlx eas-cli@20.0.0 login
pnpm dlx eas-cli@20.0.0 init
pnpm dlx eas-cli@20.0.0 build --platform android --profile preview
```

After a successful cloud build, install the downloaded APK on an emulator or
physical device:

```powershell
adb install path\to\MoonTradr-public-preview.apk
```

Use `adb install -r` only when you intentionally want to replace an existing
build with the same package identity.

To install the latest successful EAS Android build on a connected emulator,
use:

```powershell
pnpm dlx eas-cli@20.0.0 build:run --platform android --latest
```

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Browser does not return after sign-in | Use the installed native development build, then verify the provider allowlist uses this copy's scheme and Android package. |
| OAuth callback begins with `exp://` | The app is running in Expo Go. Rebuild and open the native development client. |
| Native change has no effect | Uninstall `com.maharudra.moontradr.public`, rebuild with `pnpm android`, and restart Metro. |
| App cannot initialize its providers | Confirm the emulator has network access and your local `.env` has the required public client configuration. Do not log its values. |
| PowerShell cannot find `adb` | Add Android platform-tools to `PATH` for the active terminal, as shown above. |

## Validation

Run the TypeScript check after installing dependencies:

```powershell
pnpm typecheck
```

If a PowerShell execution policy blocks the pnpm shim, use the direct Windows
binary:

```powershell
cmd.exe /c node_modules\.bin\tsc.CMD --noEmit
```

## References

- [Expo SDK 56 Linking](https://docs.expo.dev/versions/v56.0.0/sdk/linking/)
- [Expo SDK 56 WebBrowser](https://docs.expo.dev/versions/v56.0.0/sdk/webbrowser/)
- [Expo Android APK builds](https://docs.expo.dev/build-reference/apk/)
- [EAS CLI reference](https://docs.expo.dev/eas/cli/)
