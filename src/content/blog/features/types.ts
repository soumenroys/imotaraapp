// src/content/blog/features/types.ts
// 02 Jan 2027 (owner): blog posts about Imotara's extra features (Stories, Yoga, Your stars, Letters,
// Breathing & grounding, Voice, Mood timeline, Family calls, TV) in en / hi / bn / es / ar (17 topics).
// One topic file holds all five languages of one article, so a translation can never drift into a
// different article. FeaturePost.tsx turns it into the { meta, default } module the blog expects.
//
// ⚠️ Wording rules (every language): no "AI" / "chatbot" / "bot" for Imotara — "companion" ·
// never therapy, a therapist, counselling, CBT, DBT, "evidence-based" · "70 reflection and grounding
// exercises" exactly · no "pen friend" (no such feature) · yoga never cures, heals or treats; mudra
// effects are traditional belief · astrology is for reflection, never predictions or advice on
// health, money, marriage or decisions · no back-end vendor names · no prices · no false privacy
// claims (messages go to our service providers to be answered). Guarded by featurePostsWording.test.ts.

export type FeatureLang = "en" | "hi" | "bn" | "es" | "ar";
export const FEATURE_LANGS: FeatureLang[] = ["en", "hi", "bn", "es", "ar"];

/** One block of the article body. Strings may use **bold**. */
export type FeatureBlock = {
  h?: string;
  p?: string[];
  list?: string[];
  /** Put the real-screen picture here (once per post). */
  shot?: boolean;
};

export type FeaturePostText = {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  body: FeatureBlock[];
  /** Alt text / caption of the real-screen picture. */
  shotCaption: string;
  /** The closing "please note" paragraph (honesty limits of this feature). */
  note: string;
};

export type FeatureTopic = {
  /** Image base name: /blog/features/<key>-<lang>.jpg (cover) and -screen.jpg (the real screen). */
  key: string;
  emoji: string;
  category: "Mindfulness" | "Product" | "Stories";
  readingTime: number;
  date: string;
  /** The real-screen picture is a wide TV screen (1280×720) instead of a phone screen. */
  wideShot?: boolean;
  /** Where the reader can open the feature (shown as the "Try it" line). */
  href: string;
  /** Feature name used in the "Also in Imotara" lead-in, per language. */
  text: Record<FeatureLang, FeaturePostText>;
};
