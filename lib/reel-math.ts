// Pure helpers for the home page's scroll film (components/reel/director.tsx).

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Ease in and out, quartic: slow to leave, slow to land. */
export const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Sep 2025" as a count of months. */
export function monthIndex(label: string): number {
  const [month, year] = label.split(" ");
  const m = MONTHS.indexOf(month);
  if (m < 0 || !/^\d{4}$/.test(year ?? "")) throw new Error(`Not a month: ${label}`);
  return Number(year) * 12 + m;
}

export type Lane = { from: number; to: number };

/**
 * Where each job sits on a shared axis, 0 to 1. The axis runs from the earliest start to `until`;
 * "Now" ends at `until`, and an end month is included in full.
 */
export function lanes(spans: Array<[string, string]>, until: string): Lane[] {
  const last = monthIndex(until);
  const first = Math.min(...spans.map(([start]) => monthIndex(start)));
  const at = (month: number) => (month - first) / (last - first);
  return spans.map(([start, end]) => ({ from: at(monthIndex(start)), to: end === "Now" ? 1 : at(monthIndex(end) + 1) }));
}

/** January ticks inside the axis, as { year, at }. */
export function years(spans: Array<[string, string]>, until: string): Array<{ year: number; at: number }> {
  const last = monthIndex(until);
  const first = Math.min(...spans.map(([start]) => monthIndex(start)));
  const ticks = [];
  for (let year = Math.ceil(first / 12); year * 12 <= last; year++) ticks.push({ year, at: (year * 12 - first) / (last - first) });
  return ticks;
}
