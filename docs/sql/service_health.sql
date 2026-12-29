-- docs/sql/service_health.sql
--
-- 🔴 #359 (owner, 29 Dec 2026): the reply VOICE went robotic for hours and
-- nobody knew why. Azure had disabled the whole subscription after a declined
-- card, every /api/tts call got 401, and the apps quietly fell back to the
-- device voice. Nothing alerted, because nothing was watching Azure.
--
-- ⇒ One scheduled check (/api/cron/service-health, every 5 minutes) asks each
-- outside service a FREE question, records the answer here, mails info@ (and
-- SERVICE_ALERT_TO) when one goes down and again when it comes back, and keeps
-- a log of every outage with how long it lasted.
--
-- Two tables:
--   service_status    — one row per service, overwritten each run ("is it ok now?")
--   service_incidents — one row per outage, append-only ("when, why, how long")

create table if not exists service_status (
  service          text        primary key,
  -- ok · warn · down · not_set (no key configured, so it cannot be checked)
  state            text        not null,
  -- When the CURRENT state began. Survives runs that confirm the same state.
  since            timestamptz not null default now(),
  last_checked_at  timestamptz not null default now(),
  last_ok_at       timestamptz,
  -- What the last check saw, in words a person reads. Never a secret.
  detail           text,
  latency_ms       integer,
  -- Failed checks in a row. An alert goes out at 2 (≈10 min), not on one blip.
  fail_streak      integer     not null default 0,
  last_alert_at    timestamptz,
  open_incident_id bigint
);

create table if not exists service_incidents (
  id          bigserial   primary key,
  service     text        not null,
  -- 'down' or 'warn'
  kind        text        not null default 'down',
  started_at  timestamptz not null,
  ended_at    timestamptz,
  reason      text,
  -- Whether the DOWN mail actually went out (a blip that cleared before the
  -- second check never mails, but is still logged).
  alerted     boolean     not null default false
);

-- 🔴 29 Dec 2026: the first RESTORED mail said "down for 20 min" about an
-- outage that began days before the monitor existed. The last check that saw
-- the service WORKING before this outage; NULL = it was never seen working, so
-- the real start is unknown and every mail / the log says "more than …".
alter table service_incidents add column if not exists last_ok_before timestamptz;

create index if not exists service_incidents_started_idx on service_incidents (started_at desc);
create index if not exists service_incidents_open_idx on service_incidents (service) where ended_at is null;

comment on table service_status is
  '#359 One row per outside service (voice, replies, mail, payments, …), overwritten every 5 minutes by /api/cron/service-health.';
comment on table service_incidents is
  '#359 One row per outage: when it started, when it was restored, why. Shown on /admin?section=services.';

-- RLS on with no policies: the service role bypasses it, everybody else gets
-- nothing. Same posture as cron_heartbeats and the social tables.
alter table service_status    enable row level security;
alter table service_incidents enable row level security;

-- ⛔ No grants to anon / authenticated ⇒ trap_definer_functions_are_public_by_default.
revoke all on service_status    from anon, authenticated;
revoke all on service_incidents from anon, authenticated;
revoke all on sequence service_incidents_id_seq from anon, authenticated;

-- The service role (the cron and the admin route) reads and writes both.
grant select, insert, update, delete on service_status    to service_role;
grant select, insert, update, delete on service_incidents to service_role;
grant usage, select on sequence service_incidents_id_seq   to service_role;

-- ═════════════════════════════════════════════════════════════════════════
-- #359 part 2 (owner, 29 Dec 2026): "what do we pay for, to whom, on which
-- dates — and when does a payment get stuck?" Shown under the service tiles.
--
-- ⛔ The rows live HERE, not in the code: the repository is public, and
-- amounts, vendors' account e-mails and card endings do not belong in it.
-- ═════════════════════════════════════════════════════════════════════════

create table if not exists paid_services (
  id           bigserial   primary key,
  name         text        not null,
  used_for     text,
  how_paid     text,                 -- "card monthly", "prepaid, auto-reload off", …
  amount       text,                 -- free text: "$29.50/mo", "₹2,000 top-ups"
  last_paid_on date,
  next_due_on  date,                 -- null = no fixed date (prepaid / one-time)
  due_note     text,                 -- "when empty", "expires", "~ (estimated)"
  status       text        not null default 'ok',   -- ok · watch · problem
  status_note  text,
  -- Which service tile this payment keeps alive (voice, replies, database …).
  service_id   text,
  sort         integer     not null default 100,
  updated_at   timestamptz not null default now()
);

create table if not exists payment_events (
  id          bigserial   primary key,
  name        text        not null,          -- matches paid_services.name
  what        text        not null,          -- "card declined → subscription disabled"
  happened_on date        not null,
  status      text        not null default 'open',  -- open · resolved
  resolution  text,                          -- "paid 10 Dec"
  created_at  timestamptz not null default now()
);

-- Reminder bookkeeping: one row per (payment, due date, kind) so a reminder
-- is never mailed twice.
create table if not exists payment_reminders_sent (
  paid_service_id bigint not null,
  due_on          date   not null,
  kind            text   not null,          -- '7d' · '1d'
  sent_at         timestamptz not null default now(),
  primary key (paid_service_id, due_on, kind)
);

alter table paid_services          enable row level security;
alter table payment_events         enable row level security;
alter table payment_reminders_sent enable row level security;
revoke all on paid_services, payment_events, payment_reminders_sent from anon, authenticated;
revoke all on sequence paid_services_id_seq, payment_events_id_seq from anon, authenticated;
grant select, insert, update, delete on paid_services, payment_events, payment_reminders_sent to service_role;
grant usage, select on sequence paid_services_id_seq, payment_events_id_seq to service_role;
