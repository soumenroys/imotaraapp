// #334 app (owner 26 Dec 2026, option A — "✨ Stars" tab after Trends): Your stars INSIDE the Android app.
// Same page as /stars, bare (HideOnEmbed), signed in with the app's token. Same switch as /stars: off ⇒ 404;
// "internal" ⇒ the page asks /api/astro/access with the app's token and shows nothing unless allowed.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { astrologyOn } from "@/lib/astro/server";
import EmbedStars from "./EmbedStars";
import { StatusFallback } from "@/components/imotara/StatusLine";

// Neutral until the access check passes in the browser (the server cannot see the app's token):
// a signed-out visitor sees a blank "Imotara" page with no astrology words (owner 26 Dec).
export const metadata = { title: { absolute: "Imotara" }, robots: { index: false, follow: false } };

export default async function EmbeddedStarsPage() {
  await connection();
  if (!astrologyOn()) notFound();
  return <Suspense fallback={<StatusFallback k="loading" />}><EmbedStars /></Suspense>;
}
