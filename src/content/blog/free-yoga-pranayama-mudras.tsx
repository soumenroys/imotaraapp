// src/content/blog/free-yoga-pranayama-mudras.tsx
// 29 Dec 2026 (owner): blog post for the Yoga, breathing & mudras feature (#358),
// carrying the yoga video. Owner rule: every promotion also shows Imotara's
// other features ⇒ the "Also in Imotara" section.
// ⚠️ Honesty limits (#358): never cure/heal/treat · mudra effects = traditional
// belief · not medical treatment · trained yoga teacher for serious problems ·
// Imotara is never called a yoga teacher.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";

export const meta: BlogPost = {
  slug: "free-yoga-pranayama-mudras",
  title: "Free yoga, pranayama and mudras, with a calm voice to guide you",
  description:
    "Gentle yoga that starts from how you feel. 28 postures, 10 breathing practices and 18 mudras, each with a picture, plain steps, who should not do it and a voice that guides you. Free, in 22 languages.",
  date: "2026-12-29",
  category: "Mindfulness",
  tags: ["yoga", "pranayama", "mudras", "breathing", "stress", "sleep", "video"],
  author: { name: "Soumen Roy", role: "Founder, Imotara" },
  readingTime: 5,
  coverEmoji: "🧘",
  coverImage: "/blog/videos/yoga.jpg",
  language: "English",
  languageCode: "en",
  video: "yoga",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";

export default function Content({ lang: _lang }: { lang?: "en" } = {}) {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        Most of us know that a few minutes of yoga or slow breathing helps. The
        hard part is starting. Which posture? For how long? Is it safe with my
        knee, my blood pressure, my pregnancy? So we scroll past another video
        and do nothing.
      </p>
      <p>
        Imotara now has <strong className="text-zinc-100">Yoga, breathing &amp; mudras</strong>,
        and it starts from the one thing you always know: how you feel right now.
      </p>

      <h2 className={h2}>Start with how you feel</h2>
      <p>
        Tap what is bothering you — stressed, overthinking, can't sleep,
        anxious, tired, low, a stiff back, a tight neck and shoulders — or say
        it in your own words. Imotara first asks a few simple safety questions:
        pregnancy, blood pressure or heart, knee or hip problems, a recent
        surgery or injury. If you mention any of them, it suggests only gentle
        practices.
      </p>

      <h2 className={h2}>More than fifty practices, with their real names</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">28 gentle postures (asanas)</strong> — Tadasana, Vrikshasana, Bhujangasana, Shavasana and more</li>
        <li><strong className="text-zinc-200">10 pranayama breathing practices</strong> — Anulom Vilom, Bhramari, Ujjayi and more</li>
        <li><strong className="text-zinc-200">18 mudras</strong> — Gyan, Prana, Prithvi, Anjali and more</li>
      </ul>
      <p>
        Every practice has its own picture, plain written steps, why people do
        it, and — just as important — who should not do it.
      </p>

      <h2 className={h2}>A calm voice that guides you and counts for you</h2>
      <p>
        Press start and a calm voice takes you through each step and counts
        your breaths. Pause, go to the next step, or start a whole short
        routine. It is hands free: you can just listen and follow. For
        breathing practices, a soft circle grows and shrinks with your breath.
        Even five free minutes are enough — before a meeting, an exam, or sleep.
      </p>

      <h2 className={h2}>Mudras, honestly</h2>
      <p>
        Mudras are quiet and you can do them almost anywhere — on a train, at
        your desk, before sleep. Imotara shows exactly where each finger goes.
        In yoga tradition each mudra is believed to bring a quality, like calm
        or focus, and Imotara says so plainly: it is traditional belief, not
        medical treatment.
      </p>

      <h2 className={h2}>In your language, on every screen</h2>
      <p>
        The screens, the steps and the guiding voice work in all 22 languages
        Imotara speaks. Find it in the ☰ menu under <em>Yoga &amp; mudras</em>,
        or go straight to <Link href="/yoga" className="text-sky-300 underline-offset-2 hover:underline">imotara.com/yoga</Link>.
        It works on the web, on iPhone and iPad, and on Android phones,
        tablets and Android TV with the latest Imotara app update. On the TV it
        has its own Yoga tab — practise on the big screen, and use the remote's
        microphone to say what is bothering you.
      </p>

      <h2 className={h2}>Free</h2>
      <p>
        Yoga, breathing and mudras are completely free. There is no
        subscription for yoga and nothing to unlock.
      </p>

      <h2 className={h2}>Also in Imotara</h2>
      <p>Yoga is one part of Imotara, a private companion for how you really feel:</p>
      <ul className={li}>
        <li>Talk any time by chat, or by a hands-free voice conversation, in 22 languages</li>
        <li><Link href="/stars" className="text-sky-300 underline-offset-2 hover:underline">Your stars</Link> — a free birth chart in Western, Vedic and KP astrology, with a life-trends dashboard, for reflection</li>
        <li>70 reflection and grounding exercises, calm spaces and stories from many traditions</li>
        <li>Your mood history and trends, with weekly and monthly letters</li>
        <li>Crisis help lines shown when you need them</li>
        <li>On the web, iPhone and iPad, Android phones and tablets, and Android TV</li>
      </ul>

      <h2 className={h2}>Please practise gently</h2>
      <p className="text-zinc-400">
        Stop if you feel pain, dizziness or breathlessness. Yoga in Imotara is
        not medical treatment. For a serious health problem it is always better
        to practise with a trained yoga teacher — to reach one, write to{" "}
        <a href="mailto:social@imotara.com" className="text-sky-300 underline-offset-2 hover:underline">social@imotara.com</a>.
        Imotara is not therapy and not a crisis service.
      </p>
    </div>
  );
}
