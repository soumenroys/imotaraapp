-- #361 Phase 3 step 18 (1 Jan 2027): CHAT REPLIES PAST THE FREE ONES COST TOKENS, CHARGED AFTER THE REPLY.
--
-- Builds on docs/sql/tokens_p1_claim_reply.sql (usage_events.message_id) and tokens_p2_ledger.sql.
-- ADDITIVE: two new functions; no table change. Used only with the tokens switch on
-- (lib/imotara/chatCharge.ts); with it off, imotara_claim_reply (Phase 1) runs exactly as before.
--
-- 1. imotara_claim_reply_tokens — BEFORE the reply, one locked step:
--      already    — this message was counted before (a retry / the fallback route)
--      uncapped   — no daily limit for this person (paid, trial, organisation, crisis): recorded
--      free       — within today's free replies: recorded
--      needs_tokens — past the free replies, and the person holds at least p_price personal tokens:
--                   NOT recorded yet — the reply is made, then imotara_charge_reply charges it
--      limit      — past the free replies and not enough tokens: nothing recorded (old "limit" answer)
--    Only CHAT replies count toward the free ones now (a stars answer is paid in tokens, step 19).
--    Fallback mode records nothing for free/uncapped (as before: the chat route already did).
--
-- 2. imotara_charge_reply — AFTER the reply arrived: takes p_price tokens (free → gift → converted →
--    bought; never family or organisation money) once per message, and writes the usage_events row
--    every other job reads (J10). Returns 'spent' | 'insufficient' | 'already'. 'insufficient' means
--    the tokens went in the moments between (another message) — the reply is not taken back, the
--    usage row is still written so the day's count is right.
--
-- ⛔ service_role only. Lock order everywhere: claim lock, then the ledger's per-person lock.

create or replace function public.imotara_claim_reply_tokens(
  p_user        uuid,
  p_message_id  text,
  p_mode        text,
  p_free_limit  integer,
  p_since       timestamptz,
  p_price       integer,
  p_platform    text default null,
  p_emotion     text default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used  integer;
  v_have  integer;
  v_id    text := nullif(btrim(coalesce(p_message_id, '')), '');
begin
  if p_mode not in ('reply', 'fallback') or p_price is null or p_price <= 0 then
    raise exception 'imotara_claim_reply_tokens: bad arguments';
  end if;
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

  select count(*) into v_used
    from public.usage_events
   where user_id = p_user and created_at >= p_since and event_type = 'chat_reply';

  if v_used < p_free_limit then
    if p_mode = 'reply' then
      insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
      values (p_user, 'chat_reply', p_emotion, p_platform, v_id);
    end if;
    return 'free';
  end if;

  select coalesce(sum(delta), 0) into v_have
    from public.token_ledger
   where user_id = p_user and kind in ('free', 'gift', 'converted', 'bought');

  if v_have >= p_price then
    return 'needs_tokens';
  end if;
  return 'limit';
end;
$$;

create or replace function public.imotara_charge_reply(
  p_user        uuid,
  p_message_id  text,
  p_mode        text,
  p_price       integer,
  p_platform    text default null,
  p_emotion     text default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     text := nullif(btrim(coalesce(p_message_id, '')), '');
  v_spent  text;
begin
  if p_mode not in ('reply', 'fallback') or p_price is null or p_price <= 0 then
    raise exception 'imotara_charge_reply: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_claim_reply:' || p_user::text, 0));

  if v_id is not null and exists (
    select 1 from public.usage_events where user_id = p_user and message_id = v_id
  ) then
    return 'already';
  end if;

  v_spent := public.imotara_token_spend(p_user, p_price, 'chat_reply', v_id, array['free', 'gift', 'converted', 'bought']);

  insert into public.usage_events (user_id, event_type, emotion, platform, message_id)
  values (p_user,
          case when p_mode = 'reply' then 'chat_reply' else 'fallback_token' end,
          p_emotion, p_platform, v_id);
  return v_spent;
end;
$$;

revoke all on function public.imotara_claim_reply_tokens(uuid, text, text, integer, timestamptz, integer, text, text) from public, anon, authenticated;
revoke all on function public.imotara_charge_reply(uuid, text, text, integer, text, text) from public, anon, authenticated;
grant execute on function public.imotara_claim_reply_tokens(uuid, text, text, integer, timestamptz, integer, text, text) to service_role;
grant execute on function public.imotara_charge_reply(uuid, text, text, integer, text, text) to service_role;
