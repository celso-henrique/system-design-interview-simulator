# Contributing

Thanks for helping. Bug reports, new problems, better study material and provider fixes are all welcome.

## Setup

```bash
npm install
npx playwright install chromium   # once, for the end-to-end test
SDIS_FAKE_LLM=1 SDIS_DATA_DIR=$(mktemp -d) npm run dev
```

`SDIS_FAKE_LLM=1` adds a "Fake" provider, so you can work on the UI without an AI account. A throwaway `SDIS_DATA_DIR` keeps your real interviews and credentials out of the way.

## Before opening a pull request

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e   # when you touch the UI flow
```

- Keep pull requests focused, and update the README when you change user-facing behavior.
- Do not commit anything that contains real credentials, local paths or account details, including captured CLI output used as a test fixture.
- [AGENTS.md](AGENTS.md) describes the architecture, the invariants and how to add a problem or a provider. It applies to human contributors too.

## Reporting bugs

Open an issue with:

- your OS, Node version and browser;
- the provider and model you used;
- the steps to reproduce the bug;
- any error shown in the app.

Remove API keys and tokens from logs before pasting them. Report security issues privately, as described in [SECURITY.md](SECURITY.md).
