// src/lib/imotara/scriptSlipRepair.ts
// #197: the one model call of the script-slip repair, kept OUT of the reply route on purpose — the
// route never opts out of its fallback engine (noPaidWorkThatCannotBeUsed.test.ts). This call is
// not the reply: when it fails, is slow, or changes anything beyond the flagged words, the reply
// stays exactly as it was. ⇒ scriptSlip.ts (pure check + acceptance rules)
import { callImotaraAI } from "@/lib/imotara/aiClient";
import { acceptRepair, findScriptSlips, repairInstruction, scriptCheckMode } from "@/lib/imotara/scriptSlip";

/**
 * #197 (owner, 28 Nov 2026): a reply in its own script that slipped an English word or a letter from
 * another writing system gets ONLY those words repaired — and the repair is used only when nothing
 * else changed (acceptRepair). null ⇒ keep the reply exactly as it is. ⇒ lib/imotara/scriptSlip.ts
 * Never in a crisis, never on a romanized chat. When the person wrote English letters themselves, their
 * English words are left alone and only letters of another writing system are repaired (25 Dec 2026).
 */
export async function repairScriptSlips(
  text: string,
  ctx: { lastUserMsg: string; crisis: boolean; romanizedInput: boolean },
): Promise<string | null> {
  try {
    if (!text.trim()) return null;
    const mode = scriptCheckMode({ reply: text, ...ctx });
    if (mode === "off") return null;
    const opts = { latin: mode === "all" };
    const slips = findScriptSlips(text, opts);
    if (slips.length === 0) return null;
    const { system, user } = repairInstruction(text, slips, opts);
    const r = await callImotaraAI(user, {
      system,
      temperature: 0,
      maxTokens: Math.min(1500, text.length + 200),
      abortMs: 4_000,
      noFallback: true,
    });
    const repaired = r?.meta?.from === "openai" ? String(r.text ?? "").trim() : "";
    const ok = acceptRepair(text, repaired, slips, opts);
    // Counts only — never the words of the reply.
    console.info(`[chat-reply] script slip: ${slips.length} piece(s), repair ${ok ? "used" : "refused"}`);
    return ok ? repaired : null;
  } catch {
    return null; // any failure ⇒ the reply stays exactly as it was
  }
}

