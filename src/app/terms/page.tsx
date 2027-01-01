import Link from "next/link";
import PageShell from "@/components/imotara/PageShell";
import { brandTitle } from "@/lib/seo/brandTitle";
import { doctorsEnabled } from "@/lib/connect/doctors";
import { tokensLegalOn, tokensLegalDate } from "@/lib/imotara/tokensLegal";

export const metadata = {
  alternates: { canonical: "https://www.imotara.com/terms" },
  title: brandTitle("Terms of Service — Imotara"),
  description:
    "The terms for using Imotara: the minimum age is 13, and anyone under 18 needs a parent or guardian's consent. Also responsibilities, disclaimers and legal basics.",
};

export default function TermsPage() {
  return (
    <PageShell aria-labelledby="terms-title">
      {/* Hero / Intro */}
      <section className="imotara-glass-card rounded-2xl px-6 py-8 shadow-xl backdrop-blur-md sm:px-8 sm:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">
          Imotara · Terms
        </p>
        <h1
          id="terms-title"
          className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl"
        >
          Terms of Service
        </h1>
        <p className="mt-5 leading-7 text-zinc-300">
          By using Imotara, you agree to these terms. If you don’t agree, please
          don’t use the service.
        </p>
      </section>

      {/* 1) Eligibility & Accounts */}
      {/* id="age": people search "Imotara age requirement" (Search Console,
          5 Dec 2026) — the privacy page links here. */}
      <section
        id="age"
        className="mt-8 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md"
      >
        <h2 className="text-xl font-medium text-zinc-50">
          1) Age requirement, eligibility &amp; accounts
        </h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          <strong className="font-medium text-zinc-100">
            You must be 13 years of age or older to use Imotara.
          </strong>{" "}
          Imotara is not intended for children under 13, and we do not knowingly
          collect information from anyone under 13. If you believe a child under
          13 has used Imotara, please contact us at social@imotara.com and we will
          delete the account and its data.
        </p>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          <strong className="font-medium text-zinc-100">
            If you are under 18, you may use Imotara only with the knowledge and
            consent of a parent or legal guardian.
          </strong>{" "}
          By continuing, you confirm that a parent or guardian has agreed to your
          use of Imotara and to these terms on your behalf. A parent or guardian
          may withdraw that consent at any time by writing to social@imotara.com,
          and we will close the account and delete its data.
        </p>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          Where the law of your country requires a higher minimum age for a
          service of this kind, or requires a particular form of parental
          consent, that law applies to you instead of the age stated above.
        </p>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          You must also be legally able to form a contract in your jurisdiction.
          Keep your credentials secure and inform us of any unauthorized use. We
          may suspend or terminate accounts that violate these terms.
        </p>
      </section>

      {/* 2) Acceptable Use */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">2) Acceptable Use</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-zinc-300">
          <li>No illegal activity, harassment, or infringement of others’ rights.</li>
          <li>No reverse engineering, scraping, or service disruption attempts.</li>
          <li>No automated misuse or circumvention of access controls.</li>
        </ul>
      </section>

      {/* 3) Your Content */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">3) Your Content</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          You retain ownership of content you enter. You grant us a limited,
          revocable license to process that content solely to provide, maintain,
          and operate the features you use, consistent with our{" "}
          <Link
            href="/privacy"
            className="underline decoration-emerald-300/70 underline-offset-4 hover:text-emerald-200"
          >
            Privacy Policy
          </Link>
          .
        </p>

      </section>

      {/* 4) Feedback */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">4) Feedback</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          If you send suggestions or feedback, you allow us to use them without
          obligation, to improve Imotara.
        </p>
      </section>

      {/* 4b) Emergencies & Crisis — added 2026-10-13. A mental-health companion
          that never tells people what to do in an emergency is the single most
          conspicuous gap a claim would point at. Numbers are deliberately NOT
          listed here: they are per-country and live in
          src/lib/safety/crisisResources.ts, so a hard-coded list on this page
          would drift out of date and could send someone to a dead number. */}
      <section className="mt-6 rounded-2xl border border-amber-800/40 bg-amber-950/20 p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-amber-100">
          5) Emergencies and Crisis Situations
        </h2>
        <p className="mt-3 text-sm leading-7 text-amber-100/90">
          <strong className="font-medium">
            Imotara is not an emergency service and cannot help in an emergency.
          </strong>{" "}
          It is not monitored by people in real time, it cannot contact
          emergency services on your behalf, and it may be unavailable at any
          time.
        </p>
        <p className="mt-3 text-sm leading-7 text-amber-100/90">
          If you are in immediate danger, or you are thinking of harming
          yourself or someone else, please stop using Imotara and contact your
          local emergency number or a crisis helpline straight away. In India,
          dial <strong className="font-medium">112</strong> for emergencies, or
          Tele-MANAS on <strong className="font-medium">14416</strong> for free
          24/7 mental health support. Imotara shows helpline numbers for your
          region when it detects that you may be in distress, but you should
          never rely on it to do so.
        </p>
        <p className="mt-3 text-sm leading-7 text-amber-100/90">
          You accept that Imotara may not recognise every expression of
          distress, in every language, in every circumstance, and that it is
          your responsibility to seek qualified help when you need it.
        </p>
      </section>

      {/* 5b) Tokens and payments — #361 step 26 (owner OK 01 Jan 2027). Shown only while tokens are on. */}
      {tokensLegalOn() && (
        <section id="tokens" className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
          <h2 className="text-xl font-medium text-zinc-50">5b) Tokens and payments</h2>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Imotara is free to use.</strong> There is always a free way to talk: replies made on your own device and crisis help never cost anything.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Tokens.</strong> Some features that run on our servers use tokens: for example a chat reply after your free replies for the day, a stars question, a mindset insight, a natural voice for stories or guided yoga, and family calls. The price in tokens is shown on the button before you use a feature. For chat, the line under the message box shows how many free replies you have left and what a reply uses after that.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Free tokens.</strong> You get a number of free replies every day, shown in the app. A signed-in account gets welcome tokens once. We may change these free amounts, and we will say so in the app first.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Tokens don&apos;t expire.</strong> Free tokens are used before the ones you bought.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Tokens are not money.</strong> They can&apos;t be exchanged for cash, sold, or moved to another account, except when you add them to a family balance you belong to. They earn no interest.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Buying tokens.</strong> On imotara.com you pay in Indian rupees through our payment provider. In the iPhone, iPad and Android apps you pay Apple or Google, and their terms also apply. Refunds follow our{" "}<Link href="/refunds" className="underline underline-offset-4">Refund &amp; Cancellation Policy</Link>.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Under 18.</strong> If you are under 18, a parent or guardian must agree before you buy. On the website you confirm this with a tick before paying. In the apps, the store&apos;s family controls apply.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Price changes.</strong> We may change the token price of a feature or the price of a pack. A change applies only to what you use or buy afterwards. Tokens you already have keep their number.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Family balance.</strong> Tokens added to a family balance are for calls within that family. If the family link is removed, the bought tokens still unspent go back to the person who bought them.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Organisations.</strong> Tokens given by an organisation belong to that organisation&apos;s pool. When you leave the organisation, you can no longer use them.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Deleting your account.</strong> Unspent tokens are lost when you delete your account. Before deleting, we show how many you will lose. If you bought a pack in the last 3 days and haven&apos;t used it, ask for a refund first.</p>
          <p className="mt-3 text-sm leading-7 text-zinc-300"><strong className="font-medium text-zinc-100">Misuse.</strong> We may remove tokens that were obtained by fraud, or through a payment that was later reversed or charged back.</p>
        </section>
      )}

      {/* 6) Disclaimers */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">6) Disclaimers</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          Imotara is provided “as is.” We make no warranties of fitness for a
          particular purpose, availability, or accuracy. Imotara is a reflective
          aid and{" "}
          <strong>not medical, psychological, or legal advice</strong>. Use of
          Imotara does{" "}
          <strong>
            not create a doctor–patient, therapist–client, or similar
            professional relationship
          </strong>
          . If you need help, please seek professional support.
        </p>
      </section>

      {/* 6b) Doctors on Connect — owner OK 24 Dec 2026 (#310). Shown only while
          the doctor switch is on, so the terms never describe what is not live. */}
      {doctorsEnabled() && (
        <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
          <h2 className="text-xl font-medium text-zinc-50">6b) Doctors on Imotara Connect</h2>
          <p className="mt-3 text-sm leading-7 text-zinc-300">
            Imotara Connect may list independent licensed doctors for a{" "}
            <strong>general health discussion</strong> by chat, audio or video.
            They do not diagnose, prescribe medicine or issue reports, and a
            doctor may be licensed in a different country from yours. Each doctor
            is responsible for the guidance they give. Imotara is not a
            healthcare provider and does not supervise or guarantee that
            guidance. Always follow your own doctor for treatment, and in an
            emergency call your local emergency number.
          </p>
        </section>
      )}

      {/* 7) Liability */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">7) Liability</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          To the extent permitted by law, Imotara and its affiliates are not
          liable for indirect, incidental, special, consequential, or exemplary
          damages. Our total liability is limited to the amount you paid (if any)
          in the 12 months preceding the claim.
        </p>
      </section>

      {/* 8) Indemnity */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">8) Indemnity</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          You agree to indemnify and hold harmless Imotara from claims arising
          out of your misuse of the service or violation of these terms.
        </p>
      </section>

      {/* 9) Termination */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">9) Termination</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          You may stop using the service at any time. We may suspend or
          terminate access if you breach these terms or for operational/security
          reasons. Some sections (e.g., Liability, Indemnity) survive
          termination.
        </p>
      </section>

      {/* 10) Governing Law */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">10) Governing Law</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          These terms are governed by the laws of India. Courts in Kolkata, West
          Bengal, shall have exclusive jurisdiction, unless mandatory laws of
          your country require otherwise.
        </p>
      </section>

      {/* 11) Changes */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">11) Changes</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          We may update these terms as the product evolves. We’ll post updates
          here and, when appropriate, notify you in-app or via email. Your
          continued use means you accept the updated terms.
        </p>
        <p className="mt-2 text-xs text-zinc-400">
          Effective date: Oct 13, 2026 • Last updated: {tokensLegalOn() ? tokensLegalDate() : doctorsEnabled() ? "Dec 24, 2026" : "Oct 13, 2026"}
        </p>
      </section>

      {/* Contact */}
      <section className="mt-6 imotara-glass-soft rounded-2xl p-6 shadow-md backdrop-blur-md">
        <h2 className="text-xl font-medium text-zinc-50">Contact</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-300">
          Questions about these terms?{" "}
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
    </PageShell>
  );
}
