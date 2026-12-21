// src/lib/imotara/homeBoxCopy.ts — #298 (owner 21 Dec 2026, P1-3 "first minute")
//
// The language home pages (/bn, /hi, /ta) had only a "Start" button: a visitor who chose the Bengali page
// could not type their first words there, while the English home page has had the message box since
// 11 Nov (#130 D). Now they get the same box, in the page's language.
//
// bn + hi reuse the blog box's words (#186, already live); speak/start added. Register follows each page:
// Bengali and Hindi তুমি/तुम (owner 19 Dec: start তুমি), Tamil the page's own polite -ங்கள் forms.
// No "AI" anywhere (owner rule). ⛔ Nothing is sent from the box: the chat's own consent and send still apply.

import type { FirstMessageCopy } from "@/components/imotara/FirstMessageBox";
import { BLOG_CHAT_CTA } from "@/lib/blog/blogChatCta";

export const HOME_BOX_COPY: Record<"bn" | "hi" | "ta", FirstMessageCopy> = {
  bn: {
    label: BLOG_CHAT_CTA.bn.label,
    placeholder: BLOG_CHAT_CTA.bn.placeholder,
    send: BLOG_CHAT_CTA.bn.send,
    speak: "বলো",
    start: "এখান থেকে শুরু করো — লেখো বা 'বলো' চাপো",
    footer: BLOG_CHAT_CTA.bn.footer,
  },
  hi: {
    label: BLOG_CHAT_CTA.hi.label,
    placeholder: BLOG_CHAT_CTA.hi.placeholder,
    send: BLOG_CHAT_CTA.hi.send,
    speak: "बोलो",
    start: "यहाँ से शुरू करो — लिखो या 'बोलो' दबाओ",
    footer: BLOG_CHAT_CTA.hi.footer,
  },
  ta: {
    label: "உங்கள் மனதில் என்ன இருக்கிறது?",
    placeholder: "நீங்கள் பேசுவது போலவே எழுதுங்கள்…",
    send: "அனுப்புங்கள்",
    speak: "பேசுங்கள்",
    start: "இங்கே தொடங்குங்கள் — எழுதுங்கள் அல்லது 'பேசுங்கள்' அழுத்துங்கள்",
    footer: "இலவசம் · பதிவு தேவையில்லை · 'அனுப்புங்கள்' அழுத்தினால் அரட்டை திறந்து உங்கள் செய்தி அனுப்பப்படும்.",
  },
};
