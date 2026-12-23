"use client";

import { useEffect } from "react";
import { onFrame } from "@/lib/ticker";
import { clamp, ease, lanes, mix, type Lane } from "@/lib/reel-math";

// Runs the home page's scroll film. The page is server-rendered and complete without this; the
// director only moves things that are already there. Each pinned scene (section[data-scene]) gets
// p, 0 to 1, while its stage is stuck. Under reduced motion every move becomes a cut at its midpoint.

const $ = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;
const $$ = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => Array.from(root.querySelectorAll<T>(selector));

export function Director() {
  useEffect(() => {
    const root = document.getElementById("reel");
    if (!root) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seg = (p: number, a: number, b: number) => (still ? Number(p >= (a + b) / 2) : ease(clamp((p - a) / (b - a))));
    const header = document.querySelector<HTMLElement>("[data-reel-header]");

    /* The four pictures rise over the hero, one after another. */
    const open = (el: HTMLElement) => {
      const columns = $$(el, ".reel-col");
      const pictures = $$(el, ".reel-col img");
      const order = [1, 0, 3, 2];
      return (p: number) => {
        columns.forEach((column, i) => {
          const k = seg(p, 0.06 + order[i] * 0.09, 0.42 + order[i] * 0.09);
          column.style.transform = `translate3d(0,${(1 - k) * 101}%,0)`;
          column.style.visibility = k > 0 ? "visible" : "hidden";
          if (!still) pictures[i].style.transform = `scale(${mix(1.3, 1.04, k)})`;
        });
      };
    };

    /* Hard cuts between full-screen words, then the brand's full stop opens into the next chapter. */
    const words = (el: HTMLElement) => {
      const layers = $$(el, ".reel-word");
      const dot = $(el, ".reel-dot");
      return (p: number) => {
        const index = Math.min(layers.length - 1, Math.floor(p / 0.19));
        layers.forEach((layer, i) => {
          layer.style.visibility = i === index ? "visible" : "hidden";
          if (!still && i === index) (layer.firstElementChild as HTMLElement).style.transform = `scale(${1 + clamp((p - i * 0.19) / 0.19) * 0.05})`;
        });
        const k = seg(p, 0.76, 0.98);
        const stop = $(layers[layers.length - 1], "i").getBoundingClientRect();
        const box = el.firstElementChild!.getBoundingClientRect();
        const x = mix(stop.left + stop.width / 2 - box.left, box.width / 2, k);
        const y = mix(stop.top + stop.height / 2 - box.top, box.height / 2, k);
        const r = mix(stop.width / 2, Math.hypot(box.width, box.height) / 2 + 4, k);
        dot.style.visibility = index === layers.length - 1 ? "visible" : "hidden";
        dot.dataset.ink = k > 0.9 ? "light" : "dark";
        dot.style.clipPath = `circle(${r}px at ${x}px ${y}px)`;
      };
    };

    /* Five loose lines pull straight into the timeline of five jobs. */
    const time = (el: HTMLElement) => {
      const svg = $<SVGSVGElement>(el, "svg");
      const rows = $$(el, "[data-lane]");
      const ticks = $(el, ".reel-years");
      const spans: Lane[] = lanes(rows.map((row) => [row.dataset.start!, row.dataset.end!]), svg.dataset.until!);
      svg.innerHTML = spans.map(() => '<path class="thin"/><path class="thick"/>').join("");
      const paths = Array.from(svg.children) as SVGPathElement[];
      return (p: number) => {
        const w = svg.clientWidth;
        const h = svg.clientHeight;
        const k = still ? 1 : seg(p, 0.04, 0.8);
        const top = h * 0.14;
        const gap = (h * 0.86) / spans.length;
        ticks.style.opacity = String(clamp((k - 0.7) / 0.3));
        spans.forEach((span, i) => {
          const y = top + gap * (i + 0.62);
          const at = (x: number) => {
            const loose = (1 - k) * clamp(1.2 - x * mix(0.6, 1.5, k)) ** 1.3;
            return y + loose * (Math.sin(x * (6 + i * 1.6) + i * 2.1 + p * 4) * h * 0.24 + Math.sin(x * 13 + i * 4) * h * 0.05);
          };
          const line = (a: number, b: number) => {
            let d = "";
            for (let s = 0; s <= 48; s++) {
              const x = mix(a, b, s / 48);
              d += `${s ? "L" : "M"}${(x * w).toFixed(1)} ${at(x).toFixed(1)}`;
            }
            return d;
          };
          paths[i * 2].setAttribute("d", line(0, 1));
          paths[i * 2 + 1].setAttribute("d", line(span.from, span.to));
          const label = rows[i];
          const right = span.from > 0.62;
          label.style.top = `${y}px`;
          label.style.left = right ? "auto" : `${span.from * 100}%`;
          label.style.right = right ? `${(1 - span.to) * 100}%` : "auto";
          label.style.opacity = String(clamp((k - 0.5 - i * 0.05) / 0.25));
        });
      };
    };

    /* The wall of everything pulls back, then its middle tile becomes the last screen. */
    const wall = (el: HTMLElement) => {
      const tiles = $(el, ".reel-tiles");
      const rows = $$(el, ".reel-row");
      const end = $(el, ".reel-end");
      return (p: number) => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const tile = $(tiles, ".reel-tile");
        const out = seg(p, 0, 0.5);
        const inward = seg(p, 0.55, 0.82);
        const cover = Math.max(w / tile.offsetWidth, h / tile.offsetHeight);
        const scale = mix(mix(1.7, w < 800 ? 0.7 : 0.8, out), cover, inward);
        tiles.style.transform = `translate(-50%,-50%) scale(${scale})`;
        rows.forEach((row, i) => {
          const drift = i === 3 || still ? 0 : (i % 2 ? 1 : -1) * (p - 0.5) * 20 * (1 - inward);
          row.style.transform = `translate3d(${drift}vmax,0,0)`;
        });
        const shown = still ? inward : clamp((inward - 0.8) / 0.2);
        end.style.opacity = String(shown);
        end.style.visibility = shown > 0 ? "visible" : "hidden";
      };
    };

    const kinds: Record<string, (el: HTMLElement) => (p: number) => void> = { open, words, time, wall };
    const scenes = $$(root, "[data-scene]").map((el) => ({ el, run: kinds[el.dataset.scene!](el), p: -1 }));
    const inks = $$(root, "[data-ink]");
    root.dataset.live = "";

    let size = "";
    let lastY = window.scrollY;
    const update = () => {
      const vh = window.innerHeight;
      const now = `${window.innerWidth}x${vh}`;
      const resized = now !== size;
      size = now;
      for (const scene of scenes) {
        const box = scene.el.getBoundingClientRect();
        const p = clamp(-box.top / Math.max(1, box.height - vh));
        if (p !== scene.p || resized) {
          scene.p = p;
          scene.run(p);
        }
      }
      // The header takes the ink of whatever is under it, and steps aside on the way down.
      if (!header) return;
      const y = window.scrollY;
      if (Math.abs(y - lastY) > 5) {
        header.toggleAttribute("data-away", y > lastY && y > 120);
        lastY = y;
      }
      let ink = "dark";
      for (const el of inks) {
        const box = el.getBoundingClientRect();
        if (box.top <= 32 && box.bottom > 32 && getComputedStyle(el).visibility !== "hidden") ink = el.dataset.ink!;
      }
      if (header.dataset.on !== ink) header.dataset.on = ink;
    };
    update();
    return onFrame(update);
  }, []);
  return null;
}
