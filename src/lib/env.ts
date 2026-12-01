/** Server-side env access. Never import this from client components. */

const TRUTHY = /^(1|true|yes|on)$/i;

export interface AppEnv {
  apiKey: string;
  channelId: string;
  videoId: string;
  mock: boolean;
  /** True when API key + channel ID are present (mock mode aside). */
  configured: boolean;
}

export function getEnv(): AppEnv {
  const apiKey = process.env.YOUTUBE_API_KEY ?? "";
  const channelId = process.env.YOUTUBE_CHANNEL_ID ?? "";
  const videoId = process.env.YOUTUBE_VIDEO_ID ?? "";
  const mock = TRUTHY.test(process.env.MOCK ?? "");
  return {
    apiKey,
    channelId,
    videoId,
    mock,
    configured: Boolean(apiKey && channelId),
  };
}
