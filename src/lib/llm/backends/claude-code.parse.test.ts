import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UserFacingError } from "@/lib/errors";
import { claudeEventError, claudeTextDeltas } from "./claude-code";

describe("Claude stream parser", () => {
  it("extracts text deltas and ignores other events", () => {
    const events = [
      { type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "Hello" } } },
      { type: "stream_event", event: { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "private" } } },
      { type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: " there" } } },
    ];
    expect(events.flatMap(claudeTextDeltas).join("")).toBe("Hello there");
  });
  it("handles the captured CLI stream", () => {
    const events: unknown[] = readFileSync("tests/fixtures/claude-stream.jsonl", "utf8").trim().split("\n").map((line) => JSON.parse(line));
    const text = events.flatMap(claudeTextDeltas).join("");
    // The captured invocation failed authentication, so it contains no streamed deltas.
    expect(text).toBe("");
    const error = events.map(claudeEventError).find(Boolean);
    expect(error).toBeInstanceOf(UserFacingError);
    expect(error?.message).toContain("Failed to authenticate");
    expect(error?.message).toContain("Run `claude` to sign in again");
  });
  it("concatenates documented stream deltas", () => {
    const events: unknown[] = readFileSync("tests/fixtures/claude-stream-success.jsonl", "utf8").trim().split("\n").map((line) => JSON.parse(line));
    expect(events.flatMap(claudeTextDeltas).join("")).toBe("Hello, world!");
  });
});
