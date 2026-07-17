/**
 * colors.ts — Single source of truth for all color tokens in MoonTradr.
 *
 * SOLID: Open/Closed Principle (OCP)
 * Adding a new theme (e.g. high-contrast) means adding a new object here
 * and passing it through ThemeContext. Zero changes to any component.
 *
 * OOP: Abstraction
 * Components never reference raw hex values. They reference semantic
 * tokens: colors.accent.positive, not '#34D399'. If we ever rebrand,
 * we change this file only.
 *
 * WHY semantic tokens (not raw palette):
 * `colors.text.secondary` is meaningful — it tells you the ROLE of the
 * color. '#A3A3A3' tells you nothing. Semantic tokens make the codebase
 * self-documenting and make theme swapping a one-file change.
 */

// ─── Raw palette ─────────────────────────────────────────────────────────────
// Private to this file. Components always use semantic tokens, never palette.

const palette = {
  neutral: {
    950: '#0A0A0A',
    900: '#171717',
    800: '#262626',
    700: '#404040',
    600: '#525252',
    400: '#A3A3A3',
    200: '#E5E5E5',
    100: '#F5F5F5',
    50:  '#FAFAFA',
    0:   '#FFFFFF',
  },
  green:  { 400: '#34D399', 500: '#10B981' },
  red:    { 400: '#F87171', 500: '#EF4444' },
  purple: { 400: '#A78BFA', 600: '#7C3AED' },
} as const;

// ─── Semantic token contract ──────────────────────────────────────────────────

/**
 * ThemeColors — The interface every theme object must satisfy.
 *
 * SOLID: Interface Segregation Principle (ISP)
 * Grouped by concern (background, text, border, accent) so components
 * only destructure the group they care about.
 *
 * WHY statusBar / activityIndicator / refreshControl live here:
 * These are native props (not className). They need raw color strings
 * that NativeWind can't inject. ThemeContext provides them so
 * components still get a single source of truth.
 */
export interface ThemeColors {
  background: {
    primary:  string; // main screen background
    secondary: string; // subtle offset (e.g. section backgrounds)
    card:     string; // card / row surface
    elevated: string; // modals, bottom sheets
  };
  text: {
    primary:   string; // headings, important values
    secondary: string; // labels, captions
    muted:     string; // placeholders, disabled
    inverse:   string; // text on dark surfaces in light mode (and vice versa)
  };
  border: {
    default: string;
    strong:  string;
  };
  accent: {
    positive:   string; // green — price up
    positiveBg: string; // green badge background
    negative:   string; // red — price down
    negativeBg: string; // red badge background
    brand:      string; // MoonTradr purple
  };
  // Native-only props that don't accept className
  statusBar:        'light' | 'dark';
  activityIndicator: string;
  refreshControl:    string;
}

export type ColorScheme = 'light' | 'dark';

// ─── Theme definitions ────────────────────────────────────────────────────────

export const darkColors: ThemeColors = {
  background: {
    primary:   palette.neutral[950],
    secondary: palette.neutral[900],
    card:      palette.neutral[800],
    elevated:  palette.neutral[700],
  },
  text: {
    primary:   palette.neutral[0],
    secondary: palette.neutral[400],
    muted:     palette.neutral[600],
    inverse:   palette.neutral[950],
  },
  border: {
    default: palette.neutral[800],
    strong:  palette.neutral[700],
  },
  accent: {
    positive:   palette.green[400],
    positiveBg: 'rgba(52, 211, 153, 0.1)',
    negative:   palette.red[400],
    negativeBg: 'rgba(248, 113, 113, 0.1)',
    brand:      palette.purple[400],
  },
  statusBar:         'light',
  activityIndicator: palette.neutral[0],
  refreshControl:    palette.neutral[0],
};

export const lightColors: ThemeColors = {
  background: {
    primary:   palette.neutral[0],
    secondary: palette.neutral[50],
    card:      palette.neutral[100],
    elevated:  palette.neutral[200],
  },
  text: {
    primary:   palette.neutral[950],
    secondary: palette.neutral[600],
    muted:     palette.neutral[400],
    inverse:   palette.neutral[0],
  },
  border: {
    default: palette.neutral[200],
    strong:  palette.neutral[400],
  },
  accent: {
    positive:   palette.green[500],
    positiveBg: 'rgba(16, 185, 129, 0.1)',
    negative:   palette.red[500],
    negativeBg: 'rgba(239, 68, 68, 0.1)',
    brand:      palette.purple[600],
  },
  statusBar:         'dark',
  activityIndicator: palette.neutral[950],
  refreshControl:    palette.neutral[950],
};
