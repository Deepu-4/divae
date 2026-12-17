"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CONTACT, TRIAL_DAYS_LABEL } from "@/lib/config";
import { track } from "@/lib/analytics";
import { fetchPlan } from "@/lib/api";
import {
  billingPost,
  dateText,
  downloadReceipt,
  fetchBillingConfig,
  fetchCatalog,
  fetchPayments,
  methodText,
  openCheckout,
  rupees,
} from "@/lib/billing-client";
import type { BillingPlan, CreditPack, PaymentRecord, PlanStatus } from "@/lib/types";
import type { AppCtx } from "./ctx";
import { Notice, Spinner } from "./ui";

type Choice = { plan: BillingPlan; mode: "new" | "now" | "renewal"; direction: "new" | "upgrade" | "downgrade" | "same" };

const ERRORS: Record<string, string> = {
  payments_not_configured: "Online payments are not switched on yet.",
  plan_not_available: "That plan is not available right now.",
  already_on_plan: "You are already on this plan.",
  downgrade_at_renewal_only: "A lower plan can only start at your next renewal.",
  renewal_too_close: "Your renewal is about to happen. Please try again in a little while.",
  needs_active_plan: "Extra messages can be added once you have an active plan.",
  pack_not_available: "That pack is not available right now.",
  payment_provider_error: "The payment service did not respond. Nothing has been charged. Please try again.",
};

export function statusOf(plan: PlanStatus): { label: string; tone: "ok" | "warn" | "off" } {
  if (plan.state === "trial") return { label: "Free trial", tone: "ok" };
  if (plan.state === "trial_ended") return { label: "Trial ended", tone: "off" };
  if (plan.state === "cancelled") return { label: "Plan ended", tone: "off" };
  if (plan.sub_status === "halted") return { label: "Payment failed", tone: "warn" };
  if (plan.sub_status === "pending" || plan.payment_issue) return { label: "Payment pending", tone: "warn" };
  if (plan.cancel_at_cycle_end) return { label: "Cancelling at period end", tone: "warn" };
  return { label: "Active", tone: "ok" };
}

function pct(used: number, limit: number) {
  return limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
}

export default function Plans({ ctx }: { ctx: AppCtx }) {
  const { plan } = ctx;
  const [plans, setPlans] = useState<BillingPlan[] | null>(null);
  const [packs, setPacks] = useState<CreditPack[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [packChoice, setPackChoice] = useState<CreditPack | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "info" | "ok" | "error"; text: string } | null>(null);
  const plansRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);

  const loadAll = useCallback(async () => {
    const [cat, pays, cfg] = await Promise.all([fetchCatalog(), fetchPayments(), fetchBillingConfig()]);
    if (!mounted.current) return;
    setPlans(cat.plans);
    setPacks(cat.packs);
    setPayments(pays);
    setConfigured(cfg.configured);
  }, []);

  useEffect(() => {
    mounted.current = true;
    track("Plans Viewed", { state: plan?.state || "unknown" });
    void ctx.refreshPlan();
    void loadAll();
    return () => {
      mounted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!plan || !plans || configured === null) return <Spinner />;

  const active = plan.state === "subscribed";
  const current = active ? plans.find((p) => p.code === plan.plan_code) : undefined;
  const pendingPlan = plan.pending_plan_code ? plans.find((p) => p.code === plan.pending_plan_code) : undefined;
  const st = statusOf(plan);

  /** Wait (up to ~25 s) for the server to confirm, because the webhook can arrive a moment after checkout. */
  async function waitFor(pred: (p: PlanStatus) => boolean): Promise<boolean> {
    for (let i = 0; i < 12; i++) {
      try {
        const p = await fetchPlan();
        ctx.setPlan(p);
        if (pred(p)) return true;
      } catch {
        /* try again */
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    return false;
  }

  async function startPlan(c: Choice) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    track("Subscribe Clicked", { plan: c.plan.code, mode: c.mode });
    try {
      const r = await billingPost<{ subscriptionId: string; keyId: string }>("/api/billing/subscribe", {
        planCode: c.plan.code,
        mode: c.mode === "now" ? "now" : "renewal",
      });
      if (!r.ok) {
        setMsg({ kind: "error", text: ERRORS[r.data.error || ""] || "We could not start that. Nothing has been charged. Please try again." });
        return;
      }
      setChoice(null);
      const out = await openCheckout({
        keyId: r.data.keyId,
        subscriptionId: r.data.subscriptionId,
        description: `${c.plan.name} plan, monthly`,
        email: ctx.email,
      });
      if (out.kind === "dismissed") {
        setMsg({ kind: "info", text: "Checkout closed. Nothing has been charged." });
        return;
      }
      if (out.kind === "unavailable") {
        setMsg({ kind: "error", text: "The secure payment window could not load. Please check your connection and try again." });
        return;
      }
      if (out.kind === "failed") {
        track("Payment Failed", { plan: c.plan.code });
        setMsg({ kind: "error", text: `${out.description} If any money was debited, your bank normally returns it. If it does not, write to ${CONTACT.email}.` });
        return;
      }
      setMsg({ kind: "info", text: "Confirming your payment with the payment service…" });
      await billingPost("/api/billing/verify", out.response);
      const ok = await waitFor((p) => (c.mode === "renewal" ? p.pending_plan_code === c.plan.code : p.plan_code === c.plan.code));
      await loadAll();
      if (ok) {
        track("Subscription Activated", { plan: c.plan.code, mode: c.mode });
        setMsg({
          kind: "ok",
          text:
            c.mode === "renewal"
              ? `Done. Your plan changes to ${c.plan.name} on your renewal date.`
              : `You are now on ${c.plan.name}. Thank you. Your receipt is in Payment history.`,
        });
      } else {
        setMsg({
          kind: "info",
          text: "Your payment is still being confirmed by the payment service. This can take a few minutes. Your plan updates here by itself once it is confirmed. You have not been charged twice, and starting again is not needed.",
        });
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function startTopup(pack: CreditPack) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    track("Topup Clicked", { pack: pack.code });
    try {
      const r = await billingPost<{ orderId: string; keyId: string; amount: number }>("/api/billing/topup", { packCode: pack.code });
      if (!r.ok) {
        setMsg({ kind: "error", text: ERRORS[r.data.error || ""] || "We could not start that. Nothing has been charged. Please try again." });
        return;
      }
      setPackChoice(null);
      const before = plan?.credits_remaining || 0;
      const out = await openCheckout({
        keyId: r.data.keyId,
        orderId: r.data.orderId,
        amount: r.data.amount,
        description: `${pack.name}, one-time`,
        email: ctx.email,
      });
      if (out.kind === "dismissed") {
        setMsg({ kind: "info", text: "Checkout closed. Nothing has been charged." });
        return;
      }
      if (out.kind === "unavailable") {
        setMsg({ kind: "error", text: "The secure payment window could not load. Please check your connection and try again." });
        return;
      }
      if (out.kind === "failed") {
        setMsg({ kind: "error", text: `${out.description} If any money was debited, your bank normally returns it. If it does not, write to ${CONTACT.email}.` });
        return;
      }
      setMsg({ kind: "info", text: "Confirming your payment with the payment service…" });
      await billingPost("/api/billing/verify-topup", out.response);
      const ok = await waitFor((p) => (p.credits_remaining || 0) > before);
      await loadAll();
      setMsg(
        ok
          ? { kind: "ok", text: `${pack.messages} extra messages added. Your receipt is in Payment history.` }
          : { kind: "info", text: "Your payment is still being confirmed. The extra messages appear here by themselves once it is confirmed." }
      );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function cancelRenewal() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await billingPost("/api/billing/cancel", {});
      if (!r.ok) {
        setMsg({ kind: "error", text: ERRORS[r.data.error || ""] || "We could not cancel. Nothing has changed. Please try again." });
        return;
      }
      track("Subscription Cancelled");
      setConfirmCancel(false);
      await fetchPlan().then(ctx.setPlan).catch(() => {});
      setMsg({ kind: "ok", text: `Renewal cancelled. You keep ${plan?.plan_name || "your plan"} until ${dateText(plan?.period_end)}. You will not be charged again.` });
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  function pick(p: BillingPlan) {
    setMsg(null);
    setPackChoice(null);
    if (!active || !current) return setChoice({ plan: p, mode: "new", direction: "new" });
    if (p.code === current.code) {
      // Same plan: only useful if renewal was cancelled or a payment failed.
      if (plan!.cancel_at_cycle_end || plan!.payment_issue) return setChoice({ plan: p, mode: "renewal", direction: "same" });
      return;
    }
    const up = p.price_paise > current.price_paise;
    setChoice({ plan: p, mode: "renewal", direction: up ? "upgrade" : "downgrade" });
  }

  const startedAtDate = dateText(plan.period_end);
  const monthlyLimit = plan.monthly_limit || 0;

  return (
    <div className="sub">
      <h1 className="pg-title">My subscription</h1>

      {configured === false ? (
        <Notice>
          <strong>Online payments are not switched on yet.</strong> You can look at the plans below. Subscribing opens as soon as payments are connected.
        </Notice>
      ) : null}
      {msg ? <Notice kind={msg.kind}>{msg.text}</Notice> : null}

      {plan.sub_status === "halted" || plan.sub_status === "pending" || (active && plan.payment_issue) ? (
        <Notice kind="error">
          {plan.sub_status === "halted"
            ? "Your last renewal payment did not go through, and the payment service has stopped retrying. You keep access until the end of the period you already paid for. To continue after that, choose your plan again below."
            : "Your last renewal payment is pending or did not go through yet. The payment service will retry. You keep access until the end of the period you already paid for."}
        </Notice>
      ) : null}

      <div className="card sub-status">
        <div className="row between">
          <span className={`badge sub-badge ${st.tone}`}>{st.label}</span>
          {active && current ? <strong>{rupees(current.price_paise)} / month</strong> : null}
        </div>

        {plan.state === "trial" ? (
          <>
            <h2 className="sub-name">Free trial</h2>
            <p className="muted">
              Your {TRIAL_DAYS_LABEL}-day trial ends on {dateText(plan.trial_ends_at)}. Today you have used {plan.used_today} of {plan.daily_limit} messages.
            </p>
          </>
        ) : null}
        {plan.state === "trial_ended" ? <p className="muted">Your free trial has ended. Choose a plan below to keep talking. Your chats and memories stay yours.</p> : null}
        {plan.state === "cancelled" ? (
          <p className="muted">Your plan ended{plan.period_end ? ` on ${dateText(plan.period_end)}` : ""}. Your chats and memories stay yours. Choose a plan below to restart.</p>
        ) : null}

        {active && current ? (
          <>
            <h2 className="sub-name">{current.name}</h2>
            <p className="muted">
              {plan.cancel_at_cycle_end
                ? `Renewal is cancelled. You can use ${current.name} until ${startedAtDate}.`
                : `Next renewal: ${startedAtDate}.`}
            </p>

            <div className="sub-meter">
              <div className="row between small">
                <span>Messages this month</span>
                <strong>
                  {plan.monthly_used ?? 0} of {monthlyLimit} used
                </strong>
              </div>
              <div className="sub-bar" role="progressbar" aria-valuemin={0} aria-valuemax={monthlyLimit} aria-valuenow={plan.monthly_used ?? 0}>
                <span style={{ width: `${pct(plan.monthly_used ?? 0, monthlyLimit)}%` }} />
              </div>
              <p className="small muted">{plan.monthly_remaining ?? 0} left this month. Unused messages do not carry over to the next month.</p>
            </div>

            <div className="sub-meter">
              <div className="row between small">
                <span>Messages today</span>
                <strong>
                  {plan.used_today} of {plan.daily_limit} used
                </strong>
              </div>
              <div className="sub-bar">
                <span style={{ width: `${pct(plan.used_today, plan.daily_limit)}%` }} />
              </div>
              <p className="small muted">A daily limit keeps conversations fair for everyone. It starts fresh every morning.</p>
            </div>

            {(plan.credits_remaining || 0) > 0 ? (
              <p className="small">
                Extra messages: <strong>{plan.credits_remaining}</strong> left, valid until {dateText(plan.credits_expire_at)}.
              </p>
            ) : null}

            {pendingPlan ? (
              <Notice>
                Your plan changes to <strong>{pendingPlan.name}</strong> ({rupees(pendingPlan.price_paise)} / month) on {dateText(plan.pending_start_at)}.
              </Notice>
            ) : null}
          </>
        ) : null}

        <div className="row" style={{ marginTop: "0.9rem" }}>
          <button className="btn" onClick={() => plansRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            {active ? "Upgrade plan" : "Choose a plan"}
          </button>
          {active && packs.length > 0 ? (
            <button className="btn secondary" onClick={() => document.getElementById("topups")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              Buy extra credits
            </button>
          ) : null}
          {active && !plan.cancel_at_cycle_end ? (
            <button className="btn ghost" onClick={() => setConfirmCancel(true)} disabled={busy}>
              Cancel renewal
            </button>
          ) : null}
        </div>

        {confirmCancel ? (
          <div className="sub-confirm">
            <p>
              <strong>Cancel renewal?</strong>
            </p>
            <p className="small">
              You keep {current?.name} and all its messages until <strong>{startedAtDate}</strong>. You will not be charged again after that, and the plan ends. We do not refund the
              period you have already paid for. You can subscribe again any time.
            </p>
            <div className="row">
              <button className="btn danger" onClick={cancelRenewal} disabled={busy}>
                {busy ? "Working…" : "Yes, cancel renewal"}
              </button>
              <button className="btn ghost" onClick={() => setConfirmCancel(false)} disabled={busy}>
                Keep my plan
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <h2 className="sec-title" ref={plansRef as React.RefObject<HTMLHeadingElement>}>
        {active ? "Change plan" : "Plans"}
      </h2>
      <div className="sub-plans">
        {plans.map((p) => {
          const isCurrent = active && p.code === plan.plan_code;
          const isPending = plan.pending_plan_code === p.code;
          return (
            <div key={p.code} className={`card sub-plan${isCurrent ? " current" : ""}`}>
              <h3>{p.name}</h3>
              <p className="sub-price">
                {rupees(p.price_paise)}
                <span> / month</span>
              </p>
              <p className="small">
                <strong>{p.monthly_messages.toLocaleString("en-IN")}</strong> messages a month
                <br />
                Up to <strong>{p.daily_messages}</strong> a day
              </p>
              <ul className="small">
                {p.benefits.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              {isCurrent && !plan.cancel_at_cycle_end && !plan.payment_issue ? (
                <button className="btn ghost" disabled>
                  Your current plan
                </button>
              ) : isPending ? (
                <button className="btn ghost" disabled>
                  Starts {dateText(plan.pending_start_at)}
                </button>
              ) : (
                <button className="btn" onClick={() => pick(p)} disabled={busy || configured === false}>
                  {!active
                    ? `Choose ${p.name}`
                    : isCurrent
                      ? "Renew this plan"
                      : current && p.price_paise > current.price_paise
                        ? `Upgrade to ${p.name}`
                        : `Switch to ${p.name}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="small muted">
        Voice and text replies use the same monthly messages. Messages do not roll over. Divae safety support is always free and is never counted. There is no unlimited plan.
        Prices are in Indian rupees per month.
      </p>

      {choice ? <ConfirmPlan c={choice} plan={plan} current={current} busy={busy} onMode={(m) => setChoice({ ...choice, mode: m })} onGo={() => startPlan(choice)} onClose={() => setChoice(null)} /> : null}

      {active && packs.length > 0 ? (
        <>
          <h2 className="sec-title" id="topups">
            Extra messages (one-time)
          </h2>
          <p className="small muted">
            A one-time payment, not a subscription. It is never renewed automatically. Extra messages are used after this month&apos;s plan messages are finished, and the daily limit still
            applies. They expire on the date shown before you pay.
          </p>
          <div className="sub-plans">
            {packs.map((k) => (
              <div key={k.code} className="card sub-plan">
                <h3>{k.name}</h3>
                <p className="sub-price">{rupees(k.price_paise)}</p>
                <p className="small">
                  <strong>{k.messages}</strong> messages, valid for {k.valid_days} days
                </p>
                <button
                  className="btn secondary"
                  onClick={() => {
                    setChoice(null);
                    setMsg(null);
                    setPackChoice(k);
                  }}
                  disabled={busy || configured === false}
                >
                  Buy
                </button>
              </div>
            ))}
          </div>
          {packChoice ? (
            <div className="card sub-confirm">
              <p>
                <strong>
                  {packChoice.name}: {rupees(packChoice.price_paise)} one-time
                </strong>
              </p>
              <ul className="small">
                <li>You get {packChoice.messages} extra messages.</li>
                <li>They expire {packChoice.valid_days} days after you pay (on {dateText(new Date(Date.now() + packChoice.valid_days * 86400000).toISOString())} if you pay today). Unused messages are lost after that and are not refunded.</li>
                <li>They are used only after this month&apos;s plan messages are finished, and only while you have an active plan.</li>
                <li>Your daily limit still applies.</li>
                <li>This does not start or change any subscription and is never charged again.</li>
              </ul>
              <div className="row">
                <button className="btn" onClick={() => startTopup(packChoice)} disabled={busy}>
                  {busy ? "Working…" : `Pay ${rupees(packChoice.price_paise)}`}
                </button>
                <button className="btn ghost" onClick={() => setPackChoice(null)} disabled={busy}>
                  Not now
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <h2 className="sec-title">Payment history</h2>
      {payments.length === 0 ? (
        <p className="small muted">No payments yet.</p>
      ) : (
        <div className="card sub-history">
          {payments.map((p) => (
            <div key={p.id} className="sub-pay">
              <div>
                <strong>{p.description}</strong>
                <div className="small muted">
                  {dateText(p.created_at)} · {methodText(p.method)} · {p.receipt_no}
                  {p.status === "refunded" ? " · Refunded" : ""}
                </div>
              </div>
              <div className="sub-pay-r">
                <strong>{rupees(p.amount_paise)}</strong>
                <button className="btn ghost small" onClick={() => downloadReceipt(p)}>
                  Receipt
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="small muted">
        Renewals are charged automatically each month only after you approve the payment method in the secure payment window. You can cancel renewal any time here. Need help with a payment? Write to{" "}
        <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
      </p>
    </div>
  );
}

function ConfirmPlan({
  c,
  plan,
  current,
  busy,
  onMode,
  onGo,
  onClose,
}: {
  c: Choice;
  plan: PlanStatus;
  current?: BillingPlan;
  busy: boolean;
  onMode: (m: "now" | "renewal") => void;
  onGo: () => void;
  onClose: () => void;
}) {
  const p = c.plan;
  const renew = dateText(plan.period_end);
  const todayStr = dateText(new Date().toISOString());
  const day = new Date().getDate();

  let title = "";
  let body: React.ReactNode;
  let amount = "";

  if (c.direction === "new") {
    title = `Start ${p.name}`;
    amount = rupees(p.price_paise);
    body = (
      <ul className="small">
        <li>
          You pay <strong>{rupees(p.price_paise)} today</strong> for the first month ({p.monthly_messages.toLocaleString("en-IN")} messages, up to {p.daily_messages} a day).
        </li>
        <li>
          It renews automatically every month on the {day}
          {["th", "st", "nd", "rd"][day % 10 > 3 || Math.floor(day / 10) === 1 ? 0 : day % 10]} at {rupees(p.price_paise)}, until you cancel. You approve this auto-payment (UPI AutoPay or card) in the payment window, and nothing is charged without it.
        </li>
        <li>You can cancel renewal any time and keep your plan until the end of the month you paid for.</li>
      </ul>
    );
  } else if (c.direction === "same") {
    title = `Continue ${p.name}`;
    amount = "";
    body = (
      <ul className="small">
        <li>
          A new {p.name} subscription starts on <strong>{renew}</strong>, when your current period ends. Nothing is charged today, and your access does not stop in between.
        </li>
        <li>You approve the payment method in the payment window. The first {rupees(p.price_paise)} is taken on {renew}.</li>
      </ul>
    );
  } else if (c.direction === "downgrade") {
    title = `Switch to ${p.name}`;
    body = (
      <ul className="small">
        <li>
          {p.name} ({rupees(p.price_paise)} / month, {p.monthly_messages.toLocaleString("en-IN")} messages) starts on <strong>{renew}</strong>, your current renewal date.
        </li>
        <li>Until then you keep {current?.name} and all of its messages. Nothing is charged today, and your billing date stays the same.</li>
        <li>The {current?.name} subscription is ended so you are not charged for both.</li>
      </ul>
    );
  } else {
    title = `Upgrade to ${p.name}`;
    amount = c.mode === "now" ? rupees(p.price_paise) : "";
    body = (
      <>
        <div className="sub-choices" role="radiogroup" aria-label="When should the upgrade start?">
          <label className={`sub-choice${c.mode === "renewal" ? " on" : ""}`}>
            <input type="radio" name="when" checked={c.mode === "renewal"} onChange={() => onMode("renewal")} />
            <span>
              <strong>At my next renewal ({renew})</strong>
              <br />
              <span className="small muted">Nothing is charged today. Billing date does not change.</span>
            </span>
          </label>
          <label className={`sub-choice${c.mode === "now" ? " on" : ""}`}>
            <input type="radio" name="when" checked={c.mode === "now"} onChange={() => onMode("now")} />
            <span>
              <strong>Right now</strong>
              <br />
              <span className="small muted">{rupees(p.price_paise)} today. More messages straight away.</span>
            </span>
          </label>
        </div>
        {c.mode === "renewal" ? (
          <ul className="small">
            <li>
              {p.name} ({rupees(p.price_paise)} / month, {p.monthly_messages.toLocaleString("en-IN")} messages) starts on <strong>{renew}</strong>.
            </li>
            <li>Until then you keep {current?.name}. Your billing date stays the same, and nothing is charged today.</li>
            <li>A small verification charge (about ₹5) may appear when you approve the payment method. It is refunded automatically.</li>
            <li>The {current?.name} subscription ends at that point, so you are never charged for both.</li>
          </ul>
        ) : (
          <ul className="small">
            <li>
              You pay <strong>{rupees(p.price_paise)} today</strong>, and {p.name} starts as soon as the payment is confirmed ({todayStr}).
            </li>
            <li>
              <strong>Your billing date changes</strong> to today&apos;s date each month ({p.name} renews on that date).
            </li>
            <li>
              Your {current?.name} subscription is ended right after the new payment is confirmed. The unused days of your current month are <strong>not credited or refunded</strong>.
            </li>
            <li>Your monthly message count starts again from zero on {p.name}.</li>
            <li>If the payment fails, nothing changes and you stay on {current?.name}.</li>
          </ul>
        )}
      </>
    );
  }

  const go =
    c.direction === "new" || (c.direction === "upgrade" && c.mode === "now")
      ? `Pay ${amount}`
      : c.direction === "downgrade"
        ? "Confirm and approve payment method"
        : "Confirm and approve payment method";

  return (
    <div className="card sub-confirm" role="dialog" aria-label={title}>
      <p>
        <strong>{title}</strong>
      </p>
      {body}
      <p className="small muted">Card and UPI details are typed only in the secure payment window (Razorpay), never inside Divae.</p>
      <div className="row">
        <button className="btn" onClick={onGo} disabled={busy}>
          {busy ? "Working…" : go}
        </button>
        <button className="btn ghost" onClick={onClose} disabled={busy}>
          Not now
        </button>
      </div>
    </div>
  );
}
