// #361 step 24: /tokens is a personal page (balance, purchase, history) — not for search results.
import type { Metadata } from "next";
import { brandTitle } from "@/lib/seo/brandTitle";

export const metadata: Metadata = {
  title: brandTitle("Tokens — Imotara"),
  robots: { index: false, follow: false },
};

export default function TokensLayout({ children }: { children: React.ReactNode }) {
  return children;
}
