-- connect_v48_session_notes.sql
-- #282 (owner 22 Dec 2026): Connect SESSION NOTES — a written summary after the
-- session, for chat, audio and video. Words spoken in a call are turned into
-- text while it happens; the audio itself is never kept.
-- ⛔ NOT RUN YET — owner OKs, then run ONCE in the Supabase SQL editor BEFORE
-- the web code that uses it is deployed. Safe to re-run.
--
-- Rules (src/lib/connect/sessionNotes.ts, notesPricing.ts):
--   • BOTH people must turn notes on (each sets only their own yes, via the API)
--   • transcript + summary are seen only by that user and that companion, in the app;
--     never mailed, never shown to Imotara staff
--   • the user pays the real cost (speech-to-text + summary writing) × 1.5,
--     taken from the same balance, all of it to the platform (companion earnings unchanged)
--   • the user can delete the summary and the call transcript

begin;

-- ── 1. per-session notes state ──────────────────────────────────────────────
alter table public.connect_sessions
  add column if not exists notes_user_ok      boolean not null default false,
  add column if not exists notes_companion_ok boolean not null default false,
  add column if not exists notes_status       text    not null default 'off',
  add column if not exists notes_speech_seconds numeric(10,1) not null default 0,
  add column if not exists notes_charge       numeric(10,2),
  add column if not exists notes_credit_used  numeric(10,2) not null default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'connect_sessions_notes_status_valid') then
    alter table public.connect_sessions
      add constraint connect_sessions_notes_status_valid
      check (notes_status in ('off', 'working', 'ready', 'failed', 'empty', 'deleted'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'connect_sessions_notes_amounts_nonneg') then
    alter table public.connect_sessions
      add constraint connect_sessions_notes_amounts_nonneg
      check (notes_speech_seconds >= 0 and notes_credit_used >= 0
         and (notes_charge is null or notes_charge >= 0));
  end if;
end $$;

-- ── 2. only the server may change the notes columns ─────────────────────────
-- A separate trigger (v47's lock function is left exactly as it is).
create or replace function public.connect_sessions_lock_notes_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (select rolbypassrls from pg_roles where rolname = current_user) then
    return new;
  end if;
  if new.notes_user_ok        is distinct from old.notes_user_ok
     or new.notes_companion_ok   is distinct from old.notes_companion_ok
     or new.notes_status         is distinct from old.notes_status
     or new.notes_speech_seconds is distinct from old.notes_speech_seconds
     or new.notes_charge         is distinct from old.notes_charge
     or new.notes_credit_used    is distinct from old.notes_credit_used then
    raise exception 'session notes can only be changed via the service-role API';
  end if;
  return new;
end;
$$;

do $$ begin
  if not exists (select 1 from pg_trigger
                  where tgrelid = 'public.connect_sessions'::regclass
                    and tgname = 'trg_connect_sessions_lock_notes_columns') then
    create trigger trg_connect_sessions_lock_notes_columns
      before update on public.connect_sessions
      for each row execute function public.connect_sessions_lock_notes_columns();
  end if;
end $$;

-- ── 3. words spoken in a call, as text (server only) ────────────────────────
create table if not exists public.connect_session_speech (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.connect_sessions(id) on delete cascade,
  speaker     text not null check (speaker in ('user', 'companion')),
  lang        text,
  text        text not null check (char_length(text) <= 4000),
  seconds     numeric(6,1) not null default 0 check (seconds >= 0),
  created_at  timestamptz not null default now()
);
create index if not exists connect_session_speech_session_idx
  on public.connect_session_speech (session_id, created_at);
alter table public.connect_session_speech enable row level security;
revoke all on public.connect_session_speech from public, anon, authenticated;
grant select, insert, update, delete on public.connect_session_speech to service_role;
grant usage on sequence public.connect_session_speech_id_seq to service_role;

-- ── 4. the summary (server only; one row per session) ───────────────────────
create table if not exists public.connect_session_summaries (
  session_id        uuid primary key references public.connect_sessions(id) on delete cascade,
  summary_user      text not null,
  summary_companion text not null,
  user_lang         text,
  companion_lang    text,
  safety_flag       boolean not null default false,
  model             text,
  input_tokens      integer not null default 0,
  output_tokens     integer not null default 0,
  cost_usd          numeric(10,5) not null default 0,
  created_at        timestamptz not null default now()
);
alter table public.connect_session_summaries enable row level security;
revoke all on public.connect_session_summaries from public, anon, authenticated;
grant select, insert, update, delete on public.connect_session_summaries to service_role;

-- ── 5. the balance also counts what notes used ──────────────────────────────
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
      (select sum(coalesce(s.credit_minutes_used, s.minutes_used) + coalesce(s.notes_credit_used, 0))
         from connect_sessions s
        where s.user_id       = p_user_id
          and s.consultant_id = p_consultant_id
          and s.status in ('completed', 'active')),
      0);
$$;
revoke execute on function public.get_session_balance(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.get_session_balance(uuid, uuid) to service_role;

-- ── 5b. what the person actually bought (22 Dec E2E: the tax invoice said
--        "8.08 min" — the internal unit — for 5 video-call minutes) ──────────
alter table public.connect_recharges
  add column if not exists bought_mode    text,
  add column if not exists bought_minutes integer;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'connect_recharges_bought_valid') then
    alter table public.connect_recharges
      add constraint connect_recharges_bought_valid
      check ((bought_mode is null or bought_mode in ('chat', 'audio', 'video'))
         and (bought_minutes is null or bought_minutes between 1 and 1000));
  end if;
end $$;

-- ── 6. admin-editable notes pricing (read by the server only) ───────────────
-- speech-to-text USD per minute of speech · summary model USD per 1M tokens
insert into public.app_settings (key, value, updated_at)
values ('connect_notes_pricing',
        '{"sttUsdPerMin":0.0045,"inputUsdPer1M":2,"outputUsdPer1M":8,"fxMarkup":1.0413,"multiplier":1.5}'::jsonb,
        now())
on conflict (key) do nothing;

commit;

-- ── Proving it (run after) ───────────────────────────────────────────────────
-- select count(*) from information_schema.columns
--  where table_name = 'connect_sessions' and column_name like 'notes_%';           -- 6
-- select to_regclass('public.connect_session_speech'), to_regclass('public.connect_session_summaries');
-- select tgname from pg_trigger where tgname = 'trg_connect_sessions_lock_notes_columns';  -- 1 row
-- select position('notes_credit_used' in prosrc) > 0 from pg_proc where proname = 'get_session_balance'; -- true
-- select value from public.app_settings where key = 'connect_notes_pricing';
-- select count(*) from information_schema.columns
--  where table_name = 'connect_recharges' and column_name in ('bought_mode','bought_minutes');  -- 2
