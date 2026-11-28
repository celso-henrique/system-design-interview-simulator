import { describe, expect, it } from "vitest";
import { PROBLEMS } from "./catalog";
import { pickRandomProblem } from "./pick";

function seeded(seed: number): () => number {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

describe("pickRandomProblem", () => {
  it("filters by role and difficulty", () => {
    const rng = seeded(42);
    for (let i = 0; i < 100; i++) {
      const result = pickRandomProblem({ problems: PROBLEMS, role: "data", difficulty: "hard", recentIds: [], rng });
      expect(result.difficulty).toBe("hard");
      expect(["data-and-analytics", "infrastructure"]).toContain(result.category);
    }
  });

  it("falls back to difficulty when the role has no matches", () => {
    const candidates = PROBLEMS.filter((p) => p.id === "url-shortener" || p.id === "unique-id-generator");
    const result = pickRandomProblem({ problems: candidates, role: "data", difficulty: "easy", recentIds: [], rng: seeded(3) });
    // Use a role with no matching category among these candidates.
    const fallback = pickRandomProblem({ problems: [candidates[0]], role: "data", difficulty: "easy", recentIds: [], rng: seeded(3) });
    expect(result.id).toBe("unique-id-generator");
    expect(fallback.id).toBe("url-shortener");
  });

  it("excludes the five most recent unless all candidates are recent", () => {
    const candidates = PROBLEMS.slice(0, 3);
    const rng = seeded(123);
    expect(pickRandomProblem({ problems: candidates, role: "backend", recentIds: [candidates[0].id, candidates[1].id], rng }).id).toBe(candidates[2].id);
    expect(candidates).toContain(pickRandomProblem({ problems: candidates, role: "backend", recentIds: candidates.map((p) => p.id), rng }));
  });
});
