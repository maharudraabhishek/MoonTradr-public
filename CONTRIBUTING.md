# Contributing to MoonTradr

Thanks for helping improve MoonTradr. Fork the repository, create a focused
branch from `main`, and follow the setup instructions in [README.md](README.md).

## Development workflow

1. Keep credentials in `.env` or a provider secret store; never commit them.
2. Make one coherent change and preserve existing behavior outside its scope.
3. Run `pnpm install --frozen-lockfile` and `pnpm typecheck`.
4. Manually test affected Android/native flows when UI, auth, wallet, or
   network code changes.
5. Open a pull request that explains motivation, behavior, validation, and any
   security, migration, or third-party licensing considerations.

## Project standards

- Use real provider data or an honest empty/unavailable state; do not fabricate
  market prices, transactions, signatures, balances, or activity.
- Never log tokens, signed payloads, complete private credentials, or sensitive
  provider responses.
- Keep network-specific behavior explicit. Do not route mainnet assets through
  devnet or imply that a draft action completed on-chain.
- Keep accessibility labels and error states meaningful.
- Update documentation when environment variables, APIs, workflows, or setup
  steps change.

## Licensing and sign-off

Contributions are submitted under [`AGPL-3.0-only`](LICENSE). By submitting a
contribution, you represent that you have the right to do so and license your
contribution under that license. You retain authorship rights provided by law.
Do not include third-party code or assets unless their license is compatible
and required attribution is included.

Sign every commit with the Developer Certificate of Origin (DCO):

```bash
git commit -s -m "Describe the change"
```

The `-s` flag adds `Signed-off-by` and records your certification under the
[official Developer Certificate of Origin, Version 1.1](https://developercertificate.org/).
It is a provenance attestation; it is not a contributor license agreement or a
copyright assignment.

The project may offer separately negotiated commercial terms only for material
whose copyright holders have expressly authorized that arrangement. AGPL-only
contributions do not, by themselves, give maintainers the right to relicense
them commercially. Before accepting outside contributions intended for the
commercial licensing program, maintainers should obtain explicit contributor
consent through a lightweight CLA or equivalent written agreement; the DCO
alone is not sufficient for that purpose.

For confidential security issues, follow [SECURITY.md](SECURITY.md) instead of
opening a public pull request or issue.
