// src/content/blog/features/stars.ts — 2 posts about Your stars (/stars), 5 languages each.
// Facts (02 Jan 2027): Western + Vedic + KP from date, time, place ("I don't know my birth time" works) ·
// today / week / month readings (the daily reading is free) · Listen · ask by typing or by voice ·
// "Show the full calculation" (steps) · never health, death, accidents or legal matters ·
// up to nine other people's charts (lib/astro/people.ts), with their permission · no name or gender asked.
// ⚠️ Astrology is for reflection: never predictions you must act on, never a claim that it is proven.
// Asking questions uses the person's daily messages ⇒ we never say asking is free.
import type { FeatureTopic } from "./types";

const DATE = "2027-01-02";

export const starsThreeWays: FeatureTopic = {
  key: "stars-three",
  emoji: "✨",
  category: "Product",
  readingTime: 4,
  date: DATE,
  href: "/stars",
  text: {
    en: {
      slug: "vedic-western-kp-three-ways-to-read-one-chart",
      title: "Vedic, Western or KP: three ways to read one birth chart",
      description:
        "Your stars in Imotara draws your birth chart the Western way, the Vedic way and the KP way, side by side, from your date, time and place of birth. A calm daily reading, for reflection.",
      tags: ["Astrology", "Vedic astrology", "KP astrology", "Birth chart", "Reflection"],
      body: [
        {
          p: [
            "Ask three astrologers about the same birth, and you may hear three different stories. Often that is not because one of them is wrong. They are using different systems.",
            "**Your stars** in Imotara shows all three, side by side, so you can see how each one reads the same sky.",
          ],
        },
        {
          h: "Three systems, one chart",
          list: [
            "**Western**: the zodiac tied to the seasons, the one most horoscopes use",
            "**Vedic (Jyotish)**: the sidereal zodiac of Indian astrology, with the nakshatras and the dashas",
            "**KP (Krishnamurti Paddhati)**: a newer Indian method that looks closely at the cusps and their sub-lords",
          ],
        },
        { shot: true },
        {
          h: "All it needs",
          p: [
            "Your date of birth, the time if you know it, and the place. **\"I don't know my birth time\"** is a real choice, and the page tells you honestly which parts need the time. Imotara does not ask for your name or your gender.",
          ],
        },
        {
          h: "A reading for today, the week and the month",
          p: [
            "Each day there is a short, calm reading for today, with a look at the week and the month. It is written to help you think about your day, not to tell you what will happen. It never speaks of illness, death, accidents or court cases.",
          ],
        },
      ],
      shotCaption: "Your stars in Imotara: it starts with your date, time and place of birth",
      note: "Astrology is not scientifically proven. Imotara offers it as a way to reflect, never as advice for health, money, marriage or big decisions.",
    },
    hi: {
      slug: "vedic-western-kp-ek-kundli-teen-nazariye",
      title: "वैदिक, पश्चिमी या KP: एक कुंडली को पढ़ने के तीन तरीके",
      description:
        "Imotara का Your stars आपकी जन्म-कुंडली पश्चिमी, वैदिक और KP — तीनों तरीकों से साथ-साथ बनाता है, जन्म की तारीख़, समय और जगह से। आत्म-चिंतन के लिए रोज़ का एक शांत पाठ।",
      tags: ["Hindi", "हिन्दी", "ज्योतिष", "वैदिक ज्योतिष", "KP", "कुंडली"],
      body: [
        {
          p: [
            "एक ही जन्म के बारे में तीन ज्योतिषियों से पूछिए, तो शायद तीन अलग बातें सुनें। अक्सर इसकी वजह यह नहीं कि कोई ग़लत है — वे अलग-अलग पद्धतियाँ इस्तेमाल कर रहे हैं।",
            "Imotara का **आपके सितारे** (Your stars) तीनों को साथ-साथ दिखाता है, ताकि आप देख सकें कि हर पद्धति एक ही आकाश को कैसे पढ़ती है।",
          ],
        },
        {
          h: "तीन पद्धतियाँ, एक कुंडली",
          list: [
            "**पश्चिमी**: ऋतुओं से जुड़ा राशिचक्र, जो ज़्यादातर राशिफल इस्तेमाल करते हैं",
            "**वैदिक (ज्योतिष)**: भारतीय ज्योतिष का निरयण राशिचक्र, नक्षत्रों और दशाओं के साथ",
            "**KP (कृष्णमूर्ति पद्धति)**: एक नई भारतीय पद्धति जो भावों के आरंभ-बिंदुओं और उनके उप-स्वामियों को बारीकी से देखती है",
          ],
        },
        { shot: true },
        {
          h: "बस इतना चाहिए",
          p: [
            "जन्म की तारीख़, समय अगर पता हो, और जगह। **\"मुझे जन्म का समय नहीं पता\"** एक असली विकल्प है, और पेज ईमानदारी से बताता है कि किन हिस्सों के लिए समय चाहिए। Imotara आपका नाम या लिंग नहीं पूछता।",
          ],
        },
        {
          h: "आज, इस हफ़्ते और इस महीने का पाठ",
          p: [
            "हर दिन आज के लिए एक छोटा, शांत पाठ होता है, साथ में हफ़्ते और महीने की झलक। यह आपके दिन के बारे में सोचने में मदद के लिए लिखा गया है, यह बताने के लिए नहीं कि क्या होगा। इसमें बीमारी, मृत्यु, दुर्घटना या अदालती मामलों की बात कभी नहीं होती।",
          ],
        },
      ],
      shotCaption: "Imotara में आपके सितारे: शुरुआत जन्म की तारीख़, समय और जगह से",
      note: "ज्योतिष वैज्ञानिक रूप से सिद्ध नहीं है। Imotara इसे आत्म-चिंतन के एक तरीके के रूप में देता है — स्वास्थ्य, पैसे, विवाह या बड़े फ़ैसलों की सलाह के रूप में कभी नहीं।",
    },
    bn: {
      slug: "boidik-paschatya-kp-ek-chhok-tin-drishti",
      title: "বৈদিক, পাশ্চাত্য না KP: একটা জন্মছক পড়ার তিনটে উপায়",
      description:
        "Imotara-র Your stars আপনার জন্মছক পাশ্চাত্য, বৈদিক আর KP — তিনভাবেই পাশাপাশি আঁকে, জন্মের তারিখ, সময় আর জায়গা থেকে। আত্মচিন্তার জন্য রোজকার এক শান্ত পাঠ।",
      tags: ["Bengali", "বাংলা", "জ্যোতিষ", "বৈদিক জ্যোতিষ", "KP", "জন্মছক"],
      body: [
        {
          p: [
            "একই জন্ম নিয়ে তিনজন জ্যোতিষীকে জিজ্ঞেস করুন, হয়তো তিনটে আলাদা কথা শুনবেন। প্রায়ই তার কারণ এই নয় যে কেউ ভুল — তাঁরা আলাদা আলাদা পদ্ধতি ব্যবহার করছেন।",
            "Imotara-র **তোমার তারা** (Your stars) তিনটেই পাশাপাশি দেখায়, যাতে আপনি দেখতে পান প্রতিটি পদ্ধতি একই আকাশকে কীভাবে পড়ে।",
          ],
        },
        {
          h: "তিনটে পদ্ধতি, একটা ছক",
          list: [
            "**পাশ্চাত্য**: ঋতুর সঙ্গে বাঁধা রাশিচক্র, বেশিরভাগ রাশিফল যেটা ব্যবহার করে",
            "**বৈদিক (জ্যোতিষ)**: ভারতীয় জ্যোতিষের নিরয়ণ রাশিচক্র, নক্ষত্র আর দশা সহ",
            "**KP (কৃষ্ণমূর্তি পদ্ধতি)**: একটা নতুন ভারতীয় পদ্ধতি, যা ভাবের সূচনাবিন্দু আর তাদের উপ-অধিপতিকে খুঁটিয়ে দেখে",
          ],
        },
        { shot: true },
        {
          h: "শুধু এটুকুই লাগে",
          p: [
            "জন্মের তারিখ, সময় জানা থাকলে সময়, আর জায়গা। **\"আমি জন্মের সময় জানি না\"** একটা আসল বিকল্প, আর পাতাটা সৎভাবে বলে দেয় কোন অংশে সময় লাগে। Imotara আপনার নাম বা লিঙ্গ জানতে চায় না।",
          ],
        },
        {
          h: "আজ, এই সপ্তাহ আর এই মাসের পাঠ",
          p: [
            "প্রতিদিন আজকের জন্য একটা ছোট, শান্ত পাঠ থাকে, সঙ্গে সপ্তাহ আর মাসের একঝলক। এটা লেখা হয় আপনার দিনটা নিয়ে ভাবতে সাহায্য করার জন্য, কী ঘটবে তা বলার জন্য নয়। অসুখ, মৃত্যু, দুর্ঘটনা বা মামলার কথা এতে কখনো থাকে না।",
          ],
        },
      ],
      shotCaption: "Imotara-র তোমার তারা: শুরু জন্মের তারিখ, সময় আর জায়গা দিয়ে",
      note: "জ্যোতিষ বৈজ্ঞানিকভাবে প্রমাণিত নয়। Imotara এটা দেয় আত্মচিন্তার একটা উপায় হিসেবে — স্বাস্থ্য, টাকা, বিয়ে বা বড় সিদ্ধান্তের পরামর্শ হিসেবে কখনো নয়।",
    },
    es: {
      slug: "vedica-occidental-o-kp-tres-formas-de-leer-una-carta",
      title: "Védica, occidental o KP: tres formas de leer una carta natal",
      description:
        "Tus astros en Imotara dibuja tu carta natal a la manera occidental, védica y KP, una junto a otra, a partir de tu fecha, hora y lugar de nacimiento. Una lectura diaria tranquila, para reflexionar.",
      tags: ["Español", "Astrología", "Astrología védica", "KP", "Carta natal"],
      body: [
        {
          p: [
            "Pregunta a tres astrólogos por el mismo nacimiento y quizá oigas tres historias distintas. Muchas veces no es que uno se equivoque: usan sistemas diferentes.",
            "**Your stars** (Tus astros) en Imotara muestra los tres, uno junto a otro, para que veas cómo lee cada uno el mismo cielo.",
          ],
        },
        {
          h: "Tres sistemas, una carta",
          list: [
            "**Occidental**: el zodiaco ligado a las estaciones, el que usan la mayoría de los horóscopos",
            "**Védica (Jyotish)**: el zodiaco sideral de la astrología india, con los nakshatras y los dashas",
            "**KP (Krishnamurti Paddhati)**: un método indio más reciente que mira de cerca las cúspides y sus sub-regentes",
          ],
        },
        { shot: true },
        {
          h: "Todo lo que necesita",
          p: [
            "Tu fecha de nacimiento, la hora si la sabes, y el lugar. **\"No sé mi hora de nacimiento\"** es una opción real, y la página te dice con sinceridad qué partes necesitan la hora. Imotara no te pide tu nombre ni tu género.",
          ],
        },
        {
          h: "Una lectura para hoy, la semana y el mes",
          p: [
            "Cada día hay una lectura breve y tranquila para hoy, con una mirada a la semana y al mes. Está escrita para ayudarte a pensar en tu día, no para decirte lo que va a pasar. Nunca habla de enfermedades, muerte, accidentes ni juicios.",
          ],
        },
      ],
      shotCaption: "Tus astros en Imotara: empieza con tu fecha, hora y lugar de nacimiento",
      note: "La astrología no está demostrada científicamente. Imotara la ofrece como una forma de reflexionar, nunca como consejo sobre salud, dinero, matrimonio o grandes decisiones.",
    },
    ar: {
      slug: "fidi-gharbi-aw-kp-thalath-turuq-liqiraat-kharita",
      title: "فيدي أم غربي أم KP: ثلاث طرق لقراءة خريطة ميلاد واحدة",
      description:
        "يرسم \"نجومك\" في إيموتارا خريطة ميلادك بالطريقة الغربية والفيدية وطريقة KP جنبًا إلى جنب، من تاريخ ميلادك ووقته ومكانه. قراءة يومية هادئة، للتأمل.",
      tags: ["العربية", "علم التنجيم", "التنجيم الفيدي", "KP", "خريطة الميلاد"],
      body: [
        {
          p: [
            "اسأل ثلاثة منجّمين عن الميلاد نفسه، وقد تسمع ثلاث روايات مختلفة. كثيرًا ما لا يكون السبب أن أحدهم مخطئ، بل أنهم يستعملون أنظمة مختلفة.",
            "يعرض **Your stars** (نجومك) في إيموتارا الأنظمة الثلاثة جنبًا إلى جنب، لترى كيف يقرأ كلٌّ منها السماء نفسها.",
          ],
        },
        {
          h: "ثلاثة أنظمة، خريطة واحدة",
          list: [
            "**الغربي**: دائرة البروج المرتبطة بالفصول، وهي التي تستعملها معظم الأبراج",
            "**الفيدي (جيوتيش)**: دائرة البروج النجمية في التنجيم الهندي، مع النكشاترا والداشا",
            "**KP (كريشنامورتي باداتي)**: طريقة هندية أحدث تنظر عن قرب إلى رؤوس البيوت وحكّامها الفرعيين",
          ],
        },
        { shot: true },
        {
          h: "كل ما يحتاجه",
          p: [
            "تاريخ ميلادك، والوقت إن كنت تعرفه، والمكان. **\"لا أعرف وقت ميلادي\"** خيار حقيقي، وتخبرك الصفحة بصدق أي الأجزاء تحتاج إلى الوقت. لا يسألك إيموتارا عن اسمك ولا عن جنسك.",
          ],
        },
        {
          h: "قراءة لليوم والأسبوع والشهر",
          p: [
            "كل يوم هناك قراءة قصيرة هادئة لليوم، مع نظرة على الأسبوع والشهر. كُتبت لتساعدك على التفكير في يومك، لا لتخبرك بما سيحدث. ولا تتحدث أبدًا عن المرض أو الموت أو الحوادث أو القضايا.",
          ],
        },
      ],
      shotCaption: "نجومك في إيموتارا: تبدأ بتاريخ ميلادك ووقته ومكانه",
      note: "علم التنجيم غير مثبت علميًا. يقدّمه إيموتارا وسيلةً للتأمل، وليس نصيحة أبدًا في الصحة أو المال أو الزواج أو القرارات الكبيرة.",
    },
  },
};

export const starsAsk: FeatureTopic = {
  key: "stars-ask",
  emoji: "🎙️",
  category: "Product",
  readingTime: 4,
  date: DATE,
  href: "/stars",
  text: {
    en: {
      slug: "ask-your-stars-out-loud-and-see-the-calculation",
      title: "Ask your stars out loud, then see exactly how the answer was worked out",
      description:
        "In Your stars you can type a question or simply say it. The answer is read aloud, and \"Show the full calculation\" opens every step behind it. Charts for the people you love, with their permission.",
      tags: ["Astrology", "Voice", "Birth chart", "Family", "Reflection"],
      body: [
        {
          p: [
            "A reading is more useful when you can ask about your own question, and when you can check how the answer was reached.",
            "**Your stars** in Imotara lets you do both.",
          ],
        },
        {
          h: "Type it, or just say it",
          p: [
            "Tap the microphone and ask in your own words, in your own language: \"How does this month look for my studies?\" The answer appears on the screen and is **read aloud**. If you want to ask something more, just say \"yes\".",
          ],
        },
        { shot: true },
        {
          h: "Show the full calculation",
          p: [
            "Under every answer is a button: **\"Show the full calculation\"**. It opens the working, step by step: which planets, which houses, which periods, and why they point where they do. Nothing is hidden behind a mystery.",
          ],
        },
        {
          h: "Charts for the people you care about",
          p: [
            "Many people look at the stars for a child, a partner or a parent. You can keep charts for **up to nine other people**, each under a name you choose, with their own readings. Please ask them first.",
          ],
        },
        {
          h: "What it will not answer",
          p: [
            "Some questions are not for astrology. Your stars will not answer questions about illness, death, accidents or legal cases. It replies kindly and points you to the right kind of help.",
          ],
        },
      ],
      shotCaption: "Your stars: the birth time can be exact, rough, or \"I don't know\"",
      note: "Astrology is not scientifically proven. Imotara offers it for reflection, never as a prediction you must act on. The daily reading is free; questions use your daily messages.",
    },
    hi: {
      slug: "apne-sitaron-se-bolkar-poochhen",
      title: "अपने सितारों से बोलकर पूछिए, फिर देखिए कि जवाब कैसे निकला",
      description:
        "Your stars में आप सवाल टाइप कर सकते हैं या बस बोल सकते हैं। जवाब पढ़कर सुनाया जाता है, और \"पूरी गणना दिखाएँ\" उसके पीछे का हर क़दम खोलता है। अपनों की कुंडलियाँ भी, उनकी अनुमति से।",
      tags: ["Hindi", "हिन्दी", "ज्योतिष", "आवाज़", "कुंडली", "परिवार"],
      body: [
        {
          p: [
            "पाठ तब ज़्यादा काम का होता है जब आप अपना सवाल पूछ सकें, और जाँच सकें कि जवाब तक कैसे पहुँचा गया।",
            "Imotara का **आपके सितारे** (Your stars) दोनों करने देता है।",
          ],
        },
        {
          h: "टाइप कीजिए, या बस बोलिए",
          p: [
            "माइक पर टैप कीजिए और अपने शब्दों में, अपनी भाषा में पूछिए: \"इस महीने मेरी पढ़ाई कैसी रहेगी?\" जवाब स्क्रीन पर आता है और **पढ़कर सुनाया जाता है**। और कुछ पूछना हो, तो बस \"हाँ\" कहिए।",
          ],
        },
        { shot: true },
        {
          h: "पूरी गणना देखिए",
          p: [
            "हर जवाब के नीचे एक बटन है जो पूरी गणना दिखाता है — क़दम-दर-क़दम: कौन से ग्रह, कौन से भाव, कौन सी दशा, और वे उस ओर क्यों इशारा करते हैं। कुछ भी रहस्य के पीछे छिपा नहीं।",
          ],
        },
        {
          h: "अपनों की कुंडलियाँ",
          p: [
            "बहुत लोग बच्चे, जीवनसाथी या माता-पिता के लिए सितारे देखते हैं। आप **नौ और लोगों** तक की कुंडलियाँ रख सकते हैं — हर एक आपके चुने नाम से, अपने पाठ के साथ। कृपया पहले उनसे पूछ लें।",
          ],
        },
        {
          h: "किन बातों का जवाब नहीं देता",
          p: [
            "कुछ सवाल ज्योतिष के लिए नहीं हैं। Your stars बीमारी, मृत्यु, दुर्घटना या क़ानूनी मामलों के सवालों का जवाब नहीं देता। वह नरमी से जवाब देता है और सही मदद की ओर इशारा करता है।",
          ],
        },
      ],
      shotCaption: "आपके सितारे: जन्म का समय सही, अंदाज़े से, या \"पता नहीं\"",
      note: "ज्योतिष वैज्ञानिक रूप से सिद्ध नहीं है। Imotara इसे आत्म-चिंतन के लिए देता है, ऐसी भविष्यवाणी के रूप में कभी नहीं जिस पर अमल करना ज़रूरी हो। रोज़ का पाठ मुफ़्त है; सवाल आपके रोज़ के संदेशों में गिने जाते हैं।",
    },
    bn: {
      slug: "nijer-tarader-mukhe-jigyesh-korun",
      title: "নিজের তারাদের মুখে বলে জিজ্ঞেস করুন, তারপর দেখুন উত্তরটা কীভাবে এল",
      description:
        "Your stars-এ প্রশ্ন টাইপ করতে পারেন, বা শুধু বলতে পারেন। উত্তর পড়ে শোনানো হয়, আর পুরো হিসেব দেখানোর বোতাম তার পেছনের প্রতিটি ধাপ খুলে দেয়। প্রিয়জনদের ছকও, তাঁদের অনুমতি নিয়ে।",
      tags: ["Bengali", "বাংলা", "জ্যোতিষ", "কণ্ঠ", "জন্মছক", "পরিবার"],
      body: [
        {
          p: [
            "পাঠ তখনই বেশি কাজের, যখন নিজের প্রশ্নটা করা যায়, আর দেখে নেওয়া যায় উত্তরে কীভাবে পৌঁছনো হলো।",
            "Imotara-র **তোমার তারা** (Your stars) দুটোই করতে দেয়।",
          ],
        },
        {
          h: "টাইপ করুন, বা শুধু বলুন",
          p: [
            "মাইকে টিপুন আর নিজের কথায়, নিজের ভাষায় জিজ্ঞেস করুন: \"এই মাসে আমার পড়াশোনা কেমন যাবে?\" উত্তর স্ক্রিনে আসে আর **পড়ে শোনানো হয়**। আরও কিছু জানতে চাইলে শুধু \"হ্যাঁ\" বলুন।",
          ],
        },
        { shot: true },
        {
          h: "পুরো হিসেবটা দেখুন",
          p: [
            "প্রতিটি উত্তরের নিচে একটা বোতাম আছে যা পুরো হিসেব দেখায় — ধাপে ধাপে: কোন গ্রহ, কোন ভাব, কোন দশা, আর কেন তারা ওইদিকে ইঙ্গিত করে। রহস্যের আড়ালে কিছুই লুকোনো নেই।",
          ],
        },
        {
          h: "প্রিয়জনদের ছক",
          p: [
            "অনেকে সন্তান, জীবনসঙ্গী বা বাবা-মায়ের জন্য তারা দেখেন। আপনি **আরও নয়জন** পর্যন্ত মানুষের ছক রাখতে পারেন — প্রতিটি আপনার দেওয়া নামে, তাঁদের নিজের পাঠ সহ। আগে তাঁদের জিজ্ঞেস করে নেবেন।",
          ],
        },
        {
          h: "কোন প্রশ্নের উত্তর দেয় না",
          p: [
            "কিছু প্রশ্ন জ্যোতিষের জন্য নয়। অসুখ, মৃত্যু, দুর্ঘটনা বা মামলা-মোকদ্দমার প্রশ্নের উত্তর Your stars দেয় না। নরমভাবে জানিয়ে দেয়, আর ঠিক ধরনের সাহায্যের দিকে দেখিয়ে দেয়।",
          ],
        },
      ],
      shotCaption: "তোমার তারা: জন্মের সময় ঠিক, আন্দাজে, বা \"জানি না\"",
      note: "জ্যোতিষ বৈজ্ঞানিকভাবে প্রমাণিত নয়। Imotara এটা দেয় আত্মচিন্তার জন্য, এমন ভবিষ্যদ্বাণী হিসেবে কখনো নয় যা মেনে চলতেই হবে। রোজকার পাঠ বিনামূল্যে; প্রশ্নগুলো আপনার রোজকার মেসেজের মধ্যে গোনা হয়।",
    },
    es: {
      slug: "pregunta-a-tus-astros-en-voz-alta",
      title: "Pregunta a tus astros en voz alta y mira cómo se llegó a la respuesta",
      description:
        "En Tus astros puedes escribir una pregunta o simplemente decirla. La respuesta se lee en voz alta, y el botón del cálculo completo abre cada paso. Cartas para las personas que quieres, con su permiso.",
      tags: ["Español", "Astrología", "Voz", "Carta natal", "Familia"],
      body: [
        {
          p: [
            "Una lectura sirve más cuando puedes preguntar por lo tuyo, y cuando puedes comprobar cómo se llegó a la respuesta.",
            "**Your stars** (Tus astros) en Imotara te deja hacer las dos cosas.",
          ],
        },
        {
          h: "Escríbela, o simplemente dila",
          p: [
            "Toca el micrófono y pregunta con tus palabras, en tu idioma: \"¿Cómo se ve este mes para mis estudios?\" La respuesta aparece en la pantalla y **se lee en voz alta**. Si quieres preguntar algo más, basta con decir \"sí\".",
          ],
        },
        { shot: true },
        {
          h: "Mira el cálculo completo",
          p: [
            "Debajo de cada respuesta hay un botón que muestra el cálculo completo, paso a paso: qué planetas, qué casas, qué periodos y por qué apuntan hacia donde apuntan. Nada queda escondido tras un misterio.",
          ],
        },
        {
          h: "Cartas para las personas que te importan",
          p: [
            "Mucha gente mira los astros por un hijo, una pareja o un padre. Puedes guardar cartas de **hasta nueve personas más**, cada una con el nombre que elijas y sus propias lecturas. Pregúntales primero, por favor.",
          ],
        },
        {
          h: "Lo que no responde",
          p: [
            "Algunas preguntas no son para la astrología. Tus astros no responde sobre enfermedades, muerte, accidentes ni asuntos legales. Contesta con amabilidad y te indica la ayuda adecuada.",
          ],
        },
      ],
      shotCaption: "Tus astros: la hora de nacimiento puede ser exacta, aproximada o \"no la sé\"",
      note: "La astrología no está demostrada científicamente. Imotara la ofrece para reflexionar, nunca como una predicción que debas seguir. La lectura diaria es gratis; las preguntas usan tus mensajes del día.",
    },
    ar: {
      slug: "isal-nujumak-bisawt-masmu",
      title: "اسأل نجومك بصوت مسموع، ثم انظر كيف وُصل إلى الجواب",
      description:
        "في \"نجومك\" يمكنك كتابة سؤال أو قوله فقط. يُقرأ الجواب بصوت مسموع، ويفتح زر الحساب الكامل كل خطوة وراءه. خرائط لمن تحبّ، بإذنهم.",
      tags: ["العربية", "علم التنجيم", "صوت", "خريطة الميلاد", "العائلة"],
      body: [
        {
          p: [
            "تكون القراءة أنفع حين تستطيع السؤال عمّا يهمّك أنت، وحين تستطيع التحقق من الطريق إلى الجواب.",
            "يتيح لك **Your stars** (نجومك) في إيموتارا الأمرين معًا.",
          ],
        },
        {
          h: "اكتبه، أو قله فقط",
          p: [
            "اضغط الميكروفون واسأل بكلماتك وبلغتك: \"كيف يبدو هذا الشهر لدراستي؟\" يظهر الجواب على الشاشة و**يُقرأ بصوت مسموع**. وإن أردت أن تسأل المزيد، قل \"نعم\" فقط.",
          ],
        },
        { shot: true },
        {
          h: "انظر إلى الحساب كاملًا",
          p: [
            "تحت كل جواب زر يعرض الحساب كاملًا، خطوة بخطوة: أي الكواكب، وأي البيوت، وأي الفترات، ولماذا تشير إلى حيث تشير. لا شيء مخبّأ خلف الغموض.",
          ],
        },
        {
          h: "خرائط لمن يهمّك أمرهم",
          p: [
            "ينظر كثيرون في النجوم من أجل ابن أو شريك أو أحد الوالدين. يمكنك الاحتفاظ بخرائط **حتى تسعة أشخاص آخرين**، كلٌّ باسم تختاره وبقراءاته الخاصة. من فضلك اسألهم أولًا.",
          ],
        },
        {
          h: "ما لا يجيب عنه",
          p: [
            "بعض الأسئلة ليست للتنجيم. لا يجيب \"نجومك\" عن أسئلة المرض أو الموت أو الحوادث أو القضايا القانونية. بل يردّ بلطف ويدلّك على النوع المناسب من المساعدة.",
          ],
        },
      ],
      shotCaption: "نجومك: وقت الميلاد قد يكون دقيقًا أو تقريبيًا أو \"لا أعرفه\"",
      note: "علم التنجيم غير مثبت علميًا. يقدّمه إيموتارا للتأمل، وليس تنبّؤًا يجب أن تعمل به. القراءة اليومية مجانية؛ والأسئلة تُحسب من رسائلك اليومية.",
    },
  },
};

export const STARS_TOPICS: FeatureTopic[] = [starsThreeWays, starsAsk];
