import { randomUUID } from "node:crypto";
import { readJson, writeJsonAtomic } from "./fsjson";
import { paths } from "./paths";

/** Stable per-installation id, sent as `ext_agent_host_id` to Sign in with ChatGPT. */
export async function getHostId(): Promise<string> {
  const stored = await readJson<{ extAgentHostId?: string }>(paths.host(), {});
  if (stored.extAgentHostId) return stored.extAgentHostId;
  const extAgentHostId = `urn:uuid:${randomUUID()}`;
  await writeJsonAtomic(paths.host(), { extAgentHostId });
  return extAgentHostId;
}
