import type { Metadata } from "next";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import Link from "next/link";
import MoodStartRow from "@/components/imotara/MoodStartRow";
import FirstMessageBox from "@/components/imotara/FirstMessageBox";
import { brandTitle } from "@/lib/seo/brandTitle";

const SITE_URL = "https://www.imotara.com";

export const metadata: Metadata = {
  title: brandTitle("Your Private Companion for Emotional Support — Imotara"),
  description:
    "Imotara is a free private companion for emotional support. Talk about your feelings anytime, get gentle reflections, and track your mood — privately, in 22 languages, with no ads.",
  keywords: [
    "emotional support companion",
    "emotional support app",
    "private companion for mental health",
    "talk about your feelings",
    "private chat for emotional support",
    "free private companion app",
    "private emotional wellness",
    "companion support for anxiety",
    "private mental health companion",
    "emotional support chatbot",
  ],
  alternates: { canonical: `${SITE_URL}/ai-emotional-support` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/ai-emotional-support`,
    siteName: "Imotara",
    title: "Your Private Companion for Emotional Support — Imotara",
    description:
      "Talk about your feelings with Imotara — a free, private companion that listens without judgment, tracks your mood, and supports your emotional wellness.",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt: "Imotara Emotional Support" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Your Private Companion for Emotional Support — Imotara",
    description: "A free, private companion that listens, reflects, and supports your emotional wellness.",
    images: [`${SITE_URL}/og-image.png`],
  },
};

const faqs = [
  {
    q: "What is Imotara?",
    a: "Imotara is a private, always-available space where you can talk about how you feel — without judgment. Imotara listens, reflects your thoughts back gently, and helps you notice emotional patterns over time.",
  },
  {
    q: "How is Imotara different from a generic chat app?",
    a: "Unlike generic chat apps, Imotara is purpose-built for emotional wellness. It remembers your conversations, surfaces mood patterns over time, and responds with empathy — not just information. It's more like a quiet companion than a search engine.",
  },
  {
    q: "Is Imotara free?",
    a: tokensEnabled()
      // #361 step 33 (owner OK 01 Jan): token answer once IMOTARA_TOKENS=on (Day 0 is a redeploy)
      ? "Yes. Imotara is free to use and there is no subscription. You get free full replies every day and 60 welcome tokens with a new account; after that, simpler replies made on your phone stay free. History and insights are free for everyone. Token packs for more full replies start at ₹99 and never expire."
      : "Yes. Imotara is free to use and no subscription is required. A free account includes 20 cloud replies a day and your last 7 days of history; Imotara Plus adds unlimited replies and full history.",
  },
  {
    q: "Is my emotional data private?",
    a: "Your history is kept on your device. Cloud backup is off unless you switch it on (it is stored securely when it is on) — with it, signed-in users can pick up their history on other devices. You can delete your account and everything in it anytime in Settings. To reply, messages go to our service providers. No ads, no data selling.",
  },
  {
    q: "Can I use Imotara when I feel anxious or overwhelmed?",
    a: "Yes. Many users find it helpful to open Imotara when they feel anxious, stressed, or overwhelmed — to write out what they're feeling and receive a gentle, non-judgmental reflection.",
  },
  {
    q: "Is Imotara a replacement for therapy?",
    a: "No. Imotara is a wellness companion for self-reflection — not a medical or therapeutic service. It complements, but does not replace, professional mental health care.",
  },
];

export default function AiEmotionalSupportPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 text-zinc-100 sm:px-6" aria-labelledby="page-title">
      <div className="space-y-8">

        {/* Hero */}
        <section className="imotara-glass-card rounded-2xl px-6 py-8 sm:px-8 sm:py-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-zinc-400">
            Imotara · Emotional Support
          </p>
          <h1 id="page-title" className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
            A Private Companion for{" "}
            <span className="bg-gradient-to-r from-indigo-300 via-sky-300 to-emerald-200 bg-clip-text text-transparent">
              Emotional Support
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-300">
            Imotara is a free, private companion that listens to how you feel — without judgment, without ads,
            and without selling your data. Talk about anything on your mind and receive gentle, thoughtful reflections
            in your language, at your pace.
          </p>
          {/* #130 D: say the first thing right here ⇒ components/imotara/FirstMessageBox.tsx */}
          <FirstMessageBox from="ai-emotional-support" />
          {/* #77f: one tap from "how I feel" to a written opener in the chat */}
          <MoodStartRow from="ai-emotional-support" />
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/chat"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 px-6 py-3 text-sm font-medium text-white shadow-lg transition hover:brightness-110"
            >
              Start talking →
            </Link>
            <a
              href="https://play.google.com/store/apps/details?id=com.imotara.imotara"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
            >
              Get on Android
            </a>
            <a
              href="https://apps.apple.com/in/app/imotara/id6756697569"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
            >
              Get on iOS
            </a>
          </div>
        </section>

        {/* What it does */}
        <section className="imotara-glass-soft rounded-2xl px-6 py-6 sm:px-8">
          <h2 className="text-lg font-semibold text-zinc-100">How Imotara supports you emotionally</h2>
          <ul className="mt-4 space-y-3 text-sm text-zinc-300">
            {[
              ["Listen without judgment", "Type or speak what you're feeling. Imotara responds with empathy, not advice you didn't ask for."],
              ["Reflect your patterns", "Over time, Imotara surfaces emotional trends — so you can see how your feelings shift across days and weeks."],
              ["Available anytime", "No appointments, no waiting rooms. Open Imotara whenever you need a quiet space — day or night."],
              ["22 languages supported", "Imotara understands and responds in English, Hindi, Bengali, Tamil, Spanish, French, Arabic, Japanese, and 14 more languages."],
              ["Private by design", "No ads, nothing sold. Your history is kept on your device, cloud backup is off unless you switch it on, and you can delete it all anytime in Settings."],
              ["Free to use, no ads", (tokensEnabled() ? "Imotara is free to use with no subscription. No ads, no data selling. Token packs are optional." : "Imotara is free to use with no subscription required. No ads, no data selling. Imotara Plus is optional.")],
            ].map(([title, desc]) => (
              <li key={title as string} className="flex gap-3">
                <span className="mt-0.5 text-sky-400">✦</span>
                <span><strong className="text-zinc-200">{title}.</strong> {desc}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Who it's for */}
        <section className="imotara-glass-soft rounded-2xl px-6 py-6 sm:px-8">
          <h2 className="text-lg font-semibold text-zinc-100">Who uses Imotara for emotional support?</h2>
          <p className="mt-3 text-sm leading-6 text-zinc-300">
            Imotara is used by people who want a private, low-pressure space to process their emotions — without
            the social performance of public platforms or the cost and scheduling of professional services.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-zinc-400">
            {[
              "People dealing with day-to-day stress, anxiety, or overwhelm",
              "Those who find it easier to write feelings than speak them aloud",
              "People who want to understand their emotional patterns over time",
              "Anyone who wants a companion that feels personal, not generic",
              "Users in 22 languages who want emotional support in their native tongue",
            ].map((item) => (
              <li key={item} className="flex gap-2"><span className="text-indigo-400">→</span>{item}</li>
            ))}
          </ul>
        </section>

        {/* FAQ */}
        <section className="imotara-glass-soft rounded-2xl px-6 py-6 sm:px-8">
          <h2 className="text-lg font-semibold text-zinc-100">Frequently asked questions</h2>
          <dl className="mt-4 space-y-5">
            {faqs.map(({ q, a }) => (
              <div key={q}>
                <dt className="text-sm font-medium text-zinc-200">{q}</dt>
                <dd className="mt-1 text-sm leading-6 text-zinc-400">{a}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* CTA */}
        <section className="rounded-2xl border border-indigo-400/20 bg-indigo-500/8 px-6 py-6 text-center sm:px-8">
          <p className="text-base font-medium text-zinc-100">Ready to talk?</p>
          <p className="mt-1 text-sm text-zinc-400">Free, private, no account needed.</p>
          <Link
            href="/chat"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 px-8 py-3 text-sm font-medium text-white shadow-lg transition hover:brightness-110"
          >
            Open Imotara →
          </Link>
        </section>

      </div>
    </main>
  );
}
