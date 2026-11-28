import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { UserFacingError } from "@/lib/errors";
import { paths } from "@/lib/store/paths";
import { runJsonLines } from "../cli/run";
import { generateJsonViaPrompt, renderTranscriptPrompt } from "../transcript";
import type { LlmBackend } from "../types";

const execFileAsync = promisify(execFile);
const bin = () => process.env.CLAUDE_CODE_PATH ?? "claude";

/** Extract only streamed text deltas, never tool or reasoning content. */
export function claudeTextDeltas(value: unknown): string[] {
  const e = value as { type?: string; event?: { type?: string; delta?: { type?: string; text?: unknown } } } | null;
  return e?.type === "stream_event" && e.event?.type === "content_block_delta" && e.event.delta?.type === "text_delta" && typeof e.event.delta.text === "string" ? [e.event.delta.text] : [];
}

export function claudeEventError(value: unknown): UserFacingError | undefined {
  const event = value as { type?: string; is_error?: boolean; result?: unknown } | null;
  if (event?.type !== "result" || !event.is_error) return undefined;
  const message = typeof event.result === "string" ? event.result : "Claude Code failed";
  return new UserFacingError(/(?:authenticat|oauth|session expired)/i.test(message) ? `${message}. Run \`claude\` to sign in again.` : message);
}

export const claudeCodeBackend: LlmBackend = {
  id: "claude-code",
  async *streamText(args) {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN; delete env.ANTHROPIC_BASE_URL;
    let hadDeltas = false;
    const fallback: string[] = [];
    for await (const value of runJsonLines({ bin: bin(), cwd: paths.runtimeDir("claude"), env, stdin: renderTranscriptPrompt(args.turns), signal: args.signal, args: ["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages", "--model", args.model, "--system-prompt", args.system, "--tools", "", "--strict-mcp-config", "--setting-sources", "project", "--no-session-persistence", "--max-turns", "1"] })) {
      const event = value as { type?: string; message?: { content?: { type?: string; text?: string }[] } };
      const error = claudeEventError(value);
      if (error) throw error;
      for (const delta of claudeTextDeltas(value)) { hadDeltas = true; yield delta; }
      if (event.type === "assistant" && !hadDeltas) for (const block of event.message?.content ?? []) if (block.type === "text" && typeof block.text === "string") fallback.push(block.text);
    }
    if (!hadDeltas) yield* fallback;
  },
  generateJson(args) { return generateJsonViaPrompt(claudeCodeBackend, args); },
  // The CLI has no model-list command; these are the full IDs Claude Code 2.1 accepts for subscription logins.
  async listModels() {
    return [
      { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
      { id: "claude-opus-4-8", label: "Claude Opus 4.8" },
      { id: "claude-sonnet-4-6", label: "Claude Sonnet 4.6" },
    ];
  },
  async status() {
    try {
      const { stdout } = await execFileAsync(bin(), ["--version"], { timeout: 5000 });
      return { id: "claude-code", label: "Claude Code", kind: "subscription", available: true, source: "cli", defaultModel: "claude-sonnet-5-5", detail: `${stdout.trim()}. Uses your local Claude Code login (Claude Pro/Max). Run \`claude\` once to sign in.` };
    } catch { return { id: "claude-code", label: "Claude Code", kind: "subscription", available: false, source: "none", detail: "Uses your local Claude Code login (Claude Pro/Max). Run `claude` once to sign in." }; }
  },
};
