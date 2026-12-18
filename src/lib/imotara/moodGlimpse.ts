// src/lib/imotara/moodGlimpse.ts
//
// #205 (owner, 29 Nov 2026: "start 1 and 2"): the chat page's "Mood glimpse" line was ENGLISH for every
// language — a Japanese message got "You seem a bit low. It's okay to feel this way — Imotara is here with
// you." The page now picks a KEY (getLocalMoodHint) and shows it here, in the language the crisis card uses
// (their stated choice, else the script / words they wrote, else the browser's language).
// Registers follow the crisis card in each language (bn তুমি, hi तुम, ru вы, es/fr/de/id informal, pt você).
// Gender-neutral wording where the language allows it (es / fr / pt / he avoid a gendered adjective).
// On screen only — never sent with a reply.

export const MOOD_GLIMPSE_KEYS = ["stuck", "low", "tense", "upset", "joy", "light"] as const;
export type MoodGlimpseKey = (typeof MOOD_GLIMPSE_KEYS)[number];

type Lines = Record<MoodGlimpseKey, string> & { label: string };

export const MOOD_GLIMPSE: Record<string, Lines> = {
  en: {
    label: "Mood glimpse",
    stuck: "You sound a bit stuck or unsure. It's okay to take time to untangle things.",
    low: "You seem a bit low. It's okay to feel this way — {name} is here with you.",
    tense: "It sounds like something is making you feel tense or worried.",
    upset: "It sounds like something has really upset or frustrated you.",
    joy: "I can sense some joy or lightness in what you're sharing.",
    light: "I can sense a little bit of light or hope in what you're saying.",
  },
  hi: {
    label: "मन की झलक",
    stuck: "लगता है तुम थोड़ा उलझन में हो। चीज़ों को सुलझाने के लिए समय लेना ठीक है।",
    low: "लगता है तुम्हारा मन थोड़ा उदास है। ऐसा महसूस करना ठीक है — {name} तुम्हारे साथ है।",
    tense: "लगता है कोई बात तुम्हें बेचैन या चिंतित कर रही है।",
    upset: "लगता है किसी बात ने तुम्हें सच में परेशान या नाराज़ किया है।",
    joy: "तुम्हारी बातों में कुछ खुशी या हल्कापन महसूस हो रहा है।",
    light: "तुम्हारी बातों में थोड़ी रोशनी या उम्मीद झलक रही है।",
  },
  mr: {
    label: "मनाची झलक",
    stuck: "तुम्ही थोडे गोंधळलेले वाटताय. गोष्टी उलगडायला वेळ घेणं ठीक आहे.",
    low: "तुमचं मन थोडं उदास वाटतंय. असं वाटणं ठीक आहे — {name} तुमच्यासोबत आहे.",
    tense: "काहीतरी तुम्हाला अस्वस्थ किंवा काळजीत टाकतंय असं वाटतं.",
    upset: "कोणत्यातरी गोष्टीने तुम्हाला खरंच त्रास दिलाय किंवा राग आणलाय असं वाटतं.",
    joy: "तुमच्या बोलण्यात थोडा आनंद किंवा हलकेपणा जाणवतोय.",
    light: "तुमच्या बोलण्यात थोडा प्रकाश किंवा आशा जाणवतेय.",
  },
  bn: {
    label: "মনের ঝলক",
    stuck: "মনে হচ্ছে তুমি একটু আটকে আছ বা দ্বিধায় আছ। ধীরে ধীরে সব গুছিয়ে নিতে সময় নেওয়া ঠিক আছে।",
    low: "মনে হচ্ছে তোমার মনটা একটু খারাপ। এমন লাগা স্বাভাবিক — {name} তোমার পাশে আছে।",
    tense: "মনে হচ্ছে কিছু একটা তোমাকে অস্থির বা চিন্তিত করে তুলছে।",
    upset: "মনে হচ্ছে কিছু একটা তোমাকে সত্যিই কষ্ট দিয়েছে বা বিরক্ত করেছে।",
    joy: "তোমার কথায় একটু আনন্দ বা হালকা ভাব টের পাচ্ছি।",
    light: "তোমার কথায় একটু আলো বা আশার ছোঁয়া টের পাচ্ছি।",
  },
  ta: {
    label: "மனநிலைக் குறிப்பு",
    stuck: "நீங்கள் கொஞ்சம் குழப்பத்தில் இருப்பது போல் தெரிகிறது. விஷயங்களைத் தெளிவுபடுத்த நேரம் எடுத்துக்கொள்வது பரவாயில்லை.",
    low: "உங்கள் மனம் கொஞ்சம் சோர்வாக இருப்பது போல் தெரிகிறது. இப்படி உணர்வது பரவாயில்லை — {name} உங்களுடன் இருக்கிறது.",
    tense: "ஏதோ ஒன்று உங்களைப் பதற்றமாகவோ கவலையாகவோ உணர வைக்கிறது போல் தெரிகிறது.",
    upset: "ஏதோ ஒன்று உங்களை மிகவும் வருத்தப்படுத்தியிருக்கிறது அல்லது எரிச்சலூட்டியிருக்கிறது போல் தெரிகிறது.",
    joy: "நீங்கள் பகிர்வதில் கொஞ்சம் மகிழ்ச்சியும் லேசான உணர்வும் தெரிகிறது.",
    light: "நீங்கள் சொல்வதில் கொஞ்சம் வெளிச்சமும் நம்பிக்கையும் தெரிகிறது.",
  },
  te: {
    label: "మనసు స్థితి",
    stuck: "మీరు కొంచెం అయోమయంలో ఉన్నట్టు అనిపిస్తోంది. విషయాలను నెమ్మదిగా విప్పుకోవడానికి సమయం తీసుకోవడం పర్వాలేదు.",
    low: "మీ మనసు కొంచెం బాధగా ఉన్నట్టు అనిపిస్తోంది. ఇలా అనిపించడం సహజమే — {name} మీతోనే ఉంది.",
    tense: "ఏదో విషయం మిమ్మల్ని ఆందోళనగా లేదా కలవరంగా ఉంచుతున్నట్టు అనిపిస్తోంది.",
    upset: "ఏదో విషయం మిమ్మల్ని నిజంగా బాధపెట్టినట్టు లేదా చిరాకుపెట్టినట్టు అనిపిస్తోంది.",
    joy: "మీరు పంచుకుంటున్న దాంట్లో కొంచెం ఆనందం, తేలికదనం కనిపిస్తోంది.",
    light: "మీ మాటల్లో కొంచెం వెలుగు, ఆశ కనిపిస్తోంది.",
  },
  kn: {
    label: "ಮನಸ್ಥಿತಿಯ ನೋಟ",
    stuck: "ನೀವು ಸ್ವಲ್ಪ ಗೊಂದಲದಲ್ಲಿರುವಂತೆ ಕಾಣುತ್ತಿದೆ. ವಿಷಯಗಳನ್ನು ಬಿಡಿಸಿಕೊಳ್ಳಲು ಸಮಯ ತೆಗೆದುಕೊಳ್ಳುವುದು ಸರಿ.",
    low: "ನಿಮ್ಮ ಮನಸ್ಸು ಸ್ವಲ್ಪ ಬೇಸರದಲ್ಲಿರುವಂತೆ ಕಾಣುತ್ತಿದೆ. ಹೀಗೆ ಅನಿಸುವುದು ಸಹಜ — {name} ನಿಮ್ಮ ಜೊತೆಗಿದೆ.",
    tense: "ಯಾವುದೋ ವಿಷಯ ನಿಮ್ಮನ್ನು ಆತಂಕ ಅಥವಾ ಚಿಂತೆಗೆ ಈಡುಮಾಡುತ್ತಿರುವಂತೆ ಕಾಣುತ್ತಿದೆ.",
    upset: "ಯಾವುದೋ ವಿಷಯ ನಿಮ್ಮನ್ನು ನಿಜವಾಗಿಯೂ ನೋಯಿಸಿದೆ ಅಥವಾ ಸಿಟ್ಟು ತರಿಸಿದೆ ಎನಿಸುತ್ತದೆ.",
    joy: "ನೀವು ಹಂಚಿಕೊಳ್ಳುತ್ತಿರುವುದರಲ್ಲಿ ಸ್ವಲ್ಪ ಸಂತೋಷ ಅಥವಾ ಹಗುರತನ ಕಾಣುತ್ತಿದೆ.",
    light: "ನಿಮ್ಮ ಮಾತಿನಲ್ಲಿ ಸ್ವಲ್ಪ ಬೆಳಕು ಅಥವಾ ಭರವಸೆ ಕಾಣುತ್ತಿದೆ.",
  },
  ml: {
    label: "മനസ്സിന്റെ ഒരു നോട്ടം",
    stuck: "നിങ്ങൾ അൽപ്പം ആശയക്കുഴപ്പത്തിലാണെന്ന് തോന്നുന്നു. കാര്യങ്ങൾ പതുക്കെ അഴിച്ചെടുക്കാൻ സമയമെടുക്കുന്നതിൽ കുഴപ്പമില്ല.",
    low: "നിങ്ങളുടെ മനസ്സ് അൽപ്പം വിഷമത്തിലാണെന്ന് തോന്നുന്നു. ഇങ്ങനെ തോന്നുന്നത് സ്വാഭാവികമാണ് — {name} നിങ്ങളോടൊപ്പമുണ്ട്.",
    tense: "എന്തോ ഒന്ന് നിങ്ങളെ അസ്വസ്ഥതയിലാക്കുകയോ ആശങ്കപ്പെടുത്തുകയോ ചെയ്യുന്നതായി തോന്നുന്നു.",
    upset: "എന്തോ ഒന്ന് നിങ്ങളെ ശരിക്കും വിഷമിപ്പിക്കുകയോ ദേഷ്യപ്പെടുത്തുകയോ ചെയ്തതായി തോന്നുന്നു.",
    joy: "നിങ്ങൾ പങ്കുവയ്ക്കുന്നതിൽ അൽപ്പം സന്തോഷവും ലാഘവവും അനുഭവപ്പെടുന്നു.",
    light: "നിങ്ങളുടെ വാക്കുകളിൽ അൽപ്പം വെളിച്ചവും പ്രതീക്ഷയും കാണുന്നു.",
  },
  gu: {
    label: "મનની ઝલક",
    stuck: "લાગે છે તમે થોડા મૂંઝવણમાં છો. વાતોને ધીમે ધીમે ઉકેલવા સમય લેવો ઠીક છે.",
    low: "લાગે છે તમારું મન થોડું ઉદાસ છે. આવું લાગવું સ્વાભાવિક છે — {name} તમારી સાથે છે.",
    tense: "લાગે છે કોઈ વાત તમને બેચેન કે ચિંતિત કરી રહી છે.",
    upset: "લાગે છે કોઈ વાતે તમને ખરેખર દુઃખી કે ગુસ્સે કર્યા છે.",
    joy: "તમારી વાતમાં થોડો આનંદ કે હળવાશ અનુભવાય છે.",
    light: "તમારી વાતમાં થોડો પ્રકાશ કે આશા દેખાય છે.",
  },
  pa: {
    label: "ਮਨ ਦੀ ਝਲਕ",
    stuck: "ਲੱਗਦਾ ਹੈ ਤੁਸੀਂ ਥੋੜ੍ਹੇ ਉਲਝਣ ਵਿੱਚ ਹੋ। ਗੱਲਾਂ ਨੂੰ ਸੁਲਝਾਉਣ ਲਈ ਸਮਾਂ ਲੈਣਾ ਠੀਕ ਹੈ।",
    low: "ਲੱਗਦਾ ਹੈ ਤੁਹਾਡਾ ਮਨ ਥੋੜ੍ਹਾ ਉਦਾਸ ਹੈ। ਇੰਝ ਮਹਿਸੂਸ ਕਰਨਾ ਠੀਕ ਹੈ — {name} ਤੁਹਾਡੇ ਨਾਲ ਹੈ।",
    tense: "ਲੱਗਦਾ ਹੈ ਕੋਈ ਗੱਲ ਤੁਹਾਨੂੰ ਬੇਚੈਨ ਜਾਂ ਫ਼ਿਕਰਮੰਦ ਕਰ ਰਹੀ ਹੈ।",
    upset: "ਲੱਗਦਾ ਹੈ ਕਿਸੇ ਗੱਲ ਨੇ ਤੁਹਾਨੂੰ ਸੱਚਮੁੱਚ ਦੁਖੀ ਜਾਂ ਨਾਰਾਜ਼ ਕੀਤਾ ਹੈ।",
    joy: "ਤੁਹਾਡੀਆਂ ਗੱਲਾਂ ਵਿੱਚ ਥੋੜ੍ਹੀ ਖੁਸ਼ੀ ਜਾਂ ਹਲਕਾਪਣ ਮਹਿਸੂਸ ਹੋ ਰਿਹਾ ਹੈ।",
    light: "ਤੁਹਾਡੀਆਂ ਗੱਲਾਂ ਵਿੱਚ ਥੋੜ੍ਹੀ ਰੌਸ਼ਨੀ ਜਾਂ ਉਮੀਦ ਝਲਕਦੀ ਹੈ।",
  },
  or: {
    label: "ମନର ଝଲକ",
    stuck: "ମନେ ହେଉଛି ତୁମେ ଟିକେ ଦ୍ୱିଧାରେ ଅଛ। ଜିନିଷଗୁଡ଼ିକୁ ଧୀରେ ଧୀରେ ସଜାଡ଼ିବା ପାଇଁ ସମୟ ନେବା ଠିକ୍ ଅଛି।",
    low: "ମନେ ହେଉଛି ତୁମ ମନ ଟିକେ ଦୁଃଖୀ। ଏମିତି ଲାଗିବା ସ୍ୱାଭାବିକ — {name} ତୁମ ସାଙ୍ଗରେ ଅଛି।",
    tense: "ମନେ ହେଉଛି କିଛି କଥା ତୁମକୁ ଅସ୍ଥିର ବା ଚିନ୍ତିତ କରୁଛି।",
    upset: "ମନେ ହେଉଛି କିଛି କଥା ତୁମକୁ ସତରେ ଦୁଃଖ ଦେଇଛି ବା ବିରକ୍ତ କରିଛି।",
    joy: "ତୁମ କଥାରେ ଟିକେ ଆନନ୍ଦ ବା ହାଲୁକା ଭାବ ଅନୁଭବ ହେଉଛି।",
    light: "ତୁମ କଥାରେ ଟିକେ ଆଲୋକ ବା ଆଶା ଦେଖାଯାଉଛି।",
  },
  he: {
    label: "הצצה למצב הרוח",
    stuck: "נשמע שקצת קשה לדעת מה לעשות עכשיו. זה בסדר לקחת זמן כדי לסדר את הדברים.",
    low: "נשמע שמצב הרוח קצת ירוד. זה בסדר להרגיש ככה — {name} כאן איתך.",
    tense: "נשמע שמשהו גורם לך למתח או לדאגה.",
    upset: "נשמע שמשהו ממש הרגיז או תסכל אותך.",
    joy: "נשמעת כאן קצת שמחה או קלילות.",
    light: "נשמע כאן קצת אור או תקווה.",
  },
  ar: {
    label: "لمحة عن المزاج",
    stuck: "يبدو أنك عالق قليلاً أو غير متأكد. لا بأس أن تأخذ وقتك لترتيب الأمور.",
    low: "يبدو أنك حزين قليلاً. لا بأس أن تشعر بهذا — {name} هنا معك.",
    tense: "يبدو أن شيئاً ما يجعلك تشعر بالتوتر أو القلق.",
    upset: "يبدو أن شيئاً ما أزعجك أو أغضبك حقاً.",
    joy: "أشعر ببعض الفرح أو الخفة فيما تشاركه.",
    light: "أشعر بقليل من النور أو الأمل فيما تقوله.",
  },
  ur: {
    label: "دل کی جھلک",
    stuck: "لگتا ہے تم تھوڑی الجھن میں ہو۔ باتوں کو سلجھانے کے لیے وقت لینا ٹھیک ہے۔",
    low: "لگتا ہے تمہارا دل تھوڑا اداس ہے۔ ایسا محسوس کرنا ٹھیک ہے — {name} تمہارے ساتھ ہے۔",
    tense: "لگتا ہے کوئی بات تمہیں بے چین یا فکرمند کر رہی ہے۔",
    upset: "لگتا ہے کسی بات نے تمہیں واقعی پریشان یا ناراض کیا ہے۔",
    joy: "تمہاری باتوں میں کچھ خوشی یا ہلکا پن محسوس ہو رہا ہے۔",
    light: "تمہاری باتوں میں تھوڑی روشنی یا امید جھلک رہی ہے۔",
  },
  ja: {
    label: "気持ちのひとこと",
    stuck: "少し行き詰まっていたり、迷っていたりするようですね。ゆっくり整理する時間をとっても大丈夫です。",
    low: "少し気持ちが沈んでいるようですね。そう感じても大丈夫です — {name}がそばにいます。",
    tense: "何かが緊張や不安を感じさせているようですね。",
    upset: "何かに本当に動揺したり、もどかしく感じたりしているようですね。",
    joy: "お話から、うれしさや軽やかさが伝わってきます。",
    light: "お話から、少しの明るさや希望が感じられます。",
  },
  zh: {
    label: "情绪一瞥",
    stuck: "您好像有点卡住了，或者不太确定。慢慢理清思绪也没关系。",
    low: "您好像有点低落。有这样的感受没关系 — {name}在这里陪着您。",
    tense: "好像有什么事让您感到紧张或担心。",
    upset: "好像有什么事真的让您难过或烦躁。",
    joy: "从您分享的内容里，能感受到一些开心和轻松。",
    light: "从您说的话里，能感受到一点光亮和希望。",
  },
  ru: {
    label: "Настроение вкратце",
    stuck: "Кажется, вы немного запутались или не уверены. Это нормально — не спеша во всём разобраться.",
    low: "Кажется, вам немного грустно. Так чувствовать — нормально, {name} рядом с вами.",
    tense: "Похоже, что-то вызывает у вас напряжение или тревогу.",
    upset: "Похоже, что-то вас по-настоящему расстроило или раздосадовало.",
    joy: "В ваших словах чувствуется радость или лёгкость.",
    light: "В ваших словах чувствуется немного света или надежды.",
  },
  es: {
    label: "Un vistazo a tu ánimo",
    stuck: "Parece que no tienes claro qué hacer. Está bien tomarte tu tiempo para ordenar las cosas.",
    low: "Parece que tienes el ánimo un poco bajo. Está bien sentirse así — {name} está aquí contigo.",
    tense: "Parece que algo te está generando tensión o preocupación.",
    upset: "Parece que algo te ha molestado o frustrado de verdad.",
    joy: "Noto algo de alegría o ligereza en lo que compartes.",
    light: "Noto un poco de luz o esperanza en lo que dices.",
  },
  fr: {
    label: "Aperçu de votre humeur",
    stuck: "On dirait que vous ne savez pas trop quoi faire. C'est normal de prendre le temps de démêler les choses.",
    low: "On dirait que vous avez un peu le moral en baisse. C'est normal de ressentir ça — {name} est là avec vous.",
    tense: "On dirait que quelque chose vous cause de la tension ou de l'inquiétude.",
    upset: "On dirait que quelque chose vous cause beaucoup de contrariété ou de frustration.",
    joy: "Je sens un peu de joie ou de légèreté dans ce que vous partagez.",
    light: "Je sens un peu de lumière ou d'espoir dans ce que vous dites.",
  },
  de: {
    label: "Stimmungsbild",
    stuck: "Du wirkst gerade etwas festgefahren oder unsicher. Es ist okay, dir Zeit zu nehmen, um die Dinge zu sortieren.",
    low: "Du wirkst gerade etwas niedergeschlagen. Es ist okay, sich so zu fühlen — {name} ist bei dir.",
    tense: "Es klingt, als würde dich etwas anspannen oder beunruhigen.",
    upset: "Es klingt, als hätte dich etwas wirklich aufgewühlt oder frustriert.",
    joy: "Ich spüre etwas Freude oder Leichtigkeit in dem, was du teilst.",
    light: "Ich spüre ein bisschen Licht oder Hoffnung in deinen Worten.",
  },
  pt: {
    label: "Um olhar sobre seu humor",
    stuck: "Parece que você está sem saber bem o que fazer. Tudo bem levar um tempo para organizar as coisas.",
    low: "Parece que você está um pouco pra baixo. Tudo bem se sentir assim — {name} está aqui com você.",
    tense: "Parece que algo está causando tensão ou preocupação em você.",
    upset: "Parece que algo realmente incomodou ou frustrou você.",
    joy: "Sinto um pouco de alegria ou leveza no que você compartilha.",
    light: "Sinto um pouco de luz ou esperança no que você diz.",
  },
  id: {
    label: "Sekilas suasana hati",
    stuck: "Sepertinya kamu sedang agak bingung atau buntu. Tidak apa-apa meluangkan waktu untuk mengurai semuanya.",
    low: "Sepertinya kamu sedang agak sedih. Tidak apa-apa merasa begini — {name} ada di sini bersamamu.",
    tense: "Sepertinya ada sesuatu yang membuatmu tegang atau cemas.",
    upset: "Sepertinya ada sesuatu yang benar-benar membuatmu kesal atau frustrasi.",
    joy: "Aku bisa merasakan sedikit kebahagiaan atau kelegaan dari ceritamu.",
    light: "Aku bisa merasakan sedikit cahaya atau harapan dari kata-katamu.",
  },
};

/** The line for `key` in `lang` (English when the language has no entry), with the companion's name. */
export function moodGlimpseText(key: MoodGlimpseKey, lang: string, name: string): string {
  const l = MOOD_GLIMPSE[lang] ?? MOOD_GLIMPSE.en;
  return l[key].replace("{name}", name || "Imotara");
}

/** The card's small heading in `lang`. */
export function moodGlimpseLabel(lang: string): string {
  return (MOOD_GLIMPSE[lang] ?? MOOD_GLIMPSE.en).label;
}
