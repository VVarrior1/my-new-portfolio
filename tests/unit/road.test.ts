import { describe, expect, it } from "vitest";
import { STOPS, curve, distanceAt } from "@/components/drive/road";

const vh = 800;
// Sections like the page's: a tall one per stop with a gap after it.
const spans = STOPS.map((_, i) => ({ top: i * 2000, height: i === STOPS.length - 1 ? vh : 1280 }));

describe("distanceAt", () => {
  it("starts at the first stop and ends at the last", () => {
    expect(distanceAt(0, vh, spans)).toBe(STOPS[0].at);
    const end = distanceAt(1e6, vh, spans);
    expect(end).toBeGreaterThanOrEqual(STOPS.at(-1)!.at);
    expect(end).toBeLessThan(STOPS.at(-1)!.at + 10);
  });

  it("is parked by each stop for as long as its panel is stuck", () => {
    STOPS.forEach((stop, i) => {
      if (!i) return;
      const { top, height } = spans[i];
      expect(distanceAt(top, vh, spans)).toBeCloseTo(stop.at, 5);
      expect(distanceAt(top + height - vh, vh, spans) - stop.at).toBeLessThan(10);
    });
  });

  it("never rolls backwards or jumps", () => {
    let last = -1;
    for (let y = 0; y < 21000; y += 10) {
      const d = distanceAt(y, vh, spans);
      expect(d).toBeGreaterThanOrEqual(last);
      if (last >= 0) expect(d - last).toBeLessThan(6);
      last = d;
    }
  });
});

it("the road is straight downtown and at the end", () => {
  expect(curve(0)).toBe(0);
  expect(curve(100)).toBe(0);
  expect(curve(1960)).toBe(0);
});
