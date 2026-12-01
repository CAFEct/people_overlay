/**
 * Firebase client SDK — used ONLY on /admin for Google sign-in.
 * Overlay routes and the public APIs never import this module.
 */

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

function useEmulators(): boolean {
  return process.env.NEXT_PUBLIC_USE_EMULATORS === "true";
}

export function getFirebaseApp(): FirebaseApp {
  const existing = getApps()[0];
  if (existing) return existing;

  if (useEmulators()) {
    // Demo config: the local Auth emulator accepts anything.
    return initializeApp({
      apiKey: "demo-api-key",
      authDomain: "demo",
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-people-overlay",
      appId: "demo-app",
    });
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  if (!apiKey || !projectId || !appId) {
    throw new Error(
      "Firebase client config missing. Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_PROJECT_ID and NEXT_PUBLIC_FIREBASE_APP_ID.",
    );
  }
  return initializeApp({
    apiKey,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    projectId,
    appId,
  });
}

export function getFirebaseAuth(): Auth {
  const auth = getAuth(getFirebaseApp());
  if (useEmulators()) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return auth;
}
