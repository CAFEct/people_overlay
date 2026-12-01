"use client";

import OverlayShell from "./OverlayShell";
import StatsBar from "./StatsBar";
import { useStats } from "@/hooks/useStats";

export interface StatsOverlayProps {
  theme: string;
  scale: number;
  size: number;
  overlayKey?: string;
}

export default function StatsOverlay({ theme, scale, size, overlayKey }: StatsOverlayProps) {
  const { stats, isOnline } = useStats(overlayKey);

  return (
    <OverlayShell theme={theme} scale={String(scale)}>
      <div className="flex h-full w-full items-start p-2">
        <StatsBar
          likes={stats?.likes ?? null}
          viewers={stats?.viewers ?? null}
          subs={stats?.subs ?? null}
          isOnline={isOnline}
          size={size}
        />
      </div>
    </OverlayShell>
  );
}
