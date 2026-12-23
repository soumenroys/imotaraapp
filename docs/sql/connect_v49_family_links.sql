-- docs/sql/connect_v49_family_links.sql
--
-- #309 FAMILY IN CONNECT — owner model 23–24 Dec 2026 (Q1–Q7 answered 24 Dec).
-- ⛔ DRAFT — NOT RUN. Owner OKs before it runs (standing rule; Q7: run right after OK).
--
-- OWNER'S MODEL
--   • A relative registers through the NORMAL Connect registration (FULL checks,
--     admin approves — Q4). New family roles in the form; the relative names
--     the family member by their CONNECTION CODE or EMAIL; that person Accepts.
--   • "Only my family can see me" ⇒ connect_consultants.visibility = 'family_only'
--     (never listed publicly). Otherwise 'public' with the PUBLIC role the person
--     chose (e.g. Friend) — son to my father, friend to the world.
--   • Two schedules: public = connect_consultants.availability_windows (as today);
--     family = connect_family_links.family_availability_windows (per family member).
--     null = any time.
--   • The ELDER needs only an Imotara account + Accept + ONE admin approval (Q5)
--     ⇒ connect_family_elders.
--   • Money (Q1): Imotara sets ONE family price per mode (chat / audio / video),
--     platform fee + call cost included; nobody in the family earns.
--     ONE SHARED balance per family link; father OR son can top up ANY amount
--     (Q3, minimum ₹50); every family session on that link draws from it.
--   • Public side unchanged (Q2): whoever asks for the time pays, the other earns.
--   • Old-age home (Q6): a linked relative TAKES A SEAT in the home's licence and
--     the home's admin sees their name ⇒ org_members.family_of_user_id.
--   • 13+; under 18 needs a parent's consent (= /terms).
--
-- SAFETY: server-only tables (RLS ON, no client policies, service_role grants
-- only — traps 30 Oct + 27 Nov). Either side can remove a link at any time.
-- ROLLBACK at the bottom.

begin;

-- 0. companions: a third visibility — seen only by linked family ─────────────
alter table public.connect_consultants
  drop constraint if exists connect_consultants_visibility_chk;
alter table public.connect_consultants
  add constraint connect_consultants_visibility_chk
  check (visibility in ('public', 'org_only', 'family_only'));
-- (org_only still needs org_id — the existing org_only_needs_org check is untouched)

-- 1. connection codes ─────────────────────────────────────────────────────────
create table if not exists public.connect_family_codes (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  code       text not null unique check (code ~ '^[A-Z2-9]{8}$'),  -- no 0/O/1/I
  created_at timestamptz not null default now(),
  rotated_at timestamptz
);

-- 2. elders: one admin approval per elder (Q5) ────────────────────────────────
create table if not exists public.connect_family_elders (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  status      text not null default 'pending'
                check (status in ('pending','approved','rejected','suspended')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid references auth.users(id) on delete set null,
  admin_note  text
);

-- 3. family links ─────────────────────────────────────────────────────────────
create table if not exists public.connect_family_links (
  id               uuid primary key default gen_random_uuid(),
  elder_id         uuid not null references auth.users(id) on delete cascade,   -- named person, accepts
  relative_id      uuid not null references auth.users(id) on delete cascade,   -- registered relative
  relation         text not null check (relation in (
                     'son','daughter','grandson','granddaughter',
                     'brother','sister','father','mother',
                     'uncle','aunt','nephew','niece','cousin',
                     'husband','wife','other_relative')),
  named_by         text not null check (named_by in ('code','email')),
  -- pending = waiting for the elder's Accept · accepted = live once BOTH the
  -- relative (connect_consultants approved) and the elder (connect_family_elders
  -- approved) are admin-approved — checked by the server at use time.
  status           text not null default 'pending'
                     check (status in ('pending','accepted','declined','removed')),
  guardian_consent boolean not null default false,       -- required when the relative is under 18
  family_availability_windows jsonb,                     -- null = any time; same shape as connect_consultants.availability_windows
  created_at       timestamptz not null default now(),
  decided_at       timestamptz,
  removed_at       timestamptz,
  removed_by       uuid references auth.users(id) on delete set null,
  constraint connect_family_links_not_self check (elder_id <> relative_id)
);
create unique index if not exists connect_family_links_live_pair
  on public.connect_family_links (elder_id, relative_id)
  where status in ('pending','accepted');
create index if not exists connect_family_links_relative
  on public.connect_family_links (relative_id);

-- 4. ONE shared balance per link; either side tops up any amount (Q3) ─────────
create table if not exists public.connect_family_wallet (
  link_id       uuid primary key references public.connect_family_links(id) on delete cascade,
  balance_paise bigint not null default 0 check (balance_paise >= 0),
  updated_at    timestamptz not null default now()
);
create table if not exists public.connect_family_ledger (
  id           uuid primary key default gen_random_uuid(),
  link_id      uuid not null references public.connect_family_links(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete set null,   -- who topped up / who was talking
  delta_paise  bigint not null,
  reason       text not null check (reason in ('top_up','charge','refund','adjustment')),
  ref_id       text,                                                -- payment id or session id
  created_at   timestamptz not null default now(),
  constraint connect_family_topup_min check (reason <> 'top_up' or delta_paise >= 5000)  -- ₹50 minimum
);
create unique index if not exists connect_family_ledger_payment_once
  on public.connect_family_ledger (ref_id) where reason = 'top_up';

-- 5. family sessions: chat, audio and video are ALL charged (owner 24 Dec) ────
create table if not exists public.connect_family_calls (
  id             uuid primary key default gen_random_uuid(),
  link_id        uuid not null references public.connect_family_links(id) on delete cascade,
  caller_id      uuid not null references auth.users(id) on delete cascade,
  callee_id      uuid not null references auth.users(id) on delete cascade,
  mode           text not null check (mode in ('chat','audio','video')),
  rate_paise_min integer not null check (rate_paise_min > 0),     -- family price locked at start (Q1)
  status         text not null default 'ringing'
                   check (status in ('ringing','active','ended','missed','declined','failed')),
  started_at     timestamptz,
  ended_at       timestamptz,
  billed_seconds integer not null default 0 check (billed_seconds >= 0),
  charged_paise  bigint  not null default 0 check (charged_paise >= 0),
  created_at     timestamptz not null default now()
);
create index if not exists connect_family_calls_link on public.connect_family_calls (link_id, created_at desc);

-- 6. family prices — Imotara sets them (Q1); admin can change them later ─────
--    Starting values = owner's example 24 Dec (₹/min): chat 0.50 · audio 1.50 · video 2.00
insert into public.app_settings (key, value)
values ('connect_family_prices',
        '{"chat_paise_min": 50, "audio_paise_min": 150, "video_paise_min": 200}'::jsonb)
on conflict (key) do nothing;

-- 7. old-age home: the relative takes a seat, name visible to the home (Q6) ──
alter table public.org_members
  add column if not exists family_of_user_id uuid references auth.users(id) on delete set null;
comment on column public.org_members.family_of_user_id is
  '#309: set when this member joined the org as a linked family member of that resident (takes a seat; the org admin sees the name).';

-- 8. server-only access ──────────────────────────────────────────────────────
alter table public.connect_family_codes  enable row level security;
alter table public.connect_family_elders enable row level security;
alter table public.connect_family_links  enable row level security;
alter table public.connect_family_wallet enable row level security;
alter table public.connect_family_ledger enable row level security;
alter table public.connect_family_calls  enable row level security;

revoke all on public.connect_family_codes, public.connect_family_elders,
              public.connect_family_links, public.connect_family_wallet,
              public.connect_family_ledger, public.connect_family_calls
  from public, anon, authenticated;
grant select, insert, update, delete on
  public.connect_family_codes, public.connect_family_elders,
  public.connect_family_links, public.connect_family_wallet,
  public.connect_family_ledger, public.connect_family_calls
  to service_role;

-- 9. atomic charge: one billed slice from the LINK's shared balance ──────────
-- ⚠️ BROKEN AS WRITTEN (charged_paise ambiguous) — replaced by connect_v52_family_charge_fix.sql. Run v52 after this file.
create or replace function public.connect_family_charge(
  p_call_id uuid, p_seconds integer
) returns table (ok boolean, balance_paise bigint, charged_paise bigint)
language plpgsql security definer set search_path = public as $$
declare
  v_call public.connect_family_calls%rowtype;
  v_cost bigint;
  v_bal  bigint;
begin
  if p_seconds is null or p_seconds <= 0 or p_seconds > 600 then
    return query select false, null::bigint, 0::bigint; return;
  end if;
  select * into v_call from public.connect_family_calls where id = p_call_id for update;
  if not found or v_call.status <> 'active' then
    return query select false, null::bigint, 0::bigint; return;
  end if;
  v_cost := ceil(v_call.rate_paise_min * p_seconds / 60.0);
  update public.connect_family_wallet
     set balance_paise = connect_family_wallet.balance_paise - v_cost, updated_at = now()
   where link_id = v_call.link_id and connect_family_wallet.balance_paise >= v_cost
  returning connect_family_wallet.balance_paise into v_bal;
  if not found then
    return query select false, null::bigint, 0::bigint; return;   -- balance ran out ⇒ app ends politely
  end if;
  insert into public.connect_family_ledger (link_id, user_id, delta_paise, reason, ref_id)
    values (v_call.link_id, v_call.caller_id, -v_cost, 'charge', p_call_id::text);
  update public.connect_family_calls
     set billed_seconds = billed_seconds + p_seconds,
         charged_paise  = charged_paise  + v_cost
   where id = p_call_id;
  return query select true, v_bal, v_cost;
end $$;
revoke execute on function public.connect_family_charge(uuid, integer) from public, anon, authenticated;
grant  execute on function public.connect_family_charge(uuid, integer) to service_role;

commit;

-- ROLLBACK (run only if needed):
-- begin;
--   drop function if exists public.connect_family_charge(uuid, integer);
--   alter table public.org_members drop column if exists family_of_user_id;
--   delete from public.app_settings where key = 'connect_family_prices';
--   drop table if exists public.connect_family_calls;
--   drop table if exists public.connect_family_ledger;
--   drop table if exists public.connect_family_wallet;
--   drop table if exists public.connect_family_links;
--   drop table if exists public.connect_family_elders;
--   drop table if exists public.connect_family_codes;
--   alter table public.connect_consultants drop constraint if exists connect_consultants_visibility_chk;
--   alter table public.connect_consultants add constraint connect_consultants_visibility_chk
--     check (visibility in ('public', 'org_only'));
-- commit;
