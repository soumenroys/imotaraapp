// src/content/blog/imotara-video-elders.tsx
// #313 (owner 23 Dec 2026): the elders video, with the key points in words.
// ⚠️ OUR words claim only what is live today. NOT claimed here (the video's
// own chapters mention them): the TV app (in store review, #290), the care-home
// wellbeing view (#311) and family/doctor calls through Connect (#309 #310).
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";

export const meta: BlogPost = {
  slug: "imotara-video-elders",
  title: "Video: a gentle companion for our elders",
  description:
    "Loneliness in old age is common, and it hurts health. This video shows how Imotara keeps elders company: no typing, their own language, life stories, grief, sleep and safety.",
  date: "2026-12-24",
  category: "Stories",
  tags: ["video", "elders", "loneliness", "care homes", "grief"],
  author: { name: "Soumen Roy", role: "Founder, Imotara" },
  readingTime: 4,
  coverEmoji: "🎬",
  coverImage: "/blog/videos/elders.jpg",
  language: "English",
  languageCode: "en",
  video: "elders",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";

export default function Content({ lang: _lang }: { lang?: "en" } = {}) {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        Growing old can be beautiful, but it can also be lonely. Children move
        away, old friends pass on, and the house goes quiet. There is so much to
        say, and often no one to say it to.
      </p>

      <h2 className={h2}>This is not rare</h2>
      <p>
        There are now more than a billion people over sixty around the world.
        The World Health Organization estimates that about one in four older
        people is socially isolated. Loneliness raises the risk of depression,
        anxiety and memory decline. Even in a care home full of people, many
        residents still feel alone.
      </p>

      <h2 className={h2}>Why general question-and-answer apps can be risky</h2>
      <p>
        They expect you to type. They may agree with everything, or confidently
        give wrong information, and they may miss the quiet signs that someone
        is in danger. When someone is lonely and trusting, that is a real risk.
      </p>

      <h2 className={h2}>What Imotara does differently for elders</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Nothing new to learn, no typing:</strong> just talk. Imotara
          replies in a calm, natural voice, and the voice can be slowed down.
        </li>
        <li>
          <strong>Their own language:</strong> 22 languages, from Hindi, Bengali,
          Tamil and Marathi to English, Arabic, Spanish and Chinese.
        </li>
        <li>
          <strong>Company at any hour:</strong> at two in the afternoon, or at
          two in the morning when sleep won't come. Imotara remembers their name
          and what they choose to share.
        </li>
        <li>
          <strong>A lifetime of stories:</strong> gentle questions about the
          village they grew up in or their wedding day, and stories from many
          traditions in return.
        </li>
        <li>
          <strong>Grief:</strong> a quiet Grief and Loss space, and an Unsent
          Letter to say what they never got to say.
        </li>
        <li>
          <strong>Sleep:</strong> a slow breathing exercise with soft sounds of
          rain or ocean.
        </li>
      </ul>

      <h2 className={h2}>Safety, honesty and privacy</h2>
      <p>
        If something they say sounds like danger, Imotara shows the helpline
        and emergency numbers for their own country, and one tap on Call puts
        them through. It never pretends to be a person, a doctor or therapy.
        There are no ads, and nothing about them is ever sold. Conversations
        stay on their own device unless they choose a backup (to write a reply,
        messages go to our service providers), and everything can be deleted
        at any time.
      </p>

      <h2 className={h2}>For families and old-age homes</h2>
      <p>
        Through Imotara Connect, adults can also talk with a real, verified
        wellness companion by chat, audio or video call. If you run an old-age
        home or care home and would like every resident to have their own
        private companion, write to us at{" "}
        <a href="mailto:social@imotara.com" className="text-sky-300 hover:underline">social@imotara.com</a>.
        There is more for families on <Link href="/for/seniors" className="text-sky-300 hover:underline">Imotara for seniors</Link>{" "}
        and <Link href="/for/care-homes" className="text-sky-300 hover:underline">Imotara for care homes</Link>.
      </p>
    </div>
  );
}
