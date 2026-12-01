/**
 * Parses live chat text into renderable segments.
 *
 * YouTube live chat encodes emoji as tokens like ":yt::heart:" or ":+1:".
 * The API does not return image URLs, so we:
 *   1. map well-known tokens to native unicode (always available);
 *   2. otherwise render an <img> from YouTube's emoji asset path with an
 *      onError fallback to the raw token text (handled in ChatMessage).
 */

import type { ChatSegment } from "./types";

const TOKEN_RE = /:(yt::)?([a-zA-Z0-9_+-]+):/g;

const UNICODE_MAP: Record<string, string> = {
  "+1": "👍",
  "-1": "👎",
  heart: "❤️",
  "red-heart": "❤️",
  laughing: "😆",
  "face-with-tears-of-joy": "😂",
  joy: "😂",
  wink: "😉",
  cool: "😎",
  "smiling-face-with-sunglasses": "😎",
  crying: "😢",
  angry: "😠",
  "party-popper": "🎉",
  tada: "🎉",
  "clapping-hands": "👏",
  clap: "👏",
  fire: "🔥",
  "gem-stone": "💎",
  gem: "💎",
  star: "⭐",
  "sparkles": "✨",
  "purple-heart": "💜",
  "folded-hands": "🙏",
  pray: "🙏",
  "skull-crossbones": "💀",
  skull: "💀",
  "crown": "👑",
};

export function parseChatText(text: string): ChatSegment[] {
  const segments: ChatSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, start) });
    }

    const token = match[2];
    const unicode = UNICODE_MAP[token];

    if (unicode) {
      segments.push({ type: "emoji", token, unicode });
    } else {
      segments.push({
        type: "emoji",
        token,
        imageUrl: `https://www.youtube.com/s/gaming/emoji/${token}.png`,
      });
    }

    lastIndex = start + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }

  return segments;
}
