import * as THREE from "three";
import type { Building } from "./assets";
import { curve } from "./road";

/** Extrudes the real footprints into one mesh. Every wall carries its own length so its windows end at its corners. */
export function cityGeometry(list: Building[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], wall: number[] = [], info: number[] = [], col: number[] = [], tan: number[] = [];
  const c = new THREE.Color();
  const push = (x: number, y: number, z: number, n: number[], w: number[], i: number[], t: number[]) => {
    pos.push(x, y, z);
    nor.push(...n);
    wall.push(...w);
    info.push(...i);
    tan.push(...t);
    col.push(c.r, c.g, c.b);
  };
  list.forEach((b, k) => {
    c.set(b.c);
    const cx = curve(b.d) + b.x;
    const pts: THREE.Vector2[] = [];
    // Footprints are drawn in (right, ahead); the world runs down -z.
    for (let i = 0; i < b.p.length; i += 2) pts.push(new THREE.Vector2(cx + b.p[i] / 10, -(b.d + b.p[i + 1] / 10)));
    if (THREE.ShapeUtils.area(pts) > 0) pts.reverse();
    const seed = ((k * 0.618) % 1) + 0.01;
    const extrude = (ring: THREE.Vector2[], y0: number, y1: number, style: number) => {
      const i = [style, seed, y1];
      ring.forEach((a, j) => {
        const e = ring[(j + 1) % ring.length];
        const len = a.distanceTo(e);
        if (len < 0.05) return;
        const tx = (e.x - a.x) / len, tz = (e.y - a.y) / len;
        const n = [-tz, 0, tx], t = [tx, tz];
        const q: Array<[THREE.Vector2, number, number]> = [[a, y0, 0], [e, y0, len], [e, y1, len], [a, y0, 0], [e, y1, len], [a, y1, 0]];
        for (const [p, y, u] of q) push(p.x, y, p.y, n, [u, y, len], i, t);
      });
      for (const f of THREE.ShapeUtils.triangulateShape(ring, [])) {
        const [p, q, r] = f.map((m) => ring[m]);
        const up = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) < 0;
        for (const v of up ? [p, q, r] : [p, r, q]) push(v.x, y1, v.y, [0, 1, 0], [0, y1, 1], i, [1, 0]);
      }
    };
    extrude(pts, 0, b.h, b.s);
    // Plant rooms: no real roof is a flat empty lid.
    const mid = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length);
    const shrink = (s: number, off = 0) => pts.map((p) => p.clone().sub(mid).multiplyScalar(s).add(mid).add(new THREE.Vector2(off, off)));
    if (b.h > 14) extrude(shrink(0.62, seed * 3 - 1.5), b.h, b.h + 3 + seed * 3, 5);
    if (b.n.startsWith("Bankers Hall")) {
      extrude(shrink(0.82), b.h, b.h + 9, 2);
      extrude(shrink(0.5), b.h + 9, b.h + 17, 2);
    }
  });
  const g = new THREE.BufferGeometry();
  const set = (name: string, a: number[], n: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  set("position", pos, 3);
  set("normal", nor, 3);
  set("wall", wall, 3);
  set("info", info, 3);
  set("tint", col, 3);
  set("along", tan, 2);
  return g;
}
