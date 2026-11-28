import { execFile } from "node:child_process";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { UserFacingError } from "@/lib/errors";
import { paths } from "@/lib/store/paths";
import { runJsonLines } from "../cli/run";
import { generateJsonViaPrompt, renderTranscriptPrompt } from "../transcript";
import type { LlmBackend } from "../types";

const execFileAsync = promisify(execFile);
const bin = () => process.env.GEMINI_CLI_PATH ?? "gemini";
const instructions = "Install: npm i -g @google/gemini-cli, then run `gemini` once and sign in with Google.";

export function geminiTextDeltas(value: unknown): string[] {
  const event = value as { type?: string; role?: string; content?: unknown } | null;
  return event?.type === "message" && event.role === "assistant" && typeof event.content === "string" ? [event.content] : [];
}

export const geminiCliBackend: LlmBackend = {
  id: "gemini-cli",
  async *streamText(args) {
    const cwd = paths.runtimeDir("gemini");
    const config = join(cwd, ".gemini");
    await mkdir(config, { recursive: true, mode: 0o700 });
    try { await writeFile(join(config, "settings.json"), JSON.stringify({ tools: { core: [], exclude: ["run_shell_command", "write_file", "replace", "read_file", "read_many_files", "list_directory", "glob", "search_file_content", "web_fetch", "google_web_search", "save_memory"] } }), { flag: "wx", mode: 0o600 }); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
    const systemFile = join(cwd, `system-${randomUUID()}.md`);
    await writeFile(systemFile, args.system, { mode: 0o600 });
    const env: NodeJS.ProcessEnv = { ...process.env, GEMINI_SYSTEM_MD: systemFile };
    delete env.GEMINI_API_KEY; delete env.GOOGLE_API_KEY; delete env.GOOGLE_GENERATIVE_AI_API_KEY;
    try {
      for await (const value of runJsonLines({ bin: bin(), cwd, env, stdin: renderTranscriptPrompt(args.turns), signal: args.signal, args: ["-p", "Reply as the Interviewer.", "-o", "stream-json", "-m", args.model, "--approval-mode", "plan", "-e", "none"] })) {
        const event = value as { type?: string; severity?: string; message?: string };
        if (event.type === "error" && event.severity === "fatal") throw new UserFacingError(event.message || "Gemini CLI failed");
        yield* geminiTextDeltas(value);
      }
    } finally { await unlink(systemFile); }
  },
  generateJson(args) { return generateJsonViaPrompt(geminiCliBackend, args); },
  async listModels() { return ["auto", "pro", "flash", "flash-lite"].map((id) => ({ id, label: id })); },
  async status() {
    try { const { stdout } = await execFileAsync(bin(), ["--version"], { timeout: 5000 }); return { id: "gemini-cli", label: "Gemini CLI", kind: "subscription", available: true, source: "cli", defaultModel: "auto", detail: `${stdout.trim()}. ${instructions}` }; }
    catch { return { id: "gemini-cli", label: "Gemini CLI", kind: "subscription", available: false, source: "none", detail: instructions }; }
  },
};
