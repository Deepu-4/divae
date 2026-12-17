// Browser-side billing helpers: read the catalogue, talk to our own billing routes, open Razorpay checkout.
// The browser never decides whether a payment counts. It only asks the server, which asks Razorpay.
import { getSupabase } from "./supabase";
import type { BillingPlan, CreditPack, PaymentRecord } from "./types";

export const methodText = (m?: string | null) =>
  !m ? "online payment" : m === "upi" ? "UPI" : m === "card" ? "Card" : m === "netbanking" ? "Net banking" : m === "wallet" ? "Wallet" : m;

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function dateText(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

export interface BillingConfig {
  configured: boolean;
}

export async function fetchBillingConfig(): Promise<BillingConfig> {
  try {
    const res = await fetch("/api/billing/config", { cache: "no-store" });
    const b = await res.json();
    return { configured: !!b.configured };
  } catch {
    return { configured: false };
  }
}

export async function fetchCatalog(): Promise<{ plans: BillingPlan[]; packs: CreditPack[] }> {
  const sb = getSupabase();
  const [p, c] = await Promise.all([
    sb.from("billing_plans").select("code,name,price_paise,monthly_messages,daily_messages,benefits,sort").order("sort"),
    sb.from("credit_packs").select("code,name,price_paise,messages,valid_days,sort").order("sort"),
  ]);
  return { plans: (p.data || []) as BillingPlan[], packs: (c.data || []) as CreditPack[] };
}

export async function fetchPayments(): Promise<PaymentRecord[]> {
  const { data } = await getSupabase()
    .from("payments")
    .select("id,kind,amount_paise,status,method,description,receipt_no,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  return (data || []) as PaymentRecord[];
}

export async function billingPost<T = Record<string, unknown>>(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const { data: s } = await getSupabase().auth.getSession();
  const token = s.session?.access_token;
  if (!token) return { ok: false, status: 401, data: { error: "not_signed_in" } as T & { error?: string } };
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    let data: any = {};
    try {
      data = await res.json();
    } catch {
      /* ignore */
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "network" } as T & { error?: string } };
  }
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: any) => void) => void };
  }
}

function loadCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export type CheckoutOutcome =
  | { kind: "success"; response: Record<string, string> }
  | { kind: "dismissed" }
  | { kind: "failed"; description: string }
  | { kind: "unavailable" };

/** Opens Razorpay's own secure checkout window (card / UPI details are typed there, never in Divae). */
export async function openCheckout(opts: {
  keyId: string;
  subscriptionId?: string;
  orderId?: string;
  amount?: number;
  description: string;
  email?: string;
}): Promise<CheckoutOutcome> {
  const ok = await loadCheckoutScript();
  if (!ok || !window.Razorpay) return { kind: "unavailable" };
  return new Promise((resolve) => {
    let settled = false;
    const done = (o: CheckoutOutcome) => {
      if (!settled) {
        settled = true;
        resolve(o);
      }
    };
    const rz = new window.Razorpay!({
      key: opts.keyId,
      ...(opts.subscriptionId ? { subscription_id: opts.subscriptionId } : { order_id: opts.orderId, amount: opts.amount, currency: "INR" }),
      name: "Divae",
      description: opts.description,
      prefill: opts.email ? { email: opts.email } : undefined,
      theme: { color: "#5a1b55" },
      handler: (response: Record<string, string>) => done({ kind: "success", response }),
      modal: { ondismiss: () => done({ kind: "dismissed" }) },
    });
    rz.on("payment.failed", (r: any) => done({ kind: "failed", description: r?.error?.description || "The payment did not go through." }));
    rz.open();
  });
}

/** Receipt as a plain text file. */
export function downloadReceipt(p: PaymentRecord) {
  const lines = [
    "Divae - payment receipt",
    "",
    `Receipt no: ${p.receipt_no}`,
    `Date: ${dateText(p.created_at)}`,
    `For: ${p.description}`,
    `Amount paid: ${rupees(p.amount_paise)}`,
    `Paid with: ${methodText(p.method)}`,
    `Status: ${p.status === "refunded" ? "Refunded" : "Paid"}`,
    "",
    "This is a payment receipt. Questions: divaesupport@gmail.com",
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${p.receipt_no}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
