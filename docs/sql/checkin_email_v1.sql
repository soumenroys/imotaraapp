-- checkin_email_v1.sql — #184 (owner, 5 Dec 2026): the next-day check-in email.
--
-- One row per signed-in person who said YES to "remind me by email" (the check-in invite
-- or the Settings switch). It is the proof of consent (when, where, which wording) and the
-- once-ever record of the email. Nothing about what anyone wrote is stored here.
--
-- ⛔ Unsubscribing is NOT kept here: the one-tap unsubscribe writes broadcast_suppressions,
--    which is global and permanent — the sender checks it before every email.
--
-- Run once in the Supabase SQL Editor. Safe to run again.

create table if not exists public.checkin_email_consents (
    user_id          uuid        primary key references auth.users(id) on delete cascade,
    email            text        not null check (email = lower(email)),
    consented        boolean     not null default true,
    source           text        not null check (source in ('invite', 'settings')),
    wording_version  text        not null,
    lang             text        not null default 'en',
    consented_at     timestamptz not null default now(),
    withdrawn_at     timestamptz,
    next_day_sent_at timestamptz,
    updated_at       timestamptz not null default now()
);

create index if not exists checkin_email_consents_due_idx
    on public.checkin_email_consents (consented, next_day_sent_at);

alter table public.checkin_email_consents enable row level security;
-- No policies: only the server (service role) reads or writes this table.

-- 🔴 From 30 Oct 2026 a new public table needs explicit grants, or the API says
--    "permission denied" (trap_new_supabase_tables_need_explicit_grants).
grant select, insert, update, delete on public.checkin_email_consents to service_role;
revoke all on public.checkin_email_consents from anon, authenticated;

comment on table public.checkin_email_consents is
    '#184 next-day check-in email: consent proof + once-ever send record. No message content.';
