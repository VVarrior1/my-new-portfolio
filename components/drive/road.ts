// The road's shape and where everything stands on it. Distances are metres driven from the start;
// the world runs down -z, so a point at distance d sits at z = -d.

/** neon: the colour of the light at that stop, used by its panel, its buttons and the route. */
export type Stop = { slug: string; at: number; side: 1 | -1 | 0; label: string; neon: string };

export const STOPS: Stop[] = [
  { slug: "top", at: 0, side: 0, label: "Start", neon: "#ff6cab" },
  { slug: "cyd", at: 210, side: 1, label: "CYD Soccer", neon: "#ff6cab" },
  { slug: "genlabs", at: 410, side: -1, label: "Gen Labs", neon: "#ffb648" },
  { slug: "detection", at: 610, side: 1, label: "Road detection", neon: "#c9ff5d" },
  { slug: "motionlab", at: 810, side: -1, label: "Motionlab", neon: "#5ff0ff" },
  { slug: "dawnrank", at: 1010, side: 1, label: "Dawnrank", neon: "#7fb2ff" },
  { slug: "groovi", at: 1230, side: -1, label: "Groovi Café", neon: "#5dffb0" },
  { slug: "eightfold", at: 1430, side: 1, label: "Eightfold", neon: "#ff9a5c" },
  { slug: "experience", at: 1640, side: 1, label: "Experience", neon: "#c79bff" },
  { slug: "contact", at: 1960, side: 0, label: "Contact", neon: "#ffb648" },
];

/** The gate stands just past Dawnrank, across the road. */
export const GATE_AT = 1092;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How far the centre line has swung sideways at distance d. ROAD_GLSL is the same curve. */
export function curve(d: number): number {
  const on = smooth(120, 420, d) * (1 - smooth(1640, 1900, d));
  return on * (14 * Math.sin(d * 0.0075) + 6 * Math.sin(d * 0.017 + 1));
}

export const ROAD_GLSL = /* glsl */ `
float curveAt(float d){
  float on = smoothstep(120.,420.,d)*(1.-smoothstep(1640.,1900.,d));
  return on*(14.*sin(d*.0075)+6.*sin(d*.017+1.));
}`;

export type Span = { top: number; height: number };

/**
 * Turns a scroll position into a distance. Each section holds its stop while its panel is stuck to
 * the screen, creeping forward a little so the picture stays alive, and the space between two
 * sections is the drive from one stop to the next.
 */
export function distanceAt(y: number, vh: number, spans: Span[], stops: Array<{ at: number }> = STOPS, creep = 7): number {
  const last = stops.length - 1;
  /** Where the car has crept to by the time stop i lets go. A one-screen section has no room to creep. */
  const leaveAt = (i: number) => stops[i].at + (spans[i].height > vh ? creep : 0);
  for (let i = 0; i <= last; i++) {
    const { top, height } = spans[i];
    const leave = top + Math.max(0, height - vh);
    const arrive = i === 0 ? 0 : top;
    if (y < arrive) {
      const from = spans[i - 1].top + Math.max(0, spans[i - 1].height - vh);
      const t = (y - from) / Math.max(1, arrive - from);
      const eased = t * t * (3 - 2 * t);
      const a = leaveAt(i - 1);
      return a + (stops[i].at - a) * eased;
    }
    if (y <= leave) return stops[i].at + creep * ((y - arrive) / Math.max(1, leave - arrive));
  }
  return leaveAt(last);
}
