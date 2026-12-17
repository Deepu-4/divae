import { describe, it, expect, beforeEach, vi } from "vitest";
import { createHmac } from "crypto";
import { syncSubscription, syncTopup } from "../lib/billing-sync";
import { verifyCheckoutSignature, verifyWebhookSignature } from "../lib/razorpay";

// A tiny stand-in for the database client: tables are arrays, rpc calls are recorded.
function fakeDb(tables: Record<string, any[]>) {
  const rpcs: { name: string; args: any }[] = [];
  const db: any = {
    rpcs,
    rpc: async (name: string, args: any) => {
      rpcs.push({ name, args });
      return { data: name === "record_subscription_charge" || name === "grant_topup_credits" ? true : null, error: null };
    },
    from: (t: string) => {
      let rows = [...(tables[t] || [])];
      const q: any = {
        select: () => q,
        eq: (c: string, v: any) => ((rows = rows.filter((r) => r[c] === v)), q),
        gt: (c: string, v: any) => ((rows = rows.filter((r) => r[c] > v)), q),
        gte: (c: string, v: any) => ((rows = rows.filter((r) => r[c] >= v)), q),
        order: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        single: async () => ({ data: rows[0] ?? null, error: null }),
        then: (res: any) => res({ data: rows, error: null }),
      };
      return q;
    },
  };
  return db;
}

const cancelled: string[] = [];
beforeEach(() => {
  cancelled.length = 0;
  process.env.RAZORPAY_KEY_ID = "rzp_test_x";
  process.env.RAZORPAY_KEY_SECRET = "secret";
  process.env.RAZORPAY_WEBHOOK_SECRET = "whsec";
  vi.stubGlobal("fetch", async (url: string, init: any) => {
    const m = /subscriptions\/([^/]+)\/cancel/.exec(url);
    if (m) cancelled.push(`${m[1]}:${JSON.parse(init.body).cancel_at_cycle_end}`);
    return new Response("{}", { status: 200 });
  });
});

const catalog = [{ code: "standard", razorpay_plan_id: "plan_std", price_paise: 34900 }];
const sub = { id: "sub_new", plan_id: "plan_std", status: "active", current_start: 1000, current_end: 2000 };
const pay = { id: "pay_1", status: "captured", amount: 34900, method: "upi" };

describe("signatures", () => {
  it("accepts the right checkout signature and rejects a wrong one", () => {
    const good = createHmac("sha256", "secret").update("pay_1|sub_1").digest("hex");
    expect(verifyCheckoutSignature("pay_1", "sub_1", good)).toBe(true);
    expect(verifyCheckoutSignature("pay_1", "sub_2", good)).toBe(false);
    expect(verifyCheckoutSignature("pay_1", "sub_1", "")).toBe(false);
  });
  it("checks the webhook signature on the raw body", () => {
    const body = '{"event":"x"}';
    const good = createHmac("sha256", "whsec").update(body).digest("hex");
    expect(verifyWebhookSignature(body, good)).toBe(true);
    expect(verifyWebhookSignature(body + " ", good)).toBe(false);
    expect(verifyWebhookSignature(body, "nope")).toBe(false);
  });
  it("refuses everything when the secret is missing", () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "";
    expect(verifyWebhookSignature("{}", createHmac("sha256", "").update("{}").digest("hex"))).toBe(false);
  });
});

describe("subscription payments", () => {
  const attempt = { razorpay_id: "sub_new", created_at: "2026-01-01", kind: "subscription", user_id: "u1", plan_code: "standard", mode: "new", replaces_sub_id: null };

  it("a captured payment of the full price activates the plan, using Razorpay's own numbers", async () => {
    const db = fakeDb({ checkout_attempts: [attempt], billing_plans: catalog, plans: [{ user_id: "u1" }] });
    expect(await syncSubscription(db, sub, pay)).toBe("applied");
    const call = db.rpcs.find((r: any) => r.name === "record_subscription_charge");
    expect(call.args).toMatchObject({ p_user: "u1", p_plan_code: "standard", p_payment_id: "pay_1", p_amount: 34900 });
    expect(call.args.p_period_end).toBe(new Date(2000 * 1000).toISOString());
  });

  it("a small verification payment does not activate anything", async () => {
    const db = fakeDb({ checkout_attempts: [attempt], billing_plans: catalog, plans: [{ user_id: "u1" }] });
    expect(await syncSubscription(db, sub, { ...pay, amount: 500 })).toBe("waiting");
    expect(db.rpcs.length).toBe(0);
  });

  it("a payment that is not captured does not activate anything", async () => {
    const db = fakeDb({ checkout_attempts: [attempt], billing_plans: catalog, plans: [{ user_id: "u1" }] });
    expect(await syncSubscription(db, sub, { ...pay, status: "authorized" })).toBe("waiting");
    expect(db.rpcs.length).toBe(0);
  });

  it("a subscription we never started is ignored", async () => {
    const db = fakeDb({ checkout_attempts: [], billing_plans: catalog, plans: [] });
    expect(await syncSubscription(db, sub, pay)).toBe("ignored");
    expect(db.rpcs.length).toBe(0);
  });

  it("a Razorpay plan that is not the plan we sold is ignored", async () => {
    const db = fakeDb({ checkout_attempts: [attempt], billing_plans: catalog, plans: [{ user_id: "u1" }] });
    expect(await syncSubscription(db, { ...sub, plan_id: "plan_other" }, pay)).toBe("ignored");
    expect(db.rpcs.length).toBe(0);
  });

  it("an upgrade-now ends the old subscription only after the new payment is recorded", async () => {
    const db = fakeDb({
      checkout_attempts: [{ ...attempt, mode: "now", replaces_sub_id: "sub_old" }],
      billing_plans: catalog,
      plans: [{ user_id: "u1", razorpay_subscription_id: "sub_old" }],
    });
    await syncSubscription(db, sub, pay);
    expect(db.rpcs[0].name).toBe("record_subscription_charge");
    expect(cancelled).toEqual(["sub_old:0"]);
  });

  it("an unpaid upgrade never cancels the old subscription", async () => {
    const db = fakeDb({
      checkout_attempts: [{ ...attempt, mode: "now", replaces_sub_id: "sub_old" }],
      billing_plans: catalog,
      plans: [{ user_id: "u1", razorpay_subscription_id: "sub_old" }],
    });
    await syncSubscription(db, { ...sub, status: "created" }, null);
    expect(cancelled).toEqual([]);
  });

  it("a change at renewal is stored, and the old plan ends at the end of its period", async () => {
    const db = fakeDb({
      checkout_attempts: [{ ...attempt, mode: "renewal", replaces_sub_id: "sub_old" }],
      billing_plans: catalog,
      plans: [{ user_id: "u1", razorpay_subscription_id: "sub_old" }],
    });
    const r = await syncSubscription(db, { ...sub, status: "authenticated", start_at: 3000 }, { ...pay, amount: 500 });
    expect(r).toBe("applied");
    expect(db.rpcs.map((x: any) => x.name)).toEqual(["set_pending_change"]);
    expect(cancelled).toEqual(["sub_old:1"]);
  });

  it("a charge from a subscription that was already replaced is not applied and is stopped", async () => {
    const db = fakeDb({
      checkout_attempts: [attempt, { razorpay_id: "sub_newer", created_at: "2026-02-01", kind: "subscription", user_id: "u1", plan_code: "standard", mode: "now" }],
      billing_plans: catalog,
      plans: [{ user_id: "u1", razorpay_subscription_id: "sub_newer" }],
    });
    expect(await syncSubscription(db, sub, pay)).toBe("ignored");
    expect(db.rpcs.length).toBe(0);
    expect(cancelled).toEqual(["sub_new:0"]);
  });

  it("a failed renewal is recorded on the current subscription only", async () => {
    const db = fakeDb({ checkout_attempts: [attempt], billing_plans: catalog, plans: [{ user_id: "u1", razorpay_subscription_id: "sub_new" }] });
    await syncSubscription(db, { ...sub, status: "halted" }, null);
    expect(db.rpcs[0]).toMatchObject({ name: "mark_subscription_status", args: { p_status: "halted" } });
  });
});

describe("top-ups", () => {
  const order = { razorpay_id: "order_1", created_at: "2026-01-01", kind: "topup", user_id: "u1", pack_code: "p1" };
  const packs = [{ code: "p1", price_paise: 5000 }];
  const p = { id: "pay_t", status: "captured", amount: 5000, order_id: "order_1", method: "upi" };

  it("adds credits only when the amount paid is the pack price", async () => {
    const ok = fakeDb({ checkout_attempts: [order], credit_packs: packs });
    expect(await syncTopup(ok, p)).toBe("applied");
    const bad = fakeDb({ checkout_attempts: [order], credit_packs: packs });
    expect(await syncTopup(bad, { ...p, amount: 100 })).toBe("ignored");
    expect(bad.rpcs.length).toBe(0);
  });
  it("ignores payments that are not captured or not ours", async () => {
    const db = fakeDb({ checkout_attempts: [order], credit_packs: packs });
    expect(await syncTopup(db, { ...p, status: "failed" })).toBe("ignored");
    expect(await syncTopup(db, { ...p, order_id: "order_x" })).toBe("ignored");
    expect(db.rpcs.length).toBe(0);
  });
});
