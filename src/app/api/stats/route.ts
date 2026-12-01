import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { buildMockStats } from "@/lib/mock-stats";
import { fetchStats } from "@/lib/youtube";
import { checkOverlayKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(req: NextRequest) {
  if (!checkOverlayKey(req)) {
    return NextResponse.json({ error: "Invalid overlay key." }, { status: 401, headers: NO_STORE });
  }

  const env = getEnv();

  if (env.mock) {
    return NextResponse.json(buildMockStats(), { headers: NO_STORE });
  }

  if (!env.configured) {
    return NextResponse.json(
      { error: "YOUTUBE_API_KEY and YOUTUBE_CHANNEL_ID must be set (or MOCK=true)." },
      { status: 503, headers: NO_STORE },
    );
  }

  try {
    const stats = await fetchStats();
    return NextResponse.json(stats, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error fetching stats";
    // 502 + error field: the client keeps showing last known values.
    return NextResponse.json({ error: message }, { status: 502, headers: NO_STORE });
  }
}
