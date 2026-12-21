// src/components/answers/LangAnswerPageView.tsx
// #302: one /answers page in Bengali or Hindi ⇒ src/data/answerPagesLang.ts.
// Same layout and the same safety panel as the English page (src/app/answers/[slug]/page.tsx).
// 🔴 The "when to talk to someone" panel is full weight, never collapsed, always names a real service.

import type { Metadata } from "next";
import Link from "next/link";

import { publisherNode, NOT_THERAPY_SCHEMA_NOTE } from "@/lib/seo/publisher";
import { OG_IMAGE } from "@/lib/seo/ogImage";
import { LANG_ANSWER_LABELS, translationsOf, type LangAnswerPage } from "@/data/answerPagesLang";

const SITE_URL = "https://www.imotara.com";

export function langAnswerUrl(p: { lang: string; slug: string }): string {
    return `${SITE_URL}/${p.lang}/answers/${p.slug}`;
}

/** en + every translation of the same page, so search engines and assistants see them as one. */
export function answerHreflang(slug: string): Record<string, string> {
    const map: Record<string, string> = { en: `${SITE_URL}/answers/${slug}` };
    for (const l of translationsOf(slug)) map[l] = langAnswerUrl({ lang: l, slug });
    return map;
}

export function langAnswerMetadata(page: LangAnswerPage): Metadata {
    const url = langAnswerUrl(page);
    return {
        title: page.metaTitle,
        description: page.metaDescription,
        keywords: page.keywords,
        alternates: { canonical: url, languages: answerHreflang(page.slug) },
        openGraph: {
            ...OG_IMAGE,
            type: "article",
            url,
            siteName: "Imotara",
            locale: LANG_ANSWER_LABELS[page.lang].ogLocale,
            title: page.metaTitle,
            description: page.metaDescription,
        },
    };
}

export default function LangAnswerPageView({ page }: { page: LangAnswerPage }) {
    const t = LANG_ANSWER_LABELS[page.lang];
    const url = langAnswerUrl(page);
    const faqSchema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        publisher: publisherNode(),
        inLanguage: page.lang,
        isPartOf: { "@type": "WebSite", name: "Imotara", url: SITE_URL },
        disambiguatingDescription: NOT_THERAPY_SCHEMA_NOTE,
        url,
        mainEntity: [
            { "@type": "Question", name: page.question, acceptedAnswer: { "@type": "Answer", text: page.shortAnswer } },
            ...page.sections.map((s) => ({
                "@type": "Question",
                name: s.heading,
                acceptedAnswer: { "@type": "Answer", text: s.body.join(" ") },
            })),
        ],
    };

    return (
        <main lang={page.lang} className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6" aria-labelledby="page-title">
            <script
                type="application/ld+json"
                // eslint-disable-next-line react/no-danger
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
            />
            <div className="space-y-8">
                <section>
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-medium uppercase tracking-widest text-sky-400">{t.kicker}</p>
                        <Link href={`/answers/${page.slug}`} hrefLang="en" className="text-xs text-zinc-400 hover:text-zinc-200">
                            {t.english}
                        </Link>
                    </div>
                    <h1 id="page-title" className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
                        {page.question}
                    </h1>
                    <p className="mt-4 rounded-2xl border border-sky-500/25 bg-sky-500/8 px-5 py-4 text-base leading-8 text-zinc-100">
                        {page.shortAnswer}
                    </p>
                </section>

                {page.sections.map((section) => (
                    <section key={section.heading}>
                        <h2 className="text-xl font-semibold text-zinc-100">{section.heading}</h2>
                        {section.body.map((para) => (
                            <p key={para.slice(0, 40)} className="mt-3 text-base leading-8 text-zinc-300">
                                {para}
                            </p>
                        ))}
                    </section>
                ))}

                <section aria-labelledby="try-now">
                    <h2 id="try-now" className="text-xl font-semibold text-zinc-100">{t.tryNow}</h2>
                    <ul className="mt-3 space-y-2">
                        {page.tryNow.map((item) => (
                            <li key={item.slice(0, 40)} className="text-base leading-8 text-zinc-300">• {item}</li>
                        ))}
                    </ul>
                </section>

                <section aria-labelledby="when-to-get-help" className="rounded-2xl border border-amber-500/25 bg-amber-500/8 px-5 py-4">
                    <h2 id="when-to-get-help" className="text-lg font-semibold text-amber-200">{t.whenToGetHelp}</h2>
                    <ul className="mt-3 space-y-2">
                        {page.whenToGetHelp.map((item) => (
                            <li key={item.slice(0, 40)} className="text-sm leading-7 text-amber-100/90">{item}</li>
                        ))}
                    </ul>
                </section>

                <section className="flex flex-wrap gap-3">
                    <Link
                        href="/chat"
                        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 px-6 py-3 text-sm font-medium text-white shadow-lg transition hover:brightness-110"
                    >
                        {t.talk}
                    </Link>
                    <Link
                        href={`/faq/${page.lang}`}
                        className="inline-flex items-center gap-2 rounded-full border border-zinc-700 px-5 py-3 text-sm text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100"
                    >
                        FAQ
                    </Link>
                </section>
            </div>
        </main>
    );
}
