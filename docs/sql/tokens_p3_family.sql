-- Run in Supabase SQL Editor (Dashboard → SQL Editor → New query) — ONLY with the owner's OK.
-- #361 tokens, Phase 3 step 21 (01 Jan 2027): FAMILY CALLS IN TOKENS.
--
-- One token balance per family link (plan D2, J13):
--   · either person buys a pack straight into the link (the purchase routes come in a later step);
--   · each line remembers WHO bought it, so on unlink the tokens go back to each buyer;
--   · calls cost 1 / 2 / 3 tokens a minute (chat / audio / video), locked when the call starts;
--   · the OLD rupee balance (connect_family_wallet) is spent FIRST and stays refundable;
--   · the server ends the call at 0 (it bills only the seconds the balance still covers).
--
-- ⛔ ADDITIVE ONLY. connect_family_wallet, connect_family_ledger and connect_family_charge stay as
--    they are; a call started while the tokens switch is OFF keeps rate_tokens_min NULL and is billed
--    by the old function exactly as today.
-- ⛔ Closed to the public key: RLS on, no policies; functions granted to service_role only.
-- Undo completely:
--   drop function if exists public.imotara_family_token_balance(uuid);
--   drop function if exists public.imotara_family_token_grant(uuid,uuid,integer,text,text,jsonb);
--   drop function if exists public.imotara_family_charge_tokens(uuid,integer);
--   drop function if exists public.imotara_family_token_refund(uuid,uuid,text);
--   drop function if exists public.imotara_family_tokens_return(uuid);
--   alter table public.connect_family_calls drop column if exists rate_tokens_min,
--     drop column if exists token_seconds, drop column if exists charged_tokens;
--   drop table if exists public.family_token_ledger;

begin;

-- 1. The link's token lines. A balance is the SUM; nothing is ever overwritten.
create table if not exists public.family_token_ledger (
  id          bigserial primary key,
  -- No foreign key on purpose: the money record outlives the link (links are never deleted,
  -- only marked 'removed', but an account deletion cascades the link row).
  link_id     uuid not null,
  -- Who bought (or was given) these tokens; spend lines say whose tokens were used.
  buyer_id    uuid references auth.users (id) on delete set null,
  delta       integer not null check (delta <> 0 or meta ? 'marker'),
  -- bought / gift = added · call = used by a call · refund = store/Razorpay refund ·
  -- unlink_return = moved back to the buyer's own balance when the link ended.
  reason      text not null check (reason in ('bought','gift','call','refund','unlink_return')),
  ref         text check (ref is null or length(ref) between 1 and 200),
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists family_token_ledger_link_idx
  on public.family_token_ledger (link_id, buyer_id) include (delta);
-- The same payment / refund / return is never applied twice (call lines repeat their call id).
create unique index if not exists family_token_ledger_once_uidx
  on public.family_token_ledger (link_id, buyer_id, reason, ref)
  where ref is not null and reason <> 'call';

alter table public.family_token_ledger enable row level security;
revoke all on table public.family_token_ledger from public, anon, authenticated;
revoke all on sequence public.family_token_ledger_id_seq from public, anon, authenticated;

-- 2. A call started in token mode carries its token rate; NULL = the old rupee-only call.
alter table public.connect_family_calls
  add column if not exists rate_tokens_min integer check (rate_tokens_min is null or rate_tokens_min > 0),
  add column if not exists token_seconds   integer not null default 0 check (token_seconds >= 0),
  add column if not exists charged_tokens  integer not null default 0 check (charged_tokens >= 0);

-- 3. The link's token balance.
create or replace function public.imotara_family_token_balance(p_link uuid)
returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce(sum(delta), 0)::integer from public.family_token_ledger where link_id = p_link;
$$;

-- 4. Add tokens to a link (a pack bought into it, or an admin gift).
--    Returns 'granted' | 'already' | 'no_link' (link missing, not accepted, or buyer not on it).
create or replace function public.imotara_family_token_grant(
  p_link   uuid,
  p_buyer  uuid,
  p_amount integer,
  p_reason text,
  p_ref    text default null,
  p_meta   jsonb default '{}'::jsonb
) returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_ref text := nullif(btrim(coalesce(p_ref, '')), '');
begin
  if p_link is null or p_buyer is null or p_amount is null or p_amount <= 0
     or p_reason not in ('bought','gift') then
    raise exception 'imotara_family_token_grant: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_family_tokens:' || p_link::text, 0));
  if not exists (select 1 from public.connect_family_links
                  where id = p_link and status = 'accepted'
                    and (elder_id = p_buyer or relative_id = p_buyer)) then
    return 'no_link';
  end if;
  if v_ref is not null and exists (
    select 1 from public.family_token_ledger
     where link_id = p_link and buyer_id = p_buyer and reason = p_reason and ref = v_ref
  ) then
    return 'already';
  end if;
  insert into public.family_token_ledger (link_id, buyer_id, delta, reason, ref, meta)
  values (p_link, p_buyer, p_amount, p_reason, v_ref, coalesce(p_meta, '{}'::jsonb));
  return 'granted';
end;
$$;

-- 5. Bill one stretch of a token-mode call: old rupees first, then the link's tokens.
--    Tokens are rounded over the WHOLE call (never per tick): owed = ceil(rate × token seconds / 60).
--    When the balance can't cover the stretch, the seconds it still covers are billed and ok = false
--    (the caller then ends the call). Tokens are taken from the buyer who added first.
create or replace function public.imotara_family_charge_tokens(
  p_call_id uuid, p_seconds integer
) returns table (ok boolean, seconds_billed integer, charged_paise bigint, charged_tokens integer,
                 balance_paise bigint, tokens_left integer)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_call   public.connect_family_calls%rowtype;
  v_bal    bigint;
  v_rs     integer := 0;        -- seconds paid in rupees
  v_cost   bigint  := 0;
  v_rem    integer;             -- seconds left for tokens
  v_have   integer;
  v_fit    integer;
  v_owed   integer;
  v_need   integer := 0;
  v_left   integer;
  v_take   integer;
  v_ok     boolean := true;
  r        record;
begin
  if p_seconds is null or p_seconds <= 0 or p_seconds > 600 then
    return query select false, 0, 0::bigint, 0, null::bigint, null::integer; return;
  end if;
  select c.* into v_call from public.connect_family_calls c where c.id = p_call_id for update;
  if not found or v_call.status <> 'active' or v_call.rate_tokens_min is null then
    return query select false, 0, 0::bigint, 0, null::bigint, null::integer; return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_family_tokens:' || v_call.link_id::text, 0));

  -- a) The old rupee balance first (stays refundable until it is used).
  select w.balance_paise into v_bal from public.connect_family_wallet w
   where w.link_id = v_call.link_id for update;
  v_bal := coalesce(v_bal, 0);
  if v_bal > 0 then
    v_rs := least(p_seconds, floor(v_bal * 60.0 / v_call.rate_paise_min)::integer);
    if v_rs > 0 then
      v_cost := ceil(v_call.rate_paise_min * v_rs / 60.0);
      update public.connect_family_wallet w
         set balance_paise = w.balance_paise - v_cost, updated_at = now()
       where w.link_id = v_call.link_id
      returning w.balance_paise into v_bal;
      insert into public.connect_family_ledger (link_id, user_id, delta_paise, reason, ref_id)
        values (v_call.link_id, v_call.caller_id, -v_cost, 'charge', p_call_id::text);
    end if;
  end if;

  -- b) The rest from the link's tokens.
  v_rem := p_seconds - v_rs;
  if v_rem > 0 then
    select coalesce(sum(l.delta), 0) into v_have from public.family_token_ledger l where l.link_id = v_call.link_id;
    v_owed := ceil(v_call.rate_tokens_min * (v_call.token_seconds + v_rem) / 60.0)::integer - v_call.charged_tokens;
    if v_owed > v_have then
      -- Only what the balance still covers, then the call ends.
      v_fit := greatest(0, least(v_rem,
                 floor((v_call.charged_tokens + greatest(v_have, 0)) * 60.0 / v_call.rate_tokens_min)::integer
                 - v_call.token_seconds));
      v_rem := v_fit;
      v_owed := greatest(0, ceil(v_call.rate_tokens_min * (v_call.token_seconds + v_rem) / 60.0)::integer
                             - v_call.charged_tokens);
      v_ok := false;
    end if;
    v_need := greatest(v_owed, 0);
    v_left := v_need;
    if v_left > 0 then
      for r in
        select l.buyer_id, sum(l.delta)::integer as have, min(l.created_at) as first_at
          from public.family_token_ledger l
         where l.link_id = v_call.link_id
         group by l.buyer_id
        having sum(l.delta) > 0
         order by min(l.created_at)
      loop
        exit when v_left = 0;
        v_take := least(r.have, v_left);
        insert into public.family_token_ledger (link_id, buyer_id, delta, reason, ref, meta)
        values (v_call.link_id, r.buyer_id, -v_take, 'call', p_call_id::text,
                jsonb_build_object('mode', v_call.mode));
        v_left := v_left - v_take;
      end loop;
    end if;
  end if;

  update public.connect_family_calls c
     set billed_seconds = c.billed_seconds + v_rs + greatest(v_rem, 0),
         charged_paise  = c.charged_paise + v_cost,
         token_seconds  = c.token_seconds + greatest(v_rem, 0),
         charged_tokens = c.charged_tokens + v_need
   where c.id = p_call_id;

  return query select v_ok, v_rs + greatest(v_rem, 0), v_cost, v_need, v_bal,
    (select coalesce(sum(l.delta), 0)::integer from public.family_token_ledger l where l.link_id = v_call.link_id);
end;
$$;

-- 6. A store / Razorpay refund of a pack bought into a link: takes back only what that payment
--    added, and never more than that buyer still has on the link.
--    Returns 'refunded' | 'already' | 'not_found'.
create or replace function public.imotara_family_token_refund(
  p_link uuid, p_buyer uuid, p_payment_ref text
) returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_ref     text := nullif(btrim(coalesce(p_payment_ref, '')), '');
  v_granted integer;
  v_mine    integer;
  v_take    integer;
begin
  if p_link is null or p_buyer is null or v_ref is null then
    raise exception 'imotara_family_token_refund: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_family_tokens:' || p_link::text, 0));
  if exists (select 1 from public.family_token_ledger
              where link_id = p_link and buyer_id = p_buyer and reason = 'refund' and ref = v_ref) then
    return 'already';
  end if;
  select coalesce(sum(delta), 0) into v_granted from public.family_token_ledger
   where link_id = p_link and buyer_id = p_buyer and reason = 'bought' and ref = v_ref;
  if v_granted <= 0 then
    return 'not_found';
  end if;
  select coalesce(sum(delta), 0) into v_mine from public.family_token_ledger
   where link_id = p_link and buyer_id = p_buyer;
  v_take := least(v_granted, greatest(v_mine, 0));
  insert into public.family_token_ledger (link_id, buyer_id, delta, reason, ref, meta)
  values (p_link, p_buyer, -v_take, 'refund', v_ref,
          case when v_take > 0
               then jsonb_build_object('granted', v_granted, 'already_used', v_granted - v_take)
               else jsonb_build_object('granted', v_granted, 'already_used', v_granted, 'marker', true) end);
  return 'refunded';
end;
$$;

-- 7. On unlink: what each buyer still has goes back to their OWN balance (token_ledger).
--    Bought tokens go back per payment (newest payment first, because calls used the oldest first),
--    with the payment's own ref, so a later store refund of that payment still finds them.
--    Gifts go back as gifts. Safe to run twice. Returns the number of tokens moved.
create or replace function public.imotara_family_tokens_return(p_link uuid)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  b        record;
  g        record;
  v_left   integer;
  v_take   integer;
  v_moved  integer := 0;
begin
  if p_link is null then
    raise exception 'imotara_family_tokens_return: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_family_tokens:' || p_link::text, 0));
  if exists (select 1 from public.connect_family_links where id = p_link and status in ('pending','accepted')) then
    return 0;   -- only for a link that has ended
  end if;
  for b in
    select l.buyer_id, sum(l.delta)::integer as have
      from public.family_token_ledger l
     where l.link_id = p_link and l.buyer_id is not null
     group by l.buyer_id
    having sum(l.delta) > 0
  loop
    v_left := b.have;
    for g in
      select l.reason, coalesce(l.ref, 'line:' || l.id::text) as ref, l.delta
        from public.family_token_ledger l
       where l.link_id = p_link and l.buyer_id = b.buyer_id and l.reason in ('bought','gift') and l.delta > 0
       order by l.created_at desc, l.id desc
    loop
      exit when v_left = 0;
      v_take := least(g.delta, v_left);
      insert into public.family_token_ledger (link_id, buyer_id, delta, reason, ref, meta)
      values (p_link, b.buyer_id, -v_take, 'unlink_return', g.ref, jsonb_build_object('as', g.reason));
      perform public.imotara_token_grant(b.buyer_id, v_take,
                case when g.reason = 'bought' then 'bought' else 'gift' end,
                'family_return', g.ref, jsonb_build_object('link', p_link));
      v_left := v_left - v_take;
      v_moved := v_moved + v_take;
    end loop;
  end loop;
  return v_moved;
end;
$$;

-- 8. Only our server may call these.
revoke all on function public.imotara_family_token_balance(uuid) from public, anon, authenticated;
revoke all on function public.imotara_family_token_grant(uuid,uuid,integer,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.imotara_family_charge_tokens(uuid,integer) from public, anon, authenticated;
revoke all on function public.imotara_family_token_refund(uuid,uuid,text) from public, anon, authenticated;
revoke all on function public.imotara_family_tokens_return(uuid) from public, anon, authenticated;
grant execute on function public.imotara_family_token_balance(uuid) to service_role;
grant execute on function public.imotara_family_token_grant(uuid,uuid,integer,text,text,jsonb) to service_role;
grant execute on function public.imotara_family_charge_tokens(uuid,integer) to service_role;
grant execute on function public.imotara_family_token_refund(uuid,uuid,text) to service_role;
grant execute on function public.imotara_family_tokens_return(uuid) to service_role;

commit;

-- CHECK after running (expect 5 rows: prosecdef true · anon false · authenticated false · service_role true):
-- select p.proname, p.prosecdef,
--        has_function_privilege('anon', p.oid, 'execute') as anon,
--        has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
--        has_function_privilege('service_role', p.oid, 'execute') as service_role
--   from pg_proc p where p.proname like 'imotara_family_%' order by 1;
