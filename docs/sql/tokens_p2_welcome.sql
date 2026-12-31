-- #361 Phase 2 step 15 (31 Dec 2026): 60 WELCOME TOKENS, ONCE PER PERSON.
--
-- Builds on docs/sql/tokens_p2_ledger.sql (must be applied first). ADDITIVE ONLY: one new function,
-- no table change, nothing existing touched.
--
-- "Once per person" = once per sign-in FINGERPRINT, not per account id. The fingerprint is a one-way
-- keyed hash of the sign-in (email, or provider + id) made on the server (lib/imotara/welcomeTokens.ts);
-- the email itself is never stored here. The welcome line keeps it in `ref`. Ledger lines are kept when
-- an account is deleted (user_id becomes null, the line stays), so deleting the account and signing up
-- again with the same email finds the old line and gets NO second welcome.
--
-- Also: one account never gets two welcomes even if its email changes (checked by user id too).
--
-- Returns 'granted' | 'already'. Bad arguments raise (the caller treats any error as "not now").
-- ⛔ service_role only, like every ledger function.

create or replace function public.imotara_token_welcome(
  p_user        uuid,
  p_fingerprint text,
  p_amount      integer
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fp text := nullif(btrim(coalesce(p_fingerprint, '')), '');
begin
  if p_user is null or v_fp is null or length(v_fp) < 32 or length(v_fp) > 200
     or p_amount is null or p_amount <= 0 or p_amount > 1000 then
    raise exception 'imotara_token_welcome: bad arguments';
  end if;
  -- Two locks, always in the same order: the fingerprint (two new accounts, same email) and the person
  -- (the same lock every other ledger write takes).
  perform pg_advisory_xact_lock(hashtextextended('imotara_welcome:' || v_fp, 0));
  perform pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0));
  if exists (
    select 1 from public.token_ledger
     where reason = 'welcome' and (ref = v_fp or user_id = p_user)
  ) then
    return 'already';
  end if;
  insert into public.token_ledger (user_id, delta, kind, reason, ref, meta)
  values (p_user, p_amount, 'gift', 'welcome', v_fp, '{}'::jsonb);
  return 'granted';
end;
$$;

revoke all on function public.imotara_token_welcome(uuid,text,integer) from public, anon, authenticated;
grant execute on function public.imotara_token_welcome(uuid,text,integer) to service_role;

-- A welcome line is looked up by its ref across all accounts — an index so that stays instant.
create index if not exists token_ledger_welcome_ref_idx
  on public.token_ledger (ref) where reason = 'welcome';
