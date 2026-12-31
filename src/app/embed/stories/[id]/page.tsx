// #364: one story inside the phone/TV app. Same reader as the website; Back (TV remote) returns to the list.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { storiesOn } from "@/lib/stories/switch";
import { getStory, storyCards, storyIndex } from "@/lib/stories/data";
import { STORIES_CHUNK } from "@/lib/stories/translated";
import StoryReader from "@/app/stories/[id]/StoryReader";
import EmbedStoriesShell from "../EmbedStoriesShell";
import { embedQuery } from "../embedQuery";

export const metadata = { title: { absolute: "Imotara" }, robots: { index: false, follow: false } };

export default async function EmbeddedStoryPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const { id } = await params;
  const s = storiesOn() ? getStory(id) : undefined;
  if (!s) notFound();
  const q = embedQuery(await searchParams);
  const same = storyCards().filter((c) => c.feelings.includes(s.feelings[0]));
  return (
    <EmbedStoriesShell backTo={`/embed/stories${q}`}>
      <StoryReader story={s} same={same} chunk={Math.floor(storyIndex(s.id) / STORIES_CHUNK)} base="/embed/stories" q={q} />
    </EmbedStoriesShell>
  );
}
