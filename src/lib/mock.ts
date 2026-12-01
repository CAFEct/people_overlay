/**
 * Mock mode (MOCK=true): fake stats and chat so the overlay can be designed
 * without being live. State lives in module scope and random-walks per request.
 */

import type { ChatMessage, ChatSegment, Stats } from "./types";
import { parseChatText } from "./chat-parser";

/* ------------------------------------------------------------------------ */
/* Stats                                                                    */
/* ------------------------------------------------------------------------ */

const state = {
  likes: 1247,
  viewers: 328,
  subs: 8432,
};

function drift(value: number, amount: number, min: number): number {
  const next = value + Math.round((Math.random() - 0.45) * amount);
  return Math.max(min, next);
}

export function getMockStats(): Stats {
  state.likes = drift(state.likes, 18, 0);
  state.viewers = drift(state.viewers, 12, 4);
  state.subs = drift(state.subs, 3, 0);
  return {
    likes: state.likes,
    viewers: state.viewers,
    subs: state.subs,
    updatedAt: new Date().toISOString(),
    isLive: true,
  };
}

/* ------------------------------------------------------------------------ */
/* Chat                                                                     */
/* ------------------------------------------------------------------------ */

const AUTHORS = [
  "RavenKnight",
  "Mel_Streams",
  "GrifoDoAcre",
  "Pixel_Wraith",
  "DamaDasSombras",
  "TiozaoGamer",
  "SirChatALot",
  "LuLuPlays",
  "Nocturne_Fan",
  "BotinhaMod",
];

const MESSAGES = [
  "Esse overlay ficou insano :fire:",
  "first!! :tada:",
  "qual build você tá usando?",
  ":+1: :+1: :+1:",
  "hahaha :laughing:",
  "boa sorte na ranked hoje",
  "esse frame é lindo demais 💎",
  "morreuuu :skull:",
  "som da skill tá muito alto",
  "vamo de duelinho depois?",
  "GG :crown:",
  "chat tá lento ou é minha net?",
  "clipei aquilo, vai pro shorts :clapping-hands:",
  "bom demais ver o chat vivo assim",
  "amanhã tem live? :purple-heart:",
];

const SUPERCHAT_AMOUNTS = ["$2.00", "$5.00", "$10.00", "R$ 10,00", "R$ 25,00"];

const SUPERCHAT_COMMENTS = [
  "continua com esse estilo gótico, tá perfeito",
  "melhor live da semana, vale cada centavo :gem:",
  "tomando um café e assistindo, saúde!",
];

let counter = 0;
let lastEmitAt = 0;

function randomAuthor() {
  return AUTHORS[Math.floor(Math.random() * AUTHORS.length)];
}

function makeMessage(now: number): ChatMessage {
  counter += 1;
  const isSuperChat = Math.random() < 0.08;
  const roll = Math.random();
  const badges: ChatMessage["badges"] = [];
  if (roll < 0.06) badges.push("owner");
  else if (roll < 0.2) badges.push("moderator");
  else if (roll < 0.4) badges.push("member");

  const segments: ChatSegment[] = isSuperChat
    ? parseChatText(SUPERCHAT_COMMENTS[Math.floor(Math.random() * SUPERCHAT_COMMENTS.length)])
    : parseChatText(MESSAGES[Math.floor(Math.random() * MESSAGES.length)]);

  return {
    id: `mock-${now}-${counter}`,
    author: randomAuthor(),
    avatarUrl: null,
    badges,
    segments,
    isSuperChat,
    amount: isSuperChat ? SUPERCHAT_AMOUNTS[Math.floor(Math.random() * SUPERCHAT_AMOUNTS.length)] : null,
    publishedAt: now,
  };
}

/**
 * Emits 0-3 new messages per call. Spread depends on elapsed time since the
 * last call, so an OBS page that polls at the API interval still sees a
 * natural-looking stream of messages.
 */
export function getMockChatPage(): { messages: ChatMessage[]; pageToken: string | null; pollingIntervalMillis: number } {
  const now = Date.now();
  const elapsed = lastEmitAt === 0 ? 4000 : now - lastEmitAt;
  lastEmitAt = now;

  // ~1 message every 2.5 s on average, capped at 3 per fetch.
  const count = Math.min(3, Math.floor(elapsed / 2500 + Math.random()));
  return {
    messages: Array.from({ length: count }, () => makeMessage(now)),
    pageToken: `mock-${now}`,
    pollingIntervalMillis: 2500,
  };
}
