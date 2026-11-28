import "server-only";
import { updateCredentials } from "@/lib/store/credentials";
import { localOrigin, pkceChallenge, randomToken, savePending, takePending } from "./pkce";

export function startOpenrouter(request: Request): string {
  const state = randomToken(), verifier = randomToken();
  const redirectUri = `${localOrigin(request)}/auth/openrouter/callback`;
  savePending(state, { provider: "openrouter", verifier, nonce: "", redirectUri });
  const url = new URL("https://openrouter.ai/auth");
  url.search = new URLSearchParams({ callback_url: redirectUri, code_challenge: pkceChallenge(verifier), code_challenge_method: "S256", state }).toString();
  return url.toString();
}
export async function finishOpenrouter(request: Request): Promise<string | null> {
  const query = new URL(request.url).searchParams;
  const pending = takePending(query.get("state"), "openrouter");
  if (!pending) return "openrouter_state";
  if (query.get("error") === "access_denied") return "openrouter_denied";
  const code = query.get("code");
  if (!code || query.has("error")) return "openrouter_error";
  try {
    const response = await fetch("https://openrouter.ai/api/v1/auth/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, code_verifier: pending.verifier, code_challenge_method: "S256" }) });
    if (!response.ok) throw new Error("OpenRouter key exchange failed");
    const body: { key?: unknown } = await response.json();
    if (typeof body.key !== "string" || !body.key.trim()) throw new Error("Invalid OpenRouter key");
    const key = body.key;
    await updateCredentials(c => { c.apiKeys.openrouter = key; });
    return null;
  } catch { return "openrouter_error"; }
}
