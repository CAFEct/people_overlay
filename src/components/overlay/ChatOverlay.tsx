"use client";

import OverlayShell from "./OverlayShell";
import ChatFrame from "./ChatFrame";
import { useChat } from "@/hooks/useChat";

export interface ChatOverlayProps {
  theme: string;
  scale: number;
  max: number;
  overlayKey?: string;
}

export default function ChatOverlay({ theme, scale, max, overlayKey }: ChatOverlayProps) {
  const { messages, isOnline } = useChat(Math.max(1, max), overlayKey);

  return (
    <OverlayShell theme={theme} scale={String(scale)}>
      <div className="h-full w-full p-2">
        <ChatFrame messages={messages} isOnline={isOnline} />
      </div>
    </OverlayShell>
  );
}
