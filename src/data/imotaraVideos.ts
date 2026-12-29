// src/data/imotaraVideos.ts
//
// #313 (23 Dec 2026, owner): the four long Imotara videos on YouTube, in ONE
// place, so the blog posts, the "Who it's for" pages, the sitemap and the
// structured data all name the same video, the same length and the same
// chapters.
//
// 🔒 Privacy: the site never loads YouTube itself. The card shows OUR OWN copy
// of the thumbnail (public/blog/videos/) and is a plain link out to YouTube —
// nothing from YouTube runs and no YouTube cookie is set until the reader
// chooses to go there. So /privacy needs no new line. If this ever becomes an
// embedded player, /privacy must say so first (owner OKs legal text).
//
// Chapters are copied from the published YouTube descriptions (22–23 Dec 2026).
// They describe what the VIDEO says. Any claim a post makes in its own words
// must be true on the live product today — see the notes on each post.

export type ImotaraVideoKey = "overview" | "elders" | "organisations" | "teens" | "yoga" | "stars";

export interface VideoChapter {
  /** Seconds from the start. */
  at: number;
  label: string;
}

export interface ImotaraVideo {
  key: ImotaraVideoKey;
  youtubeId: string;
  title: string;
  description: string;
  /** ISO 8601 duration, e.g. PT12M27S */
  duration: string;
  /** Human length shown on the card, e.g. "12:27" */
  lengthLabel: string;
  /** ISO 8601 with offset — when it went public on YouTube. */
  uploadDate: string;
  /** Path under /public. */
  thumbnail: string;
  /** Blog post that carries this video. */
  postSlug: string;
  chapters: VideoChapter[];
}

function t(mmss: string): number {
  const [m, s] = mmss.split(":").map(Number);
  return m * 60 + s;
}

function chapters(text: string): VideoChapter[] {
  return text
    .trim()
    .split("\n")
    .map((line) => {
      const i = line.indexOf(" ");
      return { at: t(line.slice(0, i)), label: line.slice(i + 1).trim() };
    });
}

export const IMOTARA_VIDEOS: Record<ImotaraVideoKey, ImotaraVideo> = {
  overview: {
    key: "overview",
    youtubeId: "frE-6Sd0d1Q",
    title: "Imotara: a private companion for how you really feel",
    description:
      "What Imotara is, how it differs from a general question-and-answer app, and everything it can do: voice, 22 languages, stories, calm spaces, letters, safety and privacy.",
    duration: "PT12M27S",
    lengthLabel: "12:27",
    uploadDate: "2026-12-22T21:14:00+05:30",
    thumbnail: "/blog/videos/overview.jpg",
    postSlug: "imotara-video-overview",
    chapters: chapters(`
0:00 Welcome to Imotara
0:16 When the night gets loud
0:33 What Imotara is
0:50 The risks of general question-and-answer apps
1:32 How Imotara is different
1:46 Six things that make it different
2:16 Imotara vs a general Q&A app
2:51 Web, iPhone, Android & TV
3:16 Imotara Connect
3:34 Getting started
3:58 Talk with your voice
4:21 22 languages
4:40 Your companion style
5:03 Stories from many traditions
5:35 Psychological tools
6:11 Calm spaces
6:36 Your history & mood trends
6:58 Weekly & monthly letters
7:29 Breathe
7:48 Safety & crisis help
8:12 Privacy
8:33 Imotara Connect
8:41 Imotara on your TV
9:26 Face to face: chat, audio & video
9:53 How Connect works
10:37 Free & Imotara Plus
11:01 For organisations & teams
11:34 Recap
12:02 Get Imotara
`),
  },
  elders: {
    key: "elders",
    youtubeId: "YBqbe5d_6WI",
    title: "Imotara for our elders: company, safety and care",
    description:
      "Loneliness in old age, and how Imotara keeps elders company: no typing, their own language, life stories, grief, sleep and safety — and what it means for old-age homes.",
    duration: "PT12M27S",
    lengthLabel: "12:27",
    uploadDate: "2026-12-22T23:20:00+05:30",
    thumbnail: "/blog/videos/elders.jpg",
    postSlug: "imotara-video-elders",
    chapters: chapters(`
0:00 A companion for our elders
0:26 Loneliness in old age
0:50 The facts: 1 in 4 older people is isolated
1:20 Challenges elders face
1:52 Why general Q&A apps can be risky for elders
2:26 How Imotara is different
2:43 No typing — just talk
3:14 22 languages
3:37 Imotara on the TV
4:28 Company at any hour
4:57 Sharing life memories
5:21 Stories from many traditions
5:51 Where to find Imotara
6:08 Grief and loss
6:31 Body and mind: sleep, pain, breathing
7:04 Safety first: one-tap emergency call
7:37 Ethical and private
8:08 Real people: chat, audio and video calls
8:40 Letters from their companion
9:13 For old-age homes and care homes
9:35 Wellbeing view for the head of the home
10:14 For care staff
10:42 Family, therapists and doctors, round the clock
11:21 Recap
11:58 Start today
`),
  },
  organisations: {
    key: "organisations",
    youtubeId: "RP96i9CXxz0",
    title: "Imotara for organisations: a private companion for every employee",
    description:
      "Stress, loneliness and conflict at work, the new pressure of fast-changing tools, and how a private companion helps people — while the organisation learns how teams feel, never what anyone said.",
    duration: "PT11M58S",
    lengthLabel: "11:58",
    uploadDate: "2026-12-23T00:12:00+05:30",
    thumbnail: "/blog/videos/organisations.jpg",
    postSlug: "imotara-video-organisations",
    chapters: chapters(`
0:00 A companion for every employee
0:23 A normal working week
0:48 The facts: stress and loneliness at work
1:19 Why it is hard to open up at work
1:41 Small companies vs large companies
2:11 Different ages, different loads
2:52 Every role has its own pressure
3:19 Conflict between ambitious people
3:48 The new pressure of AI at work
4:29 HR's problem: not knowing
4:53 How Imotara is different
5:10 A private place to let it out
5:39 Tools for stress
6:07 Help with conflict
6:33 For every age and role
7:04 The human side of change
7:28 Where to find Imotara
7:46 Real people: chat, audio and video calls
8:22 Safety first
8:57 For the organisation
9:30 HR's team-level wellbeing view
10:07 Act before burnout
10:32 Someone always there
10:55 Recap
11:28 Start today
`),
  },
  teens: {
    key: "teens",
    youtubeId: "fUCRrqICKfc",
    title: "Imotara for teenagers and parents: a safe place in a world of screens",
    description:
      "What teenagers face online and offline, what parents go through, and how a private companion with no feed, no likes and no strangers can help both.",
    duration: "PT10M41S",
    lengthLabel: "10:41",
    uploadDate: "2026-12-23T01:10:00+05:30",
    thumbnail: "/blog/videos/teens.jpg",
    postSlug: "imotara-video-teens-parents",
    chapters: chapters(`
0:00 A safe companion for teens and parents
0:22 Alone in a dark room with a screen
0:54 The facts: teens, screens and mental health
1:50 New pressures of the digital world
2:19 Offline pressure: exams and the future
2:42 "I'm grown up" — but not quite yet
3:19 Teens' inner conflicts
3:46 What parents are going through
4:16 Apps built for answers and scrolling
4:44 How Imotara is different
5:04 A safe place to let it out
5:31 Step by step: psychology & counselling ideas
6:06 Tools: breathing, grounding, unsent letter
6:31 Help to talk with parents
7:02 Not built to keep you scrolling
7:25 Safety first
7:52 Private by design
8:12 For parents: 13+ with your consent
8:45 A better gift than another feed
9:12 Support for parents too
9:41 Recap
10:13 Start today
`),
  },
  // 29 Dec 2026 (owner): the two feature videos. Android phones, tablets and TV get both
  // features with the 1.8.1 app update — the posts say "with the latest Imotara app update".
  yoga: {
    key: "yoga",
    youtubeId: "2Z56nBbMx8g",
    title: "Free yoga, pranayama and mudras with a guiding voice",
    description:
      "Gentle yoga that starts from how you feel: 28 postures, 10 breathing practices and 18 mudras, each with a picture, plain steps, who should not do it and a calm voice guide. Free, in 22 languages.",
    duration: "PT8M23S",
    lengthLabel: "8:23",
    uploadDate: "2026-12-29T02:00:00+05:30",
    thumbnail: "/blog/videos/yoga.jpg",
    postSlug: "free-yoga-pranayama-mudras",
    chapters: chapters(`
0:00 Welcome
0:23 Why it's hard to start
0:53 Start with how you feel
1:23 Safety first
1:54 Practices made for you
2:21 Over 50 practices
2:54 Picture, steps and voice
3:18 Hands free
3:43 Breathe
4:03 Mudras
4:34 Everyday moments
5:04 22 languages
5:41 Part of Imotara
6:10 On your TV
6:37 Everywhere you are
7:00 Free, and gentle
7:55 Get Imotara
`),
  },
  stars: {
    key: "stars",
    youtubeId: "UIJy1pFxz5I",
    title: "Your stars: a free birth chart in Western, Vedic and KP astrology",
    description:
      "Your birth chart in three systems side by side, today's sky in your houses, readings, a life-trends dashboard, questions by voice and a birth-time finder. Free, in 22 languages, for reflection.",
    duration: "PT8M9S",
    lengthLabel: "8:09",
    uploadDate: "2026-12-29T02:10:00+05:30",
    thumbnail: "/blog/videos/stars.jpg",
    postSlug: "free-birth-chart-western-vedic-kp",
    chapters: chapters(`
0:00 Welcome
0:22 What people look for
0:58 Your birth details
1:24 Birth time finder
1:47 Western, Vedic and KP
2:20 Your chart, beautifully drawn
2:47 Today's sky
3:02 Readings for you
3:22 Life trends — your dashboard
4:05 Strongest months ahead
4:27 See the full calculation
4:48 Ask your stars
5:23 Hands-free voice
5:42 22 languages
5:59 Part of Imotara
6:22 Everywhere you are
6:40 Free, and honest
7:42 Get Imotara
`),
  },
};

export function youtubeWatchUrl(v: ImotaraVideo, atSeconds?: number): string {
  const base = `https://www.youtube.com/watch?v=${v.youtubeId}`;
  return atSeconds ? `${base}&t=${atSeconds}s` : base;
}

export function formatChapterTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** schema.org VideoObject for a page that features this video. */
export function videoObjectJsonLd(v: ImotaraVideo, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: v.description,
    thumbnailUrl: [`${siteUrl}${v.thumbnail}`],
    uploadDate: v.uploadDate,
    duration: v.duration,
    contentUrl: youtubeWatchUrl(v),
    embedUrl: `https://www.youtube.com/embed/${v.youtubeId}`,
    publisher: { "@type": "Organization", name: "Imotara", url: siteUrl },
    hasPart: v.chapters.map((c, i) => ({
      "@type": "Clip",
      name: c.label,
      startOffset: c.at,
      endOffset: v.chapters[i + 1]?.at ?? undefined,
      url: youtubeWatchUrl(v, c.at),
    })),
  };
}
