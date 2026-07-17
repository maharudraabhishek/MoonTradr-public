// SOLID: Single Responsibility Principle (SRP)
// This file ONLY configures Metro bundling for MoonTradr.
// It does not configure app screens, API calls, navigation, or styling rules.

/**
 * Metro config for MoonTradr.
 *
 * WHAT: Starts from Expo's default Metro config, then adds Privy-specific
 * package resolution fixes before NativeWind wraps the final config.
 *
 * WHY: Privy depends on packages that currently need small Metro resolver
 * overrides in React Native/Expo projects using package exports.
 *
 * HOW: This keeps the authentication setup stable before we wire Privy into
 * App.tsx in the next steps.
 */
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

/**
 * resolveRequestWithPackageExports — fixes known package-export conflicts.
 *
 * WHAT: Intercepts Metro module resolution for specific packages used by Privy.
 *
 * WHY: `isows`, `zustand`, `@noble/hashes`, and `jose` can resolve the wrong
 * export path in modern Expo/RN package-export mode.
 *
 * HOW: Metro asks this function how to resolve a module. For known problematic
 * packages, we adjust the resolver context. For everything else, we delegate
 * back to Metro's default resolver.
 *
 * OOP: Abstraction
 * Callers do not need to know these package-specific details. Metro receives
 * one resolver function, while the internal branching hides the compatibility
 * rules from the rest of the app.
 */
const resolveRequestWithPackageExports = (context, moduleName, platform) => {
  /**
   * WHAT: Disable package exports for `isows`.
   * WHY: `isows` is pulled through `viem`, and its package exports can break in Metro.
   * HOW: We clone the Metro context and turn off package exports only for this package.
   */
  if (moduleName === "isows") {
    const ctx = {
      ...context,
      unstable_enablePackageExports: false,
    };

    return ctx.resolveRequest(ctx, moduleName, platform);
  }

  /**
   * WHAT: Disable package exports for `zustand`.
   * WHY: Privy dependencies can pull `zustand@4`, whose exports can resolve incorrectly.
   * HOW: We apply the override to `zustand` and any nested `zustand/*` import.
   */
  if (moduleName.startsWith("zustand")) {
    const ctx = {
      ...context,
      unstable_enablePackageExports: false,
    };

    return ctx.resolveRequest(ctx, moduleName, platform);
  }

  /**
   * WHAT: Disable package exports for `@noble/hashes`.
   * WHY: `@noble/hashes` maps `./crypto` to `./crypto.js` for browser builds,
   * but its package exports expose `./crypto`, not `./crypto.js`. Metro warns
   * and falls back to file resolution unless exports are disabled for this
   * package.
   * HOW: We apply the override only to `@noble/hashes` imports so the rest of
   * Expo SDK 56's package-export behavior stays unchanged.
   */
  if (moduleName.startsWith("@noble/hashes")) {
    const ctx = {
      ...context,
      unstable_enablePackageExports: false,
    };

    return ctx.resolveRequest(ctx, moduleName, platform);
  }

  /**
   * WHAT: Force `jose` to use its browser-compatible export.
   * WHY: React Native does not run in a Node server environment.
   * HOW: The browser condition tells Metro to choose the safer client-side bundle.
   */
  if (moduleName === "jose") {
    const ctx = {
      ...context,
      unstable_conditionNames: ["browser"],
    };

    return ctx.resolveRequest(ctx, moduleName, platform);
  }

  /**
   * WHAT: Use Metro's default resolver for everything else.
   * WHY: We only want targeted fixes, not broad resolver behavior changes.
   * HOW: Unknown modules are delegated back to the original resolver.
   */
  return context.resolveRequest(context, moduleName, platform);
};

config.resolver.resolveRequest = resolveRequestWithPackageExports;

module.exports = withNativeWind(config, { input: "./global.css" });
