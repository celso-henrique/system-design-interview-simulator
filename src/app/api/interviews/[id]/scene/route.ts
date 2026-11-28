import { z } from "zod";
import { getInterview, updateInterview } from "@/lib/store/sessions";
const schema = z.object({ elements: z.array(z.unknown()), appState: z.record(z.string(), z.unknown()) });
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid scene" }, { status: 400 });
  if (!await getInterview(id)) return Response.json({ error: "Interview not found" }, { status: 404 });
  let saved = false;
  const record = await updateInterview(id, (current) => {
    if (current.status !== "in_progress") return;
    const color = parsed.data.appState.viewBackgroundColor;
    current.scene = { elements: parsed.data.elements, appState: color === undefined ? {} : { viewBackgroundColor: color } };
    saved = true;
  });
  return saved ? Response.json(record.scene) : Response.json({ error: "Interview has ended" }, { status: 409 });
}
