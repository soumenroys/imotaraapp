/**
 * #361 tokens, Phase 1 step 5 (31 Dec 2026): ONE ID PER MESSAGE + CHARGING THAT TWO QUICK MESSAGES
 * CAN'T BEAT. No price or limit change.
 *
 * The page and the app send one `messageId` per message, the same on the streamed try, the retry and
 * the /api/respond fallback. `imotara_claim_reply` (docs/sql/tokens_p1_claim_reply.sql) then checks
 * "already charged?", counts today and records / deducts in ONE locked step, so:
 *   - two messages sent together can't both slip under the free limit;
 *   - two at once can't spend one credit;
 *   - a message chat-reply already charged is never charged again by /api/respond.
 *
 * If the function is missing or the call fails, `claimReply` answers null and the routes do exactly
 * what they did before (fail open, as the old code did) — so the code can go live before or after
 * the database step.
 */

export type ClaimOutcome = "already" | "uncapped" | "free" | "token" | "limit";

const OUTCOMES: ReadonlySet<string> = new Set(["already", "uncapped", "free", "token", "limit"]);

/** A message ID from a request body, or null. Short, plain characters only (a client-made id). */
export function cleanMessageId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  if (id.length < 8 || id.length > 100) return null;
  return /^[A-Za-z0-9_.:-]+$/.test(id) ? id : null;
}

/**
 * Must the route WAIT for the claim before writing the reply? Only when the person is near or past
 * the free limit — that is where two quick messages could beat it. Well below the limit (or with no
 * limit) the claim runs in the background, exactly as the old usage row was written, so a normal
 * reply is not slowed by even one database trip.
 */
export function mustAwaitClaim(freeLimit: number | null, usedToday: number): boolean {
  if (freeLimit === null) return false;
  return usedToday + CLAIM_MARGIN >= freeLimit;
}

/** How close to the limit counts as "near": more than this many messages at the same moment is not a person typing. */
export const CLAIM_MARGIN = 3;

type RpcDb = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
};

export type ClaimArgs = {
  userId: string;
  messageId: string | null;
  mode: "reply" | "fallback";
  /** null = uncapped (paid, trial, organisation). */
  freeLimit: number | null;
  sinceIso: string;
  platform?: string | null;
  emotion?: string | null;
};

/** The claim, or null when it could not be made (then the caller keeps its old behaviour). */
export async function claimReply(db: RpcDb, a: ClaimArgs): Promise<ClaimOutcome | null> {
  try {
    const { data, error } = await db.rpc("imotara_claim_reply", {
      p_user: a.userId,
      p_message_id: a.messageId,
      p_mode: a.mode,
      p_free_limit: a.freeLimit,
      p_since: a.sinceIso,
      p_platform: a.platform ?? null,
      p_emotion: a.emotion ?? null,
    });
    if (error) return null;
    return typeof data === "string" && OUTCOMES.has(data) ? (data as ClaimOutcome) : null;
  } catch {
    return null;
  }
}

/**
 * #361 Phase 1 step 7: a request with NO identity at all (no account, no guest sign-in) had no daily
 * limit — only 30 a minute. It is now limited per network address per day. Generous on purpose: in
 * India many phones share one address through the carrier, and a request without identity is rare
 * (the page and the app sign a guest in first), so this stops scripted unlimited use without
 * stopping real people. A crisis message is never stopped by it.
 */
export const NO_IDENTITY_DAILY_PER_ADDRESS = 60;
export const DAY_SECONDS = 86_400;
