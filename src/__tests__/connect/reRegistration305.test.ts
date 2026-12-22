// #305 — a deleted (or rejected) companion may sign up again; the admin sees the history.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildRegistrationHistory, historyLines, normPhone, type HistoryRow } from "@/lib/connect/registrationHistory";
import { isActiveConsultantStatus } from "@/lib/connect/currentConsultant";

const row = (o: Partial<HistoryRow>): HistoryRow => ({
  id: "x", user_id: "u1", status: "pending", display_name: "A", created_at: "2026-12-01T00:00:00Z",
  updated_at: null, contact_email: null, contact_phone: null, rejection_reason: null, ...o,
});

describe("#305 who may sign up again", () => {
  it("deleted and rejected may; pending, approved, suspended may not", () => {
    expect(isActiveConsultantStatus("deleted")).toBe(false);
    expect(isActiveConsultantStatus("rejected")).toBe(false);
    for (const s of ["pending", "approved", "suspended"]) expect(isActiveConsultantStatus(s)).toBe(true);
  });
});

describe("#305 registration history", () => {
  const all = [
    row({ id: "old1", status: "deleted", created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-05T00:00:00Z", display_name: "Old" }),
    row({ id: "old2", status: "rejected", created_at: "2026-11-10T00:00:00Z", updated_at: "2026-11-12T00:00:00Z", rejection_reason: "no ID" }),
    row({ id: "new", status: "pending", created_at: "2026-12-22T00:00:00Z", contact_email: "Person@Mail.com", contact_phone: "+91 70039 69936" }),
    row({ id: "other", user_id: "u2", status: "deleted", created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-02T00:00:00Z", contact_email: "person@mail.com" }),
    row({ id: "phone", user_id: "u3", status: "approved", created_at: "2026-09-01T00:00:00Z", contact_phone: "7003969936" }),
    row({ id: "stranger", user_id: "u4", status: "approved", contact_email: "x@y.z", contact_phone: "9999999999" }),
  ];
  const h = buildRegistrationHistory(all, [all[2]]).new;

  it("lists the same account's earlier entries, oldest first, with what happened and when", () => {
    expect(h.previous.map((p) => [p.id, p.status, p.ended_at?.slice(0, 10)])).toEqual([
      ["old1", "deleted", "2026-11-05"],
      ["old2", "rejected", "2026-11-12"],
    ]);
    expect(h.previous[1].reason).toBe("no ID");
  });

  it("flags the same contact email / phone on other accounts (case and format ignored)", () => {
    // oldest first: the phone match (Sep) before the email match (Oct)
    expect(h.sameContact.map((p) => [p.id, p.match.join("+")])).toEqual([["phone", "phone"], ["other", "email"]]);
    expect(h.sameContact.some((p) => p.id === "stranger")).toBe(false);
  });

  it("a first sign-up has no history (no tag on the admin card)", () => {
    expect(buildRegistrationHistory(all, [all[5]]).stranger).toBeUndefined();
  });

  it("admin email lines say it is a repeat sign-up", () => {
    const lines = historyLines(h).join("\n");
    expect(lines).toContain("SIGNED UP AGAIN — 2 earlier entries");
    expect(lines).toContain("deleted on 2026-11-05");
    expect(lines).toContain("SAME CONTACT on another account — 2");
  });

  it("phones compare by the last 10 digits", () => {
    expect(normPhone("+91 70039-69936")).toBe(normPhone("7003969936"));
    expect(normPhone("123")).toBe("");
  });
});

// Guard: "this account's companion entry" must never be read as the ONE row with this
// user_id — an account may hold old deleted entries. Use currentConsultant().
describe("#305 guard: no single-row lookup of a companion by account", () => {
  const ROOT = join(process.cwd(), "src");
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== "__tests__") walk(p); } else if (/\.(ts|tsx)$/.test(f)) files.push(p); } };
  walk(ROOT);
  it("every .from('connect_consultants') … .eq('user_id') also pins an id, lists on purpose, or is the helper", () => {
    const bad: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      const re = /\.from\("connect_consultants"\)([\s\S]{0,400}?);/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        const chain = m[1];
        if (!/\.eq\("user_id"/.test(chain)) continue;
        const ok = /\.eq\("id"/.test(chain) || /neq\("status", "deleted"\)/.test(chain) || /\.neq\("id"/.test(chain)
          || (/order\("created_at"/.test(chain) && !/single\(\)/i.test(chain));
        if (!ok) bad.push(f.replace(ROOT, "src"));
      }
    }
    expect(bad).toEqual([]);
  });
});
