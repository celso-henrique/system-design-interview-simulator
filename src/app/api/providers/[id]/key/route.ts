import { API_KEY_PROVIDERS, type ApiKeyProvider } from "@/lib/llm/types";
import { API_KEY_ENV } from "@/lib/llm/keys";
import { updateCredentials } from "@/lib/store/credentials";

type Context = { params: Promise<{ id: string }> };
function isKeyProvider(id: string): id is ApiKeyProvider { return (API_KEY_PROVIDERS as readonly string[]).includes(id); }
export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  if (!isKeyProvider(id)) return Response.json({ error: "Unknown API key provider" }, { status: 400 });
  if (process.env[API_KEY_ENV[id]]?.trim()) return Response.json({ error: "API key is set via environment" }, { status: 409 });
  const body = await request.json().catch(() => null) as { apiKey?: unknown } | null;
  if (typeof body?.apiKey !== "string" || !body.apiKey.trim()) return Response.json({ error: "API key is required" }, { status: 400 });
  const key = body.apiKey.trim();
  await updateCredentials(c => { c.apiKeys[id] = key; });
  return Response.json({ ok: true });
}
export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!isKeyProvider(id)) return Response.json({ error: "Unknown API key provider" }, { status: 400 });
  await updateCredentials(c => { delete c.apiKeys[id]; });
  return Response.json({ ok: true });
}
