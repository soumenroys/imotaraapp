-- connect_v50_family_credit.sql — #309 family top-up (owner Q3 24 Dec 2026:
-- ONE shared balance per family link; father OR son tops up ANY amount, min ₹50).
--
-- One function adds a PAID amount to a link's shared balance and writes the ledger
-- in the same step:
--   • the same payment can never be added twice (unique ref_id for top_up, v49);
--   • only the two people on that link can be credited;
--   • ₹50 … ₹1,00,000 per payment (₹1,00,000 = typo guard, not a policy);
--   • a link that was removed after paying still gets the money (it is theirs;
--     refunds are an admin step) — never lost.
-- Called only by the server (service_role), after the payment provider confirmed it.
-- Needs v49 (connect_family_links / _wallet / _ledger). Safe to run twice.

begin;

create or replace function public.connect_family_credit(
  p_link_id uuid, p_user_id uuid, p_paise bigint, p_ref text
) returns table (ok boolean, credited boolean, balance_paise bigint)
language plpgsql security definer set search_path = public as $$
declare
  v_bal  bigint;
  v_rows integer;
begin
  if p_link_id is null or p_user_id is null or p_ref is null or length(p_ref) = 0
     or p_paise is null or p_paise < 5000 or p_paise > 10000000 then
    return query select false, false, null::bigint; return;
  end if;

  perform 1 from public.connect_family_links l
   where l.id = p_link_id and (l.elder_id = p_user_id or l.relative_id = p_user_id);
  if not found then
    return query select false, false, null::bigint; return;
  end if;

  insert into public.connect_family_ledger (link_id, user_id, delta_paise, reason, ref_id)
    values (p_link_id, p_user_id, p_paise, 'top_up', p_ref)
    on conflict (ref_id) where reason = 'top_up' do nothing;
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    -- already added (browser check and webhook both arrive) ⇒ report, add nothing
    select w.balance_paise into v_bal from public.connect_family_wallet w where w.link_id = p_link_id;
    return query select true, false, coalesce(v_bal, 0::bigint); return;
  end if;

  insert into public.connect_family_wallet as w (link_id, balance_paise)
    values (p_link_id, p_paise)
    on conflict (link_id) do update
      set balance_paise = w.balance_paise + excluded.balance_paise, updated_at = now()
    returning w.balance_paise into v_bal;

  return query select true, true, v_bal;
end $$;

revoke execute on function public.connect_family_credit(uuid, uuid, bigint, text) from public, anon, authenticated;
grant  execute on function public.connect_family_credit(uuid, uuid, bigint, text) to service_role;

commit;

-- CHECK after running (expect: prosecdef true · anon false · authenticated false · service_role true):
-- select p.prosecdef,
--        has_function_privilege('anon',          p.oid, 'execute') as anon,
--        has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
--        has_function_privilege('service_role',  p.oid, 'execute') as service_role
--   from pg_proc p where p.proname = 'connect_family_credit';

-- ROLLBACK (run only if needed):
-- drop function if exists public.connect_family_credit(uuid, uuid, bigint, text);
