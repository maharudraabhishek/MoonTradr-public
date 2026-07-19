# Security Policy

## Supported versions

Security fixes are considered for the current `main` branch only. Preview
builds, forks, and archived releases may not receive fixes.

## Report a vulnerability privately

Do not open a public issue, discussion, or pull request for a suspected
vulnerability. Use this repository's GitHub **Security** tab and select
**Report a vulnerability** to send a private report to the maintainers. This
GitHub feature must be enabled in repository settings before reporters can use
it; maintainers should enable it before public release.

Include a clear description, affected component/version, reproduction steps,
impact, and a minimal proof of concept. Do not include production secrets,
seed phrases, private keys, signed transactions, full access tokens, complete
wallet addresses tied to people, or unredacted customer/provider data.

Maintainers will acknowledge reports, assess impact, coordinate a fix, and
disclose details only after users have had a reasonable opportunity to update.
Please do not publicly disclose a vulnerability before coordination.

## Sensitive data rules

- Never commit `.env` files, Cloudflare Worker `.dev.vars`, signing files,
  provider tokens, service-role keys, mnemonics, or private keys.
- Treat every `EXPO_PUBLIC_*` value as discoverable from the mobile bundle.
  It must never contain a server-only credential.
- Keep Birdeye credentials in the Worker secret store and Supabase service-role
  credentials outside the client and repository.
- Redact screenshots, logs, and reproduction steps before sharing them.

For operational hardening guidance, see
[docs/security-hardening.md](docs/security-hardening.md).
