/**
 * index.ts — Barrel export for the theme module.
 *
 * WHY a barrel export:
 * Consumers write: import { useTheme } from '../theme'
 * Instead of:     import { useTheme } from '../theme/ThemeContext'
 * The internal file structure is an implementation detail — the barrel
 * hides it. Reorganising theme files later won't break any import.
 */
export { ThemeProvider, useTheme } from './ThemeContext';
export { darkColors, lightColors } from './colors';
export type { ThemeColors, ColorScheme } from './colors';