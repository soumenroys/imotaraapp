-- #334 round 3 (owner 26 Dec 2026, mock-up approved): own language for Your stars, rough / estimated
-- birth time, and a saved history of questions + answers so a repeated question is compared with the
-- earlier answer ("on 14 Dec I said …, still holds / changed").
-- Additive only: new nullable columns + one new private table. Nothing existing changes.
-- ⛔ astro_asks is private to the person: RLS on, NO policies ⇒ only the server (service_role).
--    Never read by staff or admin tools (owner rule: real chat text is never read).
-- 🗑️ Deleted with the account (cascade) and with "Delete my birth details".

alter table public.astro_profiles add column if not exists lang text;          -- null = same as Imotara
alter table public.astro_profiles add column if not exists time_mode text
  check (time_mode in ('exact', 'rough', 'unknown', 'estimated'));              -- null = old rows (exact/unknown from time_known)
alter table public.astro_profiles add column if not exists time_window text
  check (time_window in ('latenight', 'early', 'morning', 'afternoon', 'evening', 'night'));

create table if not exists public.astro_asks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  system      text not null check (system in ('western', 'vedic')),
  lang        text not null,
  topic       text,                         -- work · money · love · family · study · home · travel · self · other
  question    text not null,
  answer      text not null
);
create index if not exists astro_asks_user_time on public.astro_asks (user_id, created_at desc);

alter table public.astro_asks enable row level security;
revoke all on public.astro_asks from public, anon, authenticated;
grant select, insert, delete on public.astro_asks to service_role;
