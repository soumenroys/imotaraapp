// src/content/blog/features/FeaturePost.tsx
// 02 Jan 2027 (owner): turns one FeatureTopic (all five languages) into five blog modules.
// Same look as the hand-written yoga / stars posts (h2 / list / link classes copied from them).
// Non-English posts show the English body on ?en=1 (the page pairs them by hreflang).
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { BlogPost, BlogPostModule } from "@/lib/blog";
import { FEATURE_COMMON } from "./common";
import { FEATURE_LANGS, type FeatureLang, type FeaturePostText, type FeatureTopic } from "./types";

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

/** **bold** → <strong>. Nothing else is parsed (no HTML from data). */
function rich(s: string): ReactNode {
  const parts = s.split(/\*\*(.+?)\*\*/g);
  return parts.map((p, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="text-zinc-100">
        {p}
      </strong>
    ) : (
      p
    ),
  );
}

export function featureImage(key: string, lang: FeatureLang, kind: "cover" | "screen"): string {
  return kind === "cover" ? `/blog/features/${key}-${lang}.jpg` : `/blog/features/${key}-${lang}-screen.jpg`;
}

function Body({ topic, lang }: { topic: FeatureTopic; lang: FeatureLang }) {
  const t: FeaturePostText = topic.text[lang];
  const c = FEATURE_COMMON[lang];
  const rtl = lang === "ar";
  return (
    <div
      lang={lang}
      dir={rtl ? "rtl" : undefined}
      className={`space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8${rtl ? " text-right" : ""}`}
    >
      {t.body.map((b, i) => (
        <section key={i} className="space-y-5">
          {b.h ? <h2 className={h2}>{b.h}</h2> : null}
          {(b.p ?? []).map((p, j) => (
            <p key={j}>{rich(p)}</p>
          ))}
          {b.list ? (
            <ul className={li}>
              {b.list.map((x, j) => (
                <li key={j}>{rich(x)}</li>
              ))}
            </ul>
          ) : null}
          {b.shot ? (
            <figure className={topic.wideShot ? "mx-auto max-w-2xl" : "mx-auto max-w-xs"}>
              <Image
                src={featureImage(topic.key, lang, "screen")}
                alt={t.shotCaption}
                width={topic.wideShot ? 1280 : 430}
                height={topic.wideShot ? 720 : 860}
                className="w-full rounded-2xl border border-white/10 shadow-lg"
              />
              <figcaption className="mt-2 text-center text-xs text-zinc-500">{t.shotCaption}</figcaption>
            </figure>
          ) : null}
        </section>
      ))}

      <p>
        {c.tryLabel}{" "}
        <Link href={topic.href} className={a} dir="ltr">
          imotara.com{topic.href === "/" ? "" : topic.href.split("?")[0]}
        </Link>
      </p>

      <h2 className={h2}>{c.alsoHeading}</h2>
      <p>{c.alsoLead}</p>
      <ul className={li}>
        {c.alsoList.map((x, j) => (
          <li key={j}>{x}</li>
        ))}
      </ul>

      <p className="text-zinc-400">
        {t.note} {c.reachUs}{" "}
        <a href="mailto:social@imotara.com" className={a} dir="ltr">
          social@imotara.com
        </a>
        . {c.notTherapy}
      </p>
    </div>
  );
}

/** The five blog modules of one topic, in FEATURE_LANGS order. */
export function featureModules(topic: FeatureTopic): BlogPostModule[] {
  const en = topic.text.en;
  return FEATURE_LANGS.map((lang) => {
    const t = topic.text[lang];
    const c = FEATURE_COMMON[lang];
    const meta: BlogPost = {
      slug: t.slug,
      title: t.title,
      description: t.description,
      date: topic.date,
      category: topic.category,
      tags: t.tags,
      author: c.author,
      readingTime: topic.readingTime,
      coverEmoji: topic.emoji,
      coverImage: featureImage(topic.key, lang, "cover"),
      translationGroup: `feature-${topic.key}`,
      ...(lang === "en"
        ? {}
        : { language: c.language, languageCode: lang, titleEn: en.title, descriptionEn: en.description }),
    };
    function Content({ lang: show }: { lang?: "en" } = {}) {
      return <Body topic={topic} lang={show === "en" ? "en" : lang} />;
    }
    Content.displayName = `Feature_${topic.key}_${lang}`;
    return { meta, default: Content };
  });
}
