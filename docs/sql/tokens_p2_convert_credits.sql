-- #361 Phase 2 step 17 (31 Dec 2026): OLD CREDITS → TOKENS, 1 FOR 1 (owner decision 4), REVERSIBLE.
--
-- Builds on docs/sql/tokens_p2_ledger.sql. ADDITIVE: three new functions; no table change.
-- Nothing calls them until Day 0 (tokens switch on, owner OK). Then:
--   - imotara_convert_all_old_credits() is run once (every account with credits), and
--   - imotara_convert_old_credits(user) runs again for anyone reached later (status read / reply) —
--     a safety net for credits bought on an old app after the bulk run.
--
-- Convert: licenses.token_balance N > 0 ⇒ one 'converted' ledger line +N (reason old_credits), and the
--          old balance set to 0 — in ONE locked step, so nothing is counted twice. A later top-up of old
--          credits (old app) is converted by the next call as a NEW line (ref = old_credits:<n>).
-- Reverse (rollback, switch off): whatever is still unspent of the converted tokens goes back to
--          licenses.token_balance, and a matching −N ledger line is written. Spent tokens stay spent.
--
-- ⛔ service_role only. Every write takes the same per-person lock as the ledger.

create or replace function public.imotara_convert_old_credits(p_user uuid) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old   integer;
  v_n     integer;
begin
  if p_user is null then
    raise exception 'imotara_convert_old_credits: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0));
  select coalesce(token_balance, 0) into v_old from public.licenses where user_id = p_user for update;
  if v_old is null or v_old <= 0 then
    return 0;
  end if;
  select count(*) into v_n from public.token_ledger
   where user_id = p_user and kind = 'converted' and reason = 'old_credits';
  insert into public.token_ledger (user_id, delta, kind, reason, ref, meta)
  values (p_user, v_old, 'converted', 'old_credits', 'old_credits:' || (v_n + 1), jsonb_build_object('credits', v_old));
  update public.licenses set token_balance = 0 where user_id = p_user;
  return v_old;
end;
$$;

-- All accounts with old credits, one locked step each. Returns how many accounts and how many credits.
create or replace function public.imotara_convert_all_old_credits()
returns table (accounts integer, credits bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_got integer;
begin
  accounts := 0;
  credits := 0;
  for r in select user_id from public.licenses where coalesce(token_balance, 0) > 0 loop
    v_got := public.imotara_convert_old_credits(r.user_id);
    if v_got > 0 then
      accounts := accounts + 1;
      credits := credits + v_got;
    end if;
  end loop;
  return next;
end;
$$;

-- Rollback for one account: the unspent converted tokens go back to old credits. Returns how many.
create or replace function public.imotara_unconvert_old_credits(p_user uuid) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_left integer;
begin
  if p_user is null then
    raise exception 'imotara_unconvert_old_credits: bad arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0));
  select coalesce(sum(delta), 0) into v_left from public.token_ledger
   where user_id = p_user and kind = 'converted';
  if v_left <= 0 then
    return 0;
  end if;
  insert into public.token_ledger (user_id, delta, kind, reason, ref, meta)
  values (p_user, -v_left, 'converted', 'old_credits_back', null, jsonb_build_object('credits', v_left));
  update public.licenses set token_balance = coalesce(token_balance, 0) + v_left where user_id = p_user;
  return v_left;
end;
$$;

revoke all on function public.imotara_convert_old_credits(uuid) from public, anon, authenticated;
revoke all on function public.imotara_convert_all_old_credits() from public, anon, authenticated;
revoke all on function public.imotara_unconvert_old_credits(uuid) from public, anon, authenticated;
grant execute on function public.imotara_convert_old_credits(uuid) to service_role;
grant execute on function public.imotara_convert_all_old_credits() to service_role;
grant execute on function public.imotara_unconvert_old_credits(uuid) to service_role;
