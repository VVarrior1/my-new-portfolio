// The private visit log: pure helpers, no I/O. Storage lives in lib/visits.ts; only /admin reads it.

export type Visit = {
  /** ISO time. */
  at: string;
  /** Random browser id from the pf_vid cookie. */
  visitor: string;
  kind: "view" | "event";
  /** The page path, or the event's name. */
  what: string;
  city: string;
  region: string;
  /** Two-letter country code. */
  country: string;
  device: string;
  browser: string;
  /** Network number (ASN) the visitor came from, "" if unknown. Named when it is read. */
  network: string;
  /** Where the first view of the day came from. */
  from: string;
};

export type LoggedVisit = Visit & { key: string };

export type Session = { start: string; end: string; from: string; steps: Array<{ at: string; kind: Visit["kind"]; what: string }> };

export type Visitor = Pick<Visit, "visitor" | "city" | "region" | "country" | "device" | "browser" | "network"> & {
  first: string;
  last: string;
  views: number;
  sessions: Session[];
  /** Why this is probably software rather than a person, "" if nothing suggests it. */
  bot: string;
};

/** A gap longer than this starts a new visit. */
export const SESSION_GAP_MS = 30 * 60 * 1000;

/** Names the device and browser from a user agent. Rough on purpose: it is for reading, not for matching. */
export function describeAgent(agent: string): { device: string; browser: string } {
  const device = /iPhone/.test(agent)
    ? "iPhone"
    : /iPad/.test(agent)
      ? "iPad"
      : /Android/.test(agent)
        ? /Mobile/.test(agent)
          ? "Android phone"
          : "Android tablet"
        : /Windows/.test(agent)
          ? "Windows"
          : /Macintosh|Mac OS X/.test(agent)
            ? "Mac"
            : /CrOS/.test(agent)
              ? "Chromebook"
              : /Linux/.test(agent)
                ? "Linux"
                : "Unknown device";
  const browser = /LinkedInApp/.test(agent)
    ? "LinkedIn app"
    : /Instagram/.test(agent)
      ? "Instagram app"
      : /Edg(e|A|iOS)?\//.test(agent)
        ? "Edge"
        : /OPR\//.test(agent)
          ? "Opera"
          : /SamsungBrowser/.test(agent)
            ? "Samsung Internet"
            : /Firefox|FxiOS/.test(agent)
              ? "Firefox"
              : /Chrome|CriOS/.test(agent)
                ? "Chrome"
                : /Safari/.test(agent)
                  ? "Safari"
                  : "Unknown browser";
  return { device, browser };
}

/** Vercel percent-encodes city names ("S%C3%A3o%20Paulo"). */
export function decodeHeader(value: string | null): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value).slice(0, 80);
  } catch {
    return value.slice(0, 80);
  }
}

export function isVisit(value: unknown): value is Visit {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (v.kind === "view" || v.kind === "event") && ["at", "visitor", "what", "city", "region", "country", "device", "browser", "network", "from"].every((k) => typeof v[k] === "string");
}

/**
 * Networks that rent out servers. Cloudflare, Akamai and Fastly are left out on purpose: iCloud
 * Private Relay sends real iPhone and Mac visitors through them. So are hosts mostly used by VPNs.
 */
const CLOUD_NETWORKS = new Set([
  "16509", "14618", // Amazon
  "8075", // Microsoft
  "15169", "396982", // Google
  "31898", // Oracle
  "36351", // IBM
  "14061", // DigitalOcean
  "16276", // OVH
  "24940", "213230", // Hetzner
  "63949", // Linode
  "20473", // Vultr
  "51167", // Contabo
  "45102", "37963", // Alibaba
  "132203", "45090", // Tencent
]);

export const isCloudNetwork = (asn: string | null | undefined): boolean => !!asn && CLOUD_NETWORKS.has(asn);

/** This many one-page strangers with the same setup, this close together, are taken for one tool. */
const BURST_SIZE = 4;
const BURST_MS = 10 * 60 * 1000;

/** Labels likely bots. Anyone who opened a second page or clicked something is taken for a person. */
function labelBots(people: Visitor[]): Visitor[] {
  const groups = new Map<string, Visitor[]>();
  for (const person of people) {
    const steps = person.sessions.flatMap((s) => s.steps);
    if (steps.length !== 1) continue;
    if (isCloudNetwork(person.network)) person.bot = "came from a cloud server";
    // A link shared in a chat or a post also brings a crowd, but with a referrer or mostly on phones.
    if (person.sessions[0].from || !/^(Windows|Mac|Linux)$/.test(person.device)) continue;
    const setup = [person.device, person.browser, steps[0].what].join("|");
    groups.set(setup, [...(groups.get(setup) ?? []), person]);
  }
  for (const group of groups.values()) {
    group.sort((a, b) => (a.first < b.first ? -1 : 1));
    for (let i = 0; i + BURST_SIZE <= group.length; i++) {
      const burst = group.slice(i, i + BURST_SIZE);
      if (Date.parse(burst[BURST_SIZE - 1].first) - Date.parse(burst[0].first) > BURST_MS) continue;
      for (const person of burst) person.bot ||= "part of a burst of near-identical visits";
    }
  }
  return people;
}

/** Everyone except the owner's own browsers, most recent first, with their pages split into visits. */
export function groupVisitors(log: LoggedVisit[], mine: string[]): Visitor[] {
  const hidden = new Set(mine);
  const seen = new Set<string>();
  const people = new Map<string, Visitor>();
  for (const visit of [...log].sort((a, b) => (a.key < b.key ? -1 : 1))) {
    if (hidden.has(visit.visitor) || seen.has(visit.key)) continue;
    seen.add(visit.key);
    const { at, visitor, kind, what, from, city, region, country, device, browser, network } = visit;
    let person = people.get(visitor);
    if (!person) people.set(visitor, (person = { visitor, city, region, country, device, browser, network, first: at, last: at, views: 0, sessions: [], bot: "" }));
    // The latest place and device win, unless the newer hit doesn't know them.
    if (city || country) Object.assign(person, { city, region, country });
    if (network) person.network = network;
    Object.assign(person, { device, browser });
    let session = person.sessions.at(-1);
    if (!session || Date.parse(at) - Date.parse(session.end) > SESSION_GAP_MS) person.sessions.push((session = { start: at, end: at, from, steps: [] }));
    session.end = at;
    session.from ||= from;
    session.steps.push({ at, kind, what });
    person.last = at;
    if (kind === "view") person.views += 1;
  }
  return labelBots([...people.values()]).sort((a, b) => (a.last < b.last ? 1 : -1));
}
