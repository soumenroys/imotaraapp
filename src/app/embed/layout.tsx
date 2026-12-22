// #281 app: pages shown INSIDE the phone apps (bare — see HideOnEmbed). Never indexed.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Call", // the site template adds " · Imotara"
  robots: { index: false, follow: false },
};

export default function EmbedLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
