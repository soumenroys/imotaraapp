// src/content/blog/carta-astral-gratis-occidental-vedica-kp.tsx
// 29 Dec 2026 (owner): Spanish version of the Your stars post (free-birth-chart-western-vedic-kp).
// Same honesty limits; ?en=1 shows the English post body.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-birth-chart-western-vedic-kp";

export const meta: BlogPost = {
  slug: "carta-astral-gratis-occidental-vedica-kp",
  title: "Carta astral gratis en astrología occidental, védica y KP — lado a lado",
  description:
    "Your stars en Imotara: tu carta en tres sistemas, el cielo de hoy en tus casas, lecturas diarias, un panel de tendencias de vida para trabajo, dinero, amor y más, y preguntas por voz. Gratis, en 22 idiomas, para reflexionar.",
  date: "2026-12-29",
  category: "Product",
  tags: ["Spanish", "español", "astrología", "carta astral", "astrología védica", "KP", "horóscopo"],
  author: { name: "Equipo Imotara", role: "Imotara Team" },
  readingTime: 6,
  coverEmoji: "🔮",
  coverImage: "/blog/videos/stars.jpg",
  language: "Español",
  languageCode: "es",
  titleEn: "A free birth chart in Western, Vedic and KP astrology — side by side",
  descriptionEn:
    "Your stars in Imotara: your chart in three systems, today's sky in your houses, daily readings, a life-trends dashboard for career, money, love and more, and questions by voice. Free, in 22 languages, for reflection.",
  video: "stars",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function SpanishContent() {
  return (
    <div lang="es" className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        La gente mira a las estrellas con preguntas reales: el horóscopo del
        día, su carta natal, el mejor momento para cambiar de trabajo, los
        exámenes y los estudios, el dinero, el amor y las relaciones. Pero la
        mayoría de sitios muestran un solo sistema, llenan la pantalla de jerga
        o te piden pagar antes de ver algo útil.
      </p>
      <p>
        <strong className="text-zinc-100">Your stars</strong> en Imotara está hecho
        de otra manera — y sus partes principales son gratis.
      </p>

      <h2 className={h2}>Tres sistemas, lado a lado</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">Occidental</strong> — una rueda zodiacal clara con casas Placidus</li>
        <li><strong className="text-zinc-200">Védica</strong> — la carta clásica del norte de la India, tu lagna, los nakshatras y la ayanamsa Lahiri</li>
        <li><strong className="text-zinc-200">KP (Krishnamurti Paddhati)</strong> — con cúspides de casas Placidus</li>
      </ul>
      <p>
        Cambia entre ellos con un toque. Tu carta védica se dibuja en tu propia
        escritura — bengalí, hindi, tamil y más — con números locales, marcas
        claras para planetas retrógrados, exaltados, en caída o en su propio
        signo, y una leyenda para que siempre sepas qué estás mirando.
      </p>

      <h2 className={h2}>Fácil de empezar</h2>
      <p>
        Escribe tu fecha de nacimiento, tu hora (exacta, aproximada o "no lo
        sé") y tu lugar, entre más de 200.000 lugares — o elígelo en un mapa,
        incluso en vista satélite. Sin nombre ni género. ¿No sabes tu hora de
        nacimiento? Cuéntale a Imotara de dos a cinco momentos importantes de
        tu vida — una mudanza, un trabajo nuevo, una boda, un nacimiento, una
        graduación — y estima una hora probable, siempre mostrada claramente
        como una estimación.
      </p>

      <h2 className={h2}>El cielo de hoy y tus lecturas</h2>
      <p>
        El cielo de hoy muestra dónde están los planetas ahora mismo, dibujados
        en tus propias casas, para que veas cómo los tránsitos de hoy tocan tu
        carta. Las lecturas de hoy, de esta semana y de este mes salen de tu
        propia carta, no de un texto general por signo solar — y puedes
        escuchar cualquier lectura en voz alta.
      </p>

      <h2 className={h2}>Tendencias de vida — tu propio panel</h2>
      <p>
        Mira cómo se mueven las áreas de tu vida, doce meses atrás y doce hacia
        delante: trabajo, dinero, relaciones, amor, estudios, hogar y familia, y
        una línea suave de cuerpo y salud sobre energía y descanso. Toca un mes
        para ver las razones — un tránsito, un periodo de dasha. Este mes de un
        vistazo, tus meses más fuertes por delante, y una mirada atrás al año
        pasado para comprobar si encajó con tu vida. Para los curiosos, "Mostrar
        el cálculo completo" lista planetas, signos, casas, grados, nakshatras y
        cartas divisionales.
      </p>

      <h2 className={h2}>Pregunta a tus estrellas — escribiendo o hablando</h2>
      <p>
        Pregunta "¿Cómo pinta este año mi trabajo?" o "¿Y mis estudios?". Imotara
        responde desde tu propia carta, con palabras sencillas, como tendencias
        suaves — no promesas — y te ofrece un siguiente paso para explorar. Con
        la voz sin manos preguntas, escuchas, y el micrófono se vuelve a abrir
        solo. Tus preguntas y respuestas se guardan para volver a ellas más
        tarde.
      </p>

      <h2 className={h2}>22 idiomas, todas las pantallas</h2>
      <p>
        Your stars funciona en los 22 idiomas de Imotara, e incluso puede usar
        un idioma distinto del resto de la app. Ábrelo desde el menú o en{" "}
        <Link href="/stars" className={a}>imotara.com/stars</Link>. Funciona en la
        web, en iPhone y iPad, y en teléfonos y tabletas Android y Android TV con
        la última actualización de la app. En la tele introduces tus datos de
        nacimiento escaneando un código con el móvil.
      </p>

      <h2 className={h2}>Qué es gratis</h2>
      <p>Tu carta, la lectura diaria, el cielo de hoy y las tendencias de vida son gratis. Las preguntas usan tus respuestas diarias gratuitas.</p>

      <h2 className={h2}>También en Imotara</h2>
      <p>Your stars es una parte de Imotara, un compañero privado para cómo te sientes de verdad:</p>
      <ul className={li}>
        <li>Habla cuando quieras, por chat o por voz sin manos, en 22 idiomas — si una lectura toca una preocupación real, puedes hablarlo</li>
        <li><Link href="/yoga" className={a}>Yoga, respiración y mudras</Link> — gratis, con imágenes, preguntas de seguridad y una voz tranquila que guía</li>
        <li>70 ejercicios de reflexión y de anclaje, espacios de calma e historias de muchas tradiciones</li>
        <li>Tu historial de ánimo y sus tendencias, con cartas semanales y mensuales</li>
        <li>En la web, iPhone y iPad, teléfonos y tabletas Android, y Android TV</li>
      </ul>

      <h2 className={h2}>Honesto por diseño</h2>
      <p className="text-zinc-400">
        La astrología no está demostrada científicamente. Your stars es para
        reflexionar, no para predecir — por favor, nunca lo uses para decisiones
        de salud, dinero o legales. No se responden preguntas sobre salud,
        muerte, accidentes o asuntos legales. Para hablar en persona con un
        astrólogo profesional, escribe a{" "}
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
