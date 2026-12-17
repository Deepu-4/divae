// Checks the billing rules in supabase/schema.sql + supabase/billing.sql on a throw-away
// in-memory Postgres. Run:  npm i --no-save @electric-sql/pglite && node scripts/db-test.mjs
import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import assert from "assert/strict";

const db = new PGlite();
await db.exec(`
create schema if not exists auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create role anon; create role authenticated; create role service_role;
`);
await db.exec(fs.readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
await db.exec(fs.readFileSync(new URL("../supabase/billing.sql", import.meta.url), "utf8"));

let n = 0;
const ok = (name) => console.log(`  ok ${++n} ${name}`);
const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const newUser = async () => (await one("insert into auth.users (email) values ('a@b.c') returning id")).id;
const as = (uid) => db.exec(`select set_config('app.uid', '${uid}', false)`);
const status = async () => (await one("select public.get_plan_status() as s")).s;
const consume = async () => (await one("select public.consume_message() as s")).s;
const DAY = 86400000;
const iso = (ms) => new Date(Date.now() + ms).toISOString();
const charge = async (u, sub, plan, pay, start = -DAY, end = 29 * DAY) =>
  (await one("select public.record_subscription_charge($1,$2,$3,$4,null,$5,'upi',$6,$7) as r", [u, sub, plan, pay, 14900, iso(start), iso(end)])).r;

// 1. trial
let u = await newUser(); await as(u);
let s = await status();
assert.equal(s.state, "trial"); assert.equal(s.daily_limit, 30); assert.equal(s.allowed, true); assert.equal(s.monthly_limit, null);
ok("a new person gets the 7-day trial, 30 a day");

// 2. paid plan limits come from the plan table
assert.equal(await charge(u, "sub_1", "basic", "pay_1"), true);
s = await status();
assert.equal(s.state, "subscribed"); assert.equal(s.plan_code, "basic");
assert.equal(s.monthly_limit, 150); assert.equal(s.daily_limit, 10); assert.equal(s.price_paise, 14900);
ok("a payment activates Basic: 150 a month, 10 a day");

// 3. same payment twice is ignored
assert.equal(await charge(u, "sub_1", "basic", "pay_1"), false);
assert.equal((await one("select count(*)::int c from payments")).c, 1);
ok("the same payment id is never applied twice");

// 4. daily limit: 10 normal + 3 closing replies, then blocked
for (let i = 0; i < 10; i++) assert.equal((await consume()).allowed, true);
s = await status();
assert.equal(s.used_today, 10); assert.equal(s.remaining, 0); assert.equal(s.wrap_up, true);
for (let i = 0; i < 3; i++) assert.equal((await consume()).allowed, true);
assert.equal((await consume()).allowed, false);
s = await status();
assert.equal(s.allowed, false); assert.equal(s.block_reason, "daily_limit");
assert.equal(s.monthly_used, 13);
ok("daily limit: 10 + 3 closing replies, then stops");

// 5. monthly allowance is the main limit
u = await newUser(); await as(u); await charge(u, "sub_2", "basic", "pay_2");
const ps = (await one("select period_start from plans where user_id=$1", [u])).period_start;
await db.query("insert into usage_period (user_id, period_start, used) values ($1,$2,150)", [u, ps]);
s = await status();
assert.equal(s.monthly_remaining, 0); assert.equal(s.remaining, 0); assert.equal(s.wrap_up, true);
for (let i = 0; i < 3; i++) assert.equal((await consume()).allowed, true);
assert.equal((await consume()).allowed, false);
s = await status();
assert.equal(s.block_reason, "monthly_limit"); assert.equal(s.monthly_used, 150);
ok("monthly limit: 3 closing replies, never more than 150 counted, then stops");

// 6. top-up credits are used after the monthly allowance, and expire
await db.query("insert into credit_packs (code,name,price_paise,messages,valid_days) values ('p1','Extra 5',5000,5,30)");
assert.equal((await one("select public.grant_topup_credits($1,'pay_t1','order_1','p1',5000,'upi') as r", [u])).r, true);
assert.equal((await one("select public.grant_topup_credits($1,'pay_t1','order_1','p1',5000,'upi') as r", [u])).r, false);
s = await status();
assert.equal(s.credits_remaining, 5); assert.equal(s.allowed, true); assert.equal(s.remaining, 5);
await consume(); s = await status();
assert.equal(s.credits_remaining, 4); assert.equal(s.monthly_used, 150);
ok("top-up credits work after the monthly allowance, and a repeated payment adds them once");
await db.query("update credit_grants set expires_at = now() - interval '1 day' where user_id=$1", [u]);
s = await status();
assert.equal(s.credits_remaining, 0);
ok("expired credits are not counted");

// 7. renewal: a new period starts with a fresh allowance
const used0 = (await status()).monthly_used;
assert.equal(await charge(u, "sub_2", "basic", "pay_3", 0, 30 * DAY), true);
s = await status();
assert.equal(s.monthly_used, 0); assert.ok(used0 > 0);
ok("renewal resets the monthly allowance (no rollover)");

// 8. cancel at the end of the period keeps access until then
await db.query("select public.mark_subscription_status($1,'sub_2','active',true)", [u]);
s = await status();
assert.equal(s.cancel_at_cycle_end, true); assert.equal(s.state, "subscribed");
await db.query("update plans set access_until = now() - interval '1 hour' where user_id=$1", [u]);
s = await status();
assert.equal(s.state, "cancelled"); assert.equal(s.sub_status, "expired"); assert.equal(s.allowed, false); assert.equal(s.block_reason, "cancelled");
ok("cancelling keeps access until the paid period ends, then it stops");

// 9. payment problems are flagged but access follows what was paid for
u = await newUser(); await as(u); await charge(u, "sub_3", "standard", "pay_4");
await db.query("select public.mark_subscription_status($1,'sub_3','pending',null)", [u]);
s = await status();
assert.equal(s.payment_issue, true); assert.equal(s.state, "subscribed");
await db.query("select public.mark_subscription_status($1,'sub_OTHER','halted',null)", [u]);
assert.equal((await status()).sub_status, "pending");
ok("a payment problem is flagged; events for other subscriptions are ignored");

// 10. plan change waits for renewal
await db.query("select public.set_pending_change($1,'sub_4','premium',$2)", [u, iso(20 * DAY)]);
s = await status();
assert.equal(s.pending_plan_code, "premium"); assert.equal(s.plan_code, "standard");
await charge(u, "sub_4", "premium", "pay_5", 20 * DAY, 50 * DAY);
s = await status();
assert.equal(s.pending_plan_code, null);
ok("a plan change is stored, and applied when the new plan's first payment arrives");

// 11. people cannot write billing data or call the server-only functions
await db.exec("set role authenticated");
for (const sql of [
  "update plans set access_until = now() + interval '1 year'",
  "insert into payments (user_id,kind,razorpay_payment_id,amount_paise,description) values (gen_random_uuid(),'topup','x',1,'x')",
  "select public.record_subscription_charge(gen_random_uuid(),'s','basic','p',null,1,'upi',now(),now())",
  "select public.grant_topup_credits(gen_random_uuid(),'p','o','p1',1,'upi')",
  "select * from checkout_attempts",
]) {
  await assert.rejects(db.exec(sql), /permission denied|row-level security|violates/i, sql);
}
await db.exec("reset role");
ok("signed-in people cannot change plans, payments or credits themselves");

// 12. old free test subscription is gone
await assert.rejects(db.exec("select public.activate_test_subscription()"), /does not exist/);
ok("the free test subscription no longer exists");

console.log(`\n${n} billing checks passed`);
