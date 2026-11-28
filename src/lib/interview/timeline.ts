export const PHASES = [
  { id: "requirements", label: "Requirements", from: 0, to: 0.15 },
  { id: "estimation_api", label: "Estimation & API", from: 0.15, to: 0.30 },
  { id: "high_level", label: "High-level design", from: 0.30, to: 0.55 },
  { id: "deep_dive", label: "Deep dives", from: 0.55, to: 0.90 },
  { id: "wrap_up", label: "Wrap-up", from: 0.90, to: 1 },
] as const;

export function getPhase(elapsedMs: number, durationMs: number) {
  const fraction = durationMs > 0 ? Math.max(0, elapsedMs) / durationMs : 0;
  const phase = PHASES.find((p) => fraction < p.to) ?? PHASES[PHASES.length - 1];
  return { phase, phaseStartMs: phase.from * durationMs, phaseEndMs: phase.to * durationMs };
}

export function formatClock(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
