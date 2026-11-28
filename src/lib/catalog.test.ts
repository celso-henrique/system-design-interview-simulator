import { describe, expect, it } from "vitest";
import { PROBLEMS } from "@/lib/problems/catalog";
import { CATEGORIES } from "@/lib/problems/types";
import { RESOURCES } from "@/lib/resources/catalog";

describe("content catalogs", () => {
  it("has unique problem and resource ids", () => {
    expect(new Set(PROBLEMS.map((p) => p.id)).size).toBe(PROBLEMS.length);
    expect(new Set(RESOURCES.map((r) => r.id)).size).toBe(RESOURCES.length);
    expect(PROBLEMS).toHaveLength(38);
  });

  it("has valid categories, concrete facts, and existing resources", () => {
    const resources = new Set(RESOURCES.map((r) => r.id));
    for (const problem of PROBLEMS) {
      expect(problem.category in CATEGORIES).toBe(true);
      for (const facts of [problem.functionalRequirements, problem.nonFunctionalRequirements, problem.scale, problem.outOfScope, problem.deepDives, problem.pitfalls]) {
        expect(facts.length).toBeGreaterThanOrEqual(3);
        expect(facts.length).toBeLessThanOrEqual(6);
        expect(facts.every((fact) => fact.trim().length > 0)).toBe(true);
      }
      expect(problem.resourceIds.length).toBeGreaterThanOrEqual(2);
      for (const id of problem.resourceIds) expect(resources.has(id)).toBe(true);
    }
  });

  it("uses HTTPS resource links", () => {
    for (const resource of RESOURCES) expect(resource.url.startsWith("https://")).toBe(true);
  });
});
