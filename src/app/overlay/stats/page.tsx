"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import OverlayShell from "@/components/overlay/OverlayShell";
import StatsBar from "@/components/overlay/StatsBar";
import { useStats } from "@/hooks/useStats";

function StatsOverlay() {
  const params = useSearchParams();
  const { stats, isOnline } = useStats();

  const size = Number(params.get("size") ?? "30") || 30;

  return (
    <OverlayShell theme={params.get("theme")} scale={params.get("scale")}>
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

export default function OverlayStatsPage() {
  return (
    <Suspense fallback={null}>
      <StatsOverlay />
    </Suspense>
  );
}
