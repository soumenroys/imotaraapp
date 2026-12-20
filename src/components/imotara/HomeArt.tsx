// Home page pictures (owner, 20 Dec 2026: "too textual — add visuals and breathing space, keep the colours").
// All drawn as inline SVG in the site's own twilight colours (indigo → sky → emerald, violet accent):
// sharp at any size, ~no download, readable in BOTH themes (checked dark + light). Decorative only ⇒
// aria-hidden; motion is gentle and stops for prefers-reduced-motion (see .ha-* in HomeClient's <style>).
// Each gradient id is prefixed "ha-" and used once on the page.

type ArtProps = { className?: string };

/** Hero: a person sitting under the moon, a softly breathing companion light, two small speech bubbles. */
export function HeroScene({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 420 340" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ha-hero-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#818cf8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ha-orb" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#7dd3fc" stopOpacity="0.9" />
          <stop offset="75%" stopColor="#818cf8" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ha-person" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
        <linearGradient id="ha-hill" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.35" />
          <stop offset="55%" stopColor="#0ea5e9" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="ha-bubble-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="ha-bubble-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.85" />
        </linearGradient>
        <mask id="ha-moon-cut">
          <rect x="-40" y="-40" width="80" height="80" fill="#fff" />
          <circle cx="11" cy="-8" r="21" fill="#000" />
        </mask>
        <radialGradient id="ha-fade-g" cx="50%" cy="40%" r="62%">
          <stop offset="70%" stopColor="#fff" />
          <stop offset="100%" stopColor="#000" />
        </radialGradient>
        <mask id="ha-fade">
          <rect width="420" height="340" fill="url(#ha-fade-g)" />
        </mask>
      </defs>

      <g mask="url(#ha-fade)">
      <circle cx="230" cy="170" r="165" fill="url(#ha-hero-glow)" />

      {/* moon + stars */}
      <g transform="translate(340 62)">
        <circle r="26" fill="#a5b4fc" opacity="0.18" />
        <circle r="22" fill="#a5b4fc" mask="url(#ha-moon-cut)" />
      </g>
      <g fill="#a5b4fc">
        <circle className="ha-twinkle" cx="62" cy="58" r="2.4" />
        <circle className="ha-twinkle ha-d1" cx="118" cy="34" r="1.8" />
        <circle className="ha-twinkle ha-d2" cx="262" cy="40" r="2" />
        <circle className="ha-twinkle ha-d3" cx="384" cy="140" r="1.8" />
        <circle className="ha-twinkle ha-d1" cx="30" cy="150" r="1.6" />
      </g>

      {/* ground */}
      <path d="M0 300 C90 262 170 276 240 286 C310 296 360 270 420 262 L420 340 L0 340 Z" fill="url(#ha-hill)" />
      </g>

      {/* person sitting, hugging knees */}
      <g>
        <circle cx="128" cy="196" r="19" fill="url(#ha-person)" />
        <path d="M100 292 C96 248 104 222 128 218 C152 222 162 246 160 292 Z" fill="url(#ha-person)" />
        <ellipse cx="158" cy="262" rx="30" ry="17" transform="rotate(-24 158 262)" fill="#818cf8" opacity="0.9" />
        <path d="M120 240 C138 246 158 248 176 246" stroke="#c4b5fd" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.8" />
      </g>

      {/* the companion light */}
      <g className="ha-breathe" style={{ transformOrigin: "300px 196px" }}>
        <circle cx="300" cy="196" r="58" fill="url(#ha-orb)" opacity="0.55" />
        <circle cx="300" cy="196" r="30" fill="url(#ha-orb)" />
      </g>
      <circle cx="300" cy="196" r="72" fill="none" stroke="#7dd3fc" strokeOpacity="0.25" strokeDasharray="3 7" />

      {/* gentle path between them */}
      <path d="M156 196 C200 150 240 150 268 182" stroke="#a5b4fc" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" fill="none" />

      {/* speech bubbles */}
      <g className="ha-float">
        <rect x="70" y="112" width="96" height="44" rx="20" fill="url(#ha-bubble-a)" />
        <path d="M112 156 L120 170 L128 156 Z" fill="#4f7ff0" />
        <circle cx="100" cy="134" r="4.5" fill="#fff" opacity="0.95" />
        <circle cx="118" cy="134" r="4.5" fill="#fff" opacity="0.8" />
        <circle cx="136" cy="134" r="4.5" fill="#fff" opacity="0.65" />
      </g>
      <g className="ha-float ha-d2">
        <rect x="254" y="92" width="92" height="46" rx="20" fill="url(#ha-bubble-b)" />
        <path d="M282 138 L288 152 L296 138 Z" fill="#7cb3c9" />
        <path d="M300 126 C287 117 285 106 293 103 C297 101.5 300 104 300 107 C300 104 303 101.5 307 103 C315 106 313 117 300 126 Z" fill="#fff" opacity="0.95" />
      </g>
    </svg>
  );
}

/** Card: two chat bubbles. */
export function ArtChat({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 110" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ha-chat-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="ha-chat-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      <g className="ha-float">
        <rect x="20" y="14" width="120" height="40" rx="18" fill="url(#ha-chat-a)" />
        <rect x="36" y="27" width="72" height="6" rx="3" fill="#fff" opacity="0.85" />
        <rect x="36" y="38" width="48" height="6" rx="3" fill="#fff" opacity="0.6" />
      </g>
      <g className="ha-float ha-d2">
        <rect x="78" y="60" width="124" height="40" rx="18" fill="url(#ha-chat-b)" />
        <rect x="94" y="73" width="80" height="6" rx="3" fill="#fff" opacity="0.85" />
        <rect x="94" y="84" width="56" height="6" rx="3" fill="#fff" opacity="0.6" />
        <path d="M188 84 C181 79 180 73 184 71.5 C186 70.8 188 72 188 73.6 C188 72 190 70.8 192 71.5 C196 73 195 79 188 84 Z" fill="#fff" opacity="0.9" />
      </g>
    </svg>
  );
}

/** Card: a calm mood line over a week. */
export function ArtHistory({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 110" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ha-hist-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="ha-hist-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="50%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <g stroke="#94a3b8" strokeOpacity="0.25">
        <line x1="16" y1="96" x2="204" y2="96" />
        <line x1="16" y1="62" x2="204" y2="62" strokeDasharray="3 6" />
        <line x1="16" y1="28" x2="204" y2="28" strokeDasharray="3 6" />
      </g>
      <path d="M16 74 C40 60 52 86 76 70 C100 54 112 80 136 52 C160 26 176 46 204 30 L204 96 L16 96 Z" fill="url(#ha-hist-fill)" />
      <path d="M16 74 C40 60 52 86 76 70 C100 54 112 80 136 52 C160 26 176 46 204 30" stroke="url(#ha-hist-line)" strokeWidth="3" fill="none" strokeLinecap="round" />
      {[
        [16, 74, "#818cf8"], [76, 70, "#60a5fa"], [136, 52, "#38bdf8"], [204, 30, "#34d399"],
      ].map(([x, y, c], i) => (
        <circle key={i} className={i === 3 ? "ha-breathe" : undefined} style={i === 3 ? { transformOrigin: "204px 30px" } : undefined} cx={x as number} cy={y as number} r="5.5" fill={c as string} stroke="#fff" strokeWidth="2" />
      ))}
    </svg>
  );
}

/** Card: a shield with a small lock — privacy and consent. */
export function ArtPrivacy({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 110" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ha-shield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#818cf8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <circle className="ha-breathe" style={{ transformOrigin: "110px 56px" }} cx="110" cy="56" r="48" fill="#818cf8" opacity="0.14" />
      <path d="M110 12 L146 25 C146 58 134 84 110 98 C86 84 74 58 74 25 Z" fill="url(#ha-shield)" />
      <rect x="96" y="52" width="28" height="22" rx="5" fill="#fff" opacity="0.92" />
      <path d="M101 52 V45 C101 39 105 35 110 35 C115 35 119 39 119 45 V52" stroke="#fff" strokeWidth="4" fill="none" opacity="0.92" />
      <circle cx="110" cy="62" r="3.2" fill="#6366f1" />
      <g fill="#a5b4fc">
        <circle className="ha-twinkle" cx="46" cy="30" r="2.4" />
        <circle className="ha-twinkle ha-d2" cx="176" cy="40" r="2" />
        <circle className="ha-twinkle ha-d1" cx="164" cy="88" r="1.8" />
      </g>
    </svg>
  );
}

/** Card: a sprout growing in a small pot. */
export function ArtGrow({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 220 110" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ha-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
        <linearGradient id="ha-pot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      <circle cx="160" cy="30" r="14" fill="#fbbf24" opacity="0.55" />
      <circle cx="160" cy="30" r="22" fill="#fbbf24" opacity="0.15" />
      <g className="ha-sway" style={{ transformOrigin: "110px 76px" }}>
        <path d="M110 76 C110 60 110 46 112 32" stroke="#10b981" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M111 50 C94 50 84 40 82 28 C98 28 110 36 111 50 Z" fill="url(#ha-leaf)" />
        <path d="M112 40 C126 38 136 28 138 16 C122 16 112 26 112 40 Z" fill="url(#ha-leaf)" />
      </g>
      <path d="M84 74 H136 L130 102 H90 Z" fill="url(#ha-pot)" />
      <rect x="80" y="70" width="60" height="9" rx="4" fill="#818cf8" />
    </svg>
  );
}

/** "Get the app": a phone with a gentle Imotara conversation and the mic. */
export function PhoneMock({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 200 300" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ha-phone-screen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e1b4b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="ha-phone-mic" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="50%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="150" r="96" fill="#818cf8" opacity="0.12" />
      <rect x="44" y="18" width="112" height="264" rx="22" fill="#312e81" />
      <rect x="50" y="24" width="100" height="252" rx="17" fill="url(#ha-phone-screen)" />
      <rect x="84" y="30" width="32" height="6" rx="3" fill="#312e81" />
      <circle cx="66" cy="52" r="6" fill="#a78bfa" />
      <rect x="77" y="49" width="34" height="6" rx="3" fill="#c7d2fe" opacity="0.8" />
      <g className="ha-float">
        <rect x="58" y="72" width="66" height="26" rx="11" fill="#38bdf8" opacity="0.85" />
        <rect x="66" y="82" width="44" height="5" rx="2.5" fill="#fff" opacity="0.85" />
      </g>
      <g className="ha-float ha-d2">
        <rect x="76" y="108" width="66" height="34" rx="11" fill="#7c3aed" opacity="0.75" />
        <rect x="84" y="117" width="46" height="5" rx="2.5" fill="#fff" opacity="0.85" />
        <rect x="84" y="127" width="32" height="5" rx="2.5" fill="#fff" opacity="0.6" />
      </g>
      <g className="ha-float ha-d3">
        <rect x="58" y="152" width="58" height="26" rx="11" fill="#38bdf8" opacity="0.85" />
        <rect x="66" y="162" width="36" height="5" rx="2.5" fill="#fff" opacity="0.85" />
      </g>
      <g className="ha-breathe" style={{ transformOrigin: "100px 238px" }}>
        <circle cx="100" cy="238" r="22" fill="url(#ha-phone-mic)" opacity="0.35" />
        <circle cx="100" cy="238" r="15" fill="url(#ha-phone-mic)" />
      </g>
      <rect x="96" y="229" width="8" height="12" rx="4" fill="#fff" />
      <path d="M92 238 C92 244 96 247 100 247 C104 247 108 244 108 238" stroke="#fff" strokeWidth="2" fill="none" />
      <line x1="100" y1="247" x2="100" y2="251" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/** "Hello" in each of Imotara's 22 languages (same list and order as the FAQ). */
export const HOME_GREETINGS: { text: string; lang: string; dir?: "rtl" }[] = [
  { text: "Hello", lang: "en" },
  { text: "नमस्ते", lang: "hi" },
  { text: "নমস্কার", lang: "bn" },
  { text: "नमस्कार", lang: "mr" },
  { text: "வணக்கம்", lang: "ta" },
  { text: "నమస్కారం", lang: "te" },
  { text: "નમસ્તે", lang: "gu" },
  { text: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", lang: "pa" },
  { text: "ನಮಸ್ಕಾರ", lang: "kn" },
  { text: "നമസ്കാരം", lang: "ml" },
  { text: "ନମସ୍କାର", lang: "or" },
  { text: "آداب", lang: "ur", dir: "rtl" },
  { text: "Hola", lang: "es" },
  { text: "Bonjour", lang: "fr" },
  { text: "Hallo", lang: "de" },
  { text: "Olá", lang: "pt" },
  { text: "Привет", lang: "ru" },
  { text: "مرحبا", lang: "ar", dir: "rtl" },
  { text: "你好", lang: "zh" },
  { text: "こんにちは", lang: "ja" },
  { text: "שלום", lang: "he", dir: "rtl" },
  { text: "Halo", lang: "id" },
];
