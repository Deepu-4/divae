"use client";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { MAX_NAME_CHARS } from "@/lib/config";
import type { AppCtx } from "./ctx";
import { Notice } from "./ui";

export default function Onboarding({ ctx }: { ctx: AppCtx }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState((ctx.profile.display_name || "").split(" ")[0] || "");
  const [adult, setAdult] = useState(false);
  const [memory, setMemory] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function next() {
    setError("");
    if (!adult) {
      setError("DIVAE is for adults aged 18 and above. Please confirm to continue.");
      return;
    }
    setStep(2);
  }

  async function finish() {
    if (busy) return;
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
    <main className="page">
      <div className="center center-left">
        <div className="brand" style={{ marginBottom: "1rem" }}>DIVAE</div>

        {step === 1 ? (
          <div className="stack">
            <h1>Let&apos;s get you set up</h1>
            <p className="muted">Just two quick things.</p>
            {error ? <Notice kind="error">{error}</Notice> : null}
            <div>
              <label htmlFor="nm">What should I call you? (optional)</label>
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
            <label className="check">
              <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
              <span>I am 18 or older, and I understand DIVAE is an AI companion, not a doctor or therapist.</span>
            </label>
            <button className="btn block" onClick={next}>Continue</button>
          </div>
        ) : (
          <div className="stack">
            <h1>Should I remember you?</h1>
            <p>
              Like a good friend, I can remember what you tell me, so you don&apos;t have to repeat yourself. I keep it
              until you ask me to forget. You can see, remove or turn this off at any time.
            </p>
            {error ? <Notice kind="error">{error}</Notice> : null}
            <div className="row" role="radiogroup" aria-label="Memory choice">
              <button
                className={`chip ${memory ? "on" : ""}`}
                role="radio"
                aria-checked={memory}
                onClick={() => setMemory(true)}
              >
                Yes, remember me (suggested)
              </button>
              <button
                className={`chip ${!memory ? "on" : ""}`}
                role="radio"
                aria-checked={!memory}
                onClick={() => setMemory(false)}
              >
                No, don&apos;t remember
              </button>
            </div>
            <button className="btn block" onClick={finish} disabled={busy}>
              {busy ? "Saving…" : "Start talking"}
            </button>
            <button className="btn ghost block" onClick={() => setStep(1)} disabled={busy}>Back</button>
          </div>
        )}
      </div>
    </main>
  );
}
