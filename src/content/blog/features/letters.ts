// src/content/blog/features/letters.ts — 2 posts about Letters, 5 languages each.
// Owner 02 Jan 2027: "Write about Letters" (there is NO pen-friend feature).
// Facts: the unsent letter = the ✉ button in the chat bar ("Write an unsent letter", UnsentLetterModal):
// Who is this letter to? · Relationship · Any context? · "Imotara will respond in their voice" — an IMAGINED
// reply, it never reaches the person. The form's labels are English-only for now. Privacy line (verbatim
// meaning): the letter stays on this device, goes securely to our service only to write the reply, backed up
// only if you choose. Letter to future self = /grow, unlocks in 7 / 30 / 90 / 180 days or 1 year, kept on the
// device. The monthly letter from the companion is Imotara Plus.
import type { FeatureTopic } from "./types";

const DATE = "2027-01-02";

export const lettersUnsent: FeatureTopic = {
  key: "letters-unsent",
  emoji: "✉️",
  category: "Product",
  readingTime: 4,
  date: DATE,
  href: "/chat",
  text: {
    en: {
      slug: "the-unsent-letter-say-what-you-never-could",
      title: "The unsent letter: say what you never could",
      description:
        "Some words have nowhere to go: to a parent who has passed, to an old friend, to the person you were at sixteen. Imotara's unsent letter lets you write them, and then imagines a gentle reply.",
      tags: ["Letters", "Grief", "Writing", "Closure", "Journaling"],
      body: [
        {
          p: [
            "There are things we never said. A thank-you to a grandparent who is gone. An apology to a friend we lost touch with. An angry page to someone who hurt us and will never listen.",
            "Writing them down helps, even if no one ever reads them. That is the idea behind the **unsent letter** in Imotara.",
          ],
        },
        {
          h: "How it works",
          list: [
            "In the chat, tap the **✉ letter** button next to the breathing button",
            "**Who is this letter to?** Mum, my younger self, an old friend",
            "**Relationship**: parent, sibling, partner, ex-partner, friend, colleague, child, past self, future self or other",
            "**Any context?** (optional): \"She passed away last year. We never said goodbye.\"",
            "Then write, as much or as little as you like",
          ],
        },
        { shot: true },
        {
          h: "A reply in their voice, imagined with care",
          p: [
            "When you finish, Imotara writes back **as that person might**, based only on what you shared. It is an imagined reply, not a message from them, and your letter never reaches anyone. For many people, reading a kind answer, even an imagined one, is what finally lets a feeling rest.",
          ],
        },
        {
          h: "Where your letter goes",
          p: [
            "Your letter stays on this device. It goes securely to our service only to write the reply, and it is backed up only if you choose.",
          ],
        },
      ],
      shotCaption: "The chat in Imotara, where the letter button opens the unsent letter",
      note: "The unsent letter is free to try. If a loss still feels too heavy after weeks or months, please talk to someone you trust or a professional near you who helps with grief.",
    },
    hi: {
      slug: "na-bheja-gaya-patra",
      title: "न भेजा गया पत्र: वह कहिए जो कभी कह नहीं पाए",
      description:
        "कुछ शब्दों के जाने की कोई जगह नहीं होती — गुज़र चुके माता-पिता के लिए, पुराने दोस्त के लिए, सोलह साल वाले अपने लिए। Imotara का \"न भेजा गया पत्र\" उन्हें लिखने देता है, और फिर एक नरम जवाब की कल्पना करता है।",
      tags: ["Hindi", "हिन्दी", "पत्र", "शोक", "लिखना"],
      body: [
        {
          p: [
            "कुछ बातें हम कभी कह नहीं पाए। दादा-दादी को धन्यवाद, जो अब नहीं हैं। उस दोस्त से माफ़ी, जिससे संपर्क टूट गया। उस इंसान के लिए ग़ुस्से भरा पन्ना, जिसने चोट दी और जो कभी नहीं सुनेगा।",
            "इन्हें लिख देना मदद करता है, चाहे कोई कभी न पढ़े। यही Imotara के **न भेजे गए पत्र** का विचार है।",
          ],
        },
        {
          h: "यह कैसे काम करता है",
          list: [
            "चैट में साँस वाले बटन के पास **✉ पत्र** बटन पर टैप करें",
            "**यह पत्र किसके नाम है?** माँ, छोटा मैं, पुराना दोस्त",
            "**रिश्ता**: माता-पिता, भाई-बहन, जीवनसाथी, पूर्व साथी, दोस्त, सहकर्मी, संतान, बीता हुआ मैं, आने वाला मैं, या कोई और",
            "**कुछ और बताना है?** (ज़रूरी नहीं): \"वह पिछले साल चली गईं। हम अलविदा नहीं कह पाए।\"",
            "फिर लिखिए — जितना चाहें, उतना",
          ],
          p: [
            "अभी इस फ़ॉर्म के शब्द अंग्रेज़ी में हैं; पत्र आप अपनी भाषा में लिख सकते हैं।",
          ],
        },
        { shot: true },
        {
          h: "उनकी आवाज़ में एक जवाब, सावधानी से कल्पित",
          p: [
            "जब आप लिख चुकते हैं, Imotara **उस इंसान की तरह** जवाब लिखता है — सिर्फ़ उसी आधार पर जो आपने बताया। यह एक कल्पित जवाब है, उनका संदेश नहीं, और आपका पत्र किसी तक नहीं पहुँचता। बहुत लोगों के लिए एक नरम जवाब पढ़ना — चाहे कल्पित ही सही — किसी भावना को आख़िरकार ठहरने देता है।",
          ],
        },
        {
          h: "आपका पत्र कहाँ जाता है",
          p: [
            "आपका पत्र इसी डिवाइस पर रहता है। जवाब लिखने के लिए ही वह सुरक्षित तरीके से हमारी सेवा तक जाता है, और बैकअप तभी होता है जब आप चुनें।",
          ],
        },
      ],
      shotCaption: "Imotara की चैट, जहाँ पत्र वाला बटन \"न भेजा गया पत्र\" खोलता है",
      note: "न भेजा गया पत्र आज़माना मुफ़्त है। अगर हफ़्तों या महीनों बाद भी कोई खोना बहुत भारी लगे, तो किसी भरोसेमंद इंसान से या शोक में मदद करने वाले किसी पेशेवर से ज़रूर बात करें।",
    },
    bn: {
      slug: "na-pathano-chithi",
      title: "না-পাঠানো চিঠি: যে কথা কখনো বলা হয়নি",
      description:
        "কিছু কথার যাওয়ার কোনো জায়গা নেই — চলে যাওয়া বাবা-মায়ের কাছে, পুরনো বন্ধুর কাছে, ষোলো বছরের নিজের কাছে। Imotara-র না-পাঠানো চিঠি সেগুলো লিখতে দেয়, তারপর এক নরম উত্তর কল্পনা করে।",
      tags: ["Bengali", "বাংলা", "চিঠি", "শোক", "লেখা"],
      body: [
        {
          p: [
            "কিছু কথা আমাদের কখনো বলা হয়নি। চলে যাওয়া দাদু-ঠাকুমাকে একটা ধন্যবাদ। যে বন্ধুর সঙ্গে যোগাযোগ হারিয়ে গেছে, তার কাছে একটা ক্ষমা চাওয়া। যে মানুষটা কষ্ট দিয়েছে আর কোনোদিন শুনবে না, তাকে রাগের একটা পাতা।",
            "কেউ কখনো না পড়লেও, লিখে ফেললে হালকা লাগে। Imotara-র **না-পাঠানো চিঠির** ভাবনা এটাই।",
          ],
        },
        {
          h: "কীভাবে কাজ করে",
          list: [
            "চ্যাটে শ্বাসের বোতামের পাশে **✉ চিঠি** বোতামে টিপুন",
            "**চিঠিটা কাকে?** মা, ছোটবেলার আমি, পুরনো বন্ধু",
            "**সম্পর্ক**: বাবা-মা, ভাই-বোন, জীবনসঙ্গী, প্রাক্তন সঙ্গী, বন্ধু, সহকর্মী, সন্তান, অতীতের আমি, ভবিষ্যতের আমি, বা অন্য কেউ",
            "**আর কিছু জানাতে চান?** (ইচ্ছে হলে): \"উনি গত বছর চলে গেছেন। বিদায় বলা হয়নি।\"",
            "তারপর লিখুন — যতটা খুশি",
          ],
          p: [
            "এখন এই ফর্মের লেখাগুলো ইংরেজিতে; চিঠিটা আপনি নিজের ভাষাতেই লিখতে পারেন।",
          ],
        },
        { shot: true },
        {
          h: "তাঁর কণ্ঠে একটা উত্তর, যত্ন করে কল্পনা করা",
          p: [
            "লেখা শেষ হলে Imotara **সেই মানুষটা যেভাবে বলতেন**, সেভাবে উত্তর লেখে — শুধু আপনি যা জানিয়েছেন তার ভিত্তিতে। এটা কল্পনা করা উত্তর, তাঁর পাঠানো বার্তা নয়, আর আপনার চিঠি কারও কাছে পৌঁছয় না। অনেকের কাছে একটা নরম উত্তর পড়া — কল্পনার হলেও — একটা অনুভূতিকে শেষমেশ থিতু হতে দেয়।",
          ],
        },
        {
          h: "আপনার চিঠি কোথায় যায়",
          p: [
            "আপনার চিঠি এই ডিভাইসেই থাকে। শুধু উত্তর লেখার জন্য সেটা নিরাপদে আমাদের পরিষেবায় যায়, আর ব্যাকআপ হয় কেবল আপনি চাইলে।",
          ],
        },
      ],
      shotCaption: "Imotara-র চ্যাট, যেখানে চিঠির বোতাম না-পাঠানো চিঠি খোলে",
      note: "না-পাঠানো চিঠি চেষ্টা করে দেখা বিনামূল্যে। কয়েক সপ্তাহ বা মাস পরেও কোনো হারানো যদি খুব ভারী লাগে, কোনো ভরসার মানুষের সঙ্গে বা শোকে সাহায্য করেন এমন কোনো পেশাদারের সঙ্গে কথা বলুন।",
    },
    es: {
      slug: "la-carta-que-no-se-envia",
      title: "La carta que no se envía: di lo que nunca pudiste",
      description:
        "Hay palabras que no tienen a dónde ir: para un padre que ya no está, para un viejo amigo, para quien eras a los dieciséis. La carta no enviada de Imotara te deja escribirlas, y luego imagina una respuesta amable.",
      tags: ["Español", "Cartas", "Duelo", "Escritura", "Cierre"],
      body: [
        {
          p: [
            "Hay cosas que nunca dijimos. Un gracias a un abuelo que ya no está. Una disculpa a un amigo con el que perdimos el contacto. Una página de rabia para alguien que nos hizo daño y nunca escuchará.",
            "Escribirlas ayuda, aunque nadie las lea. Esa es la idea de la **carta no enviada** en Imotara.",
          ],
        },
        {
          h: "Cómo funciona",
          list: [
            "En el chat, toca el botón **✉ de carta**, junto al de respiración",
            "**¿A quién va esta carta?** Mamá, mi yo de niño, un viejo amigo",
            "**Relación**: padre o madre, hermano, pareja, expareja, amigo, compañero, hijo, tu yo del pasado, tu yo del futuro u otra",
            "**¿Algo de contexto?** (opcional): \"Murió el año pasado. Nunca nos despedimos.\"",
            "Luego escribe, tanto o tan poco como quieras",
          ],
          p: ["Por ahora las etiquetas de este formulario están en inglés; la carta puedes escribirla en tu idioma."],
        },
        { shot: true },
        {
          h: "Una respuesta con su voz, imaginada con cuidado",
          p: [
            "Cuando terminas, Imotara responde **como esa persona podría hacerlo**, basándose solo en lo que compartiste. Es una respuesta imaginada, no un mensaje suyo, y tu carta no le llega a nadie. Para mucha gente, leer una respuesta amable, aunque sea imaginada, es lo que por fin deja descansar un sentimiento.",
          ],
        },
        {
          h: "Adónde va tu carta",
          p: [
            "Tu carta se queda en este dispositivo. Va de forma segura a nuestro servicio solo para escribir la respuesta, y solo se guarda una copia si tú lo eliges.",
          ],
        },
      ],
      shotCaption: "El chat de Imotara, donde el botón de carta abre la carta no enviada",
      note: "Probar la carta no enviada es gratis. Si una pérdida sigue pesando demasiado después de semanas o meses, habla con alguien de confianza o con un profesional de duelo cerca de ti.",
    },
    ar: {
      slug: "alrisala-allati-la-turasal",
      title: "الرسالة التي لا تُرسَل: قل ما لم تستطع قوله",
      description:
        "بعض الكلمات لا مكان تذهب إليه: لأب أو أم رحلا، لصديق قديم، لنفسك وأنت في السادسة عشرة. تتيح لك \"الرسالة التي لا تُرسَل\" في إيموتارا أن تكتبها، ثم تتخيّل ردًّا لطيفًا.",
      tags: ["العربية", "رسائل", "الحزن", "الكتابة"],
      body: [
        {
          p: [
            "هناك أشياء لم نقلها قط. شكر لجدّ رحل. اعتذار لصديق انقطع التواصل معه. صفحة غاضبة لشخص آذانا ولن يسمع أبدًا.",
            "كتابتها تساعد، حتى لو لم يقرأها أحد. هذه هي فكرة **الرسالة التي لا تُرسَل** في إيموتارا.",
          ],
        },
        {
          h: "كيف تعمل",
          list: [
            "في المحادثة، اضغط زر **✉ الرسالة** بجانب زر التنفّس",
            "**لمن هذه الرسالة؟** أمي، نفسي الصغيرة، صديق قديم",
            "**العلاقة**: أحد الوالدين، أخ أو أخت، شريك، شريك سابق، صديق، زميل، ابن أو ابنة، نفسك في الماضي، نفسك في المستقبل، أو غير ذلك",
            "**أي سياق؟** (اختياري): \"رحلت العام الماضي. لم نودّع بعضنا.\"",
            "ثم اكتب، قليلًا أو كثيرًا كما تشاء",
          ],
          p: ["كلمات هذا النموذج بالإنجليزية حاليًا؛ ويمكنك كتابة الرسالة نفسها بلغتك."],
        },
        { shot: true },
        {
          h: "ردّ بصوته، متخيَّل بعناية",
          p: [
            "حين تنتهي، يكتب إيموتارا ردًّا **كما قد يكتبه ذلك الشخص**، بناءً فقط على ما شاركته. إنه ردّ متخيَّل، وليس رسالة منه، ورسالتك لا تصل إلى أحد. يجد كثيرون أن قراءة جواب لطيف، ولو كان متخيَّلًا، هي ما يترك الشعور يهدأ أخيرًا.",
          ],
        },
        {
          h: "إلى أين تذهب رسالتك",
          p: [
            "تبقى رسالتك على هذا الجهاز. تذهب بأمان إلى خدمتنا فقط لكتابة الرد، ولا يُحفظ منها نسخة احتياطية إلا إذا اخترت ذلك.",
          ],
        },
      ],
      shotCaption: "المحادثة في إيموتارا، حيث يفتح زر الرسالة \"الرسالة التي لا تُرسَل\"",
      note: "تجربة الرسالة التي لا تُرسَل مجانية. إن بقي فقدٌ ثقيلًا جدًا بعد أسابيع أو أشهر، فتحدّث إلى شخص تثق به أو إلى مختص في الحزن قريب منك.",
    },
  },
};

export const lettersFuture: FeatureTopic = {
  key: "letters-future",
  emoji: "💌",
  category: "Product",
  readingTime: 3,
  date: DATE,
  href: "/grow",
  text: {
    en: {
      slug: "a-letter-to-your-future-self",
      title: "A letter to your future self, sealed until the day you choose",
      description:
        "Write a few lines to the person you will be in a week, a month or a year. Imotara seals the letter and opens it on that day. Imotara Plus also sends a monthly letter looking back at your month.",
      tags: ["Letters", "Future self", "Journaling", "Hope", "Reflection"],
      body: [
        {
          p: [
            "On a hard day, it is difficult to believe that things will change. On a good day, it is easy to forget how far you have come.",
            "A **letter to your future self** holds both. You write it now, and read it later, when you can see the difference.",
          ],
        },
        {
          h: "Write, seal, wait",
          list: [
            "Open **Daily reflection** in the ☰ menu and find **Letter to future self**",
            "Write a few lines: how you feel today, what you hope for, what you want to remember",
            "Choose when it opens: in **7, 30, 90 or 180 days, or a year**",
            "Press **Seal letter**. It stays closed until that day",
          ],
        },
        { shot: true },
        {
          h: "What to write",
          p: [
            "There is no right way. Some people write: \"I hope you finished the course.\" Others: \"Today was heavy. I hope it is lighter where you are.\" The letter is kept on your device.",
          ],
        },
        {
          h: "And a monthly letter from your companion",
          p: [
            "With **Imotara Plus**, your companion also writes you a **monthly letter**: a gentle look back at the month you had, the days that were hard and the ones that were better.",
          ],
        },
      ],
      shotCaption: "Letter to future self, on Imotara's Daily reflection page",
      note: "The letter to your future self is free. The monthly letter is part of Imotara Plus.",
    },
    hi: {
      slug: "bhavishya-ke-apne-naam-chitthi",
      title: "भविष्य के अपने नाम एक चिट्ठी, उस दिन तक बंद जो आप चुनें",
      description:
        "जो इंसान आप एक हफ़्ते, एक महीने या एक साल बाद होंगे, उसे कुछ पंक्तियाँ लिखिए। Imotara चिट्ठी बंद कर देता है और उसी दिन खोलता है। Imotara Plus में हर महीने आपके महीने पर एक चिट्ठी भी आती है।",
      tags: ["Hindi", "हिन्दी", "चिट्ठी", "भविष्य", "डायरी", "उम्मीद"],
      body: [
        {
          p: [
            "मुश्किल दिन में यह मानना कठिन होता है कि चीज़ें बदलेंगी। अच्छे दिन में यह भूलना आसान होता है कि आप कितनी दूर आ गए।",
            "**भविष्य के अपने नाम चिट्ठी** दोनों को सँभालती है। आप अभी लिखते हैं, और बाद में पढ़ते हैं, जब फ़र्क़ दिखता है।",
          ],
        },
        {
          h: "लिखिए, बंद कीजिए, इंतज़ार कीजिए",
          list: [
            "☰ मेनू में **रोज़ का चिंतन** खोलें और **भविष्य के खुद के नाम चिट्ठी** ढूँढें",
            "कुछ पंक्तियाँ लिखें: आज कैसा लग रहा है, क्या उम्मीद है, क्या याद रखना है",
            "चुनें कि कब खुलेगी: **7, 30, 90 या 180 दिन, या एक साल** में",
            "**चिट्ठी बंद करें** दबाएँ। वह उस दिन तक बंद रहेगी",
          ],
        },
        { shot: true },
        {
          h: "क्या लिखें",
          p: [
            "कोई सही तरीका नहीं है। कोई लिखता है: \"उम्मीद है तुमने कोर्स पूरा कर लिया।\" कोई: \"आज भारी दिन था। उम्मीद है जहाँ तुम हो, वहाँ हल्का है।\" चिट्ठी आपके डिवाइस पर रहती है।",
          ],
        },
        {
          h: "और आपके साथी की हर महीने की चिट्ठी",
          p: [
            "**Imotara Plus** के साथ आपका साथी आपको **हर महीने एक चिट्ठी** भी लिखता है: बीते महीने पर एक नरम नज़र — मुश्किल दिन भी, और बेहतर दिन भी।",
          ],
        },
      ],
      shotCaption: "Imotara के \"रोज़ का चिंतन\" पेज में \"भविष्य के खुद के नाम चिट्ठी\"",
      note: "भविष्य के अपने नाम चिट्ठी मुफ़्त है। हर महीने की चिट्ठी Imotara Plus का हिस्सा है।",
    },
    bn: {
      slug: "bhobishyoter-nijeke-chithi",
      title: "ভবিষ্যতের নিজেকে একটা চিঠি, আপনার বেছে নেওয়া দিন পর্যন্ত বন্ধ",
      description:
        "এক সপ্তাহ, এক মাস বা এক বছর পরের আপনাকে কয়েক লাইন লিখুন। Imotara চিঠিটা বন্ধ করে রাখে, আর সেই দিনে খোলে। Imotara Plus-এ প্রতি মাসে আপনার মাস নিয়ে একটা চিঠিও আসে।",
      tags: ["Bengali", "বাংলা", "চিঠি", "ভবিষ্যৎ", "ডায়েরি", "আশা"],
      body: [
        {
          p: [
            "কঠিন দিনে বিশ্বাস করা শক্ত যে সব বদলাবে। ভালো দিনে ভুলে যাওয়া সহজ যে কতটা পথ পেরিয়ে এসেছেন।",
            "**ভবিষ্যতের নিজেকে চিঠি** দুটোকেই ধরে রাখে। এখন লেখেন, পরে পড়েন — যখন তফাতটা দেখা যায়।",
          ],
        },
        {
          h: "লিখুন, বন্ধ করুন, অপেক্ষা করুন",
          list: [
            "☰ মেনুতে **রোজের ভাবনা** খুলুন, সেখানে **ভবিষ্যতের নিজেকে চিঠি**",
            "কয়েক লাইন লিখুন: আজ কেমন লাগছে, কী আশা করেন, কী মনে রাখতে চান",
            "কবে খুলবে বেছে নিন: **৭, ৩০, ৯০ বা ১৮০ দিন, বা এক বছর** পরে",
            "**চিঠি বন্ধ করো** টিপুন। সেই দিন পর্যন্ত বন্ধ থাকবে",
          ],
        },
        { shot: true },
        {
          h: "কী লিখবেন",
          p: [
            "কোনো ঠিক নিয়ম নেই। কেউ লেখেন: \"আশা করি কোর্সটা শেষ করেছ।\" কেউ: \"আজ দিনটা ভারী ছিল। আশা করি তুমি যেখানে আছ, সেখানে হালকা।\" চিঠিটা আপনার ডিভাইসেই থাকে।",
          ],
        },
        {
          h: "আর আপনার সঙ্গীর মাসিক চিঠি",
          p: [
            "**Imotara Plus**-এ আপনার সঙ্গী প্রতি মাসে আপনাকে **একটা চিঠিও** লেখে: পেরিয়ে আসা মাসটার দিকে এক নরম ফিরে দেখা — কঠিন দিনগুলো, আর একটু ভালো দিনগুলোও।",
          ],
        },
      ],
      shotCaption: "Imotara-র \"রোজের ভাবনা\" পাতায় \"ভবিষ্যতের নিজেকে চিঠি\"",
      note: "ভবিষ্যতের নিজেকে চিঠি বিনামূল্যে। মাসিক চিঠি Imotara Plus-এর অংশ।",
    },
    es: {
      slug: "una-carta-a-tu-yo-del-futuro",
      title: "Una carta a tu yo del futuro, sellada hasta el día que elijas",
      description:
        "Escribe unas líneas a la persona que serás dentro de una semana, un mes o un año. Imotara sella la carta y la abre ese día. Con Imotara Plus, además, recibes cada mes una carta que repasa tu mes.",
      tags: ["Español", "Cartas", "Yo del futuro", "Diario", "Esperanza"],
      body: [
        {
          p: [
            "En un día difícil cuesta creer que las cosas cambiarán. En un buen día es fácil olvidar todo lo que has avanzado.",
            "Una **carta a tu yo del futuro** guarda las dos cosas. La escribes ahora y la lees después, cuando puedes ver la diferencia.",
          ],
        },
        {
          h: "Escribe, sella, espera",
          list: [
            "Abre **Reflexión diaria** en el menú ☰ y busca **Carta para tu yo del futuro**",
            "Escribe unas líneas: cómo te sientes hoy, qué esperas, qué quieres recordar",
            "Elige cuándo se abre: en **7, 30, 90 o 180 días, o en un año**",
            "Pulsa **Sellar carta**. Se queda cerrada hasta ese día",
          ],
        },
        { shot: true },
        {
          h: "Qué escribir",
          p: [
            "No hay una forma correcta. Hay quien escribe: \"Ojalá hayas terminado el curso.\" Y quien escribe: \"Hoy fue un día pesado. Ojalá donde estás sea más ligero.\" La carta se guarda en tu dispositivo.",
          ],
        },
        {
          h: "Y una carta mensual de tu acompañante",
          p: [
            "Con **Imotara Plus**, tu acompañante también te escribe una **carta cada mes**: una mirada amable al mes que tuviste, a los días difíciles y a los que fueron mejores.",
          ],
        },
      ],
      shotCaption: "La carta para tu yo del futuro en la página Reflexión diaria de Imotara",
      note: "La carta a tu yo del futuro es gratis. La carta mensual forma parte de Imotara Plus.",
    },
    ar: {
      slug: "risala-ila-nafsik-fi-almustaqbal",
      title: "رسالة إلى نفسك في المستقبل، مختومة حتى اليوم الذي تختاره",
      description:
        "اكتب بضعة أسطر للشخص الذي ستكونه بعد أسبوع أو شهر أو سنة. يختم إيموتارا الرسالة ويفتحها في ذلك اليوم. ومع Imotara Plus تصلك أيضًا كل شهر رسالة تستعيد شهرك.",
      tags: ["العربية", "رسائل", "المستقبل", "يوميات", "أمل"],
      body: [
        {
          p: [
            "في اليوم الصعب، يصعب أن تصدّق أن الأمور ستتغيّر. وفي اليوم الجيد، يسهل أن تنسى كم قطعت من الطريق.",
            "**رسالة إلى نفسك في المستقبل** تحفظ الأمرين. تكتبها الآن وتقرؤها لاحقًا، حين يمكنك أن ترى الفرق.",
          ],
        },
        {
          h: "اكتب، اختم، انتظر",
          list: [
            "افتح **تأمل يومي** من القائمة ☰ وابحث عن **رسالة إلى نفسك في المستقبل**",
            "اكتب بضعة أسطر: كيف تشعر اليوم، وماذا تتمنى، وماذا تريد أن تتذكّر",
            "اختر متى تُفتح: بعد **7 أو 30 أو 90 أو 180 يومًا، أو سنة**",
            "اضغط **اختم الرسالة**. تبقى مغلقة حتى ذلك اليوم",
          ],
        },
        { shot: true },
        {
          h: "ماذا تكتب",
          p: [
            "لا توجد طريقة صحيحة. يكتب بعضهم: \"أتمنى أن تكون أنهيت الدورة.\" ويكتب آخرون: \"كان اليوم ثقيلًا. أتمنى أن يكون أخفّ حيث أنت.\" تُحفظ الرسالة على جهازك.",
          ],
        },
        {
          h: "ورسالة شهرية من رفيقك",
          p: [
            "مع **Imotara Plus**، يكتب لك رفيقك أيضًا **رسالة كل شهر**: نظرة لطيفة إلى الشهر الذي عشته، إلى الأيام الصعبة والأيام الأفضل.",
          ],
        },
      ],
      shotCaption: "رسالة إلى نفسك في المستقبل في صفحة \"تأمل يومي\" في إيموتارا",
      note: "الرسالة إلى نفسك في المستقبل مجانية. أما الرسالة الشهرية فهي جزء من Imotara Plus.",
    },
  },
};

export const LETTER_TOPICS: FeatureTopic[] = [lettersUnsent, lettersFuture];
