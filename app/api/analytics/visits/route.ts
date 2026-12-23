import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { groupVisitors } from "@/lib/visits-core";
import { markMine, networkName, readVisits } from "@/lib/visits";

// Private: who visited, from where and when. Needs the admin password in x-admin-token.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? process.env.BLOG_ADMIN_TOKEN;
const digest = (value: string) => createHash("sha256").update(value).digest();

function allowed(request: NextRequest) {
  const given = request.headers.get("x-admin-token");
  return !!ADMIN_TOKEN && !!given && timingSafeEqual(digest(given), digest(ADMIN_TOKEN));
}

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  if (!allowed(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  try {
    const { log, mine } = await readVisits();
    const visitors = groupVisitors(log, mine);
    const numbers = [...new Set(visitors.map((v) => v.network).filter(Boolean))].slice(0, 60);
    const names = new Map(await Promise.all(numbers.map(async (n) => [n, await networkName(n)] as const)));
    return NextResponse.json({ visitors: visitors.map((v) => ({ ...v, network: names.get(v.network) ?? "" })) }, { headers });
  } catch (error) {
    console.error("Failed to read the visit log:", error);
    return NextResponse.json({ error: "The visit log couldn't be read" }, { status: 500, headers });
  }
}

/** Marks a browser as the owner's: its visits disappear from the log, past and future. */
export async function POST(request: NextRequest) {
  if (!allowed(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const body = (await request.json().catch(() => null)) as { mine?: unknown } | null;
  if (typeof body?.mine !== "string" || !/^[a-z0-9\-]{1,64}$/i.test(body.mine)) {
    return NextResponse.json({ error: "Send { mine: <visitor id> }" }, { status: 400, headers });
  }
  await markMine(body.mine);
  return NextResponse.json({ ok: true }, { headers });
}
