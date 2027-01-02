// #361 step 24: /tokens holds a personal part (balance, purchase, history).
// #379 (owner 02 Jan 2027, pick "Open /tokens to all"): once tokens are on, /upgrade redirects here
// (next.config.ts), so this is the website's ONE public price page — what each pack gets you, what
// each thing costs, what stays free. Search may list it only while the switch is on; with the switch
// off the page says "not yet" and stays out of search, as before.
import type { Metadata } from "next";
import { brandTitle } from "@/lib/seo/brandTitle";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";

export function generateMetadata(): Metadata {
  const on = tokensEnabled();
  return {
    title: brandTitle(on ? "Tokens and prices — Imotara" : "Tokens — Imotara"),
    description: on
      ? "Imotara is free to use, with free full replies every day. Token packs are optional, never renew and never expire: see what each pack gets you, what each thing costs and what is always free."
      : undefined,
    robots: on ? { index: true, follow: true } : { index: false, follow: false },
    alternates: on ? { canonical: "https://www.imotara.com/tokens" } : undefined,
  };
}

export default function TokensLayout({ children }: { children: React.ReactNode }) {
  return children;
}
