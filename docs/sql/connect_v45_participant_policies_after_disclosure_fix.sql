-- connect_v45_participant_policies_after_disclosure_fix.sql
-- Found 18 Dec 2026 by the #261 end-to-end test. NOT YET RUN — owner OK needed.
--
-- WHAT IS BROKEN (live since 16 Oct 2026)
-- connect_consultants_column_disclosure_fix.sql (16 Oct) rightly revoked SELECT on
-- connect_consultants from anon + authenticated (payout / ID details were readable).
-- But seven RLS policies on OTHER tables look the caller up in connect_consultants
-- with a plain sub-select. A policy's sub-select runs with the CALLER's privileges,
-- so for every signed-in user these policies now fail with
--   42501 permission denied for table connect_consultants
-- Measured 18 Dec with two test users: neither the client nor the counsellor can
-- read their own session row or any chat message directly. The web session page
-- (src/app/connect/session/[id]/page.tsx) and the phone app (ConnectScreen.tsx)
-- read messages directly, and the phone app inserts with .select() — so Connect
-- chat cannot load messages. Connect is hidden by default and has no approved
-- counsellors, so no real user has hit it yet.
--
-- THE FIX
-- One SECURITY DEFINER helper that returns ONLY the caller's own counsellor id(s).
-- It reveals nothing about anyone else (no columns, no other rows), so the 16 Oct
-- protection stays intact. Each policy is changed with ALTER POLICY, which keeps
-- its command and roles; only the lookup changes, the meaning is identical.
-- connect_consultants_own_update is left alone (UPDATE is revoked; profile edits
-- go through the service-role API).

begin;

create or replace function public.connect_my_consultant_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.connect_consultants where user_id = auth.uid();
$$;
revoke execute on function public.connect_my_consultant_ids() from public, anon;
grant  execute on function public.connect_my_consultant_ids() to authenticated, service_role;

-- sessions: the client, or the counsellor of that session
alter policy "connect_sessions_participant_select" on public.connect_sessions
  using ((auth.uid() = user_id)
         or (consultant_id in (select public.connect_my_consultant_ids())));

-- messages: participants of the session
alter policy "connect_messages_participant_select" on public.connect_messages
  using (exists (
    select 1 from public.connect_sessions s
     where s.id = connect_messages.session_id
       and (s.user_id = auth.uid()
            or s.consultant_id in (select public.connect_my_consultant_ids()))
  ));

-- counsellor's block list
alter policy "connect_blocks_consultant_select" on public.connect_blocks
  using (consultant_id in (select public.connect_my_consultant_ids()));
alter policy "connect_blocks_consultant_delete" on public.connect_blocks
  using (consultant_id in (select public.connect_my_consultant_ids()));
alter policy "connect_blocks_consultant_insert" on public.connect_blocks
  with check (consultant_id in (select public.connect_my_consultant_ids()));

-- counsellor's private session notes
alter policy "connect_session_notes_own_insert" on public.connect_session_notes
  with check ((consultant_user_id = auth.uid()) and exists (
    select 1 from public.connect_sessions cs
     where cs.id = connect_session_notes.session_id
       and cs.consultant_id in (select public.connect_my_consultant_ids())
  ));
alter policy "connect_session_notes_own_update" on public.connect_session_notes
  using (consultant_user_id = auth.uid())
  with check ((consultant_user_id = auth.uid()) and exists (
    select 1 from public.connect_sessions cs
     where cs.id = connect_session_notes.session_id
       and cs.consultant_id in (select public.connect_my_consultant_ids())
  ));

commit;

-- Verify (expected after running):
-- select has_function_privilege('anon','public.connect_my_consultant_ids()','execute');          -- false
-- select has_function_privilege('authenticated','public.connect_my_consultant_ids()','execute'); -- true
-- select has_table_privilege('authenticated','public.connect_consultants','select');             -- still false (16 Oct fix intact)
-- select tablename, policyname from pg_policies where schemaname='public'
--   and (coalesce(qual,'')||coalesce(with_check,'')) ilike '%connect_consultants%';             -- only connect_consultants_own_update
-- Then, as a signed-in client and counsellor: read own session + messages ⇒ 200; a stranger ⇒ [].
