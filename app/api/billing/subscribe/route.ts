import { json, adminClient, signedInUser } from "@/lib/billing-server";
import { rzp, razorpayKeys, RazorpayError, cancelSubscription } from "@/lib/razorpay";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Start a plan, or change plan.
 *  - No active plan            -> new subscription, starts now.
 *  - Active plan, mode "renewal" -> new plan starts on the current renewal date, nothing charged today.
 *  - Active plan, mode "now" (upgrades only) -> new plan is charged in full today, billing date resets,
 *    the old plan is ended only after the new payment is confirmed.
 * Nothing here gives access. Access is only ever given by a verified payment (webhook / verify route).
 */
export async function POST(req: Request) {
  const user = await signedInUser(req);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const db = adminClient();
  const keys = razorpayKeys();
  if (!db || !keys) return json({ error: "payments_not_configured" }, 503);

  let planCode = "";
  let mode: "now" | "renewal" = "renewal";
  try {
    const b = (await req.json()) as { planCode?: unknown; mode?: unknown };
    planCode = typeof b.planCode === "string" ? b.planCode : "";
    mode = b.mode === "now" ? "now" : "renewal";
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const { data: target } = await db.from("billing_plans").select("*").eq("code", planCode).eq("active", true).maybeSingle();
  if (!target || !target.razorpay_plan_id) return json({ error: "plan_not_available" }, 400);

  const { data: row } = await db.from("plans").select("*").eq("user_id", user.id).maybeSingle();
  const active = !!row?.plan_code && !!row?.access_until && new Date(row.access_until) > new Date();

  let attemptMode: "new" | "now" | "renewal" = "new";
  let replaces: string | null = null;
  let startAt: number | undefined;

  if (active) {
    const { data: current } = await db.from("billing_plans").select("price_paise").eq("code", row!.plan_code).maybeSingle();
    const sameAsCurrent = row!.plan_code === planCode;
    if (sameAsCurrent && !row!.cancel_at_cycle_end && !row!.payment_issue) return json({ error: "already_on_plan" }, 409);
    const isUpgrade = !!current && target.price_paise > current.price_paise;
    if (mode === "now" && !isUpgrade && !sameAsCurrent) return json({ error: "downgrade_at_renewal_only" }, 400);
    const msLeft = new Date(row!.access_until).getTime() - Date.now();
    if (mode === "renewal" && msLeft < 15 * 60 * 1000) return json({ error: "renewal_too_close" }, 409);
    attemptMode = mode;
    replaces = row!.razorpay_subscription_id ?? null;
    if (mode === "renewal") startAt = Math.floor(new Date(row!.access_until).getTime() / 1000);
  }

  try {
    // A plan change that was waiting is replaced, not stacked: never two future charges.
    if (row?.pending_subscription_id) {
      await cancelSubscription(row.pending_subscription_id, false);
      await db.rpc("set_pending_change", { p_user: user.id, p_sub_id: null, p_plan_code: null, p_start_at: null });
    }

    // Do not make a second open checkout for the same plan: reuse a recent unpaid one.
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data: recent } = await db
      .from("checkout_attempts")
      .select("razorpay_id, mode")
      .eq("user_id", user.id)
      .eq("kind", "subscription")
      .eq("plan_code", planCode)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1);
    if (recent && recent[0] && recent[0].mode === attemptMode) {
      const existing = await rzp<{ id: string; status: string }>("GET", `/subscriptions/${recent[0].razorpay_id}`);
      if (existing.status === "created") {
        return json({ subscriptionId: existing.id, keyId: keys.id, planName: target.name, mode: attemptMode });
      }
    }

    const body: Record<string, unknown> = {
      plan_id: target.razorpay_plan_id,
      total_count: 120,
      customer_notify: 1,
      notes: { user_id: user.id, plan_code: planCode },
    };
    if (startAt) body.start_at = startAt;
    const sub = await rzp<{ id: string }>("POST", "/subscriptions", body);

    const { error } = await db.from("checkout_attempts").insert({
      razorpay_id: sub.id,
      kind: "subscription",
      user_id: user.id,
      plan_code: planCode,
      mode: attemptMode,
      replaces_sub_id: replaces,
      start_at: startAt ? new Date(startAt * 1000).toISOString() : null,
    });
    if (error) {
      await cancelSubscription(sub.id, false).catch(() => {});
      return json({ error: "could_not_start" }, 500);
    }
    return json({ subscriptionId: sub.id, keyId: keys.id, planName: target.name, mode: attemptMode });
  } catch (e) {
    if (e instanceof RazorpayError) return json({ error: "payment_provider_error", detail: e.description }, 502);
    return json({ error: "could_not_start" }, 500);
  }
}
