import { getBackend, isRegisteredProvider } from "@/lib/llm/registry";
import { toUserMessage } from "@/lib/errors";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isRegisteredProvider(id)) return Response.json({ error: "Unknown provider" }, { status: 400 });
  try {
    const backend = getBackend(id);
    const body = await request.json().catch(() => ({})) as { model?: unknown };
    const models = await backend.listModels();
    const model = typeof body.model === "string" && body.model.trim() ? body.model.trim() : models[0]?.id;
    if (!model) throw new Error("No model available");
    let sample = "";
    for await (const chunk of backend.streamText({ system: "Reply with exactly: OK", turns: [{ role: "candidate", content: "ping" }], model, signal: AbortSignal.timeout(60_000) })) sample += chunk;
    return Response.json({ ok: true, sample: sample.slice(0, 200) });
  } catch (error) { return Response.json({ ok: false, error: toUserMessage(error) }); }
}
