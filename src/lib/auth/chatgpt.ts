import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { UserFacingError } from "@/lib/errors";
import { getCredentials, updateCredentials, type ChatgptSession } from "@/lib/store/credentials";
import { getHostId } from "@/lib/store/host";
import { localOrigin, pkceChallenge, randomToken, savePending, takePending } from "./pkce";

const issuer = "https://auth.openai.com";
const resource = "https://api.openai.com/v1";
const tokenEndpoint = `${issuer}/api/accounts/oauth/token`;
const scope = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
const dynamicClient = "dynamic_agent_client";
type Discovery = { jwks_uri: string; revocation_endpoint: string };
async function discovery(): Promise<Discovery> {
  const response = await fetch(`${issuer}/.well-known/openid-configuration`, { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load OpenID configuration");
  return response.json();
}
type TokenResponse = { access_token: string; refresh_token: string; id_token: string; expires_in: number; scope: string; error?: string };
async function tokenRequest(params: URLSearchParams): Promise<TokenResponse> {
  const response = await fetch(tokenEndpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params, cache: "no-store" });
  const body = await response.json() as TokenResponse;
  if (!response.ok) {
    if (body.error === "invalid_grant") throw new UserFacingError("ChatGPT session expired. Reconnect in Settings");
    throw new Error("ChatGPT token request failed");
  }
  return body;
}

export async function startChatgpt(request: Request): Promise<string> {
  const credentials = await getCredentials();
  const active = credentials.chatgpt.active;
  const registration = active ? credentials.chatgpt.registrations[active.subject] : Object.values(credentials.chatgpt.registrations)[0];
  const clientId = registration?.clientId ?? dynamicClient;
  const hostId = await getHostId();
  const state = randomToken(), nonce = randomToken(), verifier = randomToken();
  const redirectUri = `${localOrigin(request)}/auth/callback`;
  savePending(state, { provider: "chatgpt", verifier, nonce, redirectUri, clientId, hostId });
  const url = new URL(`${issuer}/api/accounts/authorize`);
  const params: Record<string, string> = { client_id: clientId, ext_agent_host_id: hostId, response_type: "code", redirect_uri: redirectUri, scope, resource, state, nonce, code_challenge_method: "S256", code_challenge: pkceChallenge(verifier) };
  if (clientId === dynamicClient) params.agent_name_hint = "System Design Interview Simulator";
  if (registration) { params.login_hint = registration.email; if (registration.idToken) params.id_token_hint = registration.idToken; }
  url.search = new URLSearchParams(params).toString();
  return url.toString();
}

export async function finishChatgpt(request: Request): Promise<string | null> {
  const query = new URL(request.url).searchParams;
  const pending = takePending(query.get("state"), "chatgpt");
  if (!pending) return "chatgpt_state";
  if (query.get("error") === "access_denied") return "chatgpt_denied";
  if (query.has("error")) return "chatgpt_error";
  const clientId = query.get("client_id") || pending.clientId;
  const code = query.get("code");
  if (!clientId || clientId === dynamicClient || !code || !pending.hostId) return "chatgpt_error";
  try {
    const tokens = await tokenRequest(new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, code, code_verifier: pending.verifier, redirect_uri: pending.redirectUri, resource }));
    const scopes = (tokens.scope ?? "").split(/\s+/).filter(Boolean);
    if (!scopes.includes("chatgpt.tokens.use.direct")) return "chatgpt_scope";
    const config = await discovery();
    const { payload } = await jwtVerify(tokens.id_token, createRemoteJWKSet(new URL(config.jwks_uri)), { issuer, audience: clientId });
    if (payload.nonce !== pending.nonce || typeof payload.sub !== "string" || typeof payload.email !== "string" || !tokens.access_token || !tokens.refresh_token || !Number.isFinite(tokens.expires_in)) throw new Error("Invalid token response");
    const session: ChatgptSession = { email: payload.email, subject: payload.sub, client_id: clientId, ext_agent_host_id: pending.hostId, id_token: tokens.id_token, access_token: tokens.access_token, refresh_token: tokens.refresh_token, expires_at: Date.now() + tokens.expires_in * 1000, scopes };
    await updateCredentials(c => { c.chatgpt.active = session; c.chatgpt.registrations[session.subject] = { clientId, email: session.email, idToken: session.id_token }; });
    return null;
  } catch { return "chatgpt_error"; }
}

const globalRefresh = globalThis as typeof globalThis & { __sdisChatgptRefresh?: Promise<ChatgptSession> };
export async function ensureFreshChatgptToken(): Promise<ChatgptSession> {
  const current = (await getCredentials()).chatgpt.active;
  if (!current) throw new UserFacingError("ChatGPT is not connected. Connect it in Settings");
  if (current.expires_at > Date.now() + 300_000) return current;
  if (globalRefresh.__sdisChatgptRefresh) return globalRefresh.__sdisChatgptRefresh;
  const refresh = (async () => {
    try {
      const tokens = await tokenRequest(new URLSearchParams({ grant_type: "refresh_token", client_id: current.client_id, refresh_token: current.refresh_token, resource }));
      if (!tokens.access_token || !tokens.refresh_token || !Number.isFinite(tokens.expires_in)) throw new Error("Invalid refresh response");
      const next = { ...current, access_token: tokens.access_token, refresh_token: tokens.refresh_token, expires_at: Date.now() + tokens.expires_in * 1000, scopes: tokens.scope ? tokens.scope.split(/\s+/).filter(Boolean) : current.scopes };
      if (!next.scopes.includes("chatgpt.tokens.use.direct")) throw new Error("ChatGPT token lacks required scope");
      const saved = await updateCredentials(c => { if (c.chatgpt.active?.refresh_token === current.refresh_token) c.chatgpt.active = next; });
      if (saved.chatgpt.active?.refresh_token !== next.refresh_token) throw new UserFacingError("ChatGPT is not connected. Connect it in Settings");
      return next;
    } catch (error) {
      if (error instanceof UserFacingError && error.message.startsWith("ChatGPT session expired")) await updateCredentials(c => { if (c.chatgpt.active?.refresh_token === current.refresh_token) c.chatgpt.active = null; });
      throw error;
    }
  })();
  globalRefresh.__sdisChatgptRefresh = refresh;
  try { return await refresh; } finally { if (globalRefresh.__sdisChatgptRefresh === refresh) delete globalRefresh.__sdisChatgptRefresh; }
}

export async function logoutChatgpt(): Promise<boolean> {
  const current = (await getCredentials()).chatgpt.active;
  if (!current) return true;
  let revoked = false;
  try {
    const config = await discovery();
    const response = await fetch(config.revocation_endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: current.refresh_token, token_type_hint: "refresh_token", client_id: current.client_id }) });
    revoked = response.ok;
  } catch { /* Local logout still proceeds. */ }
  await updateCredentials(c => { if (c.chatgpt.active?.refresh_token === current.refresh_token) c.chatgpt.active = null; });
  return revoked;
}
