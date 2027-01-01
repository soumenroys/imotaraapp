// src/app/api/history/route.ts
import { isAdminRequest, isProd } from "@/lib/prodGuard";
import { NextResponse } from "next/server";
import type { EmotionRecord } from "@/types/history";
import { getLicenseMode } from "@/lib/imotara/license";
import { resolveUserTier } from "@/lib/imotara/org";
import { historyRetentionCutoff } from "@/lib/imotara/serverGate";
import { normaliseTier, LicenseTier } from "@/types/license";
import {
  getAllRecords,
  getRecordsSince,
  upsertRecords,
  clearAllRecords,
  clearRecordsByScope,
} from "./store";
import { supabaseServer } from "@/lib/supabaseServer";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { supabaseUserServer } from "@/lib/supabase/userServer";

/* ----------------------------------------------------------------------------
 * Helpers
 * --------------------------------------------------------------------------*/

const USER_SCOPE_HEADER = "x-imotara-user";

function sanitizeScope(raw: string | null): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  // keep it simple + safe for PK prefix
  return s.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
}

function scopedId(scope: string, id: string): string {
  return `${scope}:${id}`;
}

function unscopedId(scope: string, id: string): string {
  const p = `${scope}:`;
  return id.startsWith(p) ? id.slice(p.length) : id;
}

async function getScopeFromRequest(req: Request): Promise<string> {
  // 1) Bearer token (mobile) — validate against Supabase, use real user ID as scope
  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  if (bearerToken) {
    const { data } = await supabaseServer.auth.getUser(bearerToken);
    if (data?.user?.id) return sanitizeScope(data.user.id);
  }

  // 2) Cookie session (web, signed-in users) — use real user ID as scope
  try {
    const supabase = await supabaseUserServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.id) return sanitizeScope(user.id);
  } catch {
    // no cookie session
  }

  // 3) Anonymous fallback — client-supplied header (local-only users without an account)
  return sanitizeScope(req.headers.get(USER_SCOPE_HEADER));
}


/**
 * Coerce a loose object into a strict EmotionRecord or return null if invalid.
 * Keeps /api/history tolerant to older/mobile payload shapes.
 */
function coerceEmotionRecord(input: any): EmotionRecord | null {
  if (!input || typeof input !== "object") return null;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!id) return null;

  // Web sends: { message }
  // Mobile sends: { text }
  const message =
    typeof input.message === "string"
      ? input.message
      : typeof input.text === "string"
        ? input.text
        : "";

  if (!message) return null;

  const emotion =
    typeof input.emotion === "string" && input.emotion.trim()
      ? (input.emotion as any)
      : "neutral";

  const intensity =
    typeof input.intensity === "number" && Number.isFinite(input.intensity)
      ? input.intensity
      : undefined;

  const createdAtCandidate =
    typeof input.createdAt === "number" && Number.isFinite(input.createdAt)
      ? input.createdAt
      : typeof input.timestamp === "number" && Number.isFinite(input.timestamp)
        ? input.timestamp
        : Date.now();

  const updatedAtCandidate =
    typeof input.updatedAt === "number" && Number.isFinite(input.updatedAt)
      ? input.updatedAt
      : createdAtCandidate;

  const rec: EmotionRecord = {
    id,
    message,
    emotion,
    intensity,
    createdAt: createdAtCandidate,
    updatedAt: updatedAtCandidate,
  };

  // Optional: source (web) / from (mobile)
  if (input.source || input.from) {
    (rec as any).source = (input.source ?? input.from) as any;
  }

  // Optional: deleted
  if (input.deleted === true) {
    rec.deleted = true;
  }

  // Optional pass-through fields (safe)
  if (typeof input.sessionId === "string") rec.sessionId = input.sessionId;
  if (typeof input.messageId === "string") rec.messageId = input.messageId;
  if (typeof input.chatMessageId === "string") rec.chatMessageId = input.chatMessageId;
  if (Array.isArray(input.tags)) (rec as any).tags = input.tags;

  return rec;
}

function coerceRecordsFromBody(body: any): EmotionRecord[] {
  // New preferred: { records: EmotionRecord[] }
  if (body && typeof body === "object" && Array.isArray(body.records)) {
    return body.records.map(coerceEmotionRecord).filter(Boolean) as EmotionRecord[];
  }

  // Old compat: EmotionRecord[]
  if (Array.isArray(body)) {
    return body.map(coerceEmotionRecord).filter(Boolean) as EmotionRecord[];
  }

  // Mobile compat: single record-ish object
  const single = coerceEmotionRecord(body);
  return single ? [single] : [];
}

/**
 * Last-write-wins upsert for a single record.
 * Behavior preserved from the previous in-memory approach:
 * newer updatedAt (or createdAt) wins.
 */
async function upsertLWW(incoming: EmotionRecord): Promise<void> {
  const all = await getAllRecords();
  const existing = all.find((r) => r.id === incoming.id);

  if (!existing) {
    await upsertRecords([incoming]);
    return;
  }

  const existingTime = (existing.updatedAt ?? existing.createdAt ?? 0) as number;
  const incomingTime = (incoming.updatedAt ?? incoming.createdAt ?? 0) as number;

  if (incomingTime >= existingTime) {
    await upsertRecords([incoming]);
  }
}

/**
 * DEV ONLY helper:
 * bump updatedAt for the most-recent N records to simulate server-newer conflicts.
 * Preserves your existing dev_touchN behavior.
 */
async function touchRecent(n: number): Promise<string[]> {
  if (!Number.isFinite(n) || n <= 0) return [];

  const now = Date.now();
  const all = await getAllRecords();

  const sorted = all.sort(
    (a: EmotionRecord, b: EmotionRecord) =>
      ((b.updatedAt ?? 0) as number) - ((a.updatedAt ?? 0) as number)
  );

  const picked = sorted.slice(0, n);

  const bumped = picked.map<EmotionRecord>((rec: EmotionRecord) => ({
    ...rec,
    updatedAt: now,
  }));

  await upsertRecords(bumped);

  return picked.map((r: EmotionRecord) => r.id);
}

/* ----------------------------------------------------------------------------
 * GET /api/history
 * Query:
 *   mode=array            -> return raw array (back-compat / easier debugging)
 *   since=<ms>            -> return records updated after ms (array mode only)
 *   dev_touchN=<int>      -> DEV ONLY: bump updatedAt on top-N records
 *   dev_wipe=1            -> DEV ONLY: clear the store
 *
 * Default response (envelope):
 *   { records, syncToken?: string, serverTs: number, serverCount?: number }
 * --------------------------------------------------------------------------*/
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  // DEV: wipe all records
  // DEV toggles (blocked in production unless admin header is present)
  const admin = isAdminRequest(request);

  const devWipe = searchParams.get("dev_wipe") === "1";
  if (devWipe) {
    if (isProd() && !admin) {
      return new NextResponse("Not Found", { status: 404 });
    }
    await clearAllRecords();
    return NextResponse.json(
      { ok: true, wiped: true, serverTs: Date.now() },
      { status: 200 }
    );
  }

  const touchN = Number(searchParams.get("dev_touchN") ?? "0");
  if (Number.isFinite(touchN) && touchN > 0) {
    if (isProd() && !admin) {
      return new NextResponse("Not Found", { status: 404 });
    }
    const ids = await touchRecent(touchN);
    return NextResponse.json(
      { ok: true, touched: ids, serverTs: Date.now() },
      { status: 200 }
    );
  }

  const mode = searchParams.get("mode") ?? "envelope";
  const since = Number(searchParams.get("since") ?? "0");

  // Array mode — admin-only in all environments (returns all users' records)
  if (mode === "array") {
    if (!admin) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (Number.isFinite(since) && since > 0) {
      const rows = await getRecordsSince(since);
      return NextResponse.json(rows, { status: 200 });
    }
    const rows = await getAllRecords();
    return NextResponse.json(rows, { status: 200 });
  }

  // Default envelope mode
  const scope = await getScopeFromRequest(request);

  // 🔒 safety: unscoped reads would return all users' records
  if (!scope) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let records = await getAllRecords();
  const serverTs = Date.now();

  records = records
    .filter((r: EmotionRecord) => typeof r.id === "string" && r.id.startsWith(`${scope}:`))
    .map((r: EmotionRecord) => ({ ...r, id: unscopedId(scope, r.id) }));

  // ── History retention gate (Phase 3) ─────────────────────────────────────
  // Only enforces when LICENSE_MODE=enforce. Off/log mode: no cutoff applied.
  // #361 step 19: with tokens, history older than 7 days is free for everyone — no cutoff.
  if (getLicenseMode() === "enforce" && !tokensEnabled()) {
    try {
      /**
       * 🔴 `scope` IS NOT ALWAYS A USER ID. The old comment here said it was,
       * and that was true for paths 1 and 2 of getScopeFromRequest only.
       * Path 3 is the anonymous fallback — a CLIENT-SUPPLIED device id for
       * people with no account at all. Feeding that to resolve_user_tier()
       * made Postgres throw:
       *
       *   [resolveUserTier] Error: invalid input syntax for type uuid:
       *   "9c95oyeo5u-muz8zub2"      (14x on /api/history, 2026-10-08)
       *
       * ✅ The OUTCOME was already correct — resolveUserTier catches and
       * returns { ok:false }, so the tier fell through to "free" and the
       * 7-day cutoff was applied exactly as it should be. There was no
       * licensing bypass here.
       *
       * ⚠️ The harm was the noise. Fourteen scary-looking uuid errors per
       * morning is how a REAL error gets missed — and one was: the total AI
       * outage the same night sat in the same error list.
       *
       * A device id can never hold a licence, so skip the round trip and say
       * "free" directly. Same answer, no RPC, no false alarm.
       */
      const looksLikeUserId =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(scope);
      const tierResult = looksLikeUserId
        ? await resolveUserTier(scope)
        : ({ ok: false, error: "anonymous device scope — no licence possible" } as const);
      const tier = normaliseTier(tierResult.ok ? tierResult.data.effectiveTier : "free");
      const cutoff = historyRetentionCutoff(tier);
      if (cutoff !== null) {
        const cutoffMs = cutoff.getTime();
        records = records.filter((r: EmotionRecord) => {
          const ts = (r.updatedAt ?? r.createdAt ?? 0) as number;
          return ts >= cutoffMs;
        });
      }
    } catch {
      // Fail open — don't block history on tier resolution error
    }
  }

  // Preserve prior semantics: count excludes deleted
  const serverCount = records.filter((r: EmotionRecord) => r.deleted !== true).length;

  const envelope = {
    records,
    // serverTs acts as a simple syncToken for this server
    syncToken: String(serverTs),
    serverTs,
    serverCount,
  };

  return NextResponse.json(envelope, { status: 200 });
}

/* ----------------------------------------------------------------------------
 * POST /api/history
 * Body (back-compat):
 *   - NEW preferred: { records: EmotionRecord[] }
 *   - OLD (compat):  EmotionRecord[]
 *   - Mobile:        { id, text, from, timestamp, emotion, intensity }
 *
 * Response:
 *   { ok: true, acceptedIds: string[], serverTs: number, serverCount?: number }
 * --------------------------------------------------------------------------*/
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const records = coerceRecordsFromBody(body);
    const scope = await getScopeFromRequest(request);

    // Preserve LWW semantics record-by-record (safer than blind batch overwrite)
    for (const rec of records) {
      if (scope && rec?.id) {
        // Store scoped ID in DB, but keep client-visible IDs unscoped
        rec.id = scopedId(scope, String(rec.id));
      }
      await upsertLWW(rec);
    }


    const serverTs = Date.now();

    // Preserve prior semantics: count excludes deleted
    const all = await getAllRecords();
    const serverCount = all.filter((r: EmotionRecord) => r.deleted !== true).length;

    return NextResponse.json(
      {
        ok: true,
        acceptedIds: records.map((r) => (scope ? unscopedId(scope, r.id) : r.id)),
        serverTs,
        serverCount,
      },
      { status: 200 }
    );
  } catch (err) {
    const PROD = process.env.NODE_ENV === "production";
    const SHOULD_LOG = !PROD && process.env.NODE_ENV !== "test";

    if (SHOULD_LOG) {
      console.warn("POST /api/history error:", String(err));
    }

    return NextResponse.json(
      { ok: false, acceptedIds: [], serverTs: Date.now() },
      { status: 400 }
    );
  }
}

/* ----------------------------------------------------------------------------
 * DELETE /api/history
 * Clears all history records. Called by clearHistory() on client.
 * --------------------------------------------------------------------------*/
export async function DELETE(request: Request) {
  try {
    if (isAdminRequest(request)) {
      // Admin-only: wipe the entire table
      await clearAllRecords();
      return NextResponse.json({ ok: true, clearedAt: Date.now() }, { status: 200 });
    }

    // User-scoped: delete only the requesting user's records
    const scope = await getScopeFromRequest(request);
    if (!scope) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    await clearRecordsByScope(scope);
    return NextResponse.json({ ok: true, clearedAt: Date.now() }, { status: 200 });
  } catch (err) {
    const PROD = process.env.NODE_ENV === "production";
    const SHOULD_LOG = !PROD && process.env.NODE_ENV !== "test";

    if (SHOULD_LOG) {
      console.warn("DELETE /api/history error:", String(err));
    }

    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
