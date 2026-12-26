// #184 (owner, 5 Dec 2026): the next-day check-in email.
//
// What must hold, whatever else changes:
//   • one email, 20–28 h after the last reply, only after a yes
//   • ⛔ never after a crisis card · never to under-18 · never to an unsubscribed address · never to a guest
//   • a failed lookup is a NO, never a yes
//   • the email never carries anything the person wrote, never says "AI", never names a provider
//   • sent from Imotara <social@imotara.com>, one recipient, no CC, OFF unless the switch is on
//   • nothing in the reply path changes
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  decideNextDay, isUnder18, CHECKIN_EMAIL_ID, type SendCheck,
} from "@/lib/checkinEmail/rules";
import { buildCheckinEmail, greetingName } from "@/lib/checkinEmail/content";
import { sweepCheckinEmails, type SweepDeps } from "@/lib/checkinEmail/sweep";
import { EMAIL_INVITE } from "@/lib/imotara/checkInEmailStrings";
import { INVITE } from "@/lib/imotara/checkInInviteStrings";

const H = 3600_000;
const NOW = new Date("2026-12-06T10:00:00Z");
const ago = (h: number) => new Date(NOW.getTime() - h * H).toISOString();
const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const base = (over: Partial<SendCheck> = {}): SendCheck => ({
  consent: { user_id: "u1", email: "a@example.com", consented: true, consented_at: ago(23), next_day_sent_at: null },
  lastReplyAt: ago(22),
  lastCrisisAt: null,
  suppressed: false,
  ageRange: "25_34",
  isAnonymous: false,
  now: NOW,
  ...over,
});

describe("#184 rules — who gets the email, and when", () => {
  it("control: a yes, a conversation 22 h ago, nothing else ⇒ send", () => {
    expect(decideNextDay(base())).toEqual({ send: true });
  });
  it("age not given / prefer not to say is allowed (owner: unknown is allowed)", () => {
    expect(decideNextDay(base({ ageRange: null })).send).toBe(true);
    expect(decideNextDay(base({ ageRange: "prefer_not" })).send).toBe(true);
  });
  it.each([
    ["not_consented", { consent: { ...base().consent, consented: false } }],
    ["already_sent", { consent: { ...base().consent, next_day_sent_at: ago(1) } }],
    ["guest", { isAnonymous: true }],
    ["under_18", { ageRange: "13_17" }],
    ["under_18", { ageRange: "under_13" }],
    ["suppressed", { suppressed: true }],
    ["no_conversation", { lastReplyAt: null }],
    ["too_soon", { lastReplyAt: ago(19.9) }],
    ["too_late", { consent: { ...base().consent, consented_at: ago(29) }, lastReplyAt: ago(28.1) }],
    ["crisis", { lastCrisisAt: ago(22) }],
    ["crisis", { lastCrisisAt: ago(47) }],
    ["conversation_before_consent", { consent: { ...base().consent, consented_at: ago(1) }, lastReplyAt: ago(22) }],
  ] as const)("⛔ %s", (reason, over) => {
    expect(decideNextDay(base(over as Partial<SendCheck>))).toEqual({ send: false, reason });
  });
  it("a crisis card more than 48 h ago does not block a later conversation's email", () => {
    expect(decideNextDay(base({ lastCrisisAt: ago(49) })).send).toBe(true);
  });
  it("isUnder18 only for the two under-18 ranges", () => {
    expect(isUnder18("under_13")).toBe(true);
    expect(isUnder18("13_17")).toBe(true);
    for (const v of ["18_24", "65_plus", "prefer_not", undefined, null, ""]) expect(isUnder18(v)).toBe(false);
  });
  it("the unsubscribe id is a uuid (the unsubscribe page stores it in a uuid column)", () => {
    expect(CHECKIN_EMAIL_ID).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("#184 the email itself — the owner's approved words", () => {
  const e = buildCheckinEmail({ name: "Sam", openUrl: "https://www.imotara.com/chat", unsubscribeUrl: "https://www.imotara.com/unsubscribe?t=x" });
  it("subject and body are the approved text", () => {
    expect(e.subject).toBe("How are you today?");
    for (const part of [
      "Hi Sam,",
      "Yesterday you took a moment to talk things through with Imotara. Just checking in. How are you today?",
      "If you'd like to pick up where you left off, your chat is here:",
      "No need to reply.",
      "You're getting this because you asked for a check-in email.",
      "social@imotara.com", // owner 26 Dec: public email = social@
    ]) {
      expect(e.text).toContain(part);
      expect(e.html).toContain(part.replace(/'/g, "'"));
    }
    expect(e.html).toContain("Open Imotara");
    expect(e.html).toContain("Stop these emails");
    expect(e.html).toContain("https://www.imotara.com/unsubscribe?t=x");
  });
  it("⛔ no 'AI', no provider names, no images or tracking pixels", () => {
    for (const s of [e.subject, e.text, e.html]) {
      expect(s).not.toMatch(/\bAI\b|openai|gpt|gemini|claude|chatbot/i);
    }
    expect(e.html).not.toMatch(/<img/i);
  });
  it("no name, or an odd one ⇒ 'there'; HTML in a name is never rendered", () => {
    expect(greetingName(null)).toBe("there");
    expect(greetingName("")).toBe("there");
    expect(greetingName("<b>x</b>")).toBe("there");
    expect(greetingName("see https://x.y")).toBe("there");
    expect(greetingName("Priya Sen")).toBe("Priya");
    const bad = buildCheckinEmail({ name: `O"Neil&`, openUrl: "u", unsubscribeUrl: "v" });
    expect(bad.html).toContain("O&quot;Neil&amp;");
  });
});

// ── the hourly sweep, on a fake database ───────────────────────────────────────
type Rows = Record<string, Record<string, unknown>[]>;
type Err = Record<string, string>;

function fakeDb(rows: Rows, errors: Err = {}) {
  const updates: { table: string; patch: Record<string, unknown> }[] = [];
  const db = {
    from(table: string) {
      const filters: [string, string, unknown][] = [];
      let patch: Record<string, unknown> | null = null;
      let single = false;
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => { filters.push(["eq", k, v]); return q; },
        is: (k: string, v: unknown) => { filters.push(["is", k, v]); return q; },
        order: () => q,
        limit: () => q,
        maybeSingle: () => { single = true; return q; },
        update: (p: Record<string, unknown>) => { patch = p; return q; },
        then(resolve: (v: unknown) => void) {
          if (errors[table]) return resolve({ data: null, error: { message: errors[table] } });
          const all = (rows[table] ?? []).filter((r) => filters.every(([op, k, v]) => (op === "is" ? (r[k] ?? null) === v : r[k] === v)));
          if (patch) {
            for (const r of all) Object.assign(r, patch);
            updates.push({ table, patch });
            return resolve({ data: all.map((r) => ({ user_id: r.user_id })), error: null });
          }
          return resolve({ data: single ? (all[0] ?? null) : all, error: null });
        },
      };
      return q;
    },
  };
  return { db, updates };
}

function world(over: { reply?: number | null; crisis?: number | null; suppressed?: boolean; age?: string } = {}) {
  const rows: Rows = {
    checkin_email_consents: [{ user_id: "u1", email: "a@example.com", consented: true, consented_at: ago(23), next_day_sent_at: null }],
    usage_events: over.reply === null ? [] : [{ user_id: "u1", event_type: "chat_reply", created_at: ago(over.reply ?? 22) }],
    crisis_events: over.crisis == null ? [] : [{ user_id: "u1", created_at: ago(over.crisis) }],
    broadcast_suppressions: over.suppressed ? [{ email: "a@example.com" }] : [],
    user_memory: [
      { user_id: "u1", key: "preferred_name", value: "Sam" },
      ...(over.age ? [{ user_id: "u1", key: "user_age_tone", value: over.age }] : []),
    ],
  };
  return rows;
}

function deps(sent: unknown[], over: Partial<SweepDeps> = {}): SweepDeps {
  return {
    now: NOW,
    openUrl: "https://www.imotara.com/chat",
    unsubscribeUrl: (e) => `https://www.imotara.com/unsubscribe?t=${e}`,
    unsubscribeHeaders: () => ({ "List-Unsubscribe": "<x>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }),
    isAnonymous: async () => false,
    send: async (m) => { sent.push(m); return true; },
    ...over,
  };
}

describe("#184 hourly sweep", () => {
  it("control: due ⇒ exactly one email, to that address, with one-click unsubscribe, marked as sent", async () => {
    const rows = world();
    const { db } = fakeDb(rows);
    const sent: { to: string; text: string; headers?: Record<string, string> }[] = [];
    const out = await sweepCheckinEmails(db, deps(sent as unknown[]));
    expect(out.sent).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("a@example.com");
    expect(sent[0].text).toContain("Hi Sam,");
    expect(sent[0].headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(rows.checkin_email_consents[0].next_day_sent_at).toBe(NOW.toISOString());
  });
  it("a second run sends nothing (once only)", async () => {
    const rows = world();
    const { db } = fakeDb(rows);
    const sent: unknown[] = [];
    await sweepCheckinEmails(db, deps(sent));
    await sweepCheckinEmails(db, deps(sent));
    expect(sent).toHaveLength(1);
  });
  it.each([
    ["crisis card", { crisis: 21 }, "crisis"],
    ["unsubscribed", { suppressed: true }, "suppressed"],
    ["under 18 (synced profile)", { age: "13_17" }, "under_18"],
    ["too soon", { reply: 3 }, "too_soon"],
  ] as const)("⛔ %s ⇒ no email, not marked", async (_n, over, reason) => {
    const rows = world(over);
    const { db } = fakeDb(rows);
    const sent: unknown[] = [];
    const out = await sweepCheckinEmails(db, deps(sent));
    expect(sent).toHaveLength(0);
    expect(out.skipped[reason]).toBe(1);
    expect(rows.checkin_email_consents[0].next_day_sent_at).toBeNull();
  });
  it("⛔ a guest account ⇒ no email", async () => {
    const { db } = fakeDb(world());
    const sent: unknown[] = [];
    await sweepCheckinEmails(db, deps(sent, { isAnonymous: async () => true }));
    expect(sent).toHaveLength(0);
  });
  it.each(["crisis_events", "broadcast_suppressions", "usage_events", "user_memory"])(
    "⛔ the %s lookup fails ⇒ NO email (unknown is never a yes)", async (table) => {
      const { db } = fakeDb(world(), { [table]: "boom" });
      const sent: unknown[] = [];
      const out = await sweepCheckinEmails(db, deps(sent));
      expect(sent).toHaveLength(0);
      expect(out.errors.length).toBe(1);
    });
});

describe("#184 wiring — sender, switch, schedule, words", () => {
  const cron = src("src/app/api/cron/checkin-email/route.ts");
  it("OFF unless IMOTARA_CHECKIN_EMAIL=on, and checks CRON_SECRET first", () => {
    expect(cron).toMatch(/process\.env\.IMOTARA_CHECKIN_EMAIL !== "on"/);
    expect(cron.indexOf("CRON_SECRET")).toBeLessThan(cron.indexOf("IMOTARA_CHECKIN_EMAIL !=="));
  });
  it("from Imotara <social@imotara.com>, replies to social@, no CC/BCC, no personal name", () => {
    expect(cron).toContain('const FROM = "Imotara <social@imotara.com>"');
    expect(cron).toContain('replyTo: "social@imotara.com"');
    const code = cron.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
    expect(code).not.toMatch(/\bcc\b|bcc|tapan|suchismita/i);
  });
  it("runs hourly from vercel.json", () => {
    const v = JSON.parse(src("vercel.json")) as { crons: { path: string; schedule: string }[] };
    expect(v.crons.find((c) => c.path === "/api/cron/checkin-email")?.schedule).toBe("35 * * * *");
  });
  it("the consent API refuses under-18 and guests, and stores the wording version", () => {
    const api = src("src/app/api/checkin-email/route.ts");
    expect(api).toMatch(/isUnder18\(body\.ageRange\)[\s\S]{0,80}status: 403/);
    expect(api).toMatch(/user\.isAnonymous \|\| !user\.email[\s\S]{0,80}status: 403/);
    expect(api).toContain("wording_version: CHECKIN_WORDING_VERSION");
    // Saying yes again never re-arms an email already sent.
    expect(api).not.toMatch(/next_day_sent_at:\s*null/);
  });
  it("the SQL file grants service_role and enables RLS (new tables need explicit grants)", () => {
    const sql = src("docs/sql/checkin_email_v1.sql");
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/grant select, insert, update, delete on public\.checkin_email_consents to service_role/);
  });
  it("the email button has words in all 22 invite languages, with no 'AI'", () => {
    expect(Object.keys(EMAIL_INVITE).sort()).toEqual(Object.keys(INVITE).sort());
    for (const s of Object.values(EMAIL_INVITE)) {
      for (const v of Object.values(s)) {
        expect(v.trim().length).toBeGreaterThan(1);
        expect(v).not.toMatch(/\bAI\b|openai|gpt|gemini/i);
      }
    }
  });
  it("the privacy policy carries the approved paragraph", () => {
    const p = src("src/app/privacy/page.tsx").replace(/\s+/g, " ");
    expect(p).toContain("if you agree, we may send you a check-in email the day after you talk with Imotara. You can stop it at any time in Settings or from the email itself.");
  });
  it("nothing in the reply path knows about this email", () => {
    expect(src("src/app/api/chat-reply/route.ts")).not.toMatch(/checkin[-_]?email|checkinEmail/i);
  });
});
