import "server-only";
import { UserFacingError } from "@/lib/errors";
import { chatgptBackend, openaiBackend, anthropicBackend, googleBackend, openrouterBackend, ollamaBackend } from "./backends/aisdk";
import { claudeCodeBackend } from "./backends/claude-code";
import { geminiCliBackend } from "./backends/gemini-cli";
import { copilotBackend } from "./backends/copilot";
import { fakeBackend } from "./backends/fake";
import type { LlmBackend, ProviderId, ProviderStatus } from "./types";

const backends: LlmBackend[] = [chatgptBackend, claudeCodeBackend, copilotBackend, geminiCliBackend, openrouterBackend, anthropicBackend, openaiBackend, googleBackend, ollamaBackend];
const descriptions: Record<ProviderId, Pick<ProviderStatus, "label" | "kind">> = {
  chatgpt: { label: "ChatGPT", kind: "subscription" }, "claude-code": { label: "Claude Code", kind: "subscription" },
  copilot: { label: "GitHub Copilot", kind: "subscription" }, "gemini-cli": { label: "Gemini CLI", kind: "subscription" },
  openrouter: { label: "OpenRouter", kind: "api-key" }, anthropic: { label: "Anthropic API", kind: "api-key" },
  openai: { label: "OpenAI API", kind: "api-key" }, google: { label: "Google Gemini API", kind: "api-key" },
  ollama: { label: "Ollama", kind: "local" }, fake: { label: "Fake", kind: "local" },
};
function registered(): LlmBackend[] { return process.env.SDIS_FAKE_LLM === "1" ? [...backends, fakeBackend] : backends; }
export function isRegisteredProvider(id: string): id is ProviderId { return registered().some((backend) => backend.id === id); }
export function getBackend(id: ProviderId): LlmBackend {
  const backend = registered().find((item) => item.id === id);
  if (!backend) throw new UserFacingError(`Unknown or unavailable provider: ${id}`);
  return backend;
}
export async function listStatuses(): Promise<ProviderStatus[]> {
  return Promise.all(registered().map(async (backend) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([backend.status(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Status check timed out")), 5000); })]);
    } catch (error) {
      return { id: backend.id, ...descriptions[backend.id], available: false, source: "none" as const, detail: error instanceof Error && error.message === "Status check timed out" ? error.message : "Status check failed" };
    } finally { clearTimeout(timer); }
  }));
}
export async function pickDefaultProvider(): Promise<ProviderId | null> {
  const statuses = await listStatuses();
  return statuses.find((status) => status.available && status.id !== "fake")?.id ?? (process.env.SDIS_FAKE_LLM === "1" ? statuses.find((status) => status.id === "fake" && status.available)?.id ?? null : null);
}
