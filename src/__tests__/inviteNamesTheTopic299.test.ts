// #299 (owner 21 Dec 2026): the check-in invite shows "About: <topic>" under the question —
// topic from the closed welcome-back list only, 22 languages, never after a crisis.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { INVITE_TOPIC_LEAD, inviteTopicLine } from "@/lib/imotara/inviteTopicLine";
import { SESSION_TOPICS, TOPIC_LABELS } from "@/lib/imotara/welcomeBackTopic";

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "ru", "zh", "ja", "es", "fr", "de", "pt", "id", "he"];

describe("#299 the invite names the topic", () => {
    it("has the lead in all 22 languages, and every topic has a label there", () => {
        expect(Object.keys(INVITE_TOPIC_LEAD).sort()).toEqual([...LANGS].sort());
        for (const l of LANGS) for (const t of SESSION_TOPICS) {
            const line = inviteTopicLine(l, t)!;
            expect(line.startsWith(INVITE_TOPIC_LEAD[l])).toBe(true);
            expect(line.endsWith(TOPIC_LABELS[l][t])).toBe(true);
        }
    });
    it("reads as approved by the owner", () => {
        expect(inviteTopicLine("en", "work")).toBe("About: work");
        expect(inviteTopicLine("bn", "work")).toBe("বিষয়: কাজ");
        expect(inviteTopicLine("zh-CN", "sleep")).toBe(`话题：${TOPIC_LABELS.zh.sleep}`);
        expect(inviteTopicLine("xx", "work")).toBe("About: work");
    });
    it("no topic from the closed list ⇒ no line", () => {
        for (const t of [null, undefined, "", "none", "self_harm", "anything else"]) expect(inviteTopicLine("en", t)).toBeNull();
    });
    it("the chat page clears the topic on a crisis signal and passes it to the card", () => {
        const page = readFileSync("src/app/chat/page.tsx", "utf8");
        expect(page).toMatch(/setInviteTopic\(crisis \? null : keepTopic\)/);
        expect(page).toMatch(/topic=\{inviteTopic\}/);
        expect(page).toMatch(/!last\.crisis \? last\.topic : null/);
        const card = readFileSync("src/components/imotara/CheckInInviteCard.tsx", "utf8");
        expect(card).toMatch(/inviteTopicLine\(props\.lang, props\.topic\)/);
    });
});
