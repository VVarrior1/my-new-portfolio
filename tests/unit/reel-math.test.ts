import { describe, expect, it } from "vitest";
import { clamp, ease, lanes, monthIndex, years } from "@/lib/reel-math";

describe("reel math", () => {
  it("eases from 0 to 1 through the middle", () => {
    expect([ease(0), ease(0.5), ease(1)]).toEqual([0, 0.5, 1]);
    expect(clamp(-2)).toBe(0);
  });

  it("puts jobs on one axis, with end months counted in full", () => {
    const [now, past] = lanes([["Jan 2025", "Now"], ["Jan 2024", "Jun 2024"]], "Jan 2026");
    expect(now).toEqual({ from: 0.5, to: 1 });
    expect(past).toEqual({ from: 0, to: 0.25 });
  });

  it("marks each January", () => {
    expect(years([["Jul 2024", "Now"]], "Jan 2026")).toEqual([{ year: 2025, at: 6 / 18 }, { year: 2026, at: 1 }]);
  });

  it("refuses a date it can't read", () => {
    expect(() => monthIndex("Sometime")).toThrow();
  });
});
