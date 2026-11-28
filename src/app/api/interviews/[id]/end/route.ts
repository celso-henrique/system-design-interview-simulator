import { z } from "zod";
import { endInterview } from "@/lib/interview/engine";
import { getInterview } from "@/lib/store/sessions";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = z.object({ reason: z.enum(["timeout", "candidate_ended"]) }).safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid end reason" }, { status: 400 });
  if (!await getInterview(id)) return Response.json({ error: "Interview not found" }, { status: 404 });
  await endInterview(id, parsed.data.reason);
  return Response.json({ ok: true }, { status: 202 });
}
