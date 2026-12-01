"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import type { ChatMessage as ChatMessageType } from "@/lib/types";

function Badge({ kind }: { kind: ChatMessageType["badges"][number] }) {
  const cfg = {
    owner: { glyph: "♛", color: "var(--badge-owner)", title: "Owner" },
    moderator: { glyph: "🛡", color: "var(--badge-mod)", title: "Moderator" },
    member: { glyph: "♦", color: "var(--badge-member)", title: "Member" },
  }[kind];

  return (
    <span
      title={cfg.title}
      className="inline-grid h-4 w-4 place-items-center rounded-[3px] text-[10px] leading-none"
      style={{ color: cfg.color, background: "var(--panel-inset)", border: `1px solid ${cfg.color}` }}
    >
      {cfg.glyph}
    </span>
  );
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold"
        style={{ background: "var(--panel-inset)", border: "1px solid var(--accent-glow)", color: "var(--accent-soft)" }}
      >
        {name.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={url}
      alt=""
      className="h-7 w-7 shrink-0 rounded-full object-cover"
      style={{ border: "1px solid var(--border-gold-dim)" }}
      onError={() => setFailed(true)}
    />
  );
}

function Segments({ segments }: { segments: ChatMessageType["segments"] }) {
  return (
    <>
      {segments.map((seg, i) => {
        if (seg.type === "text") return <span key={i}>{seg.value}</span>;
        return <Emoji key={i} segment={seg} />;
      })}
    </>
  );
}

function Emoji({ segment }: { segment: Extract<ChatMessageType["segments"][number], { type: "emoji" }> }) {
  const [failed, setFailed] = useState(false);
  if (segment.unicode) return <span aria-label={segment.token}>{segment.unicode}</span>;
  if (segment.imageUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={segment.imageUrl}
        alt={segment.token}
        className="inline-block h-5 w-5 align-middle"
        onError={() => setFailed(true)}
      />
    );
  }
  return <span className="opacity-70">{`:${segment.token}:`}</span>;
}

interface ChatMessageProps {
  message: ChatMessageType;
}

/**
 * One chat row. Super chats get the gold plate treatment; long text wraps
 * inside the plate so the frame never overflows.
 */
export default function ChatMessage({ message }: ChatMessageProps) {
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.4 } }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      className={message.isSuperChat ? "message-plate relative" : "relative"}
      style={
        message.isSuperChat
          ? { background: "var(--sc-bg)", border: "1px solid var(--sc-border)", borderRadius: "var(--plate-radius)", boxShadow: "0 0 14px rgba(201,162,75,0.35)" }
          : undefined
      }
    >
      <div className={message.isSuperChat ? "flex items-start gap-2 p-2" : "flex items-start gap-2 px-2 py-1"}>
        <Avatar name={message.author} url={message.avatarUrl} />
        <div className="min-w-0 flex-1 font-sans text-sm leading-snug">
          <div className="flex flex-wrap items-center gap-1">
            {message.badges.map((b) => (
              <Badge key={b} kind={b} />
            ))}
            <span className="font-semibold text-[var(--accent-soft)]" style={{ textShadow: "0 0 8px var(--accent-glow)" }}>
              {message.author}
            </span>
            {message.isSuperChat && message.amount && (
              <span
                className="ml-1 rounded px-1.5 py-0.5 text-[11px] font-bold"
                style={{ background: "var(--sc-amount-bg)", color: "var(--sc-amount-text)" }}
              >
                {message.amount}
              </span>
            )}
          </div>
          {message.segments.length > 0 && (
            <p className="mt-0.5 break-words text-[var(--text-primary)]">
              <Segments segments={message.segments} />
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
