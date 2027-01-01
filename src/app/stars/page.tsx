// #334 "Your stars" — hidden (404) unless IMOTARA_ASTROLOGY=on (everyone) or =internal (flagged
// internal accounts signed in on this browser only). Read at request time, so the
// switch works without a new build. Not indexed while the owner tests it.
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusFallback } from "@/components/imotara/StatusLine";
import { astrologyOn, astroPageAllowed } from "@/lib/astro/server";
import { brandTitle } from "@/lib/seo/brandTitle";
import StarsClient from "./StarsClient";

export const metadata = {
  title: brandTitle("Your stars — Imotara"),
  robots: { index: false, follow: false },
};

export default async function StarsPage() {
  await connection();
  if (!astrologyOn()) notFound();
  if (!(await astroPageAllowed())) notFound();
  return (
    <Suspense fallback={<StatusFallback k="openingStars" />}>
      <StarsClient />
    </Suspense>
  );
}
