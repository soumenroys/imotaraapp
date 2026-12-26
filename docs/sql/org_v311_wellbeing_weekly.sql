-- #311 (owner 22 + 26 Dec 2026): company / team WEEKLY wellbeing — counted inside the database.
--
-- Why a function: the old org trend read usage_events through the API, which stops at 1,000 rows
-- without saying so, and sent the member list inside the request address (breaks at ~200 members).
-- This returns only WEEKLY COUNTS per feeling label — never a user id, never one person's row.
--
-- Privacy rules are applied by the server on top of these counts (src/lib/org/wellbeingWeekly.ts):
--   org or team shown only with 10+ eligible members · a week shown only when 5+ different people
--   contributed · a team member counts only after 28 days in that team (p_min_tenure_days).
--
-- Callable ONLY by the server (service_role). SECURITY INVOKER is enough: service_role reads the tables.

create or replace function public.org_wellbeing_weekly(
  p_org_id           uuid,
  p_since            timestamptz,
  p_cohort_id        uuid    default null,
  p_min_tenure_days  integer default 0
)
returns table (week_start date, emotion text, n bigint, week_contributors bigint)
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  with m as (
    select om.user_id
    from org_members om
    where om.org_id = p_org_id
      and om.status = 'active'
      and (
        p_cohort_id is null
        or exists (
          select 1
          from cohort_members cm
          join cohorts c on c.id = cm.cohort_id and c.org_id = p_org_id
          where cm.cohort_id = p_cohort_id
            and cm.user_id = om.user_id
            and cm.added_at <= now() - make_interval(days => greatest(p_min_tenure_days, 0))
        )
      )
  ),
  e as (
    select date_trunc('week', ue.created_at)::date as wk, ue.user_id, ue.emotion
    from usage_events ue
    join m on m.user_id = ue.user_id
    where ue.created_at >= p_since
      and ue.emotion is not null
      and ue.emotion <> ''
  ),
  w as (
    select wk, count(distinct user_id) as contributors from e group by wk
  )
  select e.wk, e.emotion, count(*)::bigint, w.contributors::bigint
  from e join w using (wk)
  group by e.wk, e.emotion, w.contributors
  order by e.wk, e.emotion;
$$;

-- How many people the rules may count (org: active members · team: active members in the team for N days).
create or replace function public.org_wellbeing_eligible(
  p_org_id           uuid,
  p_cohort_id        uuid    default null,
  p_min_tenure_days  integer default 0
)
returns bigint
language sql
stable
set search_path = public, extensions, pg_temp
as $$
  select count(*)::bigint
  from org_members om
  where om.org_id = p_org_id
    and om.status = 'active'
    and (
      p_cohort_id is null
      or exists (
        select 1
        from cohort_members cm
        join cohorts c on c.id = cm.cohort_id and c.org_id = p_org_id
        where cm.cohort_id = p_cohort_id
          and cm.user_id = om.user_id
          and cm.added_at <= now() - make_interval(days => greatest(p_min_tenure_days, 0))
      )
    );
$$;

-- Server only (Postgres grants EXECUTE to PUBLIC by default — trap 27 Nov).
revoke all on function public.org_wellbeing_weekly(uuid, timestamptz, uuid, integer) from public, anon, authenticated;
revoke all on function public.org_wellbeing_eligible(uuid, uuid, integer)            from public, anon, authenticated;
grant  execute on function public.org_wellbeing_weekly(uuid, timestamptz, uuid, integer) to service_role;
grant  execute on function public.org_wellbeing_eligible(uuid, uuid, integer)            to service_role;

-- No new index: live already has usage_events_user_day_idx (user_id, created_at desc) and
-- usage_events_emotion_idx (user_id, emotion, created_at desc) where emotion is not null — checked 26 Dec.
