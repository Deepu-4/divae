"use client";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { MAX_NAME_CHARS } from "@/lib/config";
import type { AppCtx } from "./ctx";
import { Notice } from "./ui";

export default function Onboarding({ ctx }: { ctx: AppCtx }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState((ctx.profile.display_name || "").split(" ")[0] || "");
  const [adult, setAdult] = useState(false);
  // Nothing is pre-selected: she makes this choice herself.
  const [memory, setMemory] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // After moving between steps, put keyboard and screen-reader focus on the new heading.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  function next() {
    setError("");
    if (!adult) {
      setError("Divae is for adults aged 18 and above. Please confirm to continue.");
      return;
    }
    setStep(2);
  }

  async function finish() {
    if (busy) return;
    if (memory === null) {
      setError("Please choose one of the two options to continue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await ctx.saveProfile({
        display_name: name.trim().slice(0, MAX_NAME_CHARS),
        is_adult: true,
        memory_enabled: memory,
        onboarded: true,
      });
      track("Memory Choice Made", { memory_on: memory });
      track("Onboarding Completed");
      ctx.go("/chat");
    } catch {
      setError("We couldn't save that just now. Please try again in a moment.");
      setBusy(false);
    }
  }

  return (
    <main className="ob-page">
      <div className="ob-card">
        <div className="ob-visual" aria-hidden="true">
          <div className="ob-photo" />
          <p className="ob-visual-text">This is your space.</p>
        </div>

        <div className="ob-body">
          <div className="ob-top">
            <span className="brand-row">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/mark.png" alt="" width={30} height={30} />
              <span className="brand ob-brand">Divae</span>
            </span>
            <div className="ob-progress" role="group" aria-label={`Step ${step} of 2`}>
              <span className="ob-progress-text">Step {step} of 2</span>
              <span className="ob-bars" aria-hidden="true">
                <span className="on" />
                <span className={step === 2 ? "on" : ""} />
              </span>
            </div>
          </div>

          {step === 1 ? (
            <div className="ob-step" key="s1">
              <h1 ref={headingRef} tabIndex={-1}>Let&apos;s make this space yours.</h1>
              <p className="ob-lead">Before we begin, I&apos;d love to know what to call you.</p>
              {error ? <Notice kind="error">{error}</Notice> : null}
              <div className="ob-field">
                <label htmlFor="nm">First name (optional)</label>
                <input
                  id="nm"
                  type="text"
                  value={name}
                  maxLength={MAX_NAME_CHARS}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="given-name"
                  placeholder="Your first name"
                />
              </div>
              <label className="check ob-check">
                <input type="checkbox" checked={adult} onChange={(e) => { setAdult(e.target.checked); if (e.target.checked) setError(""); }} />
                <span>I confirm that I am 18 years or older.</span>
              </label>
              <p className="small muted ob-fine">Divae is an AI companion, not a doctor or therapist.</p>
              <button className="btn block ob-btn" onClick={next}>Continue</button>
            </div>
          ) : (
            <div className="ob-step" key="s2">
              <h1 ref={headingRef} tabIndex={-1}>Can I remember the little things about you?</h1>
              <p className="ob-lead">
                Remembering what matters helps me understand you better and makes our conversations feel more personal.
                It&apos;s always your choice.
              </p>
              {error ? <Notice kind="error">{error}</Notice> : null}
              <div className="ob-options" role="radiogroup" aria-label="Memory choice">
                <label className={`ob-option ${memory === true ? "on" : ""}`}>
                  <input
                    type="radio"
                    name="memory"
                    checked={memory === true}
                    onChange={() => { setMemory(true); setError(""); }}
                  />
                  <span className="ob-option-text">
                    <strong>Yes, remember me</strong>
                    <span>Remember what I share and prefer, so our conversations feel more personal.</span>
                  </span>
                </label>
                <label className={`ob-option ${memory === false ? "on" : ""}`}>
                  <input
                    type="radio"
                    name="memory"
                    checked={memory === false}
                    onChange={() => { setMemory(false); setError(""); }}
                  />
                  <span className="ob-option-text">
                    <strong>No, don&apos;t remember</strong>
                    <span>Let&apos;s keep every conversation without saving personal memories for future chats.</span>
                  </span>
                </label>
              </div>
              <p className="small muted ob-fine">
                Either way, we can talk just the same. You can see, remove or change this at any time in Memory &amp; privacy.
              </p>
              <button className="btn block ob-btn" onClick={finish} disabled={busy}>
                {busy ? "Saving…" : "Start talking"}
              </button>
              <button className="btn ghost block ob-btn" onClick={() => { setError(""); setStep(1); }} disabled={busy}>
                Back
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
