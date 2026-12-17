import { json, adminClient, signedInUser } from "@/lib/billing-server";
import { rzp, razorpayKeys, verifyCheckoutSignature, RazorpayError } from "@/lib/razorpay";
import { syncSubscription } from "@/lib/billing-sync";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Called by the browser right after Razorpay checkout says "done".
 * The browser's word is NOT trusted: we check the signature, then ask Razorpay directly what happened.
 * The same logic runs again from the webhook, and applying a payment twice is impossible.
 */
export async function POST(req: Request) {
  const user = await signedInUser(req);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const db = adminClient();
  if (!db || !razorpayKeys()) return json({ error: "payments_not_configured" }, 503);

  let paymentId = "", subId = "", sig = "";
  try {
    const b = (await req.json()) as Record<string, unknown>;
    paymentId = String(b.razorpay_payment_id || "");
    subId = String(b.razorpay_subscription_id || "");
    sig = String(b.razorpay_signature || "");
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  if (!verifyCheckoutSignature(paymentId, subId, sig)) return json({ error: "bad_signature" }, 400);

  // The subscription must be one WE started for THIS person.
  const { data: attempt } = await db.from("checkout_attempts").select("user_id, kind").eq("razorpay_id", subId).maybeSingle();
  if (!attempt || attempt.user_id !== user.id || attempt.kind !== "subscription") return json({ error: "not_found" }, 404);

  try {
    const [sub, payment] = await Promise.all([
      rzp("GET", `/subscriptions/${subId}`),
      rzp("GET", `/payments/${paymentId}`),
    ]);
    const result = await syncSubscription(db, sub, payment);
    return json({ result, status: sub.status });
  } catch (e) {
    if (e instanceof RazorpayError) return json({ error: "payment_provider_error" }, 502);
    return json({ error: "could_not_verify" }, 500);
  }
}
