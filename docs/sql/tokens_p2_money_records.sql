-- #361 Phase 2 step 16 (31 Dec 2026): MONEY RECORDS SURVIVE ACCOUNT DELETION (anonymised) + REFUND RECORD.
--
-- Found live 31 Dec (read-only check): deleting an account CASCADE-deleted its payment_licenses and
-- payment_invoices rows. That loses
--   - the tax record (invoices must be kept 8 years), and
--   - the one-grant key (payment_licenses.payment_id): the same store purchase restored onto a NEW
--     account would be granted a second time.
-- Now the row stays and only the link to the person is removed (user_id → null), like token_ledger.
-- Reading code is unchanged: every reader filters by user_id, so an anonymised row is simply not shown.
--
-- ADDITIVE / LOOSENING ONLY: two foreign keys change from "delete with the account" to "keep, unlinked",
-- one NOT NULL is dropped, one new table. No row is changed or removed.
-- (connect_recharges also cascades — left as is here; it is Connect money, a separate decision.)

-- 1. payment_licenses: keep the payment, unlinked.
alter table public.payment_licenses drop constraint if exists payment_licenses_user_id_fkey;
alter table public.payment_licenses
  add constraint payment_licenses_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

-- 2. payment_invoices: keep the invoice, unlinked.
alter table public.payment_invoices alter column user_id drop not null;
alter table public.payment_invoices drop constraint if exists payment_invoices_user_id_fkey;
alter table public.payment_invoices
  add constraint payment_invoices_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

-- 3. One row per refunded payment (Apple, Google Play, Razorpay), written by lib/imotara/paymentRefund.ts.
--    payment_id = the same key as payment_licenses.payment_id and the bought-token ledger line's ref.
create table if not exists public.payment_refunds (
  payment_id      text primary key check (length(payment_id) between 1 and 4096),
  source          text not null check (source in ('apple', 'google_play', 'razorpay')),
  user_id         uuid references auth.users(id) on delete set null,
  product_id      text,
  refunded_at     timestamptz,
  amount_minor    integer,
  currency        text,
  ledger_outcome  text check (ledger_outcome is null or ledger_outcome in ('refunded', 'already', 'not_found', 'failed', 'no_user')),
  recorded_at     timestamptz not null default now()
);
create index if not exists payment_refunds_user_idx on public.payment_refunds (user_id);

alter table public.payment_refunds enable row level security;
revoke all on table public.payment_refunds from public, anon, authenticated;
grant select, insert, update on table public.payment_refunds to service_role;
