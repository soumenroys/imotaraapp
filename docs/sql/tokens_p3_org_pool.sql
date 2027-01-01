-- Run in Supabase SQL Editor (Dashboard → SQL Editor → New query) — ONLY with the owner's OK.
-- #361 tokens, Phase 3 step 22 (01 Jan 2027): THE ORGANISATION TOKEN POOL.
--
-- Plan J14 + owner 1 Jan ("nothing unlimited"):
--   · every active organisation gets 500 tokens per seat a month into ONE pool (admin can change 500);
--   · unused tokens roll over (the pool is a running sum, nothing is taken back at month end);
--   · an organisation that starts mid-month, or buys more seats mid-month, gets a pro-rata share
--     for the days left in that month (India time);
--   · members get the paid 12 free chat replies a day (step 19); past those, a reply is paid
--     personal free/gift/converted tokens FIRST → the organisation pool → the person's own bought tokens;
--   · paid extras (stars, mindset, voice, notes) stay personal tokens only, as built in steps 18–20.
--
-- What changes in existing things: the two chat-charge functions from step 18 are REPLACED with the same
-- names and arguments (no route change). With an empty pool — every organisation until the monthly job
-- runs with the tokens switch on — they behave exactly as today. Everything else is ADDITIVE.
-- ⛔ Closed to the public key: RLS on, no policies; functions granted to service_role only.
-- Undo: run docs/sql/tokens_p3_chat_charge.sql again (restores step 18's two functions), then
--   drop function if exists public.imotara_org_seat_of(uuid);
--   drop function if exists public.imotara_org_pool_balance(uuid);
--   drop function if exists public.imotara_org_tokens_accrue(integer,timestamptz);
--   drop function if exists public.imotara_org_token_grant(uuid,integer,text,text,jsonb);
--   drop table if exists public.org_token_ledger;

begin;

-- 1. The pool's lines. A pool balance is the SUM; nothing is ever overwritten.
create table if not exists public.org_token_ledger (
  id          bigserial primary key,
  org_id      uuid not null references public.organizations (id) on delete cascade,
  -- The member whose reply used these tokens (null on lines that add tokens).
  user_id     uuid references auth.users (id) on delete set null,
  delta       integer not null check (delta <> 0),
  -- monthly = the month's seats (and pro-rata top-ups for seats added later that month) ·
  -- topup = bought / invoiced by the organisation · gift = Imotara admin · chat_reply = used.
  reason      text not null check (reason in ('monthly','topup','gift','chat_reply')),
  ref         text check (ref is null or length(ref) between 1 and 200),
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists org_token_ledger_org_idx on public.org_token_ledger (org_id) include (delta);
create unique index if not exists org_token_ledger_once_uidx
  on public.org_token_ledger (org_id, coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), reason, ref)
  where ref is not null;

alter table public.org_token_ledger enable row level security;
revoke all on table public.org_token_ledger from public, anon, authenticated;
revoke all on sequence public.org_token_ledger_id_seq from public, anon, authenticated;

-- 2. The organisation whose seat this person holds now (active membership of an active, unexpired
--    organisation; the oldest one if, unusually, there are two). null = none.
create or replace function public.imotara_org_seat_of(p_user uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select om.org_id
    from public.org_members om
    join public.organizations o on o.id = om.org_id
   where om.user_id = p_user and om.status = 'active'
     and o.status = 'active' and (o.expires_at is null or o.expires_at > now())
   order by om.joined_at
   limit 1;
$$;

-- 3. The pool balance.
create or replace function public.imotara_org_pool_balance(p_org uuid)
returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce(sum(delta), 0)::integer from public.org_token_ledger where org_id = p_org;
$$;

-- 4. Tokens bought / invoiced by an organisation, or given by Imotara. 'granted' | 'already' | 'no_org'.
create or replace function public.imotara_org_token_grant(
  p_org uuid, p_amount integer, p_reason text, p_ref text default null, p_meta jsonb default '{}'::jsonb
) returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_ref text := nullif(btrim(coalesce(p_ref, '')), '');
begin
  if p_org is null or p_amount is null or p_amount <= 0 or p_reason not in ('topup','gift') then
    raise exception 'imotara_org_token_grant: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_org_tokens:' || p_org::text, 0));
  if not exists (select 1 from public.organizations where id = p_org) then
    return 'no_org';
  end if;
  if v_ref is not null and exists (
    select 1 from public.org_token_ledger where org_id = p_org and user_id is null and reason = p_reason and ref = v_ref
  ) then
    return 'already';
  end if;
  insert into public.org_token_ledger (org_id, delta, reason, ref, meta)
  values (p_org, p_amount, p_reason, v_ref, coalesce(p_meta, '{}'::jsonb));
  return 'granted';
end;
$$;

-- 5. The daily job (it runs every day; each organisation gets each month's tokens ONCE):
--    no grant yet this month  ⇒ per-seat × seats × (days left incl. today ÷ days in month)
--                               (= the full 500 × seats on the 1st);
--    more seats than last granted this month ⇒ the same share for the ADDED seats only.
--    Fewer seats ⇒ nothing is taken back. Safe to run many times a day (ref = month + seat count).
--    Returns one row per organisation that received tokens in this run.
create or replace function public.imotara_org_tokens_accrue(p_per_seat integer, p_now timestamptz default now())
returns table (org_id uuid, granted integer, seats integer)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_local  timestamp := p_now at time zone 'Asia/Kolkata';
  v_month  text      := to_char(v_local, 'YYYY-MM');
  v_days   integer   := extract(day from (date_trunc('month', v_local) + interval '1 month - 1 day'))::integer;
  v_left   integer   := v_days - extract(day from v_local)::integer + 1;
  o        record;
  v_prev   integer;
  v_add    integer;
  v_amt    integer;
begin
  if p_per_seat is null or p_per_seat <= 0 or p_per_seat > 100000 then
    raise exception 'imotara_org_tokens_accrue: bad arguments';
  end if;
  for o in
    select g.id, g.seats_purchased from public.organizations g
     where g.status = 'active' and g.seats_purchased > 0
       and (g.expires_at is null or g.expires_at > p_now)
     order by g.id
  loop
    perform pg_advisory_xact_lock(hashtextextended('imotara_org_tokens:' || o.id::text, 0));
    select max((l.meta->>'seats')::integer) into v_prev
      from public.org_token_ledger l
     where l.org_id = o.id and l.reason = 'monthly' and l.ref like ('month:' || v_month || ':%');
    v_add := o.seats_purchased - coalesce(v_prev, 0);
    if v_add > 0 then
      v_amt := round(p_per_seat::numeric * v_add * v_left / v_days)::integer;
      if v_amt > 0 then
        insert into public.org_token_ledger (org_id, delta, reason, ref, meta)
        values (o.id, v_amt, 'monthly', 'month:' || v_month || ':' || o.seats_purchased,
                jsonb_build_object('seats', o.seats_purchased, 'added_seats', v_add, 'per_seat', p_per_seat,
                                   'days_left', v_left, 'days_in_month', v_days))
        on conflict do nothing;
        if found then
          org_id := o.id; granted := v_amt; seats := o.seats_purchased;
          return next;
        end if;
      end if;
    end if;
  end loop;
end;
$$;

-- 6. Chat charge, step 18's two functions with the pool added (same names and arguments).
--    Spending order past the free replies: free → gift → converted → ORGANISATION POOL → bought.
--    Lock order: claim lock → the person's ledger lock → the organisation's pool lock.
create or replace function public.imotara_claim_reply_tokens(
  p_user        uuid,
  p_message_id  text,
  p_mode        text,
  p_free_limit  integer,
  p_since       timestamptz,
  p_price       integer,
  p_platform    text default null,
  p_emotion     text default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used  integer;
  v_have  integer;
  v_org   uuid;
  v_id    text := nullif(btrim(coalesce(p_message_id, '')), '');
begin
  if p_mode not in ('reply', 'fallback') or p_price is null or p_price <= 0 then
    raise exception 'imotara_claim_reply_tokens: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_claim_reply:' || p_user::text, 0));

  if v_id is not null and exists (
    select 1 from public.usage_events where user_id = p_user and message_id = v_id
  ) then
    return 'already';
  end if;

  if p_free_limit is null then
    if p_mode = 'reply' then
      insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
      values (p_user, 'chat_reply', p_emotion, p_platform, v_id);
    end if;
    return 'uncapped';
  end if;

  select count(*) into v_used
    from public.usage_events
   where user_id = p_user and created_at >= p_since and event_type = 'chat_reply';

  if v_used < p_free_limit then
    if p_mode = 'reply' then
      insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
      values (p_user, 'chat_reply', p_emotion, p_platform, v_id);
    end if;
    return 'free';
  end if;

  select coalesce(sum(delta), 0) into v_have
    from public.token_ledger
   where user_id = p_user and kind in ('free', 'gift', 'converted', 'bought');
  if v_have < p_price then
    v_org := public.imotara_org_seat_of(p_user);
    if v_org is not null then
      v_have := v_have + greatest(public.imotara_org_pool_balance(v_org), 0);
    end if;
  end if;

  if v_have >= p_price then
    return 'needs_tokens';
  end if;
  return 'limit';
end;
$$;

create or replace function public.imotara_charge_reply(
  p_user        uuid,
  p_message_id  text,
  p_mode        text,
  p_price       integer,
  p_platform    text default null,
  p_emotion     text default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     text := nullif(btrim(coalesce(p_message_id, '')), '');
  v_spent  text := 'insufficient';
  v_org    uuid;
  v_pool   integer := 0;
  v_mine   integer;
  v_left   integer;
  v_kind   text;
  v_have   integer;
  v_take   integer;
begin
  if p_mode not in ('reply', 'fallback') or p_price is null or p_price <= 0 then
    raise exception 'imotara_charge_reply: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_claim_reply:' || p_user::text, 0));

  if v_id is not null and exists (
    select 1 from public.usage_events where user_id = p_user and message_id = v_id
  ) then
    return 'already';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0));
  select coalesce(sum(delta), 0) into v_mine
    from public.token_ledger where user_id = p_user and kind in ('free', 'gift', 'converted', 'bought');
  -- A seat holder's pool is used BEFORE their own bought tokens, so it is read whenever they have a seat.
  v_org := public.imotara_org_seat_of(p_user);
  if v_org is not null then
    perform pg_advisory_xact_lock(hashtextextended('imotara_org_tokens:' || v_org::text, 0));
    v_pool := greatest(public.imotara_org_pool_balance(v_org), 0);
  end if;

  if v_mine + v_pool >= p_price then
    v_left := p_price;
    -- a) personal free → gift → converted
    foreach v_kind in array array['free', 'gift', 'converted'] loop
      exit when v_left = 0;
      select coalesce(sum(delta), 0) into v_have from public.token_ledger where user_id = p_user and kind = v_kind;
      if v_have > 0 then
        v_take := least(v_have, v_left);
        insert into public.token_ledger (user_id, delta, kind, reason, ref)
        values (p_user, -v_take, v_kind, 'chat_reply', v_id);
        v_left := v_left - v_take;
      end if;
    end loop;
    -- b) the organisation pool
    if v_left > 0 and v_pool > 0 then
      v_take := least(v_pool, v_left);
      insert into public.org_token_ledger (org_id, user_id, delta, reason, ref)
      values (v_org, p_user, -v_take, 'chat_reply', v_id);
      v_left := v_left - v_take;
    end if;
    -- c) the person's own bought tokens
    if v_left > 0 then
      select coalesce(sum(delta), 0) into v_have from public.token_ledger where user_id = p_user and kind = 'bought';
      v_take := least(greatest(v_have, 0), v_left);
      if v_take > 0 then
        insert into public.token_ledger (user_id, delta, kind, reason, ref)
        values (p_user, -v_take, 'bought', 'chat_reply', v_id);
        v_left := v_left - v_take;
      end if;
    end if;
    if v_left <> 0 then
      raise exception 'imotara_charge_reply: balance changed under the lock';   -- never expected; rolls back
    end if;
    v_spent := 'spent';
  end if;

  insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
  values (p_user,
          case when p_mode = 'reply' then 'chat_reply' else 'fallback_token' end,
          p_emotion, p_platform, v_id);
  return v_spent;
end;
$$;

-- 7. Only our server may call these.
revoke all on function public.imotara_org_seat_of(uuid) from public, anon, authenticated;
revoke all on function public.imotara_org_pool_balance(uuid) from public, anon, authenticated;
revoke all on function public.imotara_org_token_grant(uuid,integer,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.imotara_org_tokens_accrue(integer,timestamptz) from public, anon, authenticated;
revoke all on function public.imotara_claim_reply_tokens(uuid, text, text, integer, timestamptz, integer, text, text) from public, anon, authenticated;
revoke all on function public.imotara_charge_reply(uuid, text, text, integer, text, text) from public, anon, authenticated;
grant execute on function public.imotara_org_seat_of(uuid) to service_role;
grant execute on function public.imotara_org_pool_balance(uuid) to service_role;
grant execute on function public.imotara_org_token_grant(uuid,integer,text,text,jsonb) to service_role;
grant execute on function public.imotara_org_tokens_accrue(integer,timestamptz) to service_role;
grant execute on function public.imotara_claim_reply_tokens(uuid, text, text, integer, timestamptz, integer, text, text) to service_role;
grant execute on function public.imotara_charge_reply(uuid, text, text, integer, text, text) to service_role;

commit;

-- CHECK after running (expect 6 rows: prosecdef true · anon false · authenticated false · service_role true):
-- select p.proname, p.prosecdef,
--        has_function_privilege('anon', p.oid, 'execute') as anon,
--        has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
--        has_function_privilege('service_role', p.oid, 'execute') as service_role
--   from pg_proc p
--  where p.proname in ('imotara_org_seat_of','imotara_org_pool_balance','imotara_org_token_grant',
--                      'imotara_org_tokens_accrue','imotara_claim_reply_tokens','imotara_charge_reply')
--  order by 1;
