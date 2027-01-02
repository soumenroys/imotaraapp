// src/data/videoLibrary.ts
//
// 02 Jan 2027 (owner): EVERY Imotara video on YouTube is also listed on the blog, in a Videos section
// sorted by category (/blog/videos), so search engines and LLMs can find and read what each one says.
// The section grows: the day a new video goes public, add ONE line below. The hub page, the category
// page, the video's own page, the sitemap and the ☰ menu's Videos page all update from this list.
//
// 🔒 Privacy: the same rule as src/data/imotaraVideos.ts. Our own copy of the thumbnail
// (public/blog/videos/lib/<youtubeId>.jpg) and a plain link out to YouTube. No YouTube player, script
// or cookie on our site, so /privacy needs no new line. An embedded player would need /privacy first.
//
// ⚠️ Titles and descriptions are OUR words (what the video shows), not copied from YouTube, and follow
// the wording rules: no "AI" / "chatbot" / "bot" for Imotara (the workplace trend is the one exception),
// never therapy or a therapist, no false privacy claims (messages go to our service providers to be
// answered), astrology is for reflection, yoga never cures. Guarded by videoLibrary.test.ts.
//
// ➕ Adding a video: save the thumbnail as public/blog/videos/lib/<youtubeId>.jpg (960×540 for a wide
// video, 360×640 for an upright short), then add  v(youtubeId, slug, category, title, description,
// uploadDate, seconds, "wide" | "tall")  to VIDEO_LIBRARY. Nothing else to change.

export type VideoCategoryKey =
  | "start-here"
  | "digital-addiction"
  | "overthinking-at-night"
  | "loneliness"
  | "finding-your-words"
  | "calm-breathing-yoga"
  | "astrology"
  | "stories-letters-reflection"
  | "family"
  | "organisations"
  | "privacy";

export interface VideoCategory {
  key: VideoCategoryKey;
  emoji: string;
  /** Short name on chips and headings. */
  name: string;
  /** Page title with the words people search for. */
  seoTitle: string;
  /** One or two plain sentences, shown on the page and used as its description. */
  blurb: string;
}

/** In the order the hub page shows them. A category with no video yet is hidden everywhere. */
export const VIDEO_CATEGORIES: VideoCategory[] = [
  { key: "start-here", emoji: "🧭", name: "Start here & tutorials", seoTitle: "Imotara tutorials: how to start, on phone, tablet and TV",
    blurb: "What Imotara is and how to use it: talking or typing in 22 languages, on the web, Android and iPhone phones and tablets, Android TV and Google TV, and Imotara Connect." },
  { key: "digital-addiction", emoji: "📵", name: "Step out of the scroll", seoTitle: "Digital addiction and doomscrolling: step out of the scroll",
    blurb: "For the hours lost to the feed. Imotara has no feed, no likes and no ads: say how you feel, then put the phone down." },
  { key: "overthinking-at-night", emoji: "🌙", name: "Nights & overthinking", seoTitle: "Overthinking at night and can't sleep: someone to talk to at 2 a.m.",
    blurb: "Short videos for the quiet hours, when the thoughts get louder and there is nobody awake to tell." },
  { key: "loneliness", emoji: "🤝", name: "Lonely, or need to say it", seoTitle: "Feeling lonely, with no one to talk to: a companion that listens",
    blurb: "For loneliness, even in a full room, and for the days you just want to say it out loud without being fixed." },
  { key: "finding-your-words", emoji: "✍️", name: "Finding your words", seoTitle: "How to say what you feel: finding your words",
    blurb: "The message you delete before sending, the pause before an honest answer, and saying it somewhere safe first." },
  { key: "calm-breathing-yoga", emoji: "🫧", name: "Calm in a minute: breathing & yoga", seoTitle: "Free breathing exercises, yoga, pranayama and mudras for stress and sleep",
    blurb: "One-minute breathing resets, small steps for heavy days, and free yoga, pranayama and mudras with a guiding voice." },
  { key: "astrology", emoji: "✨", name: "Astrology · Your stars", seoTitle: "Free astrology and birth chart: Western, Vedic and KP (Your stars)",
    blurb: "Your birth chart in Western, Vedic and KP astrology, free inside Imotara, explained gently in 22 languages. For reflection, never predictions." },
  { key: "stories-letters-reflection", emoji: "📖", name: "Stories, letters & reflection", seoTitle: "Stories by feeling, unsent letters and daily reflection",
    blurb: "Stories chosen by how you feel, letters you never send, a ten-second check-in and your mood over time." },
  { key: "family", emoji: "👪", name: "Family, parents & elders", seoTitle: "For families: elders, care homes, parents and teens",
    blurb: "For parents and grandparents living alone, care homes, and families: talking to Imotara, and reaching family, doctors and counsellors by call." },
  { key: "organisations", emoji: "🏢", name: "For organisations", seoTitle: "Employee wellbeing and stress at work: Imotara for organisations",
    blurb: "A private wellness companion for every employee, with a team-level anonymous view for HR and never an individual's words." },
  { key: "privacy", emoji: "🔒", name: "Your words, your privacy", seoTitle: "Privacy: where your words are kept in Imotara",
    blurb: "Chat history stays on your own device by default and cloud backup is off until you turn it on. The privacy policy names every service provider." },
];

export interface LibraryVideo {
  youtubeId: string;
  /** /blog/videos/<slug> */
  slug: string;
  category: VideoCategoryKey;
  title: string;
  description: string;
  /** ISO 8601 with offset — when it went public on YouTube. */
  uploadDate: string;
  seconds: number;
  /** wide = 16:9 video · tall = upright short. */
  shape: "wide" | "tall";
}

function v(
  youtubeId: string, slug: string, category: VideoCategoryKey, title: string, description: string,
  uploadDate: string, seconds: number, shape: "wide" | "tall",
): LibraryVideo {
  return { youtubeId, slug, category, title, description, uploadDate, seconds, shape };
}

export const VIDEO_LIBRARY: LibraryVideo[] = [
  v("frE-6Sd0d1Q", "imotara-a-mental-wellness-companion-for-overthinking-and-stress", "start-here", "Imotara: a mental wellness companion for overthinking and stress (full overview)",
    "Everything Imotara does in one walk-through: talk or type in 22 languages, stories, calm spaces, letters, mood timeline, safety and privacy, on the web, phones, tablets and TV.",
    "2026-12-22T21:13:06+05:30", 747, "wide"),
  v("uGdeDYpKuN4", "how-to-start-talking-to-imotara-1-minute", "start-here", "How to start talking to Imotara (1 minute)",
    "No setup and no account needed. Open Imotara, type or speak in whichever of the 22 languages you think in, and go from there.",
    "2026-08-19T19:55:01+05:30", 26, "tall"),
  v("nnqB5S3OLnU", "imotara-on-android-phones-say-how-you-feel-in", "start-here", "Imotara on Android phones: say how you feel, in your own language",
    "A quick look at Imotara on an Android phone: tell it how you feel, choose who Imotara is to you, and talk in your own language.",
    "2026-12-28T15:53:47+05:30", 46, "tall"),
  v("ZX7o5kileSc", "imotara-on-android-tablets-say-how-you-feel-in", "start-here", "Imotara on Android tablets: say how you feel, in your own language",
    "A quick look at Imotara on an Android tablet: the same companion on a bigger screen, in 22 languages.",
    "2026-12-28T15:55:19+05:30", 46, "tall"),
  v("Wv4et4smdM4", "imotara-on-android-tv-say-how-you-feel-in", "start-here", "Imotara on Android TV: say how you feel, in your own language",
    "A quick look at Imotara on Android TV and Google TV: press the mic on the remote and talk from the sofa.",
    "2026-12-28T15:56:40+05:30", 39, "wide"),
  v("adIbA5Y32gI", "imotara-connect-explained-how-counsellors-join-and-how-people", "start-here", "Imotara Connect explained: how counsellors join and how people find support",
    "A walk-through of Imotara Connect: how wellness professionals register, and how people find and book a real person inside Imotara.",
    "2026-12-20T01:38:03+05:30", 342, "wide"),
  v("Um39kySsh30", "no-account-needed-to-try-speaking-your-thoughts", "start-here", "No account needed to try speaking your thoughts",
    "Start speaking your thoughts out loud, in your language, before you ever make an account. Cloud backup stays off unless you switch it on.",
    "2026-12-12T19:30:32+05:30", 18, "tall"),
  v("KkDXJveGbeY", "this-app-doesnt-want-your-attention", "digital-addiction", "This app doesn't want your attention",
    "What if an app didn't try to keep you hooked? Imotara has no feed, no likes and no ads: a calm place to say how you feel, then put the phone down.",
    "2026-04-12T00:52:46+05:30", 59, "tall"),
  v("aTVdS_g6aKM", "quiet-space-at-midnight", "overthinking-at-night", "Quiet space at midnight",
    "The hour you don't want to explain is when a reply matters most. Imotara is there at midnight, in your own words.",
    "2026-11-28T19:30:29+05:30", 15, "tall"),
  v("22Pxvp54cJc", "a-reply-at-the-hour-nobody-else-is-open", "overthinking-at-night", "A reply at the hour nobody else is open",
    "Some hours there is just you and the quiet. Imotara still listens: no clock, no closing time, no rush.",
    "2026-12-05T19:30:32+05:30", 20, "tall"),
  v("fJBjiBSZllY", "when-your-own-words-are-the-only-ones-awake", "overthinking-at-night", "When your own words are the only ones awake",
    "Long after the messages stop, your words can wait here until you are ready to read them again.",
    "2026-12-19T19:30:27+05:30", 17, "tall"),
  v("OIY1ZAaLqPE", "why-do-i-feel-worse-at-night", "overthinking-at-night", "Why do I feel worse at night?",
    "The day gave you things to do. Night takes them away and leaves only the thinking.",
    "2026-09-09T18:51:25+05:30", 11, "tall"),
  v("JcZcs9erDX4", "overthinking-at-night-why-it-gets-louder-after-midnight", "overthinking-at-night", "Overthinking at night: why it gets louder after midnight",
    "Nothing new has happened. The house is just quiet enough that the thoughts have nothing to compete with.",
    "2026-07-25T18:59:22+05:30", 20, "tall"),
  v("ni0CmsHx9Mc", "how-to-stop-overthinking-before-sleep", "overthinking-at-night", "How to stop overthinking before sleep",
    "Telling yourself to stop thinking never works. Putting the thought somewhere outside your head works better.",
    "2026-09-30T20:16:06+05:30", 14, "tall"),
  v("p3GIqVm_mHk", "nobody-to-talk-to-at-2am-heres-one-option", "overthinking-at-night", "Nobody to talk to at 2am? Here's one option",
    "Too small to wake someone for, too big to sit with alone. Say it to Imotara instead.",
    "2026-09-02T20:40:08+05:30", 20, "tall"),
  v("WYygJnveCC0", "a-reply-when-you-dont-want-to-wake-anyone", "overthinking-at-night", "A reply when you don't want to wake anyone",
    "Type quietly so nobody hears. Talking to Imotara is silent and always open, however late it is.",
    "2026-10-27T18:30:34+05:30", 18, "tall"),
  v("GkJZL5Bg5KE", "a-voice-that-listens-even-at-awkward-hours", "overthinking-at-night", "A voice that listens, even at awkward hours",
    "Some hours aren't made for phone calls, but what you feel still counts. Whisper it, any time.",
    "2026-11-04T19:30:32+05:30", 18, "tall"),
  v("L1fuGo9C54w", "the-hour-you-cant-mention-to-anyone", "overthinking-at-night", "The hour you can't mention to anyone",
    "Some hours you don't want to name out loud. You can still say how you really feel, even at night.",
    "2026-10-30T18:30:33+05:30", 20, "tall"),
  v("TOEOaQYgewM", "no-queue-no-closing-time", "overthinking-at-night", "No queue, no closing time",
    "No timer and nobody waiting for you to finish. Stay as long as you need, say as much or as little as you like.",
    "2026-10-24T18:30:31+05:30", 17, "tall"),
  v("Ru9N22hJ2L4", "a-friend-for-the-hours-you-cant-name", "overthinking-at-night", "A friend for the hours you can't name",
    "When your thoughts stay wide awake and there is nobody else to listen, you can talk to Imotara, even before you know what to say.",
    "2026-10-21T18:30:35+05:30", 15, "tall"),
  v("NqrOkP4BC7g", "feeling-lonely-even-when-youre-around-people", "loneliness", "Feeling lonely even when you're around people",
    "Loneliness isn't always being alone. Sometimes it's a full room where nobody knows what your week was really like.",
    "2026-06-13T12:15:00+05:30", 58, "tall"),
  v("5mI0dFPSV3o", "where-do-you-go-when-you-cant-tell-your", "loneliness", "Where do you go when you can't tell your family?",
    "Not everything can be said at the dinner table. Somewhere that isn't family, isn't friends, and won't repeat it.",
    "2026-10-07T20:03:49+05:30", 21, "tall"),
  v("hHDL7Qhmk7w", "when-you-dont-want-advice-you-just-want-to", "loneliness", "When you don't want advice, you just want to say it out loud",
    "Most people aren't looking for a solution. They want to finish the sentence without someone jumping in to fix it.",
    "2026-10-03T20:16:19+05:30", 20, "tall"),
  v("MVWjBCgXjCc", "what-it-sounds-like-when-something-just-listens", "loneliness", "What it sounds like when something just listens",
    "No advice, no fixing, no changing the subject. Just the question you weren't expecting anyone to ask.",
    "2026-09-16T18:15:30+05:30", 20, "tall"),
  v("kP8BsXOzIUM", "talk-it-through-out-loud", "loneliness", "Talk it through, out loud",
    "Talk to Imotara and hear a reply, in 22 languages. Your conversations are never sold and yours to delete from Settings.",
    "2026-11-16T19:30:38+05:30", 18, "tall"),
  v("vRWNUZ74ySI", "talking-to-it-like-a-companion-not-an-app", "loneliness", "Talking to it like a companion, not an app",
    "No forms and no mood scale out of ten. You just start talking the way you would to someone who already knows you.",
    "2026-08-04T20:05:49+05:30", 19, "tall"),
  v("m8wkWYydEP8", "she-deserves-someone-too", "loneliness", "She deserves someone too",
    "The person everyone leans on is often the one nobody asks about. She needs somewhere to put her own week.",
    "2026-08-26T20:17:09+05:30", 16, "tall"),
  v("f9d_g2B1uCU", "no-matter-what-age-we-are-everyone-needs-a", "loneliness", "No matter what age we are, everyone needs a companion to talk to",
    "At twenty you can't say it at home. At seventy there may be no one left at home to say it to.",
    "2026-08-16T20:24:24+05:30", 30, "tall"),
  v("BgGngE-3O7Q", "a-happy-heart-makes-a-happy-home", "loneliness", "A happy heart makes a happy home",
    "A house takes its mood from whoever holds everything together. That person needs somewhere to put their own day.",
    "2026-08-29T19:27:21+05:30", 19, "tall"),
  v("MCUq05Entyo", "a-reply-that-waits-till-youre-ready", "loneliness", "A reply that waits till you're ready",
    "No rush to answer, even hours after the thought first came. No feed, no clock: space to say what's real when you want to.",
    "2026-11-02T19:30:28+05:30", 16, "tall"),
  v("vcwtT-Eusjg", "the-message-you-type-delete-then-rewrite-differently", "finding-your-words", "The message you type, delete, then rewrite differently",
    "The words you shrink to make things easier for someone else. There is a place to say all of it, even if only to yourself.",
    "2026-11-14T19:30:40+05:30", 21, "tall"),
  v("rD_Rk28dB2g", "that-message-you-typed-and-never-sent", "finding-your-words", "That message you typed and never sent",
    "Typed out, read back, deleted. Sometimes saying it somewhere safe is enough, even if you never send it.",
    "2026-10-11T20:39:30+05:30", 25, "tall"),
  v("tNaaluhkkfg", "the-message-you-delete-before-pressing-send", "finding-your-words", "The message you delete before pressing send",
    "You write it all out, then delete the whole thing. Sometimes the hardest part is deciding whether to say it at all.",
    "2026-11-07T19:30:27+05:30", 14, "tall"),
  v("gvAxzqgYe_8", "an-answer-in-your-own-words", "finding-your-words", "An answer in your own words",
    "Speak or type what you meant to say. Your chat history stays on your own device unless you switch on cloud backup.",
    "2026-10-25T18:30:26+05:30", 17, "tall"),
  v("0yjbKiTdhKc", "the-answer-you-speak-but-never-write", "finding-your-words", "The answer you speak but never write",
    "Sometimes it's easier to say something out loud than to put it in words on a screen.",
    "2026-10-31T18:30:37+05:30", 20, "tall"),
  v("gpsH9_WWlvU", "the-pause-before-answering-honestly", "finding-your-words", "The pause before answering honestly",
    "The moment before you answer, when you think about saying how you really feel, then choose the easier reply.",
    "2026-11-21T19:30:21+05:30", 19, "tall"),
  v("R4WhNGJePZs", "an-ordinary-pause-before-you-answer", "finding-your-words", "An ordinary pause before you answer",
    "The small silence before you say what is expected can mean more than the words that follow.",
    "2026-10-22T18:30:38+05:30", 17, "tall"),
  v("bdAa9SdRXXE", "when-you-answer-what-is-expected", "finding-your-words", "When you answer what is expected",
    "Sometimes you say what someone wants to hear, and remember what you meant only after the conversation moves on.",
    "2026-10-28T18:30:31+05:30", 20, "tall"),
  v("ENCvO4y1IWM", "world-kindness-day-begins-with-your-own-honesty", "finding-your-words", "World Kindness Day begins with your own honesty",
    "Kindness to yourself can mean telling the truth about how you are, even when it feels awkward.",
    "2026-11-11T19:30:28+05:30", 24, "tall"),
  v("yAOygjFWxOs", "talking-yourself-back-into-confidence", "finding-your-words", "Talking yourself back into confidence",
    "Confidence usually comes back in sentences, not one big moment. Saying it out loud is often where it starts.",
    "2026-09-20T23:54:11+05:30", 16, "tall"),
  v("y7T_qT5nJoM", "one-minute-to-steady-yourself", "calm-breathing-yoga", "One minute to steady yourself",
    "You don't have to solve it tonight. Sixty seconds of slower breathing first, then decide what needs deciding.",
    "2026-07-12T19:45:42+05:30", 15, "tall"),
  v("ILqBU92TOoE", "three-things-that-actually-help-on-a-heavy-day", "calm-breathing-yoga", "Three things that actually help on a heavy day",
    "Not a life overhaul. Three small things you can do when the big advice feels impossible.",
    "2026-09-25T21:53:01+05:30", 20, "tall"),
  v("QG6vMqxJims", "when-everything-is-too-much-at-once", "calm-breathing-yoga", "When everything is too much at once",
    "It's rarely one big thing. It's six small ones stacked up until none of them can be put down.",
    "2026-07-18T20:18:31+05:30", 32, "tall"),
  v("XPxW7x20Ekk", "exam-stress-a-60-second-breathing-reset", "calm-breathing-yoga", "Exam stress: a 60-second breathing reset",
    "Before an exam your breathing goes shallow and fast without you noticing. A 60-second reset you can do at your desk.",
    "2026-10-14T21:48:15+05:30", 24, "tall"),
  v("2Z56nBbMx8g", "free-yoga-pranayama-and-mudras-with-a-guiding-voice", "calm-breathing-yoga", "Free yoga, pranayama and mudras with a guiding voice: for stress, sleep and calm",
    "Gentle yoga that starts from how you feel: tap what is bothering you or say it, and a voice guides you through poses, breathing and mudras. Free inside Imotara.",
    "2026-12-29T02:02:59+05:30", 503, "wide"),
  v("UIJy1pFxz5I", "free-astrology-and-birth-chart-western-vedic-and-kp", "astrology", "Free astrology and birth chart: Western, Vedic and KP, with a life-trends dashboard",
    "Your birth chart in Western, Vedic and KP astrology, side by side, free inside Imotara. Explained gently in 22 languages, by chat or voice, for reflection rather than prediction.",
    "2026-12-29T02:10:57+05:30", 489, "wide"),
  v("YBqbe5d_6WI", "imotara-for-elders-and-care-homes-a-companion-for", "family", "Imotara for elders and care homes: a companion for loneliness, just talk, on TV",
    "For lonely parents and grandparents, and for care homes. No typing and nothing new to learn: elders simply talk, in their own language, on a phone, tablet or TV.",
    "2026-12-22T23:19:07+05:30", 747, "wide"),
  v("49YCNURL7Fo", "never-alone-how-elders-talk-to-family-doctors-counsellors", "family", "Never alone: how elders talk to family, doctors, counsellors and Imotara, 24 hours (step by step)",
    "A step-by-step guide: how elders reach their children and grandchildren, doctors and counsellors by chat, audio or video call, and talk to Imotara any time.",
    "2026-12-24T22:04:04+05:30", 756, "wide"),
  v("fUCRrqICKfc", "imotara-for-teens-and-parents-screens-social-media-pressure", "family", "Imotara for teens and parents: screens, social media pressure and how teens feel",
    "For parents and families: a private companion for how you feel, for ages 13 and up (under 18 with a parent's or guardian's consent).",
    "2026-12-23T01:10:05+05:30", 641, "wide"),
  v("RP96i9CXxz0", "imotara-for-organisations-employee-wellbeing-and-stress-at-work", "organisations", "Imotara for organisations: employee wellbeing and stress at work",
    "A private wellness companion for every employee, in 22 languages, with a team-level anonymous view for HR, never an individual's words.",
    "2026-12-23T00:12:22+05:30", 719, "wide"),
  v("83-eWK98sfE", "your-words-stay-with-you", "privacy", "Your words stay with you",
    "Your chat history is kept on your own device by default. Read the privacy policy word for word before you switch anything on.",
    "2026-10-23T18:30:21+05:30", 17, "tall"),
  v("9MFev-8p-2A", "your-words-not-stored-by-default", "privacy", "Your words, not stored by default",
    "History stays on your device and cloud backup is off unless you turn it on. To reply, messages go to our secure servers; every service provider is named in the policy.",
    "2026-11-09T19:30:37+05:30", 17, "tall"),
  v("kDFdV0m_H0Y", "your-words-not-waiting-in-any-inbox", "privacy", "Your words, not waiting in any inbox",
    "What you say doesn't go to a feed, a follower or anyone's inbox. Never sold, and you can delete everything in Settings.",
    "2026-11-23T19:30:23+05:30", 19, "tall"),
  v("hecqQvtY7HM", "no-names-shared-without-your-say", "privacy", "No names shared without your say",
    "Nobody sees your words, not even your name, unless you choose to share. The choice is yours.",
    "2026-10-29T18:30:39+05:30", 17, "tall"),
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const videoThumb = (x: LibraryVideo) => `/blog/videos/lib/${x.youtubeId}.jpg`;
export const videoWatchUrl = (x: LibraryVideo) => `https://www.youtube.com/watch?v=${x.youtubeId}`;
export const videoPath = (x: LibraryVideo) => `/blog/videos/${x.slug}`;
export const categoryPath = (k: VideoCategoryKey) => `/blog/videos/${k}`;

/** ISO 8601 duration, e.g. PT12M27S. */
export function videoDuration(x: LibraryVideo): string {
  const m = Math.floor(x.seconds / 60), s = x.seconds % 60;
  return m ? `PT${m}M${s}S` : `PT${s}S`;
}

/** "12:27" or "0:20". */
export function videoLength(x: LibraryVideo): string {
  return `${Math.floor(x.seconds / 60)}:${String(x.seconds % 60).padStart(2, "0")}`;
}

/** Newest first. */
export function videosIn(k: VideoCategoryKey): LibraryVideo[] {
  return VIDEO_LIBRARY.filter((x) => x.category === k).sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));
}

export function newestVideos(n: number): LibraryVideo[] {
  return [...VIDEO_LIBRARY].sort((a, b) => b.uploadDate.localeCompare(a.uploadDate)).slice(0, n);
}

/** Only categories that have at least one video. */
export function activeCategories(): VideoCategory[] {
  return VIDEO_CATEGORIES.filter((c) => VIDEO_LIBRARY.some((x) => x.category === c.key));
}

export function categoryByKey(k: string): VideoCategory | undefined {
  return VIDEO_CATEGORIES.find((c) => c.key === k);
}

export function videoBySlug(slug: string): LibraryVideo | undefined {
  return VIDEO_LIBRARY.find((x) => x.slug === slug);
}

// ─── Blog posts ⇄ video categories ────────────────────────────────────────────
// A post on a topic shows that topic's videos under its body, and the category page links back to the
// posts. Keys are a post's translationGroup (feature posts: every language at once) or its slug.

export const POST_VIDEO_CATEGORY: Record<string, VideoCategoryKey> = {
  "what-is-imotara": "start-here",
  "imotara-video-overview": "start-here",
  "feature-voice-handsfree": "start-here",
  "feature-voice-yourway": "start-here",
  "feature-tv": "start-here",
  "doomscrolling-echo-chambers": "digital-addiction",
  "emotional-dependence-synthetic-loneliness": "loneliness",
  "how-to-talk-about-feelings": "finding-your-words",
  "emotions-and-language": "finding-your-words",
  "free-yoga-pranayama-mudras": "calm-breathing-yoga",
  "muft-yoga-pranayam-mudra": "calm-breathing-yoga",
  "binamulye-yoga-pranayam-mudra": "calm-breathing-yoga",
  "yoga-gratis-pranayama-mudras": "calm-breathing-yoga",
  "yoga-majani-tanaffus-mudra": "calm-breathing-yoga",
  "feature-breathing-patterns": "calm-breathing-yoga",
  "feature-grounding-70": "calm-breathing-yoga",
  "feature-yoga-sleep": "calm-breathing-yoga",
  "feature-yoga-breath": "calm-breathing-yoga",
  "free-birth-chart-western-vedic-kp": "astrology",
  "muft-kundli-vedic-western-kp": "astrology",
  "binamulye-kundli-vedic-western-kp": "astrology",
  "carta-astral-gratis-occidental-vedica-kp": "astrology",
  "kharitat-milad-majaniya-gharbi-vedi-kp": "astrology",
  "feature-stars-three": "astrology",
  "feature-stars-ask": "astrology",
  "mood-tracking-benefits": "stories-letters-reflection",
  "feature-letters-unsent": "stories-letters-reflection",
  "feature-letters-future": "stories-letters-reflection",
  "feature-mood-timeline": "stories-letters-reflection",
  "feature-mood-checkin": "stories-letters-reflection",
  "feature-stories-feeling": "stories-letters-reflection",
  "feature-stories-world": "stories-letters-reflection",
  "feature-stories-listen": "stories-letters-reflection",
  "imotara-video-elders": "family",
  "imotara-video-teens-parents": "family",
  "feature-family-calls": "family",
  "imotara-video-organisations": "organisations",
  "confidentialite-exploration-emotionnelle": "privacy",
};

export function videoCategoryForPost(p: { slug: string; translationGroup?: string }): VideoCategoryKey | undefined {
  return (p.translationGroup && POST_VIDEO_CATEGORY[p.translationGroup]) || POST_VIDEO_CATEGORY[p.slug];
}

// ─── Structured data ──────────────────────────────────────────────────────────

export function libraryVideoJsonLd(x: LibraryVideo, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: x.title,
    description: x.description,
    thumbnailUrl: [`${siteUrl}${videoThumb(x)}`],
    uploadDate: x.uploadDate,
    duration: videoDuration(x),
    contentUrl: videoWatchUrl(x),
    embedUrl: `https://www.youtube.com/embed/${x.youtubeId}`,
    inLanguage: "en",
    publisher: { "@type": "Organization", name: "Imotara", url: siteUrl },
  };
}

export function videoListJsonLd(name: string, url: string, list: LibraryVideo[], siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: list.length,
    itemListElement: list.map((x, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${siteUrl}${videoPath(x)}`,
      name: x.title,
    })),
  };
}
