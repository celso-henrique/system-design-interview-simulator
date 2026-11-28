import { createHash, randomBytes } from "node:crypto";
import { getSettings } from "@/lib/store/settings";

export const randomToken = () => randomBytes(32).toString("base64url");
export const pkceChallenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

type Pending = { verifier: string; nonce: string; redirectUri: string; clientId?: string; hostId?: string; createdAt: number; provider: "chatgpt" | "openrouter" };
const globalState = globalThis as typeof globalThis & { __sdisOAuthPending?: Map<string, Pending> };
const pending = globalState.__sdisOAuthPending ??= new Map<string, Pending>();

export function savePending(state: string, entry: Omit<Pending, "createdAt">) {
  const now = Date.now();
  for (const [key, value] of pending) if (now - value.createdAt > 600_000) pending.delete(key);
  pending.set(state, { ...entry, createdAt: now });
}
export function takePending(state: string | null, provider: Pending["provider"]): Pending | null {
  if (!state) return null;
  const entry = pending.get(state);
  pending.delete(state);
  return entry && entry.provider === provider && Date.now() - entry.createdAt <= 600_000 ? entry : null;
}

export function localOrigin(request: Request): string {
  const host = request.headers.get("host") ?? "";
  if (!/^(?:127\.0\.0\.1|localhost):\d+$/.test(host)) throw new Error("Invalid local host");
  return `http://${host}`;
}
export function canonicalRedirect(request: Request): Response | null {
  const origin = localOrigin(request);
  if (!origin.includes("localhost:")) return null;
  const url = new URL(request.url);
  return Response.redirect(`${origin.replace("localhost:", "127.0.0.1:")}${url.pathname}${url.search}`, 302);
}
/** OAuth landing page: back to the setup wizard while it is unfinished, otherwise to Settings. */
export async function settingsRedirect(request: Request, key: "error" | "connected", value: string): Promise<Response> {
  const { defaultProvider } = await getSettings();
  const url = new URL(defaultProvider ? "/settings" : "/setup", localOrigin(request));
  url.searchParams.set(key, value);
  return Response.redirect(url, 302);
}
