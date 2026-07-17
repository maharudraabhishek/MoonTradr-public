# theme

Handles MoonTradr's dark/light theming system.

## Architecture

```text
[System OS preference]
        |
        v
[NativeWind useColorScheme]
        | reads system preference and allows manual override
        v
[ThemeProvider]
        | resolves colorScheme -> ThemeColors object
        v
[React Context]
        |
        v
[useTheme() in any component]
        |
        +-- colors.statusBar          -> StatusBar style prop
        +-- colors.activityIndicator  -> ActivityIndicator color prop
        +-- colors.refreshControl     -> RefreshControl tintColor prop
        +-- dark: Tailwind classes    -> all other styling handled by NativeWind
```

## Two-layer pattern

| Layer | What it handles | How |
| --- | --- | --- |
| NativeWind `dark:` classes | All `className` styling | Automatic via system preference |
| `useTheme().colors` | Native props that cannot use `className` | React Context |

## Files

| File | Role |
| --- | --- |
| `colors.ts` | Raw palette and semantic token definitions for light and dark |
| `ThemeContext.tsx` | Provider and `useTheme()` hook |
| `index.ts` | Barrel export |

## Adding a new screen

1. Import `useTheme` from `'../theme'`.
2. Use `dark:` Tailwind classes for all `className` styling.
3. Use `colors.statusBar`, `colors.activityIndicator`, etc. for native props only.
4. Never hardcode hex values in components.
