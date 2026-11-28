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

type LevelInfo = { label: string; ladder: string; expectations: string };

/** IC ladder, calibrated to big-tech levels (Google L, Meta E, Amazon L). */
export const LEVELS = {
  junior: {
    label: "Junior",
    ladder: "Google L3 · Meta E3 · Amazon L4 (SDE I)",
    expectations:
      "A working high-level design of the core flow with interviewer guidance; sound fundamentals (client-server, database choice, basic caching). Light deep dives. Many companies skip system design at this level, so the bar is gentle.",
  },
  mid: {
    label: "Mid-level",
    ladder: "Google L4 · Meta E4 · Amazon L5 (SDE II)",
    expectations:
      "A complete high-level design driven mostly by the candidate, a sensible API and data model, and at least one deep dive with some guidance.",
  },
  senior: {
    label: "Senior",
    ladder: "Google L5 · Meta E5 · Amazon L6 (Senior SDE)",
    expectations:
      "Drives the whole interview, prioritizes requirements, quantifies, and goes deep on 2+ bottlenecks with clear trade-offs and failure handling. Needs little guidance.",
  },
  staff: {
    label: "Staff",
    ladder: "Google L6 · Meta E6 · Amazon L7 (Principal SDE)",
    expectations:
      "Senior bar plus handling ambiguity, proactively finding the hardest problems, weighing several alternatives with data, and covering evolution, cost, operations and cross-team impact.",
  },
  principal: {
    label: "Senior Staff / Principal",
    ladder: "Google L7–L8 · Meta E7–E8 · Amazon L8 (Senior Principal)",
    expectations:
      "Staff bar plus setting technical direction for a whole area: reframes the problem, anticipates multi-year evolution and organization-wide consequences, and justifies trade-offs at company scale.",
  },
} as const satisfies Record<string, LevelInfo>;
export type Level = keyof typeof LEVELS;
export const LEVEL_IDS = Object.keys(LEVELS) as [Level, ...Level[]];

/** Management ladder: it starts where IC is senior; titles and bar differ from the IC ladder. */
const MANAGER_LEVELS: Partial<Record<Level, LevelInfo>> = {
  senior: {
    label: "Engineering Manager",
    ladder: "Google EM (L5–L6) · Meta M1 · Amazon L6 (SDM)",
    expectations:
      "Scopes the problem with product and delivery in mind, reaches a sound high-level design, explains trade-offs in terms of risk, cost and team effort, and plans a phased rollout. Less low-level depth than an IC.",
  },
  staff: {
    label: "Senior Engineering Manager",
    ladder: "Google EM II (L7) · Meta M2 · Amazon L7 (Senior SDM)",
    expectations:
      "EM bar plus driving the whole discussion, quantifying, spotting the riskiest parts early, and covering operations, on-call ownership, migration and dependencies across teams.",
  },
  principal: {
    label: "Director of Engineering",
    ladder: "Google Director (L8) · Meta D1 · Amazon L8 (Director)",
    expectations:
      "Senior EM bar plus framing ambiguous multi-team problems, weighing build vs buy and organizational trade-offs, long-term evolution, cost and reliability strategy.",
  },
};

/** Levels the role can pick, with role-specific titles. */
export function levelOptions(role: RoleId): ({ id: Level } & LevelInfo)[] {
  return LEVEL_IDS.flatMap((id) => {
    const info = role === "manager" ? MANAGER_LEVELS[id] : LEVELS[id];
    return info ? [{ id, ...info }] : [];
  });
}

export function isValidLevel(role: RoleId, level: Level): boolean {
  return levelOptions(role).some((option) => option.id === level);
}

/** Keeps the level when the role allows it, otherwise the closest allowed one. */
export function normalizeLevel(role: RoleId, level: Level): Level {
  return isValidLevel(role, level) ? level : levelOptions(role)[0].id;
}

export function levelInfo(role: RoleId, level: Level): LevelInfo {
  return (role === "manager" && MANAGER_LEVELS[level]) || LEVELS[level];
}

/** "Staff Data Engineer", "Senior Engineering Manager" */
export function candidateTitle(role: RoleId, level: Level): string {
  return role === "manager" ? levelInfo(role, level).label : `${LEVELS[level].label} ${ROLES[role].label}`;
}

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
  return `${candidateTitle(p.role, p.level)} · ${INTENSITIES[p.intensity].label}`;
}
