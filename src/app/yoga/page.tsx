// #358 (owner 28 Dec 2026): Yoga, breathing & mudras — free, ☰ menu, voice guided. Hidden unless IMOTARA_YOGA=on.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { brandTitle } from "@/lib/seo/brandTitle";
import { yogaOn } from "@/lib/yoga/switch";
import YogaClient from "./YogaClient";

export const metadata = {
  title: brandTitle("Yoga, breathing & mudras — Imotara"),
  description: "Gentle Indian yoga postures, breathing and hand gestures, matched to how you feel — with a voice to guide you. Free.",
  // #358: listed in the sitemap since the owner switched it on (28 Dec) — so search may index it.
  robots: { index: true, follow: true },
};

export default async function YogaPage() {
  await connection();
  if (!yogaOn()) notFound();
  return <YogaClient />;
}
