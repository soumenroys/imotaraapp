-- Run in Supabase SQL Editor (Dashboard → SQL Editor → New query) — ONLY with the owner's OK.
-- #361 tokens, Phase 1 step 5 (31 Dec 2026): ONE ID PER MESSAGE + CHARGING THAT TWO QUICK
-- MESSAGES CAN'T BEAT. No price or limit changes — the free limit is still passed in by the
-- routes (20 today).
--
-- Why:
--   1. /api/chat-reply READ today's count, decided, and only later WROTE the usage row
--      (fire-and-forget). Two messages sent together at 19 both passed ⇒ the cap could be beaten.
--   2. The credit deduction was "read balance, write balance-1": two at once spent one credit.
--   3. When chat-reply had already charged a message and then failed, the phone/web fell back
--      to /api/respond, which charged the SAME message again.
--
-- Fix: one function that, under a per-person lock, checks "already charged for this message?",
-- counts today, and records / deducts in a single step. The routes call it with the message ID
-- the page or app sends (old apps send none ⇒ still atomic, just not de-duplicated).
--
-- Safe order: run this BEFORE the code that calls it is pushed. The code also falls back to the
-- old behaviour if this function is missing, so either order is safe.

-- 1. The message ID column (null for every older row and every other event type).
alter table public.usage_events
  add column if not exists message_id text;

-- One charge per person per message. Partial: rows without an ID are untouched.
create unique index if not exists usage_events_user_message_uidx
  on public.usage_events (user_id, message_id)
  where message_id is not null;

-- 2. The claim.
--    p_mode 'reply'    = /api/chat-reply: records a 'chat_reply' row (counted, as today).
--    p_mode 'fallback' = /api/respond: charges ONLY past the free limit (as today) and records a
--                        'fallback_token' row just so the same message is never charged twice.
--                        'fallback_token' is NOT counted by the free-limit count (that counts only
--                        'chat_reply' and 'astro_ask'), so nothing changes for anyone's free replies.
--    p_free_limit null = uncapped (paid, trial, organisation): always recorded, never charged.
-- Returns: 'already' | 'uncapped' | 'free' | 'token' | 'limit'
create or replace function public.imotara_claim_reply(
  p_user        uuid,
  p_message_id  text,
  p_mode        text,
  p_free_limit  integer,
  p_since       timestamptz,
  p_platform    text default null,
  p_emotion     text default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_units integer;
  v_left  integer;
  v_id    text := nullif(btrim(coalesce(p_message_id, '')), '');
begin
  if p_mode not in ('reply', 'fallback') then
    raise exception 'imotara_claim_reply: bad mode %', p_mode;
  end if;

  -- One person's messages are claimed one at a time (held until this call's transaction ends).
  perform pg_advisory_xact_lock(hashtextextended('imotara_claim_reply:' || p_user::text, 0));

  if v_id is not null and exists (
    select 1 from public.usage_events where user_id = p_user and message_id = v_id
  ) then
    return 'already';
  end if;

  if p_free_limit is null then
    if p_mode = 'reply' then
      insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
      values (p_user, 'chat_reply', p_emotion, p_platform, v_id);
    end if;
    return 'uncapped';
  end if;

  -- Same count as lib/astro/sharedQuota.ts: chat replies + 3 × stars answers since p_since.
  select count(*) filter (where event_type = 'chat_reply')
       + 3 * count(*) filter (where event_type = 'astro_ask')
    into v_units
    from public.usage_events
   where user_id = p_user
     and created_at >= p_since
     and event_type in ('chat_reply', 'astro_ask');

  if v_units < p_free_limit then
    if p_mode = 'reply' then
      insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
      values (p_user, 'chat_reply', p_emotion, p_platform, v_id);
    end if;
    return 'free';
  end if;

  update public.licenses
     set token_balance = token_balance - 1
   where user_id = p_user
     and token_balance > 0
  returning token_balance into v_left;

  if not found then
    return 'limit';
  end if;

  insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
  values (p_user,
          case when p_mode = 'reply' then 'chat_reply' else 'fallback_token' end,
          p_emotion, p_platform, v_id);
  return 'token';
end;
$$;

-- 🔴 Postgres lets PUBLIC run new functions by default — this one moves money: server only.
revoke all on function public.imotara_claim_reply(uuid, text, text, integer, timestamptz, text, text) from public;
revoke all on function public.imotara_claim_reply(uuid, text, text, integer, timestamptz, text, text) from anon, authenticated;
grant execute on function public.imotara_claim_reply(uuid, text, text, integer, timestamptz, text, text) to service_role;

-- 3. Checks to run right after (read-only):
--   select indexname, indexdef from pg_indexes where tablename = 'usage_events';
--   select grantee, privilege_type from information_schema.routine_privileges
--    where routine_name = 'imotara_claim_reply';      -- only service_role (and the owner)
