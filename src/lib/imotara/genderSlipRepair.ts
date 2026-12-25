// src/lib/imotara/genderSlipRepair.ts
// Owner 25 Dec 2026 (#307 gender): the one model call of the gender repair, kept OUT of the reply route on purpose
// (same as scriptSlipRepair.ts). This call is not the reply: when it fails, is slow, or changes anything beyond the
// listed sentences, the reply stays exactly as it was. ⇒ genderSlip.ts (pure check + acceptance rules)
import { callImotaraAI } from "@/lib/imotara/aiClient";
import { acceptGenderRepair, findGenderSlips, genderRepairApplies, genderRepairInstruction } from "@/lib/imotara/genderSlip";

/** null ⇒ keep the reply exactly as it is. */
export async function repairGenderSlips(
  text: string,
  ctx: { lang: string | null | undefined; crisis: boolean; userGender?: unknown; userTexts: readonly string[] },
): Promise<string | null> {
  try {
    if (!text.trim()) return null;
    if (!genderRepairApplies(ctx)) return null;
    const sentences = findGenderSlips(text, ctx.lang);
    if (sentences.length === 0) return null;
    const { system, user } = genderRepairInstruction(text, sentences, ctx.lang);
    const r = await callImotaraAI(user, {
      system,
      temperature: 0,
      maxTokens: Math.min(1500, text.length + 200),
      abortMs: 4_000,
      noFallback: true,
    });
    const repaired = r?.meta?.from === "openai" ? String(r.text ?? "").trim() : "";
    const ok = acceptGenderRepair(text, repaired, sentences, ctx.lang);
    // Counts only — never the words of the reply.
    console.info(`[chat-reply] gender slip: ${sentences.length} sentence(s), repair ${ok ? "used" : "refused"}`);
    return ok ? repaired : null;
  } catch {
    return null; // any failure ⇒ the reply stays exactly as it was
  }
}
