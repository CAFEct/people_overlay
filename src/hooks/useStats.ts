"use client";

import { useEffect, useRef, useState } from "react";
import type { Stats, StatsResponse } from "@/lib/types";

const POLL_MS = 15_000;

interface UseStatsResult {
  stats: Stats | null;
  error: string | null;
  isOnline: boolean;
}

/**
 * Polls /api/stats. On failure the last known snapshot is kept so the
 * overlay never goes blank or crashes mid-stream.
 */
export function useStats(overlayKey?: string): UseStatsResult {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function tick() {
      try {
        const url = overlayKey ? `/api/stats?key=${encodeURIComponent(overlayKey)}` : "/api/stats";
        const res = await fetch(url, { cache: "no-store" });
        const body = (await res.json()) as StatsResponse;
        if (cancelled) return;
        if (!res.ok || body.error) {
          setError(body.error ?? `stats request failed (${res.status})`);
          setIsOnline(false);
        } else {
          setStats({ likes: body.likes, viewers: body.viewers, subs: body.subs, updatedAt: body.updatedAt, isLive: body.isLive });
          setError(null);
          setIsOnline(true);
        }
      } catch {
        if (!cancelled) {
          setError("network error");
          setIsOnline(false);
        }
      } finally {
        if (!cancelled) timer.current = setTimeout(tick, POLL_MS);
      }
    }

    void tick();
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [overlayKey]);

  return { stats, error, isOnline };
}
