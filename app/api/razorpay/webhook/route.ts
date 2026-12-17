import { adminClient } from "@/lib/billing-server";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { syncSubscription, syncTopup } from "@/lib/billing-sync";

export const runtime = "nodejs";
export const maxDuration = 30;

const reply = (status: number, body: string) => new Response(body, { status });

/**
 * Razorpay calls this when something happens (payment taken, renewal, failure, cancellation).
 * 1) the signature is checked against the RAW body, 2) repeated deliveries are ignored,
 * 3) any error returns a non-200 so Razorpay retries later.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  if (!verifyWebhookSignature(raw, signature)) return reply(400, "bad signature");

  const db = adminClient();
  if (!db) return reply(500, "not configured");

  let evt: any;
  try {
    evt = JSON.parse(raw);
  } catch {
    return reply(400, "bad body");
  }
  const eventId = req.headers.get("x-razorpay-event-id") || "";
  const name = String(evt?.event || "");

  try {
    if (eventId) {
      const { data: seen } = await db.from("webhook_events").select("event_id").eq("event_id", eventId).maybeSingle();
      if (seen) return reply(200, "duplicate");
    }

    const sub = evt?.payload?.subscription?.entity;
    const payment = evt?.payload?.payment?.entity;

    if (name.startsWith("subscription.") && sub?.id) {
      await syncSubscription(db, sub, payment ?? null);
    } else if ((name === "payment.captured" || name === "order.paid") && payment?.id) {
      await syncTopup(db, payment);
    }

    if (eventId) await db.from("webhook_events").insert({ event_id: eventId, event: name });
    return reply(200, "ok");
  } catch (e) {
    console.error("webhook failed", name, e instanceof Error ? e.message : e);
    return reply(500, "retry");
  }
}
