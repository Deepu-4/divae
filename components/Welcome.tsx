"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { track } from "@/lib/analytics";
import { TRIAL_DAYS_LABEL } from "@/lib/config";
import { Notice } from "./ui";
import { IconArrow, IconChat, IconLeaf, IconLock, IconMemory, IconSpark } from "./icons";
import LandingNav from "./LandingNav";
import { About, BeforeYouStart, ClosingCta, ContactSupport, Features, HowItWorks, PrivacySection, Team } from "./LandingSections";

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

  const ctaLabel = `Get Started \u2013 ${TRIAL_DAYS_LABEL} Day Free Trial`;

  // Display-only floating phrases in the hero picture.
  const bubbles = [
    { text: "Overthinking again?", icon: <IconChat size={16} /> },
    { text: "Feeling stressed?", icon: <IconLeaf size={16} /> },
    { text: "Need to vent?", icon: <IconMemory size={16} /> },
    { text: "Or just want to talk?", icon: <IconChat size={16} /> },
  ];

  // Short, accurate trust notes. Details are in the Privacy section below.
  const trust = [
    { icon: <IconLock size={22} />, label: "Private to you" },
    { icon: <IconSpark size={22} />, label: "Non-judgmental" },
    { icon: <IconMemory size={22} />, label: "Ready when you are" },
  ];

  return (
    <div className="lp" id="top">
      <LandingNav onGetStarted={signIn} busy={busy} />

      <main id="lp-main" tabIndex={-1}>
        <section className="lp-hero" aria-labelledby="hero-h">
          <div className="lp-hero-copy">
            <h1 id="hero-h">
              Your <span className="lp-em">friend.</span>
              <br />
              Your{" "}
              <span className="lp-em lp-underlined">
                space.
                <svg className="lp-squiggle" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path d="M3 9 C 40 2, 90 2, 130 7 S 180 10, 197 4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="lp-lead">
              A safe, private and understanding companion for your thoughts, feelings and everyday life.
            </p>

            {error ? <Notice kind="error">{error}</Notice> : null}

            <button className="btn lp-cta" onClick={signIn} disabled={busy}>
              {busy ? "Opening Google\u2026" : ctaLabel}
              {busy ? null : <IconArrow />}
            </button>
            <p className="small muted lp-cta-note">
              Sign in with Google. For adults 18+. Divae is an AI companion, not a doctor or therapist.
            </p>

            <ul className="lp-trust" aria-label="What to expect">
              {trust.map((t) => (
                <li key={t.label}>
                  <span className="lp-trust-ico" aria-hidden="true">{t.icon}</span>
                  <span>{t.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lp-visual" aria-hidden="true">
            <div className="lp-frame">
              {/* Fallback panel, always underneath. */}
              <div className="lp-frame-bg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/mark.png" alt="" width={160} height={160} />
              </div>
              {/* Add the hero photo at public/hero.jpg and it covers the fallback panel. */}
              <div className="lp-photo" />
            </div>
            <ul className="lp-bubbles">
              {bubbles.map((b, i) => (
                <li key={b.text} className={`lp-bubble b${i + 1}`}>
                  <span className="lp-bubble-ico">{b.icon}</span>
                  {b.text}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <HowItWorks />
        <Features />
        <PrivacySection />
        <About />
        <Team />
        <ContactSupport />
        <ClosingCta onGetStarted={signIn} busy={busy} />
      </main>

      <BeforeYouStart />
    </div>
  );
}
