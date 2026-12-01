"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import OverlayShell from "@/components/overlay/OverlayShell";
import StatsBar from "@/components/overlay/StatsBar";
import ChatFrame from "@/components/overlay/ChatFrame";
import { useStats } from "@/hooks/useStats";
import { useChat } from "@/hooks/useChat";

/**
 * Single-source overlay: stats bar across the top, chat frame anchored to
 * the bottom-left. Designed against a 1920x1080 OBS Browser Source.
 */
function CombinedOverlay() {
  const params = useSearchParams();
  const max = Number(params.get("max") ?? "12") || 12;
  const size = Number(params.get("size") ?? "28") || 28;

  const { stats, isOnline: statsOnline } = useStats();
  const { messages, isOnline: chatOnline } = useChat(Math.max(1, max));

  return (
    <OverlayShell theme={params.get("theme")} scale={params.get("scale")}>
      <div className="relative h-full w-full">
        <div className="absolute inset-x-4 top-3">
          <StatsBar
            likes={stats?.likes ?? null}
            viewers={stats?.viewers ?? null}
            subs={stats?.subs ?? null}
            isOnline={statsOnline}
            size={size}
          />
        </div>
        <div className="absolute bottom-3 left-4 h-[420px] w-[360px]">
          <ChatFrame messages={messages} isOnline={chatOnline} />
        </div>
      </div>
    </OverlayShell>
  );
}

export default function OverlayAllPage() {
  return (
    <Suspense fallback={null}>
      <CombinedOverlay />
    </Suspense>
  );
}
