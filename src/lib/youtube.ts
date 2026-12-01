/**
 * YouTube Data API v3 client (server-side only).
 *
 * Serverless instances share no memory, so all cross-instance state lives in
 * Firestore:
 *   - cache/liveState: live detection (search.list is 100 quota units, so it
 *     is refreshed at most every 30 s offline / 2.5 min live)
 *   - cache/stats:     likes/viewers/subs snapshot (20 s)
 *   - cache/chatState: chat pagination token + polling interval
 *
 * Chat reading uses the channel owner's OAuth token (lib/youtube-auth.ts);
 * public stats/detection keep using the plain API key.
 */

import type { ChatMessage, Stats } from "./types";
import { parseChatText } from "./chat-parser";
import { getEnv } from "./env";
import { readCacheDoc, withFreshData, writeCacheDoc, type ChatState, type LiveState, type StatsCache } from "./cache";
import { ytAuthedFetch } from "./youtube-auth";

const API_BASE = "https://www.googleapis.com/youtube/v3";

const LIVE_TTL_ONLINE_MS = 150_000; // 2.5 min while live
const LIVE_TTL_OFFLINE_MS = 30_000;
const REFRESH_LOCK_MS = 10_000;
const STATS_TTL_MS = 20_000;
const CHAT_STATE_WRITE_MIN_MS = 30_000; // throttle Firestore writes for chat state
const CHAT_BUFFER_SIZE = 50;

export class YtError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "YtError";
  }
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
/* Live detection (cache/liveState)                                         */
/* ------------------------------------------------------------------------ */

async function detectLiveState(): Promise<LiveState> {
  const env = getEnv();

  // Fast path: explicit video ID, no search.list quota cost.
  if (env.videoId) {
    const details = await fetchVideoDetails(env.videoId, env.apiKey);
    return {
      status: "live",
      videoId: env.videoId,
      liveChatId: details.liveChatId,
      title: details.title,
      checkedAt: Date.now(),
    };
  }

  const search = await ytFetch<{ items?: Array<{ id?: { videoId?: string } }> }>(
    "search",
    { part: "id", channelId: env.channelId, eventType: "live", type: "video", maxResults: "1" },
    env.apiKey,
  );
  const videoId = search.items?.[0]?.id?.videoId ?? null;
  if (!videoId) {
    return { status: "offline", videoId: null, liveChatId: null, title: null, checkedAt: Date.now() };
  }

  const details = await fetchVideoDetails(videoId, env.apiKey);
  return {
    status: "live",
    videoId,
    liveChatId: details.liveChatId,
    title: details.title,
    checkedAt: Date.now(),
  };
}

interface VideoDetails {
  liveChatId: string | null;
  title: string | null;
}

async function fetchVideoDetails(videoId: string, apiKey: string): Promise<VideoDetails> {
  const res = await ytFetch<{
    items?: Array<{
      snippet?: { title?: string };
      liveStreamingDetails?: { activeLiveChatId?: string };
    }>;
  }>("videos", { part: "snippet,liveStreamingDetails", id: videoId }, apiKey);
  const item = res.items?.[0];
  return {
    liveChatId: item?.liveStreamingDetails?.activeLiveChatId ?? null,
    title: item?.snippet?.title ?? null,
  };
}

export async function getLiveState(): Promise<LiveState | null> {
  const env = getEnv();
  if (!env.configured) return null;

  const { data } = await withFreshData<LiveState>(
    "cache/liveState",
    {
      minIntervalMs: (prev) => (prev?.status === "live" ? LIVE_TTL_ONLINE_MS : LIVE_TTL_OFFLINE_MS),
      lockMs: REFRESH_LOCK_MS,
    },
    detectLiveState,
  );
  return data;
}

/* ------------------------------------------------------------------------ */
/* Stats (cache/stats)                                                      */
/* ------------------------------------------------------------------------ */

export async function fetchStats(): Promise<Stats> {
  const env = getEnv();
  const live = await getLiveState();
  const videoId = live?.videoId;
  if (!videoId) {
    return { likes: null, viewers: null, subs: null, updatedAt: new Date().toISOString(), isLive: false };
  }

  const { data } = await withFreshData<StatsCache>(
    "cache/stats",
    { minIntervalMs: () => STATS_TTL_MS, lockMs: REFRESH_LOCK_MS },
    async () => {
      const [videoRes, channelRes] = await Promise.all([
        ytFetch<{
          items?: Array<{
            statistics?: { likeCount?: string };
            liveStreamingDetails?: { concurrentViewers?: string };
          }>;
        }>("videos", { part: "statistics,liveStreamingDetails", id: videoId }, env.apiKey),
        ytFetch<{ items?: Array<{ statistics?: { subscriberCount?: string } }> }>(
          "channels",
          { part: "statistics", id: env.channelId },
          env.apiKey,
        ),
      ]);

      const video = videoRes.items?.[0];
      const channel = channelRes.items?.[0];
      return {
        likes: video?.statistics?.likeCount != null ? Number(video.statistics.likeCount) : null,
        viewers:
          video?.liveStreamingDetails?.concurrentViewers != null
            ? Number(video.liveStreamingDetails.concurrentViewers)
            : null,
        subs: channel?.statistics?.subscriberCount != null ? Number(channel.statistics.subscriberCount) : null,
        updatedAt: new Date().toISOString(),
        isLive: true,
        checkedAt: Date.now(),
      };
    },
  );

  if (!data) {
    return { likes: null, viewers: null, subs: null, updatedAt: new Date().toISOString(), isLive: false };
  }
  return { likes: data.likes, viewers: data.viewers, subs: data.subs, updatedAt: data.updatedAt, isLive: data.isLive };
}

/* ------------------------------------------------------------------------ */
/* Live chat (OAuth; state in cache/chatState)                              */
/* ------------------------------------------------------------------------ */

interface LiveChatListResponse {
  items?: Array<{
    id: string;
    snippet?: {
      type?: string;
      publishedAt?: string;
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
      amount = snippet.superStickerDetails?.amountDisplayString ?? null;
      isSuperChat = true;
      break;
    default:
      // membership/ticker events have no plain text; skip for now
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

/**
 * Returns the NEW chat messages since the shared pagination token.
 * nextPageToken lives in cache/chatState; Firestore writes are throttled to
 * one per CHAT_STATE_WRITE_MIN_MS (duplicate fetches across instances are
 * deduplicated client-side by message id).
 */
export async function fetchChatPage(): Promise<{
  messages: ChatMessage[];
  pageToken: string | null;
  pollingIntervalMillis: number;
  connected: boolean;
}> {
  const live = await getLiveState();
  if (!live?.videoId || !live.liveChatId) {
    return { messages: [], pageToken: null, pollingIntervalMillis: 15_000, connected: false };
  }

  const state = await readCacheDoc<ChatState>("cache/chatState");
  const params: Record<string, string> = {
    liveChatId: live.liveChatId,
    part: "snippet,authorDetails",
    maxResults: "200",
  };
  if (state?.nextPageToken) params.pageToken = state.nextPageToken;

  const res = await ytAuthedFetch("liveChat/messages", params);
  if (!res) {
    // Channel owner has not connected YouTube yet.
    return { messages: [], pageToken: null, pollingIntervalMillis: 10_000, connected: false };
  }
  if (!res.ok) {
    throw new YtError(`liveChat/messages failed with status ${res.status}`, res.status);
  }

  const data = (await res.json()) as LiveChatListResponse;
  const messages = (data.items ?? []).map(mapChatItem).filter((m): m is ChatMessage => m !== null);
  const nextPageToken = data.nextPageToken ?? null;
  const pollingIntervalMillis = data.pollingIntervalMillis ?? 5_000;

  await persistChatState(state, nextPageToken, pollingIntervalMillis, messages);

  return { messages, pageToken: null, pollingIntervalMillis, connected: true };
}

async function persistChatState(
  prev: ChatState | null,
  nextPageToken: string | null,
  pollingIntervalMillis: number,
  newMessages: ChatMessage[],
): Promise<void> {
  const now = Date.now();
  const checkedAt = prev?.checkedAt ?? 0;
  const lastBufferWrite = prev?.bufferUpdatedAt ?? 0;
  const tokenChanged = nextPageToken !== (prev?.nextPageToken ?? null);

  // Merge the rolling buffer: keep only the last CHAT_BUFFER_SIZE messages.
  const merged = [...((prev?.buffer as ChatMessage[] | undefined) ?? []), ...newMessages];
  const buffer = merged.slice(Math.max(0, merged.length - CHAT_BUFFER_SIZE));

  // Token advances are frequent: throttle Firestore writes. Stale tokens just
  // cause duplicate messages, which clients dedupe by id.
  if (!tokenChanged && now - lastBufferWrite < CHAT_STATE_WRITE_MIN_MS && now - checkedAt < CHAT_STATE_WRITE_MIN_MS) {
    return;
  }

  try {
    await writeCacheDoc("cache/chatState", {
      nextPageToken,
      pollingIntervalMillis,
      checkedAt: now,
      buffer,
      bufferUpdatedAt: now,
    });
  } catch (err) {
    console.error("failed to persist chatState:", err instanceof Error ? err.message : err);
  }
}
