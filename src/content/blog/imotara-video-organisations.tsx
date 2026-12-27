// src/content/blog/imotara-video-organisations.tsx
// #313 (owner 23 Dec 2026): the organisations video, with the key points.
// ⚠️ OUR words claim only what is live today. The HR team-level wellbeing view
// is being built (#311) ⇒ described as coming, never as live. "AI" appears
// only for the workplace trend (owner 22 Dec), never for Imotara.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";

export const meta: BlogPost = {
  slug: "imotara-video-organisations",
  title: "Video: a private companion for every employee",
  description:
    "Stress, loneliness and conflict at work, and the pressure of tools that change faster than ever. This video shows how a private companion helps people at work, without anything they say reaching the office.",
  date: "2026-12-24",
  category: "Stories",
  tags: ["video", "workplace", "organisations", "stress", "HR"],
  author: { name: "Soumen Roy", role: "Founder, Imotara" },
  readingTime: 4,
  coverEmoji: "🎬",
  coverImage: "/blog/videos/organisations.jpg",
  language: "English",
  languageCode: "en",
  video: "organisations",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";

export default function Content({ lang: _lang }: { lang?: "en" } = {}) {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        Deadlines, meetings, messages late at night, and through it all a smile,
        because at work you have to look fine. Inside, it can be a very
        different story.
      </p>

      <h2 className={h2}>The numbers</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          The World Health Organization estimates that depression and anxiety
          cost the world about twelve billion working days every year.
        </li>
        <li>
          In Gallup's global workplace survey, four in ten employees said they
          felt a lot of stress the previous day, and more than one in five felt
          lonely.
        </li>
        <li>
          In the American Psychological Association's Work in America survey
          for 2026, 48% of workers worried that AI could make some or all of
          their job duties obsolete.
        </li>
      </ul>

      <h2 className={h2}>Why people keep it to themselves</h2>
      <p>
        At work, colleagues are also competitors, your manager decides your
        appraisal, and HR works for the company. So most people carry their
        worries home. For HR and leaders, the hardest part is not knowing. Often
        the first sign is a sick leave, a burnout or a resignation.
      </p>

      <h2 className={h2}>What Imotara gives each person</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>A private place to let it out:</strong> before a big meeting,
          after a hard call or at midnight, in any of 22 languages. Nothing they
          say is ever shown to their employer.
        </li>
        <li>
          <strong>Tools for stress:</strong> slow breathing, grounding, setting
          a worry aside until later, and mood check-ins that show patterns.
        </li>
        <li>
          <strong>Help with conflict:</strong> Imotara doesn't just agree with
          you. It helps you see the other side and find calm, clear words for a
          difficult conversation.
        </li>
        <li>
          <strong>The human side of change:</strong> it calms the fear, helps you
          plan one small step to learn something new, and reminds you what you
          are good at.
        </li>
        <li>
          <strong>Real people:</strong> through Imotara Connect, a verified
          wellness companion by chat, audio or video call. Calls are never
          recorded.
        </li>
      </ul>

      <h2 className={h2}>For the organisation</h2>
      <p>
        Every member gets their own private companion. Conversations are never
        shown to the organisation. We are now building a team-level view of how
        people feel, which will appear only for teams of ten or more, so no one
        can be singled out. It will never show what anyone said.
      </p>
      <p>
        To bring Imotara to your organisation, write to us at{" "}
        <a href="mailto:social@imotara.com" className="text-sky-300 hover:underline">social@imotara.com</a>{" "}
        or see who else Imotara is <Link href="/for" className="text-sky-300 hover:underline">written for</Link>, including{" "}
        <Link href="/for/ngos" className="text-sky-300 hover:underline">NGOs</Link> and{" "}
        <Link href="/for/hospitals" className="text-sky-300 hover:underline">hospitals</Link>.
      </p>
      <p>
        Imotara is a wellness companion, not therapy and not a crisis
        service. In an emergency, call your local emergency number.
      </p>
    </div>
  );
}
