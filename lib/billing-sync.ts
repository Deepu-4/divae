// Server-only. The ONE place where Razorpay facts turn into access in our database.
// The webhook and the "verify after checkout" route both call this, so they can never disagree.
// Money facts (amount, payment id, billing period) always come from Razorpay itself,
// never from text sent by the browser.
import type { SupabaseClient } from "@supabase/supabase-js";
import { cancelSubscription } from "./razorpay";

interface RzpSub {
  id: string;
  plan_id?: string;
  status?: string;
  current_start?: number | null;
  current_end?: number | null;
  start_at?: number | null;
  notes?: Record<string, string> | unknown[];
}
interface RzpPayment {
  id: string;
  status?: string;
  amount?: number;
  method?: string;
  order_id?: string | null;
  invoice_id?: string | null;
}

const toIso = (sec?: number | null) => (sec ? new Date(sec * 1000).toISOString() : null);

async function attemptFor(db: SupabaseClient, id: string) {
  const { data } = await db.from("checkout_attempts").select("*").eq("razorpay_id", id).maybeSingle();
  return data as null | {
    razorpay_id: string;
    created_at: string;
    kind: string;
    user_id: string;
    plan_code: string | null;
    pack_code: string | null;
    mode: "new" | "now" | "renewal" | null;
    replaces_sub_id: string | null;
  };
}

export type SyncResult = "applied" | "already_applied" | "waiting" | "ignored";

/** A subscription changed state, and possibly a payment came with it. */
export async function syncSubscription(db: SupabaseClient, sub: RzpSub, payment?: RzpPayment | null): Promise<SyncResult> {
  const attempt = await attemptFor(db, sub.id);
  if (!attempt || attempt.kind !== "subscription" || !attempt.plan_code) return "ignored";
  const uid = attempt.user_id;

  const { data: cfg } = await db.from("billing_plans").select("code, razorpay_plan_id, price_paise").eq("code", attempt.plan_code).maybeSingle();
  // The Razorpay plan on the subscription must be the plan we sold.
  if (!cfg || !cfg.razorpay_plan_id || (sub.plan_id && sub.plan_id !== cfg.razorpay_plan_id)) return "ignored";

  const { data: row } = await db
    .from("plans")
    .select("razorpay_subscription_id, pending_subscription_id, access_until")
    .eq("user_id", uid)
    .maybeSingle();

  const status = sub.status || "";

  // Plan change that waits for the renewal date: card/UPI is authorised now, first charge comes later.
  if (attempt.mode === "renewal" && (status === "authenticated" || status === "created")) {
    if (status !== "authenticated") return "waiting";
    await db.rpc("set_pending_change", { p_user: uid, p_sub_id: sub.id, p_plan_code: attempt.plan_code, p_start_at: toIso(sub.start_at) });
    if (attempt.replaces_sub_id) await cancelSubscription(attempt.replaces_sub_id, true);
    return "applied";
  }

  // A charge: only trust a payment Razorpay says is captured.
  if (payment && payment.status === "captured" && (status === "active" || status === "authenticated" || status === "completed" || status === "halted")) {
    const isCurrent = row?.razorpay_subscription_id === sub.id;
    const isPending = row?.pending_subscription_id === sub.id;
    const isLatest = !!attempt.mode; // an attempt we created ourselves
    if (!isCurrent && !isPending && !isLatest) return "ignored";

    // Payments made by a subscription we have already replaced are not applied (and that subscription is stopped).
    if (!isCurrent && !isPending) {
      const { data: newer } = await db
        .from("checkout_attempts")
        .select("razorpay_id")
        .eq("user_id", uid)
        .eq("kind", "subscription")
        .gt("created_at", attempt.created_at)
        .limit(1);
      if (newer && newer.length) {
        await cancelSubscription(sub.id, false);
        return "ignored";
      }
    }

    // A small verification charge (for example the Rs 5 authorisation) is not a plan payment.
    if ((payment.amount ?? 0) < cfg.price_paise) return "waiting";

    const start = toIso(sub.current_start);
    const end = toIso(sub.current_end);
    if (!start || !end) return "waiting";

    const { data: applied, error } = await db.rpc("record_subscription_charge", {
      p_user: uid,
      p_sub_id: sub.id,
      p_plan_code: attempt.plan_code,
      p_payment_id: payment.id,
      p_order_id: payment.order_id ?? null,
      p_amount: payment.amount ?? 0,
      p_method: payment.method ?? null,
      p_period_start: start,
      p_period_end: end,
    });
    if (error) throw new Error(error.message);

    // End the plan this one replaces. Safe to repeat; done on every delivery so a failed attempt is retried.
    if (attempt.replaces_sub_id && attempt.replaces_sub_id !== sub.id) {
      await cancelSubscription(attempt.replaces_sub_id, attempt.mode === "renewal");
    }
    return applied ? "applied" : "already_applied";
  }

  // Status-only events for the person's current subscription.
  if (row?.razorpay_subscription_id === sub.id) {
    if (status === "pending" || status === "halted" || status === "cancelled" || status === "completed" || status === "paused" || status === "active") {
      await db.rpc("mark_subscription_status", {
        p_user: uid,
        p_sub_id: sub.id,
        p_status: status === "paused" ? "pending" : status,
        p_cancel_at_cycle_end: status === "cancelled" || status === "completed" ? false : null,
      });
      return "applied";
    }
  }
  return "waiting";
}

/** A one-time payment was captured for a top-up order we created. */
export async function syncTopup(db: SupabaseClient, payment: RzpPayment): Promise<SyncResult> {
  if (!payment.order_id || payment.status !== "captured") return "ignored";
  const attempt = await attemptFor(db, payment.order_id);
  if (!attempt || attempt.kind !== "topup" || !attempt.pack_code) return "ignored";

  const { data: pack } = await db.from("credit_packs").select("price_paise").eq("code", attempt.pack_code).maybeSingle();
  if (!pack || pack.price_paise !== payment.amount) return "ignored"; // the amount paid must be the pack price

  const { data, error } = await db.rpc("grant_topup_credits", {
    p_user: attempt.user_id,
    p_payment_id: payment.id,
    p_order_id: payment.order_id,
    p_pack_code: attempt.pack_code,
    p_amount: payment.amount ?? 0,
    p_method: payment.method ?? null,
  });
  if (error) throw new Error(error.message);
  return data ? "applied" : "already_applied";
}
