/**
 * YouTube OAuth (server side): refreshes the channel owner's access token
 * using the encrypted token store, and exposes an authorized fetch helper
 * for liveChat/messages (which requires OAuth, an API key is not enough).
 */

import { getGoogleTokens, setGoogleTokens, type GoogleTokens } from "./token-store";

const TOKEN_URL = "https://oauth2.googleapis.com/token";

/** Returns a valid access token, or null when the channel owner is not connected. */
export async function getAccessToken(): Promise<string | null> {
  const tokens = await getGoogleTokens();
  if (!tokens) return null;
  if (tokens.expiresAt > Date.now() + 60_000) return tokens.accessToken;

  const refreshToken = tokens.refreshToken;
  if (!refreshToken) {
    // No refresh token: the (expired) access token is unusable.
    return null;
  }

  const refreshed = await refreshAccessToken(tokens);
  if (!refreshed) return null;
  await setGoogleTokens(refreshed);
  return refreshed.accessToken;
}

async function refreshAccessToken(tokens: GoogleTokens): Promise<GoogleTokens | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
  const refreshToken = tokens.refreshToken;
  if (!clientId || !clientSecret) {
    console.error("GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not configured; cannot refresh token");
    return null;
  }
  if (!refreshToken) return null;

  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) {
      console.error(`token refresh failed with status ${res.status}`); // never log the body (contains tokens)
      return null;
    }
    const body = (await res.json()) as { access_token?: string; expires_in?: number; scope?: string };
    if (!body.access_token) return null;
    return {
      accessToken: body.access_token,
      // Google may omit refresh_token on refresh; keep the stored one.
      refreshToken: tokens.refreshToken,
      expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
      scope: body.scope ?? tokens.scope,
    };
  } catch (err) {
    console.error("token refresh error:", err instanceof Error ? err.message : err);
    return null;
  }
}

/** fetch() with a Bearer token; returns null when not connected. */
export async function ytAuthedFetch(path: string, params: Record<string, string>): Promise<Response | null> {
  const accessToken = await getAccessToken();
  if (!accessToken) return null;
  const url = `https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`;
  return fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
}
