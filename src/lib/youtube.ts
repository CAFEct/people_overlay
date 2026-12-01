/**
 * YouTube Data API v3 client (server-side only).
 * Includes small in-memory caches so quota is not burned on every poll:
 *  - stats snapshot: 20 s
 *  - resolved live video ID (incl. "not live"): 5 min
 *  - active live chat ID: 5 min
 */

import type { ChatMessage, ChatSegment, Stats } from "./types";
import { parseChatText } from "./chat-parser";

const API_BASE = "https://www.googleapis.com/youtube/v3";

const STATS_TTL_MS = 20_000;
const VIDEO_ID_TTL_MS = 5 * 60_000;
const LIVE_CHAT_ID_TTL_MS = 5 * 60_000;

export class YtError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "YtError";
  }
}

interface CacheEntry<T> {
  value: T;
  expires: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await load();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

async function ytFetch<T>(path: string, params: Record<string, string>, apiKey: string): Promise<T> {
  const url = `${API_BASE}/${path}?${new URLSearchParams({ ...params, key: apiKey })}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    const message = body?.error?.message ?? `YouTube API ${path} failed with status ${res.status}`;
    throw new YtError(message, res.status);
  }
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------------ */
/* Live video resolution                                                    */
/* ------------------------------------------------------------------------ */

/** Returns the video ID of the channel's current live broadcast, or null. */
async function resolveLiveVideoId(apiKey: string, channelId: string): Promise<string | null> {
  // search.list costs 100 quota units, hence the long cache.
  const data = await ytFetch<{ items?: Array<{ id?: { videoId?: string } }> }>(
    "search",
    {
      part: "id",
      channelId,
      eventType: "live",
      type: "video",
      maxResults: "1",
    },
    apiKey,
  );
  return data.items?.[0]?.id?.videoId ?? null;
}

export async function getLiveVideoId(apiKey: string, channelId: string, forcedVideoId: string): Promise<string | null> {
  if (forcedVideoId) return forcedVideoId;
  return cached(`liveVideoId:${channelId}`, VIDEO_ID_TTL_MS, () => resolveLiveVideoId(apiKey, channelId));
}

/* ------------------------------------------------------------------------ */
/* Stats                                                                    */
/* ------------------------------------------------------------------------ */

interface VideoItem {
  statistics?: { likeCount?: string };
  liveStreamingDetails?: { concurrentViewers?: string };
}

interface ChannelItem {
  statistics?: { subscriberCount?: string };
}

export async function fetchStats(apiKey: string, channelId: string, forcedVideoId: string): Promise<Stats> {
  return cached("stats", STATS_TTL_MS, async () => {
    const videoId = await getLiveVideoId(apiKey, channelId, forcedVideoId);
    if (!videoId) {
      return { likes: null, viewers: null, subs: null, updatedAt: new Date().toISOString(), isLive: false };
    }

    const [videoRes, channelRes] = await Promise.all([
      ytFetch<{ items?: VideoItem[] }>(
        "videos",
        { part: "statistics,liveStreamingDetails", id: videoId },
        apiKey,
      ),
      ytFetch<{ items?: ChannelItem[] }>("channels", { part: "statistics", id: channelId }, apiKey),
    ]);

    const video = videoRes.items?.[0];
    const channel = channelRes.items?.[0];

    return {
      likes: video?.statistics?.likeCount != null ? Number(video.statistics.likeCount) : null,
      viewers: video?.liveStreamingDetails?.concurrentViewers != null
        ? Number(video.liveStreamingDetails.concurrentViewers)
        : null,
      subs: channel?.statistics?.subscriberCount != null ? Number(channel.statistics.subscriberCount) : null,
      updatedAt: new Date().toISOString(),
      isLive: true,
    };
  });
}

/* ------------------------------------------------------------------------ */
/* Live chat                                                                */
/* ------------------------------------------------------------------------ */

interface LiveChatListResponse {
  items?: Array<{
    id: string;
    snippet?: {
      type?: string;
      publishedAt?: string;
      displayMessage?: string;
      textMessageDetails?: { messageText?: string };
      superChatDetails?: { amountDisplayString?: string; userComment?: string };
      superStickerDetails?: { amountDisplayString?: string };
    };
    authorDetails?: {
      displayName?: string;
      profileImageUrl?: string;
      isChatModerator?: boolean;
      isChatOwner?: boolean;
      isChatSponsor?: boolean;
    };
  }>;
  nextPageToken?: string;
  pollingIntervalMillis?: number;
}

async function getLiveChatId(apiKey: string, channelId: string, forcedVideoId: string): Promise<string | null> {
  const videoId = await getLiveVideoId(apiKey, channelId, forcedVideoId);
  if (!videoId) return null;
  return cached(`liveChatId:${videoId}`, LIVE_CHAT_ID_TTL_MS, async () => {
    const res = await ytFetch<{ items?: Array<{ liveStreamingDetails?: { activeLiveChatId?: string } }> }>(
      "videos",
      { part: "liveStreamingDetails", id: videoId },
      apiKey,
    );
    return res.items?.[0]?.liveStreamingDetails?.activeLiveChatId ?? null;
  });
}

function mapChatItem(item: NonNullable<LiveChatListResponse["items"]>[number]): ChatMessage | null {
  const snippet = item.snippet;
  if (!snippet) return null;

  let text = "";
  let isSuperChat = false;
  let amount: string | null = null;

  switch (snippet.type) {
    case "textMessageEvent":
      text = snippet.textMessageDetails?.messageText ?? "";
      break;
    case "superChatEvent":
      text = snippet.superChatDetails?.userComment ?? "";
      amount = snippet.superChatDetails?.amountDisplayString ?? null;
      isSuperChat = true;
      break;
    case "superStickerEvent":
      text = "";
      amount = snippet.superStickerDetails?.amountDisplayString ?? null;
      isSuperChat = true;
      break;
    default:
      // membership events, ticker events etc. have no plain text; skip for now
      return null;
  }

  const a = item.authorDetails ?? {};
  const badges: ChatMessage["badges"] = [];
  if (a.isChatOwner) badges.push("owner");
  if (a.isChatModerator) badges.push("moderator");
  if (a.isChatSponsor) badges.push("member");

  return {
    id: item.id,
    author: a.displayName ?? "Unknown",
    avatarUrl: a.profileImageUrl ?? null,
    badges,
    segments: parseChatText(text),
    isSuperChat,
    amount,
    publishedAt: snippet.publishedAt ? Date.parse(snippet.publishedAt) : Date.now(),
  };
}

export async function fetchChatPage(
  apiKey: string,
  channelId: string,
  forcedVideoId: string,
  pageToken: string | null,
): Promise<{ messages: ChatMessage[]; pageToken: string | null; pollingIntervalMillis: number }> {
  const liveChatId = await getLiveChatId(apiKey, channelId, forcedVideoId);
  if (!liveChatId) {
    return { messages: [], pageToken: null, pollingIntervalMillis: 10_000 };
  }

  const params: Record<string, string> = { part: "snippet,authorDetails", liveChatId, maxResults: "200" };
  if (pageToken) params.pageToken = pageToken;

  const data = await ytFetch<LiveChatListResponse>("liveChat/messages", params, apiKey);

  return {
    messages: (data.items ?? []).map(mapChatItem).filter((m): m is ChatMessage => m !== null),
    pageToken: data.nextPageToken ?? null,
    // The API tells us how fast we are allowed to poll for this stream.
    pollingIntervalMillis: data.pollingIntervalMillis ?? 5_000,
  };
}
