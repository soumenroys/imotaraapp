// #364: the Stories list inside the phone/TV app (bare — HideOnEmbed). Links keep ?lang=&tv= and stay under /embed/.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { storiesOn } from "@/lib/stories/switch";
import { storyCards } from "@/lib/stories/data";
import { dailyOrder, indiaDay } from "@/lib/stories/catalog";
import StoriesClient from "@/app/stories/StoriesClient";
import EmbedStoriesShell from "./EmbedStoriesShell";
import { embedQuery } from "./embedQuery";

export const metadata = { title: { absolute: "Imotara" }, robots: { index: false, follow: false } };

export default async function EmbeddedStoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  if (!storiesOn()) notFound();
  const q = embedQuery(await searchParams);
  return (
    <EmbedStoriesShell backTo={null}>
      <StoriesClient cards={dailyOrder(storyCards(), indiaDay())} base="/embed/stories" q={q} />
    </EmbedStoriesShell>
  );
}
