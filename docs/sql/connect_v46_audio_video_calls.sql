-- connect_v46_audio_video_calls.sql
-- #281 (owner 19 + 21 Dec 2026): Connect 1:1 AUDIO + VIDEO calls.
-- ⛔ NOT RUN YET — owner OKs, then run ONCE in the Supabase SQL editor BEFORE
-- the web code that uses it is deployed. Safe to re-run.
--
-- Money rules (src/lib/connect/callPricing.ts):
--   • counsellor sets separate chat / audio / video prices (per minute)
--   • audio/video platform fee default 25 %, admin 0–35 %, admin-only (hidden)
--   • call charge (calling-service cost × 1.5) is fixed at PURCHASE: every
--     purchase stores the audio + video call charge of that day
--   • one balance per counsellor, still counted in the chat minutes bought
--     (credit_minutes_used), so get_session_balance is unchanged

begin;

-- ── 1. counsellor prices per mode (public, like rate_per_min) ───────────────
alter table public.connect_consultants
  add column if not exists rate_per_min_audio numeric(10,2),
  add column if not exists rate_per_min_video numeric(10,2);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'connect_consultants_call_rates_nonneg') then
    alter table public.connect_consultants
      add constraint connect_consultants_call_rates_nonneg
      check ((rate_per_min_audio is null or rate_per_min_audio >= 0)
         and (rate_per_min_video is null or rate_per_min_video >= 0));
  end if;
end $$;

-- ── 2. audio/video platform fee (admin only, existing hidden tables) ────────
alter table public.connect_consultant_terms
  add column if not exists call_fee_rate numeric(5,4) not null default 0.25;
alter table public.connect_session_terms
  add column if not exists call_fee_rate numeric(5,4);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'connect_consultant_terms_call_fee_range') then
    alter table public.connect_consultant_terms
      add constraint connect_consultant_terms_call_fee_range
      check (call_fee_rate >= 0 and call_fee_rate <= 0.35);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'connect_session_terms_call_fee_range') then
    alter table public.connect_session_terms
      add constraint connect_session_terms_call_fee_range
      check (call_fee_rate is null or (call_fee_rate >= 0 and call_fee_rate <= 0.35));
  end if;
end $$;

-- ── 3. session mode + locked call prices ────────────────────────────────────
alter table public.connect_sessions
  add column if not exists mode                text not null default 'chat',
  add column if not exists mode_rate_per_min   numeric(10,4),
  add column if not exists call_charge_per_min numeric(10,4),
  add column if not exists call_room_id            text,
  add column if not exists call_identity_companion text,
  add column if not exists call_identity_client    text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'connect_sessions_mode_valid') then
    alter table public.connect_sessions
      add constraint connect_sessions_mode_valid check (mode in ('chat', 'audio', 'video'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'connect_sessions_call_prices_nonneg') then
    alter table public.connect_sessions
      add constraint connect_sessions_call_prices_nonneg
      check ((mode_rate_per_min is null or mode_rate_per_min >= 0)
         and (call_charge_per_min is null or call_charge_per_min >= 0));
  end if;
end $$;

-- ── 4. call charge fixed at purchase ────────────────────────────────────────
alter table public.connect_recharges
  add column if not exists call_charge_audio_per_min numeric(10,4),
  add column if not exists call_charge_video_per_min numeric(10,4);

-- ── 5. admin-editable call pricing (read by the server only) ────────────────
insert into public.app_settings (key, value, updated_at)
values ('connect_call_pricing',
        '{"videoUsdPerParticipantMin":0.004,"audioUsdPerParticipantMin":0.004,"fxMarkup":1.0413,"multiplier":1.5,"participants":2}'::jsonb,
        now())
on conflict (key) do nothing;

commit;

-- ── Proving it (run after) ───────────────────────────────────────────────────
-- select column_name from information_schema.columns
--  where table_name in ('connect_consultants','connect_sessions','connect_recharges','connect_consultant_terms','connect_session_terms')
--    and column_name in ('rate_per_min_audio','rate_per_min_video','call_fee_rate','mode','mode_rate_per_min',
--                        'call_charge_per_min','call_room_id','call_identity_companion','call_identity_client',
--                        'call_charge_audio_per_min','call_charge_video_per_min');
-- expected: 13 rows
-- select value from public.app_settings where key = 'connect_call_pricing';
