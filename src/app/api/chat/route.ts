import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getMockChatPage } from "@/lib/mock";
import { fetchChatPage } from "@/lib/youtube";
import { checkOverlayKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(req: NextRequest) {
  if (!checkOverlayKey(req)) {
    return NextResponse.json({ error: "Invalid overlay key." }, { status: 401, headers: NO_STORE });
  }

  const env = getEnv();

  if (env.mock) {
    return NextResponse.json(getMockChatPage(), { headers: NO_STORE });
  }

  try {
    const page = await fetchChatPage();
    if (!page.connected) {
      // Not an error for the overlay: keep last known messages on screen.
      return NextResponse.json(
        { messages: [], pageToken: null, pollingIntervalMillis: 10_000, error: "YouTube account not connected. Sign in at /admin." },
        { status: 503, headers: NO_STORE },
      );
    }
    return NextResponse.json(page, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error fetching chat";
    return NextResponse.json(
      { messages: [], pageToken: null, pollingIntervalMillis: 10_000, error: message },
      { status: 502, headers: NO_STORE },
    );
  }
}
