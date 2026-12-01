/**
 * Pure mock-stats builder for /api/mock. No I/O.
 */
import type { Stats } from "./types";

/** Primary mock values. */
export const MOCK_VIEWERS = 50000;
export const MOCK_LIKES = 12000;
export const MOCK_SUBS = 60000000;

/** Small-value variant. */
export const MOCK_SMALL_VIEWERS = 5;
export const MOCK_SMALL_LIKES = 0;
export const MOCK_SMALL_SUBS = 12;

export interface MockStatsOverrides {
  viewers?: number;
  likes?: number;
  subs?: number;
  small?: boolean;
  /** ISO timestamp; defaults to now. */
  updatedAt?: string;
}

/** Build a Stats payload from optional overrides. */
export function buildMockStats(overrides: MockStatsOverrides = {}): Stats {
  const small = overrides.small ?? false;
  const baseViewers = small ? MOCK_SMALL_VIEWERS : MOCK_VIEWERS;
  const baseLikes = small ? MOCK_SMALL_LIKES : MOCK_LIKES;
  const baseSubs = small ? MOCK_SMALL_SUBS : MOCK_SUBS;

  return {
    viewers: pickCount(overrides.viewers, baseViewers),
    likes: pickCount(overrides.likes, baseLikes),
    subs: pickCount(overrides.subs, baseSubs),
    updatedAt: overrides.updatedAt ?? new Date().toISOString(),
    isLive: true,
  };
}

function pickCount(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}
