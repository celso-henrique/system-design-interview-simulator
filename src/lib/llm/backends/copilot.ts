import { CopilotClient, RuntimeConnection } from "@microsoft/copilot-sdk";
import type { SessionEvent } from "@microsoft/copilot-sdk";
import { paths } from "@/lib/store/paths";
import { generateJsonViaPrompt, renderTranscriptPrompt } from "../transcript";
import type { LlmBackend } from "../types";

const signIn = "Sign in to GitHub Copilot: run `npx @github/copilot` then `/login`, or set COPILOT_GITHUB_TOKEN";
const state = globalThis as typeof globalThis & { sdisCopilot?: CopilotClient };
function client(): CopilotClient {
  if (!state.sdisCopilot) {
    const dir = paths.runtimeDir("copilot");
    state.sdisCopilot = new CopilotClient({ mode: "empty", runtime: RuntimeConnection.forSpawnedStdio({ baseDirectory: dir, workingDirectory: dir }), github: process.env.COPILOT_GITHUB_TOKEN ? { token: process.env.COPILOT_GITHUB_TOKEN } : { useLoggedInUser: true }, clientInfo: { applicationName: "system-design-interview-simulator" } });
  }
  return state.sdisCopilot;
}
async function bounded<T>(operation: Promise<T>, instance: CopilotClient, ms = 10000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Copilot request timed out")), ms); })]);
  } catch (error) {
    if (state.sdisCopilot === instance) delete state.sdisCopilot;
    void instance.stop().catch(() => {});
    throw error;
  } finally { clearTimeout(timer); }
}

export function copilotTextDeltas(event: SessionEvent): string[] {
  return event.type === "assistant.message_delta" ? [event.data.deltaContent] : [];
}

export const copilotBackend: LlmBackend = {
  id: "copilot",
  async *streamText(args) {
    const instance = client();
    await bounded(instance.start(), instance);
    const queue: string[] = [];
    let done = false;
    let failure: Error | undefined;
    let wake: (() => void) | undefined;
    const notify = () => { wake?.(); wake = undefined; };
    const session = await bounded(instance.createSession({ model: args.model, systemMessage: { mode: "replace", content: args.system }, tools: { availableTools: [] }, workingDirectory: paths.runtimeDir("copilot"), permissions: { onRequest: () => ({ kind: "reject" }) }, events: { streaming: true, onEvent(event) {
      queue.push(...copilotTextDeltas(event));
      if (event.type === "session.idle") done = true;
      if (event.type === "session.error") { failure = new Error(event.data.message); done = true; }
      notify();
    } } }), instance);
    const abort = () => { failure = new DOMException("Aborted", "AbortError"); done = true; void session.abort().catch(() => {}); notify(); };
    args.signal.addEventListener("abort", abort, { once: true });
    if (args.signal.aborted) abort();
    const timeout = setTimeout(() => { failure = new Error("Copilot request timed out"); done = true; void session.abort().catch(() => {}); notify(); }, 180000);
    try {
      if (!done) void session.send({ prompt: renderTranscriptPrompt(args.turns) }).catch((error: Error) => { failure = error; done = true; notify(); });
      while (!done || queue.length) {
        if (queue.length) { yield queue.shift()!; continue; }
        await new Promise<void>((resolve) => { wake = resolve; });
      }
      if (failure) throw failure;
    } finally {
      clearTimeout(timeout);
      args.signal.removeEventListener("abort", abort);
      await bounded(session.disconnect(), instance, 5000).catch(() => {});
    }
  },
  generateJson(args) { return generateJsonViaPrompt(copilotBackend, args); },
  async listModels() { const instance = client(); await bounded(instance.start(), instance); return (await bounded(instance.listModels(), instance)).map((model) => ({ id: model.id, label: model.name })); },
  async status() {
    try { const models = await copilotBackend.listModels(); if (!models.length) throw new Error("No models available"); return { id: "copilot", label: "GitHub Copilot", kind: "subscription", available: true, source: "login", detail: "Uses your GitHub Copilot login." }; }
    catch { return { id: "copilot", label: "GitHub Copilot", kind: "subscription", available: false, source: "none", detail: signIn }; }
  },
};
