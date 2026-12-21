// src/app/bn/answers/[slug]/page.tsx — #302: the /answers pages in this language ⇒ src/data/answerPagesLang.ts
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LangAnswerPageView, { langAnswerMetadata } from "@/components/answers/LangAnswerPageView";
import { langAnswerFor, langAnswersFor } from "@/data/answerPagesLang";

/** ⛔ A real 404 for anything not in the data, never an open-ended route. */
export const dynamicParams = false;

export function generateStaticParams() {
    return langAnswersFor("bn").map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const page = langAnswerFor("bn", (await params).slug);
    return page ? langAnswerMetadata(page) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
    const page = langAnswerFor("bn", (await params).slug);
    if (!page) notFound();
    return <LangAnswerPageView page={page} />;
}
