import { ROLES, type RoleId } from "@/lib/interview/profile";
import type { Category, Difficulty, Problem } from "./types";

export function pickRandomProblem({ problems, role, difficulty, recentIds, rng = Math.random }: {
  problems: readonly Problem[];
  role: RoleId;
  difficulty?: Difficulty;
  recentIds: readonly string[];
  rng?: () => number;
}): Problem {
  const matchingDifficulty = problems.filter((problem) => !difficulty || problem.difficulty === difficulty);
  const categories: readonly Category[] | null = ROLES[role].categories;
  let pool = categories ? matchingDifficulty.filter((problem) => categories.includes(problem.category)) : matchingDifficulty;
  if (pool.length === 0) pool = matchingDifficulty;
  if (pool.length === 0) throw new Error("No problems match the selected difficulty");
  const recent = new Set(recentIds.slice(0, 5));
  const fresh = pool.filter((problem) => !recent.has(problem.id));
  if (fresh.length > 0) pool = fresh;
  return pool[Math.floor(rng() * pool.length)];
}
