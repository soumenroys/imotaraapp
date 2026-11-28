# Imotara — Web App Technical Guide

The web app (`imotaraapp`, `github.com/soumenroys/imotaraapp`) is both the user-facing web client at **www.imotara.com** and the **entire backend** for the mobile app — all API routes, payments, admin, org, and Connect logic live here. Current release: **v1.7.7**.

## 1. Tech stack

- **Next.js 16.1.6** (App Router) + **React 19.2** with the React Compiler enabled (`reactCompiler: true` in `next.config.ts`), **TypeScript 5.9 strict**.
- **Tailwind CSS v4** (`@tailwindcss/postcss`), `class-variance-authority`, `tailwind-variants`, icons via `lucide-react` + Radix icons.
- **Supabase (Postgres)** via `@supabase/ssr` + `@supabase/supabase-js`; auth is Supabase-native (`supabase.auth.getUser()`/cookie sessions) — `next-auth` and Prisma were both removed entirely (2026-08-14, P1 code_review_audit_2026_08_14): neither was ever actually used (zero imports, an empty Prisma stub with no models). The real schema lives in raw SQL under `docs/sql/` (see the Database & Backend Reference doc).
- **AI:** OpenAI (`gpt-4.1-mini` via `IMOTARA_AI_MODEL`) with Gemini disaster-recovery fallback; **Azure Neural TTS**; **OpenAI Whisper** STT.
- **Payments:** Razorpay (primary, India + intl) + Stripe; Apple IAP and Google Play verification for mobile purchases.
- **Other:** `zustand` v5, `react-hook-form` + `zod` v4, `recharts` v3, `nodemailer`, `web-push` + VAPID, `otplib` + `qrcode` (admin 2FA), `date-fns`, Playwright (screenshot test).
- **Hosting:** Vercel, deploy on push to `main`. `vercel.json` defines **9 cron jobs**. Security headers/CSP set in `next.config.ts` (Razorpay + Supabase allowed, X-Frame-Options DENY, HSTS).
- **Middleware:** `src/proxy.ts` (Next 16's renamed middleware) — refreshes Supabase session cookies on every request and 404s dev/debug/`license-debug` routes in production.
- **GitHub Actions CI** (`.github/workflows/ci.yml`): typecheck → lint (`eslint .`, added 2026-08-14) → KB-version-sync check → unit tests, on every push/PR. Does **not** run `next build` (needs real Supabase/Razorpay secrets and pings an external URL via `postbuild`) — that release gate is still manual/scripted (see Release Runbook).

## 2. Repo layout

```
imotaraapp/
├─ public/                   # icons, manifest, sw.js, sounds/, tts-preview/ (42 MP3s), avatars/ (WebP)
├─ scripts/                  # devRoutes.mjs, bump-version.mjs, ping-sitemap.mjs,
│                            #   generate-tts-previews.mjs, ~15 generate-*-pdf.js marketing generators  (personas + competitor generators measure every page since 7 Nov 2026 — ≤5% over A4 ⇒ scaled to fit, more ⇒ the run fails, #82)
├─ tests/imotara-ai/         # E2E AI eval harness: runner.ts, judge.ts, scenarios.<lang>.ts (22 langs)
├─ docs/                     # ARCHITECTURE.md, IMOTARA_OVERVIEW.md, LICENSING.md, CHANGELOG_v1.2.7.md,
│  ├─ sql/                   #   79 raw SQL migration files (the actual DB schema — no ORM, no Prisma)
│  └─ *.pdf / *.html         #   marketing/licensing/vision decks, test plans, audits
└─ src/
   ├─ proxy.ts               # middleware
   ├─ app/                   # App Router pages + api/ route handlers (~130 endpoints)
   ├─ components/            # UI: blog/, connect/, imotara/ (50+ domain components)
   ├─ content/blog/          # blog posts as .tsx modules (multilingual)
   ├─ hooks/                 # useImotara, useLicense, useFeatureGate, useOrgContext, useAutoSync, …
   ├─ lib/                   # core logic (see §5)
   ├─ store/                 # Zustand: emotionHistory.ts
   ├─ types/                 # analysis, chat, choice, history, license, sync
   └─ __tests__/, __mocks__/ # Vitest unit tests
```

## 3. Routing map (pages)

- **Marketing/SEO:** `/`, `/about`, `/ai-emotional-support`, `/ai-mental-wellness`, `/mood-tracker-app`, localized `/bn` `/hi` `/ta`, `/blog` + `/blog/[slug]`, `/careers`, `/privacy`, `/terms`, `robots.ts`, `sitemap.ts`, `rss.xml`.
- **Email opt-in (added 2026-09-04):** `/updates` (public consent form, linked from the site footer), `/updates/confirm` (result of the confirmation link), `/unsubscribe` (the page a recipient lands on; the machine one-click endpoint is `POST /api/unsubscribe`). The last two are `noindex` — an indexed unsubscribe URL is a magnet for crawlers pressing buttons.
- **Core app:** `/chat` (the big one, ~4,000 lines), `/history`, `/feel`, `/grow`, `/reflect`, `/profile`, `/settings`, `/tutorial`, `/guide`, `/family/view`.
- **Commerce:** `/donate`, `/pricing/corporate`, `/upgrade`.
- **Org:** `/org/new`, `/org/join/[slug]`, `/org/invite/[token]`, `/org/dashboard/{overview,members,teams,pool,licenses,analytics,audit,settings}`.
- **Connect:** `/connect`, `/connect/register`, `/connect/session/new`, `/connect/session/[id]`, `/connect/wallet-terms`, `/connect/age-restricted`.
- **Admin:** `/admin` (single large role-aware page, ~3,300 lines) + `/admin/guide` + `/admin/crisis-events`. The 📣 **Broadcast** tab inside `/admin` is `owner`-only and is the email broadcasting system — see §16 of the Admin Guide.
- **QA-only (pruned from prod builds):** `/dev/*`, `/license-debug`.

## 4. Auth model (two separate systems — don't conflate)

1. **End-user auth:** Supabase Auth — Google OAuth, email magic link, Apple Sign-In. Web uses httpOnly session cookies (refreshed in `src/proxy.ts`); mobile sends `Authorization: Bearer <supabase_jwt>`. Anonymous users supported via anonymous Supabase identities with tighter quotas. `user_bans` + a real Supabase-level ban block sign-in/refresh for banned users (note: an already-issued token can survive up to ~1h until refresh).
2. **Super-admin system (Imotara operators):** completely separate — `super_admins` table with scrypt-hashed passwords (`src/lib/imotara/adminCrypto.ts`: 12-char complexity policy, 5-attempt lockout/15 min, TOTP 2FA), sessions as SHA-256 token hashes with 8h TTL, cookie `imotara_admin_session`. Roles: `owner`, `admin`, `connect_reviewer`. See the **Admin Guide** doc for all procedures.

## 5. Core libraries (`src/lib/`)

- `ai/` — `orchestrator/runImotara.ts` (~4,260 lines, the reply brain), `emotion/`, `cultural/`, `guardrails/` (finalResponseGate, softEnforcement), `local/` (offline engine), `safety/` (adultContentGuard, crisisResources).
- `imotara/` (~65 files, the domain core) — `aiClient.ts` (OpenAI+Gemini), `analyze*/respond*` (consent-gated analysis), `promptProfile/chatTone/reflectionTone` (persona→prompt), `sync*/conflict*` (offline sync engine), `companionLetter/emotionalArc/yearInReview` (premium narrative features), `grantLicense/seedLicense`, `featureGates.ts`, `org.ts`, `apiKeyAuth/ipRateLimit`, `webpush/pushLedger`, `invoiceUtils`, `adminCrypto`, `userScope`.
- `azure-tts/` — `voices.ts` (22-language gender-matched voice map), `regionRouter.ts` (route by `x-vercel-ip-country`).
- `connect/`, `wallet/`, `donations/`, `memory/`, `emotion/`, `supabase/` (`supabaseServer.ts` service-role admin client; `supabase/userServer.ts` cookie-scoped user client).

**State:** Zustand store `src/store/emotionHistory.ts` (persisted to localStorage, SSR-safe) + custom hooks (`useImotara`, `useLicense`, `useFeatureGate`, `useOrgContext`, `useAutoSync`, `useSyncHistory`, `useOnlineStatus`, `useAppearance`).

## 6. API surface (summary — full catalog in Database & Backend Reference)

~130 route handlers under `src/app/api/`. Areas: AI (`respond`, `chat-reply`, `analyze`, `mindset-analysis`), TTS/STT (`tts`, `voice/transcribe`), sync (`history`, `chat/messages`, `memory`, `profile/sync`, `export`, `delete-remote`, `account/delete`), licensing/payments (`license/*`, `payments/*`, `subscription/cancel`, `invoice/*`), org (`org/*` incl. the large `org/dashboard/*` set and public `v1/org/*` API-key API), admin (`admin/*`), Connect (`connect/*`), wallet, cron (9 jobs, `CRON_SECRET` Bearer-gated), plus `health`, `pulse`, `social-proof`, `blog/comments`, `settings-search`, `push/subscribe`.

## 7. Environment variables

From `.env.example`: Supabase (`NEXT_PUBLIC_SUPABASE_URL/ANON_KEY`, `SUPABASE_URL/ANON_KEY/SERVICE_ROLE_KEY`), `NEXT_PUBLIC_IMOTARA_API_BASE_URL`, AI (`OPENAI_API_KEY`, `IMOTARA_AI_MODEL`, `IMOTARA_OPENAI_BASE_URL`), licensing flags (`NEXT_PUBLIC_IMOTARA_LICENSE_MODE`, `LAUNCH_DATE`, `FREE_DAYS`), Razorpay (`RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET`, `RAZORPAY_CONNECT_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`), VAPID push keys, `CRON_SECRET`, SMTP (`SMTP_HOST`, `ALERT_GMAIL_USER/APP_PASSWORD`, `CONNECT_PLATFORM_EMAIL`), admin (`ADMIN_SECRET`, `ADMIN_SECRET_DISABLED=true`), Sentry (`NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`, all optional, added 2026-08-14).

> **Known gap:** Azure TTS and Stripe key names are used in code but NOT listed in `.env.example` — check `src/lib/azure-tts/regionRouter.ts` and the Stripe client for exact names before touching those areas.

## 8. Testing

- **Vitest** unit tests in `src/__tests__/` with `src/__mocks__/`.
- **AI eval harness** in `tests/imotara-ai/`: `runner.ts` (E2E driver), `judge.ts` (LLM-as-judge), `coherence-audit.ts`, per-language `scenarios.<lang>.ts` for all 22 languages — wired to ~90 npm scripts (`test:ai:e2e:<lang>[:mobile][:verbose]`).
- Root `tests/*.mjs` (full-test-suite, language-reply, psychological-tools) — `full-test-suite.mjs` is a release gate.
- `screenshot-test.js` (Playwright, run manually). CI (`.github/workflows/ci.yml`) runs typecheck, lint, and Vitest unit tests on every push/PR — it does not run the AI eval harness, root `tests/*.mjs`, or the Playwright screenshot test.

## 9. Fragile areas / gotchas

- **Migrations are unmanaged raw SQL** (78 files in `docs/sql/`, applied by hand, ordered by convention — no ORM). Connect went through 37+ hardening passes — its billing/RLS logic is intricate and race-prone.
- **`runImotara.ts` is ~4,260 lines**; `/chat` and `/admin` pages are multi-thousand-line single files. Heavy to refactor; lots of inline language/regex heuristics.
- **Licensing is dual-sourced:** client-side env-flag/launch-offer path (currently `off` = everything open) vs real server enforcement (20/day quota + org RPC tiers). Never trust the client gate for security; source of truth is `resolve_user_tier` + the `/api/chat-reply` quota.
- **Language detection is acknowledged-imperfect** (Gujarati↔Bengali romanized confusion, Marathi↔Hindi Devanagari overlap).
- **Auth is bifurcated** (Supabase user auth vs bespoke scrypt/2FA super-admin) — don't conflate.
- Repo root carries the shared release tooling (`scripts/bump-version.mjs` writes BOTH repos' version fields) plus the marketing PDF generators — the actual mobile app, and the only real `app.json` / `eas.json`, live in the separate `imotara-mobile` repo.

## 10. Recent development themes (v1.2.7)

The v1.2.7 release was dominated by a 5-pass **NGO/org licensing security audit** (29 findings): cross-org seat leaks, seat-pool capacity leaks, TOCTOU races on org creation, real user banning, global API-key rate limiting, `connect_reviewer` privilege-escalation fix, Imotara-owner org-delete, NGO verification approve/reject — plus honest de-scoping of overclaimed features (LMS embed, referral tracking, Impact Report "PDF" → "Coming soon"/corrected), TTS reliability fixes, and payment security hardening (server-side Stripe price computation, Apple IAP fail-closed, cross-tenant IDOR fixes).

### 7 Nov 2026 (web live; phone in v1.6.6) — getting people talking, and back
- **Home ⇒ chat (#91):** the home page asks "How are you feeling right now?"; a mood links to `/chat?mood=<key>` (the KEY, never words, travels in the URL) and the chat pre-fills the opener in the person's language — they still press send (`src/lib/imotara/homeMoods.ts`). The bottom banners no longer cover the composer on `/chat`; the first-visit cloud default still runs there.
- **Privacy words (#94):** home, chat and the local-data notice now say history stays in the browser and replies come from our secure servers by default (switchable to on-device only).
- **Coming back (#77c):** the welcome-back message names how the person was last time, in 22 languages; crisis-safe; never quotes them. Table `src/lib/imotara/returningLine.ts`, byte-identical in imotara-mobile (a test compares when the mobile copy exists).
- **Update notice source (#98):** `GET /api/app/latest-version` — see Database & Backend Reference.
- **AI-assistant landing pages (#77f):** GA 10 Oct–6 Nov: AI assistants = 80 sessions (13%), 62.5% engaged; 62 land on `/`, 12 on `/ai-emotional-support` (75% engaged, 1m42s), 5 on `/mood-tracker-app`. Those pages (and `/ai-mental-wellness`) now carry the same one-tap mood row (`MoodStartRow`, GA `home_mood` with `from`) and the corrected privacy wording — they are also what assistants read when describing Imotara.

### 27–28 Nov 2026 — safety, language and wording (web live)
- **Built-in (fallback) crisis replies** — `lib/ai/orchestrator/runImotara.ts`: crisis is checked FIRST with `isCrisisTier2` (the crisis card's detector) + each language's romanised words, in all 22 languages; the reply is a caring line → the person's OWN helpline (`crisisHelplineLine`, `crisisResources`; unlisted country ⇒ findahelpline.com, never India's number) → one question. The old 240-char cap cut the helpline every time. The app's offline engine mirrors the same tables (`imotara-mobile/src/lib/safety/crisisLocalReply.ts`) — change BOTH together.
- **Curly apostrophes (29 Nov 2026):** iPhone/Mac Smart Punctuation types ’ for ' — "I don’t want to live anymore" showed NO crisis card. Every crisis pattern (shared `keywordMaps.ts` in BOTH repos + the page/screen tier-1 patterns) is built through `anyApostrophe()`, and `isCrisisTier2` straightens the text first. Test: `crisisCurlyApostrophe.test.ts` (both repos).
- **Reply language** — `lib/imotara/respondRemote.ts`: kana before kanji (Japanese ≠ Chinese, also in `/api/respond`); `detectRomanUrduOrArabizi` for the reply language only (not TTS/Connect).
- **No "AI" in user-visible text** (owner rule, #176) — say "companion"; `src/__tests__/noAiWordInUserText.test.ts` guards pages, help and blog titles.

### `/get-app` — one link to the right store (#162, 21 Nov 2026)
`src/app/get-app/route.ts` + `src/lib/analytics/getAppLink.ts`. `GET /get-app?from=<label>` → 302: Android ⇒ Google Play with install `referrer=utm_source=<label>&utm_medium=social&utm_campaign=get_app` (visible in Play Console acquisition by UTM); iPhone/iPad ⇒ App Store; anything else ⇒ `www.imotara.com/?utm_…get_app`. `from` is cleaned to a short lowercase label (else `direct`). Counted anonymously in the funnel — steps 18 `get_app_android`, 19 `get_app_ios`, 20 `get_app_web` (robots such as Facebook's link checker are not counted); nothing about the visitor is stored. Used by the Facebook Page action button and the weekly Story link sticker.
