"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { track } from "@/lib/analytics";
import { TAGLINE, TAGLINE_SUB, TRIAL_DAYS_LABEL } from "@/lib/config";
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
      setError("We couldn't reach Google just now. Please check your internet and tap the button again.");
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <div className="center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="DIVAE" width={220} height={176} style={{ maxWidth: "70%", height: "auto" }} />
        <h1 style={{ marginTop: "0.5rem", marginBottom: "0.5rem" }}>{TAGLINE}</h1>
        <p className="tagline-sub">{TAGLINE_SUB}</p>
        <p className="muted" style={{ maxWidth: 460 }}>
          Tell Divae about your day — the little joys, the workplace stress, and everything you wish you could say but
          can&apos;t. She listens without judgment, remembers what matters to you, and gives you the space to be heard.
        </p>

        <div
          className="card"
          role="img"
          aria-label="A peek at a chat. You say: Long day. I can't switch off. Divae replies: That sounds exhausting. Tell me about it. I'm not going anywhere."
          style={{ marginTop: "1rem", width: "100%", maxWidth: 460, textAlign: "left" }}
        >
          <p className="small muted" style={{ marginBottom: "0.5rem" }} aria-hidden="true">A peek at a chat</p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }} aria-hidden="true">
            <div className="bubble user">Long day. I can&apos;t switch off.</div>
            <div className="bubble assistant">That sounds exhausting. Tell me about it. I&apos;m not going anywhere.</div>
          </div>
        </div>

        {error ? <Notice kind="error">{error}</Notice> : null}

        <button className="btn google" onClick={signIn} disabled={busy} style={{ marginTop: "1rem" }}>
          <GoogleMark />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>

        <p className="small muted" style={{ marginTop: "0.8rem", marginBottom: 0 }}>
          New here? Continue with Google to start your {TRIAL_DAYS_LABEL}-day free trial.
        </p>

        <div className="card" style={{ marginTop: "2rem", textAlign: "left", maxWidth: 460 }}>
          <p style={{ marginBottom: "0.4rem" }}>
            <strong>Before you start</strong>
          </p>
          <p className="small muted" style={{ marginBottom: "0.4rem" }}>
            Divae is an AI, not a doctor or a therapist. She can&apos;t diagnose or treat anything.
          </p>
          <p className="small muted" style={{ marginBottom: "0.4rem" }}>
            You need to be 18 or older. Your chats stay private to your account. You decide what Divae remembers: ask her
            to forget anything, and you can delete your chats whenever you like.
          </p>
          <p className="small muted" style={{ marginBottom: 0 }}>
            In an emergency, call 112. If you want someone to talk to in India, Tele-MANAS is free on 14416.
          </p>
          <p className="small muted" style={{ marginTop: "0.6rem", marginBottom: 0 }}>
            <a href="/privacy">Privacy policy</a>
          </p>
        </div>
      </div>
    </main>
  );
}
