/**
 * Encrypted token store for the channel owner's YouTube OAuth tokens.
 *
 * Stored in Firestore at `private/googleToken` as a single AES-256-GCM
 * ciphertext derived from TOKEN_ENCRYPTION_KEY. Plaintext tokens never leave
 * this module: never log them, never include them in API responses.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getAdminDb } from "./firebase-admin";
import { useFirebaseEmulators } from "./env";

const DOC_PATH = "private/googleToken";

export interface GoogleTokens {
  accessToken: string;
  refreshToken?: string;
  /** Epoch ms when accessToken expires. */
  expiresAt: number;
  scope?: string;
}

function keyBytes(): Buffer {
  const secret = process.env.TOKEN_ENCRYPTION_KEY ?? "";
  if (!secret) {
    if (useFirebaseEmulators()) {
      // Dev-only deterministic key so mock mode works without configuration.
      return createHash("sha256").update("mock-insecure-dev-key").digest();
    }
    throw new Error("TOKEN_ENCRYPTION_KEY is required to store OAuth tokens");
  }
  return createHash("sha256").update(secret).digest();
}

function encrypt(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${data.toString("base64")}`;
}

function decrypt(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Malformed token payload");
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}

export async function getGoogleTokens(): Promise<GoogleTokens | null> {
  try {
    const snap = await getAdminDb().doc(DOC_PATH).get();
    const payload = snap.data()?.payload as string | undefined;
    if (!payload) return null;
    return JSON.parse(decrypt(payload)) as GoogleTokens;
  } catch {
    // Missing doc, wrong key, corrupted payload: treat as not connected.
    return null;
  }
}

export async function setGoogleTokens(tokens: GoogleTokens): Promise<void> {
  await getAdminDb().doc(DOC_PATH).set({ payload: encrypt(JSON.stringify(tokens)), updatedAt: new Date().toISOString() });
}

export async function clearGoogleTokens(): Promise<void> {
  await getAdminDb().doc(DOC_PATH).delete();
}
