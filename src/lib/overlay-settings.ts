/**
 * Optional overlay configuration stored in Firestore at `settings/overlay`:
 *   { theme?: string, scale?: number, max?: number, size?: number }
 *
 * Read server-side by the overlay pages with a 60 s in-memory cache; URL
 * params always override these defaults. Missing doc / Firestore down -> {}.
 */

import { getAdminDb } from "./firebase-admin";

export interface OverlaySettings {
  theme?: string;
  scale?: number;
  max?: number;
  size?: number;
}

const CACHE_TTL_MS = 60_000;

let cache: { value: OverlaySettings; at: number } | null = null;

export async function getOverlaySettings(): Promise<OverlaySettings> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.value;

  let value: OverlaySettings = {};
  try {
    const snap = await getAdminDb().doc("settings/overlay").get();
    const data = snap.data();
    if (data) {
      value = {
        theme: typeof data.theme === "string" ? data.theme : undefined,
        scale: typeof data.scale === "number" ? data.scale : undefined,
        max: typeof data.max === "number" ? data.max : undefined,
        size: typeof data.size === "number" ? data.size : undefined,
      };
    }
  } catch {
    value = {};
  }

  cache = { value, at: Date.now() };
  return value;
}
