// src/content/blog/muft-kundli-vedic-western-kp.tsx
// 29 Dec 2026 (owner): Hindi version of the Your stars post (free-birth-chart-western-vedic-kp).
// Same honesty limits; ?en=1 shows the English post body.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-birth-chart-western-vedic-kp";

export const meta: BlogPost = {
  slug: "muft-kundli-vedic-western-kp",
  title: "मुफ़्त जन्म कुंडली — पश्चिमी, वैदिक और KP ज्योतिष एक साथ",
  description:
    "Imotara में Your stars: तीन पद्धतियों में आपकी कुंडली, आपके भावों में आज का आकाश, दैनिक फल, करियर, पैसा, प्रेम और बहुत कुछ के लिए लाइफ़-ट्रेंड्स डैशबोर्ड, और आवाज़ से सवाल। मुफ़्त, 22 भाषाओं में, आत्म-चिंतन के लिए।",
  date: "2026-12-29",
  category: "Product",
  tags: ["Hindi", "हिन्दी", "ज्योतिष", "कुंडली", "वैदिक ज्योतिष", "KP", "राशिफल"],
  author: { name: "Imotara टीम", role: "Imotara Team" },
  readingTime: 6,
  coverEmoji: "🔮",
  coverImage: "/blog/videos/stars.jpg",
  language: "हिन्दी",
  languageCode: "hi",
  titleEn: "A free birth chart in Western, Vedic and KP astrology — side by side",
  descriptionEn:
    "Your stars in Imotara: your chart in three systems, today's sky in your houses, daily readings, a life-trends dashboard for career, money, love and more, and questions by voice. Free, in 22 languages, for reflection.",
  video: "stars",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function HindiContent() {
  return (
    <div lang="hi" className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        लोग सितारों की ओर असली सवालों के साथ आते हैं: आज का राशिफल, कुंडली,
        नौकरी बदलने का सही समय, परीक्षा और पढ़ाई, पैसा, प्रेम और रिश्ते। पर ज़्यादातर
        जगह सिर्फ़ एक पद्धति दिखती है, स्क्रीन कठिन शब्दों से भरी होती है, या कुछ
        काम का देखने से पहले ही पैसे माँगे जाते हैं।
      </p>
      <p>
        Imotara का <strong className="text-zinc-100">Your stars</strong> अलग तरह से
        बना है — और इसके मुख्य हिस्से मुफ़्त हैं।
      </p>

      <h2 className={h2}>तीन पद्धतियाँ, एक साथ</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">पश्चिमी</strong> — साफ़ राशि-चक्र, प्लेसिडस भावों के साथ</li>
        <li><strong className="text-zinc-200">वैदिक</strong> — पारंपरिक उत्तर भारतीय कुंडली, आपका लग्न, नक्षत्र और लाहिड़ी अयनांश</li>
        <li><strong className="text-zinc-200">KP (कृष्णमूर्ति पद्धति)</strong> — प्लेसिडस भाव-संधियों के साथ</li>
      </ul>
      <p>
        एक टैप में बदलें। आपकी वैदिक कुंडली आपकी अपनी लिपि में बनती है — हिन्दी,
        बांग्ला, तमिल और कई भाषाओं में — स्थानीय अंकों के साथ, वक्री, उच्च, नीच और
        स्वराशि ग्रहों के साफ़ निशानों के साथ, और एक सूची ताकि आप हमेशा समझें कि क्या
        देख रहे हैं।
      </p>

      <h2 className={h2}>शुरू करना आसान</h2>
      <p>
        जन्म तिथि, जन्म समय (सटीक, अंदाज़न, या "पता नहीं") और जन्म स्थान डालें —
        2,00,000 से ज़्यादा जगहों में से, या नक्शे पर चुनें, सैटेलाइट व्यू में भी।
        नाम और लिंग की ज़रूरत नहीं। जन्म समय नहीं पता? अपनी ज़िंदगी की दो से पाँच बड़ी
        घटनाएँ बताइए — घर बदलना, नई नौकरी, शादी, बच्चे का जन्म, पढ़ाई पूरी होना — और
        Imotara संभावित समय का अनुमान लगाता है, जिसे हमेशा साफ़ तौर पर अनुमान ही
        बताया जाता है।
      </p>

      <h2 className={h2}>आज का आकाश और आपका फल</h2>
      <p>
        "आज का आकाश" दिखाता है कि ग्रह अभी कहाँ हैं, आपके अपने भावों में — ताकि आप
        देख सकें कि आज का गोचर आपकी कुंडली को कैसे छूता है। आज, इस हफ़्ते और इस
        महीने का फल आपकी अपनी कुंडली से आता है, सामान्य राशिफल से नहीं — और कोई भी
        फल आप सुन भी सकते हैं।
      </p>

      <h2 className={h2}>लाइफ़ ट्रेंड्स — आपका अपना डैशबोर्ड</h2>
      <p>
        देखें कि ज़िंदगी के हिस्से कैसे चलते हैं — बारह महीने पीछे और बारह महीने आगे:
        करियर, पैसा, रिश्ते, प्रेम, पढ़ाई, घर-परिवार, और ऊर्जा व आराम के बारे में
        शरीर और सेहत की एक हल्की रेखा। किसी महीने पर टैप करें और कारण देखें — कोई
        गोचर, कोई दशा। इस महीने की झलक, आगे के सबसे मज़बूत महीने, और पिछले साल को
        देखकर जाँचें कि क्या वह आपकी ज़िंदगी से मेल खाता था। जिज्ञासुओं के लिए "पूरी
        गणना दिखाएँ" में ग्रह, राशि, भाव, अंश, नक्षत्र और वर्ग कुंडलियाँ हैं।
      </p>

      <h2 className={h2}>अपने सितारों से पूछिए — लिखकर या बोलकर</h2>
      <p>
        पूछिए "इस साल मेरा करियर कैसा रहेगा?" या "मेरी पढ़ाई का क्या?" Imotara आपकी
        अपनी कुंडली से, सरल शब्दों में, हल्की प्रवृत्तियों के रूप में जवाब देता है —
        वादों के रूप में नहीं — और आगे का एक कदम सुझाता है। हैंड्स-फ़्री आवाज़ में आप
        पूछते हैं, सुनते हैं, और माइक अपने आप फिर खुल जाता है। आपके सवाल-जवाब सहेजे
        रहते हैं, ताकि बाद में देख सकें।
      </p>

      <h2 className={h2}>22 भाषाएँ, हर स्क्रीन</h2>
      <p>
        Your stars Imotara की सभी 22 भाषाओं में चलता है, और बाकी ऐप से अलग भाषा भी
        चुन सकता है। मेन्यू से खोलें या{" "}
        <Link href="/stars" className={a}>imotara.com/stars</Link> पर जाएँ। वेब,
        iPhone और iPad पर, और Imotara ऐप के नए अपडेट के साथ Android फ़ोन, टैबलेट और
        Android TV पर भी। TV पर जन्म विवरण फ़ोन से कोड स्कैन करके डालें।
      </p>

      <h2 className={h2}>क्या मुफ़्त है</h2>
      <p>आपकी कुंडली, दैनिक फल, आज का आकाश और लाइफ़ ट्रेंड्स मुफ़्त हैं। सवाल आपके रोज़ के मुफ़्त जवाबों में से गिने जाते हैं।</p>

      <h2 className={h2}>Imotara में और भी</h2>
      <p>Your stars, Imotara का एक हिस्सा है — एक निजी साथी, आपकी असली भावनाओं के लिए:</p>
      <ul className={li}>
        <li>कभी भी बात करें — चैट से या हैंड्स-फ़्री आवाज़ में, 22 भाषाओं में — जब कोई फल किसी असली चिंता को छू जाए, तो उस पर बात कर सकते हैं</li>
        <li><Link href="/yoga" className={a}>योग, प्राणायाम और मुद्राएँ</Link> — मुफ़्त, चित्रों, सुरक्षा प्रश्नों और शांत मार्गदर्शक आवाज़ के साथ</li>
        <li>70 आत्म-चिंतन और ग्राउंडिंग अभ्यास, शांत जगहें और कई परंपराओं की कहानियाँ</li>
        <li>आपके मूड का इतिहास और रुझान, साप्ताहिक और मासिक पत्रों के साथ</li>
        <li>वेब, iPhone और iPad, Android फ़ोन और टैबलेट, और Android TV पर</li>
      </ul>

      <h2 className={h2}>ईमानदारी से बना</h2>
      <p className="text-zinc-400">
        ज्योतिष वैज्ञानिक रूप से सिद्ध नहीं है। Your stars आत्म-चिंतन के लिए है,
        भविष्यवाणी के लिए नहीं — कृपया इसे सेहत, पैसे या क़ानूनी फ़ैसलों के लिए कभी
        इस्तेमाल न करें। सेहत, मृत्यु, दुर्घटना या क़ानूनी मामलों के सवालों के जवाब
        नहीं दिए जाते। किसी पेशेवर ज्योतिषी से आमने-सामने बात करने के लिए{" "}
        <a href="mailto:social@imotara.com" className={a}>social@imotara.com</a>{" "}
        पर लिखें। Imotara थेरेपी नहीं है और संकट सेवा भी नहीं है।
      </p>
    </div>
  );
}

export default function Content({ lang }: { lang?: "en" } = {}) {
  if (lang === "en") return <EnglishBody />;
  return <HindiContent />;
}
