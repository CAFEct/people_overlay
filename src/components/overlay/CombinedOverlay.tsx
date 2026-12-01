"use client";

import OverlayShell from "./OverlayShell";
import StatsBar from "./StatsBar";
import ChatFrame from "./ChatFrame";
import { useStats } from "@/hooks/useStats";
import { useChat } from "@/hooks/useChat";

export interface CombinedOverlayProps {
  theme: string;
  scale: number;
  max: number;
  size: number;
  overlayKey?: string;
}

/**
 * Single-source overlay: stats bar across the top, chat frame anchored to
 * the bottom-left. Designed against a 1920x1080 OBS Browser Source.
 */
export default function CombinedOverlay({ theme, scale, max, size, overlayKey }: CombinedOverlayProps) {
  const { stats, isOnline: statsOnline } = useStats(overlayKey);
  const { messages, isOnline: chatOnline } = useChat(Math.max(1, max), overlayKey);

  return (
    <OverlayShell theme={theme} scale={String(scale)}>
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
