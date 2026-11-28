# System Design Interview Simulator

[![CI](https://github.com/celso-henrique/system-design-interview-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/celso-henrique/system-design-interview-simulator/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Practice system design interviews with an AI interviewer and a whiteboard. It runs on your own machine and uses an AI subscription or API key you already have.

It is meant for software engineers and engineering managers who are preparing for system design rounds at big-tech-style companies. You do the talking and drawing, and at the end you get a scorecard.

![An interview in progress: an Excalidraw whiteboard with a URL shortener design next to the interviewer chat](docs/screenshots/interview.png)

## Features

- **Bring your own AI.**
  - Subscriptions you already pay for: ChatGPT, Claude (through Claude Code), GitHub Copilot, Gemini (through Gemini CLI).
  - API keys: OpenAI, Anthropic, Google, OpenRouter.
  - A local model through Ollama.
- **An interviewer that behaves like one.**
  - You drive the interview. The AI answers clarifying questions, probes your design and keeps an eye on the clock.
  - It gives at most a few Socratic hints.
  - It never hands you the answer and never grades you mid-interview.
- **Whiteboard, chat and voice.**
  - Draw on an Excalidraw canvas. The interviewer reads your diagram on every turn.
  - Type, dictate, or talk hands-free in conversation mode.
- **38 classic problems.**
  - Examples: URL shortener, Ticketmaster, Uber, WhatsApp, YouTube, Google Docs, rate limiter, payment system.
  - Pick one, or get a random problem suited to your role.
- **Your profile.**
  - Role: backend, full-stack, frontend, mobile, data, ML, SRE/platform or engineering manager.
  - Level: from junior (Google L3 / Meta E3) to principal (L8 / E8), or the management ladder.
  - Interviewer style: supportive, standard or bar raiser.
  - Interview language: English, Português or Español.
- **Feedback at the end.** The report has:
  - a hire signal;
  - a score per dimension, with quotes from your answers;
  - concrete improvements;
  - what a strong answer covers;
  - study material picked for your gaps.
- **Local.** Interviews, settings and credentials stay in a folder in your home directory. There is no account, telemetry or server of ours.

| Scorecard | First-run setup |
|---|---|
| ![Interview report with a 78/100 score, hire signal and per-dimension scorecard](docs/screenshots/report.png) | ![Setup wizard listing AI providers, with the detected Claude Code CLI selected](docs/screenshots/setup.png) |

## Quick start

Requires [Node.js](https://nodejs.org) 22.12 or newer, plus one of the AI options in [Connecting an AI](#connecting-an-ai).

```bash
git clone https://github.com/celso-henrique/system-design-interview-simulator.git
cd system-design-interview-simulator
npm install
npm start
```

Open **http://127.0.0.1:3210**. Use `127.0.0.1`, not `localhost`, because Sign in with ChatGPT only accepts that address.

The first run opens a setup wizard:

1. **Provider.** Pick a provider. Installed CLIs and existing logins are marked as detected.
2. **Verify.** The wizard sends the provider one test prompt and saves it as your default only if it replies.
3. **Profile.** Set your role, level, interview language and default length.

Then pick a problem and click **Start interview**.

## Connecting an AI

| Option | What you need | Billing |
|---|---|---|
| ChatGPT | A ChatGPT Plus, Pro or Business account. Click **Sign in** on the ChatGPT row. | Your ChatGPT plan |
| Claude | [Claude Code](https://docs.claude.com/en/docs/claude-code) installed and signed in with Claude Pro or Max | Your Claude plan |
| GitHub Copilot | A Copilot subscription and a Copilot login on this machine | Your Copilot plan |
| Gemini | [Gemini CLI](https://github.com/google-gemini/gemini-cli) installed and signed in with Google | Your Gemini plan or the free tier |
| OpenRouter | **Connect with OAuth** on the OpenRouter row, or paste a key | Pay per use |
| OpenAI, Anthropic or Google API | An API key, pasted on the provider row or set in `.env.local` | Pay per use |
| Ollama | [Ollama](https://ollama.com) running locally with a model pulled | Free |

All providers are managed in the setup wizard and later in **Settings**.

### ChatGPT

This uses OpenAI's official **Sign in with ChatGPT** for open-source local apps. Requests count against your ChatGPT plan; you can check usage at [chatgpt.com/settings/usage](https://chatgpt.com/settings/usage).

The tokens are stored in `credentials.json` (mode `0600`) in the data folder, never in the browser. **Sign out** in Settings revokes them.

### Claude (Pro or Max)

Anthropic does not allow third-party apps to sign in with Claude accounts. Instead, this app runs **your own installed Claude Code CLI** (`claude -p`). Every tool is disabled and no session is saved. The app never sees your Claude credentials.

```bash
npm install -g @anthropic-ai/claude-code
claude   # sign in once with your Claude subscription, then exit
```

- If `claude` is not on your `PATH`, set `CLAUDE_CODE_PATH`.
- `ANTHROPIC_API_KEY` is removed from the CLI's environment, so the CLI always uses your subscription login. To use an API key instead, choose the **Anthropic API** provider.

### GitHub Copilot

This uses the official GitHub Copilot SDK, which signs in with your local Copilot login. Do one of the following:

- Sign in once with the Copilot CLI: run `npx @github/copilot`, then `/login`.
- Set `COPILOT_GITHUB_TOKEN` to a token for an account with Copilot access.

### Gemini

This runs **your own installed Gemini CLI** (`gemini -p`). Tools are disabled, and the interviewer instructions are passed as its system prompt.

```bash
npm install -g @google/gemini-cli
gemini   # choose "Sign in with Google" once, then exit
```

If `gemini` is not on your `PATH`, set `GEMINI_CLI_PATH`.

### API keys, OpenRouter and Ollama

- **API keys.** Paste a key into the form on the provider's row, or copy `.env.example` to `.env.local` and fill it in. A key set in the environment wins over a saved one.
- **OpenRouter.** **Connect with OAuth** creates a key for you through OpenRouter's OAuth.
- **Ollama.** Start `ollama serve` and pull a model. Set `OLLAMA_BASE_URL` if Ollama is not on `http://127.0.0.1:11434`.

## How an interview works

1. **Pick a problem** from the list, or click **Random**. If you filtered by difficulty first, the random problem has that difficulty.
2. **Confirm the settings:** role, level, interviewer style, duration (15 to 90 minutes), language, provider and model.
3. **Run the interview.**
   - The interviewer opens with a deliberately vague prompt.
   - You drive it as you would a real one: requirements, estimates, API and data model, high-level design, deep dives, wrap-up.
   - Pacing is up to you and counts toward the time-management score. The timer in the interview header shows the time left.
4. **Ask for a hint** if you need a nudge. The number of hints is limited and configurable in Settings.
5. **Get your report.**
   - It is written when time runs out or when you click **End interview**.
   - Reports stay in **History**, and each one can be exported as Markdown.

## Voice

Voice uses the browser's Web Speech API, which works in Chrome, Edge and Safari. Firefox is not supported.

- **Dictation.** The microphone button dictates into the message box and stops after a pause.
- **Read aloud.** The speaker icon under a reply reads it aloud. With "Read interviewer responses aloud" on in Settings, replies are spoken sentence by sentence as they stream.
- **Conversation mode.** Click the waveform button when the message box is empty to start it.
  - The keyboard is replaced by a large microphone.
  - The interviewer speaks, then the microphone opens and your words appear live in the chat.
  - Your answer is sent once you stop talking for the configured pause, 4 seconds by default.
  - Tap the microphone to send early or to interrupt the interviewer.
- **Settings.** You can change auto-send, the pause length and the voice. The most natural installed voice for the interview language is picked automatically.
  - On macOS, download a Premium or Enhanced voice under System Settings → Accessibility → Spoken Content for a less robotic sound.

## Privacy and security

- **Where data lives.** Everything is stored in `~/.system-design-interview-simulator`, a folder only your user can read. Set `SDIS_DATA_DIR` to use another folder. **Settings → Data** deletes your history.
- **Network.**
  - Interview content goes only to the AI provider you choose.
  - The whiteboard downloads its hand-drawn fonts from `esm.sh`.
  - In Chrome, speech recognition goes through Google's servers.
- **Request checks.**
  - The server listens on `127.0.0.1` only.
  - It rejects requests with a foreign `Host` header or a cross-site `Origin`, and it refuses to be framed, so other websites can't drive it.
- **Secrets.**
  - API keys and tokens never reach the browser.
  - CLI-based providers run with tools disabled, and the transcript is passed on stdin.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Configuration

Everything is optional. Copy `.env.example` to `.env.local` to set any of these:

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENROUTER_API_KEY` | API keys. They take precedence over keys saved in the app. |
| `OLLAMA_BASE_URL` | Ollama server. Default: `http://127.0.0.1:11434`. |
| `CLAUDE_CODE_PATH`, `GEMINI_CLI_PATH` | CLI binaries that are not on `PATH`. |
| `COPILOT_GITHUB_TOKEN` | GitHub token for Copilot, used when the local Copilot login is not picked up. |
| `SDIS_DATA_DIR` | Data folder. Default: `~/.system-design-interview-simulator`. |

## Troubleshooting

- **A provider shows "Not connected" after you signed in.** Click **Recheck** in the wizard or reload Settings. CLI logins are detected when the page loads.
- **Claude reports "Failed to authenticate".** Run `claude` once in a terminal to refresh your login.
- **Sign in with ChatGPT fails.** Open the app at `http://127.0.0.1:3210`, not `localhost`.
- **The microphone does nothing.** Use Chrome, Edge or Safari, and allow microphone access for `127.0.0.1`.

## Development

```bash
npm run dev        # dev server on http://127.0.0.1:3210
npm run typecheck
npm run lint
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end test with a fake AI provider (Playwright)
```

Run `npx playwright install chromium` once before the end-to-end test. `SDIS_FAKE_LLM=1` enables a fake provider that needs no account; use it together with a throwaway `SDIS_DATA_DIR`.

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
