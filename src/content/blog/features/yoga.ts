// src/content/blog/features/yoga.ts — 2 posts about Yoga (/yoga), 5 languages each.
// Facts (02 Jan 2027, src/lib/yoga/suggest.ts + practices.ts): "Can't sleep" ⇒ Viparita Karani,
// Supta Baddha Konasana, Shavasana · Bhramari, Chandra Bhedana, Dirgha · Dhyana + Adi mudra ·
// "No energising breaths at night." 10 breathing practices incl. Dirgha, Anulom Vilom, Bhramari,
// Ujjayi, Shitali, Sama Vritti, Chandra Bhedana, Kapalabhati, Udgeeth.
// ⚠️ Never cure / heal / treat. Never promise the guiding voice stays free (it may use tokens later).
import type { FeatureTopic } from "./types";

const DATE = "2027-01-02";

export const yogaSleep: FeatureTopic = {
  key: "yoga-sleep",
  emoji: "🌙",
  category: "Mindfulness",
  readingTime: 4,
  date: DATE,
  href: "/yoga",
  text: {
    en: {
      slug: "gentle-yoga-wind-down-for-sleepless-nights",
      title: "A gentle yoga wind-down for the nights you cannot sleep",
      description:
        "Tap \"Can't sleep\" in Imotara's Yoga and you get three resting postures, three slow breaths and two mudras, with no energising practice at night. Pictures, plain steps and a calm guiding voice.",
      tags: ["Yoga", "Sleep", "Pranayama", "Mudra", "Bedtime"],
      body: [
        {
          p: [
            "It is late. The lights are off, but your mind is still at work: tomorrow's meeting, a message you did not answer, a worry that will not settle.",
            "In Imotara's **Yoga**, one tap on **\"Can't sleep\"** gives you a short, quiet routine made for exactly this moment.",
          ],
        },
        {
          h: "What the routine holds",
          list: [
            "**Three resting postures**: Viparita Karani (legs up the wall), Supta Baddha Konasana (reclining butterfly) and Shavasana (total rest)",
            "**Three slow breaths**: Bhramari (humming bee breath), Chandra Bhedana (left-nostril breath) and Dirgha Shwasa (three-part breath)",
            "**Two mudras**: Dhyana and Adi, for the hands while you lie still",
          ],
          p: [
            "Just as important is what is left out. Imotara shows **no energising breaths at night**, such as Kapalabhati, because they wake the body up.",
          ],
        },
        { shot: true },
        {
          h: "Safety questions first",
          p: [
            "Before anything, Imotara asks a few simple questions: are you pregnant, do you have blood-pressure or heart trouble, knee or back problems, a recent operation or injury? If you say yes to any of them, it shows only the gentlest practices.",
          ],
        },
        {
          h: "A voice in the dark",
          p: [
            "You do not need to read a screen at night. Press start, and a calm voice takes you through each step and counts the breaths, in your own language. You only listen and follow.",
          ],
        },
      ],
      shotCaption: "After \"Can't sleep\", Imotara first asks a few safety questions",
      note: "Yoga in Imotara is not a medical treatment and does not cure sleep problems. If you have not slept well for weeks, please see a doctor. With a serious health condition, practise with a trained yoga teacher.",
    },
    hi: {
      slug: "neend-na-aaye-to-halka-yoga",
      title: "जिन रातों नींद नहीं आती, उनके लिए हल्का योग",
      description:
        "Imotara के Yoga में \"नींद नहीं आ रही\" पर टैप करें: तीन आराम वाले आसन, तीन धीमे प्राणायाम और दो मुद्राएँ — रात में कोई ऊर्जा बढ़ाने वाला अभ्यास नहीं। चित्र, सरल क़दम और एक शांत आवाज़।",
      tags: ["Hindi", "हिन्दी", "योग", "नींद", "प्राणायाम", "मुद्रा"],
      body: [
        {
          p: [
            "रात हो चुकी है। बत्तियाँ बंद हैं, पर मन अब भी काम पर है — कल की मीटिंग, बिना जवाब का मैसेज, एक चिंता जो बैठती नहीं।",
            "Imotara के **योग और मुद्राएँ** (Yoga) में **\"नींद नहीं आ रही\"** पर एक टैप आपको ठीक इसी पल के लिए बना एक छोटा, शांत क्रम देता है।",
          ],
        },
        {
          h: "इस क्रम में क्या है",
          list: [
            "**तीन आराम वाले आसन**: विपरीत करणी (दीवार पर पैर), सुप्त बद्धकोणासन और शवासन",
            "**तीन धीमे प्राणायाम**: भ्रामरी, चन्द्र भेदन (बाएँ नथुने से साँस) और दीर्घ श्वास",
            "**दो मुद्राएँ**: ध्यान और आदि — लेटे हुए हाथों के लिए",
          ],
          p: [
            "उतना ही ज़रूरी है कि क्या नहीं है। Imotara **रात में ऊर्जा बढ़ाने वाले प्राणायाम नहीं दिखाता**, जैसे कपालभाति, क्योंकि वे शरीर को जगा देते हैं।",
          ],
        },
        { shot: true },
        {
          h: "पहले सुरक्षा के सवाल",
          p: [
            "कुछ भी शुरू करने से पहले Imotara कुछ सरल सवाल पूछता है: क्या आप गर्भवती हैं, ब्लड प्रेशर या दिल की तकलीफ़, घुटने या कमर की समस्या, हाल की सर्जरी या चोट? किसी का भी जवाब हाँ हो, तो सिर्फ़ सबसे हल्के अभ्यास दिखते हैं।",
          ],
        },
        {
          h: "अँधेरे में एक आवाज़",
          p: [
            "रात में स्क्रीन पढ़ने की ज़रूरत नहीं। स्टार्ट दबाइए — एक शांत आवाज़ आपकी भाषा में हर क़दम पर ले चलती है और साँसें गिनती है। आप बस सुनिए और करते जाइए।",
          ],
        },
      ],
      shotCaption: "\"नींद नहीं आ रही\" के बाद Imotara पहले कुछ सुरक्षा सवाल पूछता है",
      note: "Imotara का योग इलाज नहीं है और नींद की समस्या ठीक नहीं करता। अगर हफ़्तों से ठीक से नींद नहीं आई, तो डॉक्टर से ज़रूर मिलें। गंभीर स्वास्थ्य समस्या हो तो प्रशिक्षित योग शिक्षक के साथ अभ्यास करें।",
    },
    bn: {
      slug: "ghum-na-ele-halka-yoga",
      title: "যে রাতে ঘুম আসে না, তার জন্য হালকা যোগ",
      description:
        "Imotara-র Yoga-তে \"ঘুম আসছে না\" টিপুন: তিনটে বিশ্রামের আসন, তিনটে ধীর প্রাণায়াম আর দুটো মুদ্রা — রাতে কোনো শক্তি জাগানো অভ্যাস নয়। ছবি, সহজ ধাপ আর এক শান্ত কণ্ঠ।",
      tags: ["Bengali", "বাংলা", "যোগ", "ঘুম", "প্রাণায়াম", "মুদ্রা"],
      body: [
        {
          p: [
            "রাত হয়ে গেছে। আলো নেভানো, কিন্তু মন এখনও কাজে ব্যস্ত — কালকের মিটিং, উত্তর না দেওয়া একটা মেসেজ, একটা দুশ্চিন্তা যা থামতে চায় না।",
            "Imotara-র **যোগ ও মুদ্রা** (Yoga) অংশে **\"ঘুম আসছে না\"**-তে একটা টিপ দিলেই পাবেন ঠিক এই মুহূর্তের জন্য তৈরি এক ছোট, শান্ত রুটিন।",
          ],
        },
        {
          h: "রুটিনে কী আছে",
          list: [
            "**তিনটে বিশ্রামের আসন**: বিপরীত করণী (দেওয়ালে পা তুলে), সুপ্ত বদ্ধকোণাসন আর শবাসন",
            "**তিনটে ধীর প্রাণায়াম**: ভ্রামরী, চন্দ্রভেদন (বাঁ নাক দিয়ে শ্বাস) আর দীর্ঘ শ্বাস",
            "**দুটো মুদ্রা**: ধ্যান আর আদি — শুয়ে থাকার সময় হাতের জন্য",
          ],
          p: [
            "কী নেই, সেটাও সমান জরুরি। Imotara **রাতে কোনো শক্তি জাগানো প্রাণায়াম দেখায় না**, যেমন কপালভাতি, কারণ তা শরীরকে জাগিয়ে তোলে।",
          ],
        },
        { shot: true },
        {
          h: "আগে নিরাপত্তার প্রশ্ন",
          p: [
            "কিছু শুরুর আগে Imotara কয়েকটা সহজ প্রশ্ন করে: আপনি কি অন্তঃসত্ত্বা, প্রেশার বা হার্টের সমস্যা আছে কি, হাঁটু বা কোমরের সমস্যা, সাম্প্রতিক অস্ত্রোপচার বা আঘাত? কোনোটায় হ্যাঁ বললে শুধু সবচেয়ে হালকা অভ্যাস দেখায়।",
          ],
        },
        {
          h: "অন্ধকারে একটা কণ্ঠ",
          p: [
            "রাতে স্ক্রিন পড়ার দরকার নেই। স্টার্ট টিপুন — এক শান্ত কণ্ঠ আপনার ভাষায় প্রতিটি ধাপে নিয়ে যাবে আর শ্বাস গুনে দেবে। আপনি শুধু শুনুন আর করুন।",
          ],
        },
      ],
      shotCaption: "\"ঘুম আসছে না\"-র পরে Imotara আগে কয়েকটা নিরাপত্তার প্রশ্ন করে",
      note: "Imotara-র যোগ চিকিৎসা নয়, ঘুমের সমস্যা সারায় না। কয়েক সপ্তাহ ধরে ভালো ঘুম না হলে ডাক্তার দেখান। গুরুতর শারীরিক সমস্যায় প্রশিক্ষিত যোগ শিক্ষকের সঙ্গে অভ্যাস করুন।",
    },
    es: {
      slug: "yoga-suave-para-noches-sin-dormir",
      title: "Yoga suave para las noches en que no puedes dormir",
      description:
        "Toca \"No puedo dormir\" en el Yoga de Imotara y tendrás tres posturas de descanso, tres respiraciones lentas y dos mudras, sin prácticas que activen de noche. Imágenes, pasos sencillos y una voz tranquila.",
      tags: ["Español", "Yoga", "Dormir", "Pranayama", "Mudra"],
      body: [
        {
          p: [
            "Es tarde. Las luces están apagadas, pero tu mente sigue trabajando: la reunión de mañana, un mensaje sin responder, una preocupación que no se calma.",
            "En **Yoga y mudras** de Imotara, un toque en **\"No puedo dormir\"** te da una rutina corta y tranquila hecha justo para este momento.",
          ],
        },
        {
          h: "Qué incluye la rutina",
          list: [
            "**Tres posturas de descanso**: Viparita Karani (piernas en la pared), Supta Baddha Konasana (mariposa tumbada) y Shavasana (descanso total)",
            "**Tres respiraciones lentas**: Bhramari (respiración de la abeja), Chandra Bhedana (por la fosa nasal izquierda) y Dirgha Shwasa (respiración en tres partes)",
            "**Dos mudras**: Dhyana y Adi, para las manos mientras descansas",
          ],
          p: [
            "Igual de importante es lo que queda fuera: Imotara **no muestra respiraciones que activan por la noche**, como Kapalabhati, porque despiertan el cuerpo.",
          ],
        },
        { shot: true },
        {
          h: "Primero, preguntas de seguridad",
          p: [
            "Antes de nada, Imotara hace unas preguntas sencillas: ¿estás embarazada?, ¿tienes problemas de tensión o del corazón, de rodillas o de espalda, una operación o lesión reciente? Si respondes que sí a alguna, solo muestra las prácticas más suaves.",
          ],
        },
        {
          h: "Una voz en la oscuridad",
          p: [
            "De noche no hace falta leer una pantalla. Pulsa empezar y una voz tranquila te guía en cada paso y cuenta las respiraciones, en tu idioma. Tú solo escuchas y sigues.",
          ],
        },
      ],
      shotCaption: "Después de \"No puedo dormir\", Imotara hace primero unas preguntas de seguridad",
      note: "El yoga de Imotara no es un tratamiento médico y no cura los problemas de sueño. Si llevas semanas durmiendo mal, consulta a un médico. Con un problema de salud serio, practica con un profesor de yoga formado.",
    },
    ar: {
      slug: "yoga-latif-lilayali-bila-nawm",
      title: "يوغا لطيفة لليالي التي لا تستطيع فيها النوم",
      description:
        "اضغط \"لا أستطيع النوم\" في يوغا إيموتارا لتحصل على ثلاث وضعيات راحة وثلاثة تمارين تنفّس بطيئة ومودرتين، دون أي تمرين منشّط في الليل. صور وخطوات بسيطة وصوت هادئ يرشدك.",
      tags: ["العربية", "يوغا", "النوم", "تنفّس", "مودرا"],
      body: [
        {
          p: [
            "الوقت متأخر. الأضواء مطفأة، لكن ذهنك ما زال يعمل: اجتماع الغد، رسالة لم تردّ عليها، قلق لا يهدأ.",
            "في **اليوغا والمودرا** في إيموتارا، لمسة واحدة على **\"لا أستطيع النوم\"** تمنحك روتينًا قصيرًا وهادئًا صُمّم لهذه اللحظة بالذات.",
          ],
        },
        {
          h: "ماذا يضم الروتين",
          list: [
            "**ثلاث وضعيات راحة**: فيباريتا كاراني (الساقان على الحائط)، وسوبتا بادها كوناسانا (الفراشة المستلقية)، وشافاسانا (الراحة التامة)",
            "**ثلاثة تمارين تنفّس بطيئة**: بهراماري (تنفّس النحلة)، وتشاندرا بهيدانا (من فتحة الأنف اليسرى)، وديرغا شواسا (التنفّس على ثلاث مراحل)",
            "**مودرتان**: ديانا وآدي، لليدين وأنت مستلقٍ",
          ],
          p: [
            "ومهم بالقدر نفسه ما تُرك خارجه: لا يعرض إيموتارا **أي تنفّس منشّط في الليل**، مثل كابالابهاتي، لأنه يوقظ الجسم.",
          ],
        },
        { shot: true },
        {
          h: "أسئلة السلامة أولًا",
          p: [
            "قبل أي شيء، يسأل إيموتارا أسئلة بسيطة: هل أنتِ حامل؟ هل لديك مشكلة في ضغط الدم أو القلب، أو في الركبتين أو الظهر، أو عملية أو إصابة حديثة؟ إن أجبت بنعم عن أي منها، فلن يعرض إلا أخفّ التمارين.",
          ],
        },
        {
          h: "صوت في الظلام",
          p: [
            "لا تحتاج إلى قراءة شاشة في الليل. اضغط ابدأ، فيرشدك صوت هادئ في كل خطوة ويعدّ الأنفاس بلغتك. أنت تستمع وتتبع فقط.",
          ],
        },
      ],
      shotCaption: "بعد \"لا أستطيع النوم\"، يسأل إيموتارا أولًا بعض أسئلة السلامة",
      note: "يوغا إيموتارا ليست علاجًا طبيًا ولا تشفي مشكلات النوم. إن كنت لا تنام جيدًا منذ أسابيع، فراجع طبيبًا. ومع مشكلة صحية خطيرة، مارس اليوغا مع معلّم يوغا مدرَّب.",
    },
  },
};

export const yogaBreath: FeatureTopic = {
  key: "yoga-breath",
  emoji: "🌬️",
  category: "Mindfulness",
  readingTime: 4,
  date: DATE,
  href: "/yoga",
  text: {
    en: {
      slug: "pranayama-with-a-voice-that-counts",
      title: "Pranayama with a voice that counts for you",
      description:
        "Ten breathing practices in Imotara's Yoga, from Anulom Vilom and Bhramari to Ujjayi and Shitali. A soft circle grows and shrinks with your breath, and a calm voice counts, so you can close your eyes.",
      tags: ["Pranayama", "Breathing", "Yoga", "Anxiety", "Focus"],
      body: [
        {
          p: [
            "Most of us know slow breathing helps. What goes wrong is the counting. Was that four seconds or six? Did I hold too long? After a minute we give up, or start thinking about something else.",
            "In Imotara's **Yoga**, the **pranayama** practices come with a voice that counts for you.",
          ],
        },
        {
          h: "Ten breathing practices, by their real names",
          list: [
            "**Dirgha Shwasa**, the three-part breath, a good first step",
            "**Anulom Vilom**, alternate-nostril breathing",
            "**Bhramari**, the humming bee breath",
            "**Sama Vritti**, the even breath",
            "**Ujjayi**, the ocean breath, and **Shitali**, the cooling breath",
            "**Udgeeth**, slow Om chanting",
            "**Chandra Bhedana** and more, each with who should not do it",
          ],
        },
        { shot: true },
        {
          h: "Close your eyes and follow",
          p: [
            "Press start. A soft circle on the screen grows as you breathe in and shrinks as you breathe out, and a calm voice counts in your language. You can pause, go to the next step, or run a whole short routine without touching the screen.",
            "Five minutes before a meeting, an exam or sleep is enough.",
          ],
        },
        {
          h: "Honest about the strong ones",
          p: [
            "Some practices, like **Kapalabhati**, are strong. Imotara says plainly who should not do them, such as during pregnancy or with high blood pressure, and never suggests them at night.",
          ],
        },
      ],
      shotCaption: "Yoga in Imotara: pick a feeling, or browse postures, breathing and mudras",
      note: "Breathing practices are not a medical treatment. Stop if you feel dizzy or short of breath. With a serious health condition, practise with a trained yoga teacher.",
    },
    hi: {
      slug: "ginti-karne-wali-awaz-ke-saath-pranayam",
      title: "प्राणायाम, एक आवाज़ के साथ जो आपके लिए गिनती करती है",
      description:
        "Imotara के Yoga में दस प्राणायाम — अनुलोम विलोम और भ्रामरी से उज्जायी और शीतली तक। एक नरम गोला आपकी साँस के साथ बढ़ता-घटता है और एक शांत आवाज़ गिनती करती है, ताकि आप आँखें बंद कर सकें।",
      tags: ["Hindi", "हिन्दी", "प्राणायाम", "साँस", "योग", "चिंता"],
      body: [
        {
          p: [
            "हम में से ज़्यादातर जानते हैं कि धीमी साँस मदद करती है। गड़बड़ गिनती में होती है। चार सेकंड हुए या छह? ज़्यादा देर रोक ली? एक मिनट बाद हम छोड़ देते हैं, या कुछ और सोचने लगते हैं।",
            "Imotara के **योग और मुद्राएँ** (Yoga) में **प्राणायाम** के साथ एक आवाज़ है जो आपके लिए गिनती करती है।",
          ],
        },
        {
          h: "दस प्राणायाम, अपने असली नामों से",
          list: [
            "**दीर्घ श्वास** — तीन हिस्सों वाली साँस, शुरुआत के लिए अच्छी",
            "**अनुलोम विलोम** — एक-एक नथुने से साँस",
            "**भ्रामरी** — भौंरे जैसी गुनगुनाहट वाली साँस",
            "**सम वृत्ति** — बराबर साँस",
            "**उज्जायी** — समुद्र जैसी साँस, और **शीतली** — ठंडक देने वाली साँस",
            "**उद्गीथ** — धीमा ॐ जप",
            "**चन्द्र भेदन** और भी — हर एक के साथ यह भी कि किसे नहीं करना चाहिए",
          ],
        },
        { shot: true },
        {
          h: "आँखें बंद कीजिए और साथ चलिए",
          p: [
            "स्टार्ट दबाइए। स्क्रीन पर एक नरम गोला साँस लेते समय बढ़ता है और छोड़ते समय घटता है, और एक शांत आवाज़ आपकी भाषा में गिनती करती है। रुकें, अगले क़दम पर जाएँ, या पूरा छोटा क्रम स्क्रीन छुए बिना चलाएँ।",
            "मीटिंग, परीक्षा या नींद से पहले पाँच मिनट काफ़ी हैं।",
          ],
        },
        {
          h: "तेज़ अभ्यासों के बारे में साफ़ बात",
          p: [
            "कुछ अभ्यास, जैसे **कपालभाति**, तेज़ हैं। Imotara साफ़ बताता है कि किसे ये नहीं करने चाहिए — जैसे गर्भावस्था में या हाई ब्लड प्रेशर में — और रात में इन्हें कभी नहीं सुझाता।",
          ],
        },
      ],
      shotCaption: "Imotara में योग: भावना चुनें, या आसन, साँस और मुद्राएँ देखें",
      note: "प्राणायाम इलाज नहीं है। चक्कर आए या साँस फूले तो रुक जाइए। गंभीर स्वास्थ्य समस्या हो तो प्रशिक्षित योग शिक्षक के साथ अभ्यास करें।",
    },
    bn: {
      slug: "gune-deoa-kontho-soho-pranayam",
      title: "প্রাণায়াম, এমন এক কণ্ঠের সঙ্গে যে আপনার হয়ে গুনে দেয়",
      description:
        "Imotara-র Yoga-তে দশটি প্রাণায়াম — অনুলোম বিলোম আর ভ্রামরী থেকে উজ্জায়ী আর শীতলী। একটা নরম বৃত্ত আপনার শ্বাসের সঙ্গে বাড়ে-কমে, আর এক শান্ত কণ্ঠ গোনে, যাতে আপনি চোখ বন্ধ রাখতে পারেন।",
      tags: ["Bengali", "বাংলা", "প্রাণায়াম", "শ্বাস", "যোগ", "দুশ্চিন্তা"],
      body: [
        {
          p: [
            "আমরা বেশিরভাগই জানি ধীর শ্বাস কাজে দেয়। গোলমাল হয় গোনায়। চার সেকেন্ড হলো না ছয়? বেশিক্ষণ ধরে রাখলাম? এক মিনিট পরে ছেড়ে দিই, বা অন্য কিছু ভাবতে শুরু করি।",
            "Imotara-র **যোগ ও মুদ্রা** (Yoga) অংশে **প্রাণায়ামের** সঙ্গে আছে এক কণ্ঠ, যে আপনার হয়ে গুনে দেয়।",
          ],
        },
        {
          h: "দশটি প্রাণায়াম, তাদের আসল নামে",
          list: [
            "**দীর্ঘ শ্বাস** — তিন ভাগের শ্বাস, শুরু করার জন্য ভালো",
            "**অনুলোম বিলোম** — এক এক নাক দিয়ে পালা করে শ্বাস",
            "**ভ্রামরী** — ভ্রমরের মতো গুনগুন শ্বাস",
            "**সম বৃত্তি** — সমান শ্বাস",
            "**উজ্জায়ী** — সমুদ্রের মতো শ্বাস, আর **শীতলী** — ঠান্ডা করা শ্বাস",
            "**উদ্গীথ** — ধীর ওঁ জপ",
            "**চন্দ্রভেদন** আর আরও — প্রতিটির সঙ্গে লেখা কার করা উচিত নয়",
          ],
        },
        { shot: true },
        {
          h: "চোখ বন্ধ করুন, সঙ্গে চলুন",
          p: [
            "স্টার্ট টিপুন। স্ক্রিনে একটা নরম বৃত্ত শ্বাস নেওয়ার সময় বাড়ে আর ছাড়ার সময় কমে, আর এক শান্ত কণ্ঠ আপনার ভাষায় গোনে। থামান, পরের ধাপে যান, বা স্ক্রিন না ছুঁয়েই পুরো ছোট রুটিন চালান।",
            "মিটিং, পরীক্ষা বা ঘুমের আগে পাঁচ মিনিটই যথেষ্ট।",
          ],
        },
        {
          h: "জোরালো অভ্যাস নিয়ে সৎ কথা",
          p: [
            "কিছু অভ্যাস, যেমন **কপালভাতি**, জোরালো। Imotara স্পষ্ট বলে কার এগুলো করা উচিত নয় — যেমন অন্তঃসত্ত্বা অবস্থায় বা উচ্চ রক্তচাপে — আর রাতে কখনো এগুলো দেখায় না।",
          ],
        },
      ],
      shotCaption: "Imotara-র যোগ: অনুভূতি বাছুন, বা আসন, শ্বাস আর মুদ্রা দেখুন",
      note: "প্রাণায়াম চিকিৎসা নয়। মাথা ঘুরলে বা শ্বাসকষ্ট হলে থামুন। গুরুতর শারীরিক সমস্যায় প্রশিক্ষিত যোগ শিক্ষকের সঙ্গে অভ্যাস করুন।",
    },
    es: {
      slug: "pranayama-con-una-voz-que-cuenta",
      title: "Pranayama con una voz que cuenta por ti",
      description:
        "Diez prácticas de respiración en el Yoga de Imotara, de Anulom Vilom y Bhramari a Ujjayi y Shitali. Un círculo suave crece y se encoge con tu respiración y una voz tranquila cuenta, para que puedas cerrar los ojos.",
      tags: ["Español", "Pranayama", "Respiración", "Yoga", "Ansiedad"],
      body: [
        {
          p: [
            "Casi todos sabemos que respirar despacio ayuda. Lo que falla es contar. ¿Fueron cuatro segundos o seis? ¿Aguanté demasiado? Al minuto lo dejamos, o empezamos a pensar en otra cosa.",
            "En **Yoga y mudras** de Imotara, las prácticas de **pranayama** vienen con una voz que cuenta por ti.",
          ],
        },
        {
          h: "Diez prácticas de respiración, con sus nombres reales",
          list: [
            "**Dirgha Shwasa**, la respiración en tres partes, un buen primer paso",
            "**Anulom Vilom**, respiración alterna por las fosas nasales",
            "**Bhramari**, la respiración de la abeja",
            "**Sama Vritti**, la respiración igual",
            "**Ujjayi**, la respiración del océano, y **Shitali**, la respiración refrescante",
            "**Udgeeth**, el canto lento del Om",
            "**Chandra Bhedana** y más, cada una con quién no debe hacerla",
          ],
        },
        { shot: true },
        {
          h: "Cierra los ojos y sigue",
          p: [
            "Pulsa empezar. Un círculo suave en la pantalla crece al inspirar y se encoge al espirar, y una voz tranquila cuenta en tu idioma. Puedes pausar, pasar al siguiente paso o hacer toda una rutina corta sin tocar la pantalla.",
            "Cinco minutos antes de una reunión, un examen o de dormir son suficientes.",
          ],
        },
        {
          h: "Sinceros con las prácticas fuertes",
          p: [
            "Algunas prácticas, como **Kapalabhati**, son fuertes. Imotara dice claramente quién no debe hacerlas, por ejemplo durante el embarazo o con la tensión alta, y nunca las sugiere de noche.",
          ],
        },
      ],
      shotCaption: "Yoga en Imotara: elige un sentimiento o explora posturas, respiración y mudras",
      note: "Las prácticas de respiración no son un tratamiento médico. Para si te mareas o te falta el aire. Con un problema de salud serio, practica con un profesor de yoga formado.",
    },
    ar: {
      slug: "pranayama-maa-sawt-yaudd-laka",
      title: "براناياما مع صوت يعدّ عنك",
      description:
        "عشرة تمارين تنفّس في يوغا إيموتارا، من أنولوم فيلوم وبهراماري إلى أوجايي وشيتالي. دائرة ناعمة تكبر وتصغر مع أنفاسك، وصوت هادئ يعدّ، فتستطيع أن تغمض عينيك.",
      tags: ["العربية", "براناياما", "تنفّس", "يوغا", "قلق"],
      body: [
        {
          p: [
            "يعرف معظمنا أن التنفّس البطيء يساعد. المشكلة في العدّ. هل كانت أربع ثوانٍ أم ست؟ هل حبست النفس طويلًا؟ بعد دقيقة نتوقف، أو نبدأ التفكير في شيء آخر.",
            "في **اليوغا والمودرا** في إيموتارا، تأتي تمارين **البراناياما** مع صوت يعدّ عنك.",
          ],
        },
        {
          h: "عشرة تمارين تنفّس بأسمائها الحقيقية",
          list: [
            "**ديرغا شواسا**، التنفّس على ثلاث مراحل، بداية جيدة",
            "**أنولوم فيلوم**، التنفّس بالتناوب بين فتحتي الأنف",
            "**بهراماري**، تنفّس النحلة الطنّانة",
            "**ساما فريتي**، التنفّس المتساوي",
            "**أوجايي**، تنفّس المحيط، و**شيتالي**، التنفّس المبرِّد",
            "**أودغيث**، ترديد \"أوم\" ببطء",
            "**تشاندرا بهيدانا** وغيرها، ومع كل واحد من لا ينبغي له ممارسته",
          ],
        },
        { shot: true },
        {
          h: "أغمض عينيك واتبع",
          p: [
            "اضغط ابدأ. دائرة ناعمة على الشاشة تكبر حين تشهق وتصغر حين تزفر، وصوت هادئ يعدّ بلغتك. يمكنك الإيقاف، أو الانتقال إلى الخطوة التالية، أو إكمال روتين قصير كامل دون لمس الشاشة.",
            "خمس دقائق قبل اجتماع أو امتحان أو قبل النوم تكفي.",
          ],
        },
        {
          h: "صراحة بشأن التمارين القوية",
          p: [
            "بعض التمارين، مثل **كابالابهاتي**، قوية. يقول إيموتارا بوضوح من لا ينبغي له ممارستها، كما في الحمل أو مع ارتفاع ضغط الدم، ولا يقترحها أبدًا في الليل.",
          ],
        },
      ],
      shotCaption: "اليوغا في إيموتارا: اختر شعورًا، أو تصفّح الوضعيات والتنفّس والمودرا",
      note: "تمارين التنفّس ليست علاجًا طبيًا. توقّف إن شعرت بدوار أو ضيق في التنفّس. ومع مشكلة صحية خطيرة، مارس مع معلّم يوغا مدرَّب.",
    },
  },
};

export const YOGA_TOPICS: FeatureTopic[] = [yogaSleep, yogaBreath];
