// src/content/blog/features/calm.ts — Breathing & grounding (2 posts) and Voice (2 posts), 5 languages each.
// Facts (02 Jan 2027): BreathingWidget patterns "Box (4-4-4-4)", "4-7-8 Calming", "Simple (4-0-6-0)";
// sound Silent / Bell / Rain / Ocean; the ☰ menu's Breathing tile opens /chat?breathe=1. The widget's words
// are English-only for now. "70 reflection and grounding exercises" the companion walks you through
// (exact wording — never CBT / DBT / therapy / evidence-based).
// Voice: type or speak, replies read aloud, end by saying "stop" or "that's all for today" in your language;
// Banglish / Hinglish answered in the same style; তুই / তুমি / আপনি and तू / तुम / आप kept.
import type { FeatureTopic } from "./types";

const DATE = "2027-01-02";

export const breathingPatterns: FeatureTopic = {
  key: "breathing-patterns",
  emoji: "🫁",
  category: "Mindfulness",
  readingTime: 3,
  date: DATE,
  href: "/chat?breathe=1",
  text: {
    en: {
      slug: "three-breathing-patterns-box-4-7-8-simple",
      title: "Three breathing patterns for a racing mind: Box, 4-7-8 and Simple",
      description:
        "Imotara's breathing exercise guides you through Box breathing, 4-7-8 or a simple longer out-breath, with a soft circle and an optional bell, rain or ocean sound. One tap from the ☰ menu.",
      tags: ["Breathing", "Anxiety", "Box breathing", "4-7-8", "Calm"],
      body: [
        {
          p: [
            "When the heart is racing before an interview, or the mind will not stop at 2 a.m., the quickest thing you can change is your breath.",
            "Imotara has a small **breathing exercise** for those moments. Open the ☰ menu and tap **Breathing**, or tap the breathing button in the chat.",
          ],
        },
        {
          h: "Three patterns",
          list: [
            "**Box (4-4-4-4)**: breathe in for 4, hold for 4, out for 4, rest for 4. Steady and even",
            "**4-7-8 Calming**: in for 4, hold for 7, out for 8. A long, slow out-breath",
            "**Simple (4-0-6-0)**: in for 4, out for 6, no holding. The easiest place to start",
          ],
        },
        { shot: true },
        {
          h: "Follow the circle, choose a sound",
          p: [
            "A soft circle grows as you breathe in and shrinks as you breathe out, with the words \"Breathe in…\", \"Hold…\" and \"Breathe out…\". You can keep it silent, or add a gentle **bell**, **rain** or **ocean** sound. On a phone, a light vibration can mark each breath, so you can close your eyes.",
          ],
        },
        {
          h: "Then, if you want, talk",
          p: [
            "When you finish, the chat is right there. Many people find it easier to say what is wrong after a minute of slow breathing.",
          ],
        },
      ],
      shotCaption: "Imotara's breathing exercise, with its three patterns and sounds",
      note: "Breathing exercises are not a medical treatment. Breathe gently, and stop if you feel dizzy.",
    },
    hi: {
      slug: "teen-saans-ke-abhyas-box-4-7-8",
      title: "भागते मन के लिए साँस के तीन तरीके: Box, 4-7-8 और Simple",
      description:
        "Imotara का साँस का अभ्यास Box, 4-7-8 या लंबी साँस छोड़ने वाले आसान तरीके से ले चलता है — एक नरम गोले और घंटी, बारिश या समुद्र की आवाज़ के साथ। ☰ मेनू से एक टैप।",
      tags: ["Hindi", "हिन्दी", "साँस", "चिंता", "शांति"],
      body: [
        {
          p: [
            "जब इंटरव्यू से पहले दिल तेज़ धड़क रहा हो, या रात दो बजे मन रुक नहीं रहा हो, तो सबसे जल्दी जो बदला जा सकता है, वह है साँस।",
            "Imotara में ऐसे पलों के लिए एक छोटा **साँस का अभ्यास** है। ☰ मेनू खोलें और **साँस का अभ्यास** पर टैप करें, या चैट में साँस वाले बटन पर।",
          ],
        },
        {
          h: "तीन तरीके",
          list: [
            "**Box (4-4-4-4)**: 4 तक साँस लें, 4 तक रोकें, 4 तक छोड़ें, 4 तक आराम। स्थिर और बराबर",
            "**4-7-8 Calming**: 4 तक लें, 7 तक रोकें, 8 तक छोड़ें। लंबी, धीमी साँस छोड़ना",
            "**Simple (4-0-6-0)**: 4 तक लें, 6 तक छोड़ें, रोकना नहीं। शुरुआत के लिए सबसे आसान",
          ],
        },
        { shot: true },
        {
          h: "गोले के साथ चलें, आवाज़ चुनें",
          p: [
            "साँस लेते समय एक नरम गोला बढ़ता है और छोड़ते समय घटता है। चाहें तो चुप रखें, या हल्की **घंटी**, **बारिश** या **समुद्र** की आवाज़ जोड़ें। फ़ोन पर हर साँस पर हल्का कंपन भी हो सकता है, ताकि आप आँखें बंद रख सकें।",
            "अभी इस अभ्यास के शब्द अंग्रेज़ी में हैं।",
          ],
        },
        {
          h: "फिर, चाहें तो बात करें",
          p: [
            "ख़त्म होते ही चैट वहीं है। बहुत लोगों को एक मिनट की धीमी साँस के बाद अपनी बात कहना आसान लगता है।",
          ],
        },
      ],
      shotCaption: "Imotara का साँस का अभ्यास, तीन तरीकों और आवाज़ों के साथ",
      note: "साँस के अभ्यास इलाज नहीं हैं। धीरे साँस लें, और चक्कर आए तो रुक जाएँ।",
    },
    bn: {
      slug: "tinti-shwaser-dhoron-box-4-7-8",
      title: "ছুটতে থাকা মনের জন্য শ্বাসের তিনটে ধরন: Box, 4-7-8 আর Simple",
      description:
        "Imotara-র শ্বাসের অনুশীলন আপনাকে নিয়ে যায় Box, 4-7-8 বা লম্বা শ্বাস ছাড়ার সহজ ধরনে — এক নরম বৃত্ত আর ঘণ্টা, বৃষ্টি বা সমুদ্রের শব্দ সহ। ☰ মেনু থেকে একটা টিপ।",
      tags: ["Bengali", "বাংলা", "শ্বাস", "দুশ্চিন্তা", "শান্তি"],
      body: [
        {
          p: [
            "ইন্টারভিউয়ের আগে বুক ধড়ফড় করলে, বা রাত দুটোয় মন থামতে না চাইলে, সবচেয়ে তাড়াতাড়ি যা বদলানো যায় তা হলো শ্বাস।",
            "এমন মুহূর্তের জন্য Imotara-তে আছে একটা ছোট **শ্বাসের অনুশীলন**। ☰ মেনু খুলে **শ্বাসের অনুশীলন**-এ টিপুন, বা চ্যাটে শ্বাসের বোতামে।",
          ],
        },
        {
          h: "তিনটে ধরন",
          list: [
            "**Box (4-4-4-4)**: ৪ গুনে শ্বাস নিন, ৪ ধরে রাখুন, ৪ গুনে ছাড়ুন, ৪ বিশ্রাম। স্থির আর সমান",
            "**4-7-8 Calming**: ৪ গুনে নিন, ৭ ধরে রাখুন, ৮ গুনে ছাড়ুন। লম্বা, ধীর শ্বাস ছাড়া",
            "**Simple (4-0-6-0)**: ৪ গুনে নিন, ৬ গুনে ছাড়ুন, ধরে রাখা নেই। শুরু করার সবচেয়ে সহজ উপায়",
          ],
        },
        { shot: true },
        {
          h: "বৃত্তের সঙ্গে চলুন, শব্দ বেছে নিন",
          p: [
            "শ্বাস নেওয়ার সময় একটা নরম বৃত্ত বাড়ে, ছাড়ার সময় কমে। চাইলে নিঃশব্দ রাখুন, বা হালকা **ঘণ্টা**, **বৃষ্টি** বা **সমুদ্রের** শব্দ যোগ করুন। ফোনে প্রতিটি শ্বাসে হালকা কম্পনও হতে পারে, যাতে চোখ বন্ধ রাখতে পারেন।",
            "এখন এই অনুশীলনের লেখাগুলো ইংরেজিতে।",
          ],
        },
        {
          h: "তারপর, চাইলে কথা বলুন",
          p: [
            "শেষ হলেই চ্যাট সেখানেই। এক মিনিটের ধীর শ্বাসের পরে অনেকের কাছে মনের কথা বলা সহজ হয়।",
          ],
        },
      ],
      shotCaption: "Imotara-র শ্বাসের অনুশীলন, তিনটে ধরন আর শব্দ সহ",
      note: "শ্বাসের অনুশীলন চিকিৎসা নয়। আস্তে শ্বাস নিন, মাথা ঘুরলে থামুন।",
    },
    es: {
      slug: "tres-patrones-de-respiracion-caja-4-7-8",
      title: "Tres formas de respirar para una mente acelerada: Box, 4-7-8 y Simple",
      description:
        "El ejercicio de respiración de Imotara te guía con la respiración en caja, la 4-7-8 o una sencilla con la espiración más larga, con un círculo suave y un sonido opcional de campana, lluvia u océano. A un toque desde el menú ☰.",
      tags: ["Español", "Respiración", "Ansiedad", "Calma"],
      body: [
        {
          p: [
            "Cuando el corazón se acelera antes de una entrevista, o la mente no para a las dos de la mañana, lo más rápido que puedes cambiar es tu respiración.",
            "Imotara tiene un pequeño **ejercicio de respiración** para esos momentos. Abre el menú ☰ y toca **Respiración**, o toca el botón de respiración en el chat.",
          ],
        },
        {
          h: "Tres patrones",
          list: [
            "**Box (4-4-4-4)**: inspira 4, retén 4, espira 4, descansa 4. Estable y uniforme",
            "**4-7-8 Calming**: inspira 4, retén 7, espira 8. Una espiración larga y lenta",
            "**Simple (4-0-6-0)**: inspira 4, espira 6, sin retener. Lo más fácil para empezar",
          ],
        },
        { shot: true },
        {
          h: "Sigue el círculo, elige un sonido",
          p: [
            "Un círculo suave crece al inspirar y se encoge al espirar. Puedes dejarlo en silencio o añadir una **campana**, **lluvia** u **océano** suaves. En el teléfono, una vibración ligera puede marcar cada respiración, para que cierres los ojos.",
            "Por ahora las palabras de este ejercicio están en inglés.",
          ],
        },
        {
          h: "Después, si quieres, habla",
          p: [
            "Al terminar, el chat está ahí mismo. A mucha gente le resulta más fácil decir qué le pasa después de un minuto respirando despacio.",
          ],
        },
      ],
      shotCaption: "El ejercicio de respiración de Imotara, con sus tres patrones y sonidos",
      note: "Los ejercicios de respiración no son un tratamiento médico. Respira con suavidad y para si te mareas.",
    },
    ar: {
      slug: "thalath-turuq-lilttanaffus",
      title: "ثلاث طرق للتنفّس لعقل متسارع: Box و4-7-8 وSimple",
      description:
        "يرشدك تمرين التنفّس في إيموتارا عبر التنفّس المربّع أو 4-7-8 أو طريقة بسيطة بزفير أطول، مع دائرة ناعمة وصوت اختياري لجرس أو مطر أو بحر. بلمسة واحدة من القائمة ☰.",
      tags: ["العربية", "تنفّس", "قلق", "هدوء"],
      body: [
        {
          p: [
            "حين يتسارع القلب قبل مقابلة، أو لا يتوقف العقل في الثانية فجرًا، فأسرع ما يمكنك تغييره هو تنفّسك.",
            "في إيموتارا **تمرين تنفّس** صغير لتلك اللحظات. افتح القائمة ☰ واضغط **تمارين التنفس**، أو اضغط زر التنفّس في المحادثة.",
          ],
        },
        {
          h: "ثلاث طرق",
          list: [
            "**Box (4-4-4-4)**: شهيق 4، حبس 4، زفير 4، راحة 4. ثابت ومتساوٍ",
            "**4-7-8 Calming**: شهيق 4، حبس 7، زفير 8. زفير طويل وبطيء",
            "**Simple (4-0-6-0)**: شهيق 4، زفير 6، دون حبس. أسهل بداية",
          ],
        },
        { shot: true },
        {
          h: "اتبع الدائرة، واختر صوتًا",
          p: [
            "دائرة ناعمة تكبر مع الشهيق وتصغر مع الزفير. يمكنك إبقاؤها صامتة، أو إضافة صوت **جرس** أو **مطر** أو **بحر** هادئ. وعلى الهاتف، قد يميّز اهتزاز خفيف كل نفَس، فتستطيع أن تغمض عينيك.",
            "كلمات هذا التمرين بالإنجليزية حاليًا.",
          ],
        },
        {
          h: "ثم، إن أردت، تحدّث",
          p: [
            "حين تنتهي، تكون المحادثة هناك. يجد كثيرون أن قول ما يزعجهم أسهل بعد دقيقة من التنفّس البطيء.",
          ],
        },
      ],
      shotCaption: "تمرين التنفّس في إيموتارا، بطرقه الثلاث وأصواته",
      note: "تمارين التنفّس ليست علاجًا طبيًا. تنفّس بلطف، وتوقّف إن شعرت بدوار.",
    },
  },
};

export const groundingExercises: FeatureTopic = {
  key: "grounding-70",
  emoji: "🌿",
  category: "Mindfulness",
  readingTime: 3,
  date: DATE,
  href: "/chat",
  text: {
    en: {
      slug: "70-reflection-and-grounding-exercises",
      title: "70 reflection and grounding exercises, offered only when they fit",
      description:
        "Imotara's companion knows 70 reflection and grounding exercises and can walk you through one in the chat, step by step, when it fits what you are going through. Never a worksheet, never a lecture.",
      tags: ["Grounding", "Reflection", "Anxiety", "Overthinking", "Calm"],
      body: [
        {
          p: [
            "When you are overwhelmed, a long list of tips does not help. What helps is one small thing you can do right now, with someone beside you.",
            "That is how Imotara's companion uses its **70 reflection and grounding exercises**.",
          ],
        },
        {
          h: "One at a time, in the conversation",
          p: [
            "You talk as you normally would. If it fits, the companion may offer one short exercise, and walk you through it one step at a time, in the chat. For example:",
          ],
          list: [
            "**Grounding** for a spinning mind: slowly noticing what you can see, hear and touch around you",
            "**Reflection** for a tangled worry: writing the thought down, then asking what a kind friend would say about it",
            "**Calming the body**: a slow breath, or relaxing the shoulders and jaw",
          ],
        },
        { shot: true },
        {
          h: "Offered, never pushed",
          p: [
            "You can say \"not now\", and the conversation simply goes on. Imotara asks one good question rather than three, and keeps first replies short, so the exercise never feels like homework.",
          ],
        },
      ],
      shotCaption: "The chat in Imotara, where the companion can walk you through an exercise",
      note: "These exercises are for everyday stress and worry. They are not therapy and not treatment for any condition. If you are in danger or thinking of ending your life, please call your local emergency number; Imotara shows the crisis help lines for your country.",
    },
    hi: {
      slug: "70-chintan-aur-grounding-abhyas",
      title: "70 आत्म-चिंतन और ग्राउंडिंग अभ्यास — सिर्फ़ तब, जब सही लगें",
      description:
        "Imotara का साथी 70 आत्म-चिंतन और ग्राउंडिंग अभ्यास जानता है और चैट में ही, क़दम-दर-क़दम, उनमें से एक करा सकता है — जब वह आपकी स्थिति से मेल खाए। न कोई वर्कशीट, न कोई भाषण।",
      tags: ["Hindi", "हिन्दी", "ग्राउंडिंग", "चिंतन", "चिंता", "ज़्यादा सोचना"],
      body: [
        {
          p: [
            "जब मन बोझ से भरा हो, तो सुझावों की लंबी सूची मदद नहीं करती। मदद करती है एक छोटी चीज़ जो आप अभी कर सकें, किसी के साथ।",
            "Imotara का साथी अपने **70 आत्म-चिंतन और ग्राउंडिंग अभ्यास** इसी तरह इस्तेमाल करता है।",
          ],
        },
        {
          h: "एक समय में एक, बातचीत के बीच",
          p: [
            "आप वैसे ही बात करते हैं जैसे हमेशा। अगर सही लगे, तो साथी एक छोटा अभ्यास सुझा सकता है और चैट में एक-एक क़दम करके करा सकता है। जैसे:",
          ],
          list: [
            "घूमते मन के लिए **ग्राउंडिंग**: धीरे-धीरे देखना कि आसपास क्या दिख रहा है, क्या सुनाई दे रहा है, क्या छू पा रहे हैं",
            "उलझी चिंता के लिए **चिंतन**: विचार को लिख लेना, फिर सोचना कि कोई प्यारा दोस्त उसके बारे में क्या कहता",
            "**शरीर को शांत करना**: एक धीमी साँस, या कंधों और जबड़े को ढीला छोड़ना",
          ],
        },
        { shot: true },
        {
          h: "सुझाया जाता है, थोपा नहीं",
          p: [
            "आप कह सकते हैं \"अभी नहीं\", और बातचीत बस चलती रहती है। Imotara तीन सवालों की जगह एक अच्छा सवाल पूछता है और पहले जवाब छोटे रखता है, ताकि अभ्यास कभी होमवर्क जैसा न लगे।",
          ],
        },
      ],
      shotCaption: "Imotara की चैट, जहाँ साथी आपको कोई अभ्यास करा सकता है",
      note: "ये अभ्यास रोज़ के तनाव और चिंता के लिए हैं। ये थेरेपी नहीं हैं और किसी बीमारी का इलाज नहीं। अगर आप ख़तरे में हैं या अपनी जान लेने का सोच रहे हैं, तो कृपया अपने स्थानीय आपात नंबर पर फ़ोन करें; Imotara आपके देश की संकट हेल्पलाइन दिखाता है।",
    },
    bn: {
      slug: "70ti-atmochinta-o-grounding-onushilon",
      title: "৭০টি আত্মচিন্তা ও গ্রাউন্ডিং অনুশীলন — শুধু তখনই, যখন মানায়",
      description:
        "Imotara-র সঙ্গী ৭০টি আত্মচিন্তা ও গ্রাউন্ডিং অনুশীলন জানে, আর চ্যাটেই ধাপে ধাপে তার একটা করিয়ে দিতে পারে — যখন সেটা আপনার অবস্থার সঙ্গে মেলে। কোনো ওয়ার্কশিট নেই, কোনো উপদেশের বক্তৃতা নেই।",
      tags: ["Bengali", "বাংলা", "গ্রাউন্ডিং", "আত্মচিন্তা", "দুশ্চিন্তা", "বেশি ভাবা"],
      body: [
        {
          p: [
            "মন যখন ভারী হয়ে থাকে, তখন টিপসের লম্বা তালিকা কাজে দেয় না। কাজে দেয় একটা ছোট জিনিস যা এখনই করা যায়, কারও সঙ্গে।",
            "Imotara-র সঙ্গী তার **৭০টি আত্মচিন্তা ও গ্রাউন্ডিং অনুশীলন** ঠিক এভাবেই ব্যবহার করে।",
          ],
        },
        {
          h: "একবারে একটা, কথার মাঝেই",
          p: [
            "আপনি যেমন কথা বলেন, তেমনই বলুন। মানালে সঙ্গী একটা ছোট অনুশীলনের কথা বলতে পারে, আর চ্যাটেই এক এক ধাপে করিয়ে দিতে পারে। যেমন:",
          ],
          list: [
            "ঘুরপাক খাওয়া মনের জন্য **গ্রাউন্ডিং**: ধীরে ধীরে খেয়াল করা চারপাশে কী দেখছেন, কী শুনছেন, কী ছুঁতে পারছেন",
            "জট পাকানো দুশ্চিন্তার জন্য **আত্মচিন্তা**: ভাবনাটা লিখে ফেলা, তারপর ভাবা একজন দরদি বন্ধু এ নিয়ে কী বলত",
            "**শরীরকে শান্ত করা**: একটা ধীর শ্বাস, বা কাঁধ আর চোয়াল আলগা করে দেওয়া",
          ],
        },
        { shot: true },
        {
          h: "বলা হয়, চাপানো হয় না",
          p: [
            "আপনি বলতে পারেন \"এখন না\", আর কথা যেমন চলছিল চলবে। Imotara তিনটে প্রশ্নের বদলে একটা ভালো প্রশ্ন করে, আর প্রথম উত্তরগুলো ছোট রাখে, যাতে অনুশীলনটা কখনো হোমওয়ার্কের মতো না লাগে।",
          ],
        },
      ],
      shotCaption: "Imotara-র চ্যাট, যেখানে সঙ্গী আপনাকে একটা অনুশীলন করিয়ে দিতে পারে",
      note: "এই অনুশীলনগুলো রোজকার চাপ আর দুশ্চিন্তার জন্য। এগুলো থেরাপি নয়, কোনো রোগের চিকিৎসাও নয়। আপনি বিপদে থাকলে বা নিজের জীবন শেষ করার কথা ভাবলে, দয়া করে স্থানীয় জরুরি নম্বরে ফোন করুন; Imotara আপনার দেশের সংকটকালীন হেল্পলাইন দেখায়।",
    },
    es: {
      slug: "70-ejercicios-de-reflexion-y-anclaje",
      title: "70 ejercicios de reflexión y de anclaje, solo cuando encajan",
      description:
        "El acompañante de Imotara conoce 70 ejercicios de reflexión y de anclaje y puede guiarte en uno, paso a paso, en el chat, cuando encaja con lo que estás viviendo. Nunca una ficha, nunca un sermón.",
      tags: ["Español", "Anclaje", "Reflexión", "Ansiedad", "Calma"],
      body: [
        {
          p: [
            "Cuando estás desbordado, una larga lista de consejos no ayuda. Ayuda una sola cosa pequeña que puedas hacer ahora, con alguien a tu lado.",
            "Así usa el acompañante de Imotara sus **70 ejercicios de reflexión y de anclaje**.",
          ],
        },
        {
          h: "De uno en uno, dentro de la conversación",
          p: [
            "Hablas como siempre. Si encaja, el acompañante puede proponerte un ejercicio corto y guiarte paso a paso en el chat. Por ejemplo:",
          ],
          list: [
            "**Anclaje** para una mente que da vueltas: notar despacio lo que puedes ver, oír y tocar a tu alrededor",
            "**Reflexión** para una preocupación enredada: escribir el pensamiento y preguntarte qué diría de él un amigo cariñoso",
            "**Calmar el cuerpo**: una respiración lenta, o relajar los hombros y la mandíbula",
          ],
        },
        { shot: true },
        {
          h: "Se ofrece, nunca se impone",
          p: [
            "Puedes decir \"ahora no\" y la conversación sigue sin más. Imotara hace una buena pregunta en lugar de tres y mantiene cortas las primeras respuestas, para que el ejercicio nunca parezca deberes.",
          ],
        },
      ],
      shotCaption: "El chat de Imotara, donde el acompañante puede guiarte en un ejercicio",
      note: "Estos ejercicios son para el estrés y las preocupaciones del día a día. No son terapia ni tratamiento de ninguna condición. Si estás en peligro o piensas en quitarte la vida, llama al número de emergencias de tu país; Imotara muestra las líneas de ayuda en crisis de tu país.",
    },
    ar: {
      slug: "70-tamrinan-liltaammul-waltathbit",
      title: "70 تمرينًا للتأمل والتثبيت، تُقدَّم فقط حين تناسبك",
      description:
        "يعرف رفيق إيموتارا 70 تمرينًا للتأمل والتثبيت، ويمكنه أن يرشدك في أحدها خطوة بخطوة داخل المحادثة، حين يناسب ما تمرّ به. لا أوراق عمل ولا مواعظ.",
      tags: ["العربية", "تثبيت", "تأمل", "قلق", "هدوء"],
      body: [
        {
          p: [
            "حين تكون مثقلًا، لا تساعدك قائمة طويلة من النصائح. ما يساعد هو شيء صغير واحد تستطيع فعله الآن، مع أحد بجانبك.",
            "هكذا يستعمل رفيق إيموتارا **70 تمرينًا للتأمل والتثبيت**.",
          ],
        },
        {
          h: "واحدًا تلو الآخر، داخل المحادثة",
          p: [
            "تتحدّث كعادتك. وإن كان ذلك مناسبًا، قد يقترح الرفيق تمرينًا قصيرًا ويرشدك فيه خطوة بخطوة في المحادثة. مثلًا:",
          ],
          list: [
            "**التثبيت** لعقل يدور: أن تلاحظ ببطء ما تراه وتسمعه وتلمسه حولك",
            "**التأمل** لقلق متشابك: أن تكتب الفكرة، ثم تسأل ماذا كان سيقول عنها صديق لطيف",
            "**تهدئة الجسد**: نفَس بطيء، أو إرخاء الكتفين والفك",
          ],
        },
        { shot: true },
        {
          h: "يُقترح ولا يُفرض",
          p: [
            "يمكنك أن تقول \"ليس الآن\"، فتستمر المحادثة ببساطة. يسأل إيموتارا سؤالًا جيدًا واحدًا بدل ثلاثة، ويبقي ردوده الأولى قصيرة، فلا يبدو التمرين واجبًا منزليًا أبدًا.",
          ],
        },
      ],
      shotCaption: "المحادثة في إيموتارا، حيث يمكن للرفيق أن يرشدك في تمرين",
      note: "هذه التمارين للضغط والقلق اليوميين. ليست علاجًا نفسيًا ولا علاجًا لأي حالة. إن كنت في خطر أو تفكّر في إنهاء حياتك، فاتصل برقم الطوارئ في بلدك؛ ويعرض إيموتارا خطوط المساعدة في الأزمات لبلدك.",
    },
  },
};

export const voiceHandsFree: FeatureTopic = {
  key: "voice-handsfree",
  emoji: "🗣️",
  category: "Product",
  readingTime: 3,
  date: DATE,
  href: "/chat",
  text: {
    en: {
      slug: "a-hands-free-conversation-in-22-languages",
      title: "Just talk: a hands-free conversation in 22 languages",
      description:
        "Some days you do not want to type. In Imotara you can simply speak, and the companion answers aloud in a natural voice. Say \"stop\" or \"that's all for today\" when you are done.",
      tags: ["Voice", "Talk", "22 languages", "Hands-free", "Elders"],
      body: [
        {
          p: [
            "Typing your feelings can feel like filling in a form. Saying them out loud is different. It is closer to how we talk to someone who is sitting with us.",
            "In Imotara you can **just talk**.",
          ],
        },
        {
          h: "Speak, listen, speak again",
          p: [
            "Tap the microphone and say what is on your mind. The companion answers, and its reply is **read aloud in a natural voice**. Then it listens again. You can keep going without touching the screen: while cooking, while walking, or lying in the dark.",
          ],
        },
        { shot: true },
        {
          h: "In the language you think in",
          p: [
            "Speak in any of Imotara's 22 languages: eleven Indian languages, from Bengali and Hindi to Tamil, Malayalam and Odia, plus English, Arabic, Hebrew, Spanish, French, German, Portuguese, Russian, Chinese, Japanese and Indonesian. The reply comes back in the same language, in the everyday way people speak it.",
          ],
        },
        {
          h: "Stop whenever you like",
          p: [
            "When you are done, say **\"stop\"** or **\"that's all for today\"** in your own language, or tap the button. The conversation ends there.",
          ],
        },
      ],
      shotCaption: "Talking with Imotara: tap the microphone and speak",
      note: "Voice needs an internet connection and the microphone permission. What you say goes to our service providers so it can be answered; your conversations are kept in your browser or on your phone, and backup is your choice.",
    },
    hi: {
      slug: "22-bhashaon-mein-bina-haath-lagaye-baat",
      title: "बस बोलिए: 22 भाषाओं में बिना हाथ लगाए बातचीत",
      description:
        "कुछ दिन टाइप करने का मन नहीं होता। Imotara में आप बस बोल सकते हैं, और साथी एक स्वाभाविक आवाज़ में जवाब देता है। बात पूरी हो जाए तो कहिए \"बस\" या \"आज के लिए इतना ही\"।",
      tags: ["Hindi", "हिन्दी", "आवाज़", "बातचीत", "22 भाषाएँ", "बुज़ुर्ग"],
      body: [
        {
          p: [
            "अपनी भावनाएँ टाइप करना कभी-कभी फ़ॉर्म भरने जैसा लगता है। उन्हें बोलना अलग है — वैसा ही, जैसे किसी पास बैठे इंसान से बात करना।",
            "Imotara में आप **बस बोल** सकते हैं।",
          ],
        },
        {
          h: "बोलिए, सुनिए, फिर बोलिए",
          p: [
            "माइक पर टैप करें और जो मन में है, कहें। साथी जवाब देता है, और उसका जवाब **एक स्वाभाविक आवाज़ में पढ़कर सुनाया जाता है**। फिर वह दोबारा सुनता है। आप स्क्रीन छुए बिना बात जारी रख सकते हैं — खाना बनाते, टहलते, या अँधेरे में लेटे हुए।",
          ],
        },
        { shot: true },
        {
          h: "उस भाषा में जिसमें आप सोचते हैं",
          p: [
            "Imotara की 22 भाषाओं में से किसी में भी बोलें — बांग्ला और हिन्दी से तमिल, मलयालम और ओड़िया तक ग्यारह भारतीय भाषाएँ, और अंग्रेज़ी, अरबी, हिब्रू, स्पेनिश, फ़्रेंच, जर्मन, पुर्तगाली, रूसी, चीनी, जापानी और इंडोनेशियाई। जवाब उसी भाषा में आता है, रोज़ की बोलचाल में।",
          ],
        },
        {
          h: "जब चाहें रुकिए",
          p: [
            "बात पूरी हो जाए तो अपनी भाषा में **\"बस\"** या **\"आज के लिए इतना ही\"** कहिए, या बटन दबाइए। बातचीत वहीं रुक जाती है।",
          ],
        },
      ],
      shotCaption: "Imotara से बात करना: माइक पर टैप करें और बोलें",
      note: "आवाज़ के लिए इंटरनेट और माइक की अनुमति चाहिए। आप जो कहते हैं, वह जवाब देने के लिए हमारे सेवा-प्रदाताओं तक जाता है; आपकी बातचीत आपके ब्राउज़र या फ़ोन में रहती है, और बैकअप आपकी मर्ज़ी से।",
    },
    bn: {
      slug: "22ti-bhashay-hat-na-diye-kotha",
      title: "শুধু বলুন: ২২টি ভাষায় হাত না লাগিয়ে কথোপকথন",
      description:
        "কোনো কোনো দিন টাইপ করতে ইচ্ছে করে না। Imotara-তে আপনি শুধু বলতে পারেন, আর সঙ্গী স্বাভাবিক কণ্ঠে উত্তর দেয়। কথা শেষ হলে বলুন \"থামো\" বা \"আজ এটুকুই\"।",
      tags: ["Bengali", "বাংলা", "কণ্ঠ", "কথা বলা", "২২টি ভাষা", "বয়স্ক"],
      body: [
        {
          p: [
            "মনের কথা টাইপ করা কখনো কখনো ফর্ম ভরার মতো লাগে। মুখে বলাটা আলাদা — পাশে বসে থাকা কারও সঙ্গে কথা বলার মতো।",
            "Imotara-তে আপনি **শুধু বলতে** পারেন।",
          ],
        },
        {
          h: "বলুন, শুনুন, আবার বলুন",
          p: [
            "মাইকে টিপুন আর মনে যা আছে বলুন। সঙ্গী উত্তর দেয়, আর সেই উত্তর **স্বাভাবিক কণ্ঠে পড়ে শোনানো হয়**। তারপর সে আবার শোনে। স্ক্রিন না ছুঁয়েই কথা চালিয়ে যেতে পারেন — রান্না করতে করতে, হাঁটতে হাঁটতে, বা অন্ধকারে শুয়ে।",
          ],
        },
        { shot: true },
        {
          h: "যে ভাষায় আপনি ভাবেন",
          p: [
            "Imotara-র ২২টি ভাষার যেকোনোটায় বলুন — বাংলা আর হিন্দি থেকে তামিল, মালায়ালম আর ওড়িয়া পর্যন্ত এগারোটি ভারতীয় ভাষা, আর ইংরেজি, আরবি, হিব্রু, স্প্যানিশ, ফরাসি, জার্মান, পর্তুগিজ, রুশ, চীনা, জাপানি আর ইন্দোনেশীয়। উত্তর আসে সেই ভাষাতেই, রোজকার কথার ঢঙে।",
          ],
        },
        {
          h: "যখন খুশি থামুন",
          p: [
            "কথা শেষ হলে নিজের ভাষায় **\"থামো\"** বা **\"আজ এটুকুই\"** বলুন, বা বোতাম টিপুন। কথোপকথন সেখানেই থামে।",
          ],
        },
      ],
      shotCaption: "Imotara-র সঙ্গে কথা বলা: মাইকে টিপুন আর বলুন",
      note: "কণ্ঠের জন্য ইন্টারনেট আর মাইকের অনুমতি লাগে। আপনি যা বলেন তা উত্তর দেওয়ার জন্য আমাদের পরিষেবা-প্রদানকারীদের কাছে যায়; আপনার কথোপকথন থাকে আপনার ব্রাউজার বা ফোনে, আর ব্যাকআপ আপনার ইচ্ছেয়।",
    },
    es: {
      slug: "una-conversacion-sin-manos-en-22-idiomas",
      title: "Solo habla: una conversación sin manos en 22 idiomas",
      description:
        "Hay días en que no quieres escribir. En Imotara puedes simplemente hablar, y el acompañante responde en voz alta con una voz natural. Di \"para\" o \"eso es todo por hoy\" cuando termines.",
      tags: ["Español", "Voz", "Hablar", "22 idiomas", "Mayores"],
      body: [
        {
          p: [
            "Escribir lo que sientes puede parecer rellenar un formulario. Decirlo en voz alta es distinto: se parece más a hablar con alguien que está sentado contigo.",
            "En Imotara puedes **simplemente hablar**.",
          ],
        },
        {
          h: "Habla, escucha, vuelve a hablar",
          p: [
            "Toca el micrófono y di lo que tienes en la cabeza. El acompañante responde y su respuesta **se lee en voz alta con una voz natural**. Luego vuelve a escuchar. Puedes seguir sin tocar la pantalla: cocinando, caminando o tumbado a oscuras.",
          ],
        },
        { shot: true },
        {
          h: "En el idioma en que piensas",
          p: [
            "Habla en cualquiera de los 22 idiomas de Imotara: once lenguas de la India, del bengalí y el hindi al tamil, el malayalam y el oriya, además de inglés, árabe, hebreo, español, francés, alemán, portugués, ruso, chino, japonés e indonesio. La respuesta llega en el mismo idioma, tal como se habla en el día a día.",
          ],
        },
        {
          h: "Para cuando quieras",
          p: [
            "Cuando termines, di **\"para\"** o **\"eso es todo por hoy\"** en tu idioma, o toca el botón. La conversación termina ahí.",
          ],
        },
      ],
      shotCaption: "Hablar con Imotara: toca el micrófono y habla",
      note: "La voz necesita conexión a internet y permiso para el micrófono. Lo que dices va a nuestros proveedores de servicio para poder responderte; tus conversaciones se guardan en tu navegador o en tu teléfono, y la copia de seguridad es tu elección.",
    },
    ar: {
      slug: "muhadatha-bidun-yadayn-bi22-lugha",
      title: "تحدّث فقط: محادثة دون استخدام اليدين بـ22 لغة",
      description:
        "في بعض الأيام لا ترغب في الكتابة. في إيموتارا يمكنك أن تتحدّث فقط، ويجيبك الرفيق بصوت طبيعي مسموع. قل \"توقّف\" أو \"هذا كل شيء لليوم\" حين تنتهي.",
      tags: ["العربية", "صوت", "محادثة", "22 لغة", "كبار السن"],
      body: [
        {
          p: [
            "قد تبدو كتابة مشاعرك مثل ملء استمارة. أما قولها بصوت عالٍ فمختلف، أقرب إلى الحديث مع شخص يجلس معك.",
            "في إيموتارا يمكنك أن **تتحدّث فقط**.",
          ],
        },
        {
          h: "تحدّث، استمع، ثم تحدّث مجددًا",
          p: [
            "اضغط الميكروفون وقل ما في ذهنك. يجيب الرفيق، و**يُقرأ ردّه بصوت طبيعي مسموع**. ثم يستمع من جديد. يمكنك المتابعة دون لمس الشاشة: وأنت تطبخ، أو تمشي، أو مستلقٍ في الظلام.",
          ],
        },
        { shot: true },
        {
          h: "باللغة التي تفكّر بها",
          p: [
            "تحدّث بأي لغة من لغات إيموتارا الـ22: إحدى عشرة لغة هندية، من البنغالية والهندية إلى التاميلية والمالايالامية والأوديا، إضافة إلى الإنجليزية والعربية والعبرية والإسبانية والفرنسية والألمانية والبرتغالية والروسية والصينية واليابانية والإندونيسية. ويأتي الرد باللغة نفسها، كما يتكلمها الناس في حياتهم اليومية.",
          ],
        },
        {
          h: "توقّف متى شئت",
          p: [
            "حين تنتهي، قل **\"توقّف\"** أو **\"هذا كل شيء لليوم\"** بلغتك، أو اضغط الزر. تنتهي المحادثة هناك.",
          ],
        },
      ],
      shotCaption: "التحدث مع إيموتارا: اضغط الميكروفون وتكلّم",
      note: "يحتاج الصوت إلى اتصال بالإنترنت وإذن الميكروفون. ما تقوله يذهب إلى مزوّدي الخدمة لدينا كي يُجاب عنه؛ وتُحفظ محادثاتك في متصفحك أو على هاتفك، والنسخ الاحتياطي باختيارك.",
    },
  },
};

export const voiceYourWay: FeatureTopic = {
  key: "voice-yourway",
  emoji: "💬",
  category: "Product",
  readingTime: 3,
  date: DATE,
  href: "/chat",
  text: {
    en: {
      slug: "a-companion-that-talks-the-way-you-talk",
      title: "A companion that talks the way you talk: Banglish, Hinglish, tui or apni",
      description:
        "Type Bengali or Hindi in English letters and Imotara answers the same way. Call it তুই, তুমি or আপনি, तू, तुम or आप, and it keeps that level of closeness for the whole conversation.",
      tags: ["Languages", "Banglish", "Hinglish", "Bengali", "Hindi"],
      body: [
        {
          p: [
            "Many of us do not type our feelings in textbook language. We write \"ajke mon ta bhalo nei\" or \"bahut thak gaya hoon yaar\", in English letters, mixed with English words.",
            "Imotara is built to **answer the way you write**.",
          ],
        },
        {
          h: "Banglish and Hinglish",
          p: [
            "Type Bengali or Hindi in English letters, and the reply comes back in English letters too, in the same easy style. Switch to Bengali or Devanagari script, and it follows you.",
          ],
        },
        { shot: true },
        {
          h: "তুই, তুমি, আপনি — तू, तुम, आप",
          p: [
            "In Bengali and Hindi, the word for \"you\" says how close you are. Imotara starts gently, and then **mirrors the one you use**, and keeps it for the whole conversation. If you call it তুই, it will not suddenly switch to আপনি.",
          ],
        },
        {
          h: "Everyday words, not translated English",
          p: [
            "In all 22 languages, the replies are written the way people actually speak, not word-for-word translations of English sentences.",
          ],
        },
      ],
      shotCaption: "A conversation in Imotara, in your own language",
      note: "Imotara is a companion for everyday feelings. Your conversations are kept in your browser or on your phone; messages go to our service providers so they can be answered.",
    },
    hi: {
      slug: "aapki-tarah-baat-karne-wala-saathi",
      title: "ऐसा साथी जो आपकी तरह बात करे: Hinglish, तू, तुम या आप",
      description:
        "हिन्दी या बांग्ला अंग्रेज़ी अक्षरों में लिखिए, Imotara भी वैसे ही जवाब देता है। उसे तू, तुम या आप कहिए — पूरी बातचीत में वही अपनापन बना रहता है।",
      tags: ["Hindi", "हिन्दी", "Hinglish", "भाषा", "बातचीत"],
      body: [
        {
          p: [
            "हम में से बहुत लोग अपनी भावनाएँ किताबी भाषा में नहीं लिखते। हम लिखते हैं \"bahut thak gaya hoon yaar\" — अंग्रेज़ी अक्षरों में, अंग्रेज़ी शब्दों के साथ मिलाकर।",
            "Imotara इस तरह बना है कि **आप जैसे लिखें, वैसे ही जवाब दे**।",
          ],
        },
        {
          h: "Hinglish और Banglish",
          p: [
            "हिन्दी या बांग्ला अंग्रेज़ी अक्षरों में लिखिए, जवाब भी अंग्रेज़ी अक्षरों में आएगा, उसी सहज अंदाज़ में। देवनागरी या बांग्ला लिपि में लिखिए, तो वह भी वैसा ही करेगा।",
          ],
        },
        { shot: true },
        {
          h: "तू, तुम, आप",
          p: [
            "हिन्दी और बांग्ला में \"आप\" के लिए चुना गया शब्द बताता है कि आप कितने क़रीब हैं। Imotara नरमी से शुरू करता है, फिर **आप जो शब्द इस्तेमाल करें, वही अपनाता है**, और पूरी बातचीत में बनाए रखता है। आप उसे \"तू\" कहें, तो वह अचानक \"आप\" पर नहीं जाएगा।",
          ],
        },
        {
          h: "रोज़ के शब्द, अंग्रेज़ी का अनुवाद नहीं",
          p: [
            "सभी 22 भाषाओं में जवाब वैसे लिखे जाते हैं जैसे लोग सच में बोलते हैं — अंग्रेज़ी वाक्यों का शब्द-दर-शब्द अनुवाद नहीं।",
          ],
        },
      ],
      shotCaption: "Imotara में बातचीत, आपकी अपनी भाषा में",
      note: "Imotara रोज़ की भावनाओं के लिए एक साथी है। आपकी बातचीत आपके ब्राउज़र या फ़ोन में रहती है; संदेश जवाब देने के लिए हमारे सेवा-प्रदाताओं तक जाते हैं।",
    },
    bn: {
      slug: "apnar-moto-kotha-bola-songi",
      title: "এমন সঙ্গী যে আপনার মতো করে কথা বলে: Banglish, তুই, তুমি বা আপনি",
      description:
        "বাংলা ইংরেজি অক্ষরে লিখুন, Imotara-ও সেভাবেই উত্তর দেয়। তাকে তুই, তুমি বা আপনি বলুন — পুরো কথোপকথনে সেই কাছের ভাবটা থেকে যায়।",
      tags: ["Bengali", "বাংলা", "Banglish", "ভাষা", "কথা বলা"],
      body: [
        {
          p: [
            "আমরা অনেকেই মনের কথা বইয়ের ভাষায় লিখি না। লিখি \"ajke mon ta bhalo nei\" — ইংরেজি অক্ষরে, ইংরেজি শব্দ মিশিয়ে।",
            "Imotara এমনভাবে তৈরি যে **আপনি যেভাবে লেখেন, সেভাবেই উত্তর দেয়**।",
          ],
        },
        {
          h: "Banglish আর Hinglish",
          p: [
            "বাংলা বা হিন্দি ইংরেজি অক্ষরে লিখুন, উত্তরও আসবে ইংরেজি অক্ষরে, সেই একই সহজ ঢঙে। বাংলা বা দেবনাগরী হরফে লিখলে সেও তা-ই করবে।",
          ],
        },
        { shot: true },
        {
          h: "তুই, তুমি, আপনি",
          p: [
            "বাংলা আর হিন্দিতে \"আপনি\"-র জন্য কোন শব্দ বেছে নিচ্ছেন, তাতেই বোঝা যায় আপনি কতটা কাছের। Imotara নরমভাবে তুমি দিয়ে শুরু করে, তারপর **আপনি যে শব্দটা বলেন সেটাই নেয়**, আর পুরো কথোপকথনে ধরে রাখে। আপনি তাকে \"তুই\" বললে সে হঠাৎ \"আপনি\"-তে চলে যাবে না।",
          ],
        },
        {
          h: "রোজকার কথা, ইংরেজির অনুবাদ নয়",
          p: [
            "২২টি ভাষাতেই উত্তর লেখা হয় মানুষ যেভাবে সত্যি কথা বলে সেভাবে — ইংরেজি বাক্যের শব্দে শব্দে অনুবাদ নয়।",
          ],
        },
      ],
      shotCaption: "Imotara-তে কথোপকথন, আপনার নিজের ভাষায়",
      note: "Imotara রোজকার অনুভূতির এক সঙ্গী। আপনার কথোপকথন থাকে আপনার ব্রাউজার বা ফোনে; উত্তর দেওয়ার জন্য মেসেজগুলো আমাদের পরিষেবা-প্রদানকারীদের কাছে যায়।",
    },
    es: {
      slug: "un-acompanante-que-habla-como-tu",
      title: "Un acompañante que habla como tú, en tu propio idioma",
      description:
        "Imotara responde en el mismo idioma y el mismo tono en que escribes, en 22 idiomas, con palabras del día a día y no con traducciones del inglés. En bengalí e hindi incluso respeta el tú o el usted que eliges.",
      tags: ["Español", "Idiomas", "Conversación", "22 idiomas"],
      body: [
        {
          p: [
            "Casi nadie escribe lo que siente con lenguaje de manual. Escribimos como hablamos: \"estoy hecho polvo\", \"no puedo más con esto\", mezclando palabras y atajos.",
            "Imotara está pensado para **responder como tú escribes**.",
          ],
        },
        {
          h: "Palabras del día a día",
          p: [
            "En los 22 idiomas, las respuestas están escritas como la gente habla de verdad, no como traducciones palabra por palabra de frases en inglés. Escribe en español y te responderá en un español natural y cercano.",
          ],
        },
        { shot: true },
        {
          h: "Tú o usted, como tú elijas",
          p: [
            "En bengalí e hindi, la palabra para \"tú\" dice lo cerca que te sientes (তুই, তুমি, আপনি; तू, तुम, आप). Imotara empieza con suavidad, después **usa la misma que tú** y la mantiene en toda la conversación.",
          ],
        },
        {
          h: "Escrito en letras latinas",
          p: [
            "Mucha gente en la India escribe bengalí o hindi con letras latinas (\"Banglish\", \"Hinglish\"). Imotara responde igual, con el mismo estilo.",
          ],
        },
      ],
      shotCaption: "Una conversación en Imotara, en tu propio idioma",
      note: "Imotara es un acompañante para los sentimientos de cada día. Tus conversaciones se guardan en tu navegador o en tu teléfono; los mensajes van a nuestros proveedores de servicio para poder responderte.",
    },
    ar: {
      slug: "rafiq-yatahaddath-kama-tatahaddath",
      title: "رفيق يتحدّث كما تتحدّث، بلغتك",
      description:
        "يجيب إيموتارا باللغة والنبرة اللتين تكتب بهما، بـ22 لغة، بكلمات الحياة اليومية لا بترجمات عن الإنجليزية. وفي البنغالية والهندية يحترم حتى درجة القرب في مخاطبتك.",
      tags: ["العربية", "لغات", "محادثة", "22 لغة"],
      body: [
        {
          p: [
            "قليلون منا يكتبون مشاعرهم بلغة الكتب. نكتب كما نتكلم، بلهجتنا، وبكلمات مختلطة واختصارات.",
            "صُمّم إيموتارا لكي **يجيب كما تكتب**.",
          ],
        },
        {
          h: "كلمات الحياة اليومية",
          p: [
            "في اللغات الـ22 كلها، تُكتب الردود كما يتكلم الناس حقًا، لا كترجمات حرفية لجمل إنجليزية. اكتب بالعربية، يجبك بعربية طبيعية وقريبة.",
          ],
        },
        { shot: true },
        {
          h: "درجة القرب التي تختارها",
          p: [
            "في البنغالية والهندية، تدلّ كلمة \"أنت\" على مدى القرب (তুই، তুমি، আপনি؛ तू، तुम، आप). يبدأ إيموتارا بلطف، ثم **يستعمل الكلمة نفسها التي تستعملها** ويحافظ عليها طوال المحادثة.",
          ],
        },
        {
          h: "بالحروف اللاتينية أيضًا",
          p: [
            "يكتب كثيرون في الهند البنغالية أو الهندية بحروف لاتينية. ويجيبهم إيموتارا بالطريقة نفسها وبالأسلوب نفسه.",
          ],
        },
      ],
      shotCaption: "محادثة في إيموتارا، بلغتك",
      note: "إيموتارا رفيق للمشاعر اليومية. تُحفظ محادثاتك في متصفحك أو على هاتفك؛ وتذهب الرسائل إلى مزوّدي الخدمة لدينا كي يُجاب عنها.",
    },
  },
};

export const CALM_TOPICS: FeatureTopic[] = [breathingPatterns, groundingExercises];
export const VOICE_TOPICS: FeatureTopic[] = [voiceHandsFree, voiceYourWay];
