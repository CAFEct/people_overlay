"use client";

import { useCallback, useEffect, useState } from "react";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase-client";

type Phase = "checking" | "signed-out" | "signing-in" | "admin" | "denied" | "error" | "config-missing";

export default function AdminPage() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [email, setEmail] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/google/session", { cache: "no-store" });
      const body = (await res.json()) as { admin: boolean; email: string | null };
      if (body.admin) {
        setPhase("admin");
        setEmail(body.email);
        void refreshConnected();
      } else {
        setPhase("signed-out");
      }
    } catch {
      setPhase("error");
      setMessage("Could not reach the server.");
    }
  }, []);

  const refreshConnected = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/google/status", { cache: "no-store" });
      if (res.ok) {
        const body = (await res.json()) as { connected: boolean };
        setConnected(body.connected);
      } else {
        setConnected(null);
      }
    } catch {
      setConnected(null);
    }
  }, []);

  useEffect(() => {
    // Probe the server first; if it says we already have a session, skip sign-in.
    void refreshStatus();
  }, [refreshStatus]);

  async function handleSignIn() {
    setPhase("signing-in");
    setMessage(null);
    try {
      const auth = getFirebaseAuth();
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const idToken = await credential.user.getIdToken();

      const res = await fetch("/api/auth/google/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      if (res.status === 403) {
        // Not the owner: deny and sign out everywhere.
        await signOut(auth);
        setPhase("denied");
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setPhase("signed-out");
        setMessage(body.error ?? "Sign-in failed.");
        return;
      }

      await refreshStatus();
    } catch (err) {
      setPhase("signed-out");
      setMessage(err instanceof Error ? err.message : "Sign-in failed.");
    }
  }

  async function handleSignOut() {
    try {
      await signOut(getFirebaseAuth());
    } catch {
      // ignore — the session cookie removal is what matters
    }
    await fetch("/api/auth/google/session", { method: "DELETE" });
    setPhase("signed-out");
    setEmail(null);
    setConnected(null);
  }

  // Firebase client config missing (non-emulator local dev without env vars).
  useEffect(() => {
    if (phase === "signed-out" || phase === "signing-in" || phase === "denied") {
      try {
        getFirebaseAuth();
      } catch (err) {
        setPhase("config-missing");
        setMessage(err instanceof Error ? err.message : "Firebase client config missing.");
      }
    }
  }, [phase]);

  const urlError = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("error") : null;
  const connectedParam =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("connected") : null;

  return (
    <main className="mx-auto min-h-screen max-w-xl p-10 font-sans text-[var(--text-primary)]"
      style={{ background: "radial-gradient(1200px 600px at 50% -10%, #221e30, #0d0c12 70%)" }}>
      <h1 className="font-display text-2xl font-bold tracking-[0.12em] text-center">Admin</h1>
      <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
        Owner console: connect the YouTube account used by the overlay.
      </p>

      <div className="panel panel-trim mt-8 p-6">
        {urlError && (
          <p className="mb-4 rounded border border-[var(--sc-border)] bg-[var(--sc-bg)] px-3 py-2 text-sm">
            OAuth error: {urlError}
          </p>
        )}
        {connectedParam === "1" && (
          <p className="mb-4 rounded border border-[var(--badge-member)] px-3 py-2 text-sm">
            YouTube account connected.
          </p>
        )}
        {message && (
          <p className="mb-4 rounded border border-[var(--border-gold-dim)] bg-[var(--panel-inset)] px-3 py-2 text-sm text-[var(--text-secondary)]">
            {message}
          </p>
        )}

        {phase === "checking" && <p className="text-sm text-[var(--text-secondary)]">Checking session...</p>}

        {phase === "signed-out" && (
          <button
            onClick={handleSignIn}
            className="w-full rounded border border-[var(--border-gold-dim)] bg-[var(--panel-inset)] px-4 py-3 font-semibold text-[var(--accent-soft)] transition-colors hover:bg-[var(--panel-bg-soft)]"
          >
            Sign in with Google
          </button>
        )}

        {phase === "signing-in" && <p className="text-sm text-[var(--text-secondary)]">Signing in...</p>}

        {phase === "denied" && (
          <p className="text-sm">
            This Google account is not authorized as admin. Sign in with the account configured in
            ADMIN_EMAIL / ADMIN_UID.
          </p>
        )}

        {phase === "config-missing" && (
          <p className="text-sm text-[var(--text-secondary)]">{message}</p>
        )}

        {phase === "error" && <p className="text-sm">{message}</p>}

        {phase === "admin" && (
          <div className="space-y-4">
            <p className="text-sm">
              Signed in as <span className="font-semibold text-[var(--accent-soft)]">{email ?? "admin"}</span>
            </p>
            <div className="flex items-center justify-between rounded border border-[var(--border-gold-dim)] bg-[var(--panel-inset)] px-4 py-3 text-sm">
              <span>YouTube account</span>
              <span className={connected ? "text-[var(--badge-member)]" : "text-[var(--text-secondary)]"}>
                {connected === null ? "unknown" : connected ? "connected" : "not connected"}
              </span>
            </div>
            <div className="flex gap-2">
              <a
                href="/api/auth/google/start"
                className="flex-1 rounded border border-[var(--border-gold-dim)] bg-[var(--panel-inset)] px-4 py-3 text-center font-semibold text-[var(--accent-soft)] transition-colors hover:bg-[var(--panel-bg-soft)]"
              >
                {connected ? "Reconnect YouTube" : "Connect YouTube"}
              </a>
              <button
                onClick={handleSignOut}
                className="rounded border border-[var(--border-gold-dim)] px-4 py-3 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--panel-inset)]"
              >
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
