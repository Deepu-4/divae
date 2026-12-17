"use client";
import { useEffect, useState } from "react";
import { LANGUAGES, MAX_NAME_CHARS } from "@/lib/config";
import type { LanguageCode } from "@/lib/types";
import type { AppCtx } from "./ctx";
import { Notice } from "./ui";
import { statusOf } from "./Plans";
import { dateText, fetchCatalog, rupees } from "@/lib/billing-client";

export default function Settings({ ctx }: { ctx: AppCtx }) {
  const { profile } = ctx;
  const [name, setName] = useState(profile.display_name);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasPacks, setHasPacks] = useState(false);
  useEffect(() => {
    void fetchCatalog().then((c) => setHasPacks(c.packs.length > 0)).catch(() => {});
    void ctx.refreshPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const plan = ctx.plan;

  async function save(patch: Parameters<AppCtx["saveProfile"]>[0], okText: string) {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      await ctx.saveProfile(patch);
      setInfo(okText);
    } catch {
      setError("We couldn't save that just now. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="pg-title">Settings</h1>
      <p className="pg-sub">Your profile, language and voice, and your account.</p>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {info ? <Notice kind="ok">{info}</Notice> : null}

      <h2 className="sec-title">Your profile</h2>
      <div className="card stack">
        <div>
          <label htmlFor="nm">Your name</label>
          <input id="nm" type="text" maxLength={MAX_NAME_CHARS} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn secondary" disabled={busy || name.trim() === profile.display_name} onClick={() => save({ display_name: name.trim().slice(0, MAX_NAME_CHARS) }, "Name saved.")}>
          Save name
        </button>
      </div>

      <h2 className="sec-title">Language, voice and check-ins</h2>
      <div className="card stack">
        <div>
          <label htmlFor="lang">Language for voice</label>
          <select
            id="lang"
            value={profile.language}
            disabled={busy}
            onChange={(e) => save({ language: e.target.value as LanguageCode }, "Language saved.")}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          <p className="small muted" style={{ marginTop: "0.4rem" }}>
            You can write to Divae in any of these languages, or mix them. Screens stay in English. Voice works best in Chrome.
          </p>
        </div>

        <label className="toggle" htmlFor="voice">
          <input id="voice" type="checkbox" checked={profile.voice_enabled} disabled={busy} onChange={(e) => save({ voice_enabled: e.target.checked }, e.target.checked ? "Divae will read replies aloud." : "Replies will no longer be read aloud.")} />
          <span>
            <strong>Read replies aloud</strong>
            <br />
            <span className="muted small">Stops when you start typing or talking. If your device has no voice for your language, replies stay silent.</span>
          </span>
        </label>

        <label className="toggle" htmlFor="chk">
          <input id="chk" type="checkbox" checked={profile.checkins_enabled} disabled={busy} onChange={(e) => save({ checkins_enabled: e.target.checked }, e.target.checked ? "I'll say hello when you come back after a few days." : "No check-in greetings.")} />
          <span>
            <strong>Friendly check-in when I come back after a few days</strong>
            <br />
            <span className="muted small">Only appears inside the app. Divae never sends you messages or notifications.</span>
          </span>
        </label>
      </div>

      <h2 className="sec-title">My subscription</h2>
      <div className="card stack">
        {plan ? (
          <>
            <div className="row between">
              <span className={`badge sub-badge ${statusOf(plan).tone}`}>{statusOf(plan).label}</span>
              {plan.state === "subscribed" && plan.price_paise ? <strong>{rupees(plan.price_paise)} / month</strong> : null}
            </div>
            {plan.state === "subscribed" ? (
              <>
                <p style={{ margin: 0 }}>
                  <strong>{plan.plan_name}</strong> plan. {plan.monthly_used ?? 0} of {plan.monthly_limit} messages used this month ({plan.monthly_remaining} left). Today {plan.used_today} of {plan.daily_limit}.
                </p>
                <p className="small muted" style={{ margin: 0 }}>
                  {plan.cancel_at_cycle_end ? `Access ends on ${dateText(plan.period_end)}.` : `Next renewal: ${dateText(plan.period_end)}.`}
                  {(plan.credits_remaining || 0) > 0 ? ` Extra messages left: ${plan.credits_remaining}.` : ""}
                </p>
              </>
            ) : plan.state === "trial" ? (
              <p style={{ margin: 0 }}>
                Free trial until {dateText(plan.trial_ends_at)}. Today you have used {plan.used_today} of {plan.daily_limit} messages.
              </p>
            ) : (
              <p style={{ margin: 0 }}>{plan.state === "trial_ended" ? "Your free trial has ended." : "Your plan has ended."} Choose a plan to keep talking.</p>
            )}
            <div className="row">
              <button className="btn" onClick={() => ctx.go("/plans")}>{plan.state === "subscribed" ? "Upgrade plan" : "Choose a plan"}</button>
              {plan.state === "subscribed" && hasPacks ? <button className="btn secondary" onClick={() => ctx.go("/plans")}>Buy extra credits</button> : null}
              <button className="btn ghost" onClick={() => ctx.go("/plans")}>Payment history &amp; manage</button>
            </div>
          </>
        ) : (
          <p className="small muted">Loading your plan…</p>
        )}
      </div>

      <h2 className="sec-title">Account</h2>
      <div className="card">
        <p className="small muted">Signed in as {ctx.email || "your Google account"}</p>
        <div className="row">
          <button className="btn ghost" onClick={() => ctx.go("/memory")}>Memory &amp; privacy</button>
          <button className="btn ghost" onClick={ctx.signOut}>Sign out</button>
        </div>
      </div>
    </div>
  );
}
