/**
 * Shared server-side cache on Firestore (serverless instances share no memory).
 *
 * Documents:
 *   cache/liveState { status, videoId, liveChatId, title, checkedAt }
 *   cache/stats     { likes, viewers, subs, updatedAt, isLive, checkedAt }
 *   cache/chatState { nextPageToken, pollingIntervalMillis, checkedAt,
 *                     buffer, bufferUpdatedAt }
 *
 * withFreshData() implements a lightweight lock: a Firestore transaction
 * advances `checkedAt` before a refresh starts, so concurrent instances see a
 * recent timestamp and serve the cached value instead of calling YouTube.
 */

import { getAdminDb } from "./firebase-admin";

export interface LiveState {
  status: "live" | "offline";
  videoId: string | null;
  liveChatId: string | null;
  title: string | null;
  checkedAt: number;
}

export interface StatsCache {
  likes: number | null;
  viewers: number | null;
  subs: number | null;
  updatedAt: string;
  isLive: boolean;
  checkedAt: number;
}

export interface ChatState {
  nextPageToken: string | null;
  pollingIntervalMillis: number;
  checkedAt: number;
  /** Rolling buffer of the last ~50 messages for cold starts/reconnects. */
  buffer?: unknown[];
  bufferUpdatedAt?: number;
}

type Cached = { checkedAt?: number };

export interface FreshResult<T> {
  data: T | null;
  source: "cache" | "refresh" | "stale" | "empty";
}

/**
 * Returns cached data when fresh; otherwise claims a refresh via a
 * transaction (advancing checkedAt as the lock) and calls `refresh()`.
 * If another instance holds the lock, the stale value is returned.
 */
export async function withFreshData<T extends Cached>(
  path: string,
  opts: { minIntervalMs: (prev: T | null) => number; lockMs: number },
  refresh: () => Promise<T>,
): Promise<FreshResult<T>> {
  const db = getAdminDb();
  const ref = db.doc(path);
  const now = Date.now();

  const decision = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const prev = (snap.data() as T | undefined) ?? null;
    const age = prev?.checkedAt ? now - prev.checkedAt : Number.POSITIVE_INFINITY;

    if (age < opts.minIntervalMs(prev)) return { action: "cache" as const, prev };
    if (age < opts.lockMs) return { action: "stale" as const, prev };

    // Claim the refresh: advancing checkedAt makes other instances wait.
    tx.set(ref, { ...prev, checkedAt: now }, { merge: true });
    return { action: "refresh" as const, prev };
  });

  if (decision.action !== "refresh") {
    return { data: decision.prev, source: decision.action };
  }

  try {
    const fresh = await refresh();
    await ref.set({ ...fresh });
    return { data: fresh, source: "refresh" };
  } catch (err) {
    // Keep serving the previous value; checkedAt is already advanced, so the
    // next attempt backs off for minIntervalMs.
    console.error(`cache refresh failed for ${path}:`, err instanceof Error ? err.message : err);
    return { data: decision.prev, source: "stale" };
  }
}

export async function readCacheDoc<T>(path: string): Promise<T | null> {
  try {
    const snap = await getAdminDb().doc(path).get();
    return (snap.data() as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function writeCacheDoc(path: string, data: Record<string, unknown>): Promise<void> {
  await getAdminDb().doc(path).set(data, { merge: true });
}
