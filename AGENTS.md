# Repository Instructions

## Expo SDK

Before changing application code, read the exact versioned Expo SDK 56
documentation at <https://docs.expo.dev/versions/v56.0.0/> relevant to the
change.

## Project Memory

After every completed task, add the newest entry at the top of `status.md`.
After every completed implementation or documentation block, record durable
decisions and production lessons at the top of `kb.md`.

## Changelog

After every change that touches main application code, add a concise dated entry
file to `CHANGELOG/`. Main application code includes `App.tsx`, `components/`,
`screens/`, `hooks/`, `services/`, `navigation/`, `theme/`, `types/`, and
runtime code under `workers/` or `supabase/`. Documentation-only, CI-only, and
local-tooling changes do not need a changelog entry.
