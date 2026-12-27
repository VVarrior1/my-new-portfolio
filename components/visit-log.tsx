"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session, Visitor } from "@/lib/visits-core";

const PAGES: Record<string, string> = { "/": "Home page", "/simple": "Simple home", "/classic": "Classic home", "/blogs": "Blog list", "/gallery": "Gallery", "/stats": "Site stats" };
const RANGES = [
  { label: "Today", days: 0 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "All", days: Infinity },
];

const place = (v: Visitor) => {
  let country = v.country;
  try {
    country = v.country ? (new Intl.DisplayNames(["en"], { type: "region" }).of(v.country) ?? v.country) : "";
  } catch {}
  return [v.city, v.region, country].filter(Boolean).join(", ") || "Unknown place";
};
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });
const from = (s: Session) => (s.from ? (s.from.startsWith("ref:") ? `your "${s.from.slice(4)}" link` : s.from) : "a direct link or unknown");
const step = (s: Session["steps"][number]) =>
  s.kind === "view" ? (PAGES[s.what] ?? s.what) : s.what === "resume-download" ? "Opened your résumé" : s.what === "email" ? "Clicked your email" : `Clicked ${s.what.replace(/^(out|project):/, "")}`;

export function VisitLog({ token }: { token: string }) {
  const [visitors, setVisitors] = useState<Visitor[] | null>(null);
  const [error, setError] = useState("");
  const [range, setRange] = useState(7);
  const [showBots, setShowBots] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/analytics/visits", { headers: { "x-admin-token": token }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setVisitors(data.visitors);
    } catch (e) {
      setError((e as Error).message || "The visit log didn't load.");
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const inRange = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const since = range === Infinity ? 0 : start.getTime() - Math.max(0, range - 1) * 86_400_000;
    return (visitors ?? [])
      .map((v) => ({ ...v, sessions: v.sessions.filter((s) => Date.parse(s.end) >= since).reverse() }))
      .filter((v) => v.sessions.length > 0);
  }, [visitors, range]);

  const people = inRange.filter((v) => !v.bot);
  const bots = inRange.length - people.length;
  const shown = showBots ? inRange : people;
  const views = people.reduce((sum, v) => sum + v.sessions.reduce((n, s) => n + s.steps.filter((x) => x.kind === "view").length, 0), 0);

  const hide = async (visitor: string) => {
    const response = await fetch("/api/analytics/visits", {
      method: "POST",
      headers: { "x-admin-token": token, "Content-Type": "application/json" },
      body: JSON.stringify({ mine: visitor }),
    });
    if (response.ok) setVisitors((all) => all?.filter((v) => v.visitor !== visitor) ?? null);
    else setError("That didn't save. Try again.");
  };

  return (
    <section aria-labelledby="visits-title" className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="visits-title" className="text-3xl font-semibold">Who visited</h2>
          <p className="mt-2 text-white/75" role="status">
            {visitors === null ? (error ? "" : "Loading") : `${people.length} ${people.length === 1 ? "person" : "people"}, ${views} page ${views === 1 ? "view" : "views"}. Your own visits${bots ? ` and ${bots} likely ${bots === 1 ? "bot" : "bots"}` : ""} aren't counted.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <button key={r.label} type="button" aria-pressed={range === r.days} onClick={() => setRange(r.days)} className="min-h-11 rounded-full border border-white/25 px-4 text-sm aria-pressed:bg-white aria-pressed:text-black">
              {r.label}
            </button>
          ))}
          {bots > 0 && (
            <button type="button" aria-pressed={showBots} onClick={() => setShowBots((on) => !on)} className="min-h-11 rounded-full border border-white/25 px-4 text-sm aria-pressed:bg-white aria-pressed:text-black">
              Show likely bots
            </button>
          )}
          <button type="button" onClick={load} className="min-h-11 rounded-full border border-white/25 px-4 text-sm">Refresh</button>
        </div>
      </div>

      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {visitors !== null && shown.length === 0 && <p className="text-white/75">{bots ? "Only likely bots in this period." : "Nobody in this period yet."} Details are only recorded from the day this page went live.</p>}

      <ul className="grid gap-4">
        {shown.map((v) => (
          <li key={v.visitor} className="rounded-2xl border border-white/15 bg-white/5 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-semibold">{place(v)}</h3>
                {v.bot && <p className="mt-1 font-medium text-amber-200">Likely a bot: {v.bot}</p>}
                <p className="mt-1 text-white/75">
                  {v.device}, {v.browser}
                  {v.network && `, on ${v.network}`}
                </p>
                <p className="mt-1 text-white/75">
                  {v.first === v.last || day(v.first) === day(v.last) ? `First seen ${day(v.first)}` : `First seen ${day(v.first)}, came back ${day(v.last)}`}, {v.views} {v.views === 1 ? "view" : "views"} in total
                </p>
              </div>
              <button type="button" onClick={() => hide(v.visitor)} className="min-h-11 rounded-full border border-white/25 px-4 text-sm">This is me</button>
            </div>
            {v.sessions.map((s) => (
              <div key={s.start} className="mt-4 border-t border-white/15 pt-4">
                <p className="font-medium">
                  {day(s.start)}, came from {from(s)}
                </p>
                <ol className="mt-2 grid gap-1">
                  {s.steps.map((x, i) => (
                    <li key={i} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 text-[0.9375rem]">
                      <time dateTime={x.at} className="text-white/75 tabular-nums">{time(x.at)}</time>
                      <span className="break-words">{step(x)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
