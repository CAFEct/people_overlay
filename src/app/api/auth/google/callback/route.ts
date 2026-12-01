import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getAdminSession } from "@/lib/auth";
import { getGoogleTokens, setGoogleTokens } from "@/lib/token-store";

export const dynamic = "force-dynamic";

const TOKEN_URL = "https://oauth2.googleapis.com/token";

/**
 * OAuth redirect target: exchanges the authorization code for tokens and
 * stores them encrypted in Firestore (private/googleToken). Tokens are never
 * logged or returned to the client — only a redirect back to /admin.
 */
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.redirect(new URL("/admin?error=unauthorized", origin));
  }

  const url = req.nextUrl;
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(new URL(`/admin?error=${encodeURIComponent(oauthError)}`, origin));
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.cookies.get("oauthState")?.value;
  if (!code || !state || !cookieState || state !== cookieState) {
    return NextResponse.redirect(new URL("/admin?error=state-mismatch", origin));
  }

  const env = getEnv();
  if (!env.googleClientId || !env.googleClientSecret || !env.googleRedirectUri) {
    return NextResponse.redirect(new URL("/admin?error=oauth-not-configured", origin));
  }

  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: env.googleRedirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!res.ok) {
      // Do not include the response body: it can contain token data.
      return NextResponse.redirect(new URL(`/admin?error=token-exchange-${res.status}`, origin));
    }

    const body = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };
    if (!body.access_token) {
      return NextResponse.redirect(new URL("/admin?error=token-exchange-invalid", origin));
    }

    // Google only returns refresh_token on the first consent; keep any
    // previously stored one so reconnecting does not break token refresh.
    const existing = await getGoogleTokens();
    const refreshToken = body.refresh_token ?? existing?.refreshToken;

    await setGoogleTokens({
      accessToken: body.access_token,
      refreshToken,
      expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
      scope: body.scope,
    });

    const response = NextResponse.redirect(new URL("/admin?connected=1", origin));
    response.cookies.set("oauthState", "", { path: "/", maxAge: 0 });
    return response;
  } catch {
    return NextResponse.redirect(new URL("/admin?error=token-exchange-failed", origin));
  }
}
