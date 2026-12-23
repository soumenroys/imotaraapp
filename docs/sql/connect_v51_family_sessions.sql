-- connect_v51_family_sessions.sql — #309 family chat / audio / video, charged per minute.
-- Owner 24 Dec 2026: admin sets ONE default family rate per mode (app_settings
-- 'connect_family_prices', v49) and may set a different rate PER LINK (each pair) at
-- approval or later. No link rate ⇒ the default. The rate is locked when a call starts.
-- Needs v49 + v50. Safe to run twice.

begin;

-- 1. per-link rate (paise per minute); null = the default
alter table public.connect_family_links
  add column if not exists family_prices jsonb;   -- {"chat_paise_min":50,"audio_paise_min":150,"video_paise_min":200}

-- 2. what a family call needs: billing clock + call room (same service as Connect calls)
alter table public.connect_family_calls
  add column if not exists last_billed_at         timestamptz,
  add column if not exists call_room_id           text,
  add column if not exists call_identity_caller   text,
  add column if not exists call_identity_callee   text,
  add column if not exists ended_by               uuid references auth.users(id) on delete set null,
  add column if not exists end_reason             text;

-- one open (ringing or active) call per family pair
create unique index if not exists connect_family_calls_one_open
  on public.connect_family_calls (link_id) where status in ('ringing','active');
create index if not exists connect_family_calls_callee_open
  on public.connect_family_calls (callee_id) where status in ('ringing','active');

-- 3. family chat messages (kept like Connect session messages; server-only access)
create table if not exists public.connect_family_messages (
  id         uuid primary key default gen_random_uuid(),
  call_id    uuid not null references public.connect_family_calls(id) on delete cascade,
  sender_id  uuid references auth.users(id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists connect_family_messages_call
  on public.connect_family_messages (call_id, created_at);

alter table public.connect_family_messages enable row level security;
revoke all on public.connect_family_messages from public, anon, authenticated;
grant select, insert, update, delete on public.connect_family_messages to service_role;

commit;

-- CHECK after running (expect: rls true · client_grants null · service_role 7 privileges (Supabase default, same as connect_family_calls); 1 + 6 columns):
-- select c.relrowsecurity as rls,
--        (select string_agg(privilege_type, ',') from information_schema.role_table_grants g
--          where g.table_name = 'connect_family_messages' and g.grantee in ('anon','authenticated')) as client_grants,
--        (select count(*) from information_schema.role_table_grants g
--          where g.table_name = 'connect_family_messages' and g.grantee = 'service_role') as service_role
--   from pg_class c where c.relname = 'connect_family_messages';
-- select table_name, column_name from information_schema.columns
--  where (table_name = 'connect_family_links' and column_name = 'family_prices')
--     or (table_name = 'connect_family_calls' and column_name in
--        ('last_billed_at','call_room_id','call_identity_caller','call_identity_callee','ended_by','end_reason'));

-- ROLLBACK (run only if needed):
-- begin;
--   drop table if exists public.connect_family_messages;
--   drop index if exists public.connect_family_calls_one_open;
--   drop index if exists public.connect_family_calls_callee_open;
--   alter table public.connect_family_calls
--     drop column if exists last_billed_at, drop column if exists call_room_id,
--     drop column if exists call_identity_caller, drop column if exists call_identity_callee,
--     drop column if exists ended_by, drop column if exists end_reason;
--   alter table public.connect_family_links drop column if exists family_prices;
-- commit;
