import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Starts the channel-owner YouTube OAuth consent flow (admin only).
 * Scope youtube.force-ssl covers liveChatMessages.list for own streams.
 */
export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.redirect(new URL("/admin?error=unauthorized", req.nextUrl.origin));
  }

  const env = getEnv();
  if (!env.googleClientId || !env.googleRedirectUri) {
    return NextResponse.redirect(new URL("/admin?error=oauth-not-configured", req.nextUrl.origin));
  }

  // CSRF state: random value in a short-lived cookie, checked by /callback.
  const state = randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: env.googleRedirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/youtube.force-ssl",
    access_type: "offline", // needed to get a refresh_token
    prompt: "consent", // force refresh_token on re-consent
    state,
  });

  const response = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  response.cookies.set("oauthState", state, {
    httpOnly: true,
    secure: process.env.MOCK ? false : true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return response;
}
