// src/app/api/admin/licenses/route.ts
// GET  /api/admin/licenses?search=&page=0&limit=20&excludeAnonymous=1
//        &tier=&status=&platform=&activeDays=&joinedFrom=&joinedTo=&sort=&msgMin=&msgMax=
//                                                   — list/search users with licenses,
//          each with message count, last active and platform (admin_v5, task #86)
// POST /api/admin/licenses                          — assign or create a license (upsert)
// Protected by ADMIN_SECRET Bearer token.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { adminAuthorized } from "@/app/api/admin/_auth";
import { hasMessageFilter, needsActivityQuery, parseGuestMode, parseUserListFilters } from "@/lib/admin/userListFilters";
import { summarisePayments, type PaymentRow } from "@/lib/admin/paymentsSummary";

const MISSING_FN = /Could not find the function|PGRST202|does not exist/i;

/**
 * #139: add each person's payments (latest amount + date, count, total) to the
 * page of users. One extra query for the whole page, never one per row.
 * ⚠️ A failure here must not take the Licenses screen down — the columns then
 * read "—" and the rest of the list still works.
 */
async function withPayments(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  users: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  const ids: string[] = [];
  for (const u of users) if (typeof u.user_id === "string") ids.push(u.user_id);
  if (ids.length === 0) return users;
  let data: unknown[] | null = null;
  try {
    const res = await supabase
      .from("payment_licenses")
      .select("user_id, amount_paise, currency, granted_at")
      .in("user_id", ids);
    if (res.error) {
      console.error("[admin/licenses GET payments]", res.error.message);
      return users;
    }
    data = res.data;
  } catch (e) {
    console.error("[admin/licenses GET payments]", e instanceof Error ? e.message : e);
    return users;
  }
  const summary = summarisePayments((data ?? []) as PaymentRow[]);
  return users.map((u) => {
    const p = typeof u.user_id === "string" ? summary.get(u.user_id) : undefined;
    return p ? { ...u, payment: p } : u;
  });
}

export async function GET(req: NextRequest) {
  if (!await adminAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const search = req.nextUrl.searchParams.get("search")?.trim() || null;
  const rawPage  = parseInt(req.nextUrl.searchParams.get("page")  ?? "0",  10);
  const rawLimit = parseInt(req.nextUrl.searchParams.get("limit") ?? "20", 10);
  const page  = Number.isFinite(rawPage)  ? Math.max(0, rawPage) : 0;
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 20;
  // The mobile app signs people in anonymously by default, so every guest
  // occupies a row in auth.users. Hiding them has to happen in the query, not
  // afterwards: filtering the returned page would return fewer than `limit`
  // rows AND still skip the people it excluded.
  // v7 (27 Nov 2026): `guests=none|chatted|all`; older callers still send excludeAnonymous=1.
  const guests = parseGuestMode(req.nextUrl.searchParams);
  const excludeAnonymous = guests !== "all";

  const filters = parseUserListFilters(req.nextUrl.searchParams);
  const supabase = getSupabaseAdmin();

  // admin_v5 adds the filters and, per person, message count / last active /
  // platform. Until docs/sql/admin_v5_users_activity.sql is run, fall back to
  // v4: the list still works, the new columns and filters are simply absent,
  // and the page says so (activityUnavailable).
  const baseArgs = {
    search_email:      search,
    page_offset:       page * limit,
    page_limit:        limit,
    exclude_anonymous: excludeAnonymous,
    f_tier:            filters.tier,
    f_status:          filters.status,
    f_platform:        filters.platform,
    f_active_days:     filters.activeDays,
    f_joined_from:     filters.joinedFrom,
    f_joined_to:       filters.joinedTo,
    sort_by:           filters.sort,
  };

  // v7 (owner, 27 Nov 2026): admin_v7 adds reply_count (cloud replies — the honest activity number
  // while backup is off by default) and guests = 'chatted'. Until docs/sql/admin_v7_replies_and_guests.sql
  // is run, fall back to v6: no reply counts, and 'chatted' acts as 'none' (guests hidden, as before).
  // v8 (#352, owner 27 Dec 2026): our own test + team accounts are left out unless showTest=1.
  // Until docs/sql/admin_v8_hide_test_accounts.sql is run, fall back to v7 (test accounts listed, as before).
  const hideTest = req.nextUrl.searchParams.get("showTest") !== "1";
  {
    const v8 = await supabase.rpc("admin_search_users_v8", { ...baseArgs, f_msgs_min: filters.msgMin, f_msgs_max: filters.msgMax, guests, hide_test: hideTest });
    if (!v8.error) {
      const users = await withPayments(supabase, v8.data ?? []);
      const total = users.length > 0 && users[0]?.total_count != null ? Number(users[0].total_count) : users.length === 0 && page === 0 ? 0 : null;
      return NextResponse.json({ users, total, page, limit, filterUnavailable: false, activityUnavailable: false, messageFilterUnavailable: false, repliesUnavailable: false, testHidden: hideTest });
    }
    if (!MISSING_FN.test(`${v8.error.message} ${v8.error.code ?? ""}`)) {
      console.error("[admin/licenses GET v8]", v8.error.message);
      return NextResponse.json({ error: v8.error.message }, { status: 500 });
    }
    console.warn("[admin/licenses GET] admin_v8 not applied — falling back to v7 (test accounts listed)");
  }
  {
    const v7 = await supabase.rpc("admin_search_users_v7", { ...baseArgs, f_msgs_min: filters.msgMin, f_msgs_max: filters.msgMax, guests });
    if (!v7.error) {
      const users = await withPayments(supabase, v7.data ?? []);
      const total = users.length > 0 && users[0]?.total_count != null ? Number(users[0].total_count) : users.length === 0 && page === 0 ? 0 : null;
      return NextResponse.json({ users, total, page, limit, filterUnavailable: false, activityUnavailable: false, messageFilterUnavailable: false, repliesUnavailable: false });
    }
    if (!MISSING_FN.test(`${v7.error.message} ${v7.error.code ?? ""}`)) {
      console.error("[admin/licenses GET v7]", v7.error.message);
      return NextResponse.json({ error: v7.error.message }, { status: 500 });
    }
    console.warn("[admin/licenses GET] admin_v7 not applied — falling back to v6");
  }

  // #136 (12 Nov 2026): admin_v6 adds the message-count range. Until
  // docs/sql/admin_v6_message_filter.sql is run, fall back to v5 — everything else keeps working and
  // the page says the message filter is not available yet (messageFilterUnavailable).
  {
    const v6 = await supabase.rpc("admin_search_users_v6", { ...baseArgs, f_msgs_min: filters.msgMin, f_msgs_max: filters.msgMax });
    if (!v6.error) {
      const users = await withPayments(supabase, v6.data ?? []);
      const total = users.length > 0 && users[0]?.total_count != null ? Number(users[0].total_count) : users.length === 0 && page === 0 ? 0 : null;
      return NextResponse.json({ users, total, page, limit, filterUnavailable: false, activityUnavailable: false, messageFilterUnavailable: false, repliesUnavailable: true });
    }
    if (!MISSING_FN.test(`${v6.error.message} ${v6.error.code ?? ""}`)) {
      console.error("[admin/licenses GET v6]", v6.error.message);
      return NextResponse.json({ error: v6.error.message }, { status: 500 });
    }
    console.warn("[admin/licenses GET] admin_v6 not applied — falling back to v5", hasMessageFilter(filters) ? "(message filter ignored)" : "");
  }
  const messageFilterUnavailable = hasMessageFilter(filters);

  {
    const v5 = await supabase.rpc("admin_search_users_v5", baseArgs);
    if (!v5.error) {
      const users = await withPayments(supabase, v5.data ?? []);
      const total = users.length > 0 && users[0]?.total_count != null ? Number(users[0].total_count) : users.length === 0 && page === 0 ? 0 : null;
      return NextResponse.json({ users, total, page, limit, filterUnavailable: false, activityUnavailable: false, messageFilterUnavailable });
    }
    if (!MISSING_FN.test(`${v5.error.message} ${v5.error.code ?? ""}`)) {
      console.error("[admin/licenses GET v5]", v5.error.message);
      return NextResponse.json({ error: v5.error.message }, { status: 500 });
    }
    console.warn("[admin/licenses GET] admin_v5 not applied — falling back to v4", needsActivityQuery(filters) ? "(filters ignored)" : "");
  }

  let { data, error } = await supabase.rpc("admin_search_users_with_licenses", {
    search_email:      search,
    page_offset:       page * limit,
    page_limit:        limit,
    exclude_anonymous: excludeAnonymous,
  });

  // The exclude_anonymous argument, and the is_anonymous / total_count columns,
  // arrive with docs/sql/admin_v4_licenses_pagination.sql. If the code is
  // deployed before that migration is run, PostgREST cannot resolve the
  // four-argument signature and every request 404s — which would take the whole
  // licenses screen down rather than just this one filter. Retry once with the
  // old signature so the screen keeps working, unfiltered, until the migration
  // lands.
  let filterUnavailable = false;
  if (error && MISSING_FN.test(`${error.message} ${error.code ?? ""}`)) {
    console.warn("[admin/licenses GET] admin_v4 migration not applied — falling back to the 3-arg RPC");
    filterUnavailable = true;
    ({ data, error } = await supabase.rpc("admin_search_users_with_licenses", {
      search_email: search,
      page_offset:  page * limit,
      page_limit:   limit,
    }));
  }

  if (error) {
    console.error("[admin/licenses GET]", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const users = await withPayments(supabase, data ?? []);
  // total_count rides on every row (count(*) over ()). Absent on the fallback
  // path, in which case the UI pages by "did we get a full page?" instead.
  const total = users.length > 0 && typeof users[0]?.total_count === "number"
    ? Number(users[0].total_count)
    : null;

  return NextResponse.json({ users, total, page, limit, filterUnavailable, activityUnavailable: true, messageFilterUnavailable });
}

export async function POST(req: NextRequest) {
  if (!await adminAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "invalid JSON" }, { status: 400 });

  const { userId, userEmail, tier, status, expiresAt, tokenBalance, notes, adminLabel } = body as {
    userId: string;
    userEmail: string;
    tier: string;
    status: string;
    expiresAt?: string | null;
    tokenBalance?: number;
    notes?: string | null;
    adminLabel?: string;
  };

  if (!userId || !userEmail || !tier || !status) {
    return NextResponse.json(
      { error: "userId, userEmail, tier, and status are required" },
      { status: 400 },
    );
  }

  const supabase = getSupabaseAdmin();

  // Read existing row for history diff
  const { data: existing } = await supabase
    .from("licenses")
    .select("tier, status, expires_at, token_balance")
    .eq("user_id", userId)
    .maybeSingle();

  // Upsert (insert or overwrite) the license row
  const { error: upsertErr } = await supabase.from("licenses").upsert(
    {
      user_id:       userId,
      tier,
      status,
      expires_at:    expiresAt ?? null,
      token_balance: tokenBalance ?? 0,
      source:        "manual",
      notes:         notes ?? null,
      updated_at:    new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (upsertErr) {
    console.error("[admin/licenses POST upsert]", upsertErr.message);
    return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  // Derive action label for the history record
  let action = "assign";
  if (existing) {
    if (status === "invalid")                        action = "withdraw";
    else if (tier !== existing.tier)                 action = "tier_change";
    else if (expiresAt !== (existing.expires_at ?? null)) action = "extend";
    else if ((tokenBalance ?? 0) !== (existing.token_balance ?? 0)) action = "token_adjust";
    else                                             action = "status_change";
  }

  // Write history record (non-fatal if it fails)
  await supabase.from("admin_license_history").insert({
    admin_label:        adminLabel ?? "admin",
    user_id:            userId,
    user_email:         userEmail,
    action,
    old_tier:           existing?.tier ?? null,
    new_tier:           tier,
    old_status:         existing?.status ?? null,
    new_status:         status,
    old_expires_at:     existing?.expires_at ?? null,
    new_expires_at:     expiresAt ?? null,
    old_token_balance:  existing?.token_balance ?? null,
    new_token_balance:  tokenBalance ?? 0,
    notes:              notes ?? null,
  }).then(({ error: hErr }) => {
    if (hErr) console.error("[admin/licenses POST history]", hErr.message);
  });

  return NextResponse.json({ ok: true, action });
}
