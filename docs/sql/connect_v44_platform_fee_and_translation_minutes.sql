-- connect_v44_platform_fee_and_translation_minutes.sql
-- #261 (owner decision 15 Dec 2026). Run ONCE in the Supabase SQL editor
-- BEFORE the web code that uses it is deployed. Safe to re-run.
--
-- 1. Per-counsellor platform fee. Default 20 %; the Imotara admin sets 0–30 %
--    when approving (and may change it later — a change applies to NEW
--    sessions only). ⛔ Never visible to counsellors or users, so it lives in
--    its own admin-only table (RLS on, no policies, service_role only) —
--    connect_consultants and connect_sessions are readable by participants.
--
-- 2. Per-session snapshot of that fee, taken when the session is created —
--    same admin-only rules.
--
-- 3. Translation is paid by the user who turns it on: every translated minute
--    uses 1.1 of the minutes they bought. connect_sessions gains
--      credit_minutes_used  — bought minutes consumed (1 per minute, 1.1 translated)
--      translated_minutes   — how many of minutes_used had translation on
--    get_session_balance subtracts credit_minutes_used (old rows fall back to
--    minutes_used, which is what they consumed under the old rules).

begin;

-- ── 1. counsellor fee (admin only) ───────────────────────────────────────────
create table if not exists public.connect_consultant_terms (
  consultant_id     uuid primary key references public.connect_consultants(id) on delete cascade,
  platform_fee_rate numeric(5,4) not null default 0.20
                    check (platform_fee_rate >= 0 and platform_fee_rate <= 0.30),
  updated_at        timestamptz not null default now(),
  updated_by        text
);
alter table public.connect_consultant_terms enable row level security;
revoke all on public.connect_consultant_terms from public, anon, authenticated;
grant select, insert, update, delete on public.connect_consultant_terms to service_role;

-- ── 2. per-session fee snapshot (admin only) ─────────────────────────────────
create table if not exists public.connect_session_terms (
  session_id        uuid primary key references public.connect_sessions(id) on delete cascade,
  platform_fee_rate numeric(5,4) not null
                    check (platform_fee_rate >= 0 and platform_fee_rate <= 0.30),
  created_at        timestamptz not null default now()
);
alter table public.connect_session_terms enable row level security;
revoke all on public.connect_session_terms from public, anon, authenticated;
grant select, insert, update, delete on public.connect_session_terms to service_role;

-- ── 3. translation paid in minutes ───────────────────────────────────────────
alter table public.connect_sessions
  add column if not exists credit_minutes_used numeric(10,2),
  add column if not exists translated_minutes  numeric(10,2) not null default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'connect_sessions_credit_minutes_nonneg') then
    alter table public.connect_sessions
      add constraint connect_sessions_credit_minutes_nonneg
      check (credit_minutes_used is null or credit_minutes_used >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'connect_sessions_translated_minutes_range') then
    alter table public.connect_sessions
      add constraint connect_sessions_translated_minutes_range
      check (translated_minutes >= 0 and translated_minutes <= minutes_used);
  end if;
end $$;

create or replace function public.get_session_balance(p_user_id uuid, p_consultant_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(
      (select sum(r.minutes_credited)
         from connect_recharges r
        where r.user_id       = p_user_id
          and r.consultant_id = p_consultant_id
          and r.status        = 'completed'),
      0)
    -
    coalesce(
      (select sum(coalesce(s.credit_minutes_used, s.minutes_used))
         from connect_sessions s
        where s.user_id       = p_user_id
          and s.consultant_id = p_consultant_id
          and s.status in ('completed', 'active')),
      0);
$$;
revoke execute on function public.get_session_balance(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.get_session_balance(uuid, uuid) to service_role;

-- ── 4. F6: participants may no longer WRITE session rows directly ────────────
-- Found in the #261 review: connect_sessions_participant_update protected
-- amount_charged/platform_fee/consultant_credited/rate but NOT minutes_used
-- (nor the new credit_minutes_used) — a user holding their own JWT could
-- PATCH /rest/v1/connect_sessions?id=eq.<own session> {"minutes_used":0}
-- and get their bought minutes back. connect_sessions_user_insert let a user
-- INSERT a row with status 'active' directly, skipping the balance check.
-- No client writes this table directly (web + app checked 15 Dec 2026: every
-- write goes through the service-role API; clients only SELECT + Realtime),
-- so both write policies are removed. SELECT for participants is unchanged.
drop policy if exists "connect_sessions_participant_update" on public.connect_sessions;
drop policy if exists "connect_sessions_user_insert"        on public.connect_sessions;

-- ── 5. F4: no unbilled chat when the per-minute tick has stopped ────────────
-- Billing runs from the CLIENT's open session screen (a tick every 60 s).
-- Before: messages only needed status = 'active', so closing / blocking the
-- tick let chat continue unbilled until the orphan job (~15–25 min).
-- Now a message is accepted only while billing is alive:
--   • a tick in the last 150 s, or
--   • no tick yet AND the client has not written yet (a counsellor may greet), or
--   • no tick yet AND the client's first message is under 150 s old
--     (the first tick arrives 60 s after the screen opens).
-- The web app and the phone app insert plain messages DIRECTLY (this policy);
-- translated messages go through /api/connect/sessions/[id]/messages, which
-- applies the same rule in code (src/lib/connect/billingFresh.ts).
create or replace function public.connect_session_billing_fresh(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from connect_sessions s
     where s.id = p_session_id
       and s.status = 'active'
       and (auth.uid() = s.user_id
            or auth.uid() in (select cc.user_id from connect_consultants cc where cc.id = s.consultant_id))
       and (
             (s.last_tick_at is not null and s.last_tick_at > now() - interval '150 seconds')
          or (s.last_tick_at is null and coalesce(
                (select min(m.created_at) from connect_messages m
                  where m.session_id = s.id and m.sender_id = s.user_id),
                now()) > now() - interval '150 seconds')
       )
  );
$$;
revoke execute on function public.connect_session_billing_fresh(uuid) from public, anon;
grant  execute on function public.connect_session_billing_fresh(uuid) to authenticated, service_role;

drop policy if exists "connect_messages_participant_insert" on public.connect_messages;
create policy "connect_messages_participant_insert" on public.connect_messages
  for insert with check (
    auth.uid() = sender_id
    and public.connect_session_billing_fresh(session_id)
  );

commit;

-- Verify:
-- select relname, relrowsecurity from pg_class where relname in ('connect_consultant_terms','connect_session_terms');
-- select has_table_privilege('authenticated','public.connect_consultant_terms','select');   -- false
-- select has_table_privilege('anon','public.connect_session_terms','select');              -- false
-- select column_name from information_schema.columns where table_name='connect_sessions' and column_name in ('credit_minutes_used','translated_minutes');
-- select policyname, cmd from pg_policies where tablename='connect_sessions';   -- only the SELECT policy left
-- select pg_get_functiondef('public.get_session_balance(uuid,uuid)'::regprocedure);
