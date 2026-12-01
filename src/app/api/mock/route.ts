/**
 * /api/mock — deterministic mock stats for designing/testing the overlay
 * without YouTube credentials. Standard Request/Response (no framework
 * imports) so it's trivially unit-testable.
 *
 * Defaults: viewers 50000, likes 12000, subs 60000000.
 * Query params (all optional):
 *   ?small=1            -> small mock values instead (viewers 5, likes 0, subs 12)
 *   ?viewers=N          -> override viewers (integer; small values allowed)
 *   ?likes=N            -> override likes
 *   ?subs=N             -> override subs
 * e.g. /api/mock?viewers=7&likes=3&subs=999  (small values)
 */

import { buildMockStats } from "../../../lib/mock-stats.ts";
import { overlayKeyMatches } from "../../../lib/overlay-key.ts";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function parseCount(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function parseBool(raw: string | null): boolean {
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on";
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (!overlayKeyMatches(url, request.headers)) {
    return Response.json({ error: "Invalid overlay key." }, { status: 401, headers: NO_STORE });
  }
  const params = url.searchParams;

  const body = buildMockStats({
    small: parseBool(params.get("small")),
    viewers: parseCount(params.get("viewers")),
    likes: parseCount(params.get("likes")),
    subs: parseCount(params.get("subs")),
  });

  return Response.json(body, { headers: NO_STORE });
}
