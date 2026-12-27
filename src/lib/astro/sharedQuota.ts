// Owner 27 Dec 2026: a Your stars answer costs THREE times a chat reply. Imotara's free 20 messages a day
// are shared: a chat reply uses 1, a Your stars answer uses 3 (so a full free day = 20 chat replies, or
// 6 stars answers). Past the free 20, a stars answer uses 3 recharge credits. Chat and stars both count
// the day the same way through sharedUnitsToday, so the two pages never disagree.
export const FREE_DAILY_MESSAGES = 20;
export const STARS_ANSWER_COST = 3;

/** Units used from a day's free messages: chat replies + 3 × stars answers. */
export function unitsFrom(chatReplies: number, starsAnswers: number): number {
  return Math.max(0, chatReplies) + STARS_ANSWER_COST * Math.max(0, starsAnswers);
}

/** How many stars answers the free messages left today still cover. */
export function starsAnswersLeft(usedUnits: number, limit: number = FREE_DAILY_MESSAGES): number {
  return Math.max(0, Math.floor((limit - usedUnits) / STARS_ANSWER_COST));
}

type CountQuery = { select: (c: string, o: { count: "exact"; head: true }) => any };
type Db = { from: (t: string) => CountQuery };

/**
 * Today's used units for one person (UTC day, as chat has always counted). Two head counts in parallel.
 * A query that ANSWERS with an error counts 0 (fail open, as before); one that THROWS rejects — callers keep
 * their old handling (no cap on a failed read).
 */
export async function sharedUnitsToday(db: Db, userId: string, sinceIso: string): Promise<number> {
  const count = (type: string) => Promise.resolve(
    db.from("usage_events").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("event_type", type).gte("created_at", sinceIso),
  ).then((r: { count?: number | null }) => r?.count ?? 0);
  const [chat, stars] = await Promise.all([count("chat_reply"), count("astro_ask")]);
  return unitsFrom(chat, stars);
}
