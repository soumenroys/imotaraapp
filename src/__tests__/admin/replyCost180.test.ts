import { describe, it, expect } from "vitest";
import { summariseReplyCost, rateFrom, DEFAULT_REPLY_COST, CONVERSATION_GAP_MS } from "@/lib/admin/replyCost";
import fs from "fs";
import path from "path";

const rate = { usdPerReply: 0.05, inrPerUsd: 90, measuredOn: "2026-11-30", basis: "test" }; // ₹4.50 per reply
const at = (iso: string, user = "u1", type = "chat_reply") => ({ user_id: user, event_type: type, created_at: iso });

describe("#180 Admin reply cost", () => {
  it("prices replies, people and conversations from the measured rate", () => {
    const rows = [
      at("2026-11-29T10:00:00Z"), at("2026-11-29T10:05:00Z"),           // u1 conversation 1
      at("2026-11-29T12:00:00Z"),                                         // u1 conversation 2 (gap > 30 min)
      at("2026-11-30T09:00:00Z", "u2"),
      at("2026-11-30T09:01:00Z", "u2", "tts"),                            // not a reply — not priced
    ];
    const s = summariseReplyCost(rows, rate, ["2026-11-29", "2026-11-30"], 2);
    expect(s.replies).toBe(4);
    expect(s.people).toBe(2);
    expect(s.conversations).toBe(3);
    expect(s.inrPerReply).toBe(4.5);
    expect(s.costInr).toBe(18);
    expect(s.costUsd).toBe(0.2);
    expect(s.inrPerConversation).toBe(6);       // 4/3 replies × ₹4.50
    expect(s.inrPerPerson).toBe(9);
    expect(s.perPerson).toEqual({ median: 3, p90: 3, max: 3 });
    expect(s.busiestPersonInr).toBe(14);
    expect(s.daily).toEqual([
      { date: "2026-11-29", replies: 3, costInr: 14 },
      { date: "2026-11-30", replies: 1, costInr: 5 },
    ]);
    expect(s.teamReplies).toBe(2);
    expect(s.teamCostInr).toBe(9);
  });

  it("a gap of exactly 30 minutes is still the same conversation", () => {
    const t0 = Date.parse("2026-11-29T10:00:00Z");
    const rows = [at(new Date(t0).toISOString()), at(new Date(t0 + CONVERSATION_GAP_MS).toISOString())];
    expect(summariseReplyCost(rows, rate, ["2026-11-29"]).conversations).toBe(1);
  });

  it("an empty window shows nothing, never NaN", () => {
    const s = summariseReplyCost([], rate, ["2026-11-30"]);
    expect(s.replies).toBe(0);
    expect(s.costInr).toBe(0);
    expect(s.inrPerConversation).toBeNull();
    expect(s.inrPerPerson).toBeNull();
    expect(s.perPerson).toBeNull();
  });

  it("a missing or broken stored rate falls back to the measured default — and never borrows its date", () => {
    expect(rateFrom(null)).toEqual(DEFAULT_REPLY_COST);
    expect(rateFrom({ usdPerReply: "0.04" })).toEqual(DEFAULT_REPLY_COST);
    expect(rateFrom({ usdPerReply: -1, measuredOn: "2027-01-31" }).measuredOn).toBe(DEFAULT_REPLY_COST.measuredOn);
    expect(rateFrom({ usdPerReply: 0.03, inrPerUsd: 88, measuredOn: "2027-01-31", basis: "Jan" }))
      .toEqual({ usdPerReply: 0.03, inrPerUsd: 88, measuredOn: "2027-01-31", basis: "Jan" });
  });

  it("the route prices replies AFTER removing team accounts, and keeps team replies apart", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/api/admin/analytics/route.ts"), "utf8");
    const filterAt = src.indexOf("rows = rows.filter((r) => !team.has(r.user_id))");
    const costAt = src.indexOf("summariseReplyCost(");
    expect(filterAt).toBeGreaterThan(0);
    expect(costAt).toBeGreaterThan(filterAt);
    expect(src).toMatch(/teamReplyCount/);
  });
});
