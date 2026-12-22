# Imotara — End-User Step-by-Step Guide

*Follow-along procedures for support staff to read verbatim to users on a call. Every step is grounded in the shipped UI (web app at www.imotara.com and the Imotara mobile app). Where the two differ, both variants are given as **On web:** / **On mobile:**. Bold text is the exact on-screen label. This is the step-by-step companion to the "User Support FAQ" doc — use the FAQ for "why", use this for "which button".*

*Escalation / support email: **info@imotara.com** (marketing collateral also shows soumenroys@gmail.com).*

*Note on Settings navigation (added 2026-08-16): on web, every Settings section is individually collapsible and tapping its title expands/collapses it — only **Sign in**, **Tone & Context Preferences**, and **Your plan** are open by default; every other section (Chat behaviour, Appearance, Companion insights, Companion memory, History management, Tips & tours, Network, Data & privacy, Delete account, etc.) starts collapsed. So wherever this guide says "Settings → [Section] → [control]", read that as "expand [Section] in Settings, then find [control]". Mobile still groups several of these under a single **Advanced** accordion — where the two differ, this guide calls it out explicitly.*

---

## 1. Getting started

### 1·0. The welcome screen, the first time *(web v1.5.8+, iOS and Android v1.5.9+)*

The very first time Imotara opens — on the web, on iOS or on Android — a short welcome screen
appears before anything else:

1. It says what Imotara **is**, and plainly what it is **not** (a companion for reflection, not a
   therapist or a doctor, and it does not give medical advice).
2. It shows the **emergency numbers for your country**.
3. It asks you to accept the **Terms** and **Privacy Policy**. The box is **already ticked** —
   read it and press **Continue**, or untick it if you do not agree.
4. It is in **your language**, all 22 of them.

**Age:** you must be **13 or older**, and if you are under **18** a parent or guardian needs to
agree to your use of Imotara. If the law where you live sets a higher age, that one applies.
*(App 1.7.3+)* Where Google Play or the App Store tells the app that the person is **under 13**, a gentle stop
screen with crisis help replaces the chat. For **13–17** the replies use the teen tone and Connect stays closed. If the
store gives no clear answer, nothing changes — the app never locks anyone out on a guess.

You see this **once**. It comes back only if the Terms themselves change, so you can accept the
new version. It appears **before** sign-in on purpose — many people chat without ever making an
account, and they should know what Imotara is too.

### 1a. Use Imotara without an account
1. Open the app — on web go to **www.imotara.com**; on mobile open the Imotara app.
2. Tap **Chat** and start typing. Text chat, mood check-ins, History, Trends, Grow, and reflections all work with no sign-in — data is stored locally on the device.
3. Understand the limits of anonymous use: cross-device sync, cloud backup, and unlimited voice are **not** available, and read-aloud (TTS ~15/day) and voice transcription (~20/day) have small daily caps. Cloud-only generated features (Companion's Letter, Emotional/Growth Arc, Year in Review) need an account and a connection.
4. If cloud replies hit the Free daily limit (20/day), the app quietly switches to on-device replies — the conversation is not blocked.

### 1b. Create an account (Google / email magic link / Apple)
1. **On web:** go to **Settings** and scroll to the **Remote history sync** card, or use the sign-in entry in the top bar. Choose **Google**, **email magic link**, or **Sign in with Apple** (Apple appears on iOS). Sign-in completes through the `/auth/callback` page and returns you to the app.
2. **On mobile:** open **Settings**, expand the **Your plan** section, and choose **Sign in or restore your plan** (Google), **Continue with Apple** (iPhone), or **Use email instead** (a one-time code or a password). From app 1.7.3, Google opens the phone's own account picker instead of a web page. The session token is stored securely in the device keychain.
3. Confirm you are signed in: **On web** the **Remote history sync** card shows **Signed in as [your email]**. **On mobile** the **Your plan** card stops showing the sign-in prompt.
4. Note: signing in is what turns on cross-device sync and cloud backup and removes the anonymous voice caps.

### 1c. Sign in on a second device
1. On the second device, repeat 1b with the **same** account (same Google/email/Apple identity).
2. Your history and profile pull down automatically from the cloud (see procedure 9 for forcing a sync).
3. If you want to share history without a full account, use the optional **Link Key** instead (procedure 9c).

---

## 2. Set up your companion

The companion settings live in one place.
- **On web:** **Settings → Tone & Context Preferences** (tagged **optional** and **local-only**).
- **On mobile:** **Settings → Your companion** (tap the section header to expand it). You can also open it from Chat by swiping left-to-right if **Swipe right — Your Companion** is enabled.

Steps:
1. In the left card (**Personal info** on web), set your own **Name (optional)**, **Age range**, **Gender**, and **Preferred language**. These only shape wording; they are not shared.
2. Turn on the companion: **On web** flip the **Expected companion tone** switch to on ("Turn on to set preferred companion characteristics"). **On mobile** the companion fields are in the **Your companion** section.
3. Set **Companion name (optional)** — e.g. a placeholder like "A calm friend voice". The name is used wherever the companion speaks or is named: the chat header, the companion's own prompts and cards, screen-reader labels, and the **daily check-in / inactivity notifications**. If the daily reminder is already switched on, renaming re-issues it so the next one greets the user by the new name. (The 🔊 voice preview speaks a custom name in **English only**; other languages play a pre-recorded sample that still says "Imotara".)
4. Set the companion's **Age range** and **Gender**. Gender is important because it drives the read-aloud voice (see procedure 5). Options: **Prefer not to say / Female / Male / Non-binary / Other**.
5. Set **Relationship vibe**: **Mentor, Elder, Friend, Coach, Sibling (younger/peer vibe), Junior buddy (younger vibe), Parent-like (tone only), Partner-like (tone only)**, or **Prefer not to specify**. This changes warmth and framing only — it is tone guidance, not identity simulation.
6. Set **Response style**: **Let Imotara decide, Comfort me — be present & warm, Help me reflect — ask gentle questions, Motivate me — be encouraging & energetic,** or **Give advice — practical next steps**. A one-line example of the chosen style appears beneath the picker. You can always override it in conversation.
7. **On web only:** tap **🔊 Preview voice** under the companion Gender to hear how the voice sounds.
8. **On web:** press **Save** (top-right of the card). **On mobile** changes save automatically and also sync to your account when signed in. To wipe all these settings, use **Reset** (web).

---

## 3. Chat basics

### 3a. Send a message
1. Open **Chat**. *(v1.6.1 / web, Oct 2026)* A new conversation opens with your companion saying hello **in your language** — e.g. "Hi, Asha — I'm glad you're here. What's on your mind today?" — above the suggestion chips. It is only a greeting: it is not saved to History and the AI does not see it.
2. Type in the message box at the bottom (**On web** placeholder area; **On mobile** the composer) and press Enter / the send arrow.
3. **On web:** start a fresh conversation with the **New conversation** button (top of the thread list); rename or delete threads from the thread list (**Rename**, **Delete thread**).
4. **On mobile (v1.4.1+):** **long-press any empty space** in the conversation — the background around the bubbles, not a bubble — to open the **⋯ overflow menu** (**Breathing exercise**, **Unsent letter**, **Clear chat**) without reaching the top bar. Long-pressing a message bubble is unchanged.

### 3a-2. Talk or type — the message box mode (web, since 28 Nov 2026)
1. **On web**, a new chat opens in **Voice** mode where the browser supports speech: a big **Tap to talk** mic, plus **Type instead** and **Replies read aloud** / **Replies not read aloud**. The labels follow the chosen language (22 languages).
2. Tap the mic: the browser asks for microphone permission (first time only). After the person speaks, the words **send automatically** and the reply is **read aloud**, unless the speaker switch is off. While listening, the label reads **Listening… tap to stop**.
3. Tapping the mic while a reply is being read **stops the reading** and listens, so the person's words are not lost.
4. **Type instead** shows the normal text box. **Talk instead**, under the text box, returns to Voice. The choice is saved per browser (`imotara.inputMode.v1`; speaker `imotara.voiceMode.readAloud.v1`).
5. The text box shows instead of the voice panel when the box already has text (e.g. a landing-page starter). Typing is the default for **Punjabi / Odia** and for browsers without speech recognition (Firefox).
6. Hands-free, Auto-read and Confirm before sending work as before. Hands-free and Confirm still come first when they are on.
7. **Support:** "it sends before I can edit" ⇒ switch on **Confirm before sending**, or use **Type instead**. "It talks out loud" ⇒ tap the speaker switch so it reads **Replies not read aloud**. Mobile apps: not yet (planned for the next app release).

### 3a-3. The one-time question (web, since 28 Nov 2026)
1. Once per device, Imotara may ask under a reply: **"One quick question: what would make Imotara more useful for you?"** with five choices — *Replies that understand me better*, *Talking by voice*, *Remembering what I said*, *A daily check-in*, *Something else* — and **Not now** (22 languages).
2. It appears when the person says goodbye, or from their 4th message — only right after a reply in the current visit, never after a crisis, and never while the check-in invite or another card is showing.
3. Tapping a choice shows "Thank you — that helps." The answer is counted **anonymously** (which choice only — no words, no identity), visible on the admin Funnel card as "Exit question …" rows.
4. Mobile apps: not yet (next app release).

### 3a-4. "Not a general chatbot" — how Imotara shows what makes it different (web, since 29 Nov 2026)
1. **Welcome screen:** under "A private space…", one line: **"Not a general chatbot. Imotara is made for how you feel: it notices emotions, puts your safety first, and talks with you in your language."** (22 languages). The line saying replies come from software stays.
2. **"Why Imotara is different" tip** at the top of Chat — one short tip, ✕ to close. Never on the first day; at most once a day; six tips in a fixed order (feelings, help numbers for your country, 22 languages by text or voice, companion name and way of talking, gentle questions, check-ins); after all six, one every 3 days. It never shows beside the crisis card and waits its turn behind other top-of-chat banners (only one shows at a time).
3. **One-time line under a reply:** *"Imotara noticed how you're feeling, not just your words. A general chatbot would only answer the words."* Shown once per device, only when a **calm or happy** feeling was noticed — never with sadness, fear, anger, loneliness or stress, never in a conversation with a crisis signal, never beside another card.
4. All counted anonymously on the admin Funnel card ("'Why Imotara is different' tip shown", "→ Tip closed", "Feeling hint shown").
5. **Support:** "how do I stop the tip?" ⇒ ✕ closes it for the day; it comes back only now and then. Mobile apps: next app release.

### 3b. Voice input (microphone)
1. Tap the **microphone** button in the composer. **On web** the tooltip reads **Speak your message** (or **Speak — will send automatically** in hands-free mode); while active it shows **Stop listening**.
2. The first time, allow microphone access when the browser/OS prompts. **On web**, if you blocked it you'll see **"Microphone access denied — allow it in your browser settings."**
3. Speak clearly. Recording auto-stops at your **Max recording duration** setting (procedure 5). Tap the mic again to stop early.
4. **On web**, common toasts: **"No microphone found. Please connect one and try again."**; **"No speech detected — try speaking closer to your microphone."**; and, if the language isn't supported for voice, **"Voice input isn't available in your current language. Try switching to English in Settings."**
5. If **Confirm before sending** is on (procedure 5), review/edit the transcript before it sends.
6. **Noise rejection in hands-free (mobile, v1.4.1+).** In hands-free mode only, Imotara measures what the microphone is picking up instead of assuming it is speech. A turn that never rises above the noise floor is dropped after **~10s** and never uploaded; a turn with steady sound but no speech-like variation (fan, engine, TV next door) stops after **~20s**; turns that look like speech run to the full **Max recording duration**. On Android the mic is opened through the device's speech-recognition audio path, so the OS noise suppression used by dictation applies. The gate **fails open** — when uncertain it lets the audio through — and **never applies to ordinary tap-to-record input**, which is always sent.

### 3c. Listen to a reply (read-aloud / TTS)
1. Hover or tap a companion message to reveal its action row.
2. Tap the **speaker** icon. **On web** the tooltip is **Read aloud**; while playing it becomes **Stop reading** (the icon changes to a muted speaker). **On mobile** the button reads **Listen** / **Preparing…** / **Stop** and its accessibility label is **Read message aloud** / **Stop speaking**.
3. To stop playback, tap the same button again (**Stop reading** on web, **Stop** on mobile).
4. To have every new reply read automatically, turn on **Auto-read assistant replies** (**Settings → Chat behaviour** on web), or use **Hands-free conversation** which speaks input → reply → read-aloud with no tapping.

### 3d. Emotion / sentiment chips
1. In **Settings**, enable **Sentiment seed chips** ("Show quick-tap mood hint chips above the message input"). **On web** this is under **Chat behaviour**.
2. In Chat, tap a chip above the composer to seed the message with a mood hint.
3. **On web**, first-time users see intake chips such as **Overwhelmed, Anxious, Low, Okay, Good, Just exploring** under "How are you feeling right now?" — tap one to begin (skipped when they arrive from a home-page mood). **On mobile from 1.6.6** these intake questions no longer open by themselves.
4. **On web, from the home page:** the first card asks **"How are you feeling right now?"** with six moods (**Good, Sad, Stressed, Frustrated, Anxious, Lonely**). Tapping one opens Chat with a matching first line already written in the message box, in your chosen language — press send, or change it first. Nothing is sent until you press send, and the intake questions are skipped because you have already said how you feel. **Start talking** (free · no sign-up) opens Chat without a mood.

### 3f. First open, coming back, and app updates
1. **First open (mobile 1.6.6+):** welcome screen → straight into Chat with one-tap starters in the person's language. Defaults: no name, neutral companion style, replies from our servers (switchable to on-device only in Settings).
2. **Personalisation offer (mobile):** after a first real conversation, on a later open, the name + companion-style setup is offered once. **Skip setup** changes nothing; it is not offered if a name or style was already set in Settings.
2b. **Welcome back card (web, 10 Nov 2026; app from the next release):** when someone returns after 4+ hours to a conversation where they sent 2+ messages, a card above the message box says "Welcome back. Last time we talked about: <topic>. Want to pick up where we left off?" with **Pick up** / **Start fresh**. The topic is one of 17 fixed labels (work, studies, family, someone close, feeling alone, sleep, health, money worries, a loss, self-view, worry, something good, overthinking, feeling stuck, an argument, looking after someone, a big change) in the person's language — or no topic at all. It never quotes their words, never names sensitive subjects, and never appears after a conversation with a crisis signal. Only the topic key is kept, on the device.
2a. **Sign-in sheet (mobile 1.6.7+):** "Remember you, always" (Google / Apple / Not now) appears once, only after the person's 5th message AND Imotara's reply (+6 s; the check-in invite owns the 2nd since 10 Nov 2026), never in a thread with a crisis signal; Not now = never again (`imotara.auth.prompt.dismissed.v1`). Before 1.6.7 it counted Imotara's own greeting and rose on the very first open.
3. **Redo it:** **Settings → Tips & tours** (web) / **Settings → Advanced** (mobile) **→ Restart onboarding** ⇒ the setup opens on the next launch.
4. **Coming back (web + mobile):** after a gap, the chat opens with how the person was last time — e.g. "Last time you were feeling low. How are you doing today?" — in their language (22). After a crisis it only says "I'm glad you're back. How are you doing right now?"; it never quotes what they wrote.
5. **Update card (mobile 1.6.6+):** when the store has a newer version, "A new version of Imotara is available — Update / Not now" appears on opening the app (never on the first open). Support: if someone asks why they don't see it, the store version numbers may not be set yet — see the Release Runbook, Part C.

### 3e. Quick panels (mobile)
1. **On mobile → Settings → Quick panels**, enable **Swipe right — Your Companion** and/or **Swipe left — Plan & Support**.
2. In Chat, swipe left→right to open companion settings, or right→left to open plan & support.

### 3f. Breathing exercise
1. In the Chat composer, tap the **breathing** button. **On web** the label toggles **Open breathing exercise** / **Close breathing exercise**.
2. Pick a pattern. Patterns are **Box Breathing** (Inhale 4 / Hold 4 / Exhale 4 / Hold 4), **4-7-8 Calm** (Inhale 4 / Hold 7 / Exhale 8), and **Simple Breath** (Inhale 4 / Exhale 6).
3. **On mobile** you can also pick a background sound: **Silent, Bowl, Rain, Ocean**.
4. Set your default pattern in **Settings → Grow & Wellbeing → Default breathing pattern** (web) or the equivalent **Default breathing pattern** picker (mobile). Note: the breathing screen also opens automatically during crisis detection.

---

## 4. Change language / reply in another language

Language is decided in this priority order: an explicit in-chat switch request > your **Preferred language** setting > automatic script/Roman-text detection > English.

### 4a. Switch language for one message, mid-conversation
1. Just ask in the chat, e.g. "**reply in Hindi**", "**let's talk in Tamil**", "**switch to Spanish**", "**answer in Bengali**". Any intent verb (speak/talk/reply/write/respond/use/switch/change/try/chat/answer) plus a language name is recognized.
2. Supported switch targets include English, Hindi, Bengali/Bangla, Marathi, Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, Odia/Oriya, Arabic, Urdu, Russian, Chinese/Mandarin, Japanese, Spanish, French, German, Portuguese, Indonesian, Hebrew.

### 4b. Set a permanent preferred language
1. Go to the companion setup (procedure 2) and set **Preferred language**.
2. **On web** options include **Auto-detect**, English, the Indian-language group (Bengali, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Urdu), and Other Languages (Arabic, Chinese–Mandarin, French, German, Hebrew, Indonesian, Japanese, Portuguese, Russian, Spanish).
3. The preferred language wins over script detection — so if you set English but type in Hindi script, you still get English replies.

### 4c. What script detection does
- If you leave language on **Auto-detect** and type in a native script (or common Roman/"Hinglish" typing), Imotara detects the language from the script and replies in kind. Setting a preferred language overrides this; an explicit switch phrase overrides everything for that turn.
- Note: Odia is not supported by the voice transcription engine, so spoken Odia may mis-detect — typing is more reliable there.

---

## 5. Voice settings

### 5a. Choose the voice gender and preview it
1. The read-aloud voice follows your **companion Gender** (procedure 2). Male/Female pick gendered voices; Non-binary/Other/Prefer-not use a neutral voice. The regional accent follows your language.
2. Preview it: **On web** tap **🔊 Preview voice** in the companion Gender area. **On mobile** tap **🔊 Preview companion voice** (it becomes **⏹ Stop preview** while playing).

### 5b. Speed & pitch
1. **On web:** **Settings → Appearance → Voice playback speed & pitch** (a **Plus+** feature). Drag **Speed** (0.50–1.50×) and **Pitch** (0.50–1.50).
2. **On mobile:** **Settings** has **Voice speed** and **Voice pitch** controls (grouped as **Voice speed & pitch**).

### 5c. Recording / transcription options
On mobile all four live together under **Settings → Experience → Voice input**.

1. **Max recording duration** — how long the mic records before auto-stopping (**Settings → Appearance → Max recording duration** on web; **Settings → Experience → Voice input** on mobile, where the choices are **30s / 1 min / 2 min / 5 min**, default 1 min).
2. **Recording quality** — **High** / **Low**. Present on **both** platforms.
3. **Cloud transcription / Online transcription** — ⚠️ **the two platforms behave differently.** On **web** ("Cloud transcription": *"Send audio to server for higher-accuracy speech recognition"*) turning it off falls back to the **browser's own** `SpeechRecognition` — less accurate, but the audio stays on the machine. On **mobile** ("Online transcription") there is **no on-device alternative**: turning it off **disables the microphone entirely**, and the setting says so. Never advise a mobile user to switch it off for privacy — advise them to stop using voice input, which is what it actually does.
4. **Confirm before sending** — review the transcript before it is sent. Present on **both** platforms (mobile pairs it with an auto-send toggle).

**Audio retention:** the transcription endpoint stores **no audio** — it writes only a `usage_events` row for quota accounting. On mobile the temporary local recording is swept after **1 hour** (exports after 24h) by the startup cache sweeper.

### 5d. Fix "no voice available" on Android
1. If read-aloud is silent on Android you'll see the toast: **"Voice not available for this language on your device. Either install this language in your mobile or login into Imotara account from Settings"**.
2. Fix option A: install that language's text-to-speech voice in your phone's system settings (Android **Settings → System → Languages → Text-to-speech output → install voice data**).
3. Fix option B: sign in to your Imotara account (procedure 1b) so read-aloud can route through the cloud neural voice instead of the device voice.

---

## 6. Mood check-in, History, Trends, Reflect & Grow

### 6a. Mood check-in (Feel)
1. **On web:** open **/feel** (**Feel** in the top bar). The header reads **"How are you feeling?"**
2. Tap one of the mood tiles: **Joyful, Calm, Sad, Anxious, Stressed, Angry, Lonely, Surprised**.
3. Optionally add a note in "What's on your mind right now…" and tap **Log check-in**. A **🔥 streak** counter shows consecutive days, and recent check-ins appear under **Recent**.
4. Quick check-in is also embedded inside the **Grow** page.

### 6b. History — browse, search, filter, delete
1. Open **History** (**View Emotion History** link in Settings, or the History tab).
2. **Browse:** each entry is a moment from your conversations; open an entry to see detail or jump back to Chat. Each message carries the mood it was read as. *(Oct 2026)* Felt phrases such as "I feel heavy", "I've been so low", "work has been a lot" or "it's all too much" now count as low/stressed instead of neutral. **On web, History did not record any mood before 25 Oct 2026** (a bug, now fixed) — older web entries show as neutral.
3. **Search — On web:** tap **Search**, then type in **"Search by emotion or message…"**. **On mobile:** tap the search toggle and type; you can also pick an emotion filter (default **all**).
4. **Delete a single entry — On mobile:** swipe the row left to reveal the red **Delete** action and tap it. **On web:** manage entries from the History controls; bulk removal is under **Settings → Local data controls**.
5. **Retention note:** Free shows the last 7 days; **Plus and above are unlimited** (`HISTORY_RETENTION_DAYS`: free 7, everything else `Infinity`) — a banner offers an upgrade when your plan caps history.

### 6c. Trends (mobile) / charts
1. Open the **Trends** tab (mobile). It shows a **streak card** ("[N] days in a row", flame icon at 7+, spark at 3+), a **reflection journal streak**, a **weekly mood recap**, weekly emotion-frequency bars, a **30-day mood line chart**, and a radar chart.
2. **Badges / tips:** a notification badge on Trends clears when you open the tab. Turn discovery tips on/off with **Settings → Feature tips** ("Show one feature tip per hour in the Trends tab").
3. **On web** the equivalent charts (emotion radar, 12-week mood heatmap) live on the **Grow** page; emotion insights (radar + heatmap) are a **Pro** feature shown as a preview on lower tiers.

### 6d. Reflect & Grow (prompts)
1. Open **Grow**. (The **/reflect** URL redirects here — there is no separate Reflect page.)
2. Read **Today's prompt** and write in "Write what comes to mind — there's no wrong answer…", then tap **Save reflection** (⌘/Ctrl+Enter also saves). Prompts personalise to your recent emotional arc; tap **↻ Try another** for a different one, or **Use general instead** to leave the personalised prompt.
3. Grow also holds the **30-Day Challenge**, the **Daily Journal** (with **Today's prompt**), **Themes I notice in your reflections**, and **Past reflections** (expand to **Edit** / **Delete** entries).

---

## 7. Companion Letter, Growth Arc, Year in Review, Future & Unsent Letters

### 7a. Companion's Letter
1. Letters are generated automatically on a cadence and delivered to you. Set how often: **Settings → Companion insights → Companion letter — every [7/14/30/60] days** (a **Pro+** feature; on web, expand the **Companion insights** section directly — every Settings section is individually collapsible; on mobile, open the **Advanced** section first).
2. Read past letters in **Settings → Companion insights → 💌 Letters from Imotara**. Expand a letter, then use **🔊 Listen** (becomes **⏹ Stop**), **React** (pick an emoji), or **Write reply / Edit reply** → **Save reply**.
3. **On mobile** letters also surface as a **Companion Letter card** with a **Listen** button.

### 7b. Growth / Emotional Arc
1. This is a narrative summary of your emotional journey, generated on a cadence. Set it in **Settings → Companion insights → Emotional arc — every [7/14/30/60] days** (**Pro+**).
2. A mini weekly arc (the last 7 days of emotions with "mostly [emotion]") appears at the top of the **Grow** page.

### 7c. Year in Review
1. Open **History**. The **Year in Review** card ("Your [year] emotional journey") generates automatically when you have enough history.
2. Tap **Read →** to expand the narrative; use **Copy** to copy it, or **Collapse** to close.

### 7d. Future Letter (letter to your future self)
1. Open **Grow** and find **Letter to future self**.
2. Tap **+ Write**, type your note ("Dear future me…"), choose an unlock delay (**7d / 30d / 90d / 180d / 1 yr**), and save — you'll see "Letter sealed — unlocks in [N] days ✓".
3. The letter stays locked until its unlock date, then appears in the unlocked list. Delete a letter from the same section.

### 7e. Unsent Letter (write to someone you can't send to)
1. **On mobile:** open the **Unsent Letter** modal (surfaced as a chat hint if **Unsent Letter hint** is enabled). Answer **"Who is this letter to?"**, add the relationship/context (e.g. "They passed away last year. We never got to say goodbye."), then continue.
2. Write your letter in Chat; Imotara replies in that recipient's voice. **On web** the chat shows "Writing to [name] — Imotara will respond in their voice"; tap the ✕ to exit that mode.

---

## 8. Companion memory (view / edit / delete)

1. Go to **Settings → Companion memory** (on web, expand the **Companion memory** section directly; on mobile, open the **Advanced** section first).
2. **View:** each remembered fact shows its value plus its type, key, and a confidence %. If empty you'll see "No memories yet — Imotara will pick up facts as you chat."
3. **Refresh** the list with the **Refresh** button.
4. **Delete one fact:** tap **Forget** on that row (accessibility label "Forget this memory").
5. **What gets remembered (web 26 Nov 2026, app 1.7.3+):** short plain facts — your name, your job ("User works as a teacher"), where you live ("User lives in Kolkata"), an upcoming event, people you mention. A feeling is **never** saved as a fact about you: "I'm stressed" is not a job. Memories saved in the old wording ("User is a/an …", "from/lives in") are reworded or, if wrong, removed automatically.
6. **Control capture:** turn **Companion memory auto-capture** on/off (**Settings → Chat behaviour** on web). Set the **Memory cap** (max number of facts retained) under **Companion memory**.

---

## 9. Sync across devices

### 9a. Turn on cloud sync / back up now
1. Sign in first (procedure 1b).
2. **On web:** **Settings → Remote history sync → Back up now** pushes local history to the cloud and pulls records from other devices. Status text appears below.
3. **On mobile (1.7.0+):** sign in, then **Settings → Privacy & safety → Cloud backup** → switch on **Back up my chats to Imotara's cloud**. While on, unsynced items are batched and pushed after a short debounce, and again when the app returns to the foreground. Signing out switches it off and hides your chats from the next person on the phone; they come back when you sign in again. Set **Analysis Mode** to **Auto** or **Online** (procedure 11) so cloud sync is allowed — **Local** keeps everything on-device and does not sync.

### 9b. Force a sync
1. **On web:** press **Back up now** (see 9a).
2. **On mobile:** bring the app to the foreground, or leave the chat open briefly — a sync fires on the debounce and on foreground.

### 9c. Link history across devices with a Link Key (chatLinkKey)
1. **On web:** **Settings → Sync with another device (optional)**. Type a private phrase (no spaces, ~8–20 chars) into "Paste a Link Key…" and press **Save** (or **Copy** to share it, **Clear** to remove).
2. **On mobile:** **Settings → Privacy & safety → Link this device (optional)**. Enter the **same** Link Key (e.g. "soumen-sync-1") and tap **Save** (**Clear** to remove).
3. Both devices with the same Link Key share the same remote chat-history bucket. Treat the key like a password.

### 9d. Sync status indicators
1. **On mobile:** turn on **Settings → Show sync status** ("Show reply source on messages") to see each message's source badge. The **Show sync status** and per-message origin badge tell you whether a reply came from cloud or local.
2. **On web:** the Chat top bar shows a sync chip and a conflicts button; the **History** legend explains: **green ●** = synced entries, **amber ●** = entries with conflicts you can review in the Conflicts panel.

---

## 10. Notifications

### 10a. Daily check-in reminder at a chosen time
1. **On web:** **Settings → Browser notifications → Enable notifications** (allow the browser prompt). Then set **Preferred reminder time** (a time picker) — "Daily check-in reminder fires around this time".
2. **On mobile:** **Settings → Experience → Daily check-in reminder** — flip the switch on (allow the OS permission), then set the time with the **Hour** and **Minute** steppers (minutes step by 15). Optionally enable **Play sound** and **Show badge**. The notification is titled in the **companion's name** ("Maya is here for you 💙"), and renaming the companion re-issues it.
3. **The chat offers it too:** under your **first** reply, Imotara asks once *"Shall I check in with you tomorrow?"* — **8:30 PM**, **9:00 AM**, **Choose a time** (opens Settings) or **Not now**. It is offered once ever, never during or after a crisis, and not if reminders are off. (Web 25 Nov 2026, app 1.7.3+; before, it waited for the second reply.)
4. **Can't find it?** Type **reminder** in the Settings search box — **Daily check-in reminder** is the first result (web 26 Nov 2026, app 1.7.3+).

#### Taking a break from the reminder *(web v1.5.8+, iOS and Android v1.5.9+)*

You do not have to choose between a daily reminder and none at all.

1. In **Settings → Daily check-in reminder**, choose **Pause 3 days** or **Pause 5 days**.
2. The card then shows the date it comes back. Nothing arrives while the pause lasts.
3. It **re-arms itself** when the time is up — you do not have to remember to switch it on.
4. Press **Resume** at any point to end the pause early.

**Turning it off completely** is available on **Plus and above**. On **Free** you can pause as
often as you like, and if you would rather have no notifications at all you can switch them off
for Imotara in your phone's or browser's own notification settings — that always works.

**What the reminder says:** it names **the day you last wrote** — "You wrote on Tuesday" — and
never quotes your words. A lock screen is read by whoever picks the phone up, and your message is
nobody else's business. The default time is **20:00 where you are**.
   - ⏱ **Delivery is intentionally inexact.** Android schedules this as an inexact alarm with roughly an **8-minute window**, so a 17:00 reminder can legitimately arrive at 17:07. That is not a fault, and the app does not request exact-alarm permission (Android 14+ restricts it).
   - ⚠️ **Android release builds before v1.4.1 could not schedule this at all** — the toggle failed and misreported it as a permission problem. Fixed in v1.4.1; if a user on an older build reports "Permission needed" with notifications already allowed, the fix is to update the app.

### 10b. Inactivity nudge
1. **On web:** in the same **Browser notifications** card, choose **Remind me if I haven't visited in**: **24 h / 48 h / 72 h / 7 days**.
2. **On mobile:** under the reminder, set **Nudge if silent for** to your chosen interval. **From v1.6.1 the default is 3 days** (it was 2); a value you picked yourself is kept. The nudge never asks for notification permission by itself, stays quiet while reminders are paused, and speaks your language even when the app language is set to automatic.

### 10c. Disable notifications
1. **On web:** **Settings → Browser notifications → Disable notifications**. (If the browser itself blocked them, you'll see "Notifications blocked by your browser. Allow them in your browser's site settings, then reload.")
2. **On mobile:** flip the **Daily check-in reminder** switch off. From **v1.4.1** this also cancels any **inactivity nudge already queued** — before that, a "we miss you" notification scheduled during an earlier chat could still fire up to 48h after the user had turned reminders off.

---

## 11. Privacy controls

### 11a. Analysis mode (Auto / Cloud / Local)
1. **On mobile:** **Settings → Privacy & safety → Analysis Mode** — choose **Auto** (tries cloud, falls back to local), **Online** (always cloud), or **Local** (device-only, nothing sent externally). Online may require Premium; if locked you'll see "Online mode unavailable". This same mode is shared with Chat.
2. **On web:** the mode is displayed in **Settings → Emotion analysis mode** but is **changed from the Chat page** using the analysis toggle (Local only / Auto routing / Remote allowed). In **Auto**, local analysis runs first and data goes to the cloud only when local confidence is low.

### 11b. Export your data
1. **On web:** **Settings → Export data → Download JSON** (local chat history). A fuller export is on the **History** page via **Export JSON** (a **Pro** feature for the complete emotion history).
2. **On mobile:** **Settings → Privacy & safety** offers **Export JSON**, **Export CSV**, and **Export Journal** (each opens the system share sheet).

### 11c. Clear local data
1. **On web:** **Settings → Local data controls** → **Clear Chat conversations**, **Clear Emotion History**, or **Clear ALL local Imotara data**. You can also set **Auto-delete chat threads older than** here.
2. **On mobile:** **Settings → Clear Local History** (and **Clear Remote Data** to delete cloud records — requires sign-in).

### 11d. Delete cloud data / delete account entirely
1. **On web:** **Settings → Delete account**. Signed in, the button is **Delete my account** ("Permanently delete your Imotara account and all associated cloud data — conversations, memories, and settings. This cannot be undone."). Signed out, it is **Clear all local data**.
2. **On mobile:** use the delete-account control (calls the account-delete endpoint) after signing in, or **Clear Remote Data** to remove cloud history only. Data deletion is available on every tier, including Free.

---

## 12. Upgrade, purchases, and donations

### 12a. Buy a plan on the web (Razorpay)
1. Go to **/upgrade** (or **Settings → Your plan → View plans & upgrade →**).
2. Pick a plan: **Plus** — **₹149/mo** (`plus_monthly`) or **₹1,299/yr** (`plus_annual`), covering "unlimited AI chat, cloud sync & unlimited history", emotion trends, companion letters and growth-arc tracking. Press **Subscribe**.
   ⚠️ There is **no separate Pro tier**. `TIER_ORDER` is free · plus · family · edu · enterprise. The `pro_monthly`/`pro_annual` product ids still exist as **legacy store SKUs** (store ids are permanent) and both resolve to `tier: "plus"` at the same price — they are not a plan anyone can choose.
3. Complete payment in the Razorpay checkout window. Your license activates after the payment verifies (the webhook may lag a few seconds — press **Refresh** on the **Your plan** card if it doesn't show immediately).

### 12b. Buy a plan on Android
1. **Settings → Your plan → Upgrade your plan** opens the upgrade sheet. Pick a plan and tap **Subscribe**. Android purchases are verified server-side against the purchase token.
2. If it doesn't activate, tap **Restore previous plan** (Android restores by signing in and re-fetching the license).

### 12c. Buy a plan on iOS (Apple In-App Purchase)
1. Open the upgrade sheet and tap **Subscribe** — payment goes through Apple StoreKit.
2. If activation is pending, or the plan is already on your Apple account, tap **Restore previous purchases** (required by App Store guidelines) to link it to your profile.

### 12d. Restore purchases
1. **iOS:** upgrade sheet → **Restore previous purchases**.
2. **Android:** upgrade sheet → **Restore previous plan**; or **Settings → Your plan → Already purchased? Tap to check your plan** (re-checks the license).

### 12e. Buy token packs (message credits)
1. **On web /upgrade:** under top-ups choose **₹49 → 100**, **₹99 → 250**, **₹199 → 600**, or **₹499 → 1800** message credits (never expire) — paid via Razorpay.
2. **On mobile:** the upgrade sheet has a **Top up with message credits** section (purchased via the store IAP).

### 12f. Cancel a subscription
1. **On web (Razorpay):** **Settings → Your plan → Cancel subscription** → **Confirm cancel**. You keep access until the end of the billing period, then revert to Free.
2. **On mobile:** **Settings → Your plan → Manage subscription** → **Manage in App Store →** (iOS) or **Manage in Google Play →** (Android). Store subscriptions can only be cancelled in the store, not server-side.

### 12g. Donate
1. **On web:** **Settings → Support Imotara (Donate)** — tap a preset amount; a Razorpay order opens; after a successful, webhook-verified payment the receipt appears under **Your Donations** (press **Refresh** to reload). The **/donate** page offers the same presets.
2. **On iOS:** donations/tips go through the Apple tip jar (consumable IAP) — tap a tip amount ("Processed securely by Apple"). Donations are separate from subscriptions.

---

## 13. Join an organization / see who manages your account

### 13a. Join an organization
1. **By invite:** your org admin adds you (often via bulk CSV invite); once added, your tier and any org branding apply automatically the next time your license refreshes.
2. **By email domain:** sign up/sign in with an eligible work/school email tied to the org (domain auto-join, for EDU/NGO orgs).
3. **Apply for an org plan yourself:** **On mobile → Settings → Your plan → Organisation plan → Apply for org plan →** (opens imotara.com/org/new). Peer-companion roles: **🌿 Join Imotara Movement → 🤝 As Wellness Companion →**.

### 13b. See who manages your account
1. **On web:** **Settings → Your plan** shows, when applicable, **🏢 Managed by [organization] · your role: [role]** (or a license-pool/override note).
2. **On mobile:** **Settings → Your plan** shows a **Managed by [organization]** badge with the org's billing-type icon and your role. Org members don't see upgrade prompts, and admins see only aggregated, anonymized analytics — never your individual conversations.

---

## 14. Settings search (mobile)

1. Open **Settings** on mobile. At the top is a search box: **"Search settings or describe what you need..."**
2. Type a keyword (e.g. "voice", "breathing", "delete") or a whole sentence — local matching is instant; for sentences (3+ words) it falls back to AI matching (a ✨ sparkle shows when AI was used).
3. Tap a result to jump straight to that setting's section. Tap the **✕** to clear. If nothing matches you'll see "No settings found for '[query]'".

---

## 14b. Connect — start an audio or video call, and session notes (added 22 Dec 2026)

*On web now; in the phone app from version 1.8.1. Connect must be switched on first: **Settings → Appearance → Show Connect** (web) / **Settings → Advanced → Show Connect** (app).*

1. Open **Connect** and find a companion whose card shows **Start an audio call** or **Start a video call**.
2. Tap it (or tap the companion, then choose **Session Mode → Audio** / **Video**). The price line says "Call included (name ₹x + calling service ₹y per min)".
3. If there aren't enough minutes with that companion, choose how many and pay. Then start the session; the companion accepts.
4. When asked, **Allow** the microphone (and the camera for video). If the screen says **"Camera or microphone could not be used"**: on web click the camera/lock icon in the address bar → allow → **Join again**; on a phone open phone Settings → Imotara → allow Microphone/Camera.
5. **Turn camera off / on** during a video call. **Leave** keeps the session open ("You left the call. The session is still open.") — **Join again** to come back. End the session to stop billing.
6. **Session notes (optional):** tap **Yes, turn on**. The screen says "You said yes · waiting for …" until the other person agrees. After the session: "Writing your summary… this takes about a minute." Then **Show transcript** / **Hide transcript**, and **Delete**. Tell the user the summary is "Written automatically — please check it", that only they and the companion can see it, and that support cannot read it.

## 14c. TV — sign in with your phone (added 22 Dec 2026)

1. On the TV choose **Sign in with your phone**. A QR code and a short code appear.
2. On the phone, scan the QR with the camera (or open **imotara.com/tv** and type the code).
3. Sign in on the phone any way (Google, email code, password). Check the code matches → **Sign in on my TV**. The phone says "Done. Your TV is signing in now."
4. If the phone says the code is wrong or too old, get a new code on the TV and try again. A guest on the phone can't sign a TV in — sign in with a real account first.

## 15. Get help — report a problem, crash/bug report, contact support

### 15a. Report a problem or bug (mobile)
1. **Settings → Feedback / Report Issue**.
2. Choose **Feedback** or **Bug Report**. For a bug, describe "what happened, what you expected, steps to reproduce".
3. Tap **Open Email** — this opens your mail app pre-addressed to support with the subject "[Imotara] Bug Report" or "[Imotara] Feedback". Tap Send. If no mail app opens, email **info@imotara.com** directly.

### 15b. Help & guides (web)
1. **Settings → How to use Imotara** has quick cards (Just talk / Works everywhere / Make it yours / Your data, your control) plus **Full guide →** (/guide), **Privacy policy** (/privacy), and **Terms** (/terms).
2. **App info / version:** **On mobile → Settings → App Info** shows **Version** and **Build**.

### 15c. Contact support / escalate
1. Primary contact is **info@imotara.com**. For data-export/deletion requests a user can't complete in-app, or any safety-critical report, escalate by email.
2. Imotara is a private wellness companion for self-reflection — **not** a therapist or a replacement for professional care. If someone is in danger, direct them to the in-app crisis helplines or local emergency services.

---

*Prepared for Imotara support. Verified against the web app (src/app/settings, chat, feel, history, grow, upgrade, donate) and the mobile app (SettingsScreen, ChatScreen, HistoryScreen, TrendsScreen, and imotara components). Report any UI wording that no longer matches so this doc can be updated.*
