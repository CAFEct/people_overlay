"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence } from "framer-motion";
import type { ChatMessage as ChatMessageType } from "@/lib/types";
import ChatMessage from "./ChatMessage";

interface ChatFrameProps {
  messages: ChatMessageType[];
  isOnline: boolean;
}

/**
 * Ornate chat frame: fixed height, newest message at the bottom, old ones
 * scroll up and fade through the top mask. Nothing escapes the frame.
 */
export default function ChatFrame({ messages, isOnline }: ChatFrameProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep pinned to the newest message.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <div className="chat-frame flex h-full w-full flex-col" style={{ borderWidth: 26 }}>
      <div className="noise-overlay" />
      <header className="relative px-4 pt-3 pb-1 text-center">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.35em] text-[var(--text-primary)]">
          Live Chat
        </h2>
        <div className="divider mt-2" />
      </header>

      <div
        ref={scrollRef}
        className="chat-scroll relative flex-1 overflow-y-auto px-3 pb-3 pt-1"
      >
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <ChatMessage key={m.id} message={m} />
          ))}
        </AnimatePresence>
      </div>

      {!isOnline && (
        <div className="relative px-3 pb-2 text-center">
          <span className="offline-chip">offline</span>
        </div>
      )}
    </div>
  );
}
