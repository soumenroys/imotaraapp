// src/content/blog/features/common.ts
// Lines every feature post shares, per language. Owner rule (29 Dec 2026): every promotion shows
// ALL of Imotara's features ⇒ the "Also in Imotara" list is the whole product, in every post.
import type { FeatureLang } from "./types";

export type FeatureCommon = {
  language: string;
  author: { name: string; role: string };
  alsoHeading: string;
  alsoLead: string;
  alsoList: string[];
  tryLabel: string;
  notTherapy: string;
  reachUs: string;
};

export const FEATURE_COMMON: Record<FeatureLang, FeatureCommon> = {
  en: {
    language: "English",
    author: { name: "Soumen Roy", role: "Founder, Imotara" },
    alsoHeading: "Also in Imotara",
    alsoLead: "This is one part of Imotara, a private companion for how you really feel:",
    alsoList: [
      "Talk any time by chat, or in a hands-free voice conversation, in 22 languages",
      "Stories: 849 old stories from every corner of the world, chosen by how you feel",
      "Yoga, pranayama and mudras, with a calm voice that guides you",
      "Your stars: a birth chart in Western, Vedic and KP astrology, for reflection",
      "Breathing exercises and 70 reflection and grounding exercises",
      "Letters: the unsent letter and a letter to your future self",
      "A mood timeline, a daily check-in and a journal with prompts",
      "Family calls with parents and grandparents, through Imotara Connect",
      "Crisis help lines for your country, shown when you need them",
      "On the web, iPhone and iPad, Android phones and tablets, and Android TV",
    ],
    tryLabel: "Try it:",
    notTherapy: "Imotara is a companion, not therapy, and not a crisis service.",
    reachUs: "Questions or ideas? Write to",
  },
  hi: {
    language: "हिन्दी",
    author: { name: "Imotara टीम", role: "Imotara Team" },
    alsoHeading: "Imotara में और भी है",
    alsoLead: "यह Imotara का एक हिस्सा है — आपकी असली भावनाओं के लिए एक निजी साथी:",
    alsoList: [
      "जब चाहें बात करें — चैट में, या हैंड्स-फ़्री आवाज़ वाली बातचीत में, 22 भाषाओं में",
      "कहानियाँ: दुनिया के हर कोने की 849 पुरानी कहानियाँ, आपकी भावना के हिसाब से",
      "योग, प्राणायाम और मुद्राएँ — एक शांत आवाज़ के मार्गदर्शन के साथ",
      "Your stars: पश्चिमी, वैदिक और KP ज्योतिष में जन्म-कुंडली, आत्म-चिंतन के लिए",
      "साँस के अभ्यास और 70 आत्म-चिंतन और ग्राउंडिंग अभ्यास",
      "पत्र: न भेजा गया पत्र, और भविष्य के अपने लिए एक पत्र",
      "मूड टाइमलाइन, रोज़ का चेक-इन और सवालों के साथ डायरी",
      "माता-पिता और दादा-दादी के साथ फ़ैमिली कॉल, Imotara Connect से",
      "ज़रूरत पड़ने पर आपके देश की संकट हेल्पलाइन",
      "वेब, iPhone और iPad, Android फ़ोन और टैबलेट, और Android TV पर",
    ],
    tryLabel: "आज़माएँ:",
    notTherapy: "Imotara एक साथी है — थेरेपी नहीं, और संकट सेवा भी नहीं।",
    reachUs: "सवाल या सुझाव? लिखें",
  },
  bn: {
    language: "বাংলা",
    author: { name: "Imotara টিম", role: "Imotara Team" },
    alsoHeading: "Imotara-তে আরও আছে",
    alsoLead: "এটা Imotara-র একটা অংশ — আপনার আসল অনুভূতির জন্য এক ব্যক্তিগত সঙ্গী:",
    alsoList: [
      "যখন খুশি কথা বলুন — চ্যাটে, বা হ্যান্ডস-ফ্রি কণ্ঠে কথোপকথনে, ২২টি ভাষায়",
      "গল্প: পৃথিবীর নানা কোণের ৮৪৯টি পুরনো গল্প, আপনার মনের অবস্থা অনুযায়ী",
      "যোগ, প্রাণায়াম আর মুদ্রা — এক শান্ত কণ্ঠের নির্দেশনায়",
      "Your stars: পাশ্চাত্য, বৈদিক আর KP জ্যোতিষে জন্মছক, আত্মচিন্তার জন্য",
      "শ্বাসের অনুশীলন আর ৭০টি আত্মচিন্তা ও গ্রাউন্ডিং অনুশীলন",
      "চিঠি: না-পাঠানো চিঠি, আর ভবিষ্যতের নিজেকে লেখা চিঠি",
      "মুড টাইমলাইন, রোজকার চেক-ইন আর প্রশ্নসহ ডায়েরি",
      "বাবা-মা আর দাদু-দিদার সঙ্গে ফ্যামিলি কল, Imotara Connect-এ",
      "দরকার হলে আপনার দেশের সংকটকালীন হেল্পলাইন",
      "ওয়েব, iPhone আর iPad, Android ফোন আর ট্যাবলেট, আর Android TV-তে",
    ],
    tryLabel: "দেখে নিন:",
    notTherapy: "Imotara একজন সঙ্গী — থেরাপি নয়, সংকটকালীন পরিষেবাও নয়।",
    reachUs: "প্রশ্ন বা ভাবনা? লিখুন",
  },
  es: {
    language: "Español",
    author: { name: "Equipo Imotara", role: "Imotara Team" },
    alsoHeading: "También en Imotara",
    alsoLead: "Esto es una parte de Imotara, un acompañante privado para lo que de verdad sientes:",
    alsoList: [
      "Habla cuando quieras, por chat o en una conversación por voz sin manos, en 22 idiomas",
      "Cuentos: 849 historias antiguas de todos los rincones del mundo, según cómo te sientes",
      "Yoga, pranayama y mudras, con una voz tranquila que te guía",
      "Tus astros: una carta natal occidental, védica y KP, para reflexionar",
      "Ejercicios de respiración y 70 ejercicios de reflexión y de anclaje",
      "Cartas: la carta que no se envía y una carta a tu yo del futuro",
      "Una línea del tiempo de tu ánimo, un registro diario y un diario con preguntas",
      "Llamadas en familia con padres y abuelos, a través de Imotara Connect",
      "Líneas de ayuda en crisis de tu país, cuando las necesites",
      "En la web, iPhone y iPad, teléfonos y tabletas Android, y Android TV",
    ],
    tryLabel: "Pruébalo:",
    notTherapy: "Imotara es un acompañante: no es terapia ni un servicio de crisis.",
    reachUs: "¿Preguntas o ideas? Escribe a",
  },
  ar: {
    language: "العربية",
    author: { name: "فريق إيموتارا", role: "Imotara Team" },
    alsoHeading: "وفي إيموتارا أيضًا",
    alsoLead: "هذا جزء من إيموتارا، رفيق خاص لما تشعر به حقًا:",
    alsoList: [
      "تحدّث متى شئت، بالكتابة أو في محادثة صوتية دون استخدام اليدين، بـ22 لغة",
      "القصص: 849 قصة قديمة من كل أنحاء العالم، تُختار حسب ما تشعر به",
      "اليوغا والبراناياما والمودرا، مع صوت هادئ يرشدك",
      "نجومك: خريطة ميلاد غربية وفيدية وKP، للتأمل",
      "تمارين التنفّس و70 تمرينًا للتأمل والتثبيت",
      "الرسائل: الرسالة التي لا تُرسَل، ورسالة إلى نفسك في المستقبل",
      "خط زمني لمزاجك، وتسجيل يومي، ودفتر يوميات بأسئلة",
      "مكالمات عائلية مع الوالدين والأجداد عبر Imotara Connect",
      "خطوط المساعدة في الأزمات لبلدك، حين تحتاجها",
      "على الويب وiPhone وiPad وهواتف وأجهزة Android اللوحية وAndroid TV",
    ],
    tryLabel: "جرّبه:",
    notTherapy: "إيموتارا رفيق، وليس علاجًا نفسيًا ولا خدمة طوارئ.",
    reachUs: "أسئلة أو أفكار؟ اكتب إلى",
  },
};
