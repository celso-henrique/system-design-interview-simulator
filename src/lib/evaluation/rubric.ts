export const DIMENSIONS = [
  { id: "requirements", label: "Requirements & scoping", weight: 15 },
  { id: "estimation", label: "Capacity estimation", weight: 5 },
  { id: "api_data_model", label: "API & data model", weight: 15 },
  { id: "high_level_design", label: "High-level architecture", weight: 20 },
  { id: "deep_dives", label: "Deep dives & scalability", weight: 20 },
  { id: "tradeoffs", label: "Trade-offs & justification", weight: 10 },
  { id: "communication", label: "Communication & driving the interview", weight: 10 },
  { id: "time_management", label: "Time management", weight: 5 },
] as const;
export type DimensionId = (typeof DIMENSIONS)[number]["id"];
export const DIMENSION_IDS = DIMENSIONS.map((d) => d.id) as [DimensionId, ...DimensionId[]];

export const SCORES = ["1", "2", "3", "4", "not_assessed"] as const;
export type Score = (typeof SCORES)[number];

export const HIRE_SIGNALS = ["strong_no_hire", "no_hire", "lean_no_hire", "lean_hire", "hire", "strong_hire"] as const;
export type HireSignal = (typeof HIRE_SIGNALS)[number];

export const HIRE_SIGNAL_LABELS: Record<HireSignal, string> = {
  strong_no_hire: "Strong no hire",
  no_hire: "No hire",
  lean_no_hire: "Lean no hire",
  lean_hire: "Lean hire",
  hire: "Hire",
  strong_hire: "Strong hire",
};

/**
 * Weighted mean of the assessed dimensions, with scores 1–4 mapped linearly to 0–100.
 * Dimensions marked `not_assessed` are skipped and the remaining weights renormalized.
 */
export function computeOverallScore(dimensions: readonly { id: DimensionId; score: Score }[]): number {
  let weighted = 0;
  let totalWeight = 0;
  for (const dim of DIMENSIONS) {
    const entry = dimensions.find((d) => d.id === dim.id);
    if (!entry || entry.score === "not_assessed") continue;
    weighted += ((Number(entry.score) - 1) / 3) * 100 * dim.weight;
    totalWeight += dim.weight;
  }
  return totalWeight === 0 ? 0 : Math.round(weighted / totalWeight);
}
