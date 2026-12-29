// src/content/blog/free-birth-chart-western-vedic-kp.tsx
// 29 Dec 2026 (owner): blog post for Your stars (#334), carrying the stars video.
// Owner rule: every promotion also shows Imotara's other features ⇒ "Also in Imotara".
// ⚠️ Honesty limits: astrology is not scientifically proven · reflection, not
// prediction · no health/death/accident/legal answers · questions use the free
// daily replies (not "unlimited free") · Imotara is never called an astrologer.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";

export const meta: BlogPost = {
  slug: "free-birth-chart-western-vedic-kp",
  title: "A free birth chart in Western, Vedic and KP astrology — side by side",
  description:
    "Your stars in Imotara: your chart in three systems, today's sky in your houses, daily readings, a life-trends dashboard for career, money, love and more, and questions by voice. Free, in 22 languages, for reflection.",
  date: "2026-12-29",
  category: "Product",
  tags: ["astrology", "birth chart", "kundli", "vedic astrology", "kp astrology", "horoscope", "video"],
  author: { name: "Soumen Roy", role: "Founder, Imotara" },
  readingTime: 6,
  coverEmoji: "🔮",
  coverImage: "/blog/videos/stars.jpg",
  language: "English",
  languageCode: "en",
  video: "stars",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

export default function Content({ lang: _lang }: { lang?: "en" } = {}) {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        People turn to the stars with real questions: a daily horoscope, a
        kundli, the right time for a job change, exams and studies, money, love
        and relationships. But most places show only one system, fill the
        screen with jargon, or ask you to pay before you see anything
        meaningful.
      </p>
      <p>
        <strong className="text-zinc-100">Your stars</strong> in Imotara is made
        differently — and the main parts are free.
      </p>

      <h2 className={h2}>Three systems, side by side</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">Western</strong> — a clear zodiac wheel with Placidus houses</li>
        <li><strong className="text-zinc-200">Vedic</strong> — the classic North Indian chart, your lagna, nakshatras and Lahiri ayanamsa</li>
        <li><strong className="text-zinc-200">KP (Krishnamurti Paddhati)</strong> — with Placidus house cusps</li>
      </ul>
      <p>
        Switch between them with one tap. Your Vedic chart is drawn in your own
        script — Bengali, Hindi, Tamil and more — with local numerals, clear
        marks for retrograde, exalted, debilitated and own-sign planets, and a
        legend so you always know what you are looking at.
      </p>

      <h2 className={h2}>Simple to start</h2>
      <p>
        Enter your date of birth, your time of birth (exact, rough, or "I don't
        know") and your place, from more than 200,000 places — or pick it on a
        map, even in satellite view. No name and no gender needed. Don't know
        your birth time? Tell Imotara two to five big moments from your life — a
        move, a new job, a wedding, a birth, a graduation — and it estimates a
        likely time, always clearly shown as an estimate.
      </p>

      <h2 className={h2}>Today's sky and your readings</h2>
      <p>
        Today's sky shows where the planets are right now, drawn into your own
        houses, so you can see how today's transits touch your chart. Readings
        for today, this week and this month come from your own chart, not a
        general sun-sign text — and you can listen to any reading aloud.
      </p>

      <h2 className={h2}>Life trends — your own dashboard</h2>
      <p>
        See how the areas of your life move, twelve months back and twelve
        ahead: career, money, relationships, love and romance, education, home
        and family, and a gentle body-and-health line about energy and rest.
        Tap a month to see the reasons — a transit, a dasha period. See this
        month at a glance, your strongest months ahead, and look back at the
        past year to check whether it matched your life. For the curious,
        "Show the full calculation" lists planets, signs, houses, degrees,
        nakshatras and divisional charts.
      </p>

      <h2 className={h2}>Ask your stars — by typing or speaking</h2>
      <p>
        Ask "How does this year look for my career?" or "What about my
        studies?" Imotara answers from your own chart, in simple words, as
        gentle tendencies — not promises — and offers one next step to explore.
        With hands-free voice you ask, listen, and the microphone opens again
        by itself. Your questions and answers are saved, so you can look back
        later.
      </p>

      <h2 className={h2}>22 languages, every screen</h2>
      <p>
        Your stars works in all 22 languages Imotara speaks, and it can even
        use a different language from the rest of the app. Open it from the
        menu or at <Link href="/stars" className={a}>imotara.com/stars</Link>.
        It works on the web, on iPhone and iPad, and on Android phones, tablets
        and Android TV with the latest Imotara app update. On the TV you enter
        your birth details by scanning a code with your phone.
      </p>

      <h2 className={h2}>What is free</h2>
      <p>
        Your chart, the daily reading, Today's sky and Life trends are free.
        Questions use your free daily replies.
      </p>

      <h2 className={h2}>Also in Imotara</h2>
      <p>Your stars is one part of Imotara, a private companion for how you really feel:</p>
      <ul className={li}>
        <li>Talk any time by chat, or by a hands-free voice conversation, in 22 languages — when a reading touches a real worry, you can talk it through</li>
        <li><Link href="/yoga" className={a}>Yoga, breathing &amp; mudras</Link> — free, with pictures, safety questions and a calm voice guide</li>
        <li>70 reflection and grounding exercises, calm spaces and stories from many traditions</li>
        <li>Your mood history and trends, with weekly and monthly letters</li>
        <li>On the web, iPhone and iPad, Android phones and tablets, and Android TV</li>
      </ul>

      <h2 className={h2}>Honest by design</h2>
      <p className="text-zinc-400">
        Astrology is not scientifically proven. Your stars is for reflection,
        not prediction — please never use it for health, money or legal
        decisions. Questions about health, death, accidents or legal matters
        are not answered. To talk to a professional astrologer in person,
        write to{" "}
        <a href="mailto:social@imotara.com" className={a}>social@imotara.com</a>.
        Imotara is not therapy and not a crisis service.
      </p>
    </div>
  );
}
