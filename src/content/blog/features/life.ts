// src/content/blog/features/life.ts — Mood timeline (2 posts), Family calls (1), TV (1), 5 languages each.
// Facts (02 Jan 2027): /history "Emotion History" — "This week", "Mostly {emotion}", "Intensity easing ↓ /
// rising ↑ / Steady week", vs last week; the free plan shows the last days of history, Plus = unlimited
// history, export and deeper trends + the monthly story. /feel "How are you feeling?" — Joyful, Calm, Sad,
// Anxious, Stressed, Angry, Lonely, Surprised + optional note + day streak. /grow "Daily reflection" —
// "Today's prompt", tailored to how you have been feeling, "See a different prompt".
// Family calls (Connect): link by a short code, chat / talk / video from one shared balance, paid by the
// minute (NO prices here), under 18 needs a guardian's consent, Connect is off until "Show Connect" in
// Settings. Human companions are NOT therapists — we do not describe them here at all.
// TV: Android / Google TV, talk with the remote's microphone, Yoga / Stars / Stories tabs, sign in by
// scanning a QR code with the phone (imotara.com/tv).
import type { FeatureTopic } from "./types";

const DATE = "2027-01-02";

export const moodTimeline: FeatureTopic = {
  key: "mood-timeline",
  emoji: "📈",
  category: "Product",
  readingTime: 3,
  date: DATE,
  href: "/history",
  text: {
    en: {
      slug: "how-your-week-really-went-mood-timeline",
      title: "How your week really went, not how you remember it",
      description:
        "Memory is unfair: one bad evening can colour a whole week. Imotara's Emotion History shows how your conversations actually felt, day by day, and whether the week is easing or getting heavier.",
      tags: ["Mood tracking", "Emotion history", "Self-awareness", "Patterns"],
      body: [
        {
          p: [
            "Ask someone on a Sunday how their week was, and they will often describe Thursday night. Our memory holds on to the hardest moment and forgets the quiet, ordinary days around it.",
            "Imotara's **History** keeps a fairer record.",
          ],
        },
        {
          h: "A timeline of how things felt",
          p: [
            "Every conversation leaves a small mark on a timeline: the main feeling and how strong it was. You never have to fill in a chart. You just talk, and the picture builds itself.",
          ],
        },
        { shot: true },
        {
          h: "This week, at a glance",
          list: [
            "**Mostly calm**, **mostly anxious**: the feeling that came up most",
            "**Intensity easing ↓**, **rising ↑** or **steady week**",
            "More or fewer hard moments than **last week**",
          ],
          p: [
            "Seeing \"intensity easing\" after a hard month can be a quiet kind of proof that you are getting through it.",
          ],
        },
        {
          h: "Deeper, with Imotara Plus",
          p: [
            "The free plan shows your recent history. **Imotara Plus** keeps all of it, lets you export it, and adds deeper trends and a written story of your month.",
          ],
        },
      ],
      shotCaption: "Emotion History in Imotara: how your conversations felt over time",
      note: "The timeline is a mirror for you, not a diagnosis. It is kept in your browser or on your phone, and backed up only if you choose.",
    },
    hi: {
      slug: "aapka-hafta-sach-mein-kaisa-raha",
      title: "आपका हफ़्ता सच में कैसा रहा — वैसा नहीं, जैसा याद है",
      description:
        "याद अक्सर नाइंसाफ़ी करती है: एक बुरी शाम पूरे हफ़्ते का रंग बदल देती है। Imotara का \"भावनाओं का इतिहास\" दिखाता है कि आपकी बातचीत दिन-ब-दिन सच में कैसी रही, और हफ़्ता हल्का हो रहा है या भारी।",
      tags: ["Hindi", "हिन्दी", "मूड", "भावनाओं का इतिहास", "पैटर्न"],
      body: [
        {
          p: [
            "रविवार को किसी से पूछिए कि हफ़्ता कैसा रहा, तो वह अक्सर गुरुवार की रात के बारे में बताएगा। हमारी याद सबसे मुश्किल पल पकड़ लेती है और उसके आसपास के शांत, आम दिन भूल जाती है।",
            "Imotara का **इतिहास** ज़्यादा इंसाफ़ वाला हिसाब रखता है।",
          ],
        },
        {
          h: "कैसा महसूस हुआ, उसकी टाइमलाइन",
          p: [
            "हर बातचीत टाइमलाइन पर एक छोटा निशान छोड़ती है: मुख्य भावना और वह कितनी तेज़ थी। आपको कोई चार्ट भरने की ज़रूरत नहीं। आप बस बात करते हैं, और तस्वीर अपने आप बनती है।",
          ],
        },
        { shot: true },
        {
          h: "इस हफ़्ते, एक नज़र में",
          list: [
            "**ज़्यादातर शांत**, **ज़्यादातर चिंतित**: जो भावना सबसे ज़्यादा आई",
            "**तीव्रता घट रही है ↓**, **बढ़ रही है ↑** या **स्थिर हफ़्ता**",
            "**पिछले हफ़्ते** से ज़्यादा या कम मुश्किल पल",
          ],
          p: [
            "मुश्किल महीने के बाद \"तीव्रता घट रही है\" देखना एक चुपचाप सबूत हो सकता है कि आप इससे निकल रहे हैं।",
          ],
        },
        {
          h: "और गहराई से, Imotara Plus के साथ",
          p: [
            "मुफ़्त प्लान हाल का इतिहास दिखाता है। **Imotara Plus** पूरा इतिहास रखता है, उसे डाउनलोड करने देता है, और गहरे रुझान व आपके महीने की एक लिखी कहानी जोड़ता है।",
          ],
        },
      ],
      shotCaption: "Imotara में भावनाओं का इतिहास: समय के साथ आपकी बातचीत कैसी रही",
      note: "टाइमलाइन आपके लिए एक आईना है, कोई निदान नहीं। यह आपके ब्राउज़र या फ़ोन में रहती है, और बैकअप तभी होता है जब आप चुनें।",
    },
    bn: {
      slug: "apnar-soptaho-asole-kemon-gelo",
      title: "আপনার সপ্তাহটা আসলে কেমন গেল — যেমন মনে আছে তেমন নয়",
      description:
        "স্মৃতি প্রায়ই অবিচার করে: একটা খারাপ সন্ধ্যা পুরো সপ্তাহের রং বদলে দেয়। Imotara-র \"অনুভূতির ইতিহাস\" দেখায় আপনার কথাবার্তা দিনে দিনে আসলে কেমন ছিল, আর সপ্তাহটা হালকা হচ্ছে না ভারী।",
      tags: ["Bengali", "বাংলা", "মুড", "অনুভূতির ইতিহাস", "প্যাটার্ন"],
      body: [
        {
          p: [
            "রবিবার কাউকে জিজ্ঞেস করুন সপ্তাহটা কেমন গেল, প্রায়ই সে বৃহস্পতিবার রাতের কথা বলবে। আমাদের স্মৃতি সবচেয়ে কঠিন মুহূর্তটা ধরে রাখে, আর তার চারপাশের শান্ত, সাধারণ দিনগুলো ভুলে যায়।",
            "Imotara-র **ইতিহাস** আরও ন্যায্য হিসেব রাখে।",
          ],
        },
        {
          h: "কেমন লেগেছিল, তার টাইমলাইন",
          p: [
            "প্রতিটি কথোপকথন টাইমলাইনে একটা ছোট চিহ্ন রেখে যায়: মূল অনুভূতি, আর সেটা কতটা তীব্র ছিল। কোনো চার্ট ভরতে হয় না। আপনি শুধু কথা বলেন, ছবিটা নিজেই তৈরি হয়।",
          ],
        },
        { shot: true },
        {
          h: "এই সপ্তাহ, এক নজরে",
          list: [
            "**বেশিরভাগ শান্ত**, **বেশিরভাগ উদ্বিগ্ন**: যে অনুভূতি সবচেয়ে বেশি এসেছে",
            "**তীব্রতা কমছে ↓**, **বাড়ছে ↑** বা **স্থির সপ্তাহ**",
            "**গত সপ্তাহের** চেয়ে বেশি না কম কঠিন মুহূর্ত",
          ],
          p: [
            "একটা কঠিন মাসের পরে \"তীব্রতা কমছে\" দেখা হতে পারে এক নিঃশব্দ প্রমাণ যে আপনি পেরিয়ে আসছেন।",
          ],
        },
        {
          h: "আরও গভীরে, Imotara Plus-এ",
          p: [
            "বিনামূল্যের প্ল্যানে সাম্প্রতিক ইতিহাস দেখা যায়। **Imotara Plus** পুরো ইতিহাস রাখে, ডাউনলোড করতে দেয়, আর যোগ করে গভীর প্রবণতা আর আপনার মাসের একটা লেখা গল্প।",
          ],
        },
      ],
      shotCaption: "Imotara-য় অনুভূতির ইতিহাস: সময়ের সঙ্গে আপনার কথাবার্তা কেমন ছিল",
      note: "টাইমলাইন আপনার জন্য একটা আয়না, কোনো রোগনির্ণয় নয়। এটা থাকে আপনার ব্রাউজার বা ফোনে, আর ব্যাকআপ হয় শুধু আপনি চাইলে।",
    },
    es: {
      slug: "como-fue-de-verdad-tu-semana",
      title: "Cómo fue de verdad tu semana, no cómo la recuerdas",
      description:
        "La memoria es injusta: una mala tarde puede teñir toda una semana. El Historial de emociones de Imotara muestra cómo se sintieron de verdad tus conversaciones, día a día, y si la semana se está aliviando o pesa más.",
      tags: ["Español", "Estado de ánimo", "Historial de emociones", "Patrones"],
      body: [
        {
          p: [
            "Pregunta a alguien un domingo cómo fue su semana y muchas veces te contará la noche del jueves. La memoria se queda con el momento más duro y olvida los días tranquilos y corrientes de alrededor.",
            "El **Historial** de Imotara lleva una cuenta más justa.",
          ],
        },
        {
          h: "Una línea del tiempo de cómo se sintió",
          p: [
            "Cada conversación deja una pequeña marca en una línea del tiempo: el sentimiento principal y su intensidad. Nunca tienes que rellenar una tabla. Solo hablas, y la imagen se forma sola.",
          ],
        },
        { shot: true },
        {
          h: "Esta semana, de un vistazo",
          list: [
            "**Sobre todo calma**, **sobre todo ansiedad**: el sentimiento que más apareció",
            "**La intensidad baja ↓**, **sube ↑** o **semana estable**",
            "Más o menos momentos difíciles que **la semana pasada**",
          ],
          p: [
            "Ver \"la intensidad baja\" después de un mes difícil puede ser una prueba callada de que lo estás superando.",
          ],
        },
        {
          h: "Más a fondo, con Imotara Plus",
          p: [
            "El plan gratuito muestra tu historial reciente. **Imotara Plus** lo guarda todo, te deja exportarlo y añade tendencias más profundas y una historia escrita de tu mes.",
          ],
        },
      ],
      shotCaption: "El Historial de emociones de Imotara: cómo se sintieron tus conversaciones con el tiempo",
      note: "La línea del tiempo es un espejo para ti, no un diagnóstico. Se guarda en tu navegador o en tu teléfono, y solo se copia si tú lo eliges.",
    },
    ar: {
      slug: "kayfa-kana-usbuuk-haqqan",
      title: "كيف كان أسبوعك حقًا، لا كما تتذكّره",
      description:
        "الذاكرة ظالمة: أمسية سيئة واحدة قد تلوّن أسبوعًا كاملًا. يعرض \"سجل المشاعر\" في إيموتارا كيف كانت محادثاتك حقًا، يومًا بيوم، وهل يخفّ الأسبوع أم يثقل.",
      tags: ["العربية", "المزاج", "سجل المشاعر", "أنماط"],
      body: [
        {
          p: [
            "اسأل أحدهم يوم الأحد عن أسبوعه، وكثيرًا ما سيحدّثك عن ليلة الخميس. تتمسّك الذاكرة باللحظة الأصعب وتنسى الأيام الهادئة العادية حولها.",
            "يحتفظ **السجل** في إيموتارا بحساب أكثر إنصافًا.",
          ],
        },
        {
          h: "خط زمني لما شعرت به",
          p: [
            "تترك كل محادثة علامة صغيرة على خط زمني: الشعور الأساسي ومدى شدّته. لا تحتاج أبدًا إلى ملء جدول. أنت تتحدّث فقط، والصورة تتكوّن وحدها.",
          ],
        },
        { shot: true },
        {
          h: "هذا الأسبوع، بنظرة واحدة",
          list: [
            "**غالبًا هدوء**، **غالبًا قلق**: الشعور الذي ظهر أكثر من غيره",
            "**الشدة تخفّ ↓**، **تزداد ↑** أو **أسبوع مستقر**",
            "لحظات صعبة أكثر أو أقل من **الأسبوع الماضي**",
          ],
          p: [
            "أن ترى \"الشدة تخفّ\" بعد شهر صعب قد يكون دليلًا هادئًا على أنك تعبر هذه المرحلة.",
          ],
        },
        {
          h: "بعمق أكبر، مع Imotara Plus",
          p: [
            "تعرض الخطة المجانية سجلّك الأخير. أما **Imotara Plus** فيحتفظ به كاملًا، ويتيح لك تصديره، ويضيف اتجاهات أعمق وقصة مكتوبة عن شهرك.",
          ],
        },
      ],
      shotCaption: "سجل المشاعر في إيموتارا: كيف كانت محادثاتك مع مرور الوقت",
      note: "الخط الزمني مرآة لك، وليس تشخيصًا. يُحفظ في متصفحك أو على هاتفك، ولا يُنسخ احتياطيًا إلا إذا اخترت ذلك.",
    },
  },
};

export const moodCheckIn: FeatureTopic = {
  key: "mood-checkin",
  emoji: "🌤️",
  category: "Mindfulness",
  readingTime: 3,
  date: DATE,
  href: "/feel",
  text: {
    en: {
      slug: "a-ten-second-check-in-and-a-daily-reflection",
      title: "A ten-second check-in, and one good question a day",
      description:
        "Tap how you feel in \"How I feel\", add a line if you like, and move on. When you have a few more minutes, \"Daily reflection\" gives you one journal prompt shaped by how you have been feeling.",
      tags: ["Check-in", "Journaling", "Mood", "Reflection", "Habits"],
      body: [
        {
          p: [
            "Not every day needs a long conversation. Some days you only want to notice how you are, and carry on.",
            "Imotara has two small tools for that.",
          ],
        },
        {
          h: "How I feel: ten seconds",
          list: [
            "Tap one of eight moods: **Joyful, Calm, Sad, Anxious, Stressed, Angry, Lonely** or **Surprised**",
            "Add a short note if you want: \"What's on your mind right now…\"",
            "Press **Log check-in**. Done",
          ],
          p: [
            "A small streak counts the days in a row you have checked in, without any pressure.",
          ],
        },
        { shot: true },
        {
          h: "Daily reflection: one good question",
          p: [
            "When you have a few minutes, open **Daily reflection**. It gives you **today's prompt**, one question chosen for how you have been feeling lately, such as \"What would you want your future self to remember about today?\" Not the right question today? Tap **See a different prompt**.",
          ],
        },
        {
          h: "Small and regular beats big and rare",
          p: [
            "Many people find that noticing their mood for a few seconds every day helps more than a long look back once a month. Both tools feed the same timeline in History.",
          ],
        },
      ],
      shotCaption: "\"How are you feeling?\" in Imotara: tap a mood and log it",
      note: "Check-ins and reflections are free. They are kept in your browser or on your phone, and backed up only if you choose.",
    },
    hi: {
      slug: "das-second-ka-check-in-aur-roz-ka-chintan",
      title: "दस सेकंड का चेक-इन, और रोज़ एक अच्छा सवाल",
      description:
        "\"मेरा मन कैसा है\" में अपनी भावना पर टैप करें, चाहें तो एक पंक्ति जोड़ें, और आगे बढ़ें। कुछ मिनट हों, तो \"रोज़ का चिंतन\" आपकी हाल की भावनाओं के हिसाब से डायरी का एक सवाल देता है।",
      tags: ["Hindi", "हिन्दी", "चेक-इन", "डायरी", "मूड", "चिंतन"],
      body: [
        {
          p: [
            "हर दिन लंबी बातचीत की ज़रूरत नहीं होती। कुछ दिन आप बस यह देखना चाहते हैं कि आप कैसे हैं, और आगे बढ़ जाना।",
            "इसके लिए Imotara में दो छोटे साधन हैं।",
          ],
        },
        {
          h: "मेरा मन कैसा है: दस सेकंड",
          list: [
            "आठ में से एक मूड पर टैप करें: **खुश, शांत, उदास, चिंतित, तनाव में, गुस्सा, अकेलापन** या **हैरान**",
            "चाहें तो एक छोटा नोट जोड़ें",
            "**चेक-इन दर्ज करें** दबाएँ। हो गया",
          ],
          p: [
            "एक छोटी गिनती बताती है कि आपने लगातार कितने दिन चेक-इन किया — बिना किसी दबाव के।",
          ],
        },
        { shot: true },
        {
          h: "रोज़ का चिंतन: एक अच्छा सवाल",
          p: [
            "जब कुछ मिनट हों, **रोज़ का चिंतन** खोलें। यह आपको **आज का सवाल** देता है — हाल में आप जैसा महसूस कर रहे हैं, उसके लिए चुना गया एक सवाल, जैसे \"आज के बारे में आप भविष्य के अपने आप को क्या याद दिलाना चाहेंगे?\" आज वह सवाल ठीक न लगे, तो दूसरा सवाल ले सकते हैं।",
          ],
        },
        {
          h: "छोटा और नियमित, बड़े और कभी-कभार से बेहतर",
          p: [
            "बहुत लोगों को लगता है कि रोज़ कुछ सेकंड अपना मूड देखना, महीने में एक बार लंबा पीछे देखने से ज़्यादा मदद करता है। दोनों साधन \"इतिहास\" की उसी टाइमलाइन में जुड़ते हैं।",
          ],
        },
      ],
      shotCaption: "Imotara में \"आप कैसा महसूस कर रहे हैं?\": मूड पर टैप करें और दर्ज करें",
      note: "चेक-इन और चिंतन मुफ़्त हैं। ये आपके ब्राउज़र या फ़ोन में रहते हैं, और बैकअप तभी होता है जब आप चुनें।",
    },
    bn: {
      slug: "dosh-second-er-check-in-ar-rojer-bhabna",
      title: "দশ সেকেন্ডের চেক-ইন, আর রোজ একটা ভালো প্রশ্ন",
      description:
        "\"আমি কেমন আছি\"-তে নিজের অনুভূতিতে টিপুন, চাইলে এক লাইন লিখুন, তারপর এগিয়ে যান। কয়েক মিনিট সময় থাকলে \"রোজের ভাবনা\" আপনার সাম্প্রতিক অনুভূতি বুঝে ডায়েরির একটা প্রশ্ন দেয়।",
      tags: ["Bengali", "বাংলা", "চেক-ইন", "ডায়েরি", "মুড", "আত্মচিন্তা"],
      body: [
        {
          p: [
            "প্রতিদিন লম্বা কথোপকথনের দরকার হয় না। কোনো কোনো দিন শুধু একবার খেয়াল করতে ইচ্ছে করে আপনি কেমন আছেন, তারপর নিজের কাজে ফেরা।",
            "তার জন্য Imotara-তে আছে দুটো ছোট জিনিস।",
          ],
        },
        {
          h: "আমি কেমন আছি: দশ সেকেন্ড",
          list: [
            "আটটা মুডের একটায় টিপুন: **আনন্দিত, শান্ত, মন খারাপ, উদ্বিগ্ন, চাপে, রাগ, একা** বা **অবাক**",
            "চাইলে একটা ছোট নোট লিখুন",
            "**চেক-ইন রাখো** টিপুন। ব্যস",
          ],
          p: [
            "একটা ছোট গোনা দেখায় পরপর কতদিন চেক-ইন করেছেন — কোনো চাপ ছাড়াই।",
          ],
        },
        { shot: true },
        {
          h: "রোজের ভাবনা: একটা ভালো প্রশ্ন",
          p: [
            "কয়েক মিনিট সময় থাকলে **রোজের ভাবনা** খুলুন। সেখানে পাবেন **আজকের প্রশ্ন** — ইদানীং আপনি যেমন বোধ করছেন, তার জন্য বাছা একটা প্রশ্ন, যেমন \"আজকের দিনটার কোন কথা ভবিষ্যতের নিজেকে মনে রাখাতে চান?\" আজ প্রশ্নটা না মানালে, অন্য একটা প্রশ্ন নিতে পারেন।",
          ],
        },
        {
          h: "ছোট আর নিয়মিত, বড় আর কালেভদ্রের চেয়ে ভালো",
          p: [
            "অনেকে দেখেন, রোজ কয়েক সেকেন্ড নিজের মুড খেয়াল করা মাসে একবার লম্বা ফিরে দেখার চেয়ে বেশি কাজে দেয়। দুটোই \"ইতিহাস\"-এর একই টাইমলাইনে জমা হয়।",
          ],
        },
      ],
      shotCaption: "Imotara-য় \"তুমি এখন কেমন বোধ করছ?\": মুডে টিপুন আর রেখে দিন",
      note: "চেক-ইন আর রোজের ভাবনা বিনামূল্যে। এগুলো থাকে আপনার ব্রাউজার বা ফোনে, আর ব্যাকআপ হয় শুধু আপনি চাইলে।",
    },
    es: {
      slug: "un-registro-de-diez-segundos-y-una-reflexion-diaria",
      title: "Un registro de diez segundos, y una buena pregunta al día",
      description:
        "Toca cómo te sientes en \"Cómo me siento\", añade una línea si quieres y sigue con tu día. Cuando tengas unos minutos más, \"Reflexión diaria\" te da una pregunta para tu diario pensada para cómo te has sentido.",
      tags: ["Español", "Registro", "Diario", "Estado de ánimo", "Reflexión"],
      body: [
        {
          p: [
            "No todos los días necesitan una conversación larga. Algunos días solo quieres fijarte en cómo estás y seguir.",
            "Imotara tiene dos herramientas pequeñas para eso.",
          ],
        },
        {
          h: "Cómo me siento: diez segundos",
          list: [
            "Toca uno de ocho estados: **Alegría, Calma, Tristeza, Ansiedad, Estrés, Enojo, Soledad** o **Sorpresa**",
            "Añade una nota corta si quieres",
            "Pulsa **Registrar**. Listo",
          ],
          p: [
            "Una pequeña racha cuenta los días seguidos que te has registrado, sin ninguna presión.",
          ],
        },
        { shot: true },
        {
          h: "Reflexión diaria: una buena pregunta",
          p: [
            "Cuando tengas unos minutos, abre **Reflexión diaria**. Te da **la pregunta de hoy**, elegida para cómo te has sentido últimamente, como \"¿Qué te gustaría que tu yo del futuro recordara de hoy?\" ¿No es la pregunta de hoy? Puedes pedir otra.",
          ],
        },
        {
          h: "Poco y a menudo, mejor que mucho y rara vez",
          p: [
            "Mucha gente descubre que fijarse unos segundos cada día en su ánimo ayuda más que una larga mirada atrás una vez al mes. Las dos herramientas alimentan la misma línea del tiempo del Historial.",
          ],
        },
      ],
      shotCaption: "\"¿Cómo te sientes?\" en Imotara: toca un estado y regístralo",
      note: "Los registros y las reflexiones son gratis. Se guardan en tu navegador o en tu teléfono, y solo se copian si tú lo eliges.",
    },
    ar: {
      slug: "tasjil-fi-ashr-thawan-wa-taammul-yawmi",
      title: "تسجيل في عشر ثوانٍ، وسؤال جيد واحد كل يوم",
      description:
        "اضغط ما تشعر به في \"كيف أشعر\"، وأضف سطرًا إن شئت، ثم تابع يومك. وحين يكون لديك بضع دقائق، يعطيك \"تأمل يومي\" سؤالًا واحدًا لدفتر يومياتك يناسب ما شعرت به مؤخرًا.",
      tags: ["العربية", "تسجيل الحالة", "يوميات", "المزاج", "تأمل"],
      body: [
        {
          p: [
            "ليس كل يوم بحاجة إلى محادثة طويلة. في بعض الأيام تريد فقط أن تلاحظ كيف حالك، ثم تمضي.",
            "في إيموتارا أداتان صغيرتان لذلك.",
          ],
        },
        {
          h: "كيف أشعر: عشر ثوانٍ",
          list: [
            "اضغط واحدة من ثماني حالات: **فرح، هدوء، حزن، قلق، توتر، غضب، وحدة** أو **دهشة**",
            "أضف ملاحظة قصيرة إن شئت",
            "اضغط **سجّل الحالة**. انتهى",
          ],
          p: [
            "ويعدّ عدّاد صغير الأيام المتتالية التي سجّلت فيها حالتك، دون أي ضغط.",
          ],
        },
        { shot: true },
        {
          h: "تأمل يومي: سؤال جيد واحد",
          p: [
            "حين يكون لديك بضع دقائق، افتح **تأمل يومي**. يعطيك **سؤال اليوم**، مختارًا لما شعرت به مؤخرًا، مثل \"ماذا تريد أن تتذكّر نفسك في المستقبل عن اليوم؟\" ألا يناسبك السؤال اليوم؟ يمكنك طلب سؤال آخر.",
          ],
        },
        {
          h: "القليل المنتظم أفضل من الكثير النادر",
          p: [
            "يجد كثيرون أن ملاحظة المزاج لبضع ثوانٍ كل يوم تفيد أكثر من نظرة طويلة إلى الوراء مرة في الشهر. والأداتان تغذّيان الخط الزمني نفسه في السجل.",
          ],
        },
      ],
      shotCaption: "\"كيف تشعر الآن؟\" في إيموتارا: اضغط حالة وسجّلها",
      note: "تسجيل الحالة والتأمل مجانيان. يُحفظان في متصفحك أو على هاتفك، ولا يُنسخان احتياطيًا إلا إذا اخترت ذلك.",
    },
  },
};

export const familyCalls: FeatureTopic = {
  key: "family-calls",
  emoji: "👵",
  category: "Product",
  readingTime: 4,
  date: DATE,
  href: "/connect",
  text: {
    en: {
      slug: "family-calls-with-parents-and-grandparents",
      title: "Family calls: chat, talk or video with a parent or grandparent far away",
      description:
        "With Imotara Connect, a son, daughter or grandchild links with a parent or grandparent by a short code. Then you can chat, talk or video-call from one shared balance, paid by the minute.",
      tags: ["Family", "Elders", "Video call", "Grandparents", "Connect"],
      body: [
        {
          p: [
            "Many families now live in different cities, or different countries. A grandmother in Kolkata, a grandson in Pune, a daughter in Dubai. The love is there; what is missing is an easy, regular way to be together.",
            "**Family calls** in Imotara Connect are made for that.",
          ],
        },
        {
          h: "How you link",
          list: [
            "Turn on **Show Connect** in Imotara's Settings",
            "Open **Connect**, then **Family**. Each of you has an 8-character **connection code**",
            "Add the other person by their code or email; they tap **Accept**",
            "Our team checks each new family link before the first call",
          ],
        },
        { shot: true },
        {
          h: "Chat, talk or video",
          p: [
            "Once linked, you can send messages, have a voice call or a video call, right inside Imotara, on the web, a phone or a tablet. An older parent does not need another app or another password.",
          ],
        },
        {
          h: "One shared balance",
          p: [
            "Calls are paid by the minute from **one shared family balance**, and nothing is charged unless the other person answers. Anyone in the family can add to it, so a grandchild abroad can keep it topped up for the grandparents at home.",
          ],
        },
        {
          h: "For younger family members",
          p: [
            "Anyone under 18 needs a parent's or guardian's consent to use family calls.",
          ],
        },
      ],
      shotCaption: "How family calls work: link with a code, then chat, talk or video",
      note: "Family calls are for staying close. They do not replace medical care, a carer or in-person visits. Questions about the family balance or payments: info@imotara.com.",
    },
    hi: {
      slug: "mata-pita-aur-dada-dadi-se-family-call",
      title: "फ़ैमिली कॉल: दूर रहने वाले माता-पिता या दादा-दादी से चैट, बात या वीडियो",
      description:
        "Imotara Connect में बेटा, बेटी या पोता-पोती एक छोटे कोड से माता-पिता या दादा-दादी से जुड़ते हैं। फिर एक साझा बैलेंस से चैट, बात या वीडियो कॉल — मिनट के हिसाब से।",
      tags: ["Hindi", "हिन्दी", "परिवार", "बुज़ुर्ग", "वीडियो कॉल", "Connect"],
      body: [
        {
          p: [
            "आज बहुत से परिवार अलग-अलग शहरों या देशों में रहते हैं। दादी कोलकाता में, पोता पुणे में, बेटी दुबई में। प्यार तो है; कमी है साथ होने के एक आसान, नियमित तरीके की।",
            "Imotara Connect की **फ़ैमिली कॉल** इसी के लिए है।",
          ],
        },
        {
          h: "कैसे जुड़ें",
          list: [
            "Imotara की सेटिंग्स में **कनेक्ट दिखाएँ** चालू करें",
            "**कनेक्ट** खोलें, फिर **Family**। आप दोनों का अपना 8 अक्षरों का **कनेक्शन कोड** होता है",
            "दूसरे को उनके कोड या ईमेल से जोड़ें; वे **Accept** दबाएँ",
            "पहली कॉल से पहले हमारी टीम हर नए पारिवारिक जुड़ाव की जाँच करती है",
          ],
        },
        { shot: true },
        {
          h: "चैट, बात या वीडियो",
          p: [
            "जुड़ने के बाद आप Imotara के अंदर ही संदेश भेज सकते हैं, आवाज़ वाली या वीडियो कॉल कर सकते हैं — वेब, फ़ोन या टैबलेट पर। बुज़ुर्ग माता-पिता को कोई और ऐप या पासवर्ड नहीं चाहिए।",
          ],
        },
        {
          h: "एक साझा बैलेंस",
          p: [
            "कॉल का भुगतान मिनट के हिसाब से **एक साझा फ़ैमिली बैलेंस** से होता है। परिवार का कोई भी उसमें पैसे जोड़ सकता है, ताकि विदेश में रहने वाला पोता घर पर दादा-दादी के लिए उसे भरा रख सके।",
          ],
        },
        {
          h: "छोटे सदस्यों के लिए",
          p: [
            "18 साल से कम उम्र के किसी को भी फ़ैमिली कॉल के लिए माता-पिता या अभिभावक की सहमति चाहिए।",
          ],
        },
      ],
      shotCaption: "फ़ैमिली कॉल कैसे काम करती है: कोड से जुड़ें, फिर चैट, बात या वीडियो",
      note: "फ़ैमिली कॉल क़रीब रहने के लिए हैं। ये इलाज, देखभाल करने वाले या मिलने आने की जगह नहीं लेतीं। फ़ैमिली बैलेंस या भुगतान के सवाल: info@imotara.com।", // payments contact (info@ rule)
    },
    bn: {
      slug: "baba-ma-ar-dadu-didar-songe-family-call",
      title: "ফ্যামিলি কল: দূরে থাকা বাবা-মা বা দাদু-দিদার সঙ্গে চ্যাট, কথা বা ভিডিও",
      description:
        "Imotara Connect-এ ছেলে, মেয়ে বা নাতি-নাতনি একটা ছোট কোড দিয়ে বাবা-মা বা দাদু-দিদার সঙ্গে যুক্ত হন। তারপর একটা যৌথ ব্যালান্স থেকে চ্যাট, কথা বা ভিডিও কল — মিনিট হিসেবে।",
      tags: ["Bengali", "বাংলা", "পরিবার", "বয়স্ক", "ভিডিও কল", "Connect"],
      body: [
        {
          p: [
            "এখন অনেক পরিবার আলাদা শহরে, আলাদা দেশে থাকে। দিদা কলকাতায়, নাতি পুনেতে, মেয়ে দুবাইয়ে। ভালোবাসা আছে; যা নেই তা হলো একসঙ্গে থাকার একটা সহজ, নিয়মিত উপায়।",
            "Imotara Connect-এর **ফ্যামিলি কল** তার জন্যই।",
          ],
        },
        {
          h: "কীভাবে যুক্ত হবেন",
          list: [
            "Imotara-র সেটিংসে **কানেক্ট দেখাও** চালু করুন",
            "**কানেক্ট** খুলুন, তারপর **Family**। আপনাদের প্রত্যেকের নিজের ৮ অক্ষরের **কানেকশন কোড** আছে",
            "অন্যজনকে তাঁর কোড বা ইমেল দিয়ে যোগ করুন; তিনি **Accept** টিপবেন",
            "প্রথম কলের আগে আমাদের টিম প্রতিটি নতুন পারিবারিক যোগ যাচাই করে",
          ],
        },
        { shot: true },
        {
          h: "চ্যাট, কথা বা ভিডিও",
          p: [
            "যুক্ত হওয়ার পরে Imotara-র ভেতরেই মেসেজ পাঠাতে পারেন, ভয়েস কল বা ভিডিও কল করতে পারেন — ওয়েবে, ফোনে বা ট্যাবলেটে। বয়স্ক বাবা-মায়ের আর কোনো অ্যাপ বা পাসওয়ার্ড লাগে না।",
          ],
        },
        {
          h: "একটা যৌথ ব্যালান্স",
          p: [
            "কলের খরচ মিনিট হিসেবে কাটে **একটা যৌথ ফ্যামিলি ব্যালান্স** থেকে। পরিবারের যে কেউ তাতে টাকা যোগ করতে পারেন, যাতে বিদেশে থাকা নাতি বাড়ির দাদু-দিদার জন্য সেটা ভরে রাখতে পারে।",
          ],
        },
        {
          h: "ছোটদের জন্য",
          p: [
            "১৮ বছরের কম বয়সী যে কারও ফ্যামিলি কলের জন্য বাবা-মা বা অভিভাবকের সম্মতি লাগে।",
          ],
        },
      ],
      shotCaption: "ফ্যামিলি কল কীভাবে চলে: কোড দিয়ে যুক্ত হন, তারপর চ্যাট, কথা বা ভিডিও",
      note: "ফ্যামিলি কল কাছে থাকার জন্য। এটা চিকিৎসা, দেখাশোনার মানুষ বা সামনাসামনি দেখা করার বিকল্প নয়। ফ্যামিলি ব্যালান্স বা পেমেন্ট নিয়ে প্রশ্ন: info@imotara.com।", // payments contact (info@ rule)
    },
    es: {
      slug: "llamadas-en-familia-con-padres-y-abuelos",
      title: "Llamadas en familia: chatea, habla o haz videollamada con unos padres o abuelos que viven lejos",
      description:
        "Con Imotara Connect, un hijo, una hija o un nieto se vincula con sus padres o abuelos mediante un código corto. Después podéis chatear, hablar o haceros videollamadas con un saldo compartido, pagado por minuto.",
      tags: ["Español", "Familia", "Mayores", "Videollamada", "Abuelos", "Connect"],
      body: [
        {
          p: [
            "Muchas familias viven hoy en ciudades o países distintos. Una abuela en Sevilla, un nieto en Berlín, una hija en Buenos Aires. El cariño está; lo que falta es una forma fácil y regular de estar juntos.",
            "Las **llamadas en familia** de Imotara Connect están pensadas para eso.",
          ],
        },
        {
          h: "Cómo os vinculáis",
          list: [
            "Activa **Mostrar Connect** en los Ajustes de Imotara",
            "Abre **Connect** y luego **Family**. Cada uno tiene un **código de conexión** de 8 caracteres",
            "Añade a la otra persona con su código o su correo; ella pulsa **Accept**",
            "Nuestro equipo revisa cada nuevo vínculo familiar antes de la primera llamada",
          ],
        },
        { shot: true },
        {
          h: "Chat, voz o vídeo",
          p: [
            "Una vez vinculados, podéis enviaros mensajes, hacer una llamada de voz o una videollamada dentro de Imotara, en la web, el teléfono o la tableta. Un padre mayor no necesita otra app ni otra contraseña.",
          ],
        },
        {
          h: "Un saldo compartido",
          p: [
            "Las llamadas se pagan por minuto desde **un saldo familiar compartido**. Cualquiera de la familia puede recargarlo, así un nieto en el extranjero puede mantenerlo al día para los abuelos.",
          ],
        },
        {
          h: "Para los más jóvenes",
          p: [
            "Cualquier menor de 18 años necesita el consentimiento de su padre, madre o tutor para usar las llamadas en familia.",
          ],
        },
      ],
      shotCaption: "Cómo funcionan las llamadas en familia: vinculaos con un código y después chatead, hablad o haced videollamada",
      note: "Las llamadas en familia son para estar cerca. No sustituyen la atención médica, a un cuidador ni las visitas en persona. Preguntas sobre el saldo familiar o los pagos: info@imotara.com.", // payments contact (info@ rule)
    },
    ar: {
      slug: "mukalamat-aailiya-maa-alwalidayn-walajdad",
      title: "مكالمات عائلية: دردشة أو حديث أو فيديو مع والدين أو أجداد بعيدين",
      description:
        "مع Imotara Connect، يرتبط الابن أو الابنة أو الحفيد بأحد الوالدين أو الأجداد برمز قصير. ثم يمكنكم الدردشة أو التحدث أو إجراء مكالمة فيديو من رصيد مشترك واحد، يُدفع بالدقيقة.",
      tags: ["العربية", "العائلة", "كبار السن", "مكالمة فيديو", "الأجداد", "Connect"],
      body: [
        {
          p: [
            "تعيش عائلات كثيرة اليوم في مدن أو بلدان مختلفة. جدّة في القاهرة، وحفيد في برلين، وابنة في دبي. المحبة موجودة؛ ما ينقص هو طريقة سهلة ومنتظمة لتكونوا معًا.",
            "صُمّمت **المكالمات العائلية** في Imotara Connect لهذا.",
          ],
        },
        {
          h: "كيف ترتبطون",
          list: [
            "فعّل **عرض Connect** في إعدادات إيموتارا",
            "افتح **Connect** ثم **Family**. لكلٍّ منكم **رمز اتصال** من 8 أحرف",
            "أضف الشخص الآخر برمزه أو ببريده الإلكتروني؛ فيضغط **Accept**",
            "يتحقّق فريقنا من كل رابط عائلي جديد قبل المكالمة الأولى",
          ],
        },
        { shot: true },
        {
          h: "دردشة أو صوت أو فيديو",
          p: [
            "بعد الارتباط يمكنكم إرسال الرسائل وإجراء مكالمة صوتية أو مكالمة فيديو داخل إيموتارا، على الويب أو الهاتف أو الجهاز اللوحي. لا يحتاج الوالد المسنّ إلى تطبيق آخر أو كلمة مرور أخرى.",
          ],
        },
        {
          h: "رصيد مشترك واحد",
          p: [
            "تُدفع المكالمات بالدقيقة من **رصيد عائلي مشترك واحد**. يمكن لأي فرد في العائلة أن يضيف إليه، فيبقيه الحفيد في الخارج ممتلئًا للأجداد في البيت.",
          ],
        },
        {
          h: "لأفراد العائلة الأصغر سنًا",
          p: [
            "يحتاج كل من هو دون 18 عامًا إلى موافقة أحد الوالدين أو الوصي لاستخدام المكالمات العائلية.",
          ],
        },
      ],
      shotCaption: "كيف تعمل المكالمات العائلية: ارتبطوا برمز، ثم دردشة أو حديث أو فيديو",
      note: "المكالمات العائلية للبقاء قريبين. لا تحلّ محل الرعاية الطبية أو مقدّم الرعاية أو الزيارات وجهًا لوجه. أسئلة عن الرصيد العائلي أو المدفوعات: info@imotara.com.", // payments contact (info@ rule)
    },
  },
};

export const tvApp: FeatureTopic = {
  key: "tv",
  emoji: "📺",
  category: "Product",
  readingTime: 3,
  date: DATE,
  href: "/tv",
  wideShot: true,
  text: {
    en: {
      slug: "imotara-on-your-tv-talk-from-the-sofa",
      title: "Imotara on your TV: talk from the sofa",
      description:
        "Imotara runs on Android TV and Google TV. Press the microphone on the remote and just talk. Yoga, Your stars and Stories have their own tabs, and you sign in by scanning a code with your phone.",
      tags: ["TV", "Android TV", "Google TV", "Elders", "Voice"],
      body: [
        {
          p: [
            "For many older people, a phone screen is small and typing is hard. But the TV is big, it is already in the living room, and the remote has a microphone.",
            "So Imotara is on the **TV** too.",
          ],
        },
        {
          h: "Just talk",
          p: [
            "Press the microphone button on the remote and speak, in any of Imotara's 22 languages. The reply appears in big letters and is read aloud. No keyboard, no small buttons.",
          ],
        },
        { shot: true },
        {
          h: "Tabs for the big screen",
          list: [
            "**Yoga**: practise postures and breathing with the pictures on a big screen",
            "**Your stars**: today's reading, read aloud",
            "**Stories**: a short story to listen to together",
          ],
        },
        {
          h: "Sign in with your phone",
          p: [
            "Typing an email on a TV is painful. Instead, the TV shows a **QR code**. Scan it with your phone, check the account and approve, and the TV is signed in to the same Imotara. A grandchild can do this once for a grandparent.",
          ],
        },
      ],
      shotCaption: "Imotara on Android TV: talk with the remote's microphone",
      note: "Get Imotara from Google Play on your Android TV or Google TV. Voice needs an internet connection.",
    },
    hi: {
      slug: "tv-par-imotara-sofe-se-baat",
      title: "TV पर Imotara: सोफ़े से ही बात कीजिए",
      description:
        "Imotara Android TV और Google TV पर चलता है। रिमोट का माइक दबाइए और बस बोलिए। योग, आपके सितारे और कहानियों के अपने टैब हैं, और साइन-इन फ़ोन से एक कोड स्कैन करके होता है।",
      tags: ["Hindi", "हिन्दी", "TV", "Android TV", "बुज़ुर्ग", "आवाज़"],
      body: [
        {
          p: [
            "बहुत से बुज़ुर्गों के लिए फ़ोन की स्क्रीन छोटी है और टाइप करना मुश्किल। पर TV बड़ा है, पहले से बैठक में है, और रिमोट में माइक है।",
            "इसलिए Imotara **TV** पर भी है।",
          ],
        },
        {
          h: "बस बोलिए",
          p: [
            "रिमोट का माइक बटन दबाइए और Imotara की 22 भाषाओं में से किसी में भी बोलिए। जवाब बड़े अक्षरों में आता है और पढ़कर सुनाया जाता है। न कीबोर्ड, न छोटे बटन।",
          ],
        },
        { shot: true },
        {
          h: "बड़ी स्क्रीन के लिए टैब",
          list: [
            "**योग**: बड़ी स्क्रीन पर चित्रों के साथ आसन और प्राणायाम",
            "**आपके सितारे**: आज का पाठ, पढ़कर सुनाया हुआ",
            "**कहानियाँ**: साथ बैठकर सुनने के लिए एक छोटी कहानी",
          ],
        },
        {
          h: "फ़ोन से साइन-इन",
          p: [
            "TV पर ईमेल टाइप करना तकलीफ़ वाला है। इसलिए TV एक **QR कोड** दिखाता है। उसे फ़ोन से स्कैन करें, खाता देखें और मंज़ूरी दें — TV उसी Imotara खाते में साइन-इन हो जाता है। पोता-पोती यह एक बार दादा-दादी के लिए कर सकते हैं।",
          ],
        },
      ],
      shotCaption: "Android TV पर Imotara: रिमोट के माइक से बात",
      note: "अपने Android TV या Google TV पर Google Play से Imotara लें। आवाज़ के लिए इंटरनेट चाहिए।",
    },
    bn: {
      slug: "tv-te-imotara-sofa-theke-kotha",
      title: "TV-তে Imotara: সোফায় বসেই কথা বলুন",
      description:
        "Imotara চলে Android TV আর Google TV-তে। রিমোটের মাইক টিপুন আর শুধু বলুন। যোগ, তোমার তারা আর গল্পের নিজস্ব ট্যাব আছে, আর সাইন-ইন হয় ফোন দিয়ে একটা কোড স্ক্যান করে।",
      tags: ["Bengali", "বাংলা", "TV", "Android TV", "বয়স্ক", "কণ্ঠ"],
      body: [
        {
          p: [
            "অনেক বয়স্ক মানুষের কাছে ফোনের স্ক্রিন ছোট, টাইপ করা কঠিন। কিন্তু TV বড়, বসার ঘরে আগে থেকেই আছে, আর রিমোটে মাইক আছে।",
            "তাই Imotara **TV**-তেও আছে।",
          ],
        },
        {
          h: "শুধু বলুন",
          p: [
            "রিমোটের মাইক বোতাম টিপুন আর Imotara-র ২২টি ভাষার যেকোনোটায় বলুন। উত্তর আসে বড় অক্ষরে, আর পড়ে শোনানো হয়। কিবোর্ড নেই, ছোট বোতাম নেই।",
          ],
        },
        { shot: true },
        {
          h: "বড় পর্দার জন্য ট্যাব",
          list: [
            "**যোগ**: বড় পর্দায় ছবি দেখে আসন আর প্রাণায়াম",
            "**তোমার তারা**: আজকের পাঠ, পড়ে শোনানো",
            "**গল্প**: একসঙ্গে বসে শোনার মতো একটা ছোট গল্প",
          ],
        },
        {
          h: "ফোন দিয়ে সাইন-ইন",
          p: [
            "TV-তে ইমেল টাইপ করা ঝামেলার। তাই TV একটা **QR কোড** দেখায়। ফোন দিয়ে স্ক্যান করুন, অ্যাকাউন্টটা দেখে অনুমতি দিন — TV সেই একই Imotara-য় সাইন-ইন হয়ে যায়। নাতি-নাতনি একবার দাদু-দিদার জন্য এটা করে দিতে পারে।",
          ],
        },
      ],
      shotCaption: "Android TV-তে Imotara: রিমোটের মাইকে কথা",
      note: "নিজের Android TV বা Google TV-তে Google Play থেকে Imotara নিন। কণ্ঠের জন্য ইন্টারনেট লাগে।",
    },
    es: {
      slug: "imotara-en-tu-tele-habla-desde-el-sofa",
      title: "Imotara en tu tele: habla desde el sofá",
      description:
        "Imotara funciona en Android TV y Google TV. Pulsa el micrófono del mando y habla. Yoga, Tus astros e Historias tienen su propia pestaña, y se inicia sesión escaneando un código con el teléfono.",
      tags: ["Español", "TV", "Android TV", "Google TV", "Mayores", "Voz"],
      body: [
        {
          p: [
            "Para muchas personas mayores, la pantalla del teléfono es pequeña y escribir cuesta. Pero la tele es grande, ya está en el salón y el mando tiene micrófono.",
            "Por eso Imotara también está en la **tele**.",
          ],
        },
        {
          h: "Solo habla",
          p: [
            "Pulsa el botón del micrófono del mando y habla, en cualquiera de los 22 idiomas de Imotara. La respuesta aparece en letras grandes y se lee en voz alta. Sin teclado ni botones pequeños.",
          ],
        },
        { shot: true },
        {
          h: "Pestañas para la pantalla grande",
          list: [
            "**Yoga**: posturas y respiración con imágenes en una pantalla grande",
            "**Tus astros**: la lectura de hoy, leída en voz alta",
            "**Historias**: un cuento corto para escuchar juntos",
          ],
        },
        {
          h: "Inicia sesión con tu teléfono",
          p: [
            "Escribir un correo en la tele es un suplicio. En su lugar, la tele muestra un **código QR**. Escanéalo con el teléfono, comprueba la cuenta y aprueba, y la tele queda conectada al mismo Imotara. Un nieto puede hacerlo una vez por sus abuelos.",
          ],
        },
      ],
      shotCaption: "Imotara en Android TV: habla con el micrófono del mando",
      note: "Descarga Imotara desde Google Play en tu Android TV o Google TV. La voz necesita conexión a internet.",
    },
    ar: {
      slug: "imotara-ala-shashatik-tahaddath-min-alarika",
      title: "إيموتارا على شاشة التلفاز: تحدّث من الأريكة",
      description:
        "يعمل إيموتارا على Android TV وGoogle TV. اضغط ميكروفون جهاز التحكم وتحدّث فقط. لليوغا ونجومك والقصص تبويبات خاصة، وتسجّل الدخول بمسح رمز بهاتفك.",
      tags: ["العربية", "التلفاز", "Android TV", "Google TV", "كبار السن", "صوت"],
      body: [
        {
          p: [
            "بالنسبة لكثير من كبار السن، شاشة الهاتف صغيرة والكتابة صعبة. لكن التلفاز كبير، وهو موجود أصلًا في غرفة الجلوس، ولجهاز التحكم ميكروفون.",
            "لذلك إيموتارا على **التلفاز** أيضًا.",
          ],
        },
        {
          h: "تحدّث فقط",
          p: [
            "اضغط زر الميكروفون في جهاز التحكم وتحدّث بأي لغة من لغات إيموتارا الـ22. يظهر الرد بحروف كبيرة ويُقرأ بصوت مسموع. لا لوحة مفاتيح ولا أزرار صغيرة.",
          ],
        },
        { shot: true },
        {
          h: "تبويبات للشاشة الكبيرة",
          list: [
            "**اليوغا**: الوضعيات والتنفّس مع الصور على شاشة كبيرة",
            "**نجومك**: قراءة اليوم، مقروءة بصوت مسموع",
            "**القصص**: قصة قصيرة تستمعون إليها معًا",
          ],
        },
        {
          h: "سجّل الدخول بهاتفك",
          p: [
            "كتابة بريد إلكتروني على التلفاز متعبة. بدلًا من ذلك يعرض التلفاز **رمز QR**. امسحه بهاتفك، وتحقّق من الحساب ووافق، فيسجّل التلفاز الدخول إلى إيموتارا نفسه. يمكن لحفيد أن يفعل ذلك مرة واحدة لجدّيه.",
          ],
        },
      ],
      shotCaption: "إيموتارا على Android TV: تحدّث بميكروفون جهاز التحكم",
      note: "احصل على إيموتارا من Google Play على جهاز Android TV أو Google TV. يحتاج الصوت إلى اتصال بالإنترنت.",
    },
  },
};

export const MOOD_TOPICS: FeatureTopic[] = [moodTimeline, moodCheckIn];
export const PEOPLE_TOPICS: FeatureTopic[] = [familyCalls, tvApp];
