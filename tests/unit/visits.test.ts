// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodeHeader, describeAgent, groupVisitors, type LoggedVisit } from "@/lib/visits-core";

const visit = (key: string, at: string, more: Partial<LoggedVisit> = {}): LoggedVisit => ({
  key, at, visitor: "a", kind: "view", what: "/", city: "Calgary", region: "AB", country: "CA", device: "iPhone", browser: "Safari", network: "852", from: "", ...more,
});

describe("visit log", () => {
  it("splits a visitor's pages into visits at 30 minute gaps", () => {
    const [v] = groupVisitors([
      visit("3", "2026-12-23T12:00:00Z", { what: "/gallery" }),
      visit("1", "2026-12-23T10:00:00Z", { from: "linkedin.com" }),
      visit("2", "2026-12-23T10:10:00Z", { kind: "event", what: "resume-download" }),
    ], []);
    expect(v.views).toBe(2);
    expect(v.sessions.map((s) => s.steps.length)).toEqual([2, 1]);
    expect(v.sessions[0].from).toBe("linkedin.com");
  });

  it("leaves out the owner's browsers and duplicate records", () => {
    const log = [visit("1", "2026-12-23T10:00:00Z"), visit("1", "2026-12-23T10:00:00Z"), visit("2", "2026-12-23T11:00:00Z", { visitor: "owner" })];
    const people = groupVisitors(log, ["owner"]);
    expect(people.map((p) => [p.visitor, p.views])).toEqual([["a", 1]]);
  });

  it("labels bursts of identical one-page visits as likely bots", () => {
    const burst = [0, 2, 5, 9].map((minute, i) => visit(`b${i}`, `2026-12-23T02:0${minute}:00Z`, { visitor: `b${i}`, device: "Windows", browser: "Chrome" }));
    const bots = (log: LoggedVisit[]) => groupVisitors(log, []).filter((v) => v.bot).map((v) => v.visitor).sort();
    expect(bots(burst)).toEqual(["b0", "b1", "b2", "b3"]);
    expect(bots(burst.slice(1))).toEqual([]);
    // Spread out, on phones, or sent by a shared link: people.
    expect(bots(burst.map((v, i) => ({ ...v, at: `2026-12-23T0${i}:00:00Z` })))).toEqual([]);
    expect(bots(burst.map((v) => ({ ...v, device: "iPhone" })))).toEqual([]);
    expect(bots(burst.map((v) => ({ ...v, from: "linkedin.com" })))).toEqual([]);
    // One of them clicked something, so it is a person and the rest are too few.
    expect(bots([...burst, visit("c", "2026-12-23T02:06:00Z", { visitor: "b1", device: "Windows", browser: "Chrome", kind: "event", what: "email" })])).toEqual([]);
  });

  it("labels a one-page visit from a cloud server, but not someone who looks around", () => {
    const one = visit("1", "2026-12-23T10:00:00Z", { network: "16509" });
    expect(groupVisitors([one], [])[0].bot).toMatch(/cloud/);
    expect(groupVisitors([one, visit("2", "2026-12-23T10:01:00Z", { network: "16509", what: "/gallery" })], [])[0].bot).toBe("");
    expect(groupVisitors([visit("1", "2026-12-23T10:00:00Z")], [])[0].bot).toBe("");
  });

  it("names devices and browsers", () => {
    expect(describeAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1")).toEqual({ device: "iPhone", browser: "Safari" });
    expect(describeAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36 Edg/143.0")).toEqual({ device: "Windows", browser: "Edge" });
    expect(decodeHeader("S%C3%A3o%20Paulo")).toBe("São Paulo");
  });
});

describe("visit log encryption", () => {
  beforeEach(() => {
    vi.stubEnv("GCS_PRIVATE_KEY", "-----BEGIN TEST-----\\nabc\\n-----END TEST-----");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("stores nothing readable and refuses tampered data", async () => {
    const { open, seal } = await import("@/lib/visits");
    const sealed = seal({ city: "Calgary" });
    expect(Buffer.from(sealed, "base64").toString("latin1")).not.toContain("Calgary");
    expect(open(sealed)).toEqual({ city: "Calgary" });
    const bad = Buffer.from(sealed, "base64");
    bad[30] ^= 1;
    expect(() => open(bad.toString("base64"))).toThrow();
  });
});
