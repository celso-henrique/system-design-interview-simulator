<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# System Design Interview Simulator

Local-only Next.js app (binds `127.0.0.1:3210`). Server code lives in `src/lib`; route handlers in `src/app/api`.

## Commands

- `npm run typecheck`, `npm run lint`: static checks.
- `npm test`: vitest unit tests (`src/**/*.test.ts`).
- `npm run test:e2e`: Playwright against `SDIS_FAKE_LLM=1` (fake provider) and a temp `SDIS_DATA_DIR`.

## Invariants

- Secrets (API keys, ChatGPT tokens) live only in `<dataDir>/credentials.json` (0600) and never reach client code or API responses.
- Claude and Gemini subscriptions are reached only by spawning the user's installed CLIs; never read or store their credentials.
- The interviewer prompt (`src/lib/interview/prompts.ts`) must never give solutions or evaluate during the interview.
- Only use study-material URLs from `src/lib/resources/catalog.ts`.
