import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "crypto";
import { Resolver } from "dns/promises";
import { deleteObject, listKeys, NAMESPACE, publicUrl, putIfGeneration } from "@/lib/analytics";
import { inboxKey, inboxKeyTime } from "@/lib/analytics-core";
import { isVisit, type LoggedVisit, type Visit } from "@/lib/visits-core";

// The private visit log. The bucket is PUBLIC (it serves the gallery), so everything here is
// encrypted before it is stored; without the key the objects are noise.
//   <ns>/visits/<key>.json       one object per hit
//   <ns>/visit-days/<day>.json   a finished day's hits in one object
//   <ns>/visits-mine/<key>.json  one browser id the owner marked as their own

const VISITS = `${NAMESPACE}/visits/`;
const DAYS = `${NAMESPACE}/visit-days/`;
const MINE = `${NAMESPACE}/visits-mine/`;

function secret(): Buffer {
  const source = process.env.GCS_PRIVATE_KEY;
  if (!source) throw new Error("GCS_PRIVATE_KEY is needed to encrypt the visit log");
  // Same key whether the PEM is stored with real or escaped newlines.
  return Buffer.from(hkdfSync("sha256", source.replace(/\\n|\s/g, ""), "portfolio", "visit-log-v1", 32));
}

export function seal(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function open(sealed: string): unknown {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8"));
}

const put = (name: string, value: unknown) => putIfGeneration(name, { sealed: seal(value) }, "0", "private, max-age=0");

export async function logVisit(visit: Visit): Promise<void> {
  await put(`${VISITS}${inboxKey(Date.parse(visit.at), randomBytes(6).toString("hex"))}.json`, visit);
}

export async function markMine(visitor: string): Promise<void> {
  await put(`${MINE}${inboxKey(Date.now(), randomBytes(6).toString("hex"))}.json`, visitor);
}

/** Reads and decrypts objects a few at a time. One unreadable object is skipped, not fatal. */
async function readAll(names: string[]): Promise<Array<{ name: string; value: unknown }>> {
  const out: Array<{ name: string; value: unknown }> = [];
  const queue = [...names];
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      try {
        const response = await fetch(publicUrl(name, true), { cache: "no-store" });
        if (response.ok) out.push({ name, value: open(((await response.json()) as { sealed: string }).sealed) });
      } catch (error) {
        console.warn("Skipped an unreadable visit log object", name, error);
      }
    }
  };
  await Promise.all(Array.from({ length: 24 }, worker));
  return out;
}

const keyOf = (name: string) => name.slice(name.lastIndexOf("/") + 1).replace(/\.json$/, "");
const dayOf = (key: string) => new Date(inboxKeyTime(key)).toISOString().slice(0, 10);

/** The whole log plus the owner's browser ids. Finished days are packed into one object each on the way. */
export async function readVisits(): Promise<{ log: LoggedVisit[]; mine: string[] }> {
  const [singles, days, mine] = await Promise.all([listKeys(VISITS), listKeys(DAYS), listKeys(MINE)]);
  const [single, packed, own] = await Promise.all([readAll(singles), readAll(days), readAll(mine)]);
  const fresh = single.flatMap(({ name, value }) => (isVisit(value) ? [{ ...value, key: keyOf(name) }] : []));
  const old = packed.flatMap(({ value }) => (Array.isArray(value) ? (value as unknown[]).filter((v): v is LoggedVisit => isVisit(v) && typeof (v as { key?: unknown }).key === "string") : []));

  // A day is packed once, a full day after it ended, so nothing is still being written to it.
  // Hits are deleted only when their day's pack is known to hold them; duplicates are dropped by key.
  const settled = new Date(Date.now() - 48 * 3600 * 1000).toISOString().slice(0, 10);
  const have = new Set(old.map((v) => v.key));
  const packedDays = new Set(days.map(keyOf));
  const remove = fresh.filter((v) => have.has(v.key)).map((v) => v.key);
  for (const day of new Set(fresh.map((v) => dayOf(v.key)))) {
    if (day > settled || packedDays.has(day)) continue;
    const hits = fresh.filter((v) => dayOf(v.key) === day);
    // Leave the day alone if any of its objects couldn't be read this time.
    if (hits.length !== singles.filter((name) => dayOf(keyOf(name)) === day).length) continue;
    if (await put(`${DAYS}${day}.json`, hits)) remove.push(...hits.map((v) => v.key));
  }
  await Promise.allSettled(remove.map((key) => deleteObject(`${VISITS}${key}.json`)));

  return { log: [...old, ...fresh], mine: own.flatMap(({ value }) => (typeof value === "string" ? [value] : [])) };
}

const networks = new Map<string, string>();

/** The organisation behind a network number, from Team Cymru's DNS registry. Only the number is sent, never the visitor. */
export async function networkName(asn: string): Promise<string> {
  if (!/^\d{1,10}$/.test(asn)) return "";
  const known = networks.get(asn);
  if (known !== undefined) return known;
  try {
    // "852 | CA | arin | 1998-04-16 | ASN852 - TELUS Communications Inc., CA" -> "TELUS Communications Inc."
    const resolver = new Resolver({ timeout: 2000, tries: 2 });
    const record = (await resolver.resolveTxt(`AS${asn}.asn.cymru.com`))[0].join("");
    const name = record.split(" | ").at(-1)!.replace(/^\S+ - /, "").replace(/, [A-Z]{2}$/, "").slice(0, 80);
    networks.set(asn, name);
    return name;
  } catch {
    return "";
  }
}
