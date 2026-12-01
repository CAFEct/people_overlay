import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getMockStats } from "@/lib/mock";
import { fetchStats } from "@/lib/youtube";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const env = getEnv();

  if (env.mock) {
    return NextResponse.json(getMockStats(), { headers: NO_STORE });
  }

  if (!env.configured) {
    return NextResponse.json(
      { error: "YOUTUBE_API_KEY and YOUTUBE_CHANNEL_ID must be set (or MOCK=true)." },
      { status: 503, headers: NO_STORE },
    );
  }

  try {
    const stats = await fetchStats(env.apiKey, env.channelId, env.videoId);
    return NextResponse.json(stats, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error fetching stats";
    // 502 + error field: the client keeps showing last known values.
    return NextResponse.json({ error: message }, { status: 502, headers: NO_STORE });
  }
}
