-- #334 Astrology (owner 26 Dec 2026): birth details + cached readings.
-- ⛔ Private to the person: RLS on, NO policies ⇒ only the server (service_role) reads/writes,
--    through /api/astro/* which checks the caller. Never visible to any organisation.
-- 🗑️ Deleting the account deletes both (on delete cascade); the page also has "Delete my birth details".
-- ⚠️ New public tables need explicit grants (trap_new_supabase_tables_need_explicit_grants).

create table if not exists public.astro_profiles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  birth_date  date not null,
  birth_time  time,                       -- null when the person does not know it
  time_known  boolean not null default false,
  place_name  text not null,
  country     text,
  lat         double precision not null check (lat between -90 and 90),
  lon         double precision not null check (lon between -180 and 180),
  tz          text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.astro_readings (
  user_id     uuid not null references auth.users(id) on delete cascade,
  period      text not null check (period in ('today', 'week', 'month')),
  period_key  text not null,              -- e.g. 2026-12-26 · 2026-W52 · 2026-12
  lang        text not null,
  system      text not null check (system in ('western', 'vedic')),
  chart_hash  text not null,              -- a changed birth detail never reuses an old reading
  body        text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, period, period_key, lang, system)
);

alter table public.astro_profiles enable row level security;
alter table public.astro_readings enable row level security;

revoke all on public.astro_profiles from public, anon, authenticated;
revoke all on public.astro_readings from public, anon, authenticated;
grant select, insert, update, delete on public.astro_profiles to service_role;
grant select, insert, update, delete on public.astro_readings to service_role;
