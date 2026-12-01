/**
 * Overlay API key check (pure, no framework imports — safe for node --test).
 * Consumed by OBS, which cannot do interactive auth: when OVERLAY_SECRET is
 * configured, overlay endpoints require ?key=... or the x-overlay-key header
 * (timing-safe comparison).
 */

import { timingSafeEqual } from "node:crypto";

export function overlayKeyMatches(url: URL, headers: Headers): boolean {
  const secret = process.env.OVERLAY_SECRET ?? "";
  if (!secret) return true;

  const provided = url.searchParams.get("key") ?? headers.get("x-overlay-key") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}
