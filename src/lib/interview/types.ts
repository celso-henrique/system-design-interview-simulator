import type { StoredEvaluation } from "@/lib/evaluation/schema";
import type { ProviderId } from "@/lib/llm/types";
import type { Intensity, Language, Level, RoleId } from "./profile";

export type Role = "interviewer" | "candidate";

export type Message = {
  id: string;
  role: Role;
  content: string;
  /** ISO timestamp. */
  at: string;
  kind?: "hint_request";
  /** Serialized whiteboard sent along with a candidate message. */
  canvasText?: string;
};

export type InterviewStatus = "in_progress" | "evaluating" | "completed" | "evaluation_failed";
export type EndReason = "timeout" | "candidate_ended";

export type Scene = { elements: unknown[]; appState: Record<string, unknown> };

export type InterviewRecord = {
  id: string;
  createdAt: string;
  startedAt: string;
  endsAt: string;
  endedAt?: string;
  endReason?: EndReason;
  status: InterviewStatus;
  problemId: string;
  mode: "random" | "chosen";
  role: RoleId;
  level: Level;
  intensity: Intensity;
  language: Language;
  durationMin: number;
  provider: ProviderId;
  model: string;
  hintsUsed: number;
  hintLimit: number;
  messages: Message[];
  scene?: Scene;
  evaluation?: StoredEvaluation;
  evaluationError?: string;
};

export type InterviewSummary = Pick<
  InterviewRecord,
  "id" | "problemId" | "createdAt" | "durationMin" | "provider" | "model" | "status" | "role" | "level" | "intensity"
> & {
  title: string;
  hireSignal?: StoredEvaluation["hireSignal"];
  overallScore?: number;
};

/** One line of the NDJSON stream returned by POST /api/interviews/[id]/messages. */
export type TurnStreamEvent =
  | { t: "delta"; v: string }
  | { t: "done"; message: Message }
  | { t: "error"; message: string };
