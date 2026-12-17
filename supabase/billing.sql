-- =====================================================================
-- DIVAE billing: subscriptions, monthly usage, top-up credits, payments.
-- Run this ONCE in the Supabase SQL editor, AFTER schema.sql.
-- It is safe to run again. Prices and allowances live in the two small
-- tables billing_plans and credit_packs; change them there, not in code.
-- All money amounts are in paise (Rs 149 = 14900).
-- =====================================================================

-- ---------- What can be bought ----------

create table if not exists public.billing_plans (
  code text primary key,
  name text not null,
  price_paise int not null check (price_paise > 0),
  monthly_messages int not null check (monthly_messages > 0),
  daily_messages int not null check (daily_messages > 0),
  benefits text[] not null default '{}',
  -- Create the plan in the Razorpay dashboard, then paste its id (plan_xxx) here.
  razorpay_plan_id text,
  sort int not null default 0,
  active boolean not null default true
);

insert into public.billing_plans (code, name, price_paise, monthly_messages, daily_messages, benefits, sort) values
  ('basic', 'Basic', 14900, 150, 10,
    array['Personal AI companion', 'Text and voice conversations', 'Basic conversational memory'], 1),
  ('standard', 'Standard', 34900, 500, 25,
    array['Everything in Basic', 'Enhanced memory and personalization', 'Longer, deeper conversations'], 2),
  ('premium', 'Premium', 89900, 1500, 75,
    array['Everything in Standard', 'Priority conversation access', 'Advanced personalization and deeper conversations'], 3)
on conflict (code) do nothing;

-- One-time top-ups. Left EMPTY on purpose: add rows here when you decide the packs.
-- Example (do not run unless you want it):
--   insert into credit_packs (code, name, price_paise, messages, valid_days) values ('pack_a', 'Extra 50', 9900, 50, 30);
create table if not exists public.credit_packs (
  code text primary key,
  name text not null,
  price_paise int not null check (price_paise > 0),
  messages int not null check (messages > 0),
  valid_days int not null check (valid_days > 0),
  sort int not null default 0,
  active boolean not null default true
);

-- ---------- Each person's paid access (extends the existing plans row) ----------

alter table public.plans add column if not exists plan_code text references public.billing_plans(code);
alter table public.plans add column if not exists access_until timestamptz;
alter table public.plans add column if not exists period_start timestamptz;
alter table public.plans add column if not exists razorpay_subscription_id text;
alter table public.plans add column if not exists sub_status text;
alter table public.plans add column if not exists cancel_at_cycle_end boolean not null default false;
alter table public.plans add column if not exists pending_plan_code text references public.billing_plans(code);
alter table public.plans add column if not exists pending_subscription_id text;
alter table public.plans add column if not exists pending_start_at timestamptz;
alter table public.plans add column if not exists payment_issue boolean not null default false;

-- The old free "test subscription" gave anyone 200 messages a day. Remove it:
-- people who only had that go back to the normal trial rules.
update public.plans set status = 'trial', subscribed_at = null
 where status = 'subscribed' and razorpay_subscription_id is null and access_until is null;

drop function if exists public.activate_test_subscription();
drop function if exists public.cancel_subscription();

-- ---------- Usage ----------

create table if not exists public.usage_period (
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start timestamptz not null,
  used int not null default 0 check (used >= 0),
  grace_used int not null default 0 check (grace_used >= 0),
  primary key (user_id, period_start)
);

create table if not exists public.credit_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_code text,
  messages_total int not null check (messages_total > 0),
  messages_left int not null check (messages_left >= 0),
  expires_at timestamptz not null,
  razorpay_payment_id text unique,
  created_at timestamptz not null default now()
);
create index if not exists credit_grants_user_idx on public.credit_grants (user_id, expires_at);

-- ---------- Payments and receipts ----------

create sequence if not exists public.receipt_seq;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('subscription', 'topup')),
  razorpay_payment_id text not null unique,
  razorpay_order_id text,
  razorpay_subscription_id text,
  plan_code text,
  pack_code text,
  amount_paise int not null check (amount_paise >= 0),
  currency text not null default 'INR',
  status text not null default 'paid' check (status in ('paid', 'refunded')),
  method text,
  description text not null,
  receipt_no text not null unique
    default ('DIV-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0')),
  created_at timestamptz not null default now()
);
create index if not exists payments_user_idx on public.payments (user_id, created_at desc);

-- Every checkout we start. The webhook trusts THIS table (not text sent by the browser)
-- to know which person and which plan a Razorpay subscription or order belongs to.
create table if not exists public.checkout_attempts (
  razorpay_id text primary key,            -- sub_xxx or order_xxx
  kind text not null check (kind in ('subscription', 'topup')),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text,
  pack_code text,
  start_at timestamptz,                    -- set when a plan change waits for the next renewal
  mode text check (mode in ('new', 'now', 'renewal')),
  replaces_sub_id text,                    -- the older subscription to end once this one is confirmed
  created_at timestamptz not null default now()
);
create index if not exists checkout_attempts_user_idx on public.checkout_attempts (user_id, created_at desc);

-- Webhook events already handled (Razorpay may send the same event twice).
create table if not exists public.webhook_events (
  event_id text primary key,
  event text not null,
  received_at timestamptz not null default now()
);

-- ---------- Who can read what ----------

alter table public.billing_plans enable row level security;
alter table public.credit_packs enable row level security;
alter table public.usage_period enable row level security;
alter table public.credit_grants enable row level security;
alter table public.payments enable row level security;
alter table public.checkout_attempts enable row level security;
alter table public.webhook_events enable row level security;

drop policy if exists billing_plans_read on public.billing_plans;
create policy billing_plans_read on public.billing_plans for select to authenticated using (active);
drop policy if exists credit_packs_read on public.credit_packs;
create policy credit_packs_read on public.credit_packs for select to authenticated using (active);
drop policy if exists usage_period_own on public.usage_period;
create policy usage_period_own on public.usage_period for select to authenticated using (user_id = auth.uid());
drop policy if exists credit_grants_own on public.credit_grants;
create policy credit_grants_own on public.credit_grants for select to authenticated using (user_id = auth.uid());
drop policy if exists payments_own on public.payments;
create policy payments_own on public.payments for select to authenticated using (user_id = auth.uid());
-- checkout_attempts and webhook_events: no policy, so only the server (service role) can touch them.

-- ---------- The plan rules (single source of truth) ----------
-- Trial: 7 days, 30 messages a day, no monthly cap.
-- Subscriber: a monthly allowance (per billing period, no rollover) plus a daily
-- fair-use limit. Top-up credits are used only after the monthly allowance.
-- Voice and text replies count the same. Safety replies never count.
-- When a limit is reached she gets up to 3 more replies to close the chat warmly
-- (3 a day after the daily limit; 3 per billing period after the monthly one).

create or replace function public._plan_snapshot(p_uid uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plans%rowtype;
  v_cfg public.billing_plans%rowtype;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_used_today int := 0;
  v_trial_end timestamptz;
  v_state text;
  v_daily int := 0;
  v_monthly int;
  v_m_used int := 0;
  v_grace_used int := 0;
  v_credits int := 0;
  v_credit_exp timestamptz;
  v_pool int;
  v_remaining int;
  v_allowed boolean := false;
  v_wrap boolean := false;
  v_reason text;
  v_entitled boolean := false;
  v_grace int := 3;
  v_sub_status text;
begin
  insert into public.plans (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into v_plan from public.plans where user_id = p_uid;

  select u.used into v_used_today from public.usage_daily u where u.user_id = p_uid and u.day = v_today;
  v_used_today := coalesce(v_used_today, 0);
  v_trial_end := v_plan.trial_started_at + make_interval(days => 7);

  if v_plan.plan_code is not null and v_plan.access_until is not null and v_plan.access_until > now() then
    select * into v_cfg from public.billing_plans where code = v_plan.plan_code;
    if found then
      v_entitled := true;
      v_state := 'subscribed';
      v_daily := v_cfg.daily_messages;
      v_monthly := v_cfg.monthly_messages;
      select up.used, up.grace_used into v_m_used, v_grace_used
        from public.usage_period up where up.user_id = p_uid and up.period_start = v_plan.period_start;
      v_m_used := coalesce(v_m_used, 0);
      v_grace_used := coalesce(v_grace_used, 0);
      select coalesce(sum(g.messages_left), 0), min(g.expires_at) into v_credits, v_credit_exp
        from public.credit_grants g where g.user_id = p_uid and g.messages_left > 0 and g.expires_at > now();
    end if;
  end if;

  if not v_entitled then
    if v_plan.plan_code is not null then
      v_state := 'cancelled';
    elsif now() < v_trial_end then
      v_state := 'trial'; v_daily := 30;
    else
      v_state := 'trial_ended';
    end if;
  end if;

  v_sub_status := v_plan.sub_status;
  if v_plan.plan_code is not null and not v_entitled then v_sub_status := 'expired'; end if;

  if v_entitled then
    v_pool := greatest(v_monthly - v_m_used, 0) + v_credits;
  else
    v_pool := 1000000000;
  end if;

  v_remaining := least(greatest(v_daily - v_used_today, 0), v_pool);

  if v_daily = 0 then
    v_allowed := false;
    v_reason := case when v_state = 'cancelled' then 'cancelled' else 'trial_ended' end;
  elsif v_pool > 0 and v_used_today < v_daily + v_grace then
    v_allowed := true;
    v_wrap := v_used_today >= v_daily;
  elsif v_pool <= 0 and v_grace_used < v_grace and v_used_today < v_daily + v_grace then
    v_allowed := true; v_wrap := true;
  else
    v_allowed := false;
    v_reason := case when v_pool <= 0 then 'monthly_limit' else 'daily_limit' end;
  end if;

  return jsonb_build_object(
    'state', v_state,
    'sub_status', v_sub_status,
    'plan_code', case when v_entitled then v_plan.plan_code else null end,
    'plan_name', case when v_entitled then v_cfg.name else null end,
    'price_paise', case when v_entitled then v_cfg.price_paise else null end,
    'trial_ends_at', v_trial_end,
    'daily_limit', v_daily,
    'used_today', v_used_today,
    'monthly_limit', case when v_entitled then v_monthly else null end,
    'monthly_used', case when v_entitled then v_m_used else null end,
    'monthly_remaining', case when v_entitled then greatest(v_monthly - v_m_used, 0) else null end,
    'credits_remaining', v_credits,
    'credits_expire_at', v_credit_exp,
    'period_start', case when v_entitled then v_plan.period_start else null end,
    'period_end', v_plan.access_until,
    'cancel_at_cycle_end', v_plan.cancel_at_cycle_end,
    'pending_plan_code', v_plan.pending_plan_code,
    'pending_start_at', v_plan.pending_start_at,
    'payment_issue', v_plan.payment_issue,
    'remaining', v_remaining,
    'grace', v_grace,
    'allowed', v_allowed,
    'wrap_up', v_wrap,
    'block_reason', v_reason,
    'grace_used', v_grace_used
  );
end;
$$;

create or replace function public.get_plan_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  return public._plan_snapshot(auth.uid()) - 'grace_used';
end;
$$;

-- Counts one reply. Called by the app server AFTER a reply was produced,
-- so a failed reply never costs a message.
create or replace function public.consume_message()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_snap jsonb;
  v_plan public.plans%rowtype;
  v_pool_left int;
  v_gid uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  insert into public.plans (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_plan from public.plans where user_id = v_uid for update;

  v_snap := public._plan_snapshot(v_uid);
  if not (v_snap ->> 'allowed')::boolean then
    return (v_snap - 'grace_used') || jsonb_build_object('allowed', false, 'remaining', 0);
  end if;

  insert into public.usage_daily (user_id, day, used) values (v_uid, v_today, 0)
    on conflict (user_id, day) do nothing;
  update public.usage_daily set used = used + 1 where user_id = v_uid and day = v_today;

  if v_snap ->> 'state' = 'subscribed' then
    insert into public.usage_period (user_id, period_start, used, grace_used)
      values (v_uid, v_plan.period_start, 0, 0)
      on conflict (user_id, period_start) do nothing;

    v_pool_left := coalesce((v_snap ->> 'monthly_remaining')::int, 0) + coalesce((v_snap ->> 'credits_remaining')::int, 0);
    if v_pool_left <= 0 then
      -- closing the chat after the monthly allowance: counted separately, 3 per period
      update public.usage_period set grace_used = grace_used + 1
        where user_id = v_uid and period_start = v_plan.period_start;
    elsif coalesce((v_snap ->> 'monthly_remaining')::int, 0) > 0 then
      update public.usage_period set used = used + 1
        where user_id = v_uid and period_start = v_plan.period_start;
    else
      select g.id into v_gid from public.credit_grants g
        where g.user_id = v_uid and g.messages_left > 0 and g.expires_at > now()
        order by g.expires_at asc limit 1 for update;
      update public.credit_grants set messages_left = messages_left - 1 where id = v_gid;
    end if;
  end if;

  return (public._plan_snapshot(v_uid) - 'grace_used') || jsonb_build_object('allowed', true);
end;
$$;

-- ---------- Server-only writers (called by the payment webhook / verify code) ----------

-- A subscription charge succeeded. Idempotent: the same Razorpay payment id is only applied once.
create or replace function public.record_subscription_charge(
  p_user uuid, p_sub_id text, p_plan_code text, p_payment_id text, p_order_id text,
  p_amount int, p_method text, p_period_start timestamptz, p_period_end timestamptz
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted int;
  v_name text;
begin
  select name into v_name from public.billing_plans where code = p_plan_code;
  if v_name is null then
    raise exception 'unknown_plan';
  end if;

  insert into public.plans (user_id) values (p_user) on conflict (user_id) do nothing;
  perform 1 from public.plans where user_id = p_user for update;

  insert into public.payments (user_id, kind, razorpay_payment_id, razorpay_order_id, razorpay_subscription_id,
                               plan_code, amount_paise, method, description)
  values (p_user, 'subscription', p_payment_id, p_order_id, p_sub_id, p_plan_code, p_amount, p_method,
          v_name || ' plan, monthly subscription')
  on conflict (razorpay_payment_id) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return false;
  end if;

  update public.plans set
      plan_code = p_plan_code,
      razorpay_subscription_id = p_sub_id,
      period_start = p_period_start,
      access_until = p_period_end,
      sub_status = 'active',
      payment_issue = false,
      status = 'subscribed',
      subscribed_at = coalesce(subscribed_at, now()),
      cancelled_at = null,
      pending_plan_code = case when pending_subscription_id = p_sub_id then null else pending_plan_code end,
      pending_start_at = case when pending_subscription_id = p_sub_id then null else pending_start_at end,
      pending_subscription_id = case when pending_subscription_id = p_sub_id then null else pending_subscription_id end,
      cancel_at_cycle_end = false
    where user_id = p_user;
  return true;
end;
$$;

-- Subscription status changes (pending, halted, cancelled, completed...).
-- Only the person's CURRENT subscription changes their access state.
create or replace function public.mark_subscription_status(
  p_user uuid, p_sub_id text, p_status text, p_cancel_at_cycle_end boolean
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.plans set
      sub_status = p_status,
      payment_issue = p_status in ('pending', 'halted'),
      cancel_at_cycle_end = coalesce(p_cancel_at_cycle_end, cancel_at_cycle_end),
      cancelled_at = case when p_status in ('cancelled', 'completed') then coalesce(cancelled_at, now()) else cancelled_at end
    where user_id = p_user and razorpay_subscription_id = p_sub_id;
end;
$$;

-- A plan change that waits for the next renewal.
create or replace function public.set_pending_change(
  p_user uuid, p_sub_id text, p_plan_code text, p_start_at timestamptz
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.plans set pending_plan_code = p_plan_code, pending_subscription_id = p_sub_id, pending_start_at = p_start_at
    where user_id = p_user;
end;
$$;

-- A top-up was paid. Idempotent per Razorpay payment id.
create or replace function public.grant_topup_credits(
  p_user uuid, p_payment_id text, p_order_id text, p_pack_code text, p_amount int, p_method text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pack public.credit_packs%rowtype;
  v_inserted int;
begin
  select * into v_pack from public.credit_packs where code = p_pack_code;
  if not found then
    raise exception 'unknown_pack';
  end if;

  insert into public.payments (user_id, kind, razorpay_payment_id, razorpay_order_id, pack_code, amount_paise, method, description)
  values (p_user, 'topup', p_payment_id, p_order_id, p_pack_code, p_amount, p_method,
          v_pack.name || ' (one-time, ' || v_pack.messages || ' messages)')
  on conflict (razorpay_payment_id) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return false;
  end if;

  insert into public.credit_grants (user_id, pack_code, messages_total, messages_left, expires_at, razorpay_payment_id)
  values (p_user, p_pack_code, v_pack.messages, v_pack.messages, now() + make_interval(days => v_pack.valid_days), p_payment_id);
  return true;
end;
$$;

-- ---------- Who may call what ----------

revoke all on function public._plan_snapshot(uuid) from public, anon, authenticated;
revoke all on function public.get_plan_status() from public, anon;
revoke all on function public.consume_message() from public, anon;
revoke all on function public.record_subscription_charge(uuid, text, text, text, text, int, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.mark_subscription_status(uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.set_pending_change(uuid, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.grant_topup_credits(uuid, text, text, text, int, text) from public, anon, authenticated;

grant execute on function public.get_plan_status() to authenticated;
grant execute on function public.consume_message() to authenticated;
grant execute on function public.record_subscription_charge(uuid, text, text, text, text, int, text, timestamptz, timestamptz) to service_role;
grant execute on function public.mark_subscription_status(uuid, text, text, boolean) to service_role;
grant execute on function public.set_pending_change(uuid, text, text, timestamptz) to service_role;
grant execute on function public.grant_topup_credits(uuid, text, text, text, int, text) to service_role;
