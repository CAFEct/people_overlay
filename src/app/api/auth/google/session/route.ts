import { NextRequest, NextResponse } from "next/server";
import { checkIdToken, getAdminSession, isEmulatorAuth, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** GET: is the current request an authenticated admin? */
export async function GET() {
  const session = await getAdminSession();
  return NextResponse.json(
    { admin: session !== null, email: session?.email ?? null },
    { headers: NO_STORE },
  );
}

/**
 * POST { idToken }: verifies the Firebase ID token from the /admin Google
 * sign-in and upgrades it to an httpOnly session cookie. Non-owner accounts
 * get 403 so the client can sign them out.
 */
export async function POST(req: NextRequest) {
  let idToken = "";
  try {
    const body = (await req.json()) as { idToken?: string };
    idToken = body.idToken ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400, headers: NO_STORE });
  }
  if (!idToken) {
    return NextResponse.json({ error: "idToken is required." }, { status: 400, headers: NO_STORE });
  }

  const check = await checkIdToken(idToken);
  if (!check.allowed) {
    return NextResponse.json(
      { denied: true, error: "This account is not authorized as admin." },
      { status: 403, headers: NO_STORE },
    );
  }

  const response = NextResponse.json({ admin: true, email: check.email }, { headers: NO_STORE });
  const options = sessionCookieOptions();

  if (isEmulatorAuth()) {
    // The Auth emulator does not implement createSessionCookie; store the raw
    // ID token (verified with verifyIdToken on every request, 1 h lifetime).
    response.cookies.set(SESSION_COOKIE, idToken, options);
  } else {
    const { getAdminAuth } = await import("@/lib/firebase-admin");
    try {
      const sessionCookie = await getAdminAuth().createSessionCookie(idToken, {
        expiresIn: options.maxAge * 1000,
      });
      response.cookies.set(SESSION_COOKIE, sessionCookie, options);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create session";
      return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE });
    }
  }

  return response;
}

/** DELETE: sign out. */
export async function DELETE() {
  const response = NextResponse.json({ admin: false }, { headers: NO_STORE });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
