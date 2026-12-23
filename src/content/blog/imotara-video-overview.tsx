// src/content/blog/imotara-video-overview.tsx
// #313 (owner 23 Dec 2026): the overview video, with the key points in words.
// ⚠️ Claims in OUR words must be true on the live product today. The TV app is
// still in store review (#290) ⇒ not claimed here; the video's own chapters may
// mention it. Storage wording = voiceGate TRUE_STORAGE_LINE.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";

export const meta: BlogPost = {
  slug: "imotara-video-overview",
  title: "Video: Imotara in twelve minutes",
  description:
    "A twelve-minute look at what Imotara is, how it differs from a general question-and-answer app, and what you can do with it, from voice and 22 languages to stories, calm spaces and letters.",
  date: "2026-12-24",
  category: "Product",
  tags: ["video", "introduction", "companion", "privacy", "22 languages"],
  author: { name: "Soumen Roy", role: "Founder, Imotara" },
  readingTime: 4,
  coverEmoji: "🎬",
  coverImage: "/blog/videos/overview.jpg",
  language: "English",
  languageCode: "en",
  video: "overview",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";

export default function Content({ lang: _lang }: { lang?: "en" } = {}) {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        It's late. The day is over, but your mind isn't. There is something you
        want to say, and no one to say it to. That is the moment Imotara was
        made for, and it is where this video begins.
      </p>

      <h2 className={h2}>Answering questions is not the same as caring for feelings</h2>
      <p>
        Many people now pour their hearts out to general question-and-answer
        apps, late at night. Those apps were built to answer questions. They
        may simply agree with whatever you say, miss the quiet signs that
        someone is in danger, and give everyone the same kind of answer. Imotara
        starts from the other end: it listens for how you feel.
      </p>

      <h2 className={h2}>What the video walks through</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Talk your way:</strong> type, or tap the microphone and speak.
          Imotara can reply in a calm, natural voice, and hands-free mode lets
          the conversation simply flow.
        </li>
        <li>
          <strong>22 languages:</strong> eleven Indian languages and eleven from
          around the world, in your own script.
        </li>
        <li>
          <strong>Make it yours:</strong> give your companion a name and choose
          how it talks with you: as a close friend, calm and steady, like a
          coach, or like a mentor.
        </li>
        <li>
          <strong>Stories from many traditions:</strong> a short story or a line
          of wisdom, offered gently and only when it can help.
        </li>
        <li>
          <strong>Quiet spaces:</strong> a private journal, a Grief and Loss
          space, an Unsent Letter, reflection prompts and a thirty-day
          challenge.
        </li>
        <li>
          <strong>Patterns, not judgement:</strong> one-tap mood check-ins, a
          weekly recap and a thirty-day chart.
        </li>
        <li>
          <strong>Letters from your companion</strong> (Imotara Plus): a
          personal letter built from your own journey, every week, two weeks or
          month.
        </li>
        <li>
          <strong>Breathe:</strong> box breathing or 4-7-8, with soft sounds of
          rain or ocean.
        </li>
      </ul>

      <h2 className={h2}>Safety and privacy</h2>
      <p>
        If something you say sounds like you might be in danger, Imotara shows
        real helpline numbers for your country, in your language. It is honest
        about itself: a wellness companion, not therapy and not a doctor.
        Conversations stay in your browser or on your phone. Cloud backup is off
        unless you switch it on, and to reply, messages go to our service
        providers. There are no ads, your chats are never sold, and you can
        delete everything at any time.
      </p>

      <h2 className={h2}>When you need a real person</h2>
      <p>
        Imotara Connect lets adults talk with a verified wellness companion by
        chat, audio call or video call. You pay only for the minutes you use,
        and calls are never recorded. It is peer support, not clinical care,
        and you switch it on in Settings.
      </p>

      <p>
        Want the short version first? Read <Link href="/blog/what-is-imotara" className="text-sky-300 hover:underline">What is Imotara?</Link>,
        or simply <Link href="/chat" className="text-sky-300 hover:underline">start talking</Link>.
        No account is needed to begin.
      </p>
    </div>
  );
}
