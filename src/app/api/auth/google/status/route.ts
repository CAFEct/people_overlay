import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getGoogleTokens } from "@/lib/token-store";

export const dynamic = "force-dynamic";

/** Admin-only: has the channel owner's YouTube account been connected? Never exposes tokens. */
export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const tokens = await getGoogleTokens();
  return NextResponse.json(
    { connected: tokens !== null, expiresAt: tokens?.expiresAt ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
