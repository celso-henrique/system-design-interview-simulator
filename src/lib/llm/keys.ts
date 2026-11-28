import "server-only";
import { getCredentials } from "@/lib/store/credentials";
import type { ApiKeyProvider } from "./types";

export const API_KEY_ENV: Record<ApiKeyProvider, string> = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

export type ResolvedKey = { key: string; source: "env" | "stored" };

/** Env var wins over a key stored from the Settings page. */
export async function resolveApiKey(provider: ApiKeyProvider): Promise<ResolvedKey | null> {
  const fromEnv = process.env[API_KEY_ENV[provider]]?.trim();
  if (fromEnv) return { key: fromEnv, source: "env" };
  const stored = (await getCredentials()).apiKeys[provider]?.trim();
  return stored ? { key: stored, source: "stored" } : null;
}

export function keyHint(key: string): string {
  return key.slice(-4);
}
