-- connect_v56_payments_family_fixes.sql   (#332, owner OK 25 Dec 2026)
-- Run AFTER connect_v55_scheduled_confirmed.sql. Safe to run twice.
--
-- P7: a minute is billed only while the COMPANION is there too. Only the
--     companion's screen ping (POST .../presence) stamps companion_seen_at;
--     the user's billing tick bills nothing while it is older than 3 min and
--     ends the session after 10 min (src/lib/connect/companionPresence.ts).
--     Never stamped (older app builds) or no column ⇒ billed exactly as before.
-- P12b: a companion's earnings could be added to their wallet TWICE (two
--     settlement runs, or a run racing the first attempt, or a lost
--     "settled" write). connect_settle_earning() marks the ledger row
--     settled AND adds the money in ONE transaction, only if the row was
--     still pending — a second call finds nothing to do.
-- P11/F8: refunds of a FAMILY shared balance. connect_family_wallet_move()
--     takes money off (reason 'refund') or puts it back ('adjustment', when
--     the payment provider refused the refund) with its ledger row, in one
--     step; it never takes more than the balance. ref_id = the payment the
--     money goes back to, so each payment is refunded at most what it paid.

begin;

alter table public.connect_sessions
  add column if not exists companion_seen_at timestamptz;

create or replace function public.connect_sessions_lock_protected_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- service_role (BYPASSRLS) writes freely, exactly as in v43
  if (select rolbypassrls from pg_roles where rolname = current_user) then
    return new;
  end if;

  -- ── unchanged from v43 ──
  if new.status is distinct from old.status then
    raise exception 'status can only be changed via the service-role API';
  end if;
  if new.amount_charged is distinct from old.amount_charged then
    raise exception 'amount_charged can only be changed via the service-role API';
  end if;
  if new.platform_fee is distinct from old.platform_fee then
    raise exception 'platform_fee can only be changed via the service-role API';
  end if;
  if new.consultant_credited is distinct from old.consultant_credited then
    raise exception 'consultant_credited can only be changed via the service-role API';
  end if;
  if new.rating is distinct from old.rating and old.status <> 'completed' then
    raise exception 'rating can only be set once the session is completed';
  end if;
  if new.translation_enabled is distinct from old.translation_enabled then
    raise exception 'translation_enabled can only be changed via the service-role API';
  end if;
  if new.rate_per_min is distinct from old.rate_per_min then
    raise exception 'rate_per_min can only be changed via the service-role API';
  end if;
  if new.user_lang is distinct from old.user_lang then
    raise exception 'user_lang can only be changed via the service-role API';
  end if;
  if new.consultant_lang is distinct from old.consultant_lang then
    raise exception 'consultant_lang can only be changed via the service-role API';
  end if;

  -- ── v47: call columns (#281) ──
  if new.mode is distinct from old.mode
     or new.mode_rate_per_min is distinct from old.mode_rate_per_min
     or new.call_charge_per_min is distinct from old.call_charge_per_min
     or new.call_room_id is distinct from old.call_room_id
     or new.call_identity_companion is distinct from old.call_identity_companion
     or new.call_identity_client is distinct from old.call_identity_client then
    raise exception 'call details can only be changed via the service-role API';
  end if;

  -- ── v47: billing / identity columns ──
  if new.user_id is distinct from old.user_id
     or new.consultant_id is distinct from old.consultant_id
     or new.type is distinct from old.type
     or new.org_id is distinct from old.org_id
     or new.currency_code is distinct from old.currency_code
     or new.base_rate_per_min is distinct from old.base_rate_per_min
     or new.started_at is distinct from old.started_at
     or new.ended_at is distinct from old.ended_at
     or new.last_tick_at is distinct from old.last_tick_at
     or new.minutes_used is distinct from old.minutes_used
     or new.credit_minutes_used is distinct from old.credit_minutes_used
     or new.translated_minutes is distinct from old.translated_minutes
     or new.created_at is distinct from old.created_at then
    raise exception 'session billing details can only be changed via the service-role API';
  end if;
  -- v55 (#331): the booking itself.
  if new.confirmed_at is distinct from old.confirmed_at
     or new.scheduled_at is distinct from old.scheduled_at
     or new.scheduled_duration_min is distinct from old.scheduled_duration_min then
    raise exception 'booking details can only be changed via the service-role API';
  end if;
  -- v56 (#332 P7): "the companion is here" — only the server stamps it.
  if new.companion_seen_at is distinct from old.companion_seen_at then
    raise exception 'companion_seen_at can only be changed via the service-role API';
  end if;

  return new;
end;
$$;

-- ── P12b ────────────────────────────────────────────────────────────────────
-- Returns 'credited' (this call added the money), 'already' (settled before),
-- or 'missing' (no ledger row).
create or replace function public.connect_settle_earning(p_session_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid;
  v_amount numeric;
begin
  update connect_earnings_ledger
     set status = 'settled', settled_at = now()
   where session_id = p_session_id and status = 'pending'
  returning consultant_user_id, amount into v_uid, v_amount;

  if not found then
    if exists (select 1 from connect_earnings_ledger where session_id = p_session_id) then
      return 'already';
    end if;
    return 'missing';
  end if;

  if v_amount > 0 then
    insert into connect_wallet (user_id) values (v_uid) on conflict (user_id) do nothing;
    update connect_wallet
       set earned_amount = earned_amount + v_amount, updated_at = now()
     where user_id = v_uid;
  end if;
  return 'credited';
end;
$$;

revoke all on function public.connect_settle_earning(uuid) from public, anon, authenticated;
grant execute on function public.connect_settle_earning(uuid) to service_role;

-- ── P11 / F8 ────────────────────────────────────────────────────────────────
-- Returns the new balance, or null when the balance is too small (nothing changed).
create or replace function public.connect_family_wallet_move(
  p_link_id uuid, p_delta_paise bigint, p_reason text, p_ref text, p_user_id uuid default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_bal bigint;
begin
  if p_link_id is null or p_delta_paise is null or p_delta_paise = 0
     or p_reason not in ('refund','adjustment') or p_ref is null or length(p_ref) = 0 then
    return null;
  end if;
  if p_reason = 'refund' and p_delta_paise > 0 then return null; end if;

  update public.connect_family_wallet w
     set balance_paise = w.balance_paise + p_delta_paise, updated_at = now()
   where w.link_id = p_link_id and w.balance_paise + p_delta_paise >= 0
  returning w.balance_paise into v_bal;
  if not found then return null; end if;

  insert into public.connect_family_ledger (link_id, user_id, delta_paise, reason, ref_id)
    values (p_link_id, p_user_id, p_delta_paise, p_reason, p_ref);
  return v_bal;
end $$;

revoke execute on function public.connect_family_wallet_move(uuid, bigint, text, text, uuid) from public, anon, authenticated;
grant  execute on function public.connect_family_wallet_move(uuid, bigint, text, text, uuid) to service_role;

commit;

-- ── Proving it (run after) ──────────────────────────────────────────────────
-- select column_name from information_schema.columns
--  where table_name = 'connect_sessions' and column_name = 'companion_seen_at';  -- 1 row
-- select position('companion_seen_at' in prosrc) > 0 as v56
--   from pg_proc where proname = 'connect_sessions_lock_protected_columns';       -- true
-- select has_function_privilege('anon', 'public.connect_settle_earning(uuid)', 'execute');  -- false
-- select has_function_privilege('anon', 'public.connect_family_wallet_move(uuid,bigint,text,text,uuid)', 'execute');  -- false
