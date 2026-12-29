// src/content/blog/muft-yoga-pranayam-mudra.tsx
// 29 Dec 2026 (owner): Hindi version of the yoga post (free-yoga-pranayama-mudras).
// Same honesty limits; ?en=1 shows the English post body.
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-yoga-pranayama-mudras";

export const meta: BlogPost = {
  slug: "muft-yoga-pranayam-mudra",
  title: "मुफ़्त योग, प्राणायाम और मुद्राएँ — एक शांत आवाज़ के साथ",
  description:
    "योग जो इस बात से शुरू होता है कि आप अभी कैसा महसूस कर रहे हैं। 28 आसन, 10 प्राणायाम और 18 मुद्राएँ — हर एक के साथ चित्र, आसान चरण, किसे नहीं करना चाहिए, और मार्गदर्शन करती आवाज़। मुफ़्त, 22 भाषाओं में।",
  date: "2026-12-29",
  category: "Mindfulness",
  tags: ["Hindi", "हिन्दी", "योग", "प्राणायाम", "मुद्रा", "तनाव", "नींद"],
  author: { name: "Imotara टीम", role: "Imotara Team" },
  readingTime: 5,
  coverEmoji: "🧘",
  coverImage: "/blog/videos/yoga.jpg",
  language: "हिन्दी",
  languageCode: "hi",
  titleEn: "Free yoga, pranayama and mudras, with a calm voice to guide you",
  descriptionEn:
    "Gentle yoga that starts from how you feel. 28 postures, 10 breathing practices and 18 mudras, each with a picture, plain steps, who should not do it and a voice that guides you. Free, in 22 languages.",
  video: "yoga",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function HindiContent() {
  return (
    <div lang="hi" className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        हम सब जानते हैं कि कुछ मिनट का योग या धीमी साँसें मदद करती हैं। मुश्किल
        है शुरू करना। कौन-सा आसन? कितनी देर? मेरे घुटने, मेरे ब्लड प्रेशर, मेरी
        गर्भावस्था के साथ यह सुरक्षित है या नहीं? और हम एक और वीडियो स्क्रॉल करके
        आगे बढ़ जाते हैं।
      </p>
      <p>
        अब Imotara में है <strong className="text-zinc-100">योग, प्राणायाम और मुद्राएँ</strong> —
        और यह उसी बात से शुरू होता है जो आप हमेशा जानते हैं: आप अभी कैसा महसूस कर रहे हैं।
      </p>

      <h2 className={h2}>अपनी भावना से शुरू करें</h2>
      <p>
        जो परेशान कर रहा है उस पर टैप करें — तनाव, ज़्यादा सोचना, नींद न आना,
        घबराहट, थकान, उदासी, अकड़ी हुई पीठ, गर्दन और कंधों में खिंचाव — या अपने
        शब्दों में बोल दें। Imotara पहले कुछ आसान सुरक्षा प्रश्न पूछता है:
        गर्भावस्था, ब्लड प्रेशर या दिल, घुटने या कूल्हे की तकलीफ़, हाल की सर्जरी या
        चोट। इनमें से कुछ भी बताने पर यह सिर्फ़ हल्के अभ्यास सुझाता है।
      </p>

      <h2 className={h2}>पचास से ज़्यादा अभ्यास, उनके असली नामों के साथ</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">28 हल्के आसन</strong> — ताड़ासन, वृक्षासन, भुजंगासन, शवासन और भी</li>
        <li><strong className="text-zinc-200">10 प्राणायाम</strong> — अनुलोम-विलोम, भ्रामरी, उज्जायी और भी</li>
        <li><strong className="text-zinc-200">18 मुद्राएँ</strong> — ज्ञान, प्राण, पृथ्वी, अंजलि और भी</li>
      </ul>
      <p>
        हर अभ्यास का अपना चित्र, आसान लिखे हुए चरण, लोग इसे क्यों करते हैं — और
        उतना ही ज़रूरी — किसे इसे नहीं करना चाहिए।
      </p>

      <h2 className={h2}>एक शांत आवाज़ जो साथ चलती है और गिनती करती है</h2>
      <p>
        स्टार्ट दबाइए, और एक शांत आवाज़ हर चरण में आपका मार्गदर्शन करती है और
        आपकी साँसें गिनती है। रोकें, अगला चरण, या पूरा छोटा रूटीन — सब हैंड्स-फ़्री:
        बस सुनिए और साथ कीजिए। प्राणायाम में एक नरम गोला आपकी साँस के साथ बड़ा-छोटा
        होता है। पाँच खाली मिनट भी काफ़ी हैं — मीटिंग, परीक्षा या नींद से पहले।
      </p>

      <h2 className={h2}>मुद्राएँ — ईमानदारी के साथ</h2>
      <p>
        मुद्राएँ शांत होती हैं, लगभग कहीं भी की जा सकती हैं — ट्रेन में, डेस्क पर,
        सोने से पहले। Imotara दिखाता है कि हर उँगली कहाँ जाती है। योग परंपरा में
        माना जाता है कि हर मुद्रा कोई गुण लाती है, जैसे शांति या एकाग्रता — और
        Imotara साफ़ कहता है: यह पारंपरिक मान्यता है, इलाज नहीं।
      </p>

      <h2 className={h2}>आपकी भाषा में, हर स्क्रीन पर</h2>
      <p>
        स्क्रीन, चरण और मार्गदर्शन करती आवाज़ — सब Imotara की 22 भाषाओं में।
        ☰ मेन्यू में <em>Yoga &amp; mudras</em> खोलें, या सीधे{" "}
        <Link href="/yoga" className={a}>imotara.com/yoga</Link> पर जाएँ। यह वेब,
        iPhone और iPad पर चलता है, और Imotara ऐप के नए अपडेट के साथ Android फ़ोन,
        टैबलेट और Android TV पर भी। TV पर इसका अपना योग टैब है — बड़ी स्क्रीन पर
        अभ्यास करें, और रिमोट के माइक से बताएँ कि क्या परेशान कर रहा है।
      </p>

      <h2 className={h2}>पूरी तरह मुफ़्त</h2>
      <p>योग, प्राणायाम और मुद्राएँ पूरी तरह मुफ़्त हैं। योग के लिए कोई सब्सक्रिप्शन नहीं, कुछ अनलॉक नहीं करना।</p>

      <h2 className={h2}>Imotara में और भी</h2>
      <p>योग Imotara का एक हिस्सा है — एक निजी साथी, आपकी असली भावनाओं के लिए:</p>
      <ul className={li}>
        <li>कभी भी बात करें — चैट से, या हैंड्स-फ़्री आवाज़ में बातचीत से, 22 भाषाओं में</li>
        <li><Link href="/stars" className={a}>Your stars</Link> — मुफ़्त जन्म कुंडली, पश्चिमी, वैदिक और KP ज्योतिष में, लाइफ़-ट्रेंड्स डैशबोर्ड के साथ, आत्म-चिंतन के लिए</li>
        <li>70 आत्म-चिंतन और ग्राउंडिंग अभ्यास, शांत जगहें और कई परंपराओं की कहानियाँ</li>
        <li>आपके मूड का इतिहास और रुझान, साप्ताहिक और मासिक पत्रों के साथ</li>
        <li>वेब, iPhone और iPad, Android फ़ोन और टैबलेट, और Android TV पर</li>
      </ul>

      <h2 className={h2}>कृपया धीरे-धीरे अभ्यास करें</h2>
      <p className="text-zinc-400">
        दर्द, चक्कर या साँस फूलने पर रुक जाएँ। Imotara का योग चिकित्सा उपचार नहीं
        है। किसी गंभीर स्वास्थ्य समस्या में प्रशिक्षित योग शिक्षक के साथ अभ्यास
        करना हमेशा बेहतर है — किसी से जुड़ने के लिए{" "}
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
