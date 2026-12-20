-- ============================================================
-- docs/sql/tv_sign_in_codes.sql — #290 (owner 20 Dec 2026): "sign in on the TV with your phone"
-- (Netflix-style). The TV shows a QR + a short code; the person, signed in on their phone at
-- imotara.com/tv, approves it; the TV's polling then receives a one-time sign-in token.
--
--   POST /api/tv/code     → new row (device_code kept ONLY as a SHA-256 hash), 10 minutes
--   POST /api/tv/approve  → signed-in, non-guest person sets approved_user_id
--   POST /api/tv/token    → TV polls; first poll after approval consumes the row (once)
--
-- Service role only: RLS on, no policies, nothing granted to anon/authenticated.
-- Run in Supabase SQL Editor.
-- ============================================================

create table if not exists public.tv_sign_in_codes (
  id                uuid        primary key default gen_random_uuid(),
  device_code_hash  text        not null unique,          -- SHA-256 of the TV's secret
  user_code         text        not null unique,          -- e.g. KQ7M-4XPD, shown on the TV
  created_at        timestamptz not null default now(),
  expires_at        timestamptz not null,
  approved_user_id  uuid        references auth.users(id) on delete cascade,
  approved_at       timestamptz,
  consumed_at       timestamptz                           -- token handed to the TV (single use)
);

create index if not exists tv_sign_in_codes_expires_idx on public.tv_sign_in_codes (expires_at);

alter table public.tv_sign_in_codes enable row level security;

revoke all on table public.tv_sign_in_codes from public, anon, authenticated;
grant select, insert, update, delete on table public.tv_sign_in_codes to service_role;
