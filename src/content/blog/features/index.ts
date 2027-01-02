// src/content/blog/features/index.ts — every feature post (02 Jan 2027, owner): 17 topics × 5 languages (85 posts).
import type { BlogPostModule } from "@/lib/blog";
import { featureModules } from "./FeaturePost";
import type { FeatureTopic } from "./types";
import { STORY_TOPICS } from "./stories";
import { YOGA_TOPICS } from "./yoga";
import { STARS_TOPICS } from "./stars";
import { LETTER_TOPICS } from "./letters";
import { CALM_TOPICS, VOICE_TOPICS } from "./calm";
import { MOOD_TOPICS, PEOPLE_TOPICS } from "./life";

export const FEATURE_TOPICS: FeatureTopic[] = [
  ...STORY_TOPICS,
  ...YOGA_TOPICS,
  ...STARS_TOPICS,
  ...LETTER_TOPICS,
  ...CALM_TOPICS,
  ...VOICE_TOPICS,
  ...MOOD_TOPICS,
  ...PEOPLE_TOPICS,
];

export const FEATURE_POST_MODULES: BlogPostModule[] = FEATURE_TOPICS.flatMap(featureModules);
