// Your stars → saved people (owner 31 Dec 2026, mock-up B "Whose chart" list). Same words on the website,
// the phone apps and the TV. Each language keeps the polite / familiar form its Stars page already uses.
// {n} = a number, {name} = the name the person typed.

export interface PeopleStrings {
  whose: string;      // "Whose chart" (the list button)
  me: string;         // the account holder
  add: string;        // "+ Add a person"
  edit: string;       // rename / delete the one shown
  addTitle: string;   // title above the add form
  nameLabel: string;  // name field
  nameHint: string;   // name field example
  permission: string; // shown on the add / edit form
  full: string;       // "up to {n} people, you included"
  delConfirm: string; // "Delete {name} …?"
  delThis: string;    // footer link for a saved person
  makeOther: string;  // the form button for someone else
}

const T: Record<string, PeopleStrings> = {
  en: { makeOther: "Save and make the chart", whose: "Whose chart", me: "Me", add: "Add a person", edit: "Rename or delete", addTitle: "Add a person", nameLabel: "Name or nickname", nameHint: "e.g. Wife — Riya",
    permission: "Keep someone else's birth details only with their permission. Only you can see them, and you can delete them any time — their questions and answers go too.",
    full: "You can keep up to {n} people, you included.", delConfirm: "Delete {name} and all their questions and answers? This can't be undone.", delThis: "Delete this person" },
  bn: { makeOther: "সেভ করে চার্ট বানাও", whose: "কার চার্ট", me: "আমি", add: "নতুন জনকে যোগ করো", edit: "নাম বদলাও / মুছে দাও", addTitle: "নতুন জনকে যোগ করো", nameLabel: "নাম বা ডাকনাম", nameHint: "যেমন স্ত্রী — রিয়া",
    permission: "অন্য কারও জন্মের তথ্য তার অনুমতি নিয়েই রাখো। এটা শুধু তুমিই দেখতে পাও, যেকোনো সময় মুছে দিতে পারো — মুছলে তার প্রশ্ন-উত্তরও মুছে যাবে।",
    full: "তুমি সহ সবচেয়ে বেশি {n} জনকে রাখা যায়।", delConfirm: "{name}-কে আর তার সব প্রশ্ন-উত্তর মুছে দেবে? এটা আর ফেরানো যাবে না।", delThis: "এই জনকে মুছে দাও" },
  hi: { makeOther: "सेव करके कुंडली बनाएँ", whose: "किसकी कुंडली", me: "मैं", add: "नया व्यक्ति जोड़ें", edit: "नाम बदलें / हटाएँ", addTitle: "नया व्यक्ति जोड़ें", nameLabel: "नाम या उपनाम", nameHint: "जैसे पत्नी — रिया",
    permission: "किसी और की जन्म की जानकारी उनकी अनुमति से ही रखें। इसे सिर्फ़ आप देख सकते हैं और कभी भी मिटा सकते हैं — मिटाने पर उनके सवाल-जवाब भी मिट जाएँगे।",
    full: "आप समेत ज़्यादा से ज़्यादा {n} लोग रखे जा सकते हैं।", delConfirm: "{name} और उनके सारे सवाल-जवाब मिटा दें? यह वापस नहीं होगा।", delThis: "इस व्यक्ति को मिटाएँ" },
  mr: { makeOther: "जतन करून कुंडली बनवा", whose: "कोणाची कुंडली", me: "मी", add: "नवीन व्यक्ती जोडा", edit: "नाव बदला / काढून टाका", addTitle: "नवीन व्यक्ती जोडा", nameLabel: "नाव किंवा टोपणनाव", nameHint: "उदा. पत्नी — रिया",
    permission: "दुसऱ्या कोणाची जन्म माहिती त्यांच्या परवानगीनेच ठेवा. ती फक्त तुम्हालाच दिसते आणि कधीही काढून टाकता येते — काढल्यावर त्यांचे प्रश्न-उत्तरेही जातात.",
    full: "तुमच्यासह जास्तीत जास्त {n} व्यक्ती ठेवता येतात.", delConfirm: "{name} आणि त्यांचे सर्व प्रश्न-उत्तरे काढून टाकायची? हे परत आणता येणार नाही.", delThis: "ही व्यक्ती काढून टाका" },
  gu: { makeOther: "સાચવીને કુંડળી બનાવો", whose: "કોની કુંડળી", me: "હું", add: "નવી વ્યક્તિ ઉમેરો", edit: "નામ બદલો / કાઢી નાખો", addTitle: "નવી વ્યક્તિ ઉમેરો", nameLabel: "નામ અથવા હુલામણું નામ", nameHint: "દા.ત. પત્ની — રિયા",
    permission: "બીજા કોઈની જન્મ માહિતી તેમની પરવાનગીથી જ રાખો. તે ફક્ત તમે જ જોઈ શકો છો અને ગમે ત્યારે કાઢી શકો છો — કાઢતાં તેમના પ્રશ્નો-જવાબો પણ જશે.",
    full: "તમારા સહિત વધુમાં વધુ {n} વ્યક્તિઓ રાખી શકાય છે.", delConfirm: "{name} અને તેમના બધા પ્રશ્નો-જવાબો કાઢી નાખવા છે? આ પાછું નહીં આવે.", delThis: "આ વ્યક્તિને કાઢી નાખો" },
  pa: { makeOther: "ਸੇਵ ਕਰਕੇ ਕੁੰਡਲੀ ਬਣਾਓ", whose: "ਕਿਸਦੀ ਕੁੰਡਲੀ", me: "ਮੈਂ", add: "ਨਵਾਂ ਵਿਅਕਤੀ ਜੋੜੋ", edit: "ਨਾਂ ਬਦਲੋ / ਮਿਟਾਓ", addTitle: "ਨਵਾਂ ਵਿਅਕਤੀ ਜੋੜੋ", nameLabel: "ਨਾਂ ਜਾਂ ਛੋਟਾ ਨਾਂ", nameHint: "ਜਿਵੇਂ ਪਤਨੀ — ਰੀਆ",
    permission: "ਕਿਸੇ ਹੋਰ ਦੀ ਜਨਮ ਜਾਣਕਾਰੀ ਉਨ੍ਹਾਂ ਦੀ ਇਜਾਜ਼ਤ ਨਾਲ ਹੀ ਰੱਖੋ। ਇਹ ਸਿਰਫ਼ ਤੁਸੀਂ ਵੇਖ ਸਕਦੇ ਹੋ ਅਤੇ ਕਦੇ ਵੀ ਮਿਟਾ ਸਕਦੇ ਹੋ — ਮਿਟਾਉਣ ਨਾਲ ਉਨ੍ਹਾਂ ਦੇ ਸਵਾਲ-ਜਵਾਬ ਵੀ ਮਿਟ ਜਾਣਗੇ।",
    full: "ਤੁਹਾਡੇ ਸਮੇਤ ਵੱਧ ਤੋਂ ਵੱਧ {n} ਲੋਕ ਰੱਖੇ ਜਾ ਸਕਦੇ ਹਨ।", delConfirm: "{name} ਅਤੇ ਉਨ੍ਹਾਂ ਦੇ ਸਾਰੇ ਸਵਾਲ-ਜਵਾਬ ਮਿਟਾ ਦੇਈਏ? ਇਹ ਵਾਪਸ ਨਹੀਂ ਹੋਵੇਗਾ।", delThis: "ਇਸ ਵਿਅਕਤੀ ਨੂੰ ਮਿਟਾਓ" },
  or: { makeOther: "ସେଭ୍ କରି ଜାତକ ବନାଅ", whose: "କାହାର ଜାତକ", me: "ମୁଁ", add: "ନୂଆ ଲୋକ ଯୋଡ଼", edit: "ନାଁ ବଦଳାଅ / ବିଲୋପ କର", addTitle: "ନୂଆ ଲୋକ ଯୋଡ଼", nameLabel: "ନାଁ ବା ଡାକ ନାଁ", nameHint: "ଯେମିତି ସ୍ତ୍ରୀ — ରିଆ",
    permission: "ଅନ୍ୟ କାହାର ଜନ୍ମ ତଥ୍ୟ ତାଙ୍କ ଅନୁମତି ନେଇ ହିଁ ରଖ। ଏହା କେବଳ ତୁମେ ହିଁ ଦେଖିପାରିବ, ଯେକୌଣସି ସମୟରେ ବିଲୋପ କରିପାରିବ — ବିଲୋପ କଲେ ତାଙ୍କ ପ୍ରଶ୍ନ-ଉତ୍ତର ମଧ୍ୟ ଚାଲିଯିବ।",
    full: "ତୁମକୁ ମିଶାଇ ଅଧିକରୁ ଅଧିକ {n} ଜଣଙ୍କୁ ରଖିହେବ।", delConfirm: "{name} ଓ ତାଙ୍କ ସବୁ ପ୍ରଶ୍ନ-ଉତ୍ତର ବିଲୋପ କରିବ? ଏହା ଆଉ ଫେରିବ ନାହିଁ।", delThis: "ଏହି ଲୋକଙ୍କୁ ବିଲୋପ କର" },
  ta: { makeOther: "சேமித்து ஜாதகம் உருவாக்கவும்", whose: "யாருடைய ஜாதகம்", me: "நான்", add: "புதிய நபரைச் சேர்க்கவும்", edit: "பெயர் மாற்று / நீக்கு", addTitle: "புதிய நபரைச் சேர்க்கவும்", nameLabel: "பெயர் அல்லது செல்லப் பெயர்", nameHint: "எ.கா. மனைவி — ரியா",
    permission: "வேறொருவரின் பிறப்பு விவரங்களை அவர்களின் அனுமதியுடன் மட்டுமே வைத்திருங்கள். அவற்றை நீங்கள் மட்டுமே பார்க்க முடியும், எப்போது வேண்டுமானாலும் நீக்கலாம் — நீக்கினால் அவர்களின் கேள்வி-பதில்களும் நீங்கும்.",
    full: "உங்களையும் சேர்த்து அதிகபட்சம் {n} பேரை வைத்திருக்கலாம்.", delConfirm: "{name} மற்றும் அவர்களின் எல்லா கேள்வி-பதில்களையும் நீக்கவா? இதைத் திரும்பப் பெற முடியாது.", delThis: "இந்த நபரை நீக்கவும்" },
  te: { makeOther: "సేవ్ చేసి జాతకం తయారుచేయండి", whose: "ఎవరి జాతకం", me: "నేను", add: "కొత్త వ్యక్తిని చేర్చండి", edit: "పేరు మార్చండి / తొలగించండి", addTitle: "కొత్త వ్యక్తిని చేర్చండి", nameLabel: "పేరు లేదా ముద్దుపేరు", nameHint: "ఉదా. భార్య — రియా",
    permission: "వేరొకరి పుట్టిన వివరాలను వారి అనుమతితోనే ఉంచండి. అవి మీకు మాత్రమే కనిపిస్తాయి, ఎప్పుడైనా తొలగించవచ్చు — తొలగిస్తే వారి ప్రశ్నలు, సమాధానాలు కూడా పోతాయి.",
    full: "మీతో కలిపి గరిష్ఠంగా {n} మందిని ఉంచవచ్చు.", delConfirm: "{name}‌ను, వారి అన్ని ప్రశ్నలు-సమాధానాలను తొలగించాలా? ఇది తిరిగి రాదు.", delThis: "ఈ వ్యక్తిని తొలగించండి" },
  kn: { makeOther: "ಉಳಿಸಿ ಜಾತಕ ಮಾಡಿ", whose: "ಯಾರ ಜಾತಕ", me: "ನಾನು", add: "ಹೊಸ ವ್ಯಕ್ತಿಯನ್ನು ಸೇರಿಸಿ", edit: "ಹೆಸರು ಬದಲಿಸಿ / ಅಳಿಸಿ", addTitle: "ಹೊಸ ವ್ಯಕ್ತಿಯನ್ನು ಸೇರಿಸಿ", nameLabel: "ಹೆಸರು ಅಥವಾ ಅಡ್ಡಹೆಸರು", nameHint: "ಉದಾ. ಹೆಂಡತಿ — ರಿಯಾ",
    permission: "ಬೇರೆಯವರ ಜನ್ಮ ವಿವರಗಳನ್ನು ಅವರ ಅನುಮತಿಯೊಂದಿಗೆ ಮಾತ್ರ ಇಡಿ. ಅವು ನಿಮಗೆ ಮಾತ್ರ ಕಾಣುತ್ತವೆ, ಯಾವಾಗ ಬೇಕಾದರೂ ಅಳಿಸಬಹುದು — ಅಳಿಸಿದರೆ ಅವರ ಪ್ರಶ್ನೆ-ಉತ್ತರಗಳೂ ಹೋಗುತ್ತವೆ.",
    full: "ನಿಮ್ಮನ್ನೂ ಸೇರಿ ಗರಿಷ್ಠ {n} ಜನರನ್ನು ಇಡಬಹುದು.", delConfirm: "{name} ಮತ್ತು ಅವರ ಎಲ್ಲಾ ಪ್ರಶ್ನೆ-ಉತ್ತರಗಳನ್ನು ಅಳಿಸಬೇಕೆ? ಇದನ್ನು ಮರಳಿ ಪಡೆಯಲಾಗದು.", delThis: "ಈ ವ್ಯಕ್ತಿಯನ್ನು ಅಳಿಸಿ" },
  ml: { makeOther: "സേവ് ചെയ്ത് ജാതകം ഉണ്ടാക്കൂ", whose: "ആരുടെ ജാതകം", me: "ഞാൻ", add: "പുതിയ ആളെ ചേർക്കൂ", edit: "പേര് മാറ്റൂ / നീക്കം ചെയ്യൂ", addTitle: "പുതിയ ആളെ ചേർക്കൂ", nameLabel: "പേര് അല്ലെങ്കിൽ ഓമനപ്പേര്", nameHint: "ഉദാ. ഭാര്യ — റിയ",
    permission: "മറ്റൊരാളുടെ ജനന വിവരങ്ങൾ അവരുടെ അനുമതിയോടെ മാത്രം സൂക്ഷിക്കൂ. അത് നിങ്ങൾക്ക് മാത്രമേ കാണാനാകൂ, എപ്പോൾ വേണമെങ്കിലും നീക്കം ചെയ്യാം — നീക്കിയാൽ അവരുടെ ചോദ്യോത്തരങ്ങളും പോകും.",
    full: "നിങ്ങളെ ഉൾപ്പെടെ പരമാവധി {n} പേരെ സൂക്ഷിക്കാം.", delConfirm: "{name}-നെയും അവരുടെ എല്ലാ ചോദ്യോത്തരങ്ങളും നീക്കം ചെയ്യണോ? ഇത് തിരികെ കിട്ടില്ല.", delThis: "ഈ ആളെ നീക്കം ചെയ്യൂ" },
  ur: { makeOther: "محفوظ کر کے زائچہ بناؤ", whose: "کس کا زائچہ", me: "میں", add: "نیا شخص شامل کرو", edit: "نام بدلو / مٹاؤ", addTitle: "نیا شخص شامل کرو", nameLabel: "نام یا عرفیت", nameHint: "جیسے بیوی — ریا",
    permission: "کسی اور کی پیدائش کی معلومات ان کی اجازت سے ہی رکھو۔ یہ صرف تم دیکھ سکتے ہو اور کبھی بھی مٹا سکتے ہو — مٹانے پر ان کے سوال جواب بھی مٹ جائیں گے۔",
    full: "تمہارے سمیت زیادہ سے زیادہ {n} لوگ رکھے جا سکتے ہیں۔", delConfirm: "{name} اور ان کے سارے سوال جواب مٹا دیں؟ یہ واپس نہیں ہوگا۔", delThis: "اس شخص کو مٹاؤ" },
  ar: { makeOther: "احفظ وأنشئ الخريطة", whose: "خريطة مَن", me: "أنا", add: "إضافة شخص", edit: "تغيير الاسم أو الحذف", addTitle: "إضافة شخص", nameLabel: "الاسم أو اللقب", nameHint: "مثلًا: الزوجة — ريا",
    permission: "احتفظ ببيانات ميلاد شخص آخر بإذنه فقط. لا يراها أحد غيرك، ويمكنك حذفها في أي وقت — وتُحذف معها أسئلته وإجاباته.",
    full: "يمكنك الاحتفاظ بما يصل إلى {n} أشخاص، وأنت منهم.", delConfirm: "حذف {name} وكل أسئلته وإجاباته؟ لا يمكن التراجع عن ذلك.", delThis: "حذف هذا الشخص" },
  he: { makeOther: "שמירה ויצירת המפה", whose: "המפה של מי", me: "אני", add: "הוספת אדם", edit: "שינוי שם או מחיקה", addTitle: "הוספת אדם", nameLabel: "שם או כינוי", nameHint: "למשל: אשתי — ריה",
    permission: "שמרו פרטי לידה של מישהו אחר רק ברשותו. רק אתם רואים אותם, ואפשר למחוק אותם בכל עת — גם השאלות והתשובות שלו יימחקו.",
    full: "אפשר לשמור עד {n} אנשים, כולל אתכם.", delConfirm: "למחוק את {name} ואת כל השאלות והתשובות? אי אפשר לבטל.", delThis: "מחיקת האדם הזה" },
  es: { makeOther: "Guardar y hacer la carta", whose: "Carta de quién", me: "Yo", add: "Añadir una persona", edit: "Cambiar nombre o borrar", addTitle: "Añadir una persona", nameLabel: "Nombre o apodo", nameHint: "p. ej. Esposa — Riya",
    permission: "Guarda los datos de nacimiento de otra persona solo con su permiso. Solo tú puedes verlos y puedes borrarlos cuando quieras; también se borran sus preguntas y respuestas.",
    full: "Puedes guardar hasta {n} personas, tú incluido.", delConfirm: "¿Borrar a {name} y todas sus preguntas y respuestas? No se puede deshacer.", delThis: "Borrar a esta persona" },
  fr: { makeOther: "Enregistrer et calculer le thème", whose: "Thème de qui", me: "Moi", add: "Ajouter une personne", edit: "Renommer ou supprimer", addTitle: "Ajouter une personne", nameLabel: "Nom ou surnom", nameHint: "ex. Épouse — Riya",
    permission: "Ne gardez les données de naissance d'une autre personne qu'avec son accord. Vous seul les voyez, et vous pouvez les supprimer à tout moment — ses questions et réponses partent aussi.",
    full: "Vous pouvez garder jusqu'à {n} personnes, vous compris.", delConfirm: "Supprimer {name} et toutes ses questions et réponses ? C'est définitif.", delThis: "Supprimer cette personne" },
  pt: { makeOther: "Salvar e fazer o mapa", whose: "Mapa de quem", me: "Eu", add: "Adicionar uma pessoa", edit: "Renomear ou apagar", addTitle: "Adicionar uma pessoa", nameLabel: "Nome ou apelido", nameHint: "ex.: Esposa — Riya",
    permission: "Guarde os dados de nascimento de outra pessoa só com a permissão dela. Só você pode vê-los e pode apagá-los quando quiser — as perguntas e respostas dela também vão embora.",
    full: "Você pode guardar até {n} pessoas, incluindo você.", delConfirm: "Apagar {name} e todas as perguntas e respostas? Não dá para desfazer.", delThis: "Apagar esta pessoa" },
  de: { makeOther: "Speichern und Horoskop erstellen", whose: "Wessen Horoskop", me: "Ich", add: "Person hinzufügen", edit: "Umbenennen oder löschen", addTitle: "Person hinzufügen", nameLabel: "Name oder Spitzname", nameHint: "z. B. Ehefrau — Riya",
    permission: "Speichere die Geburtsdaten einer anderen Person nur mit ihrer Erlaubnis. Nur du siehst sie, und du kannst sie jederzeit löschen — ihre Fragen und Antworten werden mitgelöscht.",
    full: "Du kannst bis zu {n} Personen speichern, dich eingeschlossen.", delConfirm: "{name} und alle Fragen und Antworten löschen? Das lässt sich nicht rückgängig machen.", delThis: "Diese Person löschen" },
  ru: { makeOther: "Сохранить и построить карту", whose: "Чья карта", me: "Я", add: "Добавить человека", edit: "Переименовать или удалить", addTitle: "Добавить человека", nameLabel: "Имя или прозвище", nameHint: "напр. Жена — Рия",
    permission: "Храни данные рождения другого человека только с его разрешения. Их видишь только ты, удалить можно в любой момент — вместе с его вопросами и ответами.",
    full: "Можно хранить до {n} человек, включая тебя.", delConfirm: "Удалить {name} и все вопросы и ответы? Это нельзя отменить.", delThis: "Удалить этого человека" },
  id: { makeOther: "Simpan dan buat bagan", whose: "Bagan siapa", me: "Saya", add: "Tambah orang", edit: "Ganti nama atau hapus", addTitle: "Tambah orang", nameLabel: "Nama atau panggilan", nameHint: "mis. Istri — Riya",
    permission: "Simpan data kelahiran orang lain hanya dengan izinnya. Hanya kamu yang bisa melihatnya, dan kamu bisa menghapusnya kapan saja — pertanyaan dan jawabannya ikut terhapus.",
    full: "Kamu bisa menyimpan hingga {n} orang, termasuk kamu.", delConfirm: "Hapus {name} dan semua pertanyaan serta jawabannya? Ini tidak bisa dibatalkan.", delThis: "Hapus orang ini" },
  zh: { makeOther: "保存并生成星盘", whose: "谁的星盘", me: "我", add: "添加一个人", edit: "改名或删除", addTitle: "添加一个人", nameLabel: "名字或昵称", nameHint: "例如：妻子 — Riya",
    permission: "保存他人的出生信息前，请先征得对方同意。只有你能看到，随时可以删除——删除时其提问和回答也会一并删除。",
    full: "最多可保存 {n} 人（包括你自己）。", delConfirm: "删除{name}及其所有提问和回答？此操作无法撤销。", delThis: "删除此人" },
  ja: { makeOther: "保存してチャートを作成", whose: "誰のチャート", me: "自分", add: "人を追加", edit: "名前の変更・削除", addTitle: "人を追加", nameLabel: "名前またはニックネーム", nameHint: "例：妻 — リヤ",
    permission: "ほかの人の出生情報は、本人の許可を得てから保存してください。見られるのはあなただけで、いつでも削除できます。削除すると、その人の質問と答えも消えます。",
    full: "自分を含めて最大 {n} 人まで保存できます。", delConfirm: "{name}とその質問・答えをすべて削除しますか？元に戻せません。", delThis: "この人を削除" },
};

export const PEOPLE_LANGS = Object.keys(T);

export function peopleStrings(lang: string | null | undefined): PeopleStrings {
  return T[String(lang ?? "").toLowerCase()] ?? T.en;
}

/** Fill {n} / {name}. */
export function fillPeople(s: string, v: { n?: string; name?: string }): string {
  return s.replace("{n}", v.n ?? "").replace("{name}", v.name ?? "");
}
