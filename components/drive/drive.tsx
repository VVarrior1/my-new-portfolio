"use client";

import { useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/sound-toggle";
import { getLenis, onFrame, scrollToTarget } from "@/lib/ticker";
import { STOPS, distanceAt, type Span } from "./road";

type Props = { jobs: Array<{ company: string; start: string; end: string }> };

/** Pixels a second when the page drives itself. */
const CRUISE = 340;

export function Drive({ jobs }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const cruise = useRef(false);
  const [cruising, setCruising] = useState(false);
  const [stop, setStop] = useState(0);
  const [still, setStill] = useState(false);

  const setCruise = (on: boolean) => {
    cruise.current = on;
    setCruising(on);
  };

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(reduced);
    const root = canvas.current!.closest<HTMLElement>(".drive")!;
    let world: import("./world").World | null = null;
    let gone = false;
    let off = () => {};
    const clean: Array<() => void> = [];
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(type, fn, { passive: true });
      clean.push(() => window.removeEventListener(type, fn));
    };

    const sections = STOPS.map((s) => root.querySelector<HTMLElement>(`[data-stop="${s.slug}"]`)!);
    let spans: Span[] = [];
    const measure = () => {
      spans = sections.map((el) => ({ top: el.getBoundingClientRect().top + window.scrollY, height: el.offsetHeight }));
    };

    (async () => {
      const family = getComputedStyle(root).getPropertyValue("--font-overpass").trim();
      const [{ World }, assets] = await Promise.all([import("./world"), import("./assets").then((m) => m.loadAssets()).catch(() => null), document.fonts.load(`700 40px ${family}`), document.fonts.load(`400 40px ${family}`)]);
      if (gone || !assets) return; // Without its files the page keeps its own pictures.
      try {
        world = new World({ canvas: canvas.current!, overlay: overlay.current!, font: family, jobs, assets, still: reduced, small: Math.min(window.innerWidth, window.innerHeight) < 700 });
      } catch {
        return; // No WebGL: the page keeps its own pictures and headings.
      }
      root.dataset.gl = "on";
      measure();

      let d = distanceAt(window.scrollY, window.innerHeight, spans);
      let steer = 0;
      let want = 0;
      let shown = -1;
      let lastDrawn = -1;
      let shaded = -1;
      const keys = { left: false, right: false };

      on("resize", () => {
        measure();
        world?.resize();
      });
      const ro = new ResizeObserver(measure);
      ro.observe(root.querySelector("main")!);
      clean.push(() => ro.disconnect());
      on("pointermove", (e) => {
        if (e.pointerType === "mouse") want = (e.clientX / window.innerWidth) * 2 - 1;
      });
      let touchX = 0;
      on("touchstart", (e) => {
        touchX = e.touches[0].clientX;
        if (!(e.target as Element).closest?.("[data-cruise]")) setCruise(false);
      });
      on("touchmove", (e) => (want = Math.max(-1, Math.min(1, ((e.touches[0].clientX - touchX) / window.innerWidth) * 3))));
      on("touchend", () => (want = 0));
      on("wheel", () => cruise.current && setCruise(false));
      const key = (down: boolean) => (e: KeyboardEvent) => {
        if (e.key === "ArrowLeft" || e.key === "a") keys.left = down;
        else if (e.key === "ArrowRight" || e.key === "d") keys.right = down;
        else if (down && ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) setCruise(false);
      };
      on("keydown", key(true));
      on("keyup", key(false));

      off = onFrame(({ now, dt, y, vh, limit }) => {
        if (!world) return;
        if (cruise.current) {
          const next = Math.min(limit, y + CRUISE * dt);
          const lenis = getLenis();
          if (lenis) lenis.scrollTo(next, { immediate: true, force: true });
          else window.scrollTo(0, next);
          if (next >= limit - 1) setCruise(false);
        }
        const goal = distanceAt(y, vh, spans);
        // Dark behind the opening words and the closing ones, clear in between.
        const shade = Math.max(1 - y / (vh * 0.55), 1 - (limit - y) / (vh * 0.55), 0);
        if (Math.abs(shade - shaded) > 0.004) root.style.setProperty("--shade", String((shaded = Math.min(1, shade))));
        // Which stop is nearest, and how much of the way we've pulled in to it.
        let i = 0;
        for (let k = 1; k < STOPS.length; k++) if (goal > (STOPS[k - 1].at + STOPS[k].at) / 2) i = k;
        // Without motion the view cuts from stop to stop.
        if (reduced) d = STOPS[i].at + 3;
        else d += (goal - d) * (1 - Math.exp(-7 * dt));
        const key2 = keys.left === keys.right ? 0 : keys.left ? -1 : 1;
        steer += ((key2 || want) - steer) * (1 - Math.exp(-4 * dt));
        const away = Math.max(0, Math.abs(d - STOPS[i].at - 3) - 4);
        const settle = i === 0 ? 1 : 1 - Math.min(1, away / 62);
        if (i !== shown) {
          shown = i;
          setStop(i);
        }
        if (reduced && lastDrawn === i && !world.dirty) return;
        lastDrawn = i;
        world.render({ d, steer: reduced ? 0 : steer, stop: i, settle, now, dt });
      }, 10);
    })();

    return () => {
      gone = true;
      off();
      clean.forEach((fn) => fn());
      world?.dispose();
      delete root.dataset.gl;
    };
  }, [jobs]);

  const go = (slug: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setCruise(false);
    const el = document.getElementById(slug)!;
    // The panel sits still for a while; land a little way into that.
    scrollToTarget(el, { offset: slug === "top" ? 0 : 40, duration: 2.2 });
    history.replaceState(null, "", `#${slug}`);
  };

  return (
    <>
      <div className="scene" aria-hidden="true">
        <canvas ref={canvas} />
        <canvas ref={overlay} />
      </div>
      <nav className="route" aria-label="Stops">
        <ol>
          {STOPS.map((s, i) => (
            <li key={s.slug}>
              <a href={`#${s.slug}`} onClick={go(s.slug)} aria-current={i === stop ? "true" : undefined}>
                <span>{s.label}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="dash">
        {!still && (
          <button type="button" data-cruise="" aria-pressed={cruising} onClick={() => setCruise(!cruising)}>
            {cruising ? "Stop" : "Drive for me"}
          </button>
        )}
        <SoundToggle className="radio" />
      </div>
    </>
  );
}
