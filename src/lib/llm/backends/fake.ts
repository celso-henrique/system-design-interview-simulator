import { DIMENSIONS } from "@/lib/evaluation/rubric";
import type { LlmBackend } from "../types";

export const fakeBackend: LlmBackend = {
  id: "fake",
  async *streamText({ turns }) {
    const reply = `Fake interviewer reply ${turns.filter((turn) => turn.role === "interviewer").length + 1}.`;
    for (const word of reply.split(/(?<=\s)/)) yield word;
  },
  async generateJson({ schema }) {
    return schema.parse({
      summary: "The candidate discussed a system design.", hireSignal: "lean_hire",
      dimensions: DIMENSIONS.map(({ id }) => ({ id, score: "3", evidence: ["The candidate discussed the design."], feedback: "Demonstrated a reasonable approach." })),
      strengths: ["Communicated the design."],
      improvements: [{ title: "Explore trade-offs", detail: "Compare alternatives.", example: "Discuss consistency and availability." }],
      missedTopics: ["Failure recovery"], idealDesignOutline: ["Clarify requirements", "Discuss components and trade-offs"], resourceIds: ["sd-primer"],
    });
  },
  async listModels() { return [{ id: "fake-1", label: "fake-1" }]; },
  async status() { return { id: "fake", label: "Fake", kind: "local", available: true, source: "none", detail: "Test provider", defaultModel: "fake-1" }; },
};
