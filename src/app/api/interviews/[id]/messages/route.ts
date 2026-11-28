import { z } from "zod";
import { toUserMessage } from "@/lib/errors";
import { acquireTurn } from "@/lib/interview/engine";
import { buildInterviewerSystem, buildTurnsForModel } from "@/lib/interview/prompts";
import type { Message, TurnStreamEvent } from "@/lib/interview/types";
import { getBackend } from "@/lib/llm/registry";
import { getProblem } from "@/lib/problems/catalog";
import { getInterview, updateInterview } from "@/lib/store/sessions";

const schema = z.object({ kind: z.enum(["start", "message", "hint_request"]), text: z.string().optional(), canvasText: z.string() }).refine((v) => v.kind !== "message" || !!v.text?.trim(), "Message cannot be empty");
class TurnError extends Error { constructor(message: string, readonly status: number) { super(message); } }

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid message" }, { status: 400 });
  if (!await getInterview(id)) return Response.json({ error: "Interview not found" }, { status: 404 });
  const release = acquireTurn(id);
  if (!release) return Response.json({ error: "A turn is already in progress" }, { status: 409 });
  const { kind, canvasText } = parsed.data;
  let candidate: Message | undefined;
  let record;
  try {
    record = await updateInterview(id, (current) => {
      if (current.status !== "in_progress" || Date.now() > Date.parse(current.endsAt) + 30_000) throw new TurnError("Interview has ended", 409);
      if (kind === "start" && current.messages.length) throw new TurnError("Interview has already started", 400);
      if (kind === "hint_request" && current.hintsUsed >= current.hintLimit) throw new TurnError("No hints remaining", 400);
      if (kind !== "start") {
        candidate = { id: crypto.randomUUID(), role: "candidate", content: kind === "hint_request" ? "(Candidate requested a hint)" : parsed.data.text!.trim(), at: new Date().toISOString(), canvasText, ...(kind === "hint_request" ? { kind: "hint_request" as const } : {}) };
        current.messages.push(candidate);
        if (kind === "hint_request") current.hintsUsed++;
      }
    });
  } catch (error) {
    release();
    return Response.json({ error: error instanceof TurnError ? error.message : toUserMessage(error) }, { status: error instanceof TurnError ? error.status : 500 });
  }
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: TurnStreamEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      let committed = false;
      try {
        const problem = getProblem(record.problemId);
        if (!problem) throw new Error("Problem not found");
        const backend = getBackend(record.provider);
        let content = "";
        for await (const delta of backend.streamText({ system: buildInterviewerSystem({ problem, role: record.role, level: record.level, intensity: record.intensity, language: record.language, durationMin: record.durationMin, hintLimit: record.hintLimit }), turns: buildTurnsForModel(record, { canvasText, now: Date.now() }), model: record.model, signal: request.signal })) {
          if (request.signal.aborted) throw request.signal.reason;
          content += delta;
          send({ t: "delta", v: delta });
        }
        if (request.signal.aborted) throw request.signal.reason;
        const message: Message = { id: crypto.randomUUID(), role: "interviewer", content, at: new Date().toISOString() };
        await updateInterview(id, (current) => { current.messages.push(message); });
        committed = true;
        send({ t: "done", message });
      } catch (error) {
        if (candidate && !committed) await updateInterview(id, (current) => {
          const index = current.messages.findIndex((m) => m.id === candidate!.id);
          if (index >= 0) { current.messages.splice(index, 1); if (candidate!.kind === "hint_request") current.hintsUsed--; }
        });
        try { send({ t: "error", message: toUserMessage(error) }); } catch { /* disconnected */ }
      } finally {
        release();
        try { controller.close(); } catch { /* disconnected */ }
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
