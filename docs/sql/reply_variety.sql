-- docs/sql/reply_variety.sql
-- Run in Supabase SQL editor — ⛔ ONLY with the owner's OK (#228). Until then the
-- code that uses it is OFF and, if switched on early, fails soft (no table ⇒ no record).
--
-- #228 REPLY VARIETY (owner, 3 Dec 2026: "replies feel the same on the 2nd, 3rd,
-- 4th visit — the same story, then preaching"). One row per person, holding
-- only LABELS of what the companion's recent replies used, so the next reply
-- (minutes or days later) can be steered elsewhere:
--   story  — key of a checked story told, e.g. "arjuna", "kintsugi"
--   quote  — author of a quote, e.g. "rumi"
--   opener — the reply's first three words, names removed, e.g. "that kind of"
-- Shape: {"v":1,"story":[{"k":"arjuna","at":<ms>}…],"quote":[…],"opener":[…]}
-- (src/lib/imotara/replyVariety.ts — max 20 per kind, older than 30 days dropped).
--
-- ⛔ NEVER in this table: the user's words, the reply text, names, mood.
-- ⛔ NOT user_memory: that table is loaded WHOLE into the reply prompt
--    (trap_user_memory_is_the_ai_context) — this must never reach the model raw.
--
-- 🗑️ Deleted with the person: FK to auth.users ON DELETE CASCADE ⇒ account
-- deletion (purgeUserData ends with auth deleteUser) and the nightly guest /
-- unconfirmed-account clean-up remove the row with no extra code.

begin;

create table if not exists public.reply_variety (
    user_id    uuid        primary key references auth.users(id) on delete cascade,
    record     jsonb       not null default '{"v":1,"story":[],"quote":[],"opener":[]}'::jsonb,
    updated_at timestamptz not null default now(),

    -- belt and braces: the app caps it far lower (~3 KB); this stops a runaway write.
    constraint reply_variety_record_size_chk check (pg_column_size(record) < 16384),
    constraint reply_variety_record_obj_chk  check (jsonb_typeof(record) = 'object')
);

comment on table public.reply_variety is
    'Labels of what recent replies used (story keys, quote authors, opening words) — no user text. #228. See docs/sql/reply_variety.sql.';

alter table public.reply_variety enable row level security;

drop policy if exists "service_only_reply_variety" on public.reply_variety;
create policy "service_only_reply_variety" on public.reply_variety
    for all using (false);

revoke all on public.reply_variety from public;
revoke all on public.reply_variety from anon;
revoke all on public.reply_variety from authenticated;
-- 🔴 From 30 Oct 2026 a NEW table gets no Data API grant by default — even the
-- service role is refused without this line ⇒ trap_new_supabase_tables_need_explicit_grants.
grant select, insert, update, delete on public.reply_variety to service_role;

commit;

-- ✅ After running, check (expect: rls = true; only service_role has grants):
-- select relrowsecurity as rls from pg_class where oid = 'public.reply_variety'::regclass;
-- select grantee, privilege_type from information_schema.role_table_grants
--  where table_schema = 'public' and table_name = 'reply_variety' order by 1, 2;
