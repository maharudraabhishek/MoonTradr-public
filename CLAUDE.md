# Repository Instructions

Before changing application code, read the relevant exact-version Expo SDK 56
documentation at <https://docs.expo.dev/versions/v56.0.0/>.

After each completed task, add the newest entry to the top of `status.md`.
After each completed implementation or documentation block, record durable
knowledge at the top of `kb.md`.

When a change touches main application code, add a concise dated entry file to
`CHANGELOG/`. Main code is `App.tsx`, `components/`, `screens/`, `hooks/`,
`services/`, `navigation/`, `theme/`, `types/`, and runtime code under
`workers/` or `supabase/`. Do not add changelog entries for documentation-only,
CI-only, or local-tooling changes.
