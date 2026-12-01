import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getMockChatPage } from "@/lib/mock";
import { fetchChatPage } from "@/lib/youtube";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(req: NextRequest) {
  const env = getEnv();
  const pageToken = req.nextUrl.searchParams.get("pageToken");

  if (env.mock) {
    return NextResponse.json(getMockChatPage(), { headers: NO_STORE });
  }

  if (!env.configured) {
    return NextResponse.json(
      { error: "YOUTUBE_API_KEY and YOUTUBE_CHANNEL_ID must be set (or MOCK=true).", messages: [], pageToken: null, pollingIntervalMillis: 10000 },
      { status: 503, headers: NO_STORE },
    );
  }

  try {
    const page = await fetchChatPage(env.apiKey, env.channelId, env.videoId, pageToken);
    return NextResponse.json(page, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error fetching chat";
    return NextResponse.json(
      { messages: [], pageToken: null, pollingIntervalMillis: 10_000, error: message },
      { status: 502, headers: NO_STORE },
    );
  }
}
