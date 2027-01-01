// GET /api/tokens/history?limit=50
// #361 step 24 (1 Jan 2027): the person's own token lines for the /tokens page (and later the apps) —
// when, how many (+/−), which kind, and why (reason code). NEVER any chat text: a spend line only says
// "chat_reply", never which message. Newest first, at most 100. Refs (payment / message ids) are not sent.
// Switch off ⇒ { enabled:false, lines: [] } with no read at all.

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { requestUser } from "@/lib/imotara/requestUser";
import { tokensEnabled, tokensMode } from "@/lib/imotara/tokensSwitch";
import { tokensScreensFor } from "@/lib/imotara/tokensPreview";

export type TokenHistoryLine = { at: string; delta: number; kind: string; reason: string; pack: string | null };

function send(body: Record<string, unknown>, status = 200) {
  const res = NextResponse.json(body, { status });
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function GET(req: Request) {
  if (!tokensEnabled() && tokensMode() !== "internal") return send({ ok: true, enabled: false, lines: [] });
  const user = await requestUser(req);
  // #361 step 30: IMOTARA_TOKENS=internal ⇒ only our internal accounts get lines (tokensPreview.ts).
  if (!tokensEnabled() && !tokensScreensFor(user)) return send({ ok: true, enabled: false, lines: [] });
  if (!user?.id) return send({ ok: false, error: "sign_in" }, 401);

  const raw = Number(new URL(req.url).searchParams.get("limit") ?? 50);
  const limit = Number.isInteger(raw) && raw >= 1 ? Math.min(raw, 100) : 50;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("token_ledger")
      .select("created_at, delta, kind, reason, meta")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit);
    if (error || !Array.isArray(data)) return send({ ok: false, error: "read_failed" }, 503);
    const lines: TokenHistoryLine[] = data
      .filter((r) => Number(r.delta) !== 0)
      .map((r) => {
        const meta = (r.meta ?? {}) as Record<string, unknown>;
        return {
          at: String(r.created_at),
          delta: Number(r.delta),
          kind: String(r.kind),
          reason: String(r.reason),
          pack: typeof meta.productId === "string" ? meta.productId : null,
        };
      });
    return send({ ok: true, enabled: true, lines });
  } catch {
    return send({ ok: false, error: "read_failed" }, 503);
  }
}
