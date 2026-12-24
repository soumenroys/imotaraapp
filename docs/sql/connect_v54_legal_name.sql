-- connect_v54 — real name for verification, separate from the name people see.
-- Owner 24 Dec 2026: every Connect sign-up (doctor, companion, family member)
-- gives the full name as on their ID; display_name stays the PUBLIC name and
-- may be a nickname. legal_name is read by the admin only.
--
-- Run BEFORE setting NEXT_PUBLIC_CONNECT_LEGAL_NAME=on.
-- Safe to re-run. Nothing else changes: anon/authenticated already have NO
-- select on connect_consultants (connect_consultants_column_disclosure_fix.sql),
-- and every public route lists its columns explicitly without legal_name
-- (guarded by src/__tests__/connect/legalNameIsAdminOnly.test.ts).

alter table public.connect_consultants
  add column if not exists legal_name text;

alter table public.connect_consultants
  drop constraint if exists connect_consultants_legal_name_chk;
alter table public.connect_consultants
  add constraint connect_consultants_legal_name_chk
  check (legal_name is null or char_length(btrim(legal_name)) between 2 and 100);

comment on column public.connect_consultants.legal_name is
  'Full name as on the ID document, for Imotara admin verification only. NEVER shown to users; display_name is the public name (may be a nickname).';
