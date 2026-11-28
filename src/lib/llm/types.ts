import type { z } from "zod";

export const PROVIDER_IDS = [
  "chatgpt",
  "claude-code",
  "copilot",
  "gemini-cli",
  "openrouter",
  "anthropic",
  "openai",
  "google",
  "ollama",
  "fake",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

/** Providers whose API key can be stored from the Settings page. */
export const API_KEY_PROVIDERS = ["openai", "anthropic", "google", "openrouter"] as const;
export type ApiKeyProvider = (typeof API_KEY_PROVIDERS)[number];

export type ChatTurn = { role: "interviewer" | "candidate"; content: string };

export type GenerateArgs = {
  system: string;
  turns: ChatTurn[];
  model: string;
  signal: AbortSignal;
};

export type ModelOption = { id: string; label: string };

export type ProviderStatus = {
  id: ProviderId;
  label: string;
  kind: "subscription" | "api-key" | "local";
  available: boolean;
  source: "env" | "stored" | "login" | "cli" | "none";
  /** Human-readable status or setup instructions. Never contains secrets. */
  detail: string;
  /** Last 4 characters of an API key, when one is configured. */
  keyHint?: string;
  /** Model to preselect when the user has not chosen one. */
  defaultModel?: string;
  /** Signed-in account, e.g. the ChatGPT email. */
  account?: string;
};

export interface LlmBackend {
  id: ProviderId;
  /** Streams the interviewer's next message as text chunks. */
  streamText(args: GenerateArgs): AsyncIterable<string>;
  /** Produces one JSON object validated by `schema`. */
  generateJson<T>(args: GenerateArgs & { schema: z.ZodType<T> }): Promise<T>;
  listModels(): Promise<ModelOption[]>;
  status(): Promise<ProviderStatus>;
}
