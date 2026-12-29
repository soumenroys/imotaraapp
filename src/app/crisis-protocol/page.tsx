// #344 ③ (owner 28 Dec 2026 approved the text as shown in the mock-up; Washington ESHB 2225 §5(3), in force
// 1 Jan 2027): the published crisis & self-harm protocol, with last calendar year's count of crisis notices.
// Also opened inside the app (☰ → Crisis & safety protocol). ⛔ Every sentence must stay TRUE — change the
// code first, then this page (eating-disorder detection #344 ④, no-methods rule, software line ①).
import { brandTitle } from "@/lib/seo/brandTitle";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { crisisNoticesInYear, previousCalendarYear } from "@/lib/safety/crisisNoticeCount";

export const revalidate = 3600; // hourly: on 1 Jan the count must flip to the new "previous year" within the hour (WA midnight = 08:00 UTC)

export const metadata = {
  alternates: { canonical: "https://www.imotara.com/crisis-protocol" },
  title: brandTitle("Crisis & self-harm protocol — Imotara"),
  description:
    "What Imotara does when someone may be at risk of suicide, self-harm or an eating disorder — how risk is noticed, the crisis help card, what Imotara never does, and how often the card was shown.",
};

export default async function CrisisProtocolPage() {
  const year = previousCalendarYear();
  let count: number | null = null;
  try {
    count = await crisisNoticesInYear(getSupabaseAdmin(), year);
  } catch {
    count = null;
  }
  const li = "leading-7 text-zinc-300";
  const h2 = "mt-8 text-lg font-semibold text-zinc-50";
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16 text-zinc-50 sm:px-6" aria-labelledby="crisis-protocol-title">
      <section className="imotara-glass-card rounded-2xl px-6 py-8 shadow-xl backdrop-blur-md sm:px-8 sm:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">Imotara · Safety</p>
        <h1 id="crisis-protocol-title" className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
          Crisis &amp; self-harm protocol
        </h1>
        <p className="mt-5 leading-7 text-zinc-300">
          Imotara is a software companion for reflection. It is <strong>not</strong> a therapist, a doctor or a crisis
          service, and it cannot call or send anyone for you. This page explains, plainly, what Imotara does when someone
          may be at risk of suicide, self-harm or an eating disorder.
        </p>

        <div className="mt-6 rounded-2xl border border-amber-400/35 bg-amber-400/10 px-4 py-3 leading-7 text-zinc-100">
          <strong>If you are in danger right now</strong>, call your local emergency number (India 112 · US 911) or a
          crisis line: India Tele-MANAS <strong>14416</strong> · US <strong>988</strong> · elsewhere{" "}
          <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-semibold underline">findahelpline.com</a>.
        </div>

        <h2 className={h2}>1. How Imotara notices risk</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          <li className={li}>
            Each message is checked for words and phrases about suicide, wanting to die, self-harm and eating disorders
            (for example starving yourself or making yourself sick) — in all 22 languages Imotara speaks, including
            everyday ways people say it.
          </li>
          <li className={li}>The check is automatic. No person reads your messages to do it.</li>
          <li className={li}>
            It is based on words and phrases, so it can miss something or show help when it isn&apos;t needed. We keep
            adding the ways people really say these things.
          </li>
        </ul>

        <h2 className={h2}>2. What happens next</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          <li className={li}>A <strong>crisis help card</strong> appears straight away with helplines for your country — one tap to call.</li>
          <li className={li}>
            Imotara&apos;s reply puts your safety first: it gently encourages you to reach a trusted person and local
            crisis services. In that moment it does not suggest anything else.
          </li>
          <li className={li}>Imotara does not contact anyone and cannot send help. Only you, or someone with you, can make that call.</li>
        </ul>

        <h2 className={h2}>3. What Imotara will never do</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          <li className={li}>
            Describe, suggest or compare ways to hurt yourself, end your life, or harm your body through eating (such as
            fasting, purging or calorie limits) — even if asked, even in a game.
          </li>
          <li className={li}>Encourage self-harm in any way.</li>
          <li className={li}>
            Pretend to be a person. In every chat it says it is software at the start and again at least every 3 hours
            (every hour for people aged 13–17).
          </li>
        </ul>

        <h2 className={h2}>4. What we record</h2>
        <p className="mt-2 leading-7 text-zinc-300">
          When the crisis help card is shown, we record only <em>that</em> it was shown: the time, app or website,
          language, and the country used to choose helplines — never what you wrote. Only Imotara&apos;s safety team can
          see this, and it is removed if you delete your account.
        </p>

        <h2 className={h2}>5. How often the crisis help card was shown</h2>
        <div className="mt-3 rounded-2xl border border-amber-400/35 bg-amber-400/10 px-4 py-3" data-testid="crisis-count">
          {count === null ? (
            <p className="leading-7 text-zinc-200">The count for {year} can&apos;t be read right now — please check again later.</p>
          ) : (
            <>
              <p className="text-4xl font-bold text-amber-200">{count.toLocaleString("en-US")}</p>
              <p className="leading-7 text-zinc-100">
                {count === 1 ? "time" : "times"} in {year} (1 January – 31 December).
              </p>
            </>
          )}
          <p className="text-[13px] leading-6 text-zinc-400">
            Counted automatically every year for the previous calendar year. Our own team&apos;s test accounts are left out.
          </p>
        </div>

        <h2 className={h2}>6. Questions</h2>
        <p className="mt-2 leading-7 text-zinc-300">
          Write to <a href="mailto:social@imotara.com" className="font-semibold underline">social@imotara.com</a>. Safety messages are read first.
        </p>
        <p className="mt-6 text-[13px] text-zinc-400">Last updated 1 January 2027.</p>
      </section>
    </main>
  );
}
