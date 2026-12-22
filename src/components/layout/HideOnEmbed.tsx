"use client";
// #281 app (owner 22 Dec, option B): pages under /embed/ open INSIDE the phone
// app (the in-app call screen). They get the bare page only — no site header,
// menus, banners, consent popups, sign-in panel, offline worker, visit tally
// or Google Analytics (owner 21 Dec: no analytics inside the apps).
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export const EMBED_PREFIX = "/embed/";

export function isEmbedPath(pathname: string | null | undefined): boolean {
  return (pathname ?? "").startsWith(EMBED_PREFIX);
}

export default function HideOnEmbed({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (isEmbedPath(pathname)) return null;
  return <>{children}</>;
}
