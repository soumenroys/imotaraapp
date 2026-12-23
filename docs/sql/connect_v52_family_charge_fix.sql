-- connect_v52_family_charge_fix.sql — #309 family charging FIX (found by the Preview test, 24 Dec 2026).
-- v49's connect_family_charge failed on EVERY call: its OUT column "charged_paise" has the same
-- name as connect_family_calls.charged_paise ⇒ "column reference "charged_paise" is ambiguous"
-- ⇒ the whole charge rolled back, nothing was billed. Same function, same signature, same
-- rights — only the table columns are now written in full (and use_column on conflicts).
-- Safe to run twice. Nothing is live yet (family is on a Preview branch only).

begin;

create or replace function public.connect_family_charge(
  p_call_id uuid, p_seconds integer
) returns table (ok boolean, balance_paise bigint, charged_paise bigint)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_call public.connect_family_calls%rowtype;
  v_cost bigint;
  v_bal  bigint;
begin
  if p_seconds is null or p_seconds <= 0 or p_seconds > 600 then
    return query select false, null::bigint, 0::bigint; return;
  end if;
  select c.* into v_call from public.connect_family_calls c where c.id = p_call_id for update;
  if not found or v_call.status <> 'active' then
    return query select false, null::bigint, 0::bigint; return;
  end if;
  v_cost := ceil(v_call.rate_paise_min * p_seconds / 60.0);
  update public.connect_family_wallet w
     set balance_paise = w.balance_paise - v_cost, updated_at = now()
   where w.link_id = v_call.link_id and w.balance_paise >= v_cost
  returning w.balance_paise into v_bal;
  if not found then
    return query select false, null::bigint, 0::bigint; return;   -- balance ran out ⇒ app ends politely
  end if;
  insert into public.connect_family_ledger (link_id, user_id, delta_paise, reason, ref_id)
    values (v_call.link_id, v_call.caller_id, -v_cost, 'charge', p_call_id::text);
  update public.connect_family_calls c
     set billed_seconds = c.billed_seconds + p_seconds,
         charged_paise  = c.charged_paise  + v_cost
   where c.id = p_call_id;
  return query select true, v_bal, v_cost;
end $$;
revoke execute on function public.connect_family_charge(uuid, integer) from public, anon, authenticated;
grant  execute on function public.connect_family_charge(uuid, integer) to service_role;

commit;

-- CHECK after running (expect: prosecdef true · anon false · authenticated false · service_role true · fix true):
-- select p.prosecdef,
--        has_function_privilege('anon', p.oid, 'execute') as anon,
--        has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
--        has_function_privilege('service_role', p.oid, 'execute') as service_role,
--        position('c.charged_paise' in p.prosrc) > 0 as fix
--   from pg_proc p where p.proname = 'connect_family_charge';
