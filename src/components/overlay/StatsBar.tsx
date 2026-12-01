"use client";

import { useEffect, useState } from "react";
import StatItem, { StatKind } from "./StatItem";
import { formatCount, formatFull } from "@/lib/format-count";

interface StatsBarProps {
  likes: number | null;
  viewers: number | null;
  subs: number | null;
  isOnline: boolean;
  /** Number font size in px at scale=1. */
  size?: number;
  /**
   * Number format. "compact" (default) uses formatCount; "full" shows the
   * exact number with separators. Falls back to the ?format=full query
   * param on the page URL when this prop is not set.
   */
  format?: "compact" | "full";
}

const ORDER: StatKind[] = ["likes", "viewers", "subs"];

type Formatter = (n: number) => string;

/**
 * Horizontal stat bar. The stats-bar.png asset is layered over the CSS
 * gradient fallback by .stats-bar-bg (see globals.css), so the bar looks
 * correct with or without the asset.
 */
export default function StatsBar({ likes, viewers, subs, isOnline, size = 30, format }: StatsBarProps) {
  const values: Record<StatKind, number | null> = { likes, viewers, subs };

  // ?format=full on the page URL -> exact number with separators.
  const [queryFull, setQueryFull] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setQueryFull(new URLSearchParams(window.location.search).get("format") === "full");
  }, []);

  const full = format ? format === "full" : queryFull;
  const formatter: Formatter = full ? formatFull : formatCount;

  return (
    <div className="stats-bar-bg panel panel-trim flex w-full items-center justify-center gap-8 px-6 py-3">
      <div className="noise-overlay" />
      {ORDER.map((kind, i) => (
        <div key={kind} className="flex items-center">
          {i > 0 && <span aria-hidden className="mx-6 h-8 w-px bg-[var(--border-gold-dim)]" />}
          <StatItem kind={kind} value={values[kind]} size={size} format={formatter} />
        </div>
      ))}
      {!isOnline && <span className="offline-chip absolute right-3 top-1/2 -translate-y-1/2">offline</span>}
    </div>
  );
}
