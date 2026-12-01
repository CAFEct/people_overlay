"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import OverlayShell from "@/components/overlay/OverlayShell";
import ChatFrame from "@/components/overlay/ChatFrame";
import { useChat } from "@/hooks/useChat";

function ChatOverlay() {
  const params = useSearchParams();
  const max = Number(params.get("max") ?? "12") || 12;
  const { messages, isOnline } = useChat(Math.max(1, max));

  return (
    <OverlayShell theme={params.get("theme")} scale={params.get("scale")}>
      <div className="h-full w-full p-2">
        <ChatFrame messages={messages} isOnline={isOnline} />
      </div>
    </OverlayShell>
  );
}

export default function OverlayChatPage() {
  return (
    <Suspense fallback={null}>
      <ChatOverlay />
    </Suspense>
  );
}
