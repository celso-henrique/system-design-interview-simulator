import { retryEvaluation } from "@/lib/interview/engine";
import { getInterview } from "@/lib/store/sessions";
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!await getInterview(id)) return Response.json({ error: "Interview not found" }, { status: 404 });
  if (!await retryEvaluation(id)) return Response.json({ error: "Evaluation is not ready to retry" }, { status: 409 });
  return Response.json({ ok: true }, { status: 202 });
}
