-- =====================================================================
-- DIVAE database setup
-- Run this ONCE in Supabase: SQL Editor -> New query -> paste all -> Run.
-- It is safe to run again if something goes wrong (it will not delete data).
-- =====================================================================

-- ---------- Tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  is_adult boolean not null default false,
  onboarded boolean not null default false,
  memory_enabled boolean not null default false,
  language text not null default 'en' check (language in ('en', 'hi', 'te', 'kn')),
  voice_enabled boolean not null default false,
  checkins_enabled boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  check (not onboarded or is_adult)
);

create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New chat' check (char_length(title) <= 120),
  mode text not null default 'open' check (mode in ('open', 'listen', 'understand', 'solve', 'light')),
  status text not null default 'open' check (status in ('open', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists chats_user_updated_idx on public.chats (user_id, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 8000),
  kind text not null default 'normal' check (kind in ('normal', 'safety')),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists messages_chat_created_idx on public.messages (chat_id, created_at);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id uuid references public.chats(id) on delete set null,
  content text not null check (char_length(content) between 1 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists memories_user_created_idx on public.memories (user_id, created_at desc);
create index if not exists memories_chat_idx on public.memories (chat_id);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id uuid references public.chats(id) on delete cascade,
  helped text not null check (helped in ('not_really', 'a_little', 'yes')),
  kind text check (kind in ('listened', 'helped_think', 'helped_act', 'just_chatted')),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, chat_id)
);

create table if not exists public.safety_flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id uuid references public.chats(id) on delete set null,
  concern text not null check (concern in ('self_harm', 'abuse', 'danger')),
  created_at timestamptz not null default now()
);

-- Plan and usage. Users can READ these but never write them directly;
-- only the functions further down change them (so limits cannot be bypassed).
create table if not exists public.plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'trial' check (status in ('trial', 'subscribed', 'cancelled')),
  trial_started_at timestamptz not null default now(),
  subscribed_at timestamptz,
  cancelled_at timestamptz
);

create table if not exists public.usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used int not null default 0 check (used >= 0),
  primary key (user_id, day)
);

-- ---------- Row Level Security (each person can only see their own rows) ----------

alter table public.profiles enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;
alter table public.feedback enable row level security;
alter table public.safety_flags enable row level security;
alter table public.plans enable row level security;
alter table public.usage_daily enable row level security;

-- profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = auth.uid());
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert to authenticated
  with check (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- chats
drop policy if exists chats_all_own on public.chats;
create policy chats_all_own on public.chats for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- messages (a message must belong to one of the person's own chats)
drop policy if exists messages_all_own on public.messages;
create policy messages_all_own on public.messages for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.chats c where c.id = chat_id and c.user_id = auth.uid())
  );

-- memories
drop policy if exists memories_all_own on public.memories;
create policy memories_all_own on public.memories for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- feedback
drop policy if exists feedback_select_own on public.feedback;
create policy feedback_select_own on public.feedback for select to authenticated
  using (user_id = auth.uid());
drop policy if exists feedback_insert_own on public.feedback;
create policy feedback_insert_own on public.feedback for insert to authenticated
  with check (
    user_id = auth.uid()
    and (chat_id is null or exists (select 1 from public.chats c where c.id = chat_id and c.user_id = auth.uid()))
  );
drop policy if exists feedback_update_own on public.feedback;
create policy feedback_update_own on public.feedback for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- safety_flags (can add and read their own, never change or remove)
drop policy if exists safety_select_own on public.safety_flags;
create policy safety_select_own on public.safety_flags for select to authenticated
  using (user_id = auth.uid());
drop policy if exists safety_insert_own on public.safety_flags;
create policy safety_insert_own on public.safety_flags for insert to authenticated
  with check (user_id = auth.uid());

-- plans and usage: read only
drop policy if exists plans_select_own on public.plans;
create policy plans_select_own on public.plans for select to authenticated
  using (user_id = auth.uid());
drop policy if exists usage_select_own on public.usage_daily;
create policy usage_select_own on public.usage_daily for select to authenticated
  using (user_id = auth.uid());

-- ---------- New user: create profile + trial automatically ----------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 80), left(new.raw_user_meta_data ->> 'name', 80), '')
  )
  on conflict (id) do nothing;

  insert into public.plans (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
exception when others then
  -- Never block sign-up because of a profile problem; the app creates what is missing.
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fill in anyone who signed in before this script ran.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;
insert into public.plans (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- ---------- Plan rules (single source of truth) ----------
-- Trial: 7 days, 30 messages a day. Subscriber (test mode): 200 messages a day.
-- When the daily allowance is reached, DIVAE gets 3 more replies to close the
-- conversation warmly ("never cut off mid-chat"). Safety replies never count.
-- Days reset at midnight India time. To change the numbers, edit them below
-- (in BOTH get_plan_status and consume_message) and run this script again.

create or replace function public.get_plan_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans%rowtype;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_used int;
  v_trial_end timestamptz;
  v_state text;
  v_limit int;
  v_grace int := 3;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  insert into public.plans (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_plan from public.plans where user_id = v_uid;

  select u.used into v_used from public.usage_daily u where u.user_id = v_uid and u.day = v_today;
  v_used := coalesce(v_used, 0);

  v_trial_end := v_plan.trial_started_at + make_interval(days => 7);

  if v_plan.status = 'subscribed' then
    v_state := 'subscribed'; v_limit := 200;
  elsif v_plan.status = 'cancelled' then
    v_state := 'cancelled'; v_limit := 0;
  elsif now() < v_trial_end then
    v_state := 'trial'; v_limit := 30;
  else
    v_state := 'trial_ended'; v_limit := 0;
  end if;

  return jsonb_build_object(
    'state', v_state,
    'trial_ends_at', v_trial_end,
    'daily_limit', v_limit,
    'used_today', v_used,
    'remaining', greatest(v_limit - v_used, 0),
    'grace', v_grace,
    'allowed', (v_limit > 0 and v_used < v_limit + v_grace),
    'wrap_up', (v_limit > 0 and v_used >= v_limit)
  );
end;
$$;

-- Counts one reply against today's allowance. Called by the app server AFTER a
-- reply was produced, so a failed reply never costs the person a message.
create or replace function public.consume_message()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans%rowtype;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_used int;
  v_limit int;
  v_grace int := 3;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  insert into public.plans (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_plan from public.plans where user_id = v_uid for update;

  if v_plan.status = 'subscribed' then
    v_limit := 200;
  elsif v_plan.status = 'cancelled' then
    v_limit := 0;
  elsif now() < v_plan.trial_started_at + make_interval(days => 7) then
    v_limit := 30;
  else
    v_limit := 0;
  end if;

  if v_limit = 0 then
    return jsonb_build_object('allowed', false, 'remaining', 0);
  end if;

  insert into public.usage_daily (user_id, day, used) values (v_uid, v_today, 0)
  on conflict (user_id, day) do nothing;

  select u.used into v_used from public.usage_daily u
  where u.user_id = v_uid and u.day = v_today for update;

  if v_used >= v_limit + v_grace then
    return jsonb_build_object('allowed', false, 'remaining', 0);
  end if;

  update public.usage_daily set used = used + 1 where user_id = v_uid and day = v_today;
  v_used := v_used + 1;

  return jsonb_build_object('allowed', true, 'remaining', greatest(v_limit - v_used, 0));
end;
$$;

-- TEST MODE subscription: no money is taken anywhere.
create or replace function public.activate_test_subscription()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  insert into public.plans (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  update public.plans
     set status = 'subscribed', subscribed_at = now(), cancelled_at = null
   where user_id = auth.uid();
  return public.get_plan_status();
end;
$$;

create or replace function public.cancel_subscription()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  update public.plans
     set status = 'cancelled', cancelled_at = now()
   where user_id = auth.uid() and status = 'subscribed';
  return public.get_plan_status();
end;
$$;

-- Removes the signed-in person's account and everything saved about them.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------- Who may call the functions ----------

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.get_plan_status() from public, anon;
revoke all on function public.consume_message() from public, anon;
revoke all on function public.activate_test_subscription() from public, anon;
revoke all on function public.cancel_subscription() from public, anon;
revoke all on function public.delete_my_account() from public, anon;

grant execute on function public.get_plan_status() to authenticated;
grant execute on function public.consume_message() to authenticated;
grant execute on function public.activate_test_subscription() to authenticated;
grant execute on function public.cancel_subscription() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
