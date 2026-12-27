// src/content/blog/imotara-video-teens-parents.tsx
// #313 (owner 23 Dec 2026): the teens & parents video, with the key points.
// Age rule = /terms (13+, under 18 with a parent's or guardian's consent).
// Connect is for adults only ⇒ offered to parents, never to teens.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";

export const meta: BlogPost = {
  slug: "imotara-video-teens-parents",
  title: "Video: teenagers, screens, and a safe place to talk",
  description:
    "What teenagers face online and offline, what parents go through, and how a private companion with no feed, no likes and no strangers can help both.",
  date: "2026-12-24",
  category: "Stories",
  tags: ["video", "teenagers", "parents", "screen time", "social media"],
  author: { name: "Soumen Roy", role: "Founder, Imotara" },
  readingTime: 4,
  coverEmoji: "🎬",
  coverImage: "/blog/videos/teens.jpg",
  language: "English",
  languageCode: "en",
  video: "teens",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";

export default function Content({ lang: _lang }: { lang?: "en" } = {}) {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        Picture a teenager's room, late at night. The door is closed, the lights
        are off, and the only glow is a screen. Friends are online, but fewer are
        real and face to face. The parents are just outside the door, but it
        feels like miles away.
      </p>

      <h2 className={h2}>The numbers</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          The World Health Organization says one in seven young people aged ten
          to nineteen live with a mental health condition, and most are never
          recognised or treated.
        </li>
        <li>
          In a Pew Research Center survey, almost half of American teens said
          they are online almost constantly.
        </li>
        <li>
          The US Surgeon General warned that more than three hours a day on
          social media can double the risk of symptoms of depression and
          anxiety.
        </li>
      </ul>

      <h2 className={h2}>Growing up is confusing</h2>
      <p>
        Teenagers start to feel grown up and want to make their own choices.
        That is healthy. But the part of the brain that plans ahead keeps
        developing into the twenties, so feelings come fast and strong. Fit in,
        or be myself? I want freedom, but I still need my parents. Parents
        struggle too: one-word answers, small talks that turn into fights, and
        not knowing a normal bad mood from real trouble.
      </p>

      <h2 className={h2}>How Imotara is different</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Not a feed:</strong> no likes, no followers, no strangers, no
          ads, and nothing built to keep you scrolling.
        </li>
        <li>
          <strong>Step by step:</strong> it helps name the feeling, look at the
          situation from another side instead of just agreeing, find one small
          step for today, and turn back toward real life: a friend, a parent,
          time outside, sleep.
        </li>
        <li>
          <strong>Tools:</strong> slow breathing and grounding when panic rises,
          an Unsent Letter, calm spaces and mood check-ins.
        </li>
        <li>
          <strong>Help to talk with parents:</strong> it doesn't take sides. It
          helps find calm words, so you can be heard instead of winning the
          fight.
        </li>
        <li>
          <strong>Safety first:</strong> if a teen sounds like they might be in
          danger, Imotara shows the helpline numbers for their own country, and
          one tap on Call puts them through.
        </li>
      </ul>

      <h2 className={h2}>For parents</h2>
      <p>
        Imotara is for ages 13 and over, and anyone under 18 uses it with a
        parent's or guardian's consent (see our <Link href="/terms" className="text-sky-300 hover:underline">terms</Link>).
        Your teen's conversations stay private. No other person sees them, not
        even you, and that privacy is exactly why teens open up. To write a
        reply, messages pass through our reply service, and they are never sold.
        Instead of gifting another social app, you can set Imotara up together,
        choose the language, and give the companion a name.
      </p>
      <p>
        Imotara is there for parents too, to talk through your own worry or
        plan a hard conversation. Through Imotara Connect, adults can talk with
        a real, verified wellness companion. More on{" "}
        <Link href="/for/parents" className="text-sky-300 hover:underline">Imotara for parents</Link>.
        Schools can write to us at{" "}
        <a href="mailto:social@imotara.com" className="text-sky-300 hover:underline">social@imotara.com</a>.
      </p>
      <p>
        Imotara is a wellness companion, not therapy and not a crisis
        service. In an emergency, call your local emergency number.
      </p>
    </div>
  );
}
