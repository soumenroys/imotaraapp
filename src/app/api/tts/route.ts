// src/app/api/tts/route.ts
// Azure Neural TTS endpoint — synthesizes the full request text, then returns
// one complete audio/mpeg response, STREAMED from Azure rather than buffered
// here (see the note above the return). Callers wanting to start playback before a long reply
// finishes synthesizing should chunk the text into multiple requests
// themselves and pipeline them (see mobileTTS.ts's speakMessage()).
// Web: the speak button always tries this route first (chat/page.tsx playChunkedTTS) and falls
// back to the browser voice only if it fails. A web guest is identified by x-imotara-guest-token (#230).
// Mobile: speakMessage() (chat-reply playback) always calls this route first,
// for every language including English, then falls back to native on-device
// TTS only if this request fails — so English does reach this route on mobile.

import { NextRequest, NextResponse } from "next/server";
import { createClient, type User } from "@supabase/supabase-js";
import { getAzureConfig, azureConfigForHdVoice } from "@/lib/azure-tts/regionRouter";
import { hedgedFetch, HEDGE_AFTER_MS } from "@/lib/azure-tts/hedgedFetch";
import { limitStreamBytes } from "@/lib/azure-tts/limitStreamBytes";
import { textForSpeech, spokenWeight, hdOverran, HD_CHECK_MAX_WEIGHT, SILENT_MP3_BASE64 } from "@/lib/azure-tts/speechText";
import { resolveVoice, resolveStyle, resolveProsody, AZURE_LOCALE, AZURE_VOICES, loudnessLift, speedToSsmlPercent, buildSpeechBody, isMultilingualHdVoice, standardVoiceBeforeHd, hdMaxBytes, HD_BYTES_PER_SECOND } from "@/lib/azure-tts/voices";
import { supabaseUserServer } from "@/lib/supabase/userServer";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getClientIp, checkPersistentIpRateLimit } from "@/lib/imotara/ipRateLimit";
import { resolvePlatform } from "@/lib/imotara/clientPlatform";
import { fastUserFromToken, fastUserFromCookieClient } from "@/lib/auth/verifiedUser";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { voicePurpose, voiceSessionRef, voicePrice, canPayForVoice, chargeVoice } from "@/lib/imotara/voiceCharge";

export const runtime = "nodejs";
export const maxDuration = 60;

// Anonymous Supabase identities (signed-out mobile users) get real Azure
// Neural TTS instead of no identity at all, but — unlike real signed-in
// accounts, which still have zero quota here by design (any authenticated
// user always had unlimited Azure spend; anonymous auth just removes the
// email-signup friction that used to be the only thing bounding who could
// reach this) — anonymous identities are cheap to create, so this quota is
// the mandatory prerequisite for enabling anonymous sign-ins at all. Mirrors
// the usage_events daily-quota pattern already used in chat-reply/route.ts.
const ANONYMOUS_TTS_DAILY_LIMIT = 15;

// This route already requires SOME identity (401 below) and caps anonymous
// identities per-day, but had no defense against one script minting many
// cheap anonymous identities from a single IP — see
// code_review_audit_2026_08_14 (P0-2). Checked first, before any auth work,
// so obviously-abusive traffic is rejected at the cheapest possible point.
// 🔴 ONE SPOKEN REPLY IS NOT ONE REQUEST.
//
// /api/tts is called PER CHUNK, and /api/tts/transliterate shares this very
// bucket, so a single reply legitimately costs 3–6 of the allowance. At 40/min
// that is roughly 7–13 replies per minute — FOR THE WHOLE IP.
//
// ⚠️ And on carrier-grade NAT (most Indian mobile networks, school and office
// networks) hundreds of unrelated people share one public IP. A paying user
// could be denied voice because strangers on the same carrier used it first,
// and the client surfaces that 429 as "Couldn't connect — using offline
// reply", which blames the network for a quota decision. (U14 of the
// 2026-10-09 audit.)
//
// 🔑 The limit's own comment says what it is FOR: "one script minting many
// cheap anonymous identities from a single IP". A signed-in, non-anonymous
// person is not that threat — they are already bounded by their account.
// So apply the strict number where the threat actually is, and keep a
// generous absolute ceiling as the cheap pre-auth DoS guard.
//
// ⛔ NOT simply "raise the number". That would weaken the guard for the
// traffic it was written to stop.

/** Pre-auth, cheapest possible rejection. Sized for shared NAT, not one user. */
const IP_CEILING_PER_MIN = 300;
/** The real guard, applied AFTER auth and only to anonymous identities. */
const ANON_IP_RATE_LIMIT_PER_MIN = 40;

/**
 * The `sub` and `is_anonymous` claims, read WITHOUT verifying the signature.
 *
 * ⚠️ READ THIS BEFORE USING THE RETURN VALUE FOR ANYTHING.
 *
 * These claims are attacker-controlled until getUser() has verified the token.
 * They exist here for exactly one purpose: to let the read-only quota COUNT
 * start early, alongside the auth round trip, instead of after it. That count
 * is thrown away unless verified auth comes back with the same user id.
 *
 * They must never decide anything. Imotara has already had one incident of
 * precisely this shape — chat-reply trusted an unverified `sub` to decrement a
 * paid token balance (see the token-drain fix, web ebe5cb8). The distinction
 * that makes this safe is narrow and worth stating: that code ACTED on the
 * claim; this only lets a read begin, and discards it on any mismatch.
 */
function unverifiedClaims(token: string): { sub: string | null; isAnonymous: boolean } {
    try {
        const payload = JSON.parse(
            Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
        );
        return {
            sub: typeof payload?.sub === "string" ? payload.sub : null,
            isAnonymous: payload?.is_anonymous === true,
        };
    } catch {
        return { sub: null, isAnonymous: false };
    }
}

/**
 * THE DISCARD RULE, as a function so it can be tested rather than merely read.
 *
 * A count fetched speculatively from an unverified `sub` may be used only when
 * verified auth produced that exact same user id. Anything else — no
 * speculative result, no claim, a different user, a cookie-auth request —
 * means it is discarded and the count is fetched for the user we actually
 * authenticated.
 *
 * Exported for ttsSpeculativeQuota.test.ts. If this ever returns true for a
 * mismatch, one user's quota is read for another.
 */
export function canUseSpeculativeCount(
    claimedSub: string | null,
    verifiedUserId: string,
    speculative: number | null,
): boolean {
    if (speculative === null) return false;
    if (!claimedSub) return false;
    return claimedSub === verifiedUserId;
}

/** Today's TTS event count for a user. Read-only. */
async function ttsCountToday(userId: string): Promise<number> {
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);
    const { count } = await getSupabaseAdmin()
        .from("usage_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("event_type", "tts")
        .gte("created_at", todayStart.toISOString());
    return count ?? 0;
}

// Bearer lookups are NOT cached, deliberately.
//
// Caching them was tried and measured on 2026-09-10: brand-new token 0.447s,
// same token again 0.429s — identical within noise. The reason is that the
// rate-limit check now runs alongside getUser (see POST below) and takes about
// the same time, so the auth call is entirely hidden behind it. Caching
// something that costs nothing saves nothing, and it would have bought a
// window where a revoked token still worked.
//
// Worth revisiting only if that changes: if Supabase Auth gets slower, or the
// rate-limit check gets faster, the auth cost stops being hidden and a cache
// starts to pay for itself.

export async function POST(req: NextRequest) {
    const tStart = Date.now();

    const ip = getClientIp(req);

    // The rate limit and the bearer lookup do not depend on each other, and
    // each is a network round trip. Run them together: awaiting them in
    // sequence made every chunk of every reply wait for the sum rather than
    // the slower of the two.
    //
    // Mobile always sends a Bearer token and never a Supabase session cookie,
    // so checking cookie auth first wasted a full round trip to Supabase Auth
    // (getUser() re-validates against the server every call, unlike
    // getSession()) that was guaranteed to fail on every mobile request.
    // Check Bearer first when present; only fall back to cookie auth (web) otherwise.
    const authHeader = req.headers.get("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

    const lookupBearer = async (): Promise<User | null> => {
        if (!bearerToken) return null;
        // ⚡ #231 (19 Dec 2026): a new-key token is checked locally (no trip) — src/lib/auth/verifiedUser.ts.
        const fast = await fastUserFromToken(bearerToken);
        if (fast) return fast as unknown as User;
        const anon = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            { auth: { persistSession: false, autoRefreshToken: false } },
        );
        const { data: { user } } = await anon.auth.getUser(bearerToken);
        return user ?? null;
    };

    // Start the quota count early, from the UNVERIFIED sub claim. It is a
    // read; nothing is decided by it here. Below, it is used only if verified
    // auth returns that same user id — otherwise it is discarded and the real
    // query runs. See unverifiedClaims' doc comment for why that distinction
    // matters on this particular codebase.
    const claimed = bearerToken ? unverifiedClaims(bearerToken) : { sub: null, isAnonymous: false };
    const speculativeQuota =
        claimed.sub && claimed.isAnonymous
            ? ttsCountToday(claimed.sub).catch(() => null)
            : Promise.resolve(null);

    const [withinRateLimit, bearerUser] = await Promise.all([
        checkPersistentIpRateLimit("tts", ip, IP_CEILING_PER_MIN, 60),
        lookupBearer(),
    ]);

    // Still checked first, and still on every request — running the lookup
    // alongside it does not mean an over-limit caller gets served.
    if (!withinRateLimit) {
        return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
    }

    let user: User | null = bearerUser;
    console.log(`[tts] rate-limit + bearer auth done at +${Date.now() - tStart}ms user=${!!user}`);

    if (!user) {
        const supabase = await supabaseUserServer();
        const fastCookie = await fastUserFromCookieClient(supabase as never);
        const { data: { user: cookieUser } } = fastCookie ? { data: { user: fastCookie as unknown as User } } : await supabase.auth.getUser();
        user = cookieUser;
        console.log(`[tts] cookie auth done at +${Date.now() - tStart}ms user=${!!user}`);
    }

    // 🔑 #230 (10 Dec 2026): a WEB GUEST. Since 25 Oct the website gives a signed-out
    // visitor an anonymous identity, but it travels in its OWN header
    // (x-imotara-guest-token — lib/imotara/guestChatIdentity.ts) and was wired into chat
    // replies only, never here. So every website guest got 401 on every chunk and heard
    // the browser's own voice (silence or a wrong voice in languages the browser lacks),
    // while a phone guest gets the natural voice. Same rule as chat-reply: read ONLY when
    // nobody is signed in, and accepted ONLY when it really is anonymous — so it falls
    // under the anonymous branch below (15/day + the per-IP anon limit), exactly like a
    // phone guest. A signed-in person never reaches this.
    if (!user) {
        const guestToken = (req.headers.get("x-imotara-guest-token") ?? "").trim();
        if (guestToken) {
            const fastGuest = await fastUserFromToken(guestToken);
            const guestUser = fastGuest ? (fastGuest as unknown as User) : (await createClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
                { auth: { persistSession: false, autoRefreshToken: false } },
            ).auth.getUser(guestToken)).data.user;
            if (guestUser?.is_anonymous) user = guestUser;
            console.log(`[tts] guest auth done at +${Date.now() - tStart}ms user=${!!user}`);
        }
    }

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    if (user.is_anonymous) {
        // 🔑 The strict per-IP limit lives HERE, where the threat is: an
        // anonymous identity from this IP. A signed-in person never reaches
        // this branch and so is no longer rationed by what strangers sharing
        // their carrier NAT happen to be doing.
        if (!(await checkPersistentIpRateLimit("tts-anon", ip, ANON_IP_RATE_LIMIT_PER_MIN, 60))) {
            return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
        }

        // THE DISCARD RULE. The speculative count is usable only when verified
        // auth produced the very same user id the unverified claim named. Any
        // mismatch — a forged or swapped token, a cookie-auth request, a failed
        // speculative query — and it is thrown away and the count is fetched
        // for the user we actually authenticated.
        const speculative = await speculativeQuota;
        const count = canUseSpeculativeCount(claimed.sub, user.id, speculative)
            ? (speculative as number)
            : await ttsCountToday(user.id);

        if (count >= ANONYMOUS_TTS_DAILY_LIMIT) {
            return NextResponse.json(
                { error: "Daily voice limit reached. Sign in for unlimited voice.", code: "quota_exceeded" },
                { status: 429 },
            );
        }
    }

    console.log(`[tts] quota check done at +${Date.now() - tStart}ms anon=${!!user.is_anonymous}`);

    let body: { text?: string; lang?: string; gender?: string; emotion?: string; chunkIndex?: number; speed?: number; purpose?: string; session?: string };
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    // emotion (optional): the user's detected emotional state — see
    // resolveStyle in voices.ts for how this shapes the reply's delivery
    // style, and why it's not a 1:1 mirror of the emotion itself.
    const { text, lang = "en", gender = "neutral", emotion } = body;

    if (!text || typeof text !== "string" || text.trim().length === 0) {
        return NextResponse.json({ error: "text is required" }, { status: 400 });
    }

    // Hard cap — prevent abuse. Actual replies are capped server-side at
    // roughly 1200-2500 chars (see chat-reply's maxTokens), so 8000 leaves
    // generous headroom for legitimate long-form replies without ever being
    // the reason a real reply gets rejected outright and dropped to the
    // native-voice fallback.
    if (text.length > 8000) {
        return NextResponse.json({ error: "text too long (max 8000 chars)" }, { status: 400 });
    }

    let azureConfig;
    try {
        const country = req.headers.get("x-vercel-ip-country");
        azureConfig = getAzureConfig(country);
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Azure not configured";
        console.error("[tts] config error:", message);
        return NextResponse.json({ error: message }, { status: 503 });
    }

    // 🔴 DO NOT READ ONE LANGUAGE ALOUD IN ANOTHER LANGUAGE'S VOICE.
    //
    // resolveVoice falls back to English for any unknown key
    // (`AZURE_VOICES[lang] ?? AZURE_VOICES["en"]`), and AZURE_LOCALE does the
    // same. So Korean — the obvious case, since `resolveTTSLang` really does
    // return "ko-KR" for Hangul — came back as `en-US-Olivia` reading Hangul
    // inside `xml:lang="en-US"`, and the route answered **200 with audio**.
    //
    // ⚠️ The 200 is the harmful part. Both clients fall back to their own
    // device voice on a non-OK response, and a phone or browser very often
    // HAS a Korean voice. By succeeding with gibberish we guaranteed the one
    // outcome worse than failing. (U18 of the 2026-10-09 audit.)
    //
    // ✅ Safe for every supported language: all 22 are present in
    // AZURE_VOICES (verified), so this can only fire for a language Imotara
    // does not claim to support — exactly where the device voice is the best
    // available answer.
    const baseLang = String(lang).slice(0, 2).toLowerCase();
    if (!(baseLang in AZURE_VOICES)) {
        console.warn(
            `[tts] no Azure voice for "${lang}" — refusing to read it in an English voice; ` +
            "the client's device voice is the better answer",
        );
        return NextResponse.json(
            { error: "unsupported_language", lang: String(lang) },
            { status: 415 },
        );
    }

    // 🎙️ 13 Dec 2026 (owner: "a part in another language", "a part said twice"): emoji are never read
    //    aloud — the standard voices said their English names, the HD voice babbled after them.
    //    ⇒ speechText.ts. A chunk that was ONLY emoji answers with a moment of silence (200), so no
    //    client drops to the device voice for it — and nothing is asked of Azure.
    const spoken = textForSpeech(text);
    if (!spoken) {
        return new NextResponse(Buffer.from(SILENT_MP3_BASE64, "base64"), {
            status: 200,
            headers: {
                "Content-Type": "audio/mpeg",
                "Cache-Control": "public, max-age=86400",
                ...(typeof body.speed === "number" && isFinite(body.speed) ? { "X-Imotara-Speed": "applied" } : {}),
            },
        });
    }

    // 🪙 #361 step 18: listening to a story (8) or a yoga session (5) costs tokens — EVERYONE pays (owner
    // 1 Jan). Only the first clip of a listen is charged; checked BEFORE the voice is made, taken AFTER
    // the voice service answered (lib/imotara/voiceCharge.ts). Switch off ⇒ nothing here runs.
    let voiceCharge: { purpose: "story" | "yoga"; ref: string; price: number } | null = null;
    const paidPurpose = tokensEnabled() ? voicePurpose(body.purpose) : null;
    if (paidPurpose && body.chunkIndex === 0) {
        const ref = voiceSessionRef(paidPurpose, body.session);
        if (!ref) return NextResponse.json({ error: "session required" }, { status: 400 });
        const admin = getSupabaseAdmin();
        const price = await voicePrice(admin as never, paidPurpose);
        if (price > 0) {
            const can = await canPayForVoice(admin as never, user.id, price);
            if (can === false) {
                return NextResponse.json({ error: "Not enough tokens for the voice.", code: "needs_tokens", need: price }, { status: 402 });
            }
            voiceCharge = { purpose: paidPurpose, ref, price };
        }
    }

    const voice   = resolveVoice(lang, gender);
    const locale  = AZURE_LOCALE[lang] ?? "en-US";
    // 🎙️ HD voices (13 Dec 2026, see voices.ts): they choose the tone from the meaning and silently
    // ignore styles, so no emotion wrapper is sent; speed and volume still are.
    const isHd    = isMultilingualHdVoice(voice);
    const style   = isHd ? undefined : resolveStyle(lang, gender, emotion);
    const prosody = (style || isHd) ? undefined : resolveProsody(lang, gender, emotion);

    // Three cases: a named mstts:express-as style (languages with a real
    // Azure StyleList — see EMOTION_STYLE_MAP in voices.ts), a conservative
    // <prosody> rate/pitch nudge (languages with no style-capable voice at
    // all — see resolveProsody), or plain text (no emotion detected, or a
    // manual "read aloud" tap that never sends one). A standard Neural
    // voice's default, unstyled delivery already sounds natural — the
    // now-removed blanket -8%/+1% wrapper (2026-08-13) fought the model's
    // own learned prosody and read as the wrong tone, not a warmer one;
    // resolveProsody's much smaller deltas only ever apply when a real
    // emotion was actually detected, never unconditionally.
    const escapedText = escapeXml(spoken);
    // 🔊 Loudness lift (29 Nov 2026, measured — see TTS_LOUDNESS_LIFT): raises only the quiet voice/style
    // combinations toward the others. Prosody deliveries measured the same as plain, so they use its lift.
    const styleLift = style ? loudnessLift(voice, style) : undefined;
    const plainLift = loudnessLift(voice);
    // Option A (13 Dec 2026): the chosen speed is spoken by Azure — see buildSpeechBody. Absent
    // (every app before it) ⇒ both strings are exactly what they were (ttsSpeedBySsml.test.ts).
    const { bodyXml, plainXml } = buildSpeechBody(escapedText, {
        style, styleLift, prosody, plainLift, speedPct: speedToSsmlPercent(body.speed),
    });
    const hadEmotionWrapper = !!(style || prosody);

    // Reply audio is synthesized one sentence-chunk at a time (see
    // splitIntoSpeechChunks / playChunkedTTS-style pipelined playback on both
    // platforms) — Azure Neural voices pad every clip with leading/trailing
    // silence by default, and how much varies a lot by voice: measured
    // ~0.85-0.87s trailing silence for bn-IN-TanishaaNeural alone (confirmed
    // via ffmpeg silencedetect), versus ~0.15-0.3s for most other tested
    // voices. Stacked once per chunk, this produced an audible pause between
    // every sentence — reported by a user, "very prominent in Bengali" but
    // present in every language tested (2026-08-15 investigation). These
    // mstts:silence tags ask Azure to omit that padding at the source rather
    // than trying to trim it client-side after the fact; live-verified
    // across bn/hi/en/ta/ja with ffprobe — every voice shed 0.3-1.0s per
    // clip with no distortion.
    // A multilingual HD voice must be told the language, or it reads in its own (English).
    const buildSsml = (inner: string, v: string = voice) =>
        `<speak version="1.0" xml:lang="${locale}" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="http://www.w3.org/2001/mstts"><voice name="${v}"><mstts:silence type="Leading-exact" value="0ms"/><mstts:silence type="Tailing-exact" value="0ms"/>${isMultilingualHdVoice(v) ? `<lang xml:lang="${locale}">${inner}</lang>` : inner}</voice></speak>`;

    // HD voices exist only in some Azure regions (eastus, centralindia) — see azureConfigForHdVoice.
    const voiceConfig = isHd ? azureConfigForHdVoice(azureConfig) : azureConfig;
    const urlFor = (region: string) => `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
    const synthesize = (inner: string, signal?: AbortSignal, v: string = voice) => {
        const cfg = v === voice ? voiceConfig : azureConfig;
        return fetch(urlFor(cfg.region), {
            signal,
            method:  "POST",
            headers: {
                "Ocp-Apim-Subscription-Key": cfg.key,
                "Content-Type":              "application/ssml+xml",
                "X-Microsoft-OutputFormat":  "audio-24khz-48kbitrate-mono-mp3",
                "User-Agent":                "ImotaraApp",
            },
            body: buildSsml(inner, v),
        });
    };

    let azureRes: Response;
    try {
        // Option A (13 Dec 2026): a clip Azure has not answered in 3 s is asked for again; first answer
        // wins (hedgedFetch.ts). Same SSML ⇒ same audio.
        azureRes = await hedgedFetch((signal) => synthesize(bodyXml, signal), HEDGE_AFTER_MS,
            () => console.warn(`[tts] azure slow >${HEDGE_AFTER_MS}ms — hedged with a second request textLen=${text.length}`));
    } catch (err) {
        if (!isHd) {
            console.error("[tts] Azure fetch failed:", err);
            return NextResponse.json({ error: "TTS service unavailable" }, { status: 502 });
        }
        // HD failed outright — the backup below asks for the standard voice.
        console.warn("[tts] HD voice fetch failed — trying the standard voice:", err);
        azureRes = new Response(null, { status: 599 });
    }
    // 🎙️ HD backup: one request for the voice this language used before, in the original region.
    let usedVoice = voice;
    if (isHd && !azureRes.ok) {
        const backup = standardVoiceBeforeHd(baseLang, gender);
        const why = azureRes.status === 599 ? "fetch error" : `${azureRes.status} ${(await azureRes.text().catch(() => "")).slice(0, 160)}`;
        if (backup) {
            console.warn(`[tts] HD voice ${voice} failed (${why}) region=${voiceConfig.region} — using ${backup}`);
            try {
                azureRes = await synthesize(buildSpeechBody(escapedText, { plainLift: loudnessLift(backup), speedPct: speedToSsmlPercent(body.speed) }).plainXml, undefined, backup);
                usedVoice = backup;
            } catch (err) {
                console.error("[tts] standard-voice backup fetch failed:", err);
                return NextResponse.json({ error: "TTS service unavailable" }, { status: 502 });
            }
        }
    }
    console.log(`[tts] azure fetch done at +${Date.now() - tStart}ms status=${azureRes.status} region=${usedVoice === voice ? voiceConfig.region : azureConfig.region} voice=${usedVoice} textLen=${text.length}`);

    // 🔴 ONE RETRY WITHOUT THE EMOTION WRAPPER BEFORE GIVING UP.
    //
    // The styled body is the fragile part of this request. `mstts:express-as`
    // only accepts styles that the SPECIFIC voice supports, and Azure rejects
    // the whole request — not just the style — when it does not. Azure also
    // retires and renames voices periodically. Either way the old code went
    // straight to 502 and the person dropped to their device's own voice for
    // the rest of the reply, when the plain Azure voice would have worked.
    // (U12 of the 2026-10-09 audit.)
    //
    // ⚠️ Severity is real but bounded: a 502 does NOT leave them silent,
    // because both clients fall back to the device voice — verified tonight.
    // This recovers the BETTER voice, it does not rescue a dead feature.
    //
    // ⛔ Only retried when there was a wrapper to drop. A plain request that
    // failed will fail again, and retrying it would double the latency of
    // every genuine outage for nothing.
    if (!azureRes.ok && hadEmotionWrapper) {
        const firstErr = await azureRes.text().catch(() => "");
        console.warn(
            `[tts] Azure ${azureRes.status} with the emotion wrapper (voice=${voice} style=${style ?? "none"}) — ` +
            `retrying plain: ${firstErr.slice(0, 200)}`,
        );
        try {
            azureRes = await synthesize(plainXml);
        } catch (err) {
            console.error("[tts] Azure retry fetch failed:", err);
            return NextResponse.json({ error: "TTS service unavailable" }, { status: 502 });
        }
        if (azureRes.ok) {
            console.warn(`[tts] plain retry SUCCEEDED — the style "${style ?? ""}" is not valid for ${voice}`);
        }
    }

    if (!azureRes.ok) {
        const errText = await azureRes.text().catch(() => "");
        console.error(`[tts] Azure error ${azureRes.status}:`, errText);
        return NextResponse.json({ error: "TTS synthesis failed" }, { status: 502 });
    }

    if (voiceCharge) {
        const o = await chargeVoice(getSupabaseAdmin() as never, { userId: user.id, ...voiceCharge });
        if (o === "insufficient") {
            // The tokens went in the moments between (another listen or a reply) — nothing is served.
            void azureRes.body?.cancel().catch(() => {});
            return NextResponse.json({ error: "Not enough tokens for the voice.", code: "needs_tokens", need: voiceCharge.price }, { status: 402 });
        }
        if (o === null) console.warn(`[tts] ${voiceCharge.purpose} voice not charged (ledger unavailable) — served anyway`);
    }

    // Fire-and-forget usage tracking — only for anonymous identities, since
    // that's the only tier this route quota-gates. Mirrors chat-reply's
    // post-success usage_events insert. Runs BEFORE the response is returned
    // now that the body streams: there is no post-download moment to hook.
    // 🔴 ONE UNIT PER REPLY, NOT PER CHUNK.
    //
    // A reply is split into 3-4 chunks and each chunk is its own request, so
    // counting every request made ANONYMOUS_TTS_DAILY_LIMIT = 15 mean three
    // to five spoken replies a day, not fifteen. Reported 2026-10-10: the
    // voice went faint and badly pronounced after a handful of replies —
    // that was this quota being exhausted and the client silently dropping to
    // the device voice.
    //
    // Owner decision the same day: "make it 15 replies per free user for now."
    //
    // ⚖️ FAILS SAFE. A client that does not send chunkIndex — every build
    // already in the wild — is counted exactly as before, so nothing becomes
    // cheaper by accident. Only a client that explicitly says "this is chunk
    // 3 of a reply I already started" is skipped.
    const isFirstChunkOfReply =
        typeof body.chunkIndex === "number" ? body.chunkIndex === 0 : true;

    if (user.is_anonymous && isFirstChunkOfReply) {
        void Promise.resolve(
            getSupabaseAdmin().from("usage_events").insert({
                user_id:    user.id,
                event_type: "tts",
                platform:   resolvePlatform(req),
            })
        ).catch(() => {});
    }

    // STREAM Azure's body straight through instead of buffering it here.
    //
    // This used to be `await azureRes.arrayBuffer()`, which made the audio
    // cross the network twice in series: Azure -> this function, and only then
    // this function -> the caller. Measured against production 2026-09-12,
    // one English chunk:
    //
    //   rate-limit + bearer auth   713ms
    //   quota check                 +40ms
    //   Azure synthesis           3,106ms
    //   Azure -> Vercel download    928ms   <- this leg, removed
    //   total                     4,787ms
    //
    // The caller still buffers (mobileTTS does res.arrayBuffer() before
    // Audio.Sound.createAsync), so this does NOT let playback start early —
    // what it removes is the serialisation: bytes now reach the caller as
    // Azure produces them rather than after this function has the last one.
    //
    // Trade-off accepted: an Azure failure PART WAY through the body now
    // arrives as truncated audio rather than a 502, because the status line is
    // already sent. Azure sets its status before any body, so the common
    // failures (401, 429, bad SSML) are still caught above by azureRes.ok.
    //
    // No Content-Length is set, so this goes out chunked. That is fine for
    // every current caller — all of them read the whole body before playing.
    const audioHeaders = {
        "Content-Type":  "audio/mpeg",
        "Cache-Control": "public, max-age=86400", // 24h — same text+voice = same audio
        // Option A (13 Dec 2026): tells the client its speed is already IN the audio, so it must play
        // at 1.0 — no device stretch. Only when the client sent one; an old server never says it,
        // so a new app talking to it keeps stretching exactly as before.
        ...(typeof body.speed === "number" && isFinite(body.speed) ? { "X-Imotara-Speed": "applied" } : {}),
    };

    // 🛡️ SHORT HD CLIP ⇒ HELD AND CHECKED (13 Dec 2026, speechText.ts hdOverran). A generative voice can,
    //    rarely, murmur on after a short sentence. Every client reads the whole clip before playing it,
    //    so holding a short one here costs almost nothing; a clip clearly longer than its text can take
    //    is asked for once more, and if that one overruns too, this clip is read by the standard voice.
    //    Long clips (none overran in 92 reply-length readings) still stream, below.
    if (isMultilingualHdVoice(usedVoice) && spokenWeight(spoken) <= HD_CHECK_MAX_WEIGHT) {
        let audio: ArrayBuffer;
        try {
            audio = await azureRes.arrayBuffer();
        } catch (err) {
            console.error("[tts] HD clip read failed:", err);
            return NextResponse.json({ error: "TTS synthesis failed" }, { status: 502 });
        }
        if (hdOverran(audio.byteLength, spoken, body.speed, HD_BYTES_PER_SECOND)) {
            console.warn(`[tts] HD clip overran its text — asking again voice=${usedVoice} textLen=${spoken.length} bytes=${audio.byteLength}`);
            const again = await synthesize(bodyXml).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
            if (again && !hdOverran(again.byteLength, spoken, body.speed, HD_BYTES_PER_SECOND)) {
                audio = again;
            } else {
                const backup = standardVoiceBeforeHd(baseLang, gender);
                const std = backup
                    ? await synthesize(buildSpeechBody(escapedText, { plainLift: loudnessLift(backup), speedPct: speedToSsmlPercent(body.speed) }).plainXml, undefined, backup)
                        .then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
                    : null;
                console.warn(`[tts] HD clip overran twice — ${std ? `using ${backup}` : "cut at its limit"} textLen=${spoken.length}`);
                // No standard voice answered: the HD clip, ended where a clean reading would have.
                audio = std ?? audio.slice(0, Math.ceil(HD_BYTES_PER_SECOND * (2 + spokenWeight(spoken) / 10)));
            }
        }
        console.log(`[tts] checked short HD clip at +${Date.now() - tStart}ms bytes=${audio.byteLength}`);
        return new NextResponse(audio, { status: 200, headers: audioHeaders });
    }

    console.log(`[tts] streaming response at +${Date.now() - tStart}ms`);
    // 🛡️ Generative HD voice ⇒ the length guard (voices.ts hdMaxBytes): a clip far longer than its text
    // can take is ended there, so a voice that keeps talking past the sentence is cut short.
    const outBody = isMultilingualHdVoice(usedVoice) && azureRes.body
        ? limitStreamBytes(azureRes.body, hdMaxBytes(spoken.length, body.speed), () =>
            console.warn(`[tts] HD clip ran past its length guard — cut voice=${usedVoice} textLen=${text.length}`))
        : azureRes.body;
    return new NextResponse(outBody, { status: 200, headers: audioHeaders });
}

function escapeXml(str: string): string {
    return str
        .replace(/&/g,  "&amp;")
        .replace(/</g,  "&lt;")
        .replace(/>/g,  "&gt;")
        .replace(/"/g,  "&quot;")
        .replace(/'/g,  "&apos;");
}
