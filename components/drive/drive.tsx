"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SoundToggle } from "@/components/sound-toggle";
import { useAudio } from "@/contexts/audio-context";
import { getLenis, onFrame, scrollToTarget } from "@/lib/ticker";
import { STOPS, distanceAt, type Span } from "./road";

/** The loading screen: loading, then waiting for a first tap (browsers allow no music before one), then gone. */
type Phase = "loading" | "ready" | "gone";
/** With nobody at the wheel the drive opens by itself, silent. */
const WAIT = 7000;
const DRIVEN = "driven";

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
  const loader = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [built, setBuilt] = useState(false);
  const { begin } = useAudio();
  const play = useRef(begin);
  play.current = begin;

  // While the screen is up the page behind it neither scrolls nor takes focus.
  useEffect(() => {
    const main = document.getElementById("main");
    if (main) main.inert = phase === "loading";
    document.documentElement.toggleAttribute("data-held", phase !== "gone");
    return () => document.documentElement.removeAttribute("data-held");
  }, [phase]);

  // Ready: music and road at once if the browser allows it, or on the first tap, key or scroll.
  useEffect(() => {
    if (phase !== "ready") return;
    let over = false;
    const clean: Array<() => void> = [];
    const open = () => {
      setPhase("gone");
      try {
        sessionStorage.setItem(DRIVEN, "1");
      } catch {}
    };
    let seen = false;
    try {
      seen = !!sessionStorage.getItem(DRIVEN);
    } catch {}
    if (seen) open();
    void play.current().then((playing) => {
      if (over) return;
      if (playing) return open();
      const timer = setTimeout(open, WAIT);
      clean.push(() => clearTimeout(timer));
      // A scroll left over from the wait does not count.
      const from = performance.now() + 900;
      const scrolled = () => performance.now() > from && open();
      for (const type of ["wheel", "touchmove"] as const) {
        window.addEventListener(type, scrolled, { passive: true });
        clean.push(() => window.removeEventListener(type, scrolled));
      }
    });
    return () => {
      over = true;
      clean.forEach((fn) => fn());
    };
  }, [phase]);

  // The first real tap or key press starts the music, whenever it comes.
  useEffect(() => {
    if (phase === "loading") return;
    const types = ["pointerup", "keydown"] as const;
    const stop = () => types.forEach((t) => window.removeEventListener(t, first));
    const first = async (e: Event) => {
      const at = e.target as Element;
      if (at.closest?.(".radio")) return stop(); // Their own button decides.
      if (at.closest?.("a[href]") || ["Tab", "Shift", "Escape"].includes((e as KeyboardEvent).key)) return;
      setPhase("gone");
      try {
        sessionStorage.setItem(DRIVEN, "1");
      } catch {}
      if (await play.current()) stop();
    };
    types.forEach((t) => window.addEventListener(t, first));
    return stop;
  }, [phase]);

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

    const progress = (share: number) => {
      loader.current?.style.setProperty("--p", share.toFixed(3));
      if (percent.current) percent.current.textContent = `${Math.round(share * 100)}%`;
    };

    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    let files = { done: 0, total: 0 };
    let far = 0;
    const meter = setInterval(() => progress((far = Math.max(far, 0.06 + 0.6 * Math.min(1, files.done / Math.max(files.total, 24))))), 120);
    clean.push(() => clearInterval(meter));

    (async () => {
      const fail = () => !gone && setPhase("gone");
      const family = getComputedStyle(root).getPropertyValue("--font-overpass").trim();
      const [{ World }, assets] = await Promise.all([import("./world"), Promise.all([import("./assets"), import("./vehicles")]).then(([a, v]) => {
        v.fetchVehicles();
        files = a.files;
        return a.loadAssets(small);
      }).catch(() => null), document.fonts.load(`700 40px ${family}`), document.fonts.load(`400 40px ${family}`)]);
      clearInterval(meter);
      if (gone) return;
      setBuilt(true);
      if (!assets) return fail(); // Without its files the page keeps its own pictures.
      try {
        world = new World({ canvas: canvas.current!, overlay: overlay.current!, font: family, jobs, assets, still: reduced, small });
      } catch {
        return fail(); // No WebGL: the page keeps its own pictures and headings.
      }
      progress(0.7);
      await world.warm((share) => progress(0.7 + share * 0.3)).catch(() => {});
      if (gone) return;
      root.dataset.gl = "on";
      measure();
      setPhase("ready");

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

  const neon = { "--neon": STOPS[stop].neon } as React.CSSProperties;

  return (
    <>
      <div ref={loader} className="loader" data-lenis-prevent="" data-phase={phase} inert={phase === "gone"}>
        <picture>
          <source media="(orientation: portrait)" srcSet="/drive/start-tall.webp" />
          <img className="art" src="/drive/start-wide.webp" alt="" fetchPriority="high" />
        </picture>
        <p className="who">
          Abdelrahman <span>Mohamed</span>
        </p>
        <div className="boot">
          <p className="say" role="status">
            {phase !== "loading" ? "Ready when you are" : built ? "Lighting the road" : "Loading the city"}
          </p>
          {phase === "loading" ? (
            <div className="load" aria-hidden="true">
              <span ref={percent}>0%</span>
              <i />
            </div>
          ) : (
            <button type="button" className="btn is-solid" onClick={() => { setPhase("gone"); void begin(); }}>
              Start driving
            </button>
          )}
          <Link href="/simple">Skip to the page without 3D</Link>
        </div>
      </div>
      <noscript>
        <style>{".drive .loader{display:none}"}</style>
      </noscript>
      <div className="scene" aria-hidden="true">
        <canvas ref={canvas} />
        <canvas ref={overlay} />
      </div>
      <nav className="route" aria-label="Stops" style={neon}>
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
      <div className="dash" style={neon}>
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
