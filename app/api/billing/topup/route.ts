import { json, adminClient, signedInUser } from "@/lib/billing-server";
import { rzp, razorpayKeys, RazorpayError } from "@/lib/razorpay";

export const runtime = "nodejs";

/** Create a one-time payment order for a credit pack. Needs an active plan. Credits are added only after verified payment. */
export async function POST(req: Request) {
  const user = await signedInUser(req);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const db = adminClient();
  const keys = razorpayKeys();
  if (!db || !keys) return json({ error: "payments_not_configured" }, 503);

  let packCode = "";
  try {
    const b = (await req.json()) as { packCode?: unknown };
    packCode = typeof b.packCode === "string" ? b.packCode : "";
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const { data: pack } = await db.from("credit_packs").select("*").eq("code", packCode).eq("active", true).maybeSingle();
  if (!pack) return json({ error: "pack_not_available" }, 400);

  const { data: row } = await db.from("plans").select("plan_code, access_until").eq("user_id", user.id).maybeSingle();
  if (!row?.plan_code || !row.access_until || new Date(row.access_until) <= new Date()) {
    return json({ error: "needs_active_plan" }, 409);
  }

  try {
    const order = await rzp<{ id: string }>("POST", "/orders", {
      amount: pack.price_paise,
      currency: "INR",
      receipt: `topup_${Date.now().toString(36)}`.slice(0, 40),
      notes: { user_id: user.id, pack_code: pack.code },
    });
    const { error } = await db.from("checkout_attempts").insert({
      razorpay_id: order.id, kind: "topup", user_id: user.id, pack_code: pack.code,
    });
    if (error) return json({ error: "could_not_start" }, 500);
    return json({ orderId: order.id, amount: pack.price_paise, keyId: keys.id, packName: pack.name });
  } catch (e) {
    if (e instanceof RazorpayError) return json({ error: "payment_provider_error" }, 502);
    return json({ error: "could_not_start" }, 500);
  }
}
