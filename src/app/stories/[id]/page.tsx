// #360: one story — picture header, Listen, the story, "What this story teaches", Talk with Imotara, Save, Next.
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { brandTitle } from "@/lib/seo/brandTitle";
import { storiesOn } from "@/lib/stories/switch";
import { getStory, storyCards, storyIndex } from "@/lib/stories/data";
import { STORIES_CHUNK } from "@/lib/stories/translated";
import StoryReader from "./StoryReader";

// 🔴 notFound() here, in the metadata step, so an unknown id (or the switch off) is a real 404, not a 200
// that shows the not-found page (see blog/[slug]/page.tsx for the soft-404 this avoids).
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const s = storiesOn() ? getStory(id) : undefined;
  if (!s) notFound();
  return {
    title: brandTitle(`${s.title} — Stories — Imotara`),
    description: s.teaches.slice(0, 160),
    robots: { index: false, follow: false },
  };
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const s = storiesOn() ? getStory(id) : undefined;
  if (!s) notFound();
  // for "Next story": the others that share its first feeling (titles only, no text)
  const same = storyCards().filter((c) => c.feelings.includes(s.feelings[0]));
  return <StoryReader story={s} same={same} chunk={Math.floor(storyIndex(s.id) / STORIES_CHUNK)} />;
}
