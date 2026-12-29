// #360 Stories: the 865 stories (server side only — pages pass the list without the text, and one story's text
// with its own page, so a visitor never downloads the whole 2 MB library).
// Built by scripts/stories/build-stories.py from the owner-approved master (Reports/Stories study/reports/).
import raw from "@/data/stories/stories.json";
import type { Story, StoryCard } from "./catalog";

const ALL = raw as Story[];
const BY_ID = new Map(ALL.map((s) => [s.id, s]));

export const storyCount = () => ALL.length;
export const getStory = (id: string): Story | undefined => BY_ID.get(String(id).toLowerCase());
export const allStoryIds = () => ALL.map((s) => s.id);

export function storyCards(): StoryCard[] {
  return ALL.map(({ id, title, region, sub, feelings, teen, minutes }) => ({ id, title, region, sub, feelings, teen, minutes }));
}
