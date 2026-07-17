# Public Repository Checklist

This is a source-publication checklist only. It is not a production deployment
or infrastructure-hardening runbook.

## Safe to Commit

- Application source, public documentation, and public app identifiers.
- `.env.example` with unmistakable placeholder values.
- GitHub Actions workflow definitions that reference secret *names* only.
- Public client configuration only when it is intentionally safe to extract from
  a compiled app.

## Never Commit

- `.env` files, Worker `.dev.vars`, private keys, mnemonics, certificates, or
  native signing material.
- Provider tokens, Expo access tokens, service-role credentials, OAuth codes,
  sessions, or personal account data.
- Build artifacts, local caches, logs, tool metadata, or copied Git history.
- Screenshots containing personal information, wallet/account linkage, or image
  metadata that reveals device details or timestamps.

## Public-Service Boundaries

- `EXPO_PUBLIC_*` values are readable from the app. They are configuration, not
  secrets.
- Supabase client code may use only the publishable/anon key. Keep service-role
  credentials out of the repository and mobile bundle.
- `BIRDEYE_API_KEY` belongs only in the Cloudflare Worker secret store. The
  repository may contain the Worker source and its public URL placeholder, not
  the upstream key.

## Before Changing Visibility

1. Run `git add -n .` and verify the proposed commit contains only expected
   source files.
2. Confirm ignored local files such as `.env`, `node_modules`, `.expo`, and
   Worker `.dev.vars` are not staged.
3. Scan staged text and assets for credentials, private identifiers, and image
   metadata.
4. Start a fresh public Git history if the copy came from a private repository.

If a credential is ever exposed, revoke and rotate it at the provider first,
then remove it from the repository history before publishing again.
