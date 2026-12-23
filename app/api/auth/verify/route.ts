import { markMine } from "@/lib/visits";
import { NextResponse, type NextRequest } from "next/server";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? process.env.BLOG_ADMIN_TOKEN;

export async function POST(request: NextRequest) {
  if (!ADMIN_TOKEN) {
    console.error("ADMIN_TOKEN not configured in environment");
    return NextResponse.json(
      { error: "ADMIN_TOKEN environment variable not set" },
      { status: 500 }
    );
  }

  let payload: { token: string };

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const providedToken = payload.token;

  if (!providedToken) {
    return NextResponse.json({ error: "Token is required" }, { status: 400 });
  }

  if (providedToken !== ADMIN_TOKEN) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  // Signing in proves this browser is the owner's: stop counting it, and hide what it did before.
  const response = NextResponse.json({ success: true, message: "Token verified successfully" });
  const visitor = request.cookies.get("pf_vid")?.value;
  if (visitor && !request.cookies.get("pf_optout")) {
    await markMine(visitor).catch((error) => console.error("Couldn't mark the owner's browser:", error));
  }
  response.cookies.set("pf_optout", "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 24 * 365 * 5,
  });
  return response;
}