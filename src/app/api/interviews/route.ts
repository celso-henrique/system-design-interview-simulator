import { z } from "zod";
import { INTENSITY_IDS, LANGUAGE_IDS, LEVEL_IDS, ROLE_IDS, isValidLevel } from "@/lib/interview/profile";
import type { InterviewRecord } from "@/lib/interview/types";
import { PROVIDER_IDS } from "@/lib/llm/types";
import { isRegisteredProvider } from "@/lib/llm/registry";
import { getProblem, PROBLEMS } from "@/lib/problems/catalog";
import { DIFFICULTIES } from "@/lib/problems/types";
import { pickRandomProblem } from "@/lib/problems/pick";
import { createInterview, deleteAllInterviews, listInterviews } from "@/lib/store/sessions";
import { getSettings } from "@/lib/store/settings";

const schema = z.object({ problemId: z.string().optional(), random: z.object({ difficulty: z.enum(DIFFICULTIES).optional() }).optional(), durationMin: z.number().int().min(15).max(90), role: z.enum(ROLE_IDS), level: z.enum(LEVEL_IDS), intensity: z.enum(INTENSITY_IDS), language: z.enum(LANGUAGE_IDS), provider: z.enum(PROVIDER_IDS), model: z.string().trim().min(1) }).refine((v) => !!v.problemId !== !!v.random, "Choose a problem or random mode").refine((v) => isValidLevel(v.role, v.level), "This level does not exist for the chosen role");

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success || !isRegisteredProvider(parsed.data.provider)) return Response.json({ error: "Invalid interview settings or provider" }, { status: 400 });
  const data = parsed.data;
  const recent = await listInterviews();
  const problem = data.random ? pickRandomProblem({ problems: PROBLEMS, role: data.role, difficulty: data.random.difficulty, recentIds: recent.slice(0, 5).map((r) => r.problemId) }) : getProblem(data.problemId!);
  if (!problem) return Response.json({ error: "Unknown problem" }, { status: 400 });
  const now = Date.now();
  const record: InterviewRecord = { id: crypto.randomUUID(), createdAt: new Date(now).toISOString(), startedAt: new Date(now).toISOString(), endsAt: new Date(now + data.durationMin * 60_000).toISOString(), status: "in_progress", problemId: problem.id, mode: data.random ? "random" : "chosen", role: data.role, level: data.level, intensity: data.intensity, language: data.language, durationMin: data.durationMin, provider: data.provider, model: data.model, hintsUsed: 0, hintLimit: (await getSettings()).hintLimit, messages: [] };
  await createInterview(record);
  return Response.json({ id: record.id });
}

export async function GET() {
  const records = await listInterviews();
  return Response.json(records.map((r) => ({ id: r.id, problemId: r.problemId, title: getProblem(r.problemId)?.title ?? r.problemId, createdAt: r.createdAt, durationMin: r.durationMin, provider: r.provider, model: r.model, status: r.status, role: r.role, level: r.level, intensity: r.intensity, hireSignal: r.evaluation?.hireSignal, overallScore: r.evaluation?.overallScore })));
}

export async function DELETE() { await deleteAllInterviews(); return Response.json({ ok: true }); }
