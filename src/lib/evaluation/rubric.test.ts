import { expect, it } from "vitest";
import { computeOverallScore, DIMENSIONS } from "./rubric";
it("computes weighted and renormalized scores", () => {
  expect(computeOverallScore(DIMENSIONS.map(({ id }) => ({ id, score: "4" })))).toBe(100);
  expect(computeOverallScore(DIMENSIONS.map(({ id }) => ({ id, score: "1" })))).toBe(0);
  expect(computeOverallScore([{ id: "requirements", score: "4" }, { id: "estimation", score: "not_assessed" }])).toBe(100);
  expect(computeOverallScore([])).toBe(0);
});
