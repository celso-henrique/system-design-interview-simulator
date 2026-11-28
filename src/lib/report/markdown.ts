import { DIMENSIONS, HIRE_SIGNAL_LABELS } from "@/lib/evaluation/rubric";
import { profileLabel } from "@/lib/interview/profile";
import { formatClock } from "@/lib/interview/timeline";
import type { InterviewRecord } from "@/lib/interview/types";
import { getProblem } from "@/lib/problems/catalog";
import { getResource } from "@/lib/resources/catalog";

/** Model output is untrusted: keep raw HTML and remote images inert when the export is opened in a Markdown viewer. */
const inert = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/!\[/g, "!\\[");

export function interviewToMarkdown(record: InterviewRecord): string {
  const e = record.evaluation;
  const lines = [`# ${getProblem(record.problemId)?.title ?? record.problemId}`, "", profileLabel(record), "", `Date: ${record.createdAt}`, `Provider: ${record.provider} / ${record.model}`, `Duration: ${record.durationMin} minutes`, ""];
  if (e) {
    const cell = (s: string) => inert(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
    lines.push(`## ${HIRE_SIGNAL_LABELS[e.hireSignal]} · ${e.overallScore}/100`, "", inert(e.summary), "", "## Dimensions", "", "| Dimension | Score | Feedback | Evidence |", "| --- | --- | --- | --- |");
    for (const d of e.dimensions) lines.push(`| ${cell(DIMENSIONS.find((item) => item.id === d.id)?.label ?? d.id)} | ${d.score === "not_assessed" ? "Not assessed" : d.score} | ${cell(d.feedback)} | ${cell(d.evidence.join("; "))} |`);
    lines.push("", "## Strengths", "", ...e.strengths.map((v) => `- ${inert(v)}`), "", "## Improvements", "", ...e.improvements.map((v) => `- **${inert(v.title)}**: ${inert(v.detail)} Example: ${inert(v.example)}`), "", "## Missed topics", "", ...e.missedTopics.map((v) => `- ${inert(v)}`), "", "## What a strong answer covers", "", ...e.idealDesignOutline.map((v) => `- ${inert(v)}`), "", "## Study material", "", ...e.resourceIds.map(getResource).filter((r) => r !== undefined).map((r) => `- [${r.title}](${r.url}) (${r.type})`), "");
  }
  lines.push("## Transcript", "", ...record.messages.flatMap((m) => [`### ${formatClock(Date.parse(m.at) - Date.parse(record.startedAt))} · ${m.role}`, "", inert(m.content), ""]));
  return lines.join("\n");
}
