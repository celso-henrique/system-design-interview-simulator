import "server-only";
import type { ApiKeyProvider } from "@/lib/llm/types";
import { readJson, writeJsonAtomic } from "./fsjson";
import { paths } from "./paths";

export type ChatgptSession = {
  email: string;
  subject: string;
  client_id: string;
  ext_agent_host_id: string;
  id_token: string;
  access_token: string;
  refresh_token: string;
  /** Epoch milliseconds. */
  expires_at: number;
  scopes: string[];
};

export type Credentials = {
  apiKeys: Partial<Record<ApiKeyProvider, string>>;
  chatgpt: {
    /** Issued OAuth client per ChatGPT account (`sub`), reused on later sign-ins. */
    registrations: Record<string, { clientId: string; email: string; idToken: string }>;
    active: ChatgptSession | null;
  };
};

const EMPTY: Credentials = { apiKeys: {}, chatgpt: { registrations: {}, active: null } };

const g = globalThis as unknown as { __sdisCredentialsLock?: Promise<unknown> };

export async function getCredentials(): Promise<Credentials> {
  const stored = await readJson<Partial<Credentials>>(paths.credentials(), {});
  return {
    apiKeys: { ...stored.apiKeys },
    chatgpt: { ...EMPTY.chatgpt, ...stored.chatgpt },
  };
}

/** Read-modify-write of credentials.json (mode 0600), serialized within this process. */
export function updateCredentials(fn: (c: Credentials) => Credentials | void): Promise<Credentials> {
  const run = (g.__sdisCredentialsLock ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      const current = await getCredentials();
      const next = fn(current) ?? current;
      await writeJsonAtomic(paths.credentials(), next, 0o600);
      return next;
    });
  g.__sdisCredentialsLock = run;
  return run;
}
