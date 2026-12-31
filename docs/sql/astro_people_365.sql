-- Your stars: saved people (owner 31 Dec 2026, layout B "Whose chart" list).
-- ONLY ADDS: "Me" stays in astro_profiles / astro_readings exactly as today, so live code keeps working.
-- Up to 9 other people per account (10 with "Me"); the limit is checked in the API.

create table if not exists public.astro_people (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  label       text not null check (char_length(label) between 1 and 40),
  birth_date  date not null,
  birth_time  time,
  time_known  boolean not null default false,
  time_mode   text check (time_mode in ('exact', 'rough', 'unknown', 'estimated')),
  time_window text check (time_window in ('latenight', 'early', 'morning', 'afternoon', 'evening', 'night')),
  place_name  text not null,
  country     text,
  lat         double precision not null check (lat between -90 and 90),
  lon         double precision not null check (lon between -180 and 180),
  tz          text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists astro_people_user on public.astro_people (user_id, created_at);

-- Readings for a saved person (same shape as astro_readings, keyed by the person).
create table if not exists public.astro_people_readings (
  person_id   uuid not null references public.astro_people(id) on delete cascade,
  period      text not null check (period in ('today', 'week', 'month')),
  period_key  text not null,
  lang        text not null,
  system      text not null check (system in ('western', 'vedic', 'kp')),
  chart_hash  text not null,
  body        text not null,
  created_at  timestamptz not null default now(),
  primary key (person_id, period, period_key, lang, system)
);

-- Questions + answers: null person_id = "Me" (all existing rows); deleting a person deletes theirs.
alter table public.astro_asks add column if not exists person_id uuid references public.astro_people(id) on delete cascade;
create index if not exists astro_asks_person_time on public.astro_asks (person_id, created_at desc) where person_id is not null;

alter table public.astro_people enable row level security;
alter table public.astro_people_readings enable row level security;
revoke all on public.astro_people from public, anon, authenticated;
revoke all on public.astro_people_readings from public, anon, authenticated;
grant select, insert, update, delete on public.astro_people to service_role;
grant select, insert, update, delete on public.astro_people_readings to service_role;
