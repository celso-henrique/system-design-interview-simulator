# System Design Interview Simulator

Practice system design interviews against an AI interviewer, on a whiteboard, on your own machine.

- **Bring your own AI.** Use a subscription you already pay for (ChatGPT, Claude, GitHub Copilot, Gemini), or an API key (OpenAI, Anthropic, Google, OpenRouter), or a local model with Ollama.
- **A realistic interviewer.** You drive the interview. The AI answers clarifying questions, probes your design, keeps an eye on the clock, and gives at most a few Socratic hints. It never hands you the answer and never grades you mid-interview.
- **Whiteboard + chat + voice.** Draw on an Excalidraw canvas. Once you draw something, the interviewer sees your diagram as text on every turn. Type, dictate with your microphone, or switch on conversation mode and talk hands-free.
- **Your profile.** Pick your role (Backend, Full-stack, Frontend, Mobile, Data, ML, SRE/Platform, Engineering Manager), your level and how tough the interviewer should be (Supportive, Standard, Bar raiser). Levels follow big-tech ladders: Junior (Google L3 / Meta E3 / Amazon SDE I) through Senior Staff / Principal (L7–L8 / E7–E8). Engineering Managers use the management ladder: Engineering Manager, Senior Engineering Manager, Director.
- **38 classic problems.** URL shortener, Ticketmaster, Uber, WhatsApp, YouTube, Google Docs, rate limiter, payment system and more. Pick one, or get a random problem suited to your role.
- **Feedback at the end.** A hire signal, a score per dimension with quotes from your answers, concrete improvements, what a strong answer covers, and study material picked for your gaps.
- **Local and private.** Interviews, settings and credentials stay in `~/.system-design-interview-simulator`. The only network traffic goes to the AI provider you choose.

## Quick start

Requires Node.js 22.12 or newer.

```bash
git clone https://github.com/<you>/system-design-interview-simulator.git
cd system-design-interview-simulator
npm install
npm start
```

Open **http://127.0.0.1:3210**. Use `127.0.0.1`, not `localhost`: Sign in with ChatGPT only accepts that address. On first run a setup wizard asks you to pick a provider (detected CLIs and logins are marked), sends it one test prompt, and saves it as your default only if it replies; then it asks for your role, level, language and interview length. The problem list stays locked until that is done.

`npm run dev` starts the development server on the same address.

## Connecting an AI

| Option | What you need | Billing |
|---|---|---|
| ChatGPT | A ChatGPT Plus/Pro/Business account. Click **Continue with ChatGPT** in Settings. | Your ChatGPT plan's usage |
| Claude | [Claude Code](https://docs.claude.com/en/docs/claude-code) installed and signed in with your Claude Pro/Max account | Your Claude plan's usage |
| GitHub Copilot | A Copilot subscription and a Copilot login on this machine | Your Copilot plan's usage |
| Gemini | [Gemini CLI](https://github.com/google-gemini/gemini-cli) installed and signed in with Google | Your Gemini plan or free tier |
| OpenRouter | **Connect with OpenRouter** in Settings, or a key | Pay per use |
| OpenAI / Anthropic / Google API | An API key in Settings or `.env.local` | Pay per use |
| Ollama | [Ollama](https://ollama.com) running locally with a model pulled | Free |

### ChatGPT

Uses OpenAI's official **Sign in with ChatGPT** for open-source local apps. Requests count against your ChatGPT plan; see [chatgpt.com/settings/usage](https://chatgpt.com/settings/usage). The app stores the tokens in `credentials.json` (mode `0600`) in the data folder, never in the browser. **Sign out** in Settings revokes them.

### Claude (Pro/Max)

Anthropic does not allow third-party apps to sign in with Claude accounts. Instead, this app runs **your own installed Claude Code CLI** (`claude -p`), with every tool disabled and no session saved. The app never sees your Claude credentials.

```bash
npm install -g @anthropic-ai/claude-code
claude   # sign in once with your Claude subscription, then exit
```

If `claude` is not on your `PATH`, set `CLAUDE_CODE_PATH`. `ANTHROPIC_API_KEY` is removed from the CLI's environment, so it always uses your subscription login. To use an API key instead, choose the **Anthropic API** provider.

### GitHub Copilot

Uses the official GitHub Copilot SDK, which signs in with your local Copilot login. Sign in once with the Copilot CLI (`npx @github/copilot`, then `/login`), or set `COPILOT_GITHUB_TOKEN` to a token for an account with Copilot access.

### Gemini

Runs **your own installed Gemini CLI** (`gemini -p`), with tools disabled and the interviewer instructions passed as its system prompt.

```bash
npm install -g @google/gemini-cli
gemini   # choose "Sign in with Google" once, then exit
```

If `gemini` is not on your `PATH`, set `GEMINI_CLI_PATH`.

### API keys, OpenRouter and Ollama

Paste keys in **Settings → API keys**, or copy `.env.example` to `.env.local` and fill them in. A key set in the environment wins over a saved one. **Connect with OpenRouter** creates a key for you through OpenRouter's OAuth. For Ollama, start `ollama serve` and pull a model. Set `OLLAMA_BASE_URL` if it is not on `http://127.0.0.1:11434`.

## How an interview works

1. **Practice**: choose a problem, or start a random one with an optional difficulty.
2. Confirm your role, seniority, interviewer style, duration (15 to 90 minutes), interview language (English, Português, Español), provider and model.
3. The interviewer opens with a deliberately vague prompt. You drive the interview as you would a real one (requirements, estimates, API and data model, high-level design, deep dives, wrap-up); pacing is yours and counts toward the time-management score. The top bar shows the time left.
4. **Hint** asks for a nudge. You get a limited number (configurable).
5. When time runs out, or when you click **End interview**, the AI writes your evaluation. Reports stay in **History**, with a Markdown export.

## Voice

Voice uses the browser's Web Speech API: Chrome, Edge and Safari. Firefox is not supported. The microphone button dictates into the message box and stops after a pause. The speaker icon under a reply reads it aloud; with "Read interviewer responses aloud" on in Settings, replies are spoken sentence by sentence as they stream. **Conversation mode** (the waveform button when the message box is empty) hides the keyboard and shows a large microphone: the interviewer speaks, the microphone opens, your live transcript appears in the chat, and your answer is sent once you stop talking for the configured pause (4 seconds by default). Tap the microphone to send early or to interrupt the interviewer. Settings has auto-send, the pause length and voice selection: the most natural installed voice for the interview language is picked automatically. On macOS, download a Premium or Enhanced voice under System Settings → Accessibility → Spoken Content for a much less robotic sound. In Chrome, speech recognition goes through Google's servers.

## Privacy and security

- Everything is stored in `~/.system-design-interview-simulator` (override with `SDIS_DATA_DIR`). **Settings → Data** deletes your history.
- The server listens on `127.0.0.1` only. It rejects requests with a foreign `Host` or a cross-site `Origin`, so other websites can't drive it.
- API keys and tokens never reach the browser.

## Development

```bash
npm run dev        # dev server on http://127.0.0.1:3210
npm run typecheck
npm run lint
npm test           # unit tests (vitest)
npm run test:e2e   # end-to-end test with a fake AI provider (Playwright)
```

Run `npx playwright install chromium` once before the end-to-end test.

## License

MIT
