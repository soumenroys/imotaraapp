// #361 step 24: plain words for the token history (web /tokens now; the apps later). English here; the
// 22-language texts come in step 25 under the same keys. A reason we don't know yet ⇒ "Other" (never the
// raw code). Nothing here ever says what was said — only what kind of thing was used.

export const TOKEN_REASON_LABEL: Record<string, string> = {
  chat_reply: "Chat reply",
  story_voice: "Story voice",
  yoga_voice: "Guided voice",
  stars_question: "Stars question",
  stars_reading: "Reading for someone else",
  mindset_insight: "Mindset insight",
  connect_notes: "Session notes",
  connect_translation: "Translation",
  connect_free_companion: "Free companion minutes",
  pack: "Pack",
  welcome: "Welcome",
  old_credits: "Your old credits",
  old_credits_back: "Old credits taken back",
  refund: "Refund",
  family_return: "Back from a family balance",
  gift: "Gift",
  adjustment: "Correction",
};

export function tokenReasonLabel(reason: string, pack?: string | null): string {
  if (reason === "pack" && pack) {
    const n = /(\d+)$/.exec(pack)?.[1];
    if (n) return `Pack ${Number(n).toLocaleString("en-IN")}`;
  }
  return TOKEN_REASON_LABEL[reason] ?? "Other";
}

/** "Today 14:02" / "Yesterday" / "31 Dec" — in the viewer's own time zone. */
export function tokenLineWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86_400_000);
  const hm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (diff === 0) return `Today ${hm}`;
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Rupees for a pack, and a rough US-dollar guide for visitors outside India (the web charges in rupees). */
export function packPrice(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}
export function packPriceGuide(paise: number, region: string | null | undefined): string | null {
  if (!region || region.toUpperCase() === "IN") return null;
  const usd = paise / 100 / 85;
  return `about US$${usd < 10 ? usd.toFixed(2) : Math.round(usd)}`;
}
