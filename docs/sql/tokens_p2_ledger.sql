-- Run in Supabase SQL Editor (Dashboard → SQL Editor → New query) — ONLY with the owner's OK.
-- #361 tokens, Phase 2 step 13 (31 Dec 2026): THE TOKEN LEDGER.
--
-- One line per token movement (+60 welcome, −6 a reply, +500 bought, refund …). A balance is the
-- SUM of a person's lines — nothing ever overwrites a number; a mistake is undone by a reverse line.
--
-- Kinds are kept apart so the rules can be right:
--   free · gift · bought · converted (old credits) · organisation · family
--   ⇒ spend free first, a refund takes back only BOUGHT tokens, gifts never become cash.
--
-- ⛔ ADDITIVE ONLY. Nothing existing is read or changed: licenses.token_balance, usage_events and
--    every route stay exactly as they are. Nothing calls these functions until the tokens switch
--    (IMOTARA_TOKENS) is built and turned on in a later step.
-- ⛔ Closed to the public key: RLS on with no policies; functions revoked from public/anon/
--    authenticated, granted to service_role only (Postgres grants EXECUTE to PUBLIC by default).
-- Undo completely:
--   drop function if exists public.imotara_token_grant(uuid,integer,text,text,text,jsonb);
--   drop function if exists public.imotara_token_spend(uuid,integer,text,text,text[]);
--   drop function if exists public.imotara_token_refund(uuid,text,text);
--   drop function if exists public.imotara_token_balances(uuid);
--   drop table if exists public.token_ledger;

-- 1. The table.
create table if not exists public.token_ledger (
  id          bigserial primary key,
  -- Account deletion keeps the line without the person (8-year anonymous record, step 16).
  user_id     uuid references auth.users (id) on delete set null,
  -- 0 only for a marker line (a refund whose tokens were all used already).
  delta       integer not null check (delta <> 0 or meta ? 'marker'),
  kind        text not null check (kind in ('free','gift','bought','converted','organisation','family')),
  reason      text not null check (reason ~ '^[a-z_]{2,40}$'),
  -- The message ID (spend) or payment ID (grant / refund). Makes every call safe to repeat.
  ref         text check (ref is null or length(ref) between 1 and 200),
  -- A correction points at the line it reverses.
  reverses    bigint references public.token_ledger (id),
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- Balances: one person's lines by kind (the only lookup on the reply path).
create index if not exists token_ledger_user_kind_idx
  on public.token_ledger (user_id, kind) include (delta);

-- The same message / payment is never applied twice for the same purpose and kind.
create unique index if not exists token_ledger_once_uidx
  on public.token_ledger (user_id, reason, ref, kind)
  where ref is not null;

alter table public.token_ledger enable row level security;   -- no policies ⇒ only service_role
revoke all on table public.token_ledger from public, anon, authenticated;
revoke all on sequence public.token_ledger_id_seq from public, anon, authenticated;

-- 2. Balances by kind (zero kinds left out).
create or replace function public.imotara_token_balances(p_user uuid)
returns table (kind text, balance integer)
language sql
stable
security definer
set search_path = public
as $$
  select l.kind, sum(l.delta)::integer
    from public.token_ledger l
   where l.user_id = p_user
   group by l.kind
  having sum(l.delta) <> 0;
$$;

-- 3. Grant. Returns 'granted' | 'already'.
create or replace function public.imotara_token_grant(
  p_user    uuid,
  p_amount  integer,
  p_kind    text,
  p_reason  text,
  p_ref     text default null,
  p_meta    jsonb default '{}'::jsonb
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref text := nullif(btrim(coalesce(p_ref, '')), '');
begin
  if p_user is null or p_amount is null or p_amount <= 0 then
    raise exception 'imotara_token_grant: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0));
  if v_ref is not null and exists (
    select 1 from public.token_ledger
     where user_id = p_user and reason = p_reason and ref = v_ref and kind = p_kind
  ) then
    return 'already';
  end if;
  insert into public.token_ledger (user_id, delta, kind, reason, ref, meta)
  values (p_user, p_amount, p_kind, p_reason, v_ref, coalesce(p_meta, '{}'::jsonb));
  return 'granted';
end;
$$;

-- 4. Spend, all or nothing, in the given order of kinds (default: free first, bought last).
--    Returns 'spent' | 'already' | 'insufficient' (nothing written).
create or replace function public.imotara_token_spend(
  p_user    uuid,
  p_amount  integer,
  p_reason  text,
  p_ref     text default null,
  p_order   text[] default array['free','gift','converted','family','organisation','bought']
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref   text := nullif(btrim(coalesce(p_ref, '')), '');
  v_left  integer := p_amount;
  v_kind  text;
  v_have  integer;
  v_take  integer;
  v_total integer;
begin
  if p_user is null or p_amount is null or p_amount <= 0 then
    raise exception 'imotara_token_spend: bad arguments';
  end if;
  -- One person's token movements happen one at a time (held until this transaction ends).
  perform pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0));

  if v_ref is not null and exists (
    select 1 from public.token_ledger where user_id = p_user and reason = p_reason and ref = v_ref
  ) then
    return 'already';
  end if;

  select coalesce(sum(delta), 0) into v_total
    from public.token_ledger
   where user_id = p_user and kind = any (p_order);
  if v_total < p_amount then
    return 'insufficient';
  end if;

  foreach v_kind in array p_order loop
    exit when v_left = 0;
    select coalesce(sum(delta), 0) into v_have
      from public.token_ledger where user_id = p_user and kind = v_kind;
    if v_have > 0 then
      v_take := least(v_have, v_left);
      insert into public.token_ledger (user_id, delta, kind, reason, ref)
      values (p_user, -v_take, v_kind, p_reason, v_ref);
      v_left := v_left - v_take;
    end if;
  end loop;
  return 'spent';
end;
$$;

-- 5. Refund a store / Razorpay payment: takes back ONLY the bought tokens that payment granted,
--    and never more than are left (anything already used is recorded in meta, not made negative).
--    Returns 'refunded' | 'already' | 'not_found'.
create or replace function public.imotara_token_refund(
  p_user        uuid,
  p_payment_ref text,
  p_reason      text default 'refund'
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref     text := nullif(btrim(coalesce(p_payment_ref, '')), '');
  v_granted integer;
  v_bought  integer;
  v_take    integer;
begin
  if p_user is null or v_ref is null then
    raise exception 'imotara_token_refund: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0));

  if exists (select 1 from public.token_ledger
              where user_id = p_user and reason = p_reason and ref = v_ref) then
    return 'already';
  end if;

  select coalesce(sum(delta), 0) into v_granted
    from public.token_ledger
   where user_id = p_user and kind = 'bought' and ref = v_ref and delta > 0;
  if v_granted = 0 then
    return 'not_found';
  end if;

  select coalesce(sum(delta), 0) into v_bought
    from public.token_ledger where user_id = p_user and kind = 'bought';
  v_take := least(v_granted, greatest(v_bought, 0));

  if v_take > 0 then
    insert into public.token_ledger (user_id, delta, kind, reason, ref, meta)
    values (p_user, -v_take, 'bought', p_reason, v_ref,
            jsonb_build_object('granted', v_granted, 'already_used', v_granted - v_take));
  else
    -- Everything was already used: a 0 marker line, so the refund is never re-run.
    insert into public.token_ledger (user_id, delta, kind, reason, ref, meta)
    values (p_user, 0, 'bought', p_reason, v_ref,
            jsonb_build_object('granted', v_granted, 'already_used', v_granted, 'marker', true));
  end if;
  return 'refunded';
end;
$$;

-- 6. Only our server may call these.
revoke all on function public.imotara_token_balances(uuid) from public, anon, authenticated;
revoke all on function public.imotara_token_grant(uuid,integer,text,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.imotara_token_spend(uuid,integer,text,text,text[]) from public, anon, authenticated;
revoke all on function public.imotara_token_refund(uuid,text,text) from public, anon, authenticated;
grant execute on function public.imotara_token_balances(uuid) to service_role;
grant execute on function public.imotara_token_grant(uuid,integer,text,text,text,jsonb) to service_role;
grant execute on function public.imotara_token_spend(uuid,integer,text,text,text[]) to service_role;
grant execute on function public.imotara_token_refund(uuid,text,text) to service_role;
