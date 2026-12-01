"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage, ChatResponse } from "@/lib/types";

const DEFAULT_POLL_MS = 3_000;

interface UseChatResult {
  /** Newest last; trimmed to `max` visible messages. */
  messages: ChatMessage[];
  error: string | null;
  isOnline: boolean;
}

/**
 * Polls /api/chat and accumulates only new messages.
 * Respects the pollingIntervalMillis returned by the API (pageToken pagination
 * is handled transparently), and keeps old messages on error.
 */
export function useChat(max: number, overlayKey?: string): UseChatResult {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  const pageToken = useRef<string | null>(null);
  const pollMs = useRef(DEFAULT_POLL_MS);
  const seenIds = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function tick() {
      try {
        const page = pageToken.current ? `pageToken=${encodeURIComponent(pageToken.current)}&` : "";
        const key = overlayKey ? `key=${encodeURIComponent(overlayKey)}&` : "";
        const url = `/api/chat?${page}${key}`.replace(/[?&]$/, "");
        const res = await fetch(url, { cache: "no-store" });
        const body = (await res.json()) as ChatResponse;
        if (cancelled) return;

        const incoming = Array.isArray(body.messages) ? body.messages : null;
        if (incoming === null) {
          setError(body.error ?? `chat request failed (${res.status})`);
          setIsOnline(false);
        } else {
          const fresh = incoming.filter((m) => !seenIds.current.has(m.id));
          for (const m of fresh) seenIds.current.add(m.id);

          if (fresh.length > 0) {
            setMessages((prev) => {
              const next = [...prev, ...fresh];
              // Keep only the newest `max` messages on screen.
              return next.length > max ? next.slice(next.length - max) : next;
            });
          }

          pageToken.current = body.pageToken;
          if (body.pollingIntervalMillis > 0) pollMs.current = body.pollingIntervalMillis;
          setError(body.error ?? null);
          setIsOnline(true);
        }
      } catch {
        if (!cancelled) {
          setError("network error");
          setIsOnline(false);
        }
      } finally {
        if (!cancelled) timer.current = setTimeout(tick, pollMs.current);
      }
    }

    void tick();
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [max, overlayKey]);

  return { messages, error, isOnline };
}
