// GET  /api/connect/family — my connection code, my family links (both sides), prices
// POST /api/connect/family — { action: "request" | "respond" | "remove" | "schedule" | "rotate_code", … }
// #309 family in Connect (owner 23–24 Dec 2026). Auth required. Tables: docs/sql/connect_v49_family_links.sql
//
//   request     { relation, codeOrEmail, guardianConsent? }  — a registered relative names the elder
//   respond     { linkId, accept, guardianConsent? }          — the elder accepts / declines
//   remove      { linkId }                                    — either side ends the link
//   schedule    { linkId, windows }                           — the relative's FAMILY schedule (null / [] = any time)
//   rotate_code {}                                            — new connection code (the old one stops working)

export const maxDuration = 30;

import { NextRequest, NextResponse, after } from "next/server";
import { syncFamilySeats } from "@/lib/connect/familySeats";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { returnFamilyTokens, familyTokenBalance, familyTokenRate } from "@/lib/connect/familyTokens";
import { callCols, endFamilyCall, notifyFamilyRequest, type FamilyCall } from "@/lib/connect/familyCalls";
import { connectAgeOf, UNDER_13_MESSAGE } from "@/lib/connect/ageGate";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import {
  getOrCreateCode, rotateCode, userIdByCode, userIdByEmail, normaliseCode, looksLikeEmail,
  isFamilyRelation, linkState, getFamilyPrices, familyWindowsError, RELATION_LABEL, effectiveFamilyPrices,
  type LinkRow, type FamilyRelation,
} from "@/lib/connect/family";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_OPEN_REQUESTS = 20;
const LINK_COLS =
  "id, elder_id, relative_id, relation, named_by, status, guardian_consent, family_availability_windows, created_at, decided_at, family_prices";

function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

/** Under 18 by the Connect age gate ⇒ family use needs a parent's / guardian's OK (owner: 13+ with consent). */
function isMinor(meta: Record<string, unknown> | undefined): boolean {
  return connectAgeOf(meta) !== "adult";
}

function personName(meta: Record<string, unknown> | undefined, email: string | undefined): string {
  const n = String(meta?.full_name ?? meta?.name ?? "").trim();
  if (n) return n.slice(0, 80);
  const local = (email ?? "").split("@")[0];
  return local ? local.slice(0, 2) + "…" : "Family member";
}

export async function GET(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return bad("Authentication required", 401);
  const db = getSupabaseAdmin();

  try {
    const [code, prices, linksRes] = await Promise.all([
      getOrCreateCode(db, user.id),
      getFamilyPrices(db),
      db.from("connect_family_links")
        .select(LINK_COLS)
        .or(`elder_id.eq.${user.id},relative_id.eq.${user.id}`)
        .in("status", ["pending", "accepted"])
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (linksRes.error) throw new Error(linksRes.error.message);
    const links = (linksRes.data ?? []) as unknown as LinkRow[];

    const relativeIds = [...new Set(links.map((l) => l.relative_id))];
    const elderIds = [...new Set(links.map((l) => l.elder_id))];

    // Relatives: their current Connect entry (name + approval). Elders: admin approval + account name.
    const relInfo = new Map<string, { name: string; status: string | null }>();
    await Promise.all(relativeIds.map(async (id) => {
      const { data } = await currentConsultant<{ display_name: string; status: string }>(db, id, "display_name, status");
      relInfo.set(id, { name: data?.display_name ?? "Family member", status: data?.status ?? null });
    }));
    const elderStatus = new Map<string, string>();
    if (elderIds.length) {
      const { data } = await db.from("connect_family_elders").select("user_id, status").in("user_id", elderIds);
      for (const r of data ?? []) elderStatus.set(r.user_id as string, r.status as string);
    }
    const elderName = new Map<string, string>();
    await Promise.all(elderIds.map(async (id) => {
      const { data } = await db.auth.admin.getUserById(id);
      elderName.set(id, personName(data?.user?.user_metadata as Record<string, unknown> | undefined, data?.user?.email));
    }));
    const balances = new Map<string, number>();
    const linkIds = links.map((l) => l.id);
    if (linkIds.length) {
      const { data } = await db.from("connect_family_wallet").select("link_id, balance_paise").in("link_id", linkIds);
      for (const r of data ?? []) balances.set(r.link_id as string, Number(r.balance_paise) || 0);
    }
    // #361 step 21: each link's token balance (only while tokens are on).
    const tokenBal = new Map<string, number>();
    if (tokensEnabled() && linkIds.length) {
      await Promise.all(linkIds.map(async (id) => {
        const n = await familyTokenBalance(db, id);
        if (n != null) tokenBal.set(id, n);
      }));
    }

    const out = links.map((l) => {
      const iAmElder = l.elder_id === user.id;
      const rel = relInfo.get(l.relative_id);
      return {
        id: l.id,
        myRole: iAmElder ? "elder" : "relative",
        relation: l.relation,
        relationLabel: RELATION_LABEL[l.relation as FamilyRelation] ?? "Relative",
        otherName: iAmElder ? (rel?.name ?? "Family member") : (elderName.get(l.elder_id) ?? "Family member"),
        state: linkState(l, rel?.status ?? null, elderStatus.get(l.elder_id) ?? null),
        familySchedule: l.family_availability_windows ?? null,
        balancePaise: balances.get(l.id) ?? 0,
        ...(tokenBal.has(l.id) && { tokens: tokenBal.get(l.id) }),
        prices: effectiveFamilyPrices(prices, l.family_prices),
        createdAt: l.created_at,
      };
    });

    const { data: me } = await currentConsultant<{ status: string }>(db, user.id, "status");
    // #309 ⑦ self-heal: a link may have gone live (or ended) through a path without a hook.
    after(() => syncFamilySeats(db, user.id));
    return NextResponse.json({
      ok: true,
      code,
      prices,
      // #361 step 21: tokens a minute per kind of call, so the page can say "≈ N minutes".
      ...(tokensEnabled() && {
        tokenRates: {
          chat: await familyTokenRate(db, "chat"), audio: await familyTokenRate(db, "audio"), video: await familyTokenRate(db, "video"),
        },
      }),
      canAddFamily: me?.status === "pending" || me?.status === "approved",
      myElderStatus: elderStatus.get(user.id) ?? null,
      links: out,
    });
  } catch (e) {
    console.error("[family/GET]", e instanceof Error ? e.message : e);
    return bad("Could not load your family. Please try again.", 500);
  }
}

export async function POST(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return bad("Authentication required", 401);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") return bad("Invalid body");
  const db = getSupabaseAdmin();

  try {
    switch (body.action) {
      case "rotate_code": {
        const code = await rotateCode(db, user.id);
        return NextResponse.json({ ok: true, code });
      }

      case "request": {
        if (!isFamilyRelation(body.relation)) return bad("Please choose how you are related.");
        if (connectAgeOf(user.user_metadata) === "under_13") return bad(UNDER_13_MESSAGE, 403); // #309 ⑧
        if (isMinor(user.user_metadata) && body.guardianConsent !== true) {
          return bad("Under 18: a parent or guardian needs to agree first.");
        }
        // The relative registers through normal Connect registration first (owner: full checks + admin OK).
        const { data: me } = await currentConsultant<{ status: string }>(db, user.id, "status");
        if (!me || (me.status !== "pending" && me.status !== "approved")) {
          return bad("Please register in Connect first, then add your family.", 403);
        }
        const { count } = await db.from("connect_family_links")
          .select("id", { count: "exact", head: true })
          .eq("relative_id", user.id).eq("status", "pending");
        if ((count ?? 0) >= MAX_OPEN_REQUESTS) return bad("You have too many requests waiting. Please wait for some answers first.");

        const raw = String(body.codeOrEmail ?? "").trim().slice(0, 254);
        const code = normaliseCode(raw);
        let elderId: string | null = null;
        let namedBy: "code" | "email";
        if (code) {
          namedBy = "code";
          elderId = await userIdByCode(db, code);
          if (!elderId) return bad("That code was not found. Please check it with your family member.");
        } else if (looksLikeEmail(raw)) {
          namedBy = "email";
          elderId = await userIdByEmail(db, raw);
          // Never tell whether an email has an account (privacy): same answer either way.
          if (!elderId) return NextResponse.json({ ok: true, sent: true });
        } else {
          return bad("Please enter the 8-character code or an email address.");
        }
        if (elderId === user.id) return bad("You cannot add yourself.");

        const { data: existing } = await db.from("connect_family_links")
          .select("id, status")
          .eq("elder_id", elderId).eq("relative_id", user.id)
          .in("status", ["pending", "accepted"]).limit(1);
        if (existing?.length) {
          return namedBy === "email"
            ? NextResponse.json({ ok: true, sent: true })
            : bad("You are already connected, or a request is waiting.");
        }

        // #332 F4: one notice per pair a day — cancelling and asking again must
        // not become a way to send the same person mail after mail.
        const { count: recent } = await db.from("connect_family_links")
          .select("id", { count: "exact", head: true })
          .eq("elder_id", elderId).eq("relative_id", user.id)
          .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());
        const notify = (recent ?? 0) === 0;

        const { error } = await db.from("connect_family_links").insert({
          elder_id: elderId,
          relative_id: user.id,
          relation: body.relation,
          named_by: namedBy,
          guardian_consent: body.guardianConsent === true,
        });
        if (error) throw new Error(error.message);
        // #332 F4: the person asked hears about it (push + email), not only on the Family tab.
        const eid = elderId;
        if (notify) after(() => notifyFamilyRequest(db, { elderId: eid, relativeId: user.id }));
        return NextResponse.json({ ok: true, sent: true });
      }

      case "respond": {
        const linkId = String(body.linkId ?? "");
        if (!UUID_RE.test(linkId)) return bad("Request not found.");
        const { data: link } = await db.from("connect_family_links")
          .select("id, elder_id, relative_id, status").eq("id", linkId).maybeSingle();
        if (!link || link.elder_id !== user.id || link.status !== "pending") return bad("Request not found.", 404);
        const accept = body.accept === true;
        if (accept && connectAgeOf(user.user_metadata) === "under_13") return bad(UNDER_13_MESSAGE, 403); // #309 ⑧
        if (accept && isMinor(user.user_metadata) && body.guardianConsent !== true) {
          return bad("Under 18: a parent or guardian needs to agree first.");
        }
        const now = new Date().toISOString();
        const { error } = await db.from("connect_family_links")
          .update({ status: accept ? "accepted" : "declined", decided_at: now })
          .eq("id", linkId).eq("status", "pending");
        if (error) throw new Error(error.message);
        if (accept) {
          // One admin approval per elder (owner Q5), one shared balance per link (Q3).
          await db.from("connect_family_elders").upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
          await db.from("connect_family_wallet").upsert({ link_id: linkId }, { onConflict: "link_id", ignoreDuplicates: true });
          after(() => syncFamilySeats(db, String(link.relative_id))); // #309 ⑦ care-home seat
        }
        return NextResponse.json({ ok: true });
      }

      case "remove": {
        const linkId = String(body.linkId ?? "");
        if (!UUID_RE.test(linkId)) return bad("Link not found.");
        const { data: link } = await db.from("connect_family_links")
          .select("id, elder_id, relative_id, status").eq("id", linkId).maybeSingle();
        if (!link || (link.elder_id !== user.id && link.relative_id !== user.id) ||
            (link.status !== "pending" && link.status !== "accepted")) return bad("Link not found.", 404);
        const { error } = await db.from("connect_family_links")
          .update({ status: "removed", removed_at: new Date().toISOString(), removed_by: user.id })
          .eq("id", linkId);
        if (error) throw new Error(error.message);
        // A call still open on this link ends now, charging only what was used (review 24 Dec).
        const { data: open } = await db.from("connect_family_calls").select(callCols())
          .eq("link_id", linkId).in("status", ["ringing", "active"]);
        for (const c of (open ?? []) as unknown as FamilyCall[]) await endFamilyCall(db, c, user.id, "link_not_live");
        // #361 step 21 (plan J13): the link's unused TOKENS go back to each buyer's own balance now
        // (after the call above was billed). Safe to repeat; a failure is logged, the link stays removed.
        if (tokensEnabled()) {
          const moved = await returnFamilyTokens(db, linkId);
          if (moved == null) console.error("[family/remove] token return failed, link:", linkId);
        }
        // #332 F8 (owner 26 Dec: "Admin decides each time"): what is left of the shared balance is NOT refunded
        // automatically — it stays on the link, and the admin Refunds tool lists removed links that still hold
        // money so the owner decides each one (GET /api/admin/connect/purchase-refund?pending=1).
        after(() => syncFamilySeats(db, String(link.relative_id))); // #309 ⑦ release a care-home seat
        return NextResponse.json({ ok: true });
      }

      case "schedule": {
        const linkId = String(body.linkId ?? "");
        if (!UUID_RE.test(linkId)) return bad("Link not found.");
        const windows = Array.isArray(body.windows) && body.windows.length === 0 ? null : (body.windows ?? null);
        const err = familyWindowsError(windows);
        if (err) return bad(err);
        const { data: link } = await db.from("connect_family_links")
          .select("id, relative_id, status").eq("id", linkId).maybeSingle();
        if (!link || link.relative_id !== user.id ||
            (link.status !== "pending" && link.status !== "accepted")) return bad("Link not found.", 404);
        const { error } = await db.from("connect_family_links")
          .update({ family_availability_windows: windows }).eq("id", linkId);
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true });
      }

      default:
        return bad("Unknown action");
    }
  } catch (e) {
    console.error("[family/POST]", body.action, e instanceof Error ? e.message : e);
    return bad("Something went wrong. Please try again.", 500);
  }
}
