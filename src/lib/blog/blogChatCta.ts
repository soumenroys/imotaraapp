// src/lib/blog/blogChatCta.ts
//
// #186 (owner, 30 Nov 2026 — "one tap into chat from landing pages"): blog posts are where search and
// AI-assistant visitors land (the most engaged visitors, report §4), and a post ended with tags, share,
// related posts and comments — NO way into the chat. Each post now ends with the home page's first-message
// box (FirstMessageBox), in the language the post is being read in.
//
// ⛔ Nothing is sent from the blog page: the words go to the chat page (sessionStorage, never the URL —
//    lib/imotara/landingDraft.ts), whose own consent screen and send still apply.
// Posts in a language outside Imotara's 22 (it, ko, tr) get English — the chat itself is only promised in the 22.
// No "AI" in any of these lines (owner rule).

import type { FirstMessageCopy } from "@/components/imotara/FirstMessageBox";

export type BlogChatCta = FirstMessageCopy & { heading: string };

export const BLOG_CHAT_CTA: Record<string, BlogChatCta> = {
  en: {
    heading: "Want to talk about how this feels for you?",
    label: "What's on your mind?",
    placeholder: "Type it the way you'd say it…",
    send: "Send",
    footer: "Free · no sign-up · Send opens the chat and sends it.",
  },
  bn: {
    heading: "এটা তোমার কেমন লাগছে, তা নিয়ে কথা বলতে চাও?",
    label: "মনে কী চলছে?",
    placeholder: "যেভাবে বলতে, সেভাবেই লেখো…",
    send: "পাঠাও",
    footer: "বিনামূল্যে · সাইন-আপ লাগবে না · 'পাঠাও' চাপলে চ্যাট খুলে লেখাটা পাঠিয়ে দেবে।",
  },
  hi: {
    heading: "क्या इस बारे में अपने मन की बात करना चाहोगे?",
    label: "मन में क्या चल रहा है?",
    placeholder: "जैसे बोलते, वैसे ही लिखो…",
    send: "भेजो",
    footer: "मुफ़्त · साइन-अप ज़रूरी नहीं · 'भेजो' दबाने पर चैट खुलकर तुम्हारा संदेश भेज देगी।",
  },
  es: {
    heading: "¿Quieres hablar de cómo te hace sentir esto?",
    label: "¿Qué tienes en mente?",
    placeholder: "Escríbelo como lo dirías…",
    send: "Enviar",
    footer: "Gratis · sin registro · Enviar abre el chat y lo envía.",
  },
  fr: {
    heading: "Envie de parler de ce que cela vous fait ressentir ?",
    label: "Qu'est-ce qui vous passe par la tête ?",
    placeholder: "Écrivez-le comme vous le diriez…",
    send: "Envoyer",
    footer: "Gratuit · sans inscription · Envoyer ouvre le chat et l'envoie.",
  },
  de: {
    heading: "Möchtest du darüber reden, wie es dir damit geht?",
    label: "Was beschäftigt dich?",
    placeholder: "Schreib es so, wie du es sagen würdest…",
    send: "Senden",
    footer: "Kostenlos · ohne Anmeldung · Senden öffnet den Chat und schickt es ab.",
  },
  pt: {
    heading: "Quer conversar sobre como isso faz você se sentir?",
    label: "O que está passando pela sua cabeça?",
    placeholder: "Escreva do jeito que você diria…",
    send: "Enviar",
    footer: "Grátis · sem cadastro · Enviar abre o chat e envia.",
  },
  ja: {
    heading: "このことで、あなたが感じていることを話してみませんか？",
    label: "いま、どんなことが気になっていますか？",
    placeholder: "話すときと同じように書いてみてください…",
    send: "送信",
    footer: "無料・登録不要・「送信」でチャットが開き、そのまま送られます。",
  },
  zh: {
    heading: "想聊聊这件事给您带来的感受吗？",
    label: "您现在在想什么？",
    placeholder: "像平时说话那样写下来…",
    send: "发送",
    footer: "免费 · 无需注册 · 点「发送」会打开聊天并发出这句话。",
  },
  ar: {
    heading: "هل تريد أن تتحدث عن شعورك تجاه هذا؟",
    label: "ما الذي يشغل بالك؟",
    placeholder: "اكتبه كما تقوله…",
    send: "إرسال",
    footer: "مجاني · دون تسجيل · زر «إرسال» يفتح المحادثة ويرسل رسالتك.",
  },
};

const RTL = new Set(["ar", "he", "ur"]);

/** The box's words for the language the post is being READ in (its own, or English with ?en=1). */
export function blogChatCta(readingLang: string | null | undefined): BlogChatCta & { lang: string; dir: "ltr" | "rtl" } {
  const code = String(readingLang ?? "en").toLowerCase().split(/[-_]/)[0];
  const lang = BLOG_CHAT_CTA[code] ? code : "en";
  return { ...BLOG_CHAT_CTA[lang], lang, dir: RTL.has(lang) ? "rtl" : "ltr" };
}
