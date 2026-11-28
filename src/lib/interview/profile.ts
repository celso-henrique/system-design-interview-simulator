import type { Category } from "@/lib/problems/types";

type RoleDef = { label: string; categories: readonly Category[] | null; focus: string };

export const ROLES = {
  backend: {
    label: "Backend Engineer",
    categories: null,
    focus: "APIs, data modeling, storage choices, scaling, consistency and failure handling.",
  },
  fullstack: {
    label: "Full-stack Engineer",
    categories: ["web-and-storage", "social-and-feeds", "messaging-and-realtime", "geo-and-marketplace", "booking-and-fintech"],
    focus: "The end-to-end flow client ↔ API ↔ storage, API contracts, caching/CDN and real-time delivery to clients.",
  },
  frontend: {
    label: "Frontend Engineer",
    categories: ["web-and-storage", "social-and-feeds", "messaging-and-realtime", "media-and-streaming"],
    focus:
      "Client architecture, data fetching and pagination, client state and caching, real-time UI updates, performance, and the API contract the client needs. Backend depth is expected only at a high level.",
  },
  mobile: {
    label: "Mobile Engineer",
    categories: ["social-and-feeds", "messaging-and-realtime", "geo-and-marketplace", "media-and-streaming"],
    focus:
      "Offline-first behavior and sync, push notifications, bandwidth and battery, pagination and API versioning. Backend depth is expected only at a high level.",
  },
  data: {
    label: "Data Engineer",
    categories: ["data-and-analytics", "infrastructure"],
    focus:
      "Ingestion, batch vs stream processing, partitioning and storage formats, data modeling, exactly-once semantics, backfills and data quality.",
  },
  ml: {
    label: "ML Engineer",
    categories: ["social-and-feeds", "media-and-streaming", "data-and-analytics"],
    focus:
      "Feature and data pipelines, training vs serving paths, ranking/recommendation flow, online vs offline evaluation, plus core system design.",
  },
  platform: {
    label: "SRE / Platform Engineer",
    categories: ["infrastructure", "data-and-analytics"],
    focus: "Reliability, failure modes, observability, capacity planning, deployment safety and multi-region design.",
  },
  manager: {
    label: "Engineering Manager",
    categories: null,
    focus: "Requirements and scoping, trade-offs, phased delivery, operational ownership and risks. Less low-level depth is expected.",
  },
} as const satisfies Record<string, RoleDef>;
export type RoleId = keyof typeof ROLES;
export const ROLE_IDS = Object.keys(ROLES) as [RoleId, ...RoleId[]];

export const LEVELS = {
  junior: {
    label: "Junior",
    expectations:
      "A working high-level design of the core flow with interviewer guidance; sound fundamentals (client-server, database choice, basic caching). Light deep dives.",
  },
  mid: {
    label: "Mid-level",
    expectations:
      "A complete high-level design driven mostly by the candidate, a sensible API and data model, and at least one deep dive with some guidance.",
  },
  senior: {
    label: "Senior",
    expectations:
      "Drives the whole interview, prioritizes requirements, quantifies, and goes deep on 2+ bottlenecks with clear trade-offs and failure handling.",
  },
  staff: {
    label: "Staff+",
    expectations:
      "Senior bar plus handling ambiguity, proactively finding the hardest problems, weighing several alternatives, and covering evolution, cost and operations.",
  },
} as const;
export type Level = keyof typeof LEVELS;
export const LEVEL_IDS = Object.keys(LEVELS) as [Level, ...Level[]];

export const INTENSITIES = {
  supportive: {
    label: "Supportive",
    behavior:
      "Be patient and warm. If the candidate seems stuck for about 2 minutes, offer one gentle nudge without being asked. At most 1 follow-up question per topic.",
  },
  standard: {
    label: "Standard",
    behavior: "Behave like a typical big-tech interviewer. Give hints only on request or after 3+ minutes stuck. 1–2 follow-ups per topic.",
  },
  bar_raiser: {
    label: "Bar raiser",
    behavior:
      "Be demanding but polite. Challenge assumptions and numbers, ask 2–3 follow-ups per topic, and introduce a failure or 10x-scale twist during deep dives. Never offer hints unless explicitly requested.",
  },
} as const;
export type Intensity = keyof typeof INTENSITIES;
export const INTENSITY_IDS = Object.keys(INTENSITIES) as [Intensity, ...Intensity[]];

export const LANGUAGES = {
  en: { label: "English", speechLocale: "en-US" },
  "pt-BR": { label: "Português (Brasil)", speechLocale: "pt-BR" },
  es: { label: "Español", speechLocale: "es-ES" },
} as const;
export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as [Language, ...Language[]];

/** "Staff+ Data Engineer · Bar raiser" */
export function profileLabel(p: { role: RoleId; level: Level; intensity: Intensity }): string {
  return `${LEVELS[p.level].label} ${ROLES[p.role].label} · ${INTENSITIES[p.intensity].label}`;
}
