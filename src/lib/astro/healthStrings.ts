// #334 (owner 26 Dec 2026, approved mock-up Reports/334_Health_Line_Mockup_26Dec2026, "Build the safe version"):
// the words for the "Body & health" (শরীর স্বাস্থ্য) line in 22 languages. SAFE by design: energy, rest and routine
// only — never an illness, disease, surgery or accident word; the note always says "see a doctor".
// Pieces in {…} (planet name, period level) arrive already in the person's language.
export interface HealthStrings {
  health: string;
  /** Sun / Moon period: the planet that looks after energy and rest. */
  rVital: (planet: string, level: string) => string;
  /** Replaces the old trends note ("No health … areas") under the life-areas card. */
  note: string;
}

const en: HealthStrings = {
  health: "Body & health",
  rVital: (p, l) => `${p} ${l} — ${p} looks after energy and rest`,
  note: "These are indicators calculated from your chart and compared with your own range — tendencies to reflect on, not predictions or guarantees. The Body & health line only shows energy, rest and routine — it never says anything about illness. For any health worry, please see a doctor. No death or legal areas. Please don’t use these for health, money or legal decisions.",
};

const bn: HealthStrings = {
  health: "শরীর স্বাস্থ্য",
  rVital: (p, l) => `${p}-র ${l} — ${p} শক্তি আর বিশ্রামের দেখাশোনা করে`,
  note: "এগুলো তোমার চার্ট থেকে হিসেব করা সূচক, তোমার নিজের ওঠানামার সঙ্গে তুলনা করে — ভাবার জন্য প্রবণতা, ভবিষ্যদ্বাণী বা নিশ্চয়তা নয়। শরীর স্বাস্থ্য লাইন শুধু শক্তি, বিশ্রাম আর রুটিনের দিক দেখায় — কোনো অসুখের কথা বলে না। শরীর নিয়ে কোনো চিন্তা হলে ডাক্তার দেখাও। মৃত্যু বা আইনি বিষয় নেই। স্বাস্থ্য, টাকা বা আইনি সিদ্ধান্তে এগুলো ব্যবহার কোরো না।",
};

const hi: HealthStrings = {
  health: "सेहत",
  rVital: (p, l) => `${p} की ${l} — ${p} ऊर्जा और आराम का ध्यान रखता है`,
  note: "ये आपकी कुंडली से गणना किए गए संकेत हैं, आपके अपने उतार-चढ़ाव से तुलना करके — सोचने के लिए रुझान, भविष्यवाणी या गारंटी नहीं। सेहत की रेखा सिर्फ़ ऊर्जा, आराम और दिनचर्या दिखाती है — किसी बीमारी की बात नहीं करती। सेहत की कोई चिंता हो तो डॉक्टर को दिखाएँ। मृत्यु या कानूनी विषय नहीं। सेहत, पैसे या कानूनी फ़ैसलों में इनका इस्तेमाल न करें।",
};

const mr: HealthStrings = {
  health: "आरोग्य",
  rVital: (p, l) => `${p}ची ${l} — ${p} ऊर्जा आणि विश्रांतीची काळजी घेतो`,
  note: "हे तुमच्या कुंडलीवरून मोजलेले संकेत आहेत, तुमच्या स्वतःच्या चढ-उतारांशी तुलना करून — विचार करण्यासाठी कल, भविष्यवाणी किंवा हमी नाही. आरोग्याची रेषा फक्त ऊर्जा, विश्रांती आणि दिनक्रम दाखवते — कोणत्याही आजाराबद्दल बोलत नाही. आरोग्याची काळजी वाटल्यास डॉक्टरांना दाखवा. मृत्यू किंवा कायदेशीर विषय नाहीत. आरोग्य, पैसा किंवा कायदेशीर निर्णयांसाठी यांचा वापर करू नका.",
};

const gu: HealthStrings = {
  health: "સ્વાસ્થ્ય",
  rVital: (p, l) => `${p}ની ${l} — ${p} ઊર્જા અને આરામનું ધ્યાન રાખે છે`,
  note: "આ તમારી કુંડળી પરથી ગણેલા સંકેતો છે, તમારા પોતાના ચઢાવ-ઉતાર સાથે સરખાવીને — વિચારવા માટેના વલણ, ભવિષ્યવાણી કે ખાતરી નહીં. સ્વાસ્થ્યની રેખા ફક્ત ઊર્જા, આરામ અને દિનચર્યા બતાવે છે — કોઈ બીમારીની વાત કરતી નથી. સ્વાસ્થ્યની કોઈ ચિંતા હોય તો ડૉક્ટરને બતાવો. મૃત્યુ કે કાનૂની વિષયો નથી. સ્વાસ્થ્ય, પૈસા કે કાનૂની નિર્ણયો માટે તેનો ઉપયોગ ન કરો.",
};

const pa: HealthStrings = {
  health: "ਸਿਹਤ",
  rVital: (p, l) => `${p} ਦੀ ${l} — ${p} ਊਰਜਾ ਅਤੇ ਆਰਾਮ ਦਾ ਧਿਆਨ ਰੱਖਦਾ ਹੈ`,
  note: "ਇਹ ਤੁਹਾਡੀ ਕੁੰਡਲੀ ਤੋਂ ਗਿਣੇ ਸੰਕੇਤ ਹਨ, ਤੁਹਾਡੇ ਆਪਣੇ ਉਤਾਰ-ਚੜ੍ਹਾਅ ਨਾਲ ਤੁਲਨਾ ਕਰਕੇ — ਸੋਚਣ ਲਈ ਰੁਝਾਨ, ਭਵਿੱਖਬਾਣੀ ਜਾਂ ਗਾਰੰਟੀ ਨਹੀਂ। ਸਿਹਤ ਦੀ ਰੇਖਾ ਸਿਰਫ਼ ਊਰਜਾ, ਆਰਾਮ ਅਤੇ ਰੋਜ਼ਾਨਾ ਰੁਟੀਨ ਦਿਖਾਉਂਦੀ ਹੈ — ਕਿਸੇ ਬਿਮਾਰੀ ਦੀ ਗੱਲ ਨਹੀਂ ਕਰਦੀ। ਸਿਹਤ ਦੀ ਕੋਈ ਚਿੰਤਾ ਹੋਵੇ ਤਾਂ ਡਾਕਟਰ ਨੂੰ ਦਿਖਾਓ। ਮੌਤ ਜਾਂ ਕਾਨੂੰਨੀ ਵਿਸ਼ੇ ਨਹੀਂ। ਸਿਹਤ, ਪੈਸੇ ਜਾਂ ਕਾਨੂੰਨੀ ਫ਼ੈਸਲਿਆਂ ਲਈ ਇਹਨਾਂ ਦੀ ਵਰਤੋਂ ਨਾ ਕਰੋ।",
};

const or: HealthStrings = {
  health: "ସ୍ୱାସ୍ଥ୍ୟ",
  rVital: (p, l) => `${p}ର ${l} — ${p} ଶକ୍ତି ଓ ବିଶ୍ରାମର ଯତ୍ନ ନିଏ`,
  note: "ଏଗୁଡ଼ିକ ଆପଣଙ୍କ କୁଣ୍ଡଳୀରୁ ଗଣନା କରାଯାଇଥିବା ସୂଚକ, ଆପଣଙ୍କ ନିଜ ଉଠାଣି-ଗଡ଼ାଣି ସହ ତୁଳନା କରି — ଭାବିବା ପାଇଁ ପ୍ରବଣତା, ଭବିଷ୍ୟବାଣୀ ବା ନିଶ୍ଚିତତା ନୁହେଁ। ସ୍ୱାସ୍ଥ୍ୟ ରେଖା କେବଳ ଶକ୍ତି, ବିଶ୍ରାମ ଓ ଦିନଚର୍ଯ୍ୟା ଦେଖାଏ — କୌଣସି ରୋଗ କଥା କହେ ନାହିଁ। ସ୍ୱାସ୍ଥ୍ୟ ନେଇ କୌଣସି ଚିନ୍ତା ହେଲେ ଡାକ୍ତର ଦେଖାନ୍ତୁ। ମୃତ୍ୟୁ ବା ଆଇନଗତ ବିଷୟ ନାହିଁ। ସ୍ୱାସ୍ଥ୍ୟ, ଟଙ୍କା ବା ଆଇନଗତ ନିଷ୍ପତ୍ତି ପାଇଁ ଏଗୁଡ଼ିକ ବ୍ୟବହାର କରନ୍ତୁ ନାହିଁ।",
};

const ta: HealthStrings = {
  health: "உடல் நலம்",
  rVital: (p, l) => `${p} ${l} — ${p} ஆற்றலையும் ஓய்வையும் கவனிக்கிறது`,
  note: "இவை உங்கள் ஜாதகத்திலிருந்து கணக்கிட்ட குறிகாட்டிகள், உங்கள் சொந்த ஏற்ற இறக்கங்களுடன் ஒப்பிட்டு — சிந்திக்க வேண்டிய போக்குகள், கணிப்போ உத்தரவாதமோ அல்ல. உடல் நலக் கோடு ஆற்றல், ஓய்வு மற்றும் தினசரி வழக்கத்தை மட்டுமே காட்டுகிறது — எந்த நோயைப் பற்றியும் சொல்லாது. உடல் நலம் பற்றி கவலை இருந்தால் மருத்துவரைப் பாருங்கள். மரணம் அல்லது சட்ட விஷயங்கள் இல்லை. உடல் நலம், பணம் அல்லது சட்ட முடிவுகளுக்கு இவற்றைப் பயன்படுத்த வேண்டாம்.",
};

const te: HealthStrings = {
  health: "ఆరోగ్యం",
  rVital: (p, l) => `${p} ${l} — ${p} శక్తి, విశ్రాంతిని చూసుకుంటుంది`,
  note: "ఇవి మీ జాతకం నుండి లెక్కించిన సూచికలు, మీ సొంత హెచ్చుతగ్గులతో పోల్చి — ఆలోచించడానికి ధోరణులు, జోస్యం లేదా హామీ కాదు. ఆరోగ్య రేఖ శక్తి, విశ్రాంతి, దినచర్యను మాత్రమే చూపిస్తుంది — ఏ వ్యాధి గురించీ చెప్పదు. ఆరోగ్యం గురించి ఏదైనా ఆందోళన ఉంటే డాక్టర్‌ను కలవండి. మరణం లేదా చట్టపరమైన విషయాలు లేవు. ఆరోగ్యం, డబ్బు లేదా చట్టపరమైన నిర్ణయాలకు వీటిని ఉపయోగించవద్దు.",
};

const kn: HealthStrings = {
  health: "ಆರೋಗ್ಯ",
  rVital: (p, l) => `${p} ${l} — ${p} ಶಕ್ತಿ ಮತ್ತು ವಿಶ್ರಾಂತಿಯನ್ನು ನೋಡಿಕೊಳ್ಳುತ್ತದೆ`,
  note: "ಇವು ನಿಮ್ಮ ಜಾತಕದಿಂದ ಲೆಕ್ಕ ಹಾಕಿದ ಸೂಚಕಗಳು, ನಿಮ್ಮದೇ ಏರಿಳಿತಗಳೊಂದಿಗೆ ಹೋಲಿಸಿ — ಯೋಚಿಸಲು ಒಲವುಗಳು, ಭವಿಷ್ಯವಾಣಿ ಅಥವಾ ಖಾತರಿ ಅಲ್ಲ. ಆರೋಗ್ಯ ರೇಖೆ ಶಕ್ತಿ, ವಿಶ್ರಾಂತಿ ಮತ್ತು ದಿನಚರಿಯನ್ನು ಮಾತ್ರ ತೋರಿಸುತ್ತದೆ — ಯಾವುದೇ ಕಾಯಿಲೆಯ ಬಗ್ಗೆ ಹೇಳುವುದಿಲ್ಲ. ಆರೋಗ್ಯದ ಬಗ್ಗೆ ಯಾವುದೇ ಚಿಂತೆ ಇದ್ದರೆ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ. ಸಾವು ಅಥವಾ ಕಾನೂನು ವಿಷಯಗಳಿಲ್ಲ. ಆರೋಗ್ಯ, ಹಣ ಅಥವಾ ಕಾನೂನು ನಿರ್ಧಾರಗಳಿಗೆ ಇವನ್ನು ಬಳಸಬೇಡಿ.",
};

const ml: HealthStrings = {
  health: "ആരോഗ്യം",
  rVital: (p, l) => `${p} ${l} — ${p} ഊർജ്ജവും വിശ്രമവും നോക്കുന്നു`,
  note: "ഇവ നിങ്ങളുടെ ജാതകത്തിൽ നിന്ന് കണക്കാക്കിയ സൂചകങ്ങളാണ്, നിങ്ങളുടെ സ്വന്തം ഉയർച്ചതാഴ്ചകളുമായി താരതമ്യം ചെയ്ത് — ചിന്തിക്കാനുള്ള പ്രവണതകൾ, പ്രവചനമോ ഉറപ്പോ അല്ല. ആരോഗ്യ രേഖ ഊർജ്ജം, വിശ്രമം, ദിനചര്യ എന്നിവ മാത്രം കാണിക്കുന്നു — ഒരു രോഗത്തെക്കുറിച്ചും പറയുന്നില്ല. ആരോഗ്യത്തെക്കുറിച്ച് എന്തെങ്കിലും ആശങ്കയുണ്ടെങ്കിൽ ഡോക്ടറെ കാണുക. മരണമോ നിയമപരമായ വിഷയങ്ങളോ ഇല്ല. ആരോഗ്യം, പണം, നിയമപരമായ തീരുമാനങ്ങൾ എന്നിവയ്ക്ക് ഇവ ഉപയോഗിക്കരുത്.",
};

const ur: HealthStrings = {
  health: "صحت",
  rVital: (p, l) => `${p} کی ${l} — ${p} توانائی اور آرام کا خیال رکھتا ہے`,
  note: "یہ آپ کے زائچے سے حساب کیے گئے اشارے ہیں، آپ کے اپنے اتار چڑھاؤ سے موازنہ کر کے — سوچنے کے لیے رجحانات، پیشین گوئی یا ضمانت نہیں۔ صحت کی لکیر صرف توانائی، آرام اور معمول دکھاتی ہے — کسی بیماری کی بات نہیں کرتی۔ صحت کی کوئی فکر ہو تو ڈاکٹر کو دکھائیں۔ موت یا قانونی موضوعات نہیں۔ صحت، پیسے یا قانونی فیصلوں کے لیے انہیں استعمال نہ کریں۔",
};

const ar: HealthStrings = {
  health: "الجسم والصحة",
  rVital: (p, l) => `${l} ${p} — ${p} يرعى الطاقة والراحة`,
  note: "هذه مؤشرات محسوبة من خريطتك ومقارنة بمداك الخاص — ميول للتأمل، لا تنبؤات ولا ضمانات. خط الجسم والصحة يعرض الطاقة والراحة والروتين فقط — ولا يقول شيئًا عن أي مرض. إذا كان لديك أي قلق صحي، يُرجى مراجعة الطبيب. لا مجالات للموت أو الأمور القانونية. يُرجى عدم استخدامها لقرارات الصحة أو المال أو القانون.",
};

const he: HealthStrings = {
  health: "גוף ובריאות",
  rVital: (p, l) => `${l} של ${p} — ${p} שומר על אנרגיה ומנוחה`,
  note: "אלה מדדים שחושבו מהמפה שלך והושוו לטווח שלך — נטיות למחשבה, לא תחזיות ולא הבטחות. קו הגוף והבריאות מראה רק אנרגיה, מנוחה ושגרה — הוא אף פעם לא אומר דבר על מחלה. בכל דאגה בריאותית, כדאי לפנות לרופא. אין תחומים של מוות או ענייני חוק. אנא אל תשתמשו בהם להחלטות בריאות, כסף או משפט.",
};

const es: HealthStrings = {
  health: "Cuerpo y salud",
  rVital: (p, l) => `${l} de ${p} — ${p} cuida la energía y el descanso`,
  note: "Son indicadores calculados a partir de tu carta y comparados con tu propio rango: tendencias para reflexionar, no predicciones ni garantías. La línea de Cuerpo y salud solo muestra energía, descanso y rutina; nunca dice nada sobre enfermedades. Ante cualquier preocupación de salud, consulta a un médico. No hay áreas de muerte ni asuntos legales. Por favor, no los uses para decisiones de salud, dinero o legales.",
};

const fr: HealthStrings = {
  health: "Corps et santé",
  rVital: (p, l) => `${l} de ${p} — ${p} veille sur l’énergie et le repos`,
  note: "Ce sont des indicateurs calculés à partir de votre thème et comparés à votre propre échelle — des tendances pour réfléchir, ni prédictions ni garanties. La ligne Corps et santé ne montre que l’énergie, le repos et la routine — elle ne dit jamais rien sur une maladie. Pour toute inquiétude de santé, consultez un médecin. Aucun domaine lié à la mort ou au droit. Ne les utilisez pas pour des décisions de santé, d’argent ou juridiques.",
};

const pt: HealthStrings = {
  health: "Corpo e saúde",
  rVital: (p, l) => `${l} de ${p} — ${p} cuida da energia e do descanso`,
  note: "Estes são indicadores calculados a partir do seu mapa e comparados com a sua própria faixa — tendências para refletir, não previsões nem garantias. A linha Corpo e saúde mostra apenas energia, descanso e rotina — nunca diz nada sobre doenças. Para qualquer preocupação de saúde, procure um médico. Não há áreas de morte nem assuntos jurídicos. Não os use para decisões de saúde, dinheiro ou jurídicas.",
};

const de: HealthStrings = {
  health: "Körper & Gesundheit",
  rVital: (p, l) => `${l} von ${p} — ${p} sorgt für Energie und Ruhe`,
  note: "Das sind aus deinem Horoskop berechnete Hinweise, verglichen mit deiner eigenen Spannweite — Tendenzen zum Nachdenken, keine Vorhersagen oder Garantien. Die Linie Körper & Gesundheit zeigt nur Energie, Ruhe und Alltag — sie sagt nie etwas über Krankheiten. Bei jeder gesundheitlichen Sorge geh bitte zu einer Ärztin oder einem Arzt. Keine Bereiche zu Tod oder Rechtsfragen. Bitte nutze sie nicht für Gesundheits-, Geld- oder Rechtsentscheidungen.",
};

const ru: HealthStrings = {
  health: "Тело и здоровье",
  rVital: (p, l) => `${l} ${p} — ${p} отвечает за энергию и отдых`,
  note: "Это показатели, рассчитанные по вашей карте и сравнённые с вашим собственным диапазоном, — тенденции для размышления, а не предсказания или гарантии. Линия «Тело и здоровье» показывает только энергию, отдых и режим — она никогда не говорит о болезнях. При любом беспокойстве о здоровье обратитесь к врачу. Нет тем смерти или правовых вопросов. Пожалуйста, не используйте их для решений о здоровье, деньгах или правовых делах.",
};

const id: HealthStrings = {
  health: "Tubuh & kesehatan",
  rVital: (p, l) => `${l} ${p} — ${p} menjaga energi dan istirahat`,
  note: "Ini adalah indikator yang dihitung dari chart Anda dan dibandingkan dengan rentang Anda sendiri — kecenderungan untuk direnungkan, bukan ramalan atau jaminan. Garis Tubuh & kesehatan hanya menunjukkan energi, istirahat, dan rutinitas — tidak pernah mengatakan apa pun tentang penyakit. Jika ada kekhawatiran kesehatan, silakan temui dokter. Tidak ada area kematian atau hukum. Mohon jangan gunakan untuk keputusan kesehatan, uang, atau hukum.",
};

const zh: HealthStrings = {
  health: "身体与健康",
  rVital: (p, l) => `${p}${l} —— ${p}照看精力与休息`,
  note: "这些是根据你的星盘计算、并与你自己的范围相比较的指标——供你思考的倾向，不是预言或保证。“身体与健康”线只显示精力、休息和作息——从不涉及任何疾病。如有任何健康方面的担心，请去看医生。不涉及死亡或法律领域。请不要用它们来做健康、金钱或法律方面的决定。",
};

const ja: HealthStrings = {
  health: "からだと健康",
  rVital: (p, l) => `${p}の${l} —— ${p}は活力と休息を見守る星`,
  note: "これはあなたのチャートから計算し、あなた自身の幅と比べた指標です——考えるための傾向であり、予言や保証ではありません。「からだと健康」の線は活力・休息・生活リズムだけを示し、病気については何も言いません。健康に関する心配があれば、医師に相談してください。死や法律に関する領域はありません。健康・お金・法律の判断には使わないでください。",
};

const ALL: Record<string, HealthStrings> = { en, bn, hi, mr, gu, pa, or, ta, te, kn, ml, ur, ar, he, es, fr, pt, de, ru, id, zh, ja };
export function healthStrings(lang: string): HealthStrings {
  return ALL[lang] ?? en;
}
export const HEALTH_LANGS = Object.keys(ALL);
