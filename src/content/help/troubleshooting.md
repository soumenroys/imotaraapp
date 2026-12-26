# Troubleshooting

Quick fixes for the most common hiccups: sign-in, syncing, voice, language, notifications, crashes, and more.

## "I can't sign in"

**On Android with Google sign-in — "it flashed and did nothing":**
1. This is usually a success in disguise. On Android, sign-in completes a beat after the browser window closes.
2. **Wait about 5 seconds**, or close and reopen the app — you'll very likely find yourself signed in.
3. If you cancelled or closed the sign-in window early, just try again.

**Waiting for a sign-in code on mobile:**
- Email codes are on the **website** for now; the apps get them in their next update. On the phone, use **Google** (or **Apple** on iOS) until then.

**Sign-in code not arriving (web):**
1. Double-check the email address you typed.
2. Check your spam folder — it comes from Imotara at imotara.com.
3. Wait a minute, then tap **Send a new code**. A code works once and expires within an hour. To protect your inbox, we send at most 5 codes an hour to one address — if you hit that, use the latest code you received, or wait up to an hour.

**Apple sign-in closed unexpectedly:**
- If you dismissed the Apple sheet, that's just a cancel — tap sign in again.

**"You've been signed out" appears out of nowhere:**
- Sign in again. If you can't get back in and believe something's wrong with your account, email **social@imotara.com** and we'll look into it.

**Sign-in fails on a very old app version:**
- Update the app from the App Store / Play Store — older versions eventually stop being supported.

## "My chats aren't syncing between devices"

Work through these in order:

1. **Check your Analysis Mode isn't set to Local.** Local mode keeps everything on-device and intentionally never syncs — that's its whole point. Switch to **Auto** or **Online** (**Settings → Privacy & safety → Analysis Mode** on mobile; the analysis toggle on the Chat page on web) if you want cross-device sync.
2. **Make sure both devices are signed in to the same account** — same Google/email/Apple identity. A guest device has nothing to sync to.
3. **If you use a Link Key, it must be identical on both devices** (**Settings → Sync with another device** on web; **Settings → Privacy & safety → Link this device** on mobile).
4. **Force a sync:** on web make sure **Settings → Cloud backup** is ticked, then press **Back up now**; on mobile, bring the app to the foreground and give it a moment.
5. Check the sync status line in Settings — it tells you whether the last sync succeeded.

## "Replies feel generic / my companion stopped replying properly"

If replies suddenly feel shorter and more templated, you've most likely reached the free daily limit:

1. Free accounts get **20 cloud replies per day** (resets at midnight UTC). After that, Imotara switches to its simpler on-device replies rather than blocking you — that's the "generic" feel.
2. Your options: **wait for the daily reset**, buy a **token pack** (credits carry you past the daily 20 and never expire), or **upgrade** to an unlimited plan. See Plans & Payments.
3. If you have credits or a paid plan and replies still feel off, check you're **signed in** (limits apply per account) and online, then restart the app. Still odd? Email **social@imotara.com**.

## "Voice / read-aloud is silent"

1. **Are you online?** Voice features need an internet connection.
2. **Are you signed out?** Guests get about 15 read-alouds per day — sign in for unlimited voice.
3. **On Android**, if you see "Voice not available for this language on your device": either install that language's text-to-speech voice in your phone's settings (**Settings → System → Languages → Text-to-speech output → install voice data** — on some phones, switching the speech engine to Google's helps), or simply **sign in to Imotara** so read-aloud uses cloud voices.
4. **Wrong gender or accent?** The voice follows your **companion Gender** and language settings — adjust them in Settings and use **Preview voice** to check.

## "My voice wasn't sent" (hands-free)

In hands-free mode Imotara checks whether it actually heard speech before sending anything. That's deliberate — it stops a noisy room being turned into words you never said.

1. **Silence for about 10 seconds** → the turn is dropped and nothing is uploaded at all.
2. **Steady background noise with no speech for about 20 seconds** — a fan, traffic, a TV in the next room → recording stops.
3. **If you tapped the microphone to stop**, Imotara won't reopen it. Tapping stop means stop.
4. **If you left the app and came back**, hands-free waits, paused, with a banner — it won't quietly take the microphone back. Tap the banner or the mic to carry on.
5. Try speaking a little sooner after the mic opens, or move away from a constant noise source.

This filtering applies to **hands-free only**. When you tap the microphone and record yourself, whatever you record is always sent.

## "It typed something I never said"

Speech recognition can invent fluent-sounding text from silence or noise. Imotara now discards low-confidence results, and in hands-free mode won't upload audio that doesn't contain speech in the first place. If this still happens to you on version 1.4.1 or later, please email **social@imotara.com** with the exact text and the language — that one's worth us seeing.

## "It replies in the wrong language"

1. **Ask explicitly in chat** — "reply in Gujarati", "switch to Tamil". An explicit request always wins.
2. **Set your Preferred language** in the companion settings so it sticks.
3. If you type romanized text (e.g. Hinglish or romanized Gujarati), detection occasionally guesses wrong — typing a few words in the **native script**, or setting the preferred language, fixes it immediately.
4. A mostly-English message gets an English reply by design — one stray English word won't flip your language, but a fully English sentence will.

## "Notifications aren't arriving"

1. **Check the permission.** On mobile, the daily check-in reminder needs notification permission — flip the switch in **Settings → Daily check-in reminder** and allow the prompt. On web, use **Settings → Browser notifications → Enable notifications** and allow the browser prompt (if the browser itself blocked them, allow notifications in the browser's site settings and reload).
2. **Check the time you set** for the daily reminder.
3. **Using the app regularly? Then no nudges is normal.** The inactivity nudge only fires after you've been away (for example 48 hours of silence) — active users intentionally don't get nudged. That's a feature, not a fault.
4. Web push and mobile reminders are independent — enable each one where you want it.
5. **A few minutes late is normal.** On Android the daily reminder is scheduled with a small delivery window, so a 17:00 reminder can arrive at around 17:07. Your phone batches it with other alarms to save battery.

**On Android: "Permission needed" even though notifications are allowed**

This was a real bug in versions **before 1.4.1** — the reminder genuinely couldn't be scheduled, and the app wrongly blamed permissions. No amount of changing device settings fixed it. **Update the app to 1.4.1 or later** and the switch works. From 1.4.1 the message is also trustworthy: it only says "Permission needed" when permission really is the problem.

**"It greets me by my companion's old name"**

Renaming your companion now re-issues the reminder, so the next one uses the new name. On an older version, switch the reminder off and on again after renaming.

**"I turned reminders off but still got one"**

Fixed in 1.4.1 — turning the reminder off now also cancels any "we miss you" nudge already waiting. Before that, one could still arrive up to 48 hours later.

**"I want a break, but I don't want to lose the reminder"**

From **1.5.8** you can pause it instead of switching it off. In **Settings → Daily check-in reminder**, choose **Pause 3 days** or **Pause 5 days**. The card then shows the date it comes back, and you can press **Resume** at any point before that to end the pause early.

A pause really is a pause: nothing arrives while it lasts, and the reminder re-arms itself when the time is up — you don't have to remember to turn it back on.

**Who can turn it off completely**

- **Free** — you can pause for 3 or 5 days, as often as you like
- **Plus and above** — you can also switch it off entirely

Pausing and resuming are never restricted by your plan. If you are on Free and want it gone permanently rather than paused, you can also turn reminders off at the operating-system level — in your phone's or browser's notification settings for Imotara — and nothing from Imotara will reach you.

**"Why does it say 'Tuesday' instead of what I wrote?"**

Deliberately. The reminder names **the day you last wrote**, never the words you used.

A lock screen is read by whoever happens to pick the phone up, and a notification quoting your message about your marriage, your diagnosis or your family could tell somebody something you never chose to share. The weekday is unmistakable to you and meaningless to anyone else.

**"It arrives at the wrong time of day"**

The default is **20:00 in your own timezone**, and you can change the time in **Settings → Daily check-in reminder**.

If it arrives at an odd hour, open **Settings** once while signed in — that is what tells us which timezone you are in. Until then we fall back to a fixed hour that may not match your local evening.

## "My Connect call has no sound or no picture"

1. **Allow the microphone (and camera for video).** If you tapped "Block" or "Don't allow", the call shows "Camera or microphone could not be used". On the web, click the camera/lock icon in the address bar and allow both, then press **Join again**. On a phone, open the phone's Settings → Imotara (or your browser) → allow Microphone and Camera.
2. **Another app may be using the camera.** Close video apps and try again.
3. **The other person left?** You'll see it at once. The session stays open while minutes remain, so either of you can come back with **Join again**.
4. **Weak network?** Audio needs much less than video — switch your camera off with **Turn camera off** and the call usually steadies.
5. If you won't rejoin, **end the session** — billing runs while the session is open, and ending it stops it. (Calls are never recorded, so a dropped call can't be replayed.)

## "The app crashed"

1. If you see the "Something went wrong" screen, tap **Restart app** — your data is safe, and most one-off glitches clear immediately.
2. If it happens again, tap **Send crash report** — it opens an email to **social@imotara.com** pre-filled with the technical details we need. Please send it and add a line about what you were doing; it genuinely helps.
3. Make sure you're on the latest app version from the App Store / Play Store.

## "I paid but nothing happened"

1. Wait a few seconds and refresh your plan (**Settings → Your plan → Refresh** on web; reopen the upgrade sheet on mobile).
2. On mobile, tap **Restore previous purchases** (iOS) / **Restore previous plan** (Android).
3. Still stuck after a few minutes? Email **social@imotara.com** with your payment reference. Full details in the Plans & Payments article.

## "My account / data disappeared"

The most common cause: the data lived under a **guest (signed-out) session**.

1. Guest data is stored only on the device — it does **not** survive reinstalling the app or clearing browser storage, and it can't be recovered afterwards (we never had a copy — that's the privacy model).
2. If you *were* signed in, your cloud data is safe: sign back in with the same account and it syncs down.
3. If data exists but isn't showing on one device, it's usually a sync setting — see "My chats aren't syncing" above.
4. Going forward: **sign in** so your history is backed up and follows you across devices.

## Still stuck?

Write to **social@imotara.com** with:
- What you were trying to do and what happened instead.
- Your platform (web / iOS / Android) and app version (**Settings → App Info** on mobile).
- Screenshots if you have them.

We'll get you sorted.
