-- connect_v47_lock_call_and_billing_columns.sql
-- #281 (22 Dec 2026, found in the pre-test review): v46 added call columns to
-- connect_sessions but did not add them to the column lock from v43. A
-- participant (user or companion) could therefore change them from the
-- browser with their own login, e.g. turn a chat session into a video call
-- with a ₹0 price, or reset the billing counters.
--
-- This replaces the v43 trigger function with the SAME checks plus:
--   • call columns: mode, mode_rate_per_min, call_charge_per_min,
--     call_room_id, call_identity_companion, call_identity_client
--   • billing / identity columns that only our server writes:
--     user_id, consultant_id, type, org_id, currency_code, base_rate_per_min,
--     started_at, ended_at, last_tick_at, minutes_used, credit_minutes_used,
--     translated_minutes, created_at
-- Our server (service role) still writes everything — same bypass as v43.
-- Checked 22 Dec 2026: no website or app code updates connect_sessions
-- directly (both only READ it), so nothing legitimate is blocked.
-- Safe to re-run.

begin;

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

  return new;
end;
$$;

-- the trigger itself is unchanged (v43); re-create only if missing
do $$ begin
  if not exists (select 1 from pg_trigger
                  where tgrelid = 'public.connect_sessions'::regclass
                    and tgname = 'trg_connect_sessions_lock_protected_columns') then
    create trigger trg_connect_sessions_lock_protected_columns
      before update on public.connect_sessions
      for each row execute function public.connect_sessions_lock_protected_columns();
  end if;
end $$;

-- (no GRANT/REVOKE change: a function returning TRIGGER cannot be called
--  directly, and permissions stay exactly as v43 left them)

commit;

-- ── Proving it (run after) ──────────────────────────────────────────────────
-- select tgname from pg_trigger
--  where tgrelid = 'public.connect_sessions'::regclass
--    and tgname = 'trg_connect_sessions_lock_protected_columns';      -- 1 row
-- select position('call_charge_per_min' in prosrc) > 0 as v47
--   from pg_proc where proname = 'connect_sessions_lock_protected_columns';  -- true
