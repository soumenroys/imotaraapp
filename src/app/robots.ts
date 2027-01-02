import type { MetadataRoute } from "next";

const base = (() => {
  const explicit = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") return "https://imotara.com";
  return "http://localhost:3000";
})();

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/hi",
          "/bn",
          "/ta",
          "/blog",
          "/blog/",
          "/about",
          "/guide",
          "/faq",
          "/donate",
          "/privacy",
          "/terms",
          "/ai-emotional-support",
          "/mood-tracker-app",
          "/ai-mental-wellness",
          "/upgrade",
          "/tokens", // #379: the public price page once tokens are on (noindex while off)
        ],
        disallow: [
          "/api/",
          "/admin",
          "/chat",
          "/history",
          "/profile",
          "/settings",
          "/feel",
          "/grow",
          "/reflect",
          "/connect",
          "/license-debug",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
