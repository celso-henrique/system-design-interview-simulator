import "server-only";
import { streamText, Output, type LanguageModel } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { ensureFreshChatgptToken } from "@/lib/auth/chatgpt";
import { UserFacingError } from "@/lib/errors";
import { getCredentials } from "@/lib/store/credentials";
import { keyHint, resolveApiKey } from "../keys";
import { generateJsonViaPrompt, toModelTurns } from "../transcript";
import type { ApiKeyProvider, GenerateArgs, LlmBackend, ModelOption, ProviderStatus } from "../types";

const details: Record<ApiKeyProvider, { label: string; defaultModel: string }> = {
  openai: { label: "OpenAI API", defaultModel: "gpt-5" },
  anthropic: { label: "Anthropic API", defaultModel: "claude-sonnet-4-5" },
  google: { label: "Google Gemini API", defaultModel: "gemini-2.5-pro" },
  openrouter: { label: "OpenRouter", defaultModel: "anthropic/claude-sonnet-4.5" },
};
const ollamaBase = () => (process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434").replace(/\/$/, "");

type Id = ApiKeyProvider | "chatgpt" | "ollama";
async function requireKey(id: ApiKeyProvider): Promise<string> {
  const resolved = await resolveApiKey(id);
  if (!resolved) throw new UserFacingError(`${details[id].label} is not configured. Add an API key in Settings`);
  return resolved.key;
}
type ModelsResponse = {
  data: { id: string; name: string; display_name?: string }[];
  models?: { name: string; displayName?: string; supportedGenerationMethods?: string[]; visibility: string; slug: string; display_name: string }[];
};
async function json(url: string, init?: RequestInit): Promise<ModelsResponse> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const body = await response.text();
    if (/subscription_sharing_usage_(limit_exceeded|unavailable)/.test(body)) {
      throw new UserFacingError("ChatGPT plan usage limit reached. Check https://chatgpt.com/settings/usage");
    }
    throw new Error(`Model listing failed (HTTP ${response.status})`);
  }
  return response.json();
}
function mapChatgptError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  if (/subscription_sharing_usage_(limit_exceeded|unavailable)/.test(message)) {
    throw new UserFacingError("ChatGPT plan usage limit reached. Check https://chatgpt.com/settings/usage", { cause: error });
  }
  throw error;
}
async function modelFor(id: Id, name: string): Promise<LanguageModel> {
  switch (id) {
    case "chatgpt": return createOpenAI({ apiKey: (await ensureFreshChatgptToken()).access_token, baseURL: "https://api.openai.com/v1" }).responses(name);
    case "openai": return createOpenAI({ apiKey: await requireKey(id) }).responses(name);
    case "anthropic": return createAnthropic({ apiKey: await requireKey(id) })(name);
    case "google": return createGoogleGenerativeAI({ apiKey: await requireKey(id) })(name);
    case "openrouter": return createOpenRouter({ apiKey: await requireKey(id) })(name);
    case "ollama": return createOpenAICompatible({ name: "ollama", baseURL: `${ollamaBase()}/v1` })(name);
  }
}
function options(id: Id, args: GenerateArgs, model: LanguageModel) {
  return { model, system: args.system, messages: toModelTurns(args.turns), abortSignal: args.signal,
    ...(id === "chatgpt" ? { providerOptions: { openai: { store: false, systemMessageMode: "developer" } } } : {}) };
}
function createBackend(id: Id): LlmBackend {
  return {
    id,
    async *streamText(args) {
      try {
        const result = streamText(options(id, args, await modelFor(id, args.model)));
        for await (const chunk of result.textStream) yield chunk;
      } catch (error) { if (id === "chatgpt") mapChatgptError(error); throw error; }
    },
    async generateJson(args) {
      try {
        const result = streamText({ ...options(id, args, await modelFor(id, args.model)), output: Output.object({ schema: args.schema }) });
        return await result.output;
      } catch (error) {
        if (id === "chatgpt") {
          try { mapChatgptError(error); } catch (mapped) { if (mapped instanceof UserFacingError) throw mapped; }
        }
        if (args.signal.aborted) throw error;
        return generateJsonViaPrompt(this, args);
      }
    },
    async listModels(): Promise<ModelOption[]> {
      if (id === "ollama") {
        const data = await json(`${ollamaBase()}/api/tags`);
        return (data.models ?? []).map((m: { name: string }) => ({ id: m.name, label: m.name }));
      }
      if (id === "chatgpt") {
        try {
          const session = await ensureFreshChatgptToken();
          const data = await json("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${session.access_token}` } });
          if (Array.isArray(data.models)) return data.models.filter((m: { visibility: string }) => m.visibility === "list").map((m: { slug: string; display_name: string }) => ({ id: m.slug, label: m.display_name }));
          return (data.data ?? []).map((m: { id: string }) => ({ id: m.id, label: m.id }));
        } catch (error) { mapChatgptError(error); }
      }
      const key = await requireKey(id);
      if (id === "openai") {
        const data = await json("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` } });
        return data.data.filter((m: { id: string }) => /^(gpt-|o\d|chatgpt)/.test(m.id) && !/audio|realtime|transcribe|tts|image|search|embedding|moderation/i.test(m.id)).map((m: { id: string }) => ({ id: m.id, label: m.id }));
      }
      if (id === "anthropic") {
        const data = await json("https://api.anthropic.com/v1/models", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
        return data.data.map((m: { id: string; display_name?: string }) => ({ id: m.id, label: m.display_name ?? m.id }));
      }
      if (id === "google") {
        const data = await json(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
        return (data.models ?? []).filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes("generateContent")).map((m: { name: string; displayName?: string }) => ({ id: m.name.replace(/^models\//, ""), label: m.displayName ?? m.name.replace(/^models\//, "") }));
      }
      const data = await json("https://openrouter.ai/api/v1/models", { headers: { Authorization: `Bearer ${key}` } });
      return data.data.map((m: { id: string; name: string }) => ({ id: m.id, label: m.name }));
    },
    async status(): Promise<ProviderStatus> {
      if (id === "chatgpt") {
        const active = (await getCredentials()).chatgpt.active;
        return { id, label: "ChatGPT", kind: "subscription", available: !!active, source: active ? "login" : "none", detail: active ? "Connected" : "Sign in with your ChatGPT Plus/Pro account. The browser opens OpenAI's login page.", ...(active ? { account: active.email, defaultModel: (await this.listModels().catch(() => []))[0]?.id } : {}) };
      }
      if (id === "ollama") {
        try { const models = await this.listModels(); return { id, label: "Ollama", kind: "local", available: true, source: "none", detail: "Connected", defaultModel: models[0]?.id }; }
        catch { return { id, label: "Ollama", kind: "local", available: false, source: "none", detail: "Ollama is not reachable" }; }
      }
      const resolved = await resolveApiKey(id);
      return { id, label: details[id].label, kind: "api-key", available: !!resolved, source: resolved?.source ?? "none", detail: resolved ? "API key configured" : "Paste an API key below.", defaultModel: details[id].defaultModel, ...(resolved ? { keyHint: keyHint(resolved.key) } : {}) };
    },
  };
}
export const openaiBackend = createBackend("openai");
export const anthropicBackend = createBackend("anthropic");
export const googleBackend = createBackend("google");
export const openrouterBackend = createBackend("openrouter");
export const chatgptBackend = createBackend("chatgpt");
export const ollamaBackend = createBackend("ollama");
