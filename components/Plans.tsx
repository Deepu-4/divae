"use client";
import { useEffect } from "react";
import { PLAN_NAME, PLAN_PRICE_LABEL, TRIAL_DAYS_LABEL } from "@/lib/config";
import { track } from "@/lib/analytics";
import type { AppCtx } from "./ctx";
import { Spinner } from "./ui";

function dateText(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

export default function Plans({ ctx }: { ctx: AppCtx }) {
  const { plan } = ctx;

  useEffect(() => {
    track("Plans Viewed", { state: plan?.state || "unknown" });
    void ctx.refreshPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!plan) return <Spinner />;

  const trialLine =
    plan.state === "trial"
      ? `Your free trial ends on ${dateText(plan.trial_ends_at)}. Today you have used ${plan.used_today} of ${plan.daily_limit} messages.`
      : plan.state === "trial_ended"
        ? "Your free trial has ended."
        : plan.state === "subscribed"
          ? `You are subscribed (test mode). Today you have used ${plan.used_today} of ${plan.daily_limit} messages.`
          : "Your subscription is cancelled.";

  return (
    <div>
      <h1 className="pg-title">Your plan</h1>
      <div className="card">
        <span className="badge">
          {plan.state === "trial" ? "Free trial" : plan.state === "subscribed" ? "Subscribed" : plan.state === "trial_ended" ? "Trial ended" : "Cancelled"}
        </span>
        <p style={{ marginTop: "0.6rem", marginBottom: 0 }}>{trialLine}</p>
      </div>

      <div className="card">
        <h2>{PLAN_NAME}</h2>
        <p className="muted">{PLAN_PRICE_LABEL}</p>
        <ul>
          <li>More messages every day</li>
          <li>Memory, voice and all languages</li>
          <li>Safety support is always free for everyone</li>
        </ul>
        <p className="small muted">
          The free trial lasts {TRIAL_DAYS_LABEL} days with a daily message limit. We will never cut you off in the middle of a
          conversation. Your chats and memories always stay yours, even if you do not subscribe.
        </p>
        {plan.state === "subscribed" ? (
          <button className="btn ghost" onClick={() => ctx.go("/checkout")}>Manage subscription</button>
        ) : (
          <button
            className="btn"
            onClick={() => {
              track("Subscribe Clicked", { state: plan.state });
              ctx.go("/checkout");
            }}
          >
            {plan.state === "trial" ? "Subscribe" : "Subscribe again"}
          </button>
        )}
      </div>
    </div>
  );
}
