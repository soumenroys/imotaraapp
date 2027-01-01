// #361 step 32: the "What's changing" notice page — personal (the visitor's own lines), not for search.
import type { Metadata } from "next";
import { brandTitle } from "@/lib/seo/brandTitle";

export const metadata: Metadata = {
  title: brandTitle("What's changing — Imotara"),
  robots: { index: false, follow: false },
};

export default function WhatsChangingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
