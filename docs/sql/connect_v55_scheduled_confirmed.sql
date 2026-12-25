-- connect_v55_scheduled_confirmed.sql   (#331, owner OK 25 Dec 2026)
-- Run AFTER connect_v54_legal_name.sql. Safe to run twice.
--
-- Scheduled meetings were broken: a scheduled request was cancelled after
-- 5 minutes, Accept started the session at once, and a waiting request
-- blocked the user's other sessions.
--
-- New flow (no new status value, so older apps keep working):
--   pending + confirmed_at NULL  = request waiting for the companion's answer
--   pending + confirmed_at SET   = confirmed booking, not started yet
--   active                       = started at the meeting time (billing runs)
--
-- 1. confirmed_at column (written only by the server).
-- 2. One-open-session-per-user index: pending SCHEDULED requests no longer
--    count, only active sessions and pending INSTANT requests.
-- 3. The column-lock trigger (v47) also locks confirmed_at and the booked
--    time/length, so a participant can't change them with a direct update.

begin;

alter table public.connect_sessions
  add column if not exists confirmed_at timestamptz;

drop index if exists public.uq_connect_sessions_user_active;
create unique index if not exists uq_connect_sessions_user_active
  on public.connect_sessions (user_id)
  where status = 'active' or (status = 'pending' and type = 'instant');

-- 2b. Same rule for the per-companion guard (v32): one pending INSTANT request
--     per user+companion; bookings are guarded by the overlap check and
--     uq_connect_sessions_consultant_scheduled_at (v29).
drop index if exists public.uq_connect_sessions_user_consultant_pending;
create unique index if not exists uq_connect_sessions_user_consultant_pending
  on public.connect_sessions (user_id, consultant_id)
  where status = 'pending' and type = 'instant';

-- 2c. A third guard exists on live that no repo file created
--     (connect_sessions_no_duplicate_open, user+companion, pending/active).
--     Same rule: running sessions and pending instant requests only.
drop index if exists public.connect_sessions_no_duplicate_open;
create unique index if not exists connect_sessions_no_duplicate_open
  on public.connect_sessions (user_id, consultant_id)
  where status = 'active' or (status = 'pending' and type = 'instant');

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

  return new;
end;
$$;

commit;

-- ── Proving it (run after) ──────────────────────────────────────────────────
-- select column_name from information_schema.columns
--  where table_name = 'connect_sessions' and column_name = 'confirmed_at';      -- 1 row
-- select indexdef from pg_indexes where indexname = 'uq_connect_sessions_user_active';
--   -- ... WHERE ((status = 'active') OR ((status = 'pending') AND (type = 'instant')))
-- select position('confirmed_at' in prosrc) > 0 as v55
--   from pg_proc where proname = 'connect_sessions_lock_protected_columns';     -- true
