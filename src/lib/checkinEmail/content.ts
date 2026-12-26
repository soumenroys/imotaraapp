// src/lib/checkinEmail/content.ts
// #184: the words of the next-day check-in email, as the owner approved them on 5 Dec 2026.
//
// ⛔ Never put anything the person wrote into this email: it may be read by someone
//    else on a shared screen or in a notification preview.
// ⛔ No "AI", no provider names, no images, no tracking pixels: a plain, personal
//    letter is what lands in the Primary tab (and what the owner approved).
// The other 21 languages come later; until then every email is English.

export type CheckinEmailInput = {
  name: string | null;
  openUrl: string;
  unsubscribeUrl: string;
};

export type CheckinEmail = { subject: string; html: string; text: string };

const SUPPORT = "social@imotara.com";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

/** A first name that is safe and short enough to greet with; anything odd falls back to "there". */
export function greetingName(raw: string | null | undefined): string {
  const s = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!s || s.length > 40 || /[<>@/\\]|https?:/i.test(s)) return "there";
  return s.split(" ")[0];
}

export function buildCheckinEmail(input: CheckinEmailInput): CheckinEmail {
  const name = greetingName(input.name);
  const subject = "How are you today?";

  const text = [
    `Hi ${name},`,
    "",
    "Yesterday you took a moment to talk things through with Imotara. Just checking in. How are you today?",
    "",
    `If you'd like to pick up where you left off, your chat is here: ${input.openUrl}`,
    "",
    "No need to reply.",
    "",
    "Imotara",
    "",
    "--",
    "You're getting this because you asked for a check-in email.",
    `Stop these emails: ${input.unsubscribeUrl}`,
    SUPPORT,
  ].join("\n");

  const p = "margin:0 0 16px 0";
  const html =
    `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;max-width:560px">` +
    `<p style="${p}">Hi ${esc(name)},</p>` +
    `<p style="${p}">Yesterday you took a moment to talk things through with Imotara. Just checking in. How are you today?</p>` +
    `<p style="${p}">If you'd like to pick up where you left off, your chat is here: ` +
    `<a href="${esc(input.openUrl)}" style="color:#4f46e5">Open Imotara</a></p>` +
    `<p style="${p}">No need to reply.</p>` +
    `<p style="${p}">Imotara</p>` +
    `<div style="margin-top:28px;padding-top:12px;border-top:1px solid #eef2f7;font-size:12px;color:#94a3b8">` +
    `You're getting this because you asked for a check-in email. ` +
    `<a href="${esc(input.unsubscribeUrl)}" style="color:#4f46e5">Stop these emails</a> &middot; ${SUPPORT}` +
    `</div></div>`;

  return { subject, html, text };
}
