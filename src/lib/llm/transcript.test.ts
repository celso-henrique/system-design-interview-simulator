import { describe, expect, it } from "vitest";
import { z } from "zod";
import { extractJson, generateJsonViaPrompt, JOIN_TURN, JsonExtractError, toModelTurns } from "./transcript";
import type { GenerateArgs } from "./types";

const schema = z.object({ value: z.number() });
describe("transcript helpers", () => {
  it("extracts fenced JSON surrounded by prose", () => {
    expect(extractJson('Here is the result:\n```json\n{"value": 3}\n```\nDone.', schema)).toEqual({ value: 3 });
  });
  it("rejects schema-invalid JSON", () => {
    expect(() => extractJson('{"value":"wrong"}', schema)).toThrow(JsonExtractError);
  });
  it("begins an empty transcript with the join turn", () => {
    expect(toModelTurns([])[0]).toEqual({ role: "user", content: JOIN_TURN });
  });
  it("retries once with the parse error", async () => {
    const calls: GenerateArgs[] = [];
    const backend = { async *streamText(args: GenerateArgs) { calls.push(args); yield calls.length === 1 ? '{"value":"wrong"}' : '{"value":42}'; } };
    expect(await generateJsonViaPrompt(backend, { system: "test", turns: [], model: "test", signal: new AbortController().signal, schema })).toEqual({ value: 42 });
    expect(calls).toHaveLength(2);
    expect(calls[1].turns[1].content).toContain("could not be used");
    expect(calls[0].system).toContain("JSON Schema");
  });
});
