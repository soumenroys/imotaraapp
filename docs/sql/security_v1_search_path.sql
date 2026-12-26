-- #320 (owner OK 26 Dec 2026): pin search_path on the 10 public functions the Supabase Security Advisor
-- flags as "function search path mutable". All 10 are SECURITY INVOKER helpers/triggers (no leak) — hygiene only.
-- public, extensions = the database's default lookup (minus "$user"), so every function resolves exactly as before.
alter function public.imotara_wallet_refresh_expiry()            set search_path = public, extensions, pg_temp;
alter function public.org_individual_reporting_min_members()     set search_path = public, extensions, pg_temp;
alter function public.set_updated_at()                           set search_path = public, extensions, pg_temp;
alter function public.social_abuse_terms_touch()                 set search_path = public, extensions, pg_temp;
alter function public.social_language_demotion_guard()           set search_path = public, extensions, pg_temp;
alter function public.social_recompute_abuse_ready(p_language text) set search_path = public, extensions, pg_temp;
alter function public.social_schedule_language_guard()           set search_path = public, extensions, pg_temp;
alter function public.tier_rank(t text)                          set search_path = public, extensions, pg_temp;
alter function public.update_connect_consultants_updated_at()    set search_path = public, extensions, pg_temp;
alter function public.update_organizations_updated_at()          set search_path = public, extensions, pg_temp;
