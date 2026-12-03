// src/lib/imotara/replyVarietyStore.ts
//
// #228 step 2 — read / save the per-person variety record (table
// public.reply_variety, docs/sql/reply_variety.sql).
//
// 🔑 OFF unless IMOTARA_REPLY_VARIETY === "on" (stays off until the January
// 22-language old-vs-new proof). 🔑 FAIL-SOFT everywhere: no table, no row,
// slow database, bad JSON ⇒ an empty record and a reply exactly as today.
// A variety helper must never delay, change or break a reply.
// ⛔ This file only stores LABELS. It never chooses a therapeutic tool and is
// never consulted on crisis/safety turns (owner, 3 Dec 2026).

import {
  emptyVarietyRecord,
  recordReplyUsage,
  sanitiseVarietyRecord,
  type VarietyRecord,
  type ReplyEnding,
} from "@/lib/imotara/replyVariety";

export const REPLY_VARIETY_TABLE = "reply_variety";
/** Longest a reply may wait for the record before going on without it. */
export const LOAD_TIMEOUT_MS = 800;

export function isReplyVarietyOn(env: Record<string, string | undefined> = process.env): boolean {
  return (env.IMOTARA_REPLY_VARIETY ?? "").trim().toLowerCase() === "on";
}

/** The part of a Supabase client used here (keeps tests free of the network). */
export type VarietyDb = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, v: string) => {
        maybeSingle: () => PromiseLike<{ data: { record?: unknown } | null; error: unknown }>;
      };
    };
    upsert: (
      row: Record<string, unknown>,
      opts?: { onConflict?: string },
    ) => PromiseLike<{ error: unknown }>;
  };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadVarietyRecord(
  db: VarietyDb,
  userId: string | null | undefined,
  now: number = Date.now(),
  timeoutMs: number = LOAD_TIMEOUT_MS,
): Promise<VarietyRecord> {
  if (!userId || !UUID.test(userId)) return emptyVarietyRecord();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const query = Promise.resolve(
      db.from(REPLY_VARIETY_TABLE).select("record").eq("user_id", userId).maybeSingle(),
    );
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    });
    const res = await Promise.race([query, timeout]);
    if (!res || res.error || !res.data) return emptyVarietyRecord();
    return sanitiseVarietyRecord(res.data.record, now);
  } catch {
    return emptyVarietyRecord();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Add what this reply used and save. Call AFTER the reply is sent (never on
 * the reply's path). Two replies racing can lose one label — harmless.
 * Returns the saved record, or null if nothing was saved.
 */
export async function saveReplyUsage(
  db: VarietyDb,
  userId: string | null | undefined,
  previous: VarietyRecord | null,
  replyText: string,
  now: number = Date.now(),
  ending?: ReplyEnding | null,
): Promise<VarietyRecord | null> {
  if (!userId || !UUID.test(userId) || !String(replyText ?? "").trim()) return null;
  try {
    const record = recordReplyUsage(previous, replyText, now, ending);
    const { error } = await db
      .from(REPLY_VARIETY_TABLE)
      .upsert({ user_id: userId, record, updated_at: new Date(now).toISOString() }, { onConflict: "user_id" });
    return error ? null : record;
  } catch {
    return null;
  }
}
