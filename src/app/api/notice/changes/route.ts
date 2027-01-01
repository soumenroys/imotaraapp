// GET /api/notice/changes?lang=bn&tz=Europe/Berlin&app=1.8.1[&preview=1]
// #361 step 32 (owner 01 Jan 2027): the "What's changing" notice for THIS person, ready to show —
// the same answer for the web chat, the phone and tablet apps and TV (card A + the full page).
//   { ok, show:false }                       outside the notice window (dates not set, or past Day 30)
//   { ok, show:true, notice: BuiltNotice }   inside it, in the person's language, with only their lines
// ?preview=1 from an internal account (app_metadata.imotara_internal) shows it any time, with sample
// dates until the real ones are set — so every device can be checked before the notice day.
// Personal (their groups) ⇒ never cached. Nothing here writes anything.
// ⛔ Any read that fails only drops that person's extra line (the common text still shows), never errors.

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { requestUser } from "@/lib/imotara/requestUser";
import { isInternalAccount } from "@/lib/analytics/internalVisitor";
import { resolveUserTier } from "@/lib/imotara/org";
import { buildNotice, isOldApp, noticeDates, noticeLive, sampleDates, type NoticeFacts } from "@/lib/imotara/changesNotice";
import { NOTICE_EN, noticeText } from "@/lib/imotara/changesNoticeText";

export const dynamic = "force-dynamic";

const send = (body: Record<string, unknown>) =>
  NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });

export async function GET(req: Request) {
  const url = new URL(req.url);
  const now = new Date();
  const live = noticeLive(now);
  const wantsPreview = url.searchParams.get("preview") === "1";
  if (!live && !wantsPreview) return send({ ok: true, show: false });

  const user = await requestUser(req);
  const preview = !live && wantsPreview && isInternalAccount(user);
  if (!live && !preview) return send({ ok: true, show: false });
  const dates = noticeDates() ?? sampleDates(now);

  const facts: NoticeFacts = {
    guest: !user || !!(user as { is_anonymous?: boolean }).is_anonymous,
    grandfather: false,
    paid: false,
    credits: 0,
    family: false,
    oldApp: isOldApp(url.searchParams.get("app")),
  };
  if (user?.id && !facts.guest) {
    const admin = getSupabaseAdmin();
    const uid = user.id;
    await Promise.all([
      (async () => {
        try {
          const { data } = await admin.from("licenses").select("source, token_balance").eq("user_id", uid).maybeSingle();
          facts.grandfather = data?.source === "grandfather";
          const n = Number(data?.token_balance ?? 0);
          facts.credits = Number.isInteger(n) && n > 0 ? n : 0;
        } catch { /* common text only */ }
      })(),
      (async () => {
        try {
          const r = await resolveUserTier(uid);
          if (r.ok) facts.paid = r.data.effectiveTier !== "free" || (!!r.data.expiresAt && new Date(r.data.expiresAt) > now);
        } catch { /* common text only */ }
      })(),
      (async () => {
        try {
          const { count } = await admin
            .from("connect_family_links")
            .select("id", { count: "exact", head: true })
            .eq("status", "accepted")
            .or(`elder_id.eq.${uid},relative_id.eq.${uid}`);
          facts.family = (count ?? 0) > 0;
        } catch { /* common text only */ }
      })(),
    ]);
  }

  const { lang, text } = await noticeText(url.searchParams.get("lang"));
  const notice = buildNotice({ text, en: NOTICE_EN, lang, dates, facts, tz: url.searchParams.get("tz"), now });
  return send({ ok: true, show: true, preview, notice });
}
