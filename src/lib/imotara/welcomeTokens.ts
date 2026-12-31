// src/lib/imotara/welcomeTokens.ts
//
// #361 Phase 2 step 15 (31 Dec 2026): 60 WELCOME TOKENS, ONCE PER PERSON (docs/sql/tokens_p2_welcome.sql).
//
// Who: a REAL account (email, Google or Apple), never a guest. A guest who later signs in keeps the
//      same account and gets the welcome then ("Sign in to get 60 welcome tokens").
// When: switch on and Day 0 set. Accounts made on/after Day 0 get it at once; accounts made before
//       Day 0 get it on Day 30 with the move (owner decision 13).
// Once per person: a one-way KEYED fingerprint of the sign-in (lowercased email; for Gmail, dots and
//       +tags removed; with no email, provider + its id). The key is IMOTARA_FINGERPRINT_KEY on the
//       server; without it nobody gets a welcome yet (it is set on Day 0) — never an unkeyed hash,
//       which anyone could compute from an email.
// ⛔ Every failure ⇒ null ("not now"); the next status read or reply tries again. Nothing throws.

import { createHmac } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { oldUsersMoveAt, tokensDay0 } from "@/lib/imotara/freeAllowance";
import { DEFAULT_TOKEN_PRICES, readTokenPrices } from "@/lib/imotara/tokenPrices";

export const FINGERPRINT_KEY_ENV = "IMOTARA_FINGERPRINT_KEY";

export type WelcomeOutcome = "granted" | "already";

/** The sign-in identity in one stable form, or null when there is nothing to go by. */
export function signInIdentity(user: Pick<User, "email" | "identities" | "app_metadata">): string | null {
  const email = (user.email ?? "").trim().toLowerCase();
  if (email.includes("@")) {
    let [local, domain] = [email.slice(0, email.lastIndexOf("@")), email.slice(email.lastIndexOf("@") + 1)];
    local = local.split("+")[0];
    if (domain === "googlemail.com") domain = "gmail.com";
    if (domain === "gmail.com") local = local.replace(/\./g, "");
    if (local) return `email:${local}@${domain}`;
  }
  const idn = (user.identities ?? []).find((i) => i?.provider && i?.id && i.provider !== "anonymous");
  if (idn) return `${idn.provider}:${idn.id}`;
  return null;
}

/** The keyed one-way fingerprint, or null with no key or no identity. */
export function signInFingerprint(user: Pick<User, "email" | "identities" | "app_metadata">, key = process.env[FINGERPRINT_KEY_ENV] ?? ""): string | null {
  const id = signInIdentity(user);
  if (!id || key.trim().length < 16) return null;
  return createHmac("sha256", key.trim()).update(`imotara-welcome:${id}`).digest("hex");
}

/** Is this account due its welcome now? (Pure — no reads.) */
export function welcomeDue(user: Pick<User, "is_anonymous" | "created_at">, now: Date, day0: Date | null = tokensDay0()): boolean {
  if (!tokensEnabled() || !day0) return false;
  if (user.is_anonymous) return false;
  const created = user.created_at ? new Date(user.created_at) : null;
  if (created && Number.isFinite(created.getTime()) && created >= day0) return true;
  return now >= oldUsersMoveAt(day0)!;
}

// Accounts already answered by this server instance — no repeat database trip on every reply.
const settled = new Set<string>();
// Accounts seen as NOT due (a guest; an older account before Day 30) — asked again only after a while,
// so a guest who signs in (same account) still gets the welcome soon after.
const notDueUntil = new Map<string, number>();
const NOT_DUE_RECHECK_MS = 10 * 60 * 1000;

/** Tests only. */
export function _resetWelcomeMemo() {
  settled.clear();
  notDueUntil.clear();
}

/**
 * Give the welcome if it is due. `user` may be passed when the caller already has it (saves a read).
 */
export async function giveWelcomeIfDue(db: SupabaseClient, userId: string, user?: User | null, now: Date = new Date()): Promise<WelcomeOutcome | null> {
  if (!tokensEnabled() || !tokensDay0() || !userId) return null;
  if (settled.has(userId)) return "already";
  const until = notDueUntil.get(userId);
  if (until !== undefined && now.getTime() < until && !user) return null;
  try {
    let u = user ?? null;
    if (!u || u.id !== userId) {
      const { data, error } = await db.auth.admin.getUserById(userId);
      if (error || !data?.user) return null;
      u = data.user;
    }
    if (!welcomeDue(u, now)) {
      if (notDueUntil.size > 5000) notDueUntil.clear();
      notDueUntil.set(userId, now.getTime() + NOT_DUE_RECHECK_MS);
      return null;
    }
    const fp = signInFingerprint(u);
    if (!fp) return null;
    const amount = (await readTokenPrices(db)).welcomeTokens ?? DEFAULT_TOKEN_PRICES.welcomeTokens;
    if (!Number.isInteger(amount) || amount <= 0) return null;
    const { data, error } = await db.rpc("imotara_token_welcome", { p_user: userId, p_fingerprint: fp, p_amount: amount });
    if (error || (data !== "granted" && data !== "already")) return null;
    settled.add(userId);
    return data as WelcomeOutcome;
  } catch {
    return null;
  }
}
