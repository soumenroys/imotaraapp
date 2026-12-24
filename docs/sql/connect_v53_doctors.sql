-- connect_v53_doctors.sql
-- #310 "Talk to a doctor" (owner 24 Dec 2026): doctors of any medical system
-- join Connect as role_category = 'doctor'. Verbal guidance only (no
-- prescriptions). Cross-border talk allowed as general health discussion; the
-- doctor's licence country is always shown. US + Canada not yet, on either
-- side (per-state / per-province licences).
--
-- Adds four nullable columns to connect_consultants. Existing companions are
-- untouched (all four stay NULL). connect_consultants is written only by our
-- server (service role) — anon/authenticated have no grants on it since
-- connect_consultants_column_disclosure_fix.sql — so no new grants are needed.
-- The public directory (/api/connect/consultants) shows a doctor's system,
-- registration number, licensing authority and country (registration numbers
-- are public in the councils' own registers; showing them lets users check).
-- Safe to re-run.

begin;

alter table public.connect_consultants
  add column if not exists medical_system      text,
  add column if not exists licence_number      text,
  add column if not exists licensing_authority text,
  add column if not exists licence_country     text;

-- A doctor row must carry all four; any other role must carry none.
alter table public.connect_consultants
  drop constraint if exists connect_consultants_doctor_fields_chk;
alter table public.connect_consultants
  add constraint connect_consultants_doctor_fields_chk check (
    (role_category = 'doctor'
       and medical_system in ('allopathic','homeopathic','ayurvedic','unani','siddha','naturopathy','other')
       and length(coalesce(licence_number, ''))      between 2 and 60
       and length(coalesce(licensing_authority, '')) between 2 and 160
       and licence_country ~ '^[A-Z]{2}$'
       and licence_country not in ('US','CA'))
    or
    (role_category <> 'doctor'
       and medical_system is null and licence_number is null
       and licensing_authority is null and licence_country is null)
  );

create index if not exists idx_connect_consultants_doctor_country
  on public.connect_consultants (licence_country)
  where role_category = 'doctor';

comment on column public.connect_consultants.medical_system is
  '#310 doctors only: allopathic | homeopathic | ayurvedic | unani | siddha | naturopathy | other';
comment on column public.connect_consultants.licence_country is
  '#310 doctors only: ISO country of the licence (shown to users; US/CA not allowed)';

commit;

-- Check after running (service role):
--   select count(*) filter (where role_category = 'doctor') as doctors,
--          count(*) filter (where medical_system is not null) as with_system
--   from public.connect_consultants;   -- expect 0 / 0 until doctors sign up
