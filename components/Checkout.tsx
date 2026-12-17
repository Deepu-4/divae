"use client";
import { useState } from "react";
import { cancelSubscription, startTestSubscription } from "@/lib/api";
import { track } from "@/lib/analytics";
import { PLAN_NAME, PLAN_PRICE_LABEL } from "@/lib/config";
import type { AppCtx } from "./ctx";
import { Notice } from "./ui";

/**
 * TEST MODE checkout. There are deliberately NO card fields here, so nobody can
 * type real payment details into this screen. No money is ever taken.
 */
export default function Checkout({ ctx }: { ctx: AppCtx }) {
  const { plan } = ctx;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const subscribed = plan?.state === "subscribed";

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const p = await startTestSubscription();
      ctx.setPlan(p);
      track("Subscription Activated", { mode: "test" });
      setDone("You are subscribed in test mode. Thank you for helping us test Divae.");
    } catch {
      setError("We could not start the subscription. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (busy) return;
    if (!window.confirm("Cancel your subscription?")) return;
    setBusy(true);
    setError("");
    try {
      const p = await cancelSubscription();
      ctx.setPlan(p);
      track("Subscription Cancelled");
      setDone("Your subscription is cancelled. Your chats and memories are still yours.");
    } catch {
      setError("We could not cancel. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>{subscribed ? "Manage subscription" : "Subscribe"}</h1>
      <Notice>
        <strong>Test mode.</strong> No money is taken and no card details are needed. This is a practice checkout while Divae is being tested.
      </Notice>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {done ? <Notice kind="ok">{done}</Notice> : null}

      <div className="card">
        <h2>{PLAN_NAME}</h2>
        <p className="muted">{PLAN_PRICE_LABEL}</p>
        {subscribed ? (
          <div className="row">
            <button className="btn danger" onClick={cancel} disabled={busy}>{busy ? "Working…" : "Cancel subscription"}</button>
            <button className="btn ghost" onClick={() => ctx.go("/chat")}>Back to chat</button>
          </div>
        ) : (
          <div className="row">
            <button className="btn" onClick={confirm} disabled={busy}>{busy ? "Working…" : "Confirm test subscription"}</button>
            <button className="btn ghost" onClick={() => ctx.go("/plans")} disabled={busy}>Back</button>
          </div>
        )}
        {done && subscribed ? (
          <p style={{ marginTop: "0.8rem" }}>
            <button className="btn secondary" onClick={() => ctx.go("/chat")}>Start talking</button>
          </p>
        ) : null}
      </div>
    </div>
  );
}
