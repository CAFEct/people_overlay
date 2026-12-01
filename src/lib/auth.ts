/**
 * Admin session + overlay API key gating (server only).
 *
 * - The /admin page signs in with Firebase Auth (Google) on the client and
 *   POSTs the ID token to /api/auth/google/session, which sets an httpOnly
 *   session cookie (firebase-admin createSessionCookie).
 * - In emulator mode createSessionCookie is unsupported, so the raw ID token
 *   is stored as the cookie value and verified with verifyIdToken instead.
 * - Only ADMIN_EMAIL and/or ADMIN_UID may hold a session; everyone else is
 *   denied and must be signed out client-side.
 */

import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "./firebase-admin";
import { getEnv, useFirebaseEmulators } from "./env";

export const SESSION_COOKIE = "adminSession";
const SESSION_MAX_AGE_S = 7 * 24 * 60 * 60; // 1 week (prod session cookie)

export interface AdminSession {
  uid: string;
  email: string | null;
}

function isAllowedAdmin(decoded: { uid: string; email?: string | null }): boolean {
  const env = getEnv();
  if (env.adminEmail && decoded.email?.toLowerCase() === env.adminEmail.toLowerCase()) return true;
  if (env.adminUid && decoded.uid === env.adminUid) return true;
  // Emulator convenience: with MOCK=true and no owner configured, accept any
  // verified emulator account so the flow can be tested offline.
  if (useFirebaseEmulators() && !env.adminEmail && !env.adminUid) return true;
  return false;
}

/** Verify the admin session cookie. Returns null when not an authorized admin. */
export async function getAdminSession(): Promise<AdminSession | null> {
  const jar = await cookies();
  const value = jar.get(SESSION_COOKIE)?.value;
  if (!value) return null;

  const auth = getAdminAuth();
  let decoded: { uid: string; email?: string | null } | null = null;
  try {
    decoded = await auth.verifySessionCookie(value, true);
  } catch {
    try {
      // Emulator fallback: cookie holds a raw ID token.
      decoded = await auth.verifyIdToken(value);
    } catch {
      return null;
    }
  }
  if (!decoded || !isAllowedAdmin(decoded)) return null;
  return { uid: decoded.uid, email: decoded.email ?? null };
}

/** Verify a client-provided Firebase ID token and report whether it may become an admin session. */
export async function checkIdToken(idToken: string): Promise<{ allowed: boolean; uid: string; email: string | null }> {
  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    return {
      allowed: isAllowedAdmin(decoded),
      uid: decoded.uid,
      email: decoded.email ?? null,
    };
  } catch {
    return { allowed: false, uid: "", email: null };
  }
}

export function isEmulatorAuth(): boolean {
  return useFirebaseEmulators();
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: !useFirebaseEmulators(),
    sameSite: "lax" as const,
    path: "/",
    maxAge: useFirebaseEmulators() ? 60 * 60 : SESSION_MAX_AGE_S, // emulator ID tokens expire in 1h
  };
}

/* ------------------------------------------------------------------------ */
/* Overlay API key                                                          */
/* ------------------------------------------------------------------------ */

export { overlayKeyMatches } from "./overlay-key";

import { overlayKeyMatches } from "./overlay-key";

export function checkOverlayKey(req: NextRequest): boolean {
  return overlayKeyMatches(req.nextUrl, req.headers);
}
