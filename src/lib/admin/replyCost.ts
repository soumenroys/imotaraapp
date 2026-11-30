// src/lib/admin/replyCost.ts
//
// #180 (owner, 30 Nov 2026): "what does one reply / one conversation / one user cost us?" — so a rise in
// the bill is seen on Admin the same day, and so pricing can be judged against real usage.
//
// 🔑 ESTIMATE, NOT A METER. We do not record tokens per reply yet (that touches the reply path ⇒ built and
// tested in January). Cost here = our own reply COUNT × the cost per reply MEASURED from the provider's bill
// (live key only, test keys excluded). Measured 30 Nov 2026 for 1–30 Nov: $41.49 / 891 replies = $0.0466.
// Re-measure monthly and store it in app_settings "reply_cost" — no deploy needed:
//   { "usdPerReply": 0.0466, "inrPerUsd": 90, "measuredOn": "2026-11-30", "basis": "Nov 2026 bill / replies" }
//
// ⚠️ Read-only, Admin only. Nothing here touches the reply path, quotas or anything a user sees.

import type { SupabaseClient } from "@supabase/supabase-js";

export const REPLY_COST_KEY = "reply_cost";

export type ReplyCostRate = { usdPerReply: number; inrPerUsd: number; measuredOn: string; basis: string };

export const DEFAULT_REPLY_COST: ReplyCostRate = {
  usdPerReply: 0.0466,
  inrPerUsd: 90,
  measuredOn: "2026-11-30",
  basis: "Nov 2026 live-key bill $41.49 / 891 replies",
};

/** A new conversation starts after this long without a reply from the same person. */
export const CONVERSATION_GAP_MS = 30 * 60 * 1000;

/** The stored rate, or the default for anything missing or not a sane positive number. */
export function rateFrom(value: unknown): ReplyCostRate {
  const v = (value ?? {}) as Partial<Record<keyof ReplyCostRate, unknown>>;
  const pos = (x: unknown, max: number) => typeof x === "number" && Number.isFinite(x) && x > 0 && x < max;
  const usd = pos(v.usdPerReply, 5) ? (v.usdPerReply as number) : null;
  return {
    usdPerReply: usd ?? DEFAULT_REPLY_COST.usdPerReply,
    inrPerUsd: pos(v.inrPerUsd, 1000) ? (v.inrPerUsd as number) : DEFAULT_REPLY_COST.inrPerUsd,
    // A stored date/basis only describes a stored rate — never pair them with the default number.
    measuredOn: usd !== null && typeof v.measuredOn === "string" ? v.measuredOn : DEFAULT_REPLY_COST.measuredOn,
    basis: usd !== null && typeof v.basis === "string" ? v.basis : DEFAULT_REPLY_COST.basis,
  };
}

/** ⛔ Any failure ⇒ the default rate: the dashboard never errors because of this box. */
export async function readReplyCostRate(db: SupabaseClient): Promise<ReplyCostRate> {
  try {
    const { data } = await db.from("app_settings").select("value").eq("key", REPLY_COST_KEY).maybeSingle();
    return rateFrom(data?.value);
  } catch {
    return DEFAULT_REPLY_COST;
  }
}

export type ReplyEvent = { user_id: string; event_type: string | null; created_at: string };

export type ReplyCostSummary = {
  rate: ReplyCostRate;
  inrPerReply: number;
  replies: number;
  people: number;
  conversations: number;
  repliesPerConversation: number | null;
  costUsd: number;
  costInr: number;
  inrPerConversation: number | null;
  inrPerPerson: number | null;
  /** Replies per person in the window — median, 90th percentile, busiest. */
  perPerson: { median: number; p90: number; max: number } | null;
  /** Busiest person's cost in the window — the heavy-user risk. */
  busiestPersonInr: number | null;
  daily: { date: string; replies: number; costInr: number }[];
  teamReplies: number;
  teamCostInr: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * `rows` = the window's events with team accounts ALREADY removed; `teamReplies` = their chat replies
 * (shown apart: they are on the bill but are not product usage). `dayKeys` = the window's days, oldest first.
 */
export function summariseReplyCost(
  rows: ReplyEvent[],
  rate: ReplyCostRate,
  dayKeys: string[],
  teamReplies = 0,
): ReplyCostSummary {
  const inrPerReply = rate.usdPerReply * rate.inrPerUsd;
  const replies = rows.filter((r) => r.event_type === "chat_reply");

  const times = new Map<string, number[]>();
  for (const r of replies) {
    const t = Date.parse(r.created_at);
    if (!Number.isFinite(t)) continue;
    if (!times.has(r.user_id)) times.set(r.user_id, []);
    times.get(r.user_id)!.push(t);
  }

  let conversations = 0;
  const counts: number[] = [];
  for (const ts of times.values()) {
    ts.sort((a, b) => a - b);
    conversations += 1;
    for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > CONVERSATION_GAP_MS) conversations += 1;
    counts.push(ts.length);
  }
  counts.sort((a, b) => a - b);
  const at = (p: number) => counts[Math.min(counts.length - 1, Math.floor(p * counts.length))];

  const perDay = new Map(dayKeys.map((k) => [k, 0]));
  for (const r of replies) {
    const k = r.created_at.slice(0, 10);
    if (perDay.has(k)) perDay.set(k, perDay.get(k)! + 1);
  }

  const n = replies.length;
  const people = times.size;
  return {
    rate,
    inrPerReply: round2(inrPerReply),
    replies: n,
    people,
    conversations,
    repliesPerConversation: conversations ? Math.round((n / conversations) * 10) / 10 : null,
    costUsd: round2(n * rate.usdPerReply),
    costInr: Math.round(n * inrPerReply),
    inrPerConversation: conversations ? round2((n / conversations) * inrPerReply) : null,
    inrPerPerson: people ? round2((n / people) * inrPerReply) : null,
    perPerson: counts.length ? { median: at(0.5), p90: at(0.9), max: counts[counts.length - 1] } : null,
    busiestPersonInr: counts.length ? Math.round(counts[counts.length - 1] * inrPerReply) : null,
    daily: [...perDay.entries()].map(([date, c]) => ({ date, replies: c, costInr: Math.round(c * inrPerReply) })),
    teamReplies,
    teamCostInr: Math.round(teamReplies * inrPerReply),
  };
}
