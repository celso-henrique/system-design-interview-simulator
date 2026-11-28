import { expect, it } from "vitest";
import { INTENSITIES, LEVELS, ROLES, candidateTitle, levelOptions, normalizeLevel } from "./profile";
import { buildInterviewerSystem, buildTurnsForModel } from "./prompts";
import type { InterviewRecord } from "./types";
import type { Problem } from "@/lib/problems/types";
const problem: Problem = { id: "x", title: "X", difficulty: "easy", category: "infrastructure", prompt: "Design X", functionalRequirements: [], nonFunctionalRequirements: [], scale: [], outOfScope: [], deepDives: [], pitfalls: [], resourceIds: [] };
it("calibrates prompts to the candidate profile", () => {
  const prompt = buildInterviewerSystem({ problem, role: "data", level: "staff", intensity: "bar_raiser", language: "en", durationMin: 45, hintLimit: 3 });
  expect(prompt).toContain(ROLES.data.focus);
  expect(prompt).toContain(LEVELS.staff.expectations);
  expect(prompt).toContain(INTENSITIES.bar_raiser.behavior);
});
it("uses the management ladder for engineering managers", () => {
  expect(levelOptions("manager").map((o) => o.label)).toEqual(["Engineering Manager", "Senior Engineering Manager", "Director of Engineering"]);
  expect(normalizeLevel("manager", "junior")).toBe("senior");
  expect(candidateTitle("manager", "staff")).toBe("Senior Engineering Manager");
  expect(buildInterviewerSystem({ problem, role: "manager", level: "senior", intensity: "standard", language: "en", durationMin: 45, hintLimit: 3 })).toContain("Engineering Manager candidate");
});
it("wraps the latest candidate message with context", () => {
  const record = { startedAt: "2026-01-01T00:00:00Z", durationMin: 45, hintsUsed: 1, hintLimit: 3, messages: [{ role: "candidate", content: "What scale?" }] } as InterviewRecord;
  const turns = buildTurnsForModel(record, { canvasText: "API", now: Date.parse("2026-01-01T00:12:30Z") });
  expect(turns[0].content).toContain("<context>");
  expect(turns[0].content).toContain("<candidate_message>\nWhat scale?\n</candidate_message>");
  expect(turns[0].content).toContain("API");
});
