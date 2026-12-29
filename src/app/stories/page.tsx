// #360 (owner 29 Dec 2026): Stories — 865 old stories retold, feelings first then big regions. Free, ☰ menu.
// Hidden unless IMOTARA_STORIES=on.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { brandTitle } from "@/lib/seo/brandTitle";
import { storiesOn } from "@/lib/stories/switch";
import { storyCards } from "@/lib/stories/data";
import { dailyOrder, indiaDay } from "@/lib/stories/catalog";
import StoriesClient from "./StoriesClient";

export const metadata = {
  title: brandTitle("Stories — old tales from every corner of the world — Imotara"),
  description: "865 fables, folk tales and old teaching stories from India and the whole world, retold simply. Pick a feeling or a place, then read or listen. Free.",
  // #360: kept out of search until the owner switches it on for everyone and says so.
  robots: { index: false, follow: false },
};

export default async function StoriesPage() {
  await connection();
  if (!storiesOn()) notFound();
  return <StoriesClient cards={dailyOrder(storyCards(), indiaDay())} />;
}
