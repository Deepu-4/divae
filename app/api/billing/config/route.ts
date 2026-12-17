import { json, adminClient } from "@/lib/billing-server";
import { razorpayKeys, webhookSecret } from "@/lib/razorpay";

export const runtime = "nodejs";

/** Tells the app whether real payments are connected. The app shows a plain notice if not; there is no fake checkout. */
export async function GET() {
  const keys = !!razorpayKeys();
  const hook = !!webhookSecret();
  const db = adminClient();
  let plansReady = false;
  if (db) {
    const { data } = await db.from("billing_plans").select("razorpay_plan_id").eq("active", true);
    plansReady = !!data && data.length > 0 && data.every((r) => !!r.razorpay_plan_id);
  }
  return json({ configured: keys && hook && !!db && plansReady, keys, webhook: hook, database: !!db, plansReady });
}
