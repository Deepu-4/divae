"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { track } from "@/lib/analytics";
import { TAGLINE } from "@/lib/config";
import { GoogleMark, Notice } from "./ui";

export default function Welcome({ message }: { message?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(message || "");

  async function signIn() {
    if (busy) return;
    setBusy(true);
    setError("");
    track("Sign In Clicked");
    try {
      const { error: e } = await getSupabase().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      if (e) throw e;
      // The browser now leaves for Google; keep the button disabled.
    } catch {
      setError("We could not start Google sign-in. Please check your internet and try again.");
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <div className="center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="DIVAE" width={220} height={176} style={{ maxWidth: "70%", height: "auto" }} />
        <h1 style={{ marginTop: "0.5rem" }}>{TAGLINE}</h1>
        <p className="muted" style={{ maxWidth: 460 }}>
          A private space to talk about your day, your stress and what is on your mind, like talking to a best friend who
          remembers you and never interrupts.
        </p>

        {error ? <Notice kind="error">{error}</Notice> : null}

        <button className="btn google" onClick={signIn} disabled={busy} style={{ marginTop: "1rem" }}>
          <GoogleMark />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>

        <div className="card" style={{ marginTop: "2rem", textAlign: "left", maxWidth: 460 }}>
          <p style={{ marginBottom: "0.4rem" }}>
            <strong>Good to know</strong>
          </p>
          <p className="small muted" style={{ marginBottom: "0.4rem" }}>
            DIVAE is an AI, not a doctor or a therapist. It cannot diagnose or treat anything.
          </p>
          <p className="small muted" style={{ marginBottom: "0.4rem" }}>
            For adults aged 18 and above. Your chats are private to your account, and you can delete them at any time.
          </p>
          <p className="small muted" style={{ marginBottom: 0 }}>
            If you are in danger, call 112. For emotional support in India, Tele-MANAS is free on 14416.
          </p>
          <p className="small muted" style={{ marginTop: "0.6rem", marginBottom: 0 }}>
            <a href="/privacy">Privacy policy</a>
          </p>
        </div>
      </div>
    </main>
  );
}
