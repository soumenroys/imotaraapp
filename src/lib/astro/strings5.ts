// Owner 27 Dec 2026 (approved mock-up): (1) the Western tab never calls its rising sign "lagna" and says,
// in one line, that its zodiac is ~24° apart from the kundali's; a warning when lagna / rashi sits right at a
// sign's edge. (2) A Your stars answer uses 3 of the shared free messages (then 3 credits) — said on screen.
// All 22 languages. Missing language ⇒ English. ⛔ No "AI" / chatbot / vendor names. Bengali তুমি · Hindi आप.

export interface Round5Strings {
  /** The Western rising sign — a word that is NOT "lagna" in any language. Shown as "<word> (<Western>)". */
  risingWord: string;
  /** Under the Western tiles. v = the language's own "Vedic" tab name. */
  westNote: (v: string) => string;
  /** Lagna within 1° of a sign edge. s = the neighbouring sign. */
  edgeLagna: (s: string) => string;
  /** Moon within 1° of a sign edge. s = the neighbouring sign. */
  edgeRashi: (s: string) => string;
  /** n = stars questions the free messages still cover today (already in the language's digits). */
  costLine: (n: string) => string;
  costFoot: string;
  /** Fewer than 3 free messages left. n = how many are left. */
  limit3: (n: string) => string;
  /** Past the free messages, answering from credits. n = credits left. */
  creditLine: (n: string) => string;
}

const en: Round5Strings = {
  risingWord: "Rising sign",
  westNote: (v) => `Western astrology uses a zodiac about 24° apart, so these signs may not match your kundali. For your rashi and lagna as in your kundali, open ${v}.`,
  edgeLagna: (s) => `Very close to the edge — a birth time a few minutes different could make it ${s}`,
  edgeRashi: (s) => `The Moon is at the edge of the sign — some almanacs may show ${s}`,
  costLine: (n) => `✨ Each Your stars answer uses 3 messages · ${n} more questions today`,
  costFoot: "(20 free messages a day = 20 chat replies, or 6 stars answers)",
  limit3: (n) => `Today's free messages can't cover a stars question (an answer uses 3, ${n} left). You can keep chatting, or recharge to ask now — 3 credits per answer.`,
  creditLine: (n) => `✨ Now using recharge credits — 3 per stars answer · ${n} credits left`,
};

const bn: Round5Strings = {
  risingWord: "উদয় রাশি",
  westNote: (v) => `পাশ্চাত্য মতে রাশিচক্র প্রায় ২৪° আলাদা — তাই এখানকার চিহ্ন কুষ্ঠির সঙ্গে না-ও মিলতে পারে। তোমার কুষ্ঠির রাশি ও লগ্ন দেখতে ${v} খোলো।`,
  edgeLagna: (s) => `সীমানার খুব কাছে — জন্মসময় কয়েক মিনিট এদিক-ওদিক হলে ${s} হতে পারে`,
  edgeRashi: (s) => `চাঁদ রাশির একেবারে সীমানায় — কোনো কোনো পঞ্জিকায় ${s} দেখাতে পারে`,
  costLine: (n) => `✨ তারার প্রতিটি উত্তরে ৩টি মেসেজ লাগে · আজ আর ${n}টি প্রশ্ন করা যাবে`,
  costFoot: "(রোজ ২০টা ফ্রি মেসেজ = চ্যাটে ২০টা উত্তর, বা তারায় ৬টা উত্তর)",
  limit3: (n) => `আজকের ফ্রি মেসেজে আর তারার প্রশ্ন হবে না (একটা উত্তরে ৩টা লাগে, বাকি ${n}টা)। চ্যাটে কথা চালিয়ে যেতে পারো, বা রিচার্জ করে এখনই প্রশ্ন করো — প্রতি উত্তরে ৩ ক্রেডিট।`,
  creditLine: (n) => `✨ এখন রিচার্জ ক্রেডিট থেকে — তারার প্রতি উত্তরে ৩টি · বাকি ${n} ক্রেডিট`,
};

const hi: Round5Strings = {
  risingWord: "उदय राशि",
  westNote: (v) => `पश्चिमी पद्धति में राशिचक्र लगभग 24° अलग होता है — इसलिए ये राशियाँ आपकी कुंडली से शायद मेल न खाएँ। कुंडली वाली अपनी राशि और लग्न देखने के लिए ${v} खोलें।`,
  edgeLagna: (s) => `सीमा के बहुत पास — जन्म का समय कुछ मिनट अलग होने पर ${s} हो सकता है`,
  edgeRashi: (s) => `चंद्रमा राशि की सीमा पर है — कुछ पंचांग ${s} दिखा सकते हैं`,
  costLine: (n) => `✨ सितारों के हर जवाब में 3 मैसेज लगते हैं · आज ${n} और सवाल पूछ सकते हैं`,
  costFoot: "(रोज़ 20 मुफ़्त मैसेज = चैट में 20 जवाब, या सितारों में 6 जवाब)",
  limit3: (n) => `आज के मुफ़्त मैसेज से अब सितारों का सवाल नहीं हो सकता (एक जवाब में 3 लगते हैं, ${n} बचे हैं)। आप चैट जारी रख सकते हैं, या अभी पूछने के लिए रिचार्ज करें — हर जवाब पर 3 क्रेडिट।`,
  creditLine: (n) => `✨ अब रिचार्ज क्रेडिट से — सितारों के हर जवाब पर 3 · ${n} क्रेडिट बचे`,
};

const mr: Round5Strings = {
  risingWord: "उदय रास",
  westNote: (v) => `पाश्चात्त्य पद्धतीत राशिचक्र सुमारे 24° वेगळे असते — त्यामुळे या राशी तुमच्या कुंडलीशी जुळतीलच असे नाही. कुंडलीतील तुमची रास आणि लग्न पाहण्यासाठी ${v} उघडा.`,
  edgeLagna: (s) => `सीमेच्या अगदी जवळ — जन्मवेळ काही मिनिटे वेगळी असल्यास ${s} होऊ शकते`,
  edgeRashi: (s) => `चंद्र राशीच्या सीमेवर आहे — काही पंचांगांत ${s} दिसू शकते`,
  costLine: (n) => `✨ ताऱ्यांच्या प्रत्येक उत्तराला 3 मेसेज लागतात · आज आणखी ${n} प्रश्न विचारू शकता`,
  costFoot: "(रोज 20 मोफत मेसेज = चॅटमध्ये 20 उत्तरे, किंवा ताऱ्यांमध्ये 6 उत्तरे)",
  limit3: (n) => `आजच्या मोफत मेसेजमध्ये आता ताऱ्यांचा प्रश्न होणार नाही (एका उत्तराला 3 लागतात, ${n} उरले). तुम्ही चॅट सुरू ठेवू शकता, किंवा आत्ताच विचारण्यासाठी रिचार्ज करा — प्रत्येक उत्तराला 3 क्रेडिट.`,
  creditLine: (n) => `✨ आता रिचार्ज क्रेडिटमधून — ताऱ्यांच्या प्रत्येक उत्तराला 3 · ${n} क्रेडिट उरले`,
};

const gu: Round5Strings = {
  risingWord: "ઉદય રાશિ",
  westNote: (v) => `પશ્ચિમી પદ્ધતિમાં રાશિચક્ર લગભગ 24° અલગ હોય છે — તેથી આ રાશિઓ તમારી કુંડળી સાથે કદાચ ન મળે. કુંડળી મુજબ તમારી રાશિ અને લગ્ન જોવા ${v} ખોલો.`,
  edgeLagna: (s) => `સીમાની ખૂબ નજીક — જન્મસમય થોડી મિનિટ જુદો હોય તો ${s} થઈ શકે`,
  edgeRashi: (s) => `ચંદ્ર રાશિની સીમા પર છે — કેટલાક પંચાંગમાં ${s} બતાવાય`,
  costLine: (n) => `✨ તારાના દરેક જવાબમાં 3 મેસેજ વપરાય છે · આજે હજી ${n} પ્રશ્ન પૂછી શકો`,
  costFoot: "(રોજ 20 મફત મેસેજ = ચેટમાં 20 જવાબ, અથવા તારામાં 6 જવાબ)",
  limit3: (n) => `આજના મફત મેસેજમાં હવે તારાનો પ્રશ્ન નહીં થાય (એક જવાબમાં 3 વપરાય, ${n} બાકી). તમે ચેટ ચાલુ રાખી શકો, અથવા હમણાં પૂછવા રિચાર્જ કરો — દરેક જવાબે 3 ક્રેડિટ.`,
  creditLine: (n) => `✨ હવે રિચાર્જ ક્રેડિટમાંથી — તારાના દરેક જવાબે 3 · ${n} ક્રેડિટ બાકી`,
};

const pa: Round5Strings = {
  risingWord: "ਉਦੈ ਰਾਸ਼ੀ",
  westNote: (v) => `ਪੱਛਮੀ ਪੱਧਤੀ ਵਿੱਚ ਰਾਸ਼ੀ-ਚੱਕਰ ਲਗਭਗ 24° ਵੱਖਰਾ ਹੁੰਦਾ ਹੈ — ਇਸ ਲਈ ਇਹ ਰਾਸ਼ੀਆਂ ਤੁਹਾਡੀ ਕੁੰਡਲੀ ਨਾਲ ਸ਼ਾਇਦ ਨਾ ਮਿਲਣ। ਕੁੰਡਲੀ ਵਾਲੀ ਆਪਣੀ ਰਾਸ਼ੀ ਅਤੇ ਲਗਨ ਵੇਖਣ ਲਈ ${v} ਖੋਲ੍ਹੋ।`,
  edgeLagna: (s) => `ਹੱਦ ਦੇ ਬਹੁਤ ਨੇੜੇ — ਜਨਮ ਸਮਾਂ ਕੁਝ ਮਿੰਟ ਵੱਖਰਾ ਹੋਵੇ ਤਾਂ ${s} ਹੋ ਸਕਦਾ ਹੈ`,
  edgeRashi: (s) => `ਚੰਦਰਮਾ ਰਾਸ਼ੀ ਦੀ ਹੱਦ 'ਤੇ ਹੈ — ਕੁਝ ਪੰਚਾਂਗ ${s} ਦਿਖਾ ਸਕਦੇ ਹਨ`,
  costLine: (n) => `✨ ਤਾਰਿਆਂ ਦੇ ਹਰ ਜਵਾਬ ਵਿੱਚ 3 ਸੁਨੇਹੇ ਲੱਗਦੇ ਹਨ · ਅੱਜ ਹੋਰ ${n} ਸਵਾਲ ਪੁੱਛ ਸਕਦੇ ਹੋ`,
  costFoot: "(ਰੋਜ਼ 20 ਮੁਫ਼ਤ ਸੁਨੇਹੇ = ਚੈਟ ਵਿੱਚ 20 ਜਵਾਬ, ਜਾਂ ਤਾਰਿਆਂ ਵਿੱਚ 6 ਜਵਾਬ)",
  limit3: (n) => `ਅੱਜ ਦੇ ਮੁਫ਼ਤ ਸੁਨੇਹਿਆਂ ਨਾਲ ਹੁਣ ਤਾਰਿਆਂ ਦਾ ਸਵਾਲ ਨਹੀਂ ਹੋ ਸਕਦਾ (ਇੱਕ ਜਵਾਬ ਵਿੱਚ 3 ਲੱਗਦੇ ਹਨ, ${n} ਬਚੇ)। ਤੁਸੀਂ ਚੈਟ ਜਾਰੀ ਰੱਖ ਸਕਦੇ ਹੋ, ਜਾਂ ਹੁਣੇ ਪੁੱਛਣ ਲਈ ਰੀਚਾਰਜ ਕਰੋ — ਹਰ ਜਵਾਬ 'ਤੇ 3 ਕ੍ਰੈਡਿਟ।`,
  creditLine: (n) => `✨ ਹੁਣ ਰੀਚਾਰਜ ਕ੍ਰੈਡਿਟ ਤੋਂ — ਤਾਰਿਆਂ ਦੇ ਹਰ ਜਵਾਬ 'ਤੇ 3 · ${n} ਕ੍ਰੈਡਿਟ ਬਚੇ`,
};

const or: Round5Strings = {
  risingWord: "ଉଦୟ ରାଶି",
  westNote: (v) => `ପାଶ୍ଚାତ୍ୟ ପଦ୍ଧତିରେ ରାଶିଚକ୍ର ପ୍ରାୟ 24° ଅଲଗା — ତେଣୁ ଏହି ରାଶିସବୁ ତୁମ କୁଣ୍ଡଳୀ ସହ ନ ମିଳିପାରେ। କୁଣ୍ଡଳୀ ଅନୁସାରେ ତୁମ ରାଶି ଓ ଲଗ୍ନ ଦେଖିବାକୁ ${v} ଖୋଲ।`,
  edgeLagna: (s) => `ସୀମାର ବହୁତ ପାଖରେ — ଜନ୍ମ ସମୟ କିଛି ମିନିଟ୍ ଅଲଗା ହେଲେ ${s} ହୋଇପାରେ`,
  edgeRashi: (s) => `ଚନ୍ଦ୍ର ରାଶିର ସୀମାରେ ଅଛନ୍ତି — କିଛି ପଞ୍ଜିକାରେ ${s} ଦେଖାଯାଇପାରେ`,
  costLine: (n) => `✨ ତାରାର ପ୍ରତି ଉତ୍ତରରେ 3ଟି ମେସେଜ୍ ଲାଗେ · ଆଜି ଆଉ ${n}ଟି ପ୍ରଶ୍ନ ପଚାରିପାରିବ`,
  costFoot: "(ଦିନକୁ 20ଟି ମାଗଣା ମେସେଜ୍ = ଚାଟ୍‌ରେ 20ଟି ଉତ୍ତର, କିମ୍ବା ତାରାରେ 6ଟି ଉତ୍ତର)",
  limit3: (n) => `ଆଜିର ମାଗଣା ମେସେଜ୍‌ରେ ଆଉ ତାରାର ପ୍ରଶ୍ନ ହେବ ନାହିଁ (ଗୋଟିଏ ଉତ୍ତରରେ 3ଟି ଲାଗେ, ${n}ଟି ବାକି)। ଚାଟ୍ ଜାରି ରଖିପାରିବ, କିମ୍ବା ଏବେ ପଚାରିବାକୁ ରିଚାର୍ଜ କର — ପ୍ରତି ଉତ୍ତରରେ 3 କ୍ରେଡିଟ୍।`,
  creditLine: (n) => `✨ ଏବେ ରିଚାର୍ଜ କ୍ରେଡିଟ୍‌ରୁ — ତାରାର ପ୍ରତି ଉତ୍ତରରେ 3 · ${n} କ୍ରେଡିଟ୍ ବାକି`,
};

const ta: Round5Strings = {
  risingWord: "உதய ராசி",
  westNote: (v) => `மேற்கத்திய முறையில் ராசிச் சக்கரம் சுமார் 24° வேறுபடும் — அதனால் இந்த ராசிகள் உங்கள் ஜாதகத்துடன் பொருந்தாமல் இருக்கலாம். ஜாதகப்படி உங்கள் ராசி, லக்னம் பார்க்க ${v} திறக்கவும்.`,
  edgeLagna: (s) => `எல்லைக்கு மிக அருகில் — பிறந்த நேரம் சில நிமிடங்கள் வேறுபட்டால் ${s} ஆகலாம்`,
  edgeRashi: (s) => `சந்திரன் ராசியின் எல்லையில் உள்ளது — சில பஞ்சாங்கங்களில் ${s} என்று காட்டலாம்`,
  costLine: (n) => `✨ நட்சத்திரங்களின் ஒவ்வொரு பதிலுக்கும் 3 செய்திகள் · இன்று இன்னும் ${n} கேள்விகள் கேட்கலாம்`,
  costFoot: "(தினமும் 20 இலவச செய்திகள் = சாட்டில் 20 பதில்கள், அல்லது நட்சத்திரங்களில் 6 பதில்கள்)",
  limit3: (n) => `இன்றைய இலவச செய்திகளில் இனி நட்சத்திரக் கேள்வி முடியாது (ஒரு பதிலுக்கு 3, மீதம் ${n}). சாட்டைத் தொடரலாம், அல்லது இப்போதே கேட்க ரீசார்ஜ் செய்யவும் — ஒரு பதிலுக்கு 3 கிரெடிட்.`,
  creditLine: (n) => `✨ இப்போது ரீசார்ஜ் கிரெடிட்டிலிருந்து — ஒரு பதிலுக்கு 3 · மீதம் ${n} கிரெடிட்`,
};

const te: Round5Strings = {
  risingWord: "ఉదయ రాశి",
  westNote: (v) => `పాశ్చాత్య పద్ధతిలో రాశిచక్రం దాదాపు 24° వేరుగా ఉంటుంది — అందుకే ఈ రాశులు మీ జాతకంతో సరిపోకపోవచ్చు. జాతకం ప్రకారం మీ రాశి, లగ్నం చూడటానికి ${v} తెరవండి.`,
  edgeLagna: (s) => `సరిహద్దుకు చాలా దగ్గరగా — జన్మ సమయం కొన్ని నిమిషాలు తేడా ఉంటే ${s} కావచ్చు`,
  edgeRashi: (s) => `చంద్రుడు రాశి సరిహద్దులో ఉన్నాడు — కొన్ని పంచాంగాలు ${s} చూపవచ్చు`,
  costLine: (n) => `✨ నక్షత్రాల ప్రతి సమాధానానికి 3 సందేశాలు · ఈరోజు ఇంకా ${n} ప్రశ్నలు అడగవచ్చు`,
  costFoot: "(రోజుకు 20 ఉచిత సందేశాలు = చాట్‌లో 20 సమాధానాలు, లేదా నక్షత్రాల్లో 6 సమాధానాలు)",
  limit3: (n) => `ఈరోజు ఉచిత సందేశాలతో ఇక నక్షత్రాల ప్రశ్న కుదరదు (ఒక సమాధానానికి 3, మిగిలినవి ${n}). చాట్ కొనసాగించవచ్చు, లేదా ఇప్పుడే అడగడానికి రీఛార్జ్ చేయండి — ప్రతి సమాధానానికి 3 క్రెడిట్లు.`,
  creditLine: (n) => `✨ ఇప్పుడు రీఛార్జ్ క్రెడిట్ల నుండి — ప్రతి సమాధానానికి 3 · మిగిలినవి ${n} క్రెడిట్లు`,
};

const kn: Round5Strings = {
  risingWord: "ಉದಯ ರಾಶಿ",
  westNote: (v) => `ಪಾಶ್ಚಾತ್ಯ ಪದ್ಧತಿಯಲ್ಲಿ ರಾಶಿಚಕ್ರ ಸುಮಾರು 24° ಬೇರೆ — ಹೀಗಾಗಿ ಈ ರಾಶಿಗಳು ನಿಮ್ಮ ಜಾತಕಕ್ಕೆ ಹೊಂದದಿರಬಹುದು. ಜಾತಕದಂತೆ ನಿಮ್ಮ ರಾಶಿ ಮತ್ತು ಲಗ್ನ ನೋಡಲು ${v} ತೆರೆಯಿರಿ.`,
  edgeLagna: (s) => `ಗಡಿಗೆ ತುಂಬಾ ಹತ್ತಿರ — ಹುಟ್ಟಿದ ಸಮಯ ಕೆಲವು ನಿಮಿಷ ಬೇರೆಯಾದರೆ ${s} ಆಗಬಹುದು`,
  edgeRashi: (s) => `ಚಂದ್ರ ರಾಶಿಯ ಗಡಿಯಲ್ಲಿದ್ದಾನೆ — ಕೆಲವು ಪಂಚಾಂಗಗಳು ${s} ತೋರಿಸಬಹುದು`,
  costLine: (n) => `✨ ನಕ್ಷತ್ರಗಳ ಪ್ರತಿ ಉತ್ತರಕ್ಕೆ 3 ಸಂದೇಶಗಳು · ಇಂದು ಇನ್ನೂ ${n} ಪ್ರಶ್ನೆ ಕೇಳಬಹುದು`,
  costFoot: "(ದಿನಕ್ಕೆ 20 ಉಚಿತ ಸಂದೇಶಗಳು = ಚಾಟ್‌ನಲ್ಲಿ 20 ಉತ್ತರಗಳು, ಅಥವಾ ನಕ್ಷತ್ರಗಳಲ್ಲಿ 6 ಉತ್ತರಗಳು)",
  limit3: (n) => `ಇಂದಿನ ಉಚಿತ ಸಂದೇಶಗಳಲ್ಲಿ ಇನ್ನು ನಕ್ಷತ್ರಗಳ ಪ್ರಶ್ನೆ ಸಾಧ್ಯವಿಲ್ಲ (ಒಂದು ಉತ್ತರಕ್ಕೆ 3, ಉಳಿದಿರುವುದು ${n}). ಚಾಟ್ ಮುಂದುವರಿಸಬಹುದು, ಅಥವಾ ಈಗಲೇ ಕೇಳಲು ರೀಚಾರ್ಜ್ ಮಾಡಿ — ಪ್ರತಿ ಉತ್ತರಕ್ಕೆ 3 ಕ್ರೆಡಿಟ್.`,
  creditLine: (n) => `✨ ಈಗ ರೀಚಾರ್ಜ್ ಕ್ರೆಡಿಟ್‌ನಿಂದ — ಪ್ರತಿ ಉತ್ತರಕ್ಕೆ 3 · ಉಳಿದಿರುವುದು ${n} ಕ್ರೆಡಿಟ್`,
};

const ml: Round5Strings = {
  risingWord: "ഉദയ രാശി",
  westNote: (v) => `പാശ്ചാത്യ രീതിയിൽ രാശിചക്രം ഏകദേശം 24° വ്യത്യാസമുണ്ട് — അതിനാൽ ഈ രാശികൾ നിങ്ങളുടെ ജാതകവുമായി ചേരണമെന്നില്ല. ജാതകപ്രകാരമുള്ള നിങ്ങളുടെ രാശിയും ലഗ്നവും കാണാൻ ${v} തുറക്കുക.`,
  edgeLagna: (s) => `അതിരിനോട് വളരെ അടുത്ത് — ജനനസമയം കുറച്ച് മിനിറ്റ് വ്യത്യാസപ്പെട്ടാൽ ${s} ആകാം`,
  edgeRashi: (s) => `ചന്ദ്രൻ രാശിയുടെ അതിരിലാണ് — ചില പഞ്ചാംഗങ്ങളിൽ ${s} എന്ന് കാണാം`,
  costLine: (n) => `✨ നക്ഷത്രങ്ങളുടെ ഓരോ മറുപടിക്കും 3 സന്ദേശങ്ങൾ · ഇന്ന് ഇനിയും ${n} ചോദ്യങ്ങൾ ചോദിക്കാം`,
  costFoot: "(ദിവസവും 20 സൗജന്യ സന്ദേശങ്ങൾ = ചാറ്റിൽ 20 മറുപടി, അല്ലെങ്കിൽ നക്ഷത്രങ്ങളിൽ 6 മറുപടി)",
  limit3: (n) => `ഇന്നത്തെ സൗജന്യ സന്ദേശങ്ങളിൽ ഇനി നക്ഷത്ര ചോദ്യം പറ്റില്ല (ഒരു മറുപടിക്ക് 3, ബാക്കി ${n}). ചാറ്റ് തുടരാം, അല്ലെങ്കിൽ ഇപ്പോൾ ചോദിക്കാൻ റീചാർജ് ചെയ്യുക — ഓരോ മറുപടിക്കും 3 ക്രെഡിറ്റ്.`,
  creditLine: (n) => `✨ ഇപ്പോൾ റീചാർജ് ക്രെഡിറ്റിൽ നിന്ന് — ഓരോ മറുപടിക്കും 3 · ബാക്കി ${n} ക്രെഡിറ്റ്`,
};

const ur: Round5Strings = {
  risingWord: "طالع",
  westNote: (v) => `مغربی طریقے میں بروج کا دائرہ تقریباً 24° الگ ہوتا ہے — اس لیے یہ برج تمہاری کنڈلی سے شاید نہ ملیں۔ کنڈلی کے مطابق اپنی راشی اور لگن دیکھنے کے لیے ${v} کھولو۔`,
  edgeLagna: (s) => `حد کے بہت قریب — پیدائش کا وقت چند منٹ مختلف ہو تو ${s} ہو سکتا ہے`,
  edgeRashi: (s) => `چاند برج کی حد پر ہے — کچھ جنتریاں ${s} دکھا سکتی ہیں`,
  costLine: (n) => `✨ ستاروں کے ہر جواب میں 3 پیغام لگتے ہیں · آج ${n} اور سوال پوچھ سکتے ہو`,
  costFoot: "(روزانہ 20 مفت پیغام = چیٹ میں 20 جواب، یا ستاروں میں 6 جواب)",
  limit3: (n) => `آج کے مفت پیغاموں سے اب ستاروں کا سوال نہیں ہو سکتا (ایک جواب میں 3 لگتے ہیں، ${n} باقی)۔ تم چیٹ جاری رکھ سکتے ہو، یا ابھی پوچھنے کے لیے ری چارج کرو — ہر جواب پر 3 کریڈٹ۔`,
  creditLine: (n) => `✨ اب ری چارج کریڈٹ سے — ستاروں کے ہر جواب پر 3 · ${n} کریڈٹ باقی`,
};

const ar: Round5Strings = {
  risingWord: "الطالع",
  westNote: (v) => `يستخدم التنجيم الغربي دائرة بروج تختلف بنحو 24°، لذلك قد لا تطابق هذه البروج خريطتك الفيدية. لترى راشي ولاغنا كما في خريطتك، افتح ${v}.`,
  edgeLagna: (s) => `قريب جدًا من الحد — لو اختلف وقت الولادة دقائق قليلة لصار ${s}`,
  edgeRashi: (s) => `القمر على حد البرج — قد تُظهر بعض التقاويم ${s}`,
  costLine: (n) => `✨ كل إجابة من «نجومك» تستهلك 3 رسائل · يمكنك طرح ${n} أسئلة أخرى اليوم`,
  costFoot: "(20 رسالة مجانية يوميًا = 20 ردًا في المحادثة، أو 6 إجابات من النجوم)",
  limit3: (n) => `رسائل اليوم المجانية لا تكفي لسؤال عن النجوم (الإجابة تستهلك 3، والمتبقي ${n}). يمكنك متابعة المحادثة، أو إعادة الشحن لتسأل الآن — 3 أرصدة لكل إجابة.`,
  creditLine: (n) => `✨ الآن من أرصدة الشحن — 3 لكل إجابة · المتبقي ${n}`,
};

const he: Round5Strings = {
  risingWord: "אופק עולה",
  westNote: (v) => `האסטרולוגיה המערבית משתמשת בגלגל מזלות שמוזז בכ-24°, ולכן המזלות כאן עשויים לא להתאים למפה הוֵדית שלכם. כדי לראות ראשי ולגנה כמו במפה שלכם, פתחו את ${v}.`,
  edgeLagna: (s) => `קרוב מאוד לגבול — שעת לידה שונה בכמה דקות עשויה להפוך אותו ל${s}`,
  edgeRashi: (s) => `הירח על גבול המזל — בלוחות מסוימים עשוי להופיע ${s}`,
  costLine: (n) => `✨ כל תשובה של «הכוכבים שלכם» צורכת 3 הודעות · אפשר לשאול עוד ${n} שאלות היום`,
  costFoot: "(20 הודעות חינם ביום = 20 תשובות בצ'אט, או 6 תשובות מהכוכבים)",
  limit3: (n) => `ההודעות החינמיות של היום לא מספיקות לשאלה על הכוכבים (תשובה צורכת 3, נשארו ${n}). אפשר להמשיך לשוחח בצ'אט, או להטעין כדי לשאול עכשיו — 3 קרדיטים לכל תשובה.`,
  creditLine: (n) => `✨ עכשיו מקרדיטים של טעינה — 3 לכל תשובה · נשארו ${n}`,
};

const es: Round5Strings = {
  risingWord: "Ascendente",
  westNote: (v) => `La astrología occidental usa un zodíaco desplazado unos 24°, así que estos signos pueden no coincidir con tu carta védica. Para ver tu rashi y lagna como en tu carta, abre ${v}.`,
  edgeLagna: (s) => `Muy cerca del límite: con unos minutos de diferencia en la hora de nacimiento podría ser ${s}`,
  edgeRashi: (s) => `La Luna está en el límite del signo: algunos almanaques pueden mostrar ${s}`,
  costLine: (n) => `✨ Cada respuesta de Tus astros usa 3 mensajes · ${n} preguntas más hoy`,
  costFoot: "(20 mensajes gratis al día = 20 respuestas en el chat, o 6 respuestas de los astros)",
  limit3: (n) => `Los mensajes gratis de hoy no alcanzan para una pregunta a los astros (una respuesta usa 3, quedan ${n}). Puedes seguir en el chat, o recargar para preguntar ahora: 3 créditos por respuesta.`,
  creditLine: (n) => `✨ Ahora con créditos de recarga: 3 por respuesta · quedan ${n}`,
};

const pt: Round5Strings = {
  risingWord: "Ascendente",
  westNote: (v) => `A astrologia ocidental usa um zodíaco deslocado cerca de 24°, por isso estes signos podem não bater com o seu mapa védico. Para ver o seu rashi e lagna como no seu mapa, abra ${v}.`,
  edgeLagna: (s) => `Muito perto do limite — alguns minutos de diferença na hora de nascimento poderiam torná-lo ${s}`,
  edgeRashi: (s) => `A Lua está no limite do signo — alguns almanaques podem mostrar ${s}`,
  costLine: (n) => `✨ Cada resposta de Seus astros usa 3 mensagens · mais ${n} perguntas hoje`,
  costFoot: "(20 mensagens grátis por dia = 20 respostas no chat, ou 6 respostas dos astros)",
  limit3: (n) => `As mensagens grátis de hoje não cobrem uma pergunta aos astros (uma resposta usa 3, restam ${n}). Você pode continuar no chat, ou recarregar para perguntar agora — 3 créditos por resposta.`,
  creditLine: (n) => `✨ Agora com créditos de recarga — 3 por resposta · restam ${n}`,
};

const fr: Round5Strings = {
  risingWord: "Ascendant",
  westNote: (v) => `L'astrologie occidentale utilise un zodiaque décalé d'environ 24°, donc ces signes peuvent différer de votre thème védique. Pour voir votre rashi et votre lagna comme dans votre thème, ouvrez ${v}.`,
  edgeLagna: (s) => `Tout près de la limite — quelques minutes d'écart dans l'heure de naissance pourraient donner ${s}`,
  edgeRashi: (s) => `La Lune est à la limite du signe — certains almanachs peuvent indiquer ${s}`,
  costLine: (n) => `✨ Chaque réponse de Vos astres utilise 3 messages · encore ${n} questions aujourd'hui`,
  costFoot: "(20 messages gratuits par jour = 20 réponses dans le chat, ou 6 réponses des astres)",
  limit3: (n) => `Les messages gratuits du jour ne suffisent plus pour une question aux astres (une réponse en utilise 3, il en reste ${n}). Vous pouvez continuer à discuter, ou recharger pour demander maintenant — 3 crédits par réponse.`,
  creditLine: (n) => `✨ Désormais avec vos crédits de recharge — 3 par réponse · il en reste ${n}`,
};

const de: Round5Strings = {
  risingWord: "Aszendent",
  westNote: (v) => `Die westliche Astrologie nutzt einen um etwa 24° verschobenen Tierkreis, daher passen diese Zeichen evtl. nicht zu deinem vedischen Horoskop. Für Rashi und Lagna wie in deinem Horoskop öffne ${v}.`,
  edgeLagna: (s) => `Ganz nah an der Grenze — ein paar Minuten andere Geburtszeit könnten ${s} ergeben`,
  edgeRashi: (s) => `Der Mond steht an der Zeichengrenze — manche Almanache zeigen ${s}`,
  costLine: (n) => `✨ Jede Antwort von Deine Sterne braucht 3 Nachrichten · heute noch ${n} Fragen`,
  costFoot: "(20 kostenlose Nachrichten am Tag = 20 Antworten im Chat oder 6 Antworten der Sterne)",
  limit3: (n) => `Die kostenlosen Nachrichten von heute reichen nicht mehr für eine Sternen-Frage (eine Antwort braucht 3, noch ${n} übrig). Du kannst weiter chatten oder aufladen, um jetzt zu fragen — 3 Guthaben pro Antwort.`,
  creditLine: (n) => `✨ Jetzt mit Aufladeguthaben — 3 pro Antwort · noch ${n}`,
};

const ru: Round5Strings = {
  risingWord: "Асцендент",
  westNote: (v) => `Западная астрология использует зодиак, сдвинутый примерно на 24°, поэтому эти знаки могут не совпадать с вашей ведической картой. Чтобы увидеть раши и лагну как в вашей карте, откройте «${v}».`,
  edgeLagna: (s) => `Совсем у границы — при времени рождения на несколько минут другом это может быть ${s}`,
  edgeRashi: (s) => `Луна на границе знака — в некоторых календарях может стоять ${s}`,
  costLine: (n) => `✨ Каждый ответ «Ваших звёзд» расходует 3 сообщения · сегодня можно задать ещё вопросов: ${n}`,
  costFoot: "(20 бесплатных сообщений в день = 20 ответов в чате или 6 ответов звёзд)",
  limit3: (n) => `Сегодняшних бесплатных сообщений не хватает на вопрос звёздам (ответ расходует 3, осталось ${n}). Можно продолжить чат или пополнить баланс, чтобы спросить сейчас, — 3 кредита за ответ.`,
  creditLine: (n) => `✨ Теперь из кредитов пополнения — 3 за ответ · осталось ${n}`,
};

const id: Round5Strings = {
  risingWord: "Ascendant",
  westNote: (v) => `Astrologi Barat memakai zodiak yang bergeser sekitar 24°, jadi tanda-tanda ini bisa berbeda dari kundali (bagan Weda) kamu. Untuk melihat rashi dan lagna seperti di kundali, buka ${v}.`,
  edgeLagna: (s) => `Sangat dekat batas — jam lahir yang beda beberapa menit bisa membuatnya ${s}`,
  edgeRashi: (s) => `Bulan ada di batas tanda — beberapa almanak mungkin menunjukkan ${s}`,
  costLine: (n) => `✨ Setiap jawaban Bintangmu memakai 3 pesan · ${n} pertanyaan lagi hari ini`,
  costFoot: "(20 pesan gratis sehari = 20 balasan chat, atau 6 jawaban bintang)",
  limit3: (n) => `Pesan gratis hari ini tidak cukup untuk pertanyaan bintang (satu jawaban memakai 3, sisa ${n}). Kamu bisa lanjut chat, atau isi ulang untuk bertanya sekarang — 3 kredit per jawaban.`,
  creditLine: (n) => `✨ Sekarang memakai kredit isi ulang — 3 per jawaban · sisa ${n}`,
};

const ja: Round5Strings = {
  risingWord: "上昇宮",
  westNote: (v) => `西洋占星術は約24°ずれた黄道帯を使うため、ここでの星座はインドのホロスコープと一致しないことがあります。ホロスコープどおりのラーシとラグナは「${v}」で確認できます。`,
  edgeLagna: (s) => `境界のすぐ近くです — 出生時刻が数分違うと${s}になることがあります`,
  edgeRashi: (s) => `月が星座の境界にあります — 暦によっては${s}と表示されることがあります`,
  costLine: (n) => `✨ 「あなたの星」の回答は1回につき3メッセージ · 今日はあと${n}問`,
  costFoot: "（1日20件の無料メッセージ = チャットなら20回、星の回答なら6回）",
  limit3: (n) => `今日の無料メッセージでは星への質問ができません（回答1回に3件、残り${n}件）。チャットは続けられます。今すぐ質問するにはチャージしてください — 1回答につき3クレジット。`,
  creditLine: (n) => `✨ チャージしたクレジットを使用中 — 1回答につき3 · 残り${n}`,
};

const zh: Round5Strings = {
  risingWord: "上升星座",
  westNote: (v) => `西洋占星使用的黄道约相差24°，所以这里的星座可能与您的吠陀星盘不同。要看星盘中的拉希和拉格纳，请打开「${v}」。`,
  edgeLagna: (s) => `非常接近边界——出生时间相差几分钟就可能是${s}`,
  edgeRashi: (s) => `月亮正处在星座边界——有些历书可能显示为${s}`,
  costLine: (n) => `✨ 「您的星盘」每个回答使用3条消息 · 今天还可以问${n}个问题`,
  costFoot: "（每天20条免费消息 = 聊天20次回复，或星盘6次回答）",
  limit3: (n) => `今天的免费消息已不够问星盘（每个回答需3条，剩余${n}条）。您可以继续聊天，或充值后立即提问——每个回答3个点数。`,
  creditLine: (n) => `✨ 现在使用充值点数——每个回答3个 · 剩余${n}`,
};

const ALL: Record<string, Round5Strings> = { en, bn, hi, mr, gu, pa, or, ta, te, kn, ml, ur, ar, he, es, pt, fr, de, ru, id, ja, zh };

export function round5Strings(lang: string): Round5Strings {
  return ALL[lang] ?? en;
}
export const ROUND5_LANGS = Object.keys(ALL);

/** Languages whose speakers mostly mean the Vedic chart by "rashi / lagna": the page opens on Vedic for them. */
export const VEDIC_FIRST_LANGS = ["bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml", "ur"];

/** 0..29.99° inside a sign → the neighbouring sign index if within 1° of an edge, else null. */
export function edgeNeighbour(lon: number): number | null {
  const inSign = ((lon % 30) + 30) % 30;
  const sign = Math.floor((((lon % 360) + 360) % 360) / 30);
  if (inSign < 1) return (sign + 11) % 12;
  if (inSign > 29) return (sign + 1) % 12;
  return null;
}
