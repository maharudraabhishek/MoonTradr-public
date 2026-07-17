/**
 * ThemeContext.tsx — Theme provider and consumer hook.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This file owns exactly one concern: making the active theme available
 * to the entire component tree via React Context.
 *
 * SOLID: Dependency Inversion Principle (DIP)
 * Components depend on useTheme() — an abstraction — not on NativeWind's
 * useColorScheme directly. If NativeWind changes its API, we fix it here
 * only. Every component stays untouched.
 *
 * OOP: Encapsulation
 * The mapping of colorScheme → ThemeColors is private to this file.
 * Consumers call useTheme() and get { colors, isDark, toggleColorScheme }.
 * They never know how that mapping works.
 *
 * CONCEPT CONNECTION (React Context):
 * Context solves "prop drilling" — passing data through many layers of
 * components that don't need it, just to reach one that does.
 * ThemeContext makes colors available to ANY component in the tree with
 * one hook call, no props needed. It's React's built-in dependency
 * injection system.
 */

import React, {
  createContext,
  useContext,
  useMemo,
  useEffect,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'nativewind';
import { darkColors, lightColors, type ThemeColors, type ColorScheme } from './colors';

// ─── Context shape ────────────────────────────────────────────────────────────

/**
 * ThemeContextValue — Everything a consumer gets from useTheme().
 *
 * WHY expose toggleColorScheme AND setColorScheme:
 * Toggle is for a simple on/off switch (settings screen).
 * setColorScheme('system') lets the user revert to following the OS —
 * a UX expectation users have from iOS/Android system apps.
 */
interface ThemeContextValue {
  colorScheme:       ColorScheme;
  colors:            ThemeColors;
  isDark:            boolean;
  toggleColorScheme: () => void;
  setColorScheme:    (scheme: 'light' | 'dark' | 'system') => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// ─── Provider ────────────────────────────────────────────────────────────────

/**
 * ThemeProvider — Wraps the app root and makes theme data available
 * to the entire component tree.
 *
 * WHY useColorScheme from 'nativewind' (not 'react-native'):
 * React Native's built-in useColorScheme is READ-ONLY — it reflects the
 * system setting but you can't programmatically change it. NativeWind's
 * version adds setColorScheme() and toggleColorScheme(), which also
 * update the dark: class evaluation globally — the two stay in sync.
 *
 * WHY useMemo on the context value:
 * Without useMemo, a new object is created on every render of ThemeProvider,
 * causing EVERY consumer (every component using useTheme) to re-render,
 * even if colorScheme didn't change. useMemo returns the same object
 * reference until colorScheme actually changes.
 */
export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { colorScheme, setColorScheme, toggleColorScheme } = useColorScheme();

  /**
   * Sync NativeWind to system preference on every app mount.
   *
   * WHY this is needed:
   * NativeWind v4 stores its color scheme preference in module-level state.
   * During development, hot reloads can leave NativeWind stuck on a
   * previously set value ('light' or 'dark') even if the OS preference
   * changed. Calling setColorScheme('system') on mount resets it to
   * track the OS — which is the correct default for a production app.
   *
   * 'system' tells NativeWind: "always mirror whatever the OS reports
   * via Appearance.getColorScheme()". This is the source of truth.
   */
  useEffect(() => {
    setColorScheme('system');
  }, []); // empty deps = run once on mount only

  /**
   * Resolve the current theme.
   * Falls back to dark if colorScheme is undefined (system preference
   * not yet read — extremely brief, only on first render).
   * We default to dark because MoonTradr is a trading app — dark is
   * the dominant preference in the crypto/finance space.
   */
  const resolvedScheme: ColorScheme = colorScheme === 'light' ? 'light' : 'dark';
  const isDark = resolvedScheme === 'dark';
  const colors = isDark ? darkColors : lightColors;

  const value = useMemo<ThemeContextValue>(
    () => ({
      colorScheme: resolvedScheme,
      colors,
      isDark,
      toggleColorScheme,
      setColorScheme,
    }),
    [resolvedScheme, colors, isDark, toggleColorScheme, setColorScheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

// ─── Consumer hook ────────────────────────────────────────────────────────────

/**
 * useTheme — The single way any component accesses the active theme.
 *
 * WHY throw if used outside ThemeProvider:
 * A silent null return would give components wrong colors with no
 * indication of what went wrong. An explicit error with a clear message
 * pinpoints the problem immediately during development.
 *
 * Usage:
 *   const { colors, isDark, toggleColorScheme } = useTheme();
 */
export const useTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error(
      '[MoonTradr] useTheme() called outside <ThemeProvider>. ' +
      'Wrap your app root with <ThemeProvider> in App.tsx.',
    );
  }
  return ctx;
};