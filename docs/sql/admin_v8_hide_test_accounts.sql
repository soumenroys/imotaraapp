-- docs/sql/admin_v8_hide_test_accounts.sql
-- #352 (owner 27 Dec 2026): Admin ⇒ Users leaves OUR OWN test + team accounts out by default
-- ("Show our test accounts" brings them back). A test account = app_metadata.imotara_internal = true
-- (set only by our server) or an email in app_settings 'team_accounts'.
-- Run ONCE in the Supabase SQL editor. Read-only: it creates a function, it changes no data.
-- Same as admin_search_users_v7 plus the hide_test argument (default true) and an is_test column.
-- ⛔ security definer ⇒ execute revoked from public/anon/authenticated, granted to service_role only.
-- The page keeps working on v7 until this is run (test accounts then stay listed, as today).

create or replace function admin_search_users_v8(
  search_email      text        default null,
  page_offset       integer     default 0,
  page_limit        integer     default 20,
  exclude_anonymous boolean     default false,
  f_tier            text        default null,  -- 'free' | 'plus' | 'family' | 'none'
  f_status          text        default null,  -- 'trial' | 'valid' | 'cancelling' | 'expired' | 'invalid'
  f_platform        text        default null,  -- 'web' | 'android' | 'ios' | 'unknown'
  f_active_days     integer     default null,  -- active within N days; 0 = never active
  f_joined_from     timestamptz default null,
  f_joined_to       timestamptz default null,
  sort_by           text        default 'updated', -- 'updated' | 'last_active' | 'messages' | 'joined'
  f_msgs_min        integer     default null,  -- #136: own messages, inclusive
  f_msgs_max        integer     default null,  -- #136: inclusive; null = no upper limit
  guests            text        default null,   -- v7: 'none' | 'chatted' | 'all'; null = follow exclude_anonymous
  hide_test         boolean     default true    -- v8 (#352): leave out our own test + team accounts
)
returns table (
  user_id            uuid,
  email              text,
  user_created_at    timestamptz,
  tier               text,
  status             text,
  expires_at         timestamptz,
  token_balance      integer,
  source             text,
  license_notes      text,
  license_created_at timestamptz,
  license_updated_at timestamptz,
  banned_at          timestamptz,
  is_anonymous       boolean,
  message_count      bigint,
  reply_count        bigint,
  last_active_at     timestamptz,
  platform           text,
  is_test            boolean,
  total_count        bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with hist as (
    select substring(h.id from 1 for 36)::uuid as uid,
           count(*) filter (where h.record->>'source' = 'user' and not coalesce(h.deleted, false)) as msgs,
           max(h.created_at_ms) as last_ms
    from public.imotara_history h
    where h.id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:'
    group by 1
  ),
  ue as (
    select e.user_id as uid,
           count(*) filter (where e.event_type = 'chat_reply') as replies,
           max(e.created_at) as last_at,
           (array_agg(e.platform order by e.created_at desc) filter (where e.platform is not null and e.platform <> 'unknown'))[1] as platform
    from public.usage_events e
    where e.user_id is not null
    group by 1
  ),
  team as (
    -- v8: the team emails live in app_settings (never in the public repo).
    select lower(trim(x)) as email
    from public.app_settings s, jsonb_array_elements_text(coalesce(s.value->'emails', '[]'::jsonb)) as x
    where s.key = 'team_accounts'
  ),
  base as (
    select
      u.id                  as user_id,
      u.email,
      u.created_at          as user_created_at,
      l.tier,
      l.status,
      l.expires_at,
      l.token_balance,
      l.source,
      l.notes               as license_notes,
      l.created_at          as license_created_at,
      l.updated_at          as license_updated_at,
      b.banned_at,
      coalesce(u.is_anonymous, false) as is_anonymous,
      coalesce(h.msgs, 0)::bigint     as message_count,
      coalesce(ue.replies, 0)::bigint as reply_count,
      nullif(greatest(
        coalesce(to_timestamp(nullif(h.last_ms, 0) / 1000.0), '-infinity'::timestamptz),
        coalesce(ue.last_at,                        '-infinity'::timestamptz),
        coalesce(u.last_sign_in_at,                 '-infinity'::timestamptz)
      ), '-infinity'::timestamptz)    as last_active_at,
      ue.platform,
      -- v8: flagged internal account (set only by our server) or a team email
      (coalesce((u.raw_app_meta_data->>'imotara_internal')::boolean, false)
        or lower(coalesce(u.email, '')) in (select email from team)) as is_test
    from auth.users u
    left join public.licenses   l  on l.user_id = u.id
    left join public.user_bans  b  on b.user_id = u.id and b.unbanned_at is null
    left join hist              h  on h.uid = u.id
    left join ue                   on ue.uid = u.id
  )
  select base.*, count(*) over () as total_count
  from base
  where
    (not hide_test or not base.is_test)
    and
    -- v7: guests = 'none' hides every guest; 'chatted' keeps guests who chatted at least once.
    (case coalesce(guests, case when exclude_anonymous then 'none' else 'all' end)
       when 'none'    then not base.is_anonymous
       when 'chatted' then not base.is_anonymous or greatest(base.message_count, base.reply_count) > 0
       else true end)
    and
    (search_email is null or base.email ilike '%' || search_email || '%')
    and (f_tier is null
         or (f_tier = 'none' and base.tier is null)
         or base.tier = f_tier)
    and (f_status is null
         or (f_status = 'expired' and base.expires_at is not null and base.expires_at < now())
         or (f_status <> 'expired' and base.status = f_status))
    and (f_platform is null
         or (f_platform = 'unknown' and base.platform is null)
         or base.platform = f_platform)
    and (f_active_days is null
         or (f_active_days = 0 and base.last_active_at is null)
         or (f_active_days > 0 and base.last_active_at >= now() - make_interval(days => f_active_days)))
    and (f_joined_from is null or base.user_created_at >= f_joined_from)
    and (f_joined_to   is null or base.user_created_at <  f_joined_to)
    and (f_msgs_min    is null or greatest(base.message_count, base.reply_count) >= f_msgs_min)
    and (f_msgs_max    is null or greatest(base.message_count, base.reply_count) <= f_msgs_max)
  order by
    case when sort_by = 'last_active' then base.last_active_at  end desc nulls last,
    case when sort_by = 'messages'    then greatest(base.message_count, base.reply_count) end desc nulls last,
    case when sort_by = 'joined'      then base.user_created_at end desc nulls last,
    coalesce(base.license_updated_at, base.user_created_at) desc
  offset page_offset
  limit  page_limit;
$$;

revoke execute on function admin_search_users_v8(text, integer, integer, boolean, text, text, text, integer, timestamptz, timestamptz, text, integer, integer, text, boolean)
  from public, anon, authenticated;
grant  execute on function admin_search_users_v8(text, integer, integer, boolean, text, text, text, integer, timestamptz, timestamptz, text, integer, integer, text, boolean)
  to service_role;

-- check (read-only): total with test accounts hidden vs shown — the first must be smaller
select (select total_count from admin_search_users_v8(null, 0, 1, false, null, null, null, null, null, null, 'updated', null, null, 'all', true)  limit 1) as hidden_total,
       (select total_count from admin_search_users_v8(null, 0, 1, false, null, null, null, null, null, null, 'updated', null, null, 'all', false) limit 1) as shown_total;
