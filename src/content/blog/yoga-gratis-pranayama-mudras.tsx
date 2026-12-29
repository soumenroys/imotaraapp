// src/content/blog/yoga-gratis-pranayama-mudras.tsx
// 29 Dec 2026 (owner): Spanish version of the yoga post (free-yoga-pranayama-mudras).
// Same honesty limits; ?en=1 shows the English post body.
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-yoga-pranayama-mudras";

export const meta: BlogPost = {
  slug: "yoga-gratis-pranayama-mudras",
  title: "Yoga, pranayama y mudras gratis, con una voz tranquila que te guía",
  description:
    "Yoga suave que empieza por cómo te sientes. 28 posturas, 10 prácticas de respiración y 18 mudras, cada una con imagen, pasos sencillos, quién no debería hacerla y una voz que te guía. Gratis, en 22 idiomas.",
  date: "2026-12-29",
  category: "Mindfulness",
  tags: ["Spanish", "español", "yoga", "pranayama", "mudras", "respiración", "estrés"],
  author: { name: "Equipo Imotara", role: "Imotara Team" },
  readingTime: 5,
  coverEmoji: "🧘",
  coverImage: "/blog/videos/yoga.jpg",
  language: "Español",
  languageCode: "es",
  titleEn: "Free yoga, pranayama and mudras, with a calm voice to guide you",
  descriptionEn:
    "Gentle yoga that starts from how you feel. 28 postures, 10 breathing practices and 18 mudras, each with a picture, plain steps, who should not do it and a voice that guides you. Free, in 22 languages.",
  video: "yoga",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function SpanishContent() {
  return (
    <div lang="es" className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        Casi todos sabemos que unos minutos de yoga o de respiración lenta
        ayudan. Lo difícil es empezar. ¿Qué postura? ¿Cuánto tiempo? ¿Es segura
        con mi rodilla, mi presión arterial, mi embarazo? Y seguimos deslizando
        otro vídeo sin hacer nada.
      </p>
      <p>
        Imotara ahora tiene <strong className="text-zinc-100">Yoga, respiración y mudras</strong>,
        y empieza por lo único que siempre sabes: cómo te sientes ahora mismo.
      </p>

      <h2 className={h2}>Empieza por cómo te sientes</h2>
      <p>
        Toca lo que te pesa — estrés, darle vueltas a todo, no poder dormir,
        ansiedad, cansancio, tristeza, la espalda rígida, el cuello y los hombros
        tensos — o dilo con tus palabras. Primero Imotara hace unas preguntas
        sencillas de seguridad: embarazo, presión arterial o corazón, problemas
        de rodilla o cadera, una operación o lesión reciente. Si mencionas alguna,
        solo propone prácticas suaves.
      </p>

      <h2 className={h2}>Más de cincuenta prácticas, con sus nombres reales</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">28 posturas suaves (asanas)</strong> — Tadasana, Vrikshasana, Bhujangasana, Shavasana y más</li>
        <li><strong className="text-zinc-200">10 prácticas de pranayama</strong> — Anulom Vilom, Bhramari, Ujjayi y más</li>
        <li><strong className="text-zinc-200">18 mudras</strong> — Gyan, Prana, Prithvi, Anjali y más</li>
      </ul>
      <p>
        Cada práctica tiene su imagen, pasos escritos con claridad, por qué la
        gente la hace y — igual de importante — quién no debería hacerla.
      </p>

      <h2 className={h2}>Una voz tranquila que te guía y cuenta por ti</h2>
      <p>
        Pulsa empezar y una voz tranquila te acompaña en cada paso y cuenta tus
        respiraciones. Pausa, siguiente paso, o una rutina corta completa: todo
        sin manos, solo escucha y sigue. En las respiraciones, un círculo suave
        crece y se encoge con tu aliento. Bastan cinco minutos libres — antes de
        una reunión, un examen o de dormir.
      </p>

      <h2 className={h2}>Mudras, con honestidad</h2>
      <p>
        Los mudras son silenciosos y se pueden hacer casi en cualquier lugar —
        en el tren, en tu escritorio, antes de dormir. Imotara muestra dónde va
        cada dedo. En la tradición del yoga se cree que cada mudra aporta una
        cualidad, como calma o concentración, e Imotara lo dice claramente: es
        creencia tradicional, no un tratamiento médico.
      </p>

      <h2 className={h2}>En tu idioma, en todas las pantallas</h2>
      <p>
        Las pantallas, los pasos y la voz funcionan en los 22 idiomas de
        Imotara. Búscalo en el menú ☰ como <em>Yoga &amp; mudras</em>, o entra
        directamente en <Link href="/yoga" className={a}>imotara.com/yoga</Link>.
        Funciona en la web, en iPhone y iPad, y en teléfonos y tabletas Android y
        Android TV con la última actualización de la app. En la tele tiene su
        propia pestaña de Yoga, y puedes usar el micrófono del mando para decir
        qué te pasa.
      </p>

      <h2 className={h2}>Gratis</h2>
      <p>El yoga, la respiración y los mudras son totalmente gratis. Sin suscripción para el yoga y nada que desbloquear.</p>

      <h2 className={h2}>También en Imotara</h2>
      <p>El yoga es una parte de Imotara, un compañero privado para cómo te sientes de verdad:</p>
      <ul className={li}>
        <li>Habla cuando quieras, por chat o en una conversación por voz sin manos, en 22 idiomas</li>
        <li><Link href="/stars" className={a}>Your stars</Link> — una carta astral gratis en astrología occidental, védica y KP, con un panel de tendencias de vida, para reflexionar</li>
        <li>70 ejercicios de reflexión y de anclaje, espacios de calma e historias de muchas tradiciones</li>
        <li>Tu historial de ánimo y sus tendencias, con cartas semanales y mensuales</li>
        <li>En la web, iPhone y iPad, teléfonos y tabletas Android, y Android TV</li>
      </ul>

      <h2 className={h2}>Practica con suavidad</h2>
      <p className="text-zinc-400">
        Para si sientes dolor, mareo o falta de aire. El yoga de Imotara no es
        un tratamiento médico. Ante un problema de salud serio, siempre es mejor
        practicar con un profesor de yoga formado — para contactar con uno,
        escribe a{" "}
        <a href="mailto:social@imotara.com" className={a}>social@imotara.com</a>.
        Imotara no es terapia ni un servicio de crisis.
      </p>
    </div>
  );
}

export default function Content({ lang }: { lang?: "en" } = {}) {
  if (lang === "en") return <EnglishBody />;
  return <SpanishContent />;
}
