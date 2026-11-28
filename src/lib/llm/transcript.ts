import { z } from "zod";
import type { ChatTurn, GenerateArgs, LlmBackend } from "./types";

export const JOIN_TURN = "(The candidate has joined the interview. Begin.)";

export type ModelTurn = { role: "user" | "assistant"; content: string };

/**
 * Maps interview turns to chat roles. The synthetic join turn comes first so that the
 * conversation always starts with a user message (required by Anthropic).
 */
export function toModelTurns(turns: readonly ChatTurn[]): ModelTurn[] {
  const mapped = turns.map<ModelTurn>((t) => ({
    role: t.role === "interviewer" ? "assistant" : "user",
    content: t.content,
  }));
  if (mapped[0]?.role === "user") return mapped;
  return [{ role: "user", content: JOIN_TURN }, ...mapped];
}

/** Single-prompt rendering for CLI/SDK bridges that take one prompt per call. */
export function renderTranscriptPrompt(turns: readonly ChatTurn[]): string {
  const lines = toModelTurns(turns).map(
    (t) => `${t.role === "assistant" ? "Interviewer" : "Candidate"}: ${t.content}`,
  );
  return `<transcript>\n${lines.join("\n\n")}\n</transcript>\nReply as the Interviewer with your next message only. No speaker label.`;
}

export class JsonExtractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JsonExtractError";
  }
}

/** Pulls the first JSON object out of model text (fences and prose allowed) and validates it. */
export function extractJson<T>(text: string, schema: z.ZodType<T>): T {
  const unfenced = text.replace(/```(?:json)?/gi, "");
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end <= start) throw new JsonExtractError("No JSON object found in the response.");
  let value: unknown;
  try {
    value = JSON.parse(unfenced.slice(start, end + 1));
  } catch (error) {
    throw new JsonExtractError(`Invalid JSON: ${(error as Error).message}`);
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new JsonExtractError(`JSON does not match the schema: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

async function collect(stream: AsyncIterable<string>): Promise<string> {
  let text = "";
  for await (const chunk of stream) text += chunk;
  return text;
}

/**
 * Structured output by prompting: appends the JSON Schema to the system prompt, parses the
 * streamed reply, and retries once with the parse error.
 */
export async function generateJsonViaPrompt<T>(
  backend: Pick<LlmBackend, "streamText">,
  args: GenerateArgs & { schema: z.ZodType<T> },
): Promise<T> {
  const { schema, ...rest } = args;
  const system = `${rest.system}\n\nRespond with only one JSON object matching this JSON Schema:\n${JSON.stringify(z.toJSONSchema(schema))}`;
  const first = await collect(backend.streamText({ ...rest, system }));
  try {
    return extractJson(first, schema);
  } catch (error) {
    if (!(error instanceof JsonExtractError)) throw error;
    const retryTurns: ChatTurn[] = [
      ...rest.turns,
      { role: "interviewer", content: first },
      {
        role: "candidate",
        content: `Your previous reply could not be used: ${error.message}\nReply again with only the corrected JSON object.`,
      },
    ];
    const second = await collect(backend.streamText({ ...rest, system, turns: retryTurns }));
    return extractJson(second, schema);
  }
}
