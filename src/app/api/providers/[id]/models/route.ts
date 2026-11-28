import { getBackend, isRegisteredProvider } from "@/lib/llm/registry";
import { toUserMessage } from "@/lib/errors";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isRegisteredProvider(id)) return Response.json({ error: "Unknown provider" }, { status: 400 });
  try { return Response.json(await getBackend(id).listModels()); }
  catch (error) { return Response.json({ error: toUserMessage(error) }, { status: 502 }); }
}
