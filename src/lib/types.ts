/** Shared types between server routes and overlay components. */

export interface Stats {
  likes: number | null;
  viewers: number | null;
  subs: number | null;
  /** ISO timestamp of when the server produced this snapshot. */
  updatedAt: string;
  isLive: boolean;
}

export type ChatBadge = "member" | "moderator" | "owner";

export interface TextSegment {
  type: "text";
  value: string;
}

export interface EmojiSegment {
  type: "emoji";
  /** Raw token from the API, e.g. "+1" or "yt::heart". */
  token: string;
  /** Resolved image URL for YouTube emojis, when known. */
  imageUrl?: string;
  /** Fallback unicode for known tokens. */
  unicode?: string;
}

export type ChatSegment = TextSegment | EmojiSegment;

export interface ChatMessage {
  id: string;
  author: string;
  avatarUrl: string | null;
  badges: ChatBadge[];
  /** Already-parsed segments (text + emoji) ready to render. */
  segments: ChatSegment[];
  isSuperChat: boolean;
  /** Display string from the API, e.g. "$5.00" or "R$ 10,00". */
  amount: string | null;
  /** Message creation time (ms epoch). */
  publishedAt: number;
}

export interface ChatResponse {
  messages: ChatMessage[];
  /** Pass back on the next request to continue pagination. */
  pageToken: string | null;
  /** Milliseconds the client should wait before polling again. */
  pollingIntervalMillis: number;
  error?: string;
}

export interface StatsResponse extends Stats {
  error?: string;
}
