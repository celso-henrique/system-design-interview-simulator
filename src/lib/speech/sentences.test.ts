import { expect, it } from "vitest";
import { sentenceBoundary } from "./useSpeech";

it("speaks only completed sentences of a streaming reply", () => {
  const text = "Sounds good. What about 1.5k QPS? Let me";
  const end = sentenceBoundary(text, 0);
  expect(text.slice(0, end)).toBe("Sounds good. What about 1.5k QPS? ");
  expect(sentenceBoundary(text, end)).toBe(end);
  expect(sentenceBoundary("No sentence yet", 0)).toBe(0);
});
