"use client";

import { useState } from "react";
import AnimatedNumber from "./AnimatedNumber";
import { formatCount } from "@/lib/format-count";

export type StatKind = "likes" | "viewers" | "subs";

const CONFIG: Record<StatKind, { label: string; badgeAsset: string; fallbackGlyph: string; colorVar: string }> = {
  likes: { label: "Likes", badgeAsset: "/assets/overlay/badge-likes.png", fallbackGlyph: "♥", colorVar: "#fb7185" },
  viewers: { label: "Viewers", badgeAsset: "/assets/overlay/badge-viewers.png", fallbackGlyph: "👁", colorVar: "var(--accent-soft)" },
  subs: { label: "Subs", badgeAsset: "/assets/overlay/badge-subs.png", fallbackGlyph: "✦", colorVar: "var(--border-gold)" },
};

interface StatItemProps {
  kind: StatKind;
  label?: string;
  value: number | null;
  /** Font size of the number, px. Scales with the ?scale param upstream. */
  size?: number;
  /** Formatter applied to the raw value on every animation frame. */
  format?: (n: number) => string;
}

/**
 * One stat cell: PNG badge icon (CSS glyph fallback), label and animated value.
 */
export default function StatItem({ kind, label, value, size = 30, format }: StatItemProps) {
  const [assetFailed, setAssetFailed] = useState(false);
  const cfg = CONFIG[kind];

  return (
    <div className="flex min-w-[120px] items-center gap-3 px-4" style={{ fontSize: size }}>
      {assetFailed ? (
        <span
          aria-hidden
          className="grid h-9 w-9 place-items-center rounded-full text-lg"
          style={{
            color: cfg.colorVar,
            background: "var(--panel-inset)",
            border: "1px solid var(--border-gold-dim)",
            boxShadow: "0 0 12px var(--accent-glow)",
          }}
        >
          {cfg.fallbackGlyph}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cfg.badgeAsset}
          alt=""
          className="h-9 w-9 object-contain drop-shadow-[0_0_8px_var(--accent-glow)]"
          onError={() => setAssetFailed(true)}
        />
      )}
      <div className="flex flex-col leading-none">
        <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-secondary)]">
          {label ?? cfg.label}
        </span>
        <AnimatedNumber value={value} className="mt-1" format={format ?? formatCount} />
      </div>
    </div>
  );
}
