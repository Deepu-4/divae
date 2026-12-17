import { json, adminClient, signedInUser } from "@/lib/billing-server";
import { rzp, razorpayKeys, verifyCheckoutSignature, RazorpayError } from "@/lib/razorpay";
import { syncTopup } from "@/lib/billing-sync";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await signedInUser(req);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const db = adminClient();
  if (!db || !razorpayKeys()) return json({ error: "payments_not_configured" }, 503);

  let paymentId = "", orderId = "", sig = "";
  try {
    const b = (await req.json()) as Record<string, unknown>;
    paymentId = String(b.razorpay_payment_id || "");
    orderId = String(b.razorpay_order_id || "");
    sig = String(b.razorpay_signature || "");
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  if (!verifyCheckoutSignature(orderId, paymentId, sig)) return json({ error: "bad_signature" }, 400);

  const { data: attempt } = await db.from("checkout_attempts").select("user_id, kind").eq("razorpay_id", orderId).maybeSingle();
  if (!attempt || attempt.user_id !== user.id || attempt.kind !== "topup") return json({ error: "not_found" }, 404);

  try {
    const payment = await rzp("GET", `/payments/${paymentId}`);
    const result = await syncTopup(db, payment);
    return json({ result });
  } catch (e) {
    if (e instanceof RazorpayError) return json({ error: "payment_provider_error" }, 502);
    return json({ error: "could_not_verify" }, 500);
  }
}
