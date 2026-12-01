/**
 * firebase-admin singleton (server only).
 *
 * - Production (App Hosting): Application Default Credentials are provided by
 *   the platform; nothing to configure.
 * - Emulators (MOCK=true / `npm run dev:mock`): connects to the local Auth and
 *   Firestore emulators with a demo credential.
 */

import { initializeApp, getApps, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getAuth, type Auth } from "firebase-admin/auth";
import { useFirebaseEmulators } from "./env";

function initApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-people-overlay";

  if (useFirebaseEmulators()) {
    // Emulator mode needs no real credentials.
    return initializeApp({ projectId });
  }

  // App Hosting injects Application Default Credentials automatically.
  // Locally, point GOOGLE_APPLICATION_CREDENTIALS at a service-account JSON.
  return initializeApp({ projectId, credential: adminCredential() });
}

function adminCredential() {
  // Lazy require keeps the emulator path working without credential files.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { applicationDefault } = require("firebase-admin/app") as typeof import("firebase-admin/app");
  return applicationDefault();
}

export function getAdminDb(): Firestore {
  const db = getFirestore(initApp());
  if (useFirebaseEmulators()) {
    const host = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
    db.settings({ host, ssl: false, ignoreUndefinedProperties: true });
  }
  return db;
}

export function getAdminAuth(): Auth {
  return getAuth(initApp());
}
