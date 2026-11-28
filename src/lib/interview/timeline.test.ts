import { expect, it } from "vitest";
import { formatClock, getPhase } from "./timeline";
it("selects phases and formats the countdown", () => {
  expect(getPhase(0, 45 * 60_000).phase.id).toBe("requirements");
  expect(getPhase(20 * 60_000, 45 * 60_000).phase.id).toBe("high_level");
  expect(getPhase(44 * 60_000, 45 * 60_000).phase.id).toBe("wrap_up");
  expect(formatClock(-5)).toBe("00:00");
});
