import Link from "next/link";
import {
  RETENTION_INACTIVE_MONTHS,
  RETENTION_GRACE_DAYS,
} from "@/lib/account/retentionPolicy";
import PrivacyActionsPanel from "@/components/imotara/PrivacyActionsPanel";
import packageJson from "../../../package.json";
import { brandTitle } from "@/lib/seo/brandTitle";
import { tokensLegalOn, tokensLegalDate } from "@/lib/imotara/tokensLegal";

export const metadata = {
  alternates: { canonical: "https://www.imotara.com/privacy" },
  title: brandTitle("Privacy Policy — Imotara"),
  description:
    "How Imotara collects, stores, and protects your data — with consent, clarity, and control. Imotara is for people aged 13 and over; under 18 needs a parent or guardian's consent.",
};

// Build label shown in privacy page footer — always read from package.json
const _version = (packageJson.version || "1.0.8").replace(/^v/i, "");
const _build = ((packageJson as any).buildNumber || "").trim();
const BUILD_LABEL = _build ? `${_version} (${_build})` : _version;

export default function PrivacyPage() {
  return (
    <>
      <main
        className="mx-auto w-full max-w-5xl px-4 py-16 text-zinc-50 sm:px-6"
        aria-labelledby="privacy-title"
      >
        {/* Hero / Intro */}
        <section className="imotara-glass-card rounded-2xl px-6 py-8 shadow-xl backdrop-blur-md sm:px-8 sm:py-10">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">
            Imotara · Privacy
          </p>
          <h1
            id="privacy-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl"
          >
            Privacy Policy
          </h1>
          <p className="mt-5 leading-7 text-zinc-300">
            Imotara is built on a simple promise:{" "}
            <em>your feelings are yours</em>. We collect the minimum
            information necessary to provide the product, and we put consent,
            clarity, and control in your hands. Imotara is being designed for
            young people and families, not for ad-tracking or selling data.
          </p>
          <p className="mt-3 text-xs text-zinc-400">
            This page explains how data is handled in the current Imotara
            experience. If we introduce new data flows in the future, we will
            update this policy and ask for consent where required.
          </p>
          <p className="mt-3 text-xs text-zinc-500">
            Imotara is currently operated independently from India. For privacy-related
            inquiries, you may contact us at{" "}
            <a
              href="mailto:social@imotara.com"
              className="underline decoration-indigo-300/70 underline-offset-4 hover:text-indigo-200"
            >
              social@imotara.com
            </a>.
          </p>


        </section>

        {/* Content sections */}
        <div className="mt-8 space-y-6">
          {/* Scope */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Scope</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              This Privacy Policy applies to the Imotara web application, the Imotara iOS
              and Android mobile applications, and any cloud sync services associated
              with Imotara. It does not apply to third-party websites or services that
              may be linked from within the app.
            </p>
          </section>

          {/* Core Principles */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Core Principles</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-zinc-300">
              <li>
                <strong>Consent-first</strong>: optional features, such as reminders and
                marketing email, use clear opt-ins.
              </li>
              <li>
                <strong>Clear about storage</strong>: your conversations are saved in your
                account on secure servers, with a copy on your device — and we say where.
              </li>
              <li>
                <strong>Data minimization</strong>: we collect only what’s required to
                operate the service.
              </li>
              <li>
                <strong>No ad-tech</strong>: we do not run advertising tracking systems
                inside Imotara.
              </li>
              <li>
                <strong>Website analytics</strong>: this website uses Google Analytics to
                understand how people find and move around the site — which pages are
                visited and which channels bring people here. It runs with advertising
                features, ad personalisation and Google Signals all disabled, and IP
                addresses anonymised, so it is used for measurement and never for
                advertising or profiling. It never sees your conversations, your journal,
                or anything you write to your companion — that content is never sent to
                it. You can block it with any browser privacy setting or content blocker,
                and the site works exactly the same if you do. The Imotara mobile apps
                contain no analytics SDK of any kind.
              </li>
              <li>
                <strong>No sale of personal data</strong>.
              </li>
              <li>
                <strong>User control</strong>: export and deletion options wherever
                technically feasible.
              </li>
            </ul>
          </section>

          {/* What We Collect */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Information We Collect</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              We collect information only when necessary to provide the service.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-sm font-semibold text-zinc-100">
                  Account information (optional)
                </p>
                <p className="mt-1 text-sm leading-7 text-zinc-300">
                  {/* #134 (12 Nov 2026): said email "may be collected in the future" — untrue since
                      Google sign-in. Says exactly what is kept for each way of signing in. */}
                  You can use Imotara without signing in. If you sign in — with Google, Microsoft, Apple or LinkedIn, or
                  with your email address and a one-time code — we keep your email address so you can
                  sign in again and reach the same history on another device. If you use Google, Microsoft,
                  Apple or LinkedIn, we also keep the name and profile photo that service shares with us,
                  if it shares one. If you choose a password,
                  it is stored only in a scrambled (hashed) form by our database provider; nobody at
                  Imotara can read it. We never ask for your phone number to sign in.
                </p>

              </div>

              <div>
                <p className="text-sm font-semibold text-zinc-100">
                  Anonymous identifier (default)
                </p>
                <p className="mt-1 text-sm leading-7 text-zinc-300">
                  Imotara may generate or use an anonymous sign-in identifier to keep your data separated
                  and saved to your account, without requiring your real name, email, or phone.
                </p>
              </div>


              <div>
                <p className="text-sm font-semibold text-zinc-100">User content</p>
                <p className="mt-1 text-sm leading-7 text-zinc-300">
                  When you use Imotara, you may choose to enter chat messages, journal
                  entries, reflections, emotion logs, and mood history. You control what
                  you choose to enter.
                </p>
              </div>

              {/* ⚠️ This block is the disclosure for the microphone: for
                  src/app/api/voice/transcribe/route.ts on mobile, the browser's
                  SpeechRecognition on web, and /api/tts for the spoken reply.
                  Before this was written the policy listed only text — chat,
                  journal, reflections, moods — while the app had been recording
                  audio and sending it off the device for transcription. The Play
                  Data Safety form already declared Voice correctly, so the
                  published policy was the thing lagging behind, not the app.
                  ⛔ If voice ever stops leaving the device, or a new speech
                  provider is added, THIS paragraph changes in the same commit. */}
              <div>
                <p className="text-sm font-semibold text-zinc-100">Voice (optional)</p>
                <p className="mt-1 text-sm leading-7 text-zinc-300">
                  If you tap the microphone, Imotara records what you say so it can be turned
                  into text. On Android and iOS, and in a voice conversation on the website, the
                  recording is sent to our server and on to a speech-to-text service provider to
                  be transcribed: one based in India for the 11 Indian languages, and one based in the USA for
                  other languages or when the first cannot answer. Neither we nor they keep the
                  recording once the text comes back. The small microphone inside the
                  website&apos;s message box uses your browser&apos;s own built-in speech
                  recognition, which may send the audio to your browser vendor under their
                  privacy policy rather than ours. When Imotara reads a reply aloud, the
                  text of that reply is sent to a speech service provider to be
                  turned into audio. The microphone is never opened unless you ask for it, and
                  you can use Imotara entirely by typing.
                </p>
              </div>

              <div>
                <p className="text-sm font-semibold text-zinc-100">
                  Device &amp; technical data
                </p>
                <p className="mt-1 text-sm leading-7 text-zinc-300">
                  To keep the app reliable, we may collect basic diagnostic data such as
                  app version, device type, operating system version, crash reports, and
                  anonymous performance metrics. We do not collect advertising
                  identifiers for tracking purposes.
                </p>
              </div>
              {/* #361 step 26 (owner OK 01 Jan 2027): token + payment records. Shown only while tokens are on. */}
              {tokensLegalOn() && (
                <div>
                  <p className="text-sm font-semibold text-zinc-100">Token and payment records</p>
                  <p className="mt-1 text-sm leading-7 text-zinc-300">
                    If tokens are in use on your account, we keep a record of your balance and of each addition or use: the kind
                    of feature (for example &ldquo;chat reply&rdquo; or &ldquo;story voice&rdquo;), the number of tokens and the time. These records never
                    contain what you said or what Imotara replied. When you buy, we keep the payment reference, the amount and the
                    invoice. The payment provider, Apple or Google handles the payment itself.
                  </p>
                </div>
              )}

              {/* ⚠️ This paragraph is the disclosure for src/lib/analytics/usageGeo.ts.
                  It is deliberately specific about what is NOT collected, because
                  what makes that feature safe is its refusals — and a vague
                  paragraph here would not survive the day someone proposes
                  adding the city. */}
              <div>
                <p className="text-sm font-semibold text-zinc-100">
                  Where Imotara is used
                </p>
                <p className="mt-1 text-sm leading-7 text-zinc-300">
                  We count how many times Imotara is opened in each country and region,
                  so we know which languages and regions to support next. This comes from
                  the network your request arrives on, not from your phone&apos;s location
                  service &mdash; Imotara never asks for location permission, and turning
                  location off changes nothing about this.
                </p>
                <p className="mt-1 text-sm leading-7 text-zinc-300">
                  We do not store your coordinates, your city, your IP address, or any
                  link between a place and you. What is kept is a daily tally &mdash; for
                  example, &ldquo;412 opens from West Bengal on Android today&rdquo;
                  &mdash; with nothing in it that identifies a person, which is why there
                  is nothing here to export or delete at an individual level. Because it
                  is based on the network, it reflects where a request came from rather
                  than where you are: a VPN or an office connection will place you
                  somewhere else.
                </p>
              </div>
            </div>
          </section>

          {/* Where your conversations are stored — corrected 11 Nov 2026 (#127): history is saved
              to the account BY DEFAULT on web and mobile; it is not device-only. */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">
              Where Your Conversations Are Stored
            </h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              On both web and mobile, your chat history, emotion logs and preferences are saved
              in your Imotara account on secure servers (in Seoul, South Korea). This
              applies to every account, including the anonymous account created when you start
              without signing in. A copy is also kept on your device so it opens quickly.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              If you uninstall the app (mobile) or clear browser storage (web), the copy on your
              device is removed; the copy in your account stays until you delete your account
              (Settings → Delete account).
            </p>
          </section>

          {/* #334 Astrology — owner-approved text (26 Dec 2026). Shown only while the feature is on.
              Read when the page is built: turning the switch on needs a new deployment for this line. */}
          {process.env.IMOTARA_ASTROLOGY === "on" && (
            <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
              <h2 className="text-xl font-medium text-zinc-50">Astrology (optional)</h2>
              <p className="mt-3 text-sm leading-7 text-zinc-300">
                If you use Your stars, we keep the birth date, time and place you enter with your
                account, only to calculate your chart and readings. They are never shown to anyone
                else (including any organisation you belong to), never used for ads and never sold.
                You can delete them at any time on the Your stars page, or by deleting your account.
                Your questions on Your stars and the answers you get are saved with your account too,
                so you can read them again and a later answer can be compared with an earlier one;
                they are deleted together with your birth details.
              </p>
              {/* Owner-approved line (31 Dec 2026): saved people in Your stars. */}
              <p className="mt-3 text-sm leading-7 text-zinc-300" data-testid="privacy-astro-people">
                You can also save the birth details of other people, up to nine, each under a name you choose — please
                do this only with their permission. Their details, questions and answers are kept, shown only to you and
                deleted the same way, and you can delete any one person at any time.
              </p>
              {/* Owner-approved line (27 Dec 2026; "Google map or" added with owner OK 31 Dec 2026, #367) — only once the Google switches exist (their browser key is set). */}
              {process.env.NEXT_PUBLIC_GOOGLE_MAP_TILES_KEY && (
                <p className="mt-3 text-sm leading-7 text-zinc-300" data-testid="privacy-satellite">
                  If you switch the birthplace map to Google map or Satellite, the map pictures load directly from a map imagery provider, which then sees your device&apos;s internet address and the area you are looking at. The normal street map loads through our own server, as before.
                </p>
              )}
            </section>
          )}

          {/* Cloud sync */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Your Account Copy</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Your conversation history is kept on your device — in your browser on the website, and on
              your phone in the mobile app — and cloud backup is off unless you switch it on (website:
              Settings → Cloud backup; app: Settings → Privacy &amp; safety → Cloud backup). When backup is on, Imotara keeps a
              private copy of your conversations and related data on secure servers so it is backed up
              and, when you are signed in, available on your other devices. You can delete your account
              and everything in it at any time from Settings.
            </p>

            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-zinc-300">
              <li>Data is encrypted in transit (HTTPS/TLS).</li>
              <li>Data is protected with per-user access controls (row-level security) so only your account can access it.</li>
              <li>
                We use an <span className="text-zinc-100">anonymous sign-in</span> identifier to keep your synced data separated,
                even if you never provide email or phone.
              </li>
              <li>
                If you choose to share your name in the app (for example, “My preferred name is …”), it may be saved as an
                optional preference to personalize your experience.
              </li>
              <li>Your conversations are not publicly visible, not sold, and not used for advertising systems.</li>
              <li>You can request export or deletion using the controls on this page.</li>
            </ul>
          </section>

          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">
              Automated Responses &amp; Processing
            </h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Imotara&apos;s replies are generated automatically by language software, not written by a
              person. The software produces reflective and supportive responses to the messages you
              choose to enter. By default, your message text is sent to{" "}
              Imotara&apos;s service provider that generates the reply (based in the USA), or to a second
              provider if the first is unavailable or too slow to answer.
              Only your message text is sent — your name, account identifier and device
              information are not attached. If you choose replies made on your phone in Settings,
              that processing happens on your device instead.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Your conversations are not sold and are not used for advertising systems. We use
              both services on paid business terms under which your messages are processed
              solely to generate your reply and are not used to train their models. You can
              switch to device-only mode at any time in Settings to prevent any data from
              leaving your device.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Automated responses may not always be perfect. Imotara is
              designed as a supportive companion and does not provide medical, legal, or
              crisis advice.
            </p>
          </section>


          {/* Legal basis */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Legal Basis</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Depending on your jurisdiction, we process information to provide the
              service, based on user consent (for optional features), performance of the
              service, legitimate interests in security and reliability, and compliance
              with legal obligations where applicable. Marketing email is sent on the basis
              of <strong>consent</strong> alone. You may withdraw consent for optional
              features, or for marketing email, at any time.
            </p>
          </section>

          {/* Email we send you */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Email We Send You</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              We send three kinds of email, and they are governed differently.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-zinc-300">
              <li>
                <strong>Essential messages</strong> — sign-in codes, password resets, invitations to an organisation, receipts, and
                notices about changes to the service. These are part of providing the service and
                cannot be opted out of while you hold an account.
              </li>
              <li>
                <strong>Updates and offers</strong> — occasional news about Imotara, sent{" "}
                <strong>only with your consent</strong>. We do not buy, rent or scrape address lists.
              </li>
              <li id="checkin-email">
                <strong>Check-in email</strong> — if you agree, we may send you a check-in email the day
                after you talk with Imotara. You can stop it at any time in Settings or from the email
                itself. It is off unless you turn it on, it is never sent to anyone under 18, and it never
                includes anything you wrote. We keep a record of when and where you agreed.
              </li>
            </ul>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              For updates we store your email address, how we came to have it, and when. Where you
              signed up through the form at <strong>/updates</strong>, we also record the time and the
              IP address the submission came from — that is our record that consent was actually given,
              and we keep it for as long as we hold the address, plus a short period afterwards as
              evidence that we stopped when asked.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Every update email carries a one-click unsubscribe link, and most email apps also offer
              an unsubscribe button beside our name. Either takes effect immediately, including for
              messages already queued. You do not need to sign in or give a reason. Withdrawing consent
              for updates does not affect your account or essential messages.
            </p>
          </section>

          {/* Retention */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Data Retention</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Local data remains on your device unless you delete it or uninstall the
              app, or clear browser storage.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Cloud-synced data is kept for as long as your account is active, because
              your mood history over months and years is the part of Imotara that gets
              more useful with time. We do not delete the history of people who are
              using the app.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              If an account shows no activity for <strong>{RETENTION_INACTIVE_MONTHS} months</strong>, we email
              the address on it to say the data is about to be removed. If there is
              still no activity <strong>{RETENTION_GRACE_DAYS} days</strong> after that email, the account
              and its cloud data are permanently deleted. You can stop this at any point
              simply by signing in.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              You can also delete everything yourself at any time, without waiting —
              see Your Rights &amp; Controls below. That removal is immediate and
              permanent.
            </p>
            {tokensLegalOn() && (
              <p className="mt-3 text-sm leading-7 text-zinc-300">
                Payment and token records are the one exception to deletion. The law requires us to keep accounting records for
                8 years, so when an account is deleted or removed for inactivity, these records are kept for 8 years, separated
                from your name and email. We also keep a one-way code made from your sign-in (it can&apos;t be turned back into your
                email). Its only use is to make sure the welcome tokens are given once per person. It is kept for the same 8 years.
              </p>
            )}
          </section>

          {/* Your rights + actions */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Your Rights &amp; Controls</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-zinc-300">
              <li>
                <strong>Export</strong>: request a machine-readable copy of your data.
              </li>
              <li>
                <strong>Delete</strong>: request deletion of cloud-stored history and/or
                account data (subject to legal/operational limits).
              </li>
              <li>
                <strong>Opt out</strong>: turn off optional features (such as reminders or marketing
                email) and consent-based processing where available. To remove your stored
                conversations, delete your account in Settings.
              </li>
            </ul>

            {/* 🔐 Live Export/Delete controls */}
            <div className="mt-5">
              <PrivacyActionsPanel />
            </div>
          </section>

          {/* Children */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Children and age</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Imotara is not directed to children under 13. If you believe a child has
              provided personal data, please contact us and we will take steps to delete
              it.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              The minimum age to use Imotara is 13. Anyone under 18 may use it only with
              a parent or guardian&apos;s consent. The full rule is in{" "}
              <Link href="/terms#age" className="underline underline-offset-2 hover:text-zinc-100">
                the Terms of Service
              </Link>
              .
            </p>
          </section>

          {/* Sharing */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">
              Data Sharing &amp; Processors
            </h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              We do not sell personal data. The service providers listed below help us run the
              app and deliver optional features, under contractual safeguards and our
              instructions. Each one receives only what it needs for the job next to its name.
            </p>

            {/* ⚠️ THIS LIST IS THE DISCLOSURE. Every third party that receives
                personal data belongs here — by CATEGORY (🔴 OWNER 21 Dec 2026: no
                outside company's name where a user reads it unless a law or store
                rule requires it; privacy law asks for recipients OR categories).
                Named on purpose: Google Analytics (its terms require it), Apple and
                Google Play (the stores themselves), the sign-in buttons the person picks.
                🔴 It was wrong once: it named OpenAI, Supabase and Resend and
                stopped there, while the code was also sending message text to
                Google, reply text to Microsoft, payment details to Razorpay and
                audio to OpenAI — and the policy said nothing about voice at all.
                ⛔ ADDING AN OUTBOUND CALL THAT CARRIES USER DATA? It goes in this
                list in the SAME commit. A processor that is live in production
                and absent here is not an oversight, it is an inaccurate
                statement to the reader — and it also breaks the Play Data Safety
                declaration and the Apple privacy label, which both have to agree
                with this page. */}
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-zinc-300">
              <li>
                <strong>Cloud database &amp; sync</strong>: a cloud database provider stores your account data and conversation history (in Seoul, South Korea) with per-user access controls.
              </li>
              <li>
                <strong>Hosting</strong>: a cloud hosting provider runs this website and the services behind the apps.
              </li>
              <li>
                <strong>Response generation</strong>: a service provider based in the USA (with a second provider as a backup) processes the text of your message to generate a reply. This is the default; replies made on your phone (chosen in Settings) do not use it. Only your message text is sent — no account info, name, or device data is attached.
              </li>
              <li>
                <strong>Voice</strong>: a speech-to-text service provider based in India transcribes recordings in the 11 Indian languages, and one based in the USA transcribes other languages (or steps in when the first cannot answer), for recordings you choose to make in the app or in a voice conversation on the website. A speech service provider turns replies into audio when you ask Imotara to read them aloud. Recordings are not kept once the text comes back.
              </li>
              {process.env.IMOTARA_ASTROLOGY === "on" && process.env.NEXT_PUBLIC_GOOGLE_MAP_TILES_KEY && (
                <li>
                  <strong>Satellite map (Your stars)</strong>: If you switch the birthplace map to Google map or Satellite, the map pictures load directly from a map imagery provider, which then sees your device&apos;s internet address and the area you are looking at. The normal street map loads through our own server, as before.
                </li>
              )}
              <li>
                <strong>Translation in Connect</strong>: if you turn on automatic translation, the message being translated is sent to the same service providers that generate replies (above), only to be translated.
              </li>
              <li>
                <strong>Calls in Connect</strong>: if you choose an audio or video call with a companion, the sound and picture of the call pass through a calling service provider so the two of you can hear and see each other. Calls are never recorded, and the provider receives no name, email address or account details.
              </li>
              <li>
                <strong>Session notes in Connect</strong>: only if both you and your companion turn them on for a session, a written summary is made after it. For audio and video calls, what each of you says is turned into text while you talk: short sound clips go to our speech service provider, which returns the text, and the clips are not kept. The summary is written from that text and your chat messages by our language service provider. These providers receive no name, email address or account details. Only you and your companion can see the notes, in the app; they are never emailed and Imotara staff do not read them. You can delete them at any time.
              </li>
              <li>
                <strong>Payments</strong>: a payment provider based in India handles card and UPI payments for licences and donations, and receives the billing details you enter. We never see or store your full card number.
              </li>
              <li>
                <strong>Purchases in the apps</strong>: <strong>Apple</strong> and <strong>Google Play</strong> confirm to us that a purchase you made in their stores is genuine.
              </li>
              <li>
                {/* #134 (12 Nov 2026): this said Resend sent account mail — it never did. */}
                <strong>Email</strong>: messages about your account — sign-in codes, password resets,
                invitations and receipts — are sent from our own imotara.com mailbox, hosted by our
                email hosting provider. Occasional updates about Imotara, only if you asked for them,
                are delivered by an email delivery provider. In both cases only your email
                address and the message itself are shared.
              </li>
              <li>
                <strong>Notifications</strong>: a push notification service delivers notifications to your phone if you use Connect and allow them.
              </li>
            </ul>

            <p className="mt-3 text-sm leading-7 text-zinc-300">
              We may disclose information if required by law, to prevent harm, or to protect platform integrity.
            </p>
          </section>


          {/* International transfers */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">
              International Data Transfers
            </h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Imotara is run from India, and several of the providers listed above operate
              from the United States and the European Union, so your data may be processed
              outside the country you live in. Where that happens we rely on the data
              protection terms those providers offer — including the European Commission&apos;s
              standard contractual clauses where they apply — to keep the protection
              consistent with the law that covers you.
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Spoken replies are sent to whichever of our speech provider&apos;s regions is closest to you —
              India, the European Union, the United States or the Asia-Pacific region — so
              that audio travels the shortest distance it can.
            </p>
          </section>

          {/* Security */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Security</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              We use encrypted communication (HTTPS/TLS), access limitation, and
              infrastructure safeguards to protect your information. No system can
              guarantee absolute security, but we continuously improve protections.
            </p>
          </section>

          {/* Updates */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Updates to this Policy</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              We may update this policy as features evolve. We’ll post the new version
              here and, when appropriate, notify you in-app or via email.
            </p>
            <p className="mt-2 text-xs text-zinc-400">
              Effective date: Nov 1, 2025 • Last updated: {tokensLegalOn() ? tokensLegalDate() : "Dec 31, 2026"}
            </p>
          </section>

          {/* Grievance Officer — #241 (owner OK'd this exact text, 12 Dec 2026) */}
          <section id="grievance-officer" className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Grievance Officer</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              If you have a complaint about how Imotara handles your personal data, or about
              anything else on Imotara, you can write to our Grievance Officer:
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Tapan Kumar Karmakar, Grievance Officer, M/S IMOTARA
              <br />
              Email:{" "}
              <a
                href="mailto:social@imotara.com?subject=Grievance"
                className="underline decoration-indigo-300/70 underline-offset-4 hover:text-indigo-200"
              >
                social@imotara.com
              </a>{" "}
              (please put &ldquo;Grievance&rdquo; in the subject line)
              <br />
              Phone:{" "}
              <a
                href="tel:+917003969936"
                className="underline decoration-indigo-300/70 underline-offset-4 hover:text-indigo-200"
              >
                +91 70039 69936
              </a>
            </p>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              We will acknowledge your complaint within 48 hours and aim to resolve it within
              30 days. If you are in India and are not satisfied with our answer, you may also
              approach the Data Protection Board of India.
            </p>
          </section>

          {/* Contact */}
          <section className="imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
            <h2 className="text-xl font-medium text-zinc-50">Contact</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-300">
              Have a privacy question or request?{" "}
              <Link
                href="/contact"
                className="underline decoration-emerald-300/70 underline-offset-4 hover:text-emerald-200"
              >
                Contact us
              </Link>{" "}
              or email{" "}
              <a
                href="mailto:social@imotara.com"
                className="underline decoration-indigo-300/70 underline-offset-4 hover:text-indigo-200"
              >
                social@imotara.com
              </a>
              .
            </p>
          </section>
        </div>

        {/* Tiny build/version footer */}
        <footer className="mt-6 text-center text-[11px] text-zinc-500">
          Imotara · {BUILD_LABEL}
        </footer>
      </main>
    </>
  );
}
