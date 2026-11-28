import { readdir, rm } from "node:fs/promises";
import type { InterviewRecord } from "@/lib/interview/types";
import { readJson, writeJsonAtomic } from "./fsjson";
import { paths } from "./paths";

const ID_RE = /^[a-zA-Z0-9-]{1,64}$/;

const g = globalThis as unknown as { __sdisInterviewLocks?: Map<string, Promise<unknown>> };
const locks = (g.__sdisInterviewLocks ??= new Map());

function sessionPath(id: string): string {
  if (!ID_RE.test(id)) throw new Error(`Invalid interview id: ${id}`);
  return paths.session(id);
}

export async function createInterview(record: InterviewRecord): Promise<InterviewRecord> {
  await writeJsonAtomic(sessionPath(record.id), record);
  return record;
}

export async function getInterview(id: string): Promise<InterviewRecord | null> {
  if (!ID_RE.test(id)) return null;
  return readJson<InterviewRecord | null>(sessionPath(id), null);
}

/** All interviews, newest first. */
export async function listInterviews(): Promise<InterviewRecord[]> {
  const files = (await readdir(paths.sessionsDir())).filter((f) => f.endsWith(".json"));
  const records = await Promise.all(files.map((f) => getInterview(f.slice(0, -".json".length))));
  return records
    .filter((r): r is InterviewRecord => r !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Read-modify-write of one interview, serialized per id within this process.
 * `fn` may mutate the record or return a replacement; returns the saved record.
 * Throws if the interview does not exist.
 */
export function updateInterview(
  id: string,
  fn: (record: InterviewRecord) => InterviewRecord | void | Promise<InterviewRecord | void>,
): Promise<InterviewRecord> {
  const run = (locks.get(id) ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      const current = await getInterview(id);
      if (!current) throw new Error(`Interview not found: ${id}`);
      const next = (await fn(current)) ?? current;
      await writeJsonAtomic(sessionPath(id), next);
      return next;
    });
  locks.set(id, run);
  void run.finally(() => {
    if (locks.get(id) === run) locks.delete(id);
  }).catch(() => undefined);
  return run;
}

export async function deleteInterview(id: string): Promise<void> {
  await rm(sessionPath(id), { force: true });
}

export async function deleteAllInterviews(): Promise<void> {
  await rm(paths.sessionsDir(), { recursive: true, force: true });
}
