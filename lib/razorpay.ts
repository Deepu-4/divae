// Server-only helpers for talking to Razorpay. No extra packages: plain fetch + Node crypto.
// Secrets are read from environment variables (set in Vercel), never from code.
import { createHmac, timingSafeEqual } from "crypto";

const API = "https://api.razorpay.com/v1";

export function razorpayKeys() {
  const id = process.env.RAZORPAY_KEY_ID || "";
  const secret = process.env.RAZORPAY_KEY_SECRET || "";
  return id && secret ? { id, secret } : null;
}

export function webhookSecret() {
  return process.env.RAZORPAY_WEBHOOK_SECRET || "";
}

export class RazorpayError extends Error {
  constructor(public status: number, public description: string) {
    super(description);
  }
}

export async function rzp<T = any>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const keys = razorpayKeys();
  if (!keys) throw new RazorpayError(503, "payments_not_configured");
  const res = await fetch(API + path, {
    method,
    headers: {
      Authorization: "Basic " + Buffer.from(`${keys.id}:${keys.secret}`).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!res.ok) throw new RazorpayError(res.status, data?.error?.description || `Razorpay error ${res.status}`);
  return data as T;
}

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

export function hmacHex(secret: string, message: string | Buffer): string {
  return createHmac("sha256", secret).update(message).digest("hex");
}

/** Checkout success signature: HMAC(key secret, "<payment_id>|<subscription_or_order_id>"). */
export function verifyCheckoutSignature(first: string, second: string, signature: string): boolean {
  const keys = razorpayKeys();
  if (!keys || !first || !second || !signature) return false;
  return safeEqualHex(hmacHex(keys.secret, `${first}|${second}`), signature);
}

/** Webhook signature: HMAC(webhook secret, RAW request body). */
export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = webhookSecret();
  if (!secret || !signature) return false;
  return safeEqualHex(hmacHex(secret, rawBody), signature);
}

/** Cancel a subscription. "Already cancelled / completed" counts as success. */
export async function cancelSubscription(subId: string, atCycleEnd: boolean): Promise<boolean> {
  try {
    await rzp("POST", `/subscriptions/${subId}/cancel`, { cancel_at_cycle_end: atCycleEnd ? 1 : 0 });
    return true;
  } catch (e) {
    if (e instanceof RazorpayError && e.status === 400 && /cancel|complet|expire|state/i.test(e.description)) return true;
    throw e;
  }
}
