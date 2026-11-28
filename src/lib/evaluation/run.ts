import { after } from "next/server";
import { serializeCanvas } from "@/lib/canvas/serialize";
import { toUserMessage } from "@/lib/errors";
import { LANGUAGES, ROLES, candidateTitle, levelInfo } from "@/lib/interview/profile";
import { formatClock } from "@/lib/interview/timeline";
import { getBackend } from "@/lib/llm/registry";
import { getProblem } from "@/lib/problems/catalog";
import { RESOURCES } from "@/lib/resources/catalog";
import { getInterview, updateInterview } from "@/lib/store/sessions";
import { computeOverallScore } from "./rubric";
import { EvaluationSchema, normalizeEvaluation } from "./schema";

const g = globalThis as typeof globalThis & { __sdisEvaluations?: Set<string> };
const running = (g.__sdisEvaluations ??= new Set());

/** Runs the evaluation after the current response is sent and tracks it as in progress. */
export function scheduleEvaluation(id: string): void {
  running.add(id);
  after(() => runEvaluation(id).finally(() => running.delete(id)));
}

/** False when an interview is `evaluating` but no evaluation runs in this process (e.g. after a restart). */
export function isEvaluationRunning(id: string): boolean {
  return running.has(id);
}

export async function runEvaluation(id: string): Promise<void> {
  try {
    const record = await getInterview(id);
    if (!record || record.status !== "evaluating") return;
    const problem = getProblem(record.problemId);
    if (!problem) throw new Error("Problem not found");
    const resources = RESOURCES.filter((r) => problem.resourceIds.includes(r.id) || r.topics.includes("general"));
    const transcript = record.messages.map((m) => `[${formatClock(Date.parse(m.at) - Date.parse(record.startedAt))}] ${m.role}: ${m.content}`).join("\n");
    const system = `You are a calibrated senior interviewer evaluating a ${candidateTitle(record.role, record.level)}. Expected bar: ${levelInfo(record.role, record.level).expectations} Emphasize ${ROLES[record.role].focus} Interview difficulty ${record.intensity} is context only and does not change the bar. Supportive proactive hints count like requested hints. Base every score on evidence and quote the candidate. Account for hints used, actual time and end reason. Judge against the problem facts and expectations. Write the report in ${LANGUAGES[record.language].label}. Pick resourceIds only from the supplied list, targeting weaknesses.`;
    const content = `Problem facts: ${JSON.stringify(problem)}\nHints used: ${record.hintsUsed} of ${record.hintLimit}\nTime used: ${formatClock(Date.parse(record.endedAt ?? new Date().toISOString()) - Date.parse(record.startedAt))}\nEnd reason: ${record.endReason}\nTranscript:\n${transcript}\nFinal whiteboard:\n${serializeCanvas(record.scene?.elements ?? []) || "(the candidate did not use the whiteboard)"}\nAllowed resources (id | title | topics):\n${resources.map((r) => `${r.id} | ${r.title} | ${r.topics.join(", ")}`).join("\n")}`;
    const result = await getBackend(record.provider).generateJson({ system, turns: [{ role: "candidate", content }], model: record.model, signal: AbortSignal.timeout(180_000), schema: EvaluationSchema });
    const evaluation = normalizeEvaluation(result, resources.map((r) => r.id));
    await updateInterview(id, (current) => { if (current.status === "evaluating") { current.evaluation = { ...evaluation, overallScore: computeOverallScore(evaluation.dimensions), generatedAt: new Date().toISOString() }; current.status = "completed"; delete current.evaluationError; } });
  } catch (error) {
    await updateInterview(id, (current) => { if (current.status === "evaluating") { current.status = "evaluation_failed"; current.evaluationError = toUserMessage(error); } });
  }
}
