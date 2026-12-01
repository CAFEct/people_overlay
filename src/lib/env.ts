/** Server-side env access. Never import this from client components. */

const TRUTHY = /^(1|true|yes|on)$/i;

export interface AppEnv {
  apiKey: string;
  channelId: string;
  videoId: string;
  mock: boolean;
  /** True when API key + channel ID are present (mock mode aside). */
  configured: boolean;
  /** Google account allowed to open /admin. */
  adminEmail: string;
  adminUid: string;
  /** AES-256-GCM key material for the stored OAuth tokens. */
  tokenEncryptionKey: string;
  /** Shared key required on overlay API calls; empty = no gating. */
  overlaySecret: string;
  /** YouTube OAuth client (channel-owner consent flow). */
  googleClientId: string;
  googleClientSecret: string;
  googleRedirectUri: string;
  /** Firebase project id (also used when talking to emulators). */
  firebaseProjectId: string;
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
    adminEmail: (process.env.ADMIN_EMAIL ?? "").trim(),
    adminUid: (process.env.ADMIN_UID ?? "").trim(),
    tokenEncryptionKey: process.env.TOKEN_ENCRYPTION_KEY ?? "",
    overlaySecret: process.env.OVERLAY_SECRET ?? "",
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    googleRedirectUri: process.env.GOOGLE_REDIRECT_URI ?? "",
    firebaseProjectId:
      process.env.FIREBASE_PROJECT_ID ?? // set automatically by `firebase emulators:exec`
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
      "demo-people-overlay",
  };
}

/** True when firebase-admin should talk to local emulators instead of prod. */
export function useFirebaseEmulators(): boolean {
  return (
    TRUTHY.test(process.env.MOCK ?? "") ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST) ||
    Boolean(process.env.AUTH_EMULATOR_HOST)
  );
}
