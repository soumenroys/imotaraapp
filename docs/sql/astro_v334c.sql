-- #334 round 4 (owner 26 Dec 2026, mock-up approved): KP (Krishnamurti Paddhati) as a third system next to
-- Western and Vedic. The only change: the two "system" checks also accept 'kp'. Nothing else changes —
-- no new columns, no data touched, RLS and grants as before (service_role only).
-- Constraint names are Postgres' defaults (<table>_system_check); check them on live first:
--   select conrelid::regclass, conname, pg_get_constraintdef(oid) from pg_constraint
--   where conrelid in ('public.astro_readings'::regclass, 'public.astro_asks'::regclass) and contype = 'c';
begin;
alter table public.astro_readings drop constraint if exists astro_readings_system_check;
alter table public.astro_readings add constraint astro_readings_system_check check (system in ('western', 'vedic', 'kp'));
alter table public.astro_asks drop constraint if exists astro_asks_system_check;
alter table public.astro_asks add constraint astro_asks_system_check check (system in ('western', 'vedic', 'kp'));
commit;
