<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# System Design Interview Simulator

This is a local-only Next.js 16 app. It binds to `127.0.0.1:3210` and is meant for a single user on their own machine. The user practices system design interviews against an LLM interviewer, using a whiteboard and chat, and gets a scorecard at the end. The UI copy is in English.

## Commands

| Command | Use |
|---|---|
| `npm run typecheck`, `npm run lint` | Static checks. Run both after any change. |
| `npm test` | Vitest unit tests (`src/**/*.test.ts`). They are fast and need no network. |
| `npm run test:e2e` | One Playwright test. It builds and starts the app on port 3210 with `SDIS_FAKE_LLM=1` and a temporary `SDIS_DATA_DIR`, then walks through the setup wizard, an interview and the report. Stop anything already on port 3210 first. |
| `npm run dev` | Dev server on `127.0.0.1:3210`. |

To try the app without an AI account, run it with `SDIS_FAKE_LLM=1 SDIS_DATA_DIR=$(mktemp -d)`. This adds a "Fake" provider with canned replies. Never point experiments at the real data folder, `~/.system-design-interview-simulator`.

## Layout

- **`src/app`**: pages.
  - `setup`: the first-run wizard. `/` redirects there until `defaultProvider` is set.
  - `/`: the problem list.
  - `interview/[id]` and `interview/[id]/report`: the interview and its report.
  - `history` and `settings`.
  - All pages are client components and fetch from `/api`.
- **`src/app/api`**: route handlers.
  - `interviews/*`: create, messages (streamed), scene, end, evaluate.
  - `providers/*`: status, models, key, test.
  - `settings`.
  - `auth/*`: OAuth start, logout. OAuth callbacks live under `src/app/auth`.
- **`src/proxy.ts`** and **`src/lib/security.ts`**: the Host and Origin guard for `/api` and `/auth`.
- **`src/lib/llm`**: providers.
  - `types.ts` holds `PROVIDER_IDS` and the `LlmBackend` interface.
  - `registry.ts` lists backends and provider statuses.
  - `backends/` holds the implementations: `aisdk.ts` for every API-key provider, ChatGPT and Ollama; the `claude-code`, `gemini-cli` and `copilot` bridges; `fake`.
  - `cli/run.ts` spawns CLIs.
- **`src/lib/interview`**:
  - `engine.ts`: turn handling, hints, timeouts.
  - `prompts.ts`: interviewer and evaluator prompts.
  - `profile.ts`: roles, levels, intensity, language.
  - `timeline.ts`: time phases.
- **`src/lib/evaluation`**: `rubric.ts` (dimensions, weights, scores, hire signals), `schema.ts` (zod schema for model output) and `run.ts`.
- **`src/lib/store`**: JSON files in the data folder.
  - `paths.ts`, `settings.ts`, `sessions.ts`.
  - `credentials.ts`: secrets.
  - `fsjson.ts`: atomic writes.
- **`src/lib/problems/catalog.ts`**, **`src/lib/resources/catalog.ts`**: the problem list and the study-material list.
- Other `src/lib` modules:
  - `canvas/serialize.ts` turns the Excalidraw scene into text for the interviewer.
  - `speech/`: Web Speech API voice support.
  - `report/markdown.ts`: report export.
  - `auth/`: ChatGPT and OpenRouter OAuth with PKCE.
- **`src/components`**: `Navigation.tsx` and `canvas/Whiteboard.tsx` (Excalidraw, client-only).

## Invariants

- **Secrets.**
  - API keys and OAuth tokens live only in `<dataDir>/credentials.json` (mode `0600`).
  - They never reach client code, API responses, logs or error messages. Status responses expose at most an account email or the last 4 characters of a key.
  - Modules that touch secrets import `server-only`.
- **Request guard.** Every mutating route relies on the guard in `src/proxy.ts`. Do not add routes outside `/api` or `/auth` that change state.
- **Subscription CLIs.**
  - Claude and Gemini subscriptions are reached only by spawning the user's installed CLIs, with tools disabled and the transcript on stdin.
  - Never read, copy or store their credentials.
  - Never pass user text through a shell. `spawn` takes an argument array.
- **Interview IDs** must match `ID_RE` in `src/lib/store/sessions.ts` before they are used in a path.
- **Interviewer behavior.** The interviewer prompt (`src/lib/interview/prompts.ts`) must never give solutions or evaluate the candidate during the interview.
- **Study material.** Only use URLs from `src/lib/resources/catalog.ts`; models pick resources by id.
- **Untrusted model output.**
  - Model text is rendered as React text only, never with `dangerouslySetInnerHTML`.
  - The Markdown export escapes model text (see `inert` in `report/markdown.ts`).
- **No telemetry or remote services** beyond the provider the user chose.

## Code conventions

- TypeScript strict mode. Validate external input (request bodies, model JSON) with zod.
- For static lookups, use `Record<string, true>` or `Record<Id, …>` maps instead of building a `Set`. Avoid `ReturnType<…>` in public contracts; name the type.
- React: ESLint enforces `react-hooks`, which forbids calling `setState` synchronously inside an effect.
  - Read URL params with `useSyncExternalStore`.
  - In effects, call `promise.then(setter)`.
- Styling: plain CSS classes in `src/app/globals.css` (Tailwind is loaded but barely used).
  - Use the CSS variables `--bg`, `--surface`, `--raised`, `--ink`, `--muted`, `--line`, `--accent`, `--warn`, `--danger`, and the fonts `--sans` and `--mono` (Geist).
  - Reuse the existing classes (`.button`, `.pane`, `.provider`, `.notice`, `.steps`, tables) before adding new ones.
  - Keep the dense developer-tool look: hairline borders and no marketing copy.
- Errors shown to users go through `UserFacingError` and `toUserMessage` in `src/lib/errors.ts`. `toUserMessage` only truncates unknown errors, so never put a key, token or `Authorization` header into an error message.

## Common changes

- **Add a problem.**
  - Append a `problem(...)` entry to `PROBLEMS` in `src/lib/problems/catalog.ts`. Include concrete scale numbers, deep dives, pitfalls and existing resource ids.
  - `src/lib/catalog.test.ts` checks ids, categories and resource references.
- **Add study material.**
  - Add an entry to `src/lib/resources/catalog.ts`. It needs an HTTPS URL, a type and topics.
  - Reference it from problems by id.
- **Add a provider.**
  1. Add the id to `PROVIDER_IDS` in `src/lib/llm/types.ts`.
  2. Implement an `LlmBackend` in `src/lib/llm/backends/`. For an API with an AI SDK provider, extend `aisdk.ts`.
  3. Register it and its label and kind in `src/lib/llm/registry.ts`.
  4. If it takes an API key, add it to `API_KEY_PROVIDERS` and document the env var in `.env.example` and the README.
- **Change the rubric.** Update `DIMENSIONS` in `src/lib/evaluation/rubric.ts` together with `rubric.test.ts`. Stored reports reference dimension ids, so keep the old ids readable.

## Before you finish

- Run `npm run typecheck`, `npm run lint` and `npm test`. Run `npm run test:e2e` when you change the UI flow, the setup wizard, the interview or the report.
- Keep the README in sync when you change user-facing behavior, provider setup or environment variables.
- Never commit anything from a real data folder, CLI output that contains local paths or account details, or `.env.local`. Sanitize test fixtures.
