import { json, adminClient, signedInUser } from "@/lib/billing-server";
import { razorpayKeys, cancelSubscription, RazorpayError } from "@/lib/razorpay";

export const runtime = "nodejs";

/** Cancel renewal. Access continues until the end of the period already paid for. Nothing is refunded automatically. */
export async function POST(req: Request) {
  const user = await signedInUser(req);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const db = adminClient();
  if (!db || !razorpayKeys()) return json({ error: "payments_not_configured" }, 503);

  const { data: row } = await db.from("plans").select("*").eq("user_id", user.id).maybeSingle();
  if (!row?.razorpay_subscription_id || !row.access_until || new Date(row.access_until) <= new Date()) {
    return json({ error: "no_active_plan" }, 409);
  }
  try {
    if (row.pending_subscription_id) {
      await cancelSubscription(row.pending_subscription_id, false);
      await db.rpc("set_pending_change", { p_user: user.id, p_sub_id: null, p_plan_code: null, p_start_at: null });
    }
    await cancelSubscription(row.razorpay_subscription_id, true);
    await db.rpc("mark_subscription_status", {
      p_user: user.id,
      p_sub_id: row.razorpay_subscription_id,
      p_status: row.sub_status === "active" || !row.sub_status ? "active" : row.sub_status,
      p_cancel_at_cycle_end: true,
    });
    return json({ ok: true, accessUntil: row.access_until });
  } catch (e) {
    if (e instanceof RazorpayError) return json({ error: "payment_provider_error" }, 502);
    return json({ error: "could_not_cancel" }, 500);
  }
}
