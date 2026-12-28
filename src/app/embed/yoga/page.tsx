// #358: the same Yoga page inside the phone app (bare — HideOnEmbed), voice signed in with the app's token.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { yogaOn } from "@/lib/yoga/switch";
import EmbedYoga from "./EmbedYoga";

export const metadata = { title: { absolute: "Imotara" }, robots: { index: false, follow: false } };

export default async function EmbeddedYogaPage() {
  await connection();
  if (!yogaOn()) notFound();
  return <EmbedYoga />;
}
