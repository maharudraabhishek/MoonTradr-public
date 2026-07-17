# Contributing to MoonTradr

Thanks for helping improve MoonTradr. If the project is useful, consider
starring it and working from a fork so your changes remain easy to review.

## Development Workflow

1. Fork the repository and create a focused branch from `main`.
2. Follow the setup instructions in [README.md](README.md).
3. Keep credentials in `.env` or a provider secret store; never commit them.
4. Make one coherent change and preserve existing behavior outside its scope.
5. Run:

   ```bash
   pnpm install --frozen-lockfile
   pnpm typecheck
   ```

6. Manually test affected Android/native flows when UI, auth, wallet, or network
   code changes.
7. Open a pull request explaining the motivation, behavior change, validation,
   screenshots for visual work, and any security or migration considerations.

## Project Standards

- Use real provider data or an honest empty/unavailable state; do not fabricate
  market prices, transactions, signatures, balances, or activity.
- Never log tokens, signed payloads, complete private credentials, or sensitive
  provider responses.
- Keep network-specific behavior explicit. Do not route mainnet assets through
  devnet or imply that a draft action completed on-chain.
- Keep accessibility labels and error states meaningful.
- Update documentation when environment variables, APIs, workflows, or setup
  steps change.

## Licensing of Contributions

By submitting a contribution, you represent that you have the right to submit
it and agree that it may be distributed under the repository's
[PolyForm Noncommercial License 1.0.0](LICENSE). You retain any authorship rights
provided by law. Do not include third-party code or assets unless their license
is compatible and their attribution is included.

For confidential security issues, follow [SECURITY.md](SECURITY.md) instead of
opening a public pull request or issue.

