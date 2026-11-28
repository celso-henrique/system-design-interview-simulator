import { scheduleEvaluation } from "@/lib/evaluation/run";
import { updateInterview } from "@/lib/store/sessions";
import type { EndReason } from "./types";

const globalLocks = globalThis as typeof globalThis & { __sdisTurns?: Map<string, Promise<void>> };
const turns = globalLocks.__sdisTurns ??= new Map();

export function acquireTurn(id: string): (() => void) | null {
  if (turns.has(id)) return null;
  const { promise, resolve: release } = Promise.withResolvers<void>();
  turns.set(id, promise);
  return () => { if (turns.get(id) === promise) turns.delete(id); release(); };
}

export async function endInterview(id: string, reason: EndReason) {
  let release = acquireTurn(id);
  while (!release) {
    await turns.get(id);
    release = acquireTurn(id);
  }
  let changed = false;
  try {
    const record = await updateInterview(id, (current) => {
      if (current.status !== "in_progress") return;
      current.status = "evaluating";
      current.endedAt = new Date().toISOString();
      current.endReason = reason;
      changed = true;
    });
    if (changed) scheduleEvaluation(id);
    return record;
  } finally {
    release();
  }
}

export async function retryEvaluation(id: string): Promise<boolean> {
  let changed = false;
  await updateInterview(id, (current) => {
    if (current.status !== "evaluation_failed") return;
    current.status = "evaluating";
    delete current.evaluationError;
    changed = true;
  });
  if (changed) scheduleEvaluation(id);
  return changed;
}
