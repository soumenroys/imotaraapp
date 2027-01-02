// src/content/blog/features/stories.ts — 3 posts about Stories (/stories), 5 languages each.
// Facts (02 Jan 2027, src/data/stories/stories.json): 849 stories · 1–5 minutes · 10 feelings ·
// India 355, Europe 169, Africa 99, East & South-East Asia 96, Middle East 81, Americas & Pacific 49.
// Reading is free; we never promise that listening stays free (it may use tokens later).
import type { FeatureTopic } from "./types";

const DATE = "2027-01-02";

export const storiesByFeeling: FeatureTopic = {
  key: "stories-feeling",
  emoji: "📚",
  category: "Stories",
  readingTime: 4,
  date: DATE,
  href: "/stories",
  text: {
    en: {
      slug: "stories-chosen-by-how-you-feel",
      title: "A short story for how you feel right now",
      description:
        "Imotara's Stories library has 849 old stories from every corner of the world. Pick a feeling, such as fear, sorrow, anger or hope, and read one in a few minutes. Free to read, in 22 languages.",
      tags: ["Stories", "Folk tales", "Fables", "Feelings", "Reading"],
      body: [
        {
          p: [
            "Long before self-help books, people told each other stories. A grandmother told one to a frightened child. A teacher told one to a proud student. Those stories lasted hundreds of years because they helped.",
            "Imotara now has a **Stories** library, and it starts with a simple question: how do you feel?",
          ],
        },
        {
          h: "Start from a feeling",
          p: [
            "Choose one of ten feelings: **joy, sorrow, love, anger, fear, hope, courage, kindness, friendship** or **wisdom**. Imotara shows the stories that speak to it. When you are afraid, you might meet a bird on a string who learns where safety really is. When you are angry, you might meet the monkeys of \"Three in the Morning\".",
          ],
        },
        { shot: true },
        {
          h: "Short enough for a tired evening",
          p: [
            "Most stories take **one to five minutes**. Each one ends with a small box, \"What this story teaches\", that says, in one or two lines, what the story teaches. There is no lecture and no score. You read, you think, and you can close the page.",
          ],
          list: [
            "849 stories, each retold by us in plain words",
            "A green **Read** mark on the stories you have finished",
            "Save the ones you want to come back to",
          ],
        },
        {
          h: "Why a story, and not advice?",
          p: [
            "Advice tells you what to do. A story lets you watch someone else go through something close to your own feeling, and find your own answer. Many people find that easier on a hard day.",
          ],
        },
      ],
      shotCaption: "The Stories library in Imotara: pick a feeling, then a story",
      note: "Reading the stories is free. Some stories come from sacred or traditional texts, and we retell them with care and name where each one comes from.",
    },
    hi: {
      slug: "bhavna-ke-hisab-se-kahaniyan",
      title: "आप अभी जैसा महसूस कर रहे हैं, उसके लिए एक छोटी कहानी",
      description:
        "Imotara की “कहानियाँ” लाइब्रेरी में दुनिया के हर कोने की 849 पुरानी कहानियाँ हैं। कोई भावना चुनें — डर, दुख, गुस्सा या उम्मीद — और कुछ ही मिनट में एक कहानी पढ़ें। पढ़ना मुफ़्त, 22 भाषाओं में।",
      tags: ["Hindi", "हिन्दी", "कहानियाँ", "लोक कथाएँ", "भावनाएँ"],
      body: [
        {
          p: [
            "सेल्फ़-हेल्प किताबों से बहुत पहले लोग एक-दूसरे को कहानियाँ सुनाते थे। दादी डरे हुए बच्चे को सुनाती थीं, गुरु घमंडी शिष्य को। वे कहानियाँ सैकड़ों साल इसलिए टिकीं क्योंकि वे काम आती थीं।",
            "अब Imotara में एक **कहानियाँ** (Stories) लाइब्रेरी है, और यह एक सीधे सवाल से शुरू होती है: आप कैसा महसूस कर रहे हैं?",
          ],
        },
        {
          h: "एक भावना से शुरू करें",
          p: [
            "दस भावनाओं में से एक चुनें: **ख़ुशी, दुख, प्यार, ग़ुस्सा, डर, उम्मीद, हिम्मत, दया, दोस्ती** या **समझदारी**। Imotara वे कहानियाँ दिखाता है जो उस भावना से बात करती हैं। डर लगे तो शायद आपको धागे से बँधी वह चिड़िया मिले जो समझती है कि असली सुरक्षा कहाँ है। गुस्सा आए तो शायद \"सुबह तीन\" वाले बंदर।",
          ],
        },
        { shot: true },
        {
          h: "थकी हुई शाम के लिए भी छोटी",
          p: [
            "ज़्यादातर कहानियाँ **एक से पाँच मिनट** की हैं। हर कहानी के अंत में एक छोटा डिब्बा है जो एक-दो पंक्तियों में बताता है कि कहानी क्या सिखाती है। न कोई भाषण, न कोई अंक। पढ़िए, सोचिए, और पेज बंद कर दीजिए।",
          ],
          list: [
            "849 कहानियाँ, हर एक हमने सरल शब्दों में फिर से लिखी है",
            "जो कहानियाँ आप पढ़ चुके, उन पर हरा **पढ़ी हुई** निशान",
            "जिन पर लौटना हो, उन्हें सेव करें",
          ],
        },
        {
          h: "सलाह नहीं, कहानी क्यों?",
          p: [
            "सलाह बताती है कि क्या करना है। कहानी में आप किसी और को अपनी जैसी भावना से गुज़रते देखते हैं, और अपना जवाब खुद ढूँढते हैं। मुश्किल दिन में बहुत लोगों को यह आसान लगता है।",
          ],
        },
      ],
      shotCaption: "Imotara की “कहानियाँ” लाइब्रेरी: पहले भावना, फिर कहानी",
      note: "कहानियाँ पढ़ना मुफ़्त है। कुछ कहानियाँ पवित्र या पारंपरिक ग्रंथों से हैं — हम उन्हें सम्मान के साथ फिर से लिखते हैं और हर कहानी का स्रोत बताते हैं।",
    },
    bn: {
      slug: "moner-obostha-onujayi-golpo",
      title: "এই মুহূর্তে আপনার মনের অবস্থার জন্য একটা ছোট গল্প",
      description:
        "Imotara-র “গল্প” লাইব্রেরিতে পৃথিবীর নানা কোণের ৮৪৯টি পুরনো গল্প। একটা অনুভূতি বেছে নিন — ভয়, দুঃখ, রাগ বা আশা — আর কয়েক মিনিটে একটা গল্প পড়ুন। পড়া বিনামূল্যে, ২২টি ভাষায়।",
      tags: ["Bengali", "বাংলা", "গল্প", "লোককথা", "অনুভূতি"],
      body: [
        {
          p: [
            "সেলফ-হেল্প বইয়ের অনেক আগে মানুষ একে অপরকে গল্প বলত। ঠাকুমা ভয় পাওয়া শিশুকে বলতেন, গুরু অহংকারী শিষ্যকে। সেই গল্পগুলো শত শত বছর টিকে আছে, কারণ সেগুলো কাজে লাগত।",
            "এখন Imotara-তে আছে একটা **গল্প** (Stories) লাইব্রেরি, আর তা শুরু হয় একটা সহজ প্রশ্ন দিয়ে: আপনি কেমন বোধ করছেন?",
          ],
        },
        {
          h: "একটা অনুভূতি দিয়ে শুরু করুন",
          p: [
            "দশটা অনুভূতির একটা বেছে নিন: **আনন্দ, দুঃখ, ভালোবাসা, রাগ, ভয়, আশা, সাহস, দয়া, বন্ধুত্ব** বা **জ্ঞান**। Imotara সেই গল্পগুলো দেখায় যা ওই অনুভূতির কথা বলে। ভয় পেলে হয়তো দেখা হবে সুতোয় বাঁধা সেই পাখির সঙ্গে, যে বোঝে আসল নিরাপত্তা কোথায়। রাগ হলে হয়তো \"সকালে তিনটে\" গল্পের বাঁদরদের সঙ্গে।",
          ],
        },
        { shot: true },
        {
          h: "ক্লান্ত সন্ধ্যার জন্যও ছোট",
          p: [
            "বেশিরভাগ গল্প **এক থেকে পাঁচ মিনিটের**। প্রতিটি গল্পের শেষে একটা ছোট বাক্স এক-দুই লাইনে বলে দেয় গল্পটা কী শেখায়। কোনো উপদেশের বক্তৃতা নেই, কোনো নম্বর নেই। পড়ুন, ভাবুন, পাতাটা বন্ধ করুন।",
          ],
          list: [
            "৮৪৯টি গল্প, প্রতিটি আমরা সহজ ভাষায় নতুন করে লিখেছি",
            "যে গল্পগুলো পড়া হয়ে গেছে, তাতে সবুজ **পড়া হয়েছে** চিহ্ন",
            "যেগুলোয় ফিরে আসতে চান, সেভ করে রাখুন",
          ],
        },
        {
          h: "উপদেশ নয়, গল্প কেন?",
          p: [
            "উপদেশ বলে দেয় কী করতে হবে। গল্পে আপনি দেখেন অন্য কেউ আপনার মতোই একটা অনুভূতির মধ্যে দিয়ে যাচ্ছে, আর নিজের উত্তর নিজেই খুঁজে পান। কঠিন দিনে অনেকের কাছে এটা সহজ লাগে।",
          ],
        },
      ],
      shotCaption: "Imotara-র “গল্প” লাইব্রেরি: আগে অনুভূতি, তারপর গল্প",
      note: "গল্প পড়া বিনামূল্যে। কিছু গল্প পবিত্র বা প্রাচীন গ্রন্থ থেকে নেওয়া — আমরা সেগুলো শ্রদ্ধার সঙ্গে নতুন করে লিখি, আর প্রতিটির উৎস জানিয়ে দিই।",
    },
    es: {
      slug: "cuentos-segun-como-te-sientes",
      title: "Un cuento corto para cómo te sientes ahora",
      description:
        "La biblioteca de Historias de Imotara tiene 849 historias antiguas de todos los rincones del mundo. Elige un sentimiento, como miedo, tristeza, enojo o esperanza, y lee una en pocos minutos. Leer es gratis, en 22 idiomas.",
      tags: ["Español", "Cuentos", "Fábulas", "Sentimientos", "Lectura"],
      body: [
        {
          p: [
            "Mucho antes de los libros de autoayuda, la gente se contaba historias. Una abuela se la contaba a un niño asustado; un maestro, a un alumno orgulloso. Esas historias duraron cientos de años porque ayudaban.",
            "Imotara tiene ahora una biblioteca de **Historias**, y empieza con una pregunta sencilla: ¿cómo te sientes?",
          ],
        },
        {
          h: "Empieza por un sentimiento",
          p: [
            "Elige uno de diez sentimientos: **alegría, tristeza, amor, enojo, miedo, esperanza, valentía, bondad, amistad** o **sabiduría**. Imotara te muestra las historias que hablan de él. Si tienes miedo, quizá conozcas al pájaro atado a un hilo que descubre dónde está de verdad la seguridad. Si estás enojado, quizá a los monos de \"Tres por la mañana\".",
          ],
        },
        { shot: true },
        {
          h: "Lo bastante corto para una noche cansada",
          p: [
            "La mayoría de los cuentos se leen en **uno a cinco minutos**. Cada uno termina con un pequeño recuadro que dice, en una o dos líneas, lo que enseña. Sin sermones y sin puntos. Lees, piensas y puedes cerrar la página.",
          ],
          list: [
            "849 historias, cada una contada de nuevo por nosotros con palabras sencillas",
            "Una marca verde de **Leída** en las que ya terminaste",
            "Guarda las que quieras volver a leer",
          ],
        },
        {
          h: "¿Por qué un cuento y no un consejo?",
          p: [
            "Un consejo te dice qué hacer. Un cuento te deja ver a otra persona pasar por algo parecido a lo que sientes, y encontrar tu propia respuesta. En un día difícil, a mucha gente eso le resulta más fácil.",
          ],
        },
      ],
      shotCaption: "La biblioteca de Historias de Imotara: primero un sentimiento, después un cuento",
      note: "Leer los cuentos es gratis. Algunos vienen de textos sagrados o tradicionales; los contamos de nuevo con cuidado y decimos de dónde viene cada uno.",
    },
    ar: {
      slug: "qisas-hasab-shuurik",
      title: "قصة قصيرة لما تشعر به الآن",
      description:
        "في مكتبة القصص في إيموتارا 849 قصة قديمة من كل أنحاء العالم. اختر شعورًا، مثل الخوف أو الحزن أو الغضب أو الأمل، واقرأ قصة في دقائق. القراءة مجانية، بـ22 لغة.",
      tags: ["العربية", "قصص", "حكايات شعبية", "مشاعر", "قراءة"],
      body: [
        {
          p: [
            "قبل كتب تطوير الذات بزمن طويل، كان الناس يروون القصص لبعضهم. جدّة تحكي لطفل خائف، ومعلّم لتلميذ مغرور. عاشت تلك القصص مئات السنين لأنها كانت تساعد.",
            "في إيموتارا الآن مكتبة **قصص**، تبدأ بسؤال بسيط: كيف تشعر؟",
          ],
        },
        {
          h: "ابدأ بشعور",
          p: [
            "اختر واحدًا من عشرة مشاعر: **الفرح، الحزن، الحب، الغضب، الخوف، الأمل، الشجاعة، اللطف، الصداقة** أو **الحكمة**. يعرض لك إيموتارا القصص التي تخاطب هذا الشعور. إن كنت خائفًا، قد تلتقي بالطائر المربوط بخيط الذي يكتشف أين يكون الأمان حقًا. وإن كنت غاضبًا، قد تلتقي بقرود \"ثلاثة في الصباح\".",
          ],
        },
        { shot: true },
        {
          h: "قصيرة بما يكفي لمساء متعب",
          p: [
            "تُقرأ معظم القصص في **دقيقة إلى خمس دقائق**. وتنتهي كل قصة بمربع صغير يقول في سطر أو سطرين ما تعلّمه. لا مواعظ ولا درجات. تقرأ، وتفكّر، ويمكنك إغلاق الصفحة.",
          ],
          list: [
            "849 قصة، أعدنا رواية كل واحدة منها بكلمات بسيطة",
            "علامة **مقروءة** خضراء على القصص التي أنهيتها",
            "احفظ ما تريد العودة إليه",
          ],
        },
        {
          h: "لماذا قصة وليست نصيحة؟",
          p: [
            "النصيحة تخبرك بما عليك فعله. أما القصة فتدعك ترى شخصًا آخر يمرّ بشيء قريب من شعورك، فتجد جوابك بنفسك. في اليوم الصعب، يجد كثيرون هذا أسهل.",
          ],
        },
      ],
      shotCaption: "مكتبة القصص في إيموتارا: اختر شعورًا، ثم قصة",
      note: "قراءة القصص مجانية. بعض القصص مأخوذ من نصوص مقدسة أو تراثية، ونعيد روايتها بعناية ونذكر مصدر كل واحدة.",
    },
  },
};

export const storiesWorld: FeatureTopic = {
  key: "stories-world",
  emoji: "🌍",
  category: "Stories",
  readingTime: 4,
  date: DATE,
  href: "/stories",
  text: {
    en: {
      slug: "stories-from-every-corner-of-the-world",
      title: "Old stories from every corner of the world, in one quiet library",
      description:
        "From the Upanishads and the Jatakas to Aesop, Zhuangzi, Rumi and the folk tales of Africa and the Americas: 849 stories in Imotara's Stories library, sorted by region and by feeling.",
      tags: ["Stories", "World folk tales", "Aesop", "Rumi", "Jataka"],
      body: [
        {
          p: [
            "Every people in the world has stories for hard moments: for grief, for pride, for fear of the dark. Many of them say the same true thing in very different clothes.",
            "Imotara's **Stories** library brings them together, so a reader in Kolkata can meet a tale from Ghana, and a reader in Madrid can meet one from the Chandogya Upanishad.",
          ],
        },
        {
          h: "Seven doors into the library",
          list: [
            "**India & South Asia**: 355 stories, from the Upanishads, the Jatakas, the Panchatantra and more",
            "**Europe**: 169, from Aesop's fables to the folk tales of the north",
            "**Africa**: 99, tales of the tortoise, the leopard and the spider",
            "**East & South-East Asia**: 96, including Zhuangzi's \"Butterfly Dream\"",
            "**Middle East**: 81, including Rumi's tales and the parrot who fooled a merchant",
            "**Americas & Pacific**: 49, from the Caribbean to the Andes",
            "**Whole world**: all of them together",
          ],
        },
        { shot: true },
        {
          h: "Every story says where it comes from",
          p: [
            "We retell each story in our own plain words, and under it we name the tradition or old book it comes from. Stories from sacred texts are told with care. Stories that belong to a community and are not ours to tell are left out.",
          ],
        },
        {
          h: "Region and feeling together",
          p: [
            "Choose a region, then a feeling, and the library narrows to stories from that part of the world about that feeling. \"Courage\" from Africa. \"Sorrow\" from Japan. It is a small way to feel less alone: people far away felt this too, and found words for it.",
          ],
        },
      ],
      shotCaption: "Stories sorted by region: India, Europe, Africa, Asia, the Middle East, the Americas",
      note: "Reading the stories is free. Each story is a retelling, not the original text; the source line under it says where to find the original.",
    },
    hi: {
      slug: "duniya-bhar-ki-kahaniyan",
      title: "दुनिया के हर कोने की पुरानी कहानियाँ, एक शांत लाइब्रेरी में",
      description:
        "उपनिषद और जातक से लेकर ईसप, ज़ुआंगज़ी, रूमी और अफ़्रीका व अमेरिका की लोक कथाओं तक: Imotara की “कहानियाँ” लाइब्रेरी में 849 कहानियाँ, क्षेत्र और भावना के हिसाब से।",
      tags: ["Hindi", "हिन्दी", "कहानियाँ", "लोक कथाएँ", "जातक", "रूमी"],
      body: [
        {
          p: [
            "दुनिया के हर समाज के पास मुश्किल पलों के लिए कहानियाँ हैं — शोक के लिए, घमंड के लिए, अँधेरे के डर के लिए। कई कहानियाँ अलग-अलग कपड़ों में एक ही सच कहती हैं।",
            "Imotara की **कहानियाँ** (Stories) लाइब्रेरी इन्हें एक जगह लाती है, ताकि कोलकाता का पाठक घाना की कहानी से मिले और मैड्रिड का पाठक छांदोग्य उपनिषद की कहानी से।",
          ],
        },
        {
          h: "लाइब्रेरी के सात दरवाज़े",
          list: [
            "**भारत और दक्षिण एशिया**: 355 कहानियाँ — उपनिषद, जातक, पंचतंत्र और भी बहुत कुछ",
            "**यूरोप**: 169 — ईसप की कथाओं से उत्तर की लोक कथाओं तक",
            "**अफ़्रीका**: 99 — कछुए, तेंदुए और मकड़ी की कहानियाँ",
            "**पूर्वी और दक्षिण-पूर्वी एशिया**: 96 — ज़ुआंगज़ी का \"तितली का सपना\" भी",
            "**मध्य पूर्व**: 81 — रूमी की कहानियाँ और सौदागर को चकमा देने वाला तोता भी",
            "**अमेरिका और प्रशांत**: 49 — कैरिबियन से एंडीज़ तक",
            "**पूरी दुनिया**: सब एक साथ",
          ],
        },
        { shot: true },
        {
          h: "हर कहानी बताती है कि वह कहाँ से आई",
          p: [
            "हम हर कहानी अपने सरल शब्दों में फिर से कहते हैं, और उसके नीचे वह परंपरा या पुरानी किताब लिखते हैं जहाँ से वह आई। पवित्र ग्रंथों की कहानियाँ सम्मान के साथ कही गई हैं। जो कहानियाँ किसी समुदाय की अपनी हैं और हमें कहने का हक़ नहीं, वे शामिल नहीं हैं।",
          ],
        },
        {
          h: "क्षेत्र और भावना एक साथ",
          p: [
            "एक क्षेत्र चुनें, फिर एक भावना — लाइब्रेरी उस इलाके की उसी भावना वाली कहानियों तक सिमट जाती है। अफ़्रीका का \"साहस\", जापान का \"दुख\"। यह कम अकेला महसूस करने का एक छोटा तरीका है: दूर के लोगों ने भी यही महसूस किया था, और उसके लिए शब्द ढूँढे थे।",
          ],
        },
      ],
      shotCaption: "क्षेत्र के हिसाब से कहानियाँ: भारत, यूरोप, अफ़्रीका, एशिया, मध्य पूर्व, अमेरिका",
      note: "कहानियाँ पढ़ना मुफ़्त है। हर कहानी दोबारा कही गई है, मूल पाठ नहीं; नीचे लिखा स्रोत बताता है कि मूल कहाँ मिलेगा।",
    },
    bn: {
      slug: "prithibir-nana-koner-golpo",
      title: "পৃথিবীর নানা কোণের পুরনো গল্প, এক শান্ত লাইব্রেরিতে",
      description:
        "উপনিষদ আর জাতক থেকে ঈশপ, চুয়াং চু, রুমি আর আফ্রিকা ও আমেরিকার লোককথা — Imotara-র “গল্প” লাইব্রেরিতে ৮৪৯টি গল্প, অঞ্চল আর অনুভূতি অনুযায়ী সাজানো।",
      tags: ["Bengali", "বাংলা", "গল্প", "লোককথা", "জাতক", "রুমি"],
      body: [
        {
          p: [
            "পৃথিবীর প্রতিটি জাতির কাছে কঠিন মুহূর্তের জন্য গল্প আছে — শোকের জন্য, অহংকারের জন্য, অন্ধকারের ভয়ের জন্য। অনেক গল্প আলাদা পোশাকে একই সত্যি কথা বলে।",
            "Imotara-র **গল্প** (Stories) লাইব্রেরি এগুলোকে এক জায়গায় এনেছে, যাতে কলকাতার পাঠক ঘানার একটা গল্পের সঙ্গে দেখা করতে পারেন, আর মাদ্রিদের পাঠক ছান্দোগ্য উপনিষদের গল্পের সঙ্গে।",
          ],
        },
        {
          h: "লাইব্রেরির সাতটা দরজা",
          list: [
            "**ভারত ও দক্ষিণ এশিয়া**: ৩৫৫টি গল্প — উপনিষদ, জাতক, পঞ্চতন্ত্র আর আরও অনেক কিছু",
            "**ইউরোপ**: ১৬৯টি — ঈশপের গল্প থেকে উত্তরের লোককথা",
            "**আফ্রিকা**: ৯৯টি — কচ্ছপ, চিতাবাঘ আর মাকড়সার গল্প",
            "**পূর্ব ও দক্ষিণ-পূর্ব এশিয়া**: ৯৬টি — চুয়াং চু-র \"প্রজাপতির স্বপ্ন\" সহ",
            "**মধ্যপ্রাচ্য**: ৮১টি — রুমির গল্প আর সওদাগরকে বোকা বানানো সেই টিয়া সহ",
            "**আমেরিকা ও প্রশান্ত মহাসাগর**: ৪৯টি — ক্যারিবিয়ান থেকে আন্দিজ",
            "**সারা পৃথিবী**: সব একসঙ্গে",
          ],
        },
        { shot: true },
        {
          h: "প্রতিটি গল্প জানায় সে কোথা থেকে এসেছে",
          p: [
            "প্রতিটি গল্প আমরা নিজেদের সহজ ভাষায় নতুন করে বলি, আর তার নিচে লিখে দিই কোন ঐতিহ্য বা পুরনো বই থেকে এসেছে। পবিত্র গ্রন্থের গল্প শ্রদ্ধার সঙ্গে বলা হয়েছে। যে গল্প কোনো সম্প্রদায়ের নিজের, আর বলার অধিকার আমাদের নেই, সেগুলো রাখা হয়নি।",
          ],
        },
        {
          h: "অঞ্চল আর অনুভূতি একসঙ্গে",
          p: [
            "একটা অঞ্চল বাছুন, তারপর একটা অনুভূতি — লাইব্রেরি সেই অঞ্চলের সেই অনুভূতির গল্পে নেমে আসে। আফ্রিকার \"সাহস\", জাপানের \"দুঃখ\"। কম একা বোধ করার এটা একটা ছোট উপায়: দূরের মানুষও এমনটাই অনুভব করেছিল, আর তার জন্য কথা খুঁজে পেয়েছিল।",
          ],
        },
      ],
      shotCaption: "অঞ্চল অনুযায়ী গল্প: ভারত, ইউরোপ, আফ্রিকা, এশিয়া, মধ্যপ্রাচ্য, আমেরিকা",
      note: "গল্প পড়া বিনামূল্যে। প্রতিটি গল্প নতুন করে বলা, মূল লেখা নয়; নিচের উৎসের লাইনে লেখা থাকে মূলটা কোথায় পাবেন।",
    },
    es: {
      slug: "cuentos-de-todo-el-mundo",
      title: "Historias antiguas de todos los rincones del mundo, en una biblioteca tranquila",
      description:
        "De los Upanishads y los Jatakas a Esopo, Zhuangzi, Rumi y los cuentos populares de África y América: 849 historias en la biblioteca de Historias de Imotara, por región y por sentimiento.",
      tags: ["Español", "Cuentos populares", "Esopo", "Rumi", "Jataka"],
      body: [
        {
          p: [
            "Todos los pueblos del mundo tienen historias para los momentos difíciles: para el duelo, para el orgullo, para el miedo a la oscuridad. Muchas dicen la misma verdad con ropas muy distintas.",
            "La biblioteca de **Historias** de Imotara las reúne, para que un lector de Calcuta conozca un cuento de Ghana y una lectora de Madrid uno del Chandogya Upanishad.",
          ],
        },
        {
          h: "Siete puertas a la biblioteca",
          list: [
            "**India y Asia del Sur**: 355 historias, de los Upanishads, los Jatakas, el Panchatantra y más",
            "**Europa**: 169, de las fábulas de Esopo a los cuentos del norte",
            "**África**: 99, cuentos de la tortuga, el leopardo y la araña",
            "**Asia oriental y sudoriental**: 96, entre ellas \"El sueño de la mariposa\" de Zhuangzi",
            "**Oriente Medio**: 81, entre ellas cuentos de Rumi y el loro que engañó a un mercader",
            "**América y el Pacífico**: 49, del Caribe a los Andes",
            "**Todo el mundo**: todas juntas",
          ],
        },
        { shot: true },
        {
          h: "Cada historia dice de dónde viene",
          p: [
            "Contamos cada historia con nuestras propias palabras sencillas y, debajo, nombramos la tradición o el libro antiguo de donde viene. Las historias de textos sagrados se cuentan con cuidado. Las que pertenecen a una comunidad y no nos corresponde contar se han dejado fuera.",
          ],
        },
        {
          h: "Región y sentimiento a la vez",
          p: [
            "Elige una región y luego un sentimiento, y la biblioteca se reduce a las historias de esa parte del mundo sobre ese sentimiento. \"Valentía\" de África. \"Tristeza\" de Japón. Es una pequeña forma de sentirse menos solo: gente muy lejana sintió esto también y encontró palabras para ello.",
          ],
        },
      ],
      shotCaption: "Cuentos por región: India, Europa, África, Asia, Oriente Medio, América",
      note: "Leer los cuentos es gratis. Cada historia es una nueva versión, no el texto original; la línea de la fuente dice dónde encontrar el original.",
    },
    ar: {
      slug: "qisas-min-kull-anha-alalam",
      title: "قصص قديمة من كل أنحاء العالم، في مكتبة هادئة واحدة",
      description:
        "من الأوبانيشاد وحكايات جاتاكا إلى إيسوب وتشوانغ تسي والرومي والحكايات الشعبية في أفريقيا والأمريكتين: 849 قصة في مكتبة القصص في إيموتارا، حسب المنطقة والشعور.",
      tags: ["العربية", "حكايات شعبية", "إيسوب", "الرومي", "جاتاكا"],
      body: [
        {
          p: [
            "لكل شعب في العالم قصص للحظات الصعبة: للحزن، وللغرور، وللخوف من الظلام. وكثير منها يقول الحقيقة نفسها بثياب مختلفة جدًا.",
            "تجمعها مكتبة **القصص** (Stories) في إيموتارا، فيلتقي قارئ في كلكتا بحكاية من غانا، وتلتقي قارئة في مدريد بقصة من الأوبانيشاد.",
          ],
        },
        {
          h: "سبعة أبواب إلى المكتبة",
          list: [
            "**الهند وجنوب آسيا**: 355 قصة، من الأوبانيشاد وجاتاكا والبانشاتانترا وغيرها",
            "**أوروبا**: 169، من حكايات إيسوب إلى حكايات الشمال الشعبية",
            "**أفريقيا**: 99، حكايات السلحفاة والفهد والعنكبوت",
            "**شرق وجنوب شرق آسيا**: 96، منها \"حلم الفراشة\" لتشوانغ تسي",
            "**الشرق الأوسط**: 81، منها حكايات الرومي والببغاء الذي خدع التاجر",
            "**الأمريكتان والمحيط الهادئ**: 49، من الكاريبي إلى جبال الأنديز",
            "**العالم كله**: كلها معًا",
          ],
        },
        { shot: true },
        {
          h: "كل قصة تقول من أين جاءت",
          p: [
            "نعيد رواية كل قصة بكلماتنا البسيطة، ونذكر تحتها التقليد أو الكتاب القديم الذي جاءت منه. القصص المأخوذة من نصوص مقدسة تُروى بعناية. أما القصص التي تخص جماعة بعينها وليس لنا أن نرويها فقد تركناها.",
          ],
        },
        {
          h: "المنطقة والشعور معًا",
          p: [
            "اختر منطقة ثم شعورًا، فتضيق المكتبة إلى قصص ذلك الجزء من العالم عن ذلك الشعور. \"الشجاعة\" من أفريقيا. \"الحزن\" من اليابان. إنها طريقة صغيرة لتشعر بوحدة أقل: أناس بعيدون شعروا بهذا أيضًا ووجدوا له كلمات.",
          ],
        },
      ],
      shotCaption: "القصص حسب المنطقة: الهند، أوروبا، أفريقيا، آسيا، الشرق الأوسط، الأمريكتان",
      note: "قراءة القصص مجانية. كل قصة رواية جديدة وليست النص الأصلي؛ وسطر المصدر تحتها يقول أين تجد الأصل.",
    },
  },
};

export const storiesListen: FeatureTopic = {
  key: "stories-listen",
  emoji: "🎧",
  category: "Stories",
  readingTime: 3,
  date: DATE,
  href: "/stories/vu-001",
  text: {
    en: {
      slug: "read-or-listen-to-stories-in-your-language",
      title: "Read a story, or let Imotara read it to you, in your own language",
      description:
        "Every story in Imotara's library can be read in 22 languages, from Bengali and Tamil to Arabic, Spanish and Japanese. Press \"Listen to the story\" and a calm voice reads it aloud.",
      tags: ["Stories", "Listen", "22 languages", "Bedtime", "Reading"],
      body: [
        {
          p: [
            "A story feels different in the language you grew up with. The same fable sounds closer in the words your grandmother used.",
            "That is why every story in Imotara's **Stories** library is there in all 22 of Imotara's languages, and why you can also **listen** to it.",
          ],
        },
        {
          h: "One language everywhere",
          p: [
            "Choose your language once in the ☰ menu, and the library, the story and the \"What this story teaches\" box all follow it. Bengali, Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Gujarati, Punjabi, Odia, Urdu, Arabic, Hebrew, German, Spanish, French, Portuguese, Russian, Chinese, Japanese, Indonesian and English.",
          ],
        },
        { shot: true },
        {
          h: "Press \"Listen to the story\"",
          p: [
            "Tired eyes? Press **Listen to the story**, and a calm voice reads the story aloud in your language. Many people use it at bedtime, or to share a story with a child or an older parent who finds small text hard to read.",
          ],
        },
        {
          h: "Start with this one",
          p: [
            "\"Satyakama tells the truth\" comes from the Chandogya Upanishad. A boy who does not know his father's family tells his teacher the plain truth, and is welcomed for it. It takes two minutes.",
          ],
        },
      ],
      shotCaption: "A story in Imotara, with the \"Listen to the story\" button",
      note: "Reading the stories is free. The reading voice needs an internet connection.",
    },
    hi: {
      slug: "apni-bhasha-mein-kahani-padhen-ya-sunen",
      title: "कहानी पढ़ें, या Imotara से अपनी भाषा में सुनें",
      description:
        "Imotara की लाइब्रेरी की हर कहानी 22 भाषाओं में पढ़ी जा सकती है — बांग्ला और तमिल से अरबी, स्पेनिश और जापानी तक। \"कहानी सुनो\" दबाइए और एक शांत आवाज़ उसे पढ़कर सुनाती है।",
      tags: ["Hindi", "हिन्दी", "कहानियाँ", "सुनें", "22 भाषाएँ"],
      body: [
        {
          p: [
            "जिस भाषा में आप बड़े हुए, उसमें कहानी अलग लगती है। वही कथा दादी के शब्दों में ज़्यादा अपनी लगती है।",
            "इसीलिए Imotara की **कहानियाँ** (Stories) लाइब्रेरी की हर कहानी Imotara की सभी 22 भाषाओं में है, और आप उसे **सुन** भी सकते हैं।",
          ],
        },
        {
          h: "हर जगह एक ही भाषा",
          p: [
            "☰ मेनू में एक बार अपनी भाषा चुनें — लाइब्रेरी, कहानी और \"यह कहानी क्या सिखाती है\" वाला डिब्बा, सब उसी में। बांग्ला, हिन्दी, मराठी, तमिल, तेलुगु, कन्नड़, मलयालम, गुजराती, पंजाबी, ओड़िया, उर्दू, अरबी, हिब्रू, जर्मन, स्पेनिश, फ़्रेंच, पुर्तगाली, रूसी, चीनी, जापानी, इंडोनेशियाई और अंग्रेज़ी।",
          ],
        },
        { shot: true },
        {
          h: "\"कहानी सुनो\" दबाइए",
          p: [
            "आँखें थकी हैं? **कहानी सुनो** दबाइए, और एक शांत आवाज़ आपकी भाषा में कहानी पढ़कर सुनाएगी। बहुत लोग इसे सोने से पहले इस्तेमाल करते हैं, या किसी बच्चे या बुज़ुर्ग माता-पिता के साथ कहानी बाँटने के लिए जिन्हें छोटे अक्षर पढ़ने में दिक्कत होती है।",
          ],
        },
        {
          h: "इस कहानी से शुरू करें",
          p: [
            "\"सत्यकाम सच बोलता है\" छांदोग्य उपनिषद से है। एक लड़का, जिसे अपने पिता के कुल का पता नहीं, गुरु को सीधा सच बताता है — और इसी के लिए स्वीकार किया जाता है। दो मिनट लगते हैं।",
          ],
        },
      ],
      shotCaption: "Imotara में एक कहानी — \"कहानी सुनो\" बटन के साथ",
      note: "कहानियाँ पढ़ना मुफ़्त है। कहानी सुनाने वाली आवाज़ के लिए इंटरनेट चाहिए।",
    },
    bn: {
      slug: "nijer-bhashay-golpo-porun-ba-shunun",
      title: "গল্প পড়ুন, বা Imotara-র কাছে নিজের ভাষায় শুনুন",
      description:
        "Imotara-র লাইব্রেরির প্রতিটি গল্প ২২টি ভাষায় পড়া যায় — বাংলা আর তামিল থেকে আরবি, স্প্যানিশ আর জাপানি। \"গল্পটা শোনো\" টিপুন, এক শান্ত কণ্ঠ গল্পটা পড়ে শোনাবে।",
      tags: ["Bengali", "বাংলা", "গল্প", "শুনুন", "২২টি ভাষা"],
      body: [
        {
          p: [
            "যে ভাষায় বড় হয়েছেন, সেই ভাষায় গল্প অন্যরকম লাগে। একই গল্প ঠাকুমার ভাষায় অনেক বেশি কাছের মনে হয়।",
            "তাই Imotara-র **গল্প** (Stories) লাইব্রেরির প্রতিটি গল্প Imotara-র ২২টি ভাষাতেই আছে, আর আপনি সেটা **শুনতেও** পারেন।",
          ],
        },
        {
          h: "সব জায়গায় একই ভাষা",
          p: [
            "☰ মেনুতে একবার ভাষা বেছে নিন — লাইব্রেরি, গল্প আর \"এই গল্প কী শেখায়\" বাক্স, সব সেই ভাষায়। বাংলা, হিন্দি, মারাঠি, তামিল, তেলুগু, কন্নড়, মালায়ালম, গুজরাটি, পাঞ্জাবি, ওড়িয়া, উর্দু, আরবি, হিব্রু, জার্মান, স্প্যানিশ, ফরাসি, পর্তুগিজ, রুশ, চীনা, জাপানি, ইন্দোনেশীয় আর ইংরেজি।",
          ],
        },
        { shot: true },
        {
          h: "\"গল্পটা শোনো\" টিপুন",
          p: [
            "চোখ ক্লান্ত? **গল্পটা শোনো** টিপুন, এক শান্ত কণ্ঠ আপনার ভাষায় গল্পটা পড়ে শোনাবে। অনেকে ঘুমোনোর আগে শোনেন, বা কোনো শিশু কিংবা বয়স্ক বাবা-মায়ের সঙ্গে গল্প ভাগ করে নিতে, যাঁদের ছোট লেখা পড়তে কষ্ট হয়।",
          ],
        },
        {
          h: "এই গল্পটা দিয়ে শুরু করুন",
          p: [
            "\"সত্যকাম সত্যি বলে\" ছান্দোগ্য উপনিষদের গল্প। যে ছেলেটা নিজের বাবার বংশ জানে না, সে গুরুকে সোজা সত্যিটা বলে — আর সেই জন্যই তাকে গ্রহণ করা হয়। দু'মিনিট লাগে।",
          ],
        },
      ],
      shotCaption: "Imotara-তে একটা গল্প — \"গল্পটা শোনো\" বোতাম সহ",
      note: "গল্প পড়া বিনামূল্যে। গল্প পড়ে শোনানোর কণ্ঠের জন্য ইন্টারনেট লাগে।",
    },
    es: {
      slug: "lee-o-escucha-cuentos-en-tu-idioma",
      title: "Lee un cuento, o deja que Imotara te lo lea, en tu propio idioma",
      description:
        "Cada historia de la biblioteca de Imotara se puede leer en 22 idiomas, del bengalí y el tamil al árabe, el español y el japonés. Pulsa \"Escuchar la historia\" y una voz tranquila la lee en voz alta.",
      tags: ["Español", "Cuentos", "Escuchar", "22 idiomas", "Antes de dormir"],
      body: [
        {
          p: [
            "Un cuento se siente distinto en el idioma en que creciste. La misma fábula suena más cercana con las palabras que usaba tu abuela.",
            "Por eso cada historia de la biblioteca de **Historias** de Imotara está en los 22 idiomas de Imotara, y por eso también puedes **escucharla**.",
          ],
        },
        {
          h: "Un solo idioma en todas partes",
          p: [
            "Elige tu idioma una vez en el menú ☰, y la biblioteca, el cuento y el recuadro \"Lo que nos enseña esta historia\" lo siguen. Bengalí, hindi, maratí, tamil, telugu, canarés, malayalam, guyaratí, panyabí, oriya, urdu, árabe, hebreo, alemán, español, francés, portugués, ruso, chino, japonés, indonesio e inglés.",
          ],
        },
        { shot: true },
        {
          h: "Pulsa \"Escuchar la historia\"",
          p: [
            "¿Ojos cansados? Pulsa **Escuchar la historia** y una voz tranquila te lee el cuento en tu idioma. Mucha gente lo usa antes de dormir, o para compartir un cuento con un niño o con un padre mayor al que le cuesta leer letra pequeña.",
          ],
        },
        {
          h: "Empieza por este",
          p: [
            "\"Satyakama dice la verdad\" viene del Chandogya Upanishad. Un niño que no conoce la familia de su padre le dice a su maestro la pura verdad, y por eso es acogido. Se lee en dos minutos.",
          ],
        },
      ],
      shotCaption: "Un cuento en Imotara, con el botón \"Escuchar la historia\"",
      note: "Leer los cuentos es gratis. La voz que lee necesita conexión a internet.",
    },
    ar: {
      slug: "iqra-aw-istami-lilqisas-bilughatik",
      title: "اقرأ قصة، أو دع إيموتارا يقرؤها لك، بلغتك",
      description:
        "يمكن قراءة كل قصة في مكتبة إيموتارا بـ22 لغة، من البنغالية والتاميلية إلى العربية والإسبانية واليابانية. اضغط \"الاستماع إلى القصة\" فيقرؤها صوت هادئ بصوت مسموع.",
      tags: ["العربية", "قصص", "استماع", "22 لغة", "قبل النوم"],
      body: [
        {
          p: [
            "للقصة وقع مختلف باللغة التي نشأت عليها. الحكاية نفسها تبدو أقرب بالكلمات التي كانت جدتك تستعملها.",
            "لهذا توجد كل قصة في مكتبة **القصص** (Stories) في إيموتارا بلغات إيموتارا الـ22 كلها، ولهذا يمكنك أيضًا **الاستماع** إليها.",
          ],
        },
        {
          h: "لغة واحدة في كل مكان",
          p: [
            "اختر لغتك مرة واحدة من القائمة ☰، فتتبعها المكتبة والقصة ومربع \"ماذا تعلّمنا هذه القصة\". البنغالية والهندية والماراثية والتاميلية والتيلوغوية والكنادية والمالايالامية والغوجاراتية والبنجابية والأوديا والأردية والعربية والعبرية والألمانية والإسبانية والفرنسية والبرتغالية والروسية والصينية واليابانية والإندونيسية والإنجليزية.",
          ],
        },
        { shot: true },
        {
          h: "اضغط \"الاستماع إلى القصة\"",
          p: [
            "عيناك متعبتان؟ اضغط **الاستماع إلى القصة**، فيقرأ لك صوت هادئ القصة بلغتك. يستعمله كثيرون قبل النوم، أو لمشاركة قصة مع طفل أو مع أب أو أم كبيرين يصعب عليهما قراءة الخط الصغير.",
          ],
        },
        {
          h: "ابدأ بهذه القصة",
          p: [
            "\"ساتياكاما يقول الحقيقة\" من الأوبانيشاد. فتى لا يعرف عائلة أبيه يقول لمعلّمه الحقيقة كما هي، فيُقبَل لأجلها. تُقرأ في دقيقتين.",
          ],
        },
      ],
      shotCaption: "قصة في إيموتارا، مع زر \"الاستماع إلى القصة\"",
      note: "قراءة القصص مجانية. الصوت القارئ يحتاج إلى اتصال بالإنترنت.",
    },
  },
};

export const STORY_TOPICS: FeatureTopic[] = [storiesByFeeling, storiesWorld, storiesListen];
