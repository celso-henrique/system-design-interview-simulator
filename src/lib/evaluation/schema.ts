import { z } from "zod";
import { DIMENSIONS, DIMENSION_IDS, HIRE_SIGNALS, SCORES } from "./rubric";

// Enums instead of numeric bounds: structured output support varies across providers.
export const EvaluationSchema = z.object({
  summary: z.string(),
  hireSignal: z.enum(HIRE_SIGNALS),
  dimensions: z.array(
    z.object({
      id: z.enum(DIMENSION_IDS),
      score: z.enum(SCORES),
      evidence: z.array(z.string()),
      feedback: z.string(),
    }),
  ),
  strengths: z.array(z.string()),
  improvements: z.array(z.object({ title: z.string(), detail: z.string(), example: z.string() })),
  missedTopics: z.array(z.string()),
  idealDesignOutline: z.array(z.string()),
  resourceIds: z.array(z.string()),
});
export type Evaluation = z.infer<typeof EvaluationSchema>;

export type StoredEvaluation = Evaluation & { overallScore: number; generatedAt: string };

/**
 * Makes a parsed evaluation consistent: one entry per dimension in rubric order
 * (missing ones become `not_assessed`), and at most 6 resources from the allowed list.
 */
export function normalizeEvaluation(evaluation: Evaluation, allowedResourceIds: readonly string[]): Evaluation {
  const dimensions = DIMENSIONS.map(
    (dim) =>
      evaluation.dimensions.find((d) => d.id === dim.id) ?? {
        id: dim.id,
        score: "not_assessed" as const,
        evidence: [],
        feedback: "Not evaluated",
      },
  );
  const allowed = new Set(allowedResourceIds);
  const resourceIds = [...new Set(evaluation.resourceIds)].filter((id) => allowed.has(id)).slice(0, 6);
  return { ...evaluation, dimensions, resourceIds };
}
