import { isEvaluationRunning } from "@/lib/evaluation/run";
import { endInterview } from "@/lib/interview/engine";
import { getProblem } from "@/lib/problems/catalog";
import { deleteInterview, getInterview, updateInterview } from "@/lib/store/sessions";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  let record = await getInterview(id);
  if (!record) return Response.json({ error: "Interview not found" }, { status: 404 });
  if (record.status === "in_progress" && Date.now() > Date.parse(record.endsAt) + 30_000) record = await endInterview(id, "timeout");
  if (record.status === "evaluating" && !isEvaluationRunning(id)) {
    record = await updateInterview(id, (current) => {
      if (current.status !== "evaluating") return;
      current.status = "evaluation_failed";
      current.evaluationError = "The evaluation was interrupted (the app was restarted). Retry the evaluation.";
    });
  }
  const problem = getProblem(record.problemId);
  return Response.json({ ...record, problemTitle: problem?.title ?? record.problemId, problemPrompt: problem?.prompt ?? "" });
}
export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!await getInterview(id)) return Response.json({ error: "Interview not found" }, { status: 404 });
  await deleteInterview(id);
  return Response.json({ ok: true });
}
