import { expect, it } from "vitest";
import { formatClock } from "./timeline";
it("formats the countdown", () => {
  expect(formatClock(-5)).toBe("00:00");
  expect(formatClock(45 * 60_000 - 1)).toBe("44:59");
});
