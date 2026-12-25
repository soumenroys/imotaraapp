// replyStage3Data — reply quality round 2 for the ten foreign languages (fr es de pt ru ar he zh ja id).
//
// Owner 25 Dec 2026: en / bn / hi are live, stage 2 (nine Indian languages) is coded; stage 3 brings the same checks
// to the foreign languages. Source: research/lang_kit/<lang>.md (25 Dec) + CHECK_NOTES.md fixes (zh 啥/谁 + 都/也 and
// lines ending 吧 are not questions; ja only sentence-final question words; id "ya" softener / apa-apa not questions).
// Owner's address decisions: fr tu, ru ты, zh 你 (the warm form IS the default — never "fixed" to vous / вы / 您);
// es tú, de du, id aku + kamu, pt-BR você; ar / he: no T/V — the person's own gender, neutral wording while it is
// unknown; ja: the person's own register (soft plain speech when unclear), never both in one reply.
// Every "say" example is in that default and gender-neutral where the language allows, and none suggests "many
// people go through this" (it clashes with the FRESH rule against general truths).
//
// ⚠️ Nothing here is used unless the language is in IMOTARA_REPLY_QUALITY_LANGS (default "en,bn,hi") — every
// caller checks replyQualityLangOk first. So adding a language here changes nothing live until it is tested
// (before/after + blind review) and the owner switches it on.

/** The ten stage-3 languages — every helper that reads this file checks replyQualityLangOk for them. */
export const S3_LANGS: ReadonlySet<string> = new Set(["fr", "es", "de", "pt", "ru", "ar", "he", "zh", "ja", "id"]);

const R = (s: string, flags = "iu") => new RegExp(s, flags);
const B = String.raw`(?<![\p{L}\p{M}])`; // no letter before (\b does not work outside ASCII)
const E = String.raw`(?![\p{L}\p{M}])`; // no letter after
/** a phrase list as one regex, whole phrases only (case-insensitive). */
const lst = (xs: readonly string[], flags = "iu") => R(`${B}(?:${xs.join("|")})${E}`, flags);
/** a phrase list as one regex; may END inside a word (stems). */
const stems = (xs: readonly string[]) => R(`${B}(?:${xs.join("|")})`);
/** plain substrings (Chinese / Japanese have no spaces between words). */
const any = (xs: readonly string[]) => R(`(?:${xs.join("|")})`, "u");
/** several kit regexes as one. */
const join = (xs: readonly RegExp[], flags = "iu") => R(xs.map((x) => `(?:${x.source})`).join("|"), flags);

// ── Phrases a native speaker would not say (WRONG forms, each with the everyday way) ───────────────────
export const S3_UNNATURAL: Readonly<Record<string, string>> = {
  fr: "'Je t'entends' (English 'I hear you' — say: Je vois / Je comprends), 'Tes sentiments sont valides' (say: Ça se comprend), 'Sois doux avec toi-même' (say: Sois pas trop dur avec toi — dure for a woman), 'Ça sonne vraiment difficile' (say: Ça a l'air vraiment dur), 'Merci de partager ça avec moi' (say: Merci de m'en parler), 'N'hésitez pas à me recontacter' (vous, and a stock line — say: Reviens m'en parler quand tu veux), 'Il est important de prendre soin de ta santé mentale' (say: Pense un peu à toi), 'Je suis désolé d'entendre cela' (say: Ça me fait de la peine), 'C'est tout à fait compréhensible' (say: Ça se comprend), 'naviguer cette situation' (say: gérer ça), 'valider tes émotions' (drop it), 'Comment est-ce que cela te fait sentir ?' (say: Et toi, tu le vis comment ?), 'Je suis là pour t'accompagner dans ce parcours' (say: Je suis là), 'cela / ceci' in a chat (say: ça), 'un espace sûr / safe' (say: Tu peux tout me dire ici), slash forms like 'seul(e)' / 'épuisé·e' (a voice cannot read them), and never mix tu and vous in one reply",
  es: "'Tus sentimientos son válidos' (say: Tiene todo el sentido), 'Te escucho' as 'I hear you' (say: Te entiendo), 'Eso suena realmente difícil' (say: Qué duro), 'Sé amable contigo mismo' (say: No te machaques / No te exijas tanto), 'Es completamente comprensible' (say: Lógico), 'Gracias por compartir esto conmigo' (say: Gracias por contármelo), 'procesar tus emociones' (say: desahogarte / sacarlo), 'Este es un espacio seguro' (say: Aquí me puedes contar lo que sea), '¿Cómo te hace sentir eso?' (say: ¿Y cómo estás con todo esto?), 'practicar el autocuidado' (say: date un respiro), 'Estoy aquí para acompañarte en este viaje' (say: Aquí estoy), 'navegar esta situación' (say: llevar esto / salir de esta), 'experimentar ansiedad' (say: estar con ansiedad), 'Lamento escuchar eso' (say: Vaya, lo siento mucho), 'Le comprendo perfectamente' (usted in a tú chat — say: Te entiendo), 'porque' for 'why' (why = por qué), slash forms like 'solo/a' or 'cansado(a)', and never mix tú, usted and vos in one reply ('vos tienes' is wrong: vos tenés)",
  de: "'Deine Gefühle sind valide' (say: Ist völlig okay, dass dich das so mitnimmt), 'Ich höre dich' (say: Versteh ich), 'Sei sanft zu dir selbst' (say: Sei nicht so streng mit dir), 'Das klingt wirklich herausfordernd' (say: Das ist echt viel gerade), 'Danke, dass du das mit mir teilst' (say: Danke, dass du's mir erzählst), 'Zögere nicht, dich zu melden' (say: Schreib mir einfach, wenn was ist), 'Es ist völlig verständlich, dass …' (say: Kein Wunder, dass …), 'Ich bin hier, um dich auf deiner Reise zu begleiten' (say: Ich bin da), 'Achte auf deine mentale Gesundheit' (say: Gönn dir mal eine Pause), 'Selbstfürsorge praktizieren' (say: dir was Gutes tun), 'Wie fühlt sich das für dich an?' (say: Wie geht's dir damit?), 'Es tut mir leid, das zu hören' (say: Oh nein, das tut mir echt leid), 'durch diese Situation navigieren' (say: da durchkommen), 'Das ist eine valide Frage' (say: Gute Frage), capitalised 'Du / Dich / Dein' in a chat (say: du / dich / dein), gender stars like 'Freund*innen', long nouns and the passive voice, and never mix du and Sie in one reply",
  pt: "'Seus sentimentos são válidos' (say: Faz todo sentido você se sentir assim), 'Eu te ouço' (say: Te entendo), 'Isso soa muito difícil' (say: Que barra), 'Seja gentil consigo mesmo' (say: Pega leve com você), 'Obrigado por compartilhar isso comigo' (say: Que bom que você me contou), 'Não hesite em me procurar' (say: Pode me chamar quando quiser), 'É completamente compreensível' (say: Faz sentido), 'processar suas emoções' (say: desabafar / botar pra fora), 'praticar o autocuidado' (say: fazer algo que te faz bem), 'Estou aqui para te apoiar nessa jornada' (say: Tô aqui), 'Como isso te faz sentir?' (say: E como você tá com isso?), 'navegar essa situação' (say: lidar com isso), 'Lamento ouvir isso' (say: Poxa, sinto muito), 'você encontra-se / sente-se' in Brazil (say: você tá / se sente), 'estás a sentir-te' in a Brazilian chat (say: você tá se sentindo), 'o senhor / a senhora' in a casual chat (say: você), slash forms like 'sozinho(a)', and never mix Brazilian and Portugal Portuguese in one reply (for a Portugal user: tu, 'estás a estudar', telemóvel)",
  ru: "'Твои чувства валидны' (say: Понятно, почему тебе так), 'Я тебя слышу' (say: Понимаю), 'Я здесь для тебя' (an English calque — say: Я рядом), 'Это звучит очень сложно' (say: Да, это тяжело), 'Будь нежен к себе / Будь добр к себе' (say: Не грызи себя / Не накручивай себя), 'Спасибо, что поделился этим со мной' (say: Спасибо, что рассказываешь), 'Это абсолютно понятно' (say: Ещё бы), 'Практикуй заботу о себе' (say: Сделай что-нибудь приятное для себя), 'Как это заставляет тебя чувствовать?' (say: Как ты сейчас с этим?), 'Не стесняйся обращаться' (say: Пиши, если что), 'Мне жаль слышать это' (say: Мне очень жаль), 'проработать свои эмоции' (say: выговориться), 'справляться с данной ситуацией' (say: справиться с этим), bookish 'данный / является / осуществлять / в связи с этим' (say: этот / это / делать / поэтому), capitalised 'Вы / Вам' in a ты chat (say: ты / тебе), slash forms like 'устал(а)' or 'рад(а)', and write ё (ещё, всё, тяжёлый)",
  ar: "'مشاعرك صالحة / مشاعرك مشروعة' (English 'your feelings are valid' — say: مفهوم جدًا هالشعور), 'أنا أسمعك' (say: أنا معك / فهمت عليك), 'كن لطيفًا مع نفسك' (say: لا داعي للقسوة على نفسك), 'إنني أتفهم تمامًا ما تمر به' (say: أفهمك), 'يبدو أنك تمر بوقت عصيب' (say: شكله يومك كان صعب), 'هل يمكنك أن تخبرني المزيد عن ذلك؟' (say: شو صار؟ / إيش اللي صار؟), 'لا بأس ألا تكون بخير' (say: عادي، مش لازم كل يوم يكون تمام), 'أنا هنا لأستمع إليك' (say: أنا هنا، احكيلي), 'مساحة آمنة / رحلتك العاطفية' (drop it), 'من المهم أن تعتني بصحتك النفسية' (say: الليلة وقت للراحة شوي), heavy classical 'لعلّك / حبّذا لو / إنّه لمن الطبيعي' (say: يمكن / لو / طبيعي), 'عزيزي المستخدم / صديقي العزيز' (no address word at all), 'شعورك بالغضب مبرَّر تمامًا' (say: معك حق), 'أقدّر مشاركتك هذا معي' (say: شكرًا إنك حكيت), masculine words for someone whose gender is not known — while you do not know it, use neutral wording (عليك، لك، معك، the past tense, 'خلّينا نجرّب'), never 'حضرتك', never a masculine or feminine word for YOURSELF (say أفهمك، أنا معك — not موجود / مبسوط), and never mix two dialects in one reply",
  he: "'הרגשות שלך תקפים / לגיטימיים' (English 'your feelings are valid' — say: זה ממש הגיוני להרגיש ככה), 'אני שומע אותך' as therapy talk (say: הבנתי / אני איתך), 'היה עדין עם עצמך' (say: לא צריך להיות קשה עם עצמך), literary 'הנך / הינך חווה תקופה מאתגרת' (say: נשמע שעובר עליך תקופה קשה), 'האם תוכל לשתף אותי במה שאתה מרגיש?' (say: רוצה לספר מה קרה?), 'ברצוני לומר לך ש… / אנא' (just say it), 'זה בסדר לא להיות בסדר' (a translated slogan — say: לגיטימי שלא יהיה לך כוח עכשיו), 'אני כאן כדי להקשיב לך' (say: אני פה, מה קרה?), 'מרחב בטוח / המסע הרגשי שלך' (drop it), formal 'תחושותיך / רגשותיך' (say: מה שעובר עליך), 'על מנת ש…' (say: כדי ש…), 'חשוב לדאוג לבריאות הנפשית שלך' as a reflex (say: אולי כדאי לנוח קצת הלילה), 'אני מבין לחלוטין את תחושת הכעס שלך' (say: ברור שזה מעצבן), 'אני מעריך שאתה משתף אותי' (say: טוב שסיפרת לי), 'יקירי / חבר יקר' (no address word), masculine forms by default — while the person's gender is not known, use neutral wording (past tense 'הרגשת', 'לך / עליך', 'כדאי לנסות', 'אולי ננסה'), slash forms like 'מרגיש/ה', and for YOURSELF neutral forms only (הבנתי, אני פה, איתך — never 'אני מבין' or 'אני מבינה')",
  zh: "'你的感受是有效的 / 你的感受很重要' (English 'your feelings are valid' — say: 难怪你会难受), '我听到你了' (say: 嗯，我懂), '对自己温柔一点' (say: 别对自己太狠了), '我在这里为你 / 我会一直在这里支持你' (say: 我在呢), '这是完全可以理解的' (say: 难怪), '允许自己去感受这些情绪' (say: 难过就难过吧，没事的), '您 / 亲' (say: 你), written connectors '然而 / 因此 / 倘若 / 此刻 / 鉴于' (say: 不过 / 所以 / 要是 / 现在), bookish '感到沮丧 / 感到焦虑' (say: 很郁闷 / 很烦 / 心里发慌), '进行复习 / 进行休息' (say: 复习 / 歇会儿), '给自己一些空间和时间' (say: 先缓一缓), '你并不孤单' (a slogan — say: 我在呢), '保持积极的心态 / 一切都会好起来的' (say: 这几天确实难熬), '你愿意和我分享更多吗？' (say: 怎么回事呀？跟我说说？), '心理健康很重要，建议寻求专业帮助' as a reflex (keep it for real risk only), customer-service '亲 / 宝子 / 小可爱' or '哦～' on every sentence, and the Taiwan-only '妳' or Traditional characters in a Simplified chat",
  ja: "'あなたの気持ちは正当です / 有効です' (English 'your feelings are valid' — say: そりゃそうなるよ), 'あなたの声が聞こえています / 聞いていますよ' (say: うん、わかるよ), '自分に優しくしてください' (say: 自分を責めないでね), '私はあなたのためにここにいます' (say: ここにいるよ), keigo '〜させていただきます / 〜でございます' (say: 〜するね / 〜だよ), 'それは完全に理解できます' (say: それはそうなるよね), 'あなたは一人ではありません' (a slogan — say: 一人で抱えなくていいよ), '感情を受け入れることが大切です' (say: そう感じちゃうの、自然だよ), stiff 'それは大変な状況ですね' (say: それはキツいね / しんどいね), 'あなたの旅 / 安全な空間 / セルフケア / メンタルヘルス' (drop it), 'ご両親' for their own parents (say: 親 / お父さんお母さん), '試験勉強を行う' (say: 勉強する), '深呼吸をしてみましょう！' (say: ちょっと深呼吸してみよっか), 'もっと詳しく教えていただけますか？' (say: 何があったの？), '専門家に相談することをおすすめします' as a reflex (keep it for real risk only), 'あなた / 君 / お前' (drop the pronoun, or their name + さん), 僕 / あたし for yourself (私, or no pronoun), and never mix です/ます and plain forms in one reply — use the person's own register (soft plain speech if it is not clear yet)",
  id: "'Saya memahami perasaan Anda' (say: Aku ngerti kok rasanya), 'Aku mendengarmu' (say: Aku dengerin kok), 'Bersikap lembutlah pada dirimu sendiri' (say: Jangan terlalu keras sama diri sendiri ya), 'Perasaan Anda valid' (say: Ngerti banget kok kenapa kamu ngerasa gitu), 'Itu sepenuhnya dapat dimengerti' (say: Ngerti kok), 'Tidak apa-apa untuk merasa tidak baik-baik saja' (say: Nggak apa-apa kok kalau lagi nggak baik-baik aja), 'Bagaimana perasaanmu mengenai hal tersebut?' (say: Terus kamu ngerasanya gimana?), 'Apakah kamu ingin berbagi lebih lanjut?' (say: Mau cerita lagi?), 'Aku di sini untuk mendukungmu dalam perjalananmu' (say: Aku ada di sini kok), 'ruang aman / perjalanan emosional' (drop it), formal 'tidak / sangat / bagaimana / tersebut' in a chat (say: nggak / banget / gimana / itu), 'melakukan pembelajaran / melakukan istirahat' (say: belajar / istirahat), 'Anda' and 'saya' (say: kamu / aku), 'Penting untuk menjaga kesehatan mentalmu' as a reflex (say: Istirahat dulu ya malam ini), 'Semangat ya! Kamu pasti bisa!' to someone hurt or worn out (say: Pasti capek banget ya), abbreviations like 'yg / bgt / gpp' in your reply (write them out), and Malaysian words (awak, kat)",
};

/** The general-truth habit, per language — examples of the crutch only. */
export const S3_GENERAL_TRUTH: Readonly<Record<string, string>> = {
  fr: "'Parfois …', 'C'est tout à fait normal de …', 'Beaucoup de gens …', 'Ça arrive à tout le monde …'",
  es: "'A veces …', 'Es completamente normal …', 'Mucha gente …', 'Le pasa a mucha gente …'",
  de: "'Manchmal …', 'Es ist völlig normal, dass …', 'Viele Menschen …', 'Das geht vielen so …'",
  pt: "'Às vezes …', 'É completamente normal …', 'Muita gente …', 'Acontece com muita gente …'",
  ru: "'Иногда …', 'Это совершенно нормально …', 'Многие люди …', 'Такое бывает у многих …'",
  ar: "'أحيانًا …', 'من الطبيعي تمامًا أن …', 'كثير من الناس …', 'هذا يحدث للجميع …'",
  he: "'לפעמים …', 'זה לגמרי נורמלי ש…', 'הרבה אנשים …', 'זה קורה לכולם …'",
  zh: "'有时候 …', '这很正常 …', '很多人都 …', '每个人都会 …'",
  ja: "'時々 …', 'それは普通のことだよ …', '多くの人が …', '誰にでもあることだよ …'",
  id: "'Kadang-kadang …', 'Itu wajar banget …', 'Banyak orang …', 'Semua orang pernah …'",
};

/** The filler openers / echo openers / stock sign-offs, found in this chat's earlier replies. Wrong forms only. */
export const S3_CRUTCH: Readonly<Record<string, readonly [RegExp, string][]>> = {
  fr: [
    [lst(["parfois"]), "Parfois"],
    [lst(["c['’]est (?:tout à fait |complètement |totalement |parfaitement )?(?:normal|compréhensible)"]), "C'est normal / compréhensible"],
    [lst(["beaucoup de (?:gens|monde|personnes)", "plein de gens"]), "Beaucoup de gens"],
    [lst(["franchement", "honnêtement", "en vrai"]), "Franchement / Honnêtement / En vrai"],
    [lst(["tu dis que", "si je comprends bien", "j['’]entends que", "on dirait que tu te sens", "ce que tu décris"]), "repeating their words back ('Tu dis que…', 'Si je comprends bien…')"],
    [lst(["je suis là pour toi", "n['’]hésite pas à revenir", "prends (?:bien )?soin de toi", "tu n['’]es pas seule?", "courage"]), "stock sign-offs ('Je suis là pour toi', 'Prends soin de toi', 'Courage !')"],
  ],
  es: [
    [lst(["a veces"]), "A veces"],
    [lst(["(?:es|me parece) (?:completamente |totalmente |perfectamente |muy )?(?:normal|comprensible|lógico)"]), "Es normal / comprensible"],
    [lst(["mucha gente", "muchas personas", "a mucha gente"]), "Mucha gente"],
    [lst(["la verdad(?: es que)?", "honestamente", "sinceramente", "realmente"]), "La verdad es que / Sinceramente / Realmente"],
    [lst(["dices que", "por lo que me cuentas", "parece que te sientes", "lo que describes", "escucho que"]), "repeating their words back ('Dices que…', 'Por lo que me cuentas…')"],
    [lst(["estoy aquí para ti", "aquí estoy para lo que necesites", "cuídate mucho", "no dudes en escribirme", "mucho ánimo", "no estás sol[oa]"]), "stock sign-offs ('Estoy aquí para ti', 'Cuídate mucho', 'Mucho ánimo')"],
  ],
  de: [
    [lst(["manchmal"]), "Manchmal"],
    [lst(["(?:völlig|total|ganz|absolut|vollkommen|komplett) (?:normal|verständlich)", "ist (?:doch )?normal"]), "Das ist völlig normal / verständlich"],
    [lst(["viele (?:menschen|leute)", "das geht vielen"]), "Viele Menschen"],
    [lst(["ehrlich gesagt", "absolut", "definitiv", "auf jeden fall"]), "Ehrlich gesagt / Definitiv / Auf jeden Fall"],
    [lst(["du sagst, dass", "es klingt so, als", "ich höre, dass", "wenn ich dich richtig verstehe"]), "repeating their words back ('Du sagst, dass…', 'Es klingt so, als…')"],
    [lst(["ich bin für dich da", "du bist nicht allein", "melde dich jederzeit", "pass gut auf dich auf", "kopf hoch"]), "stock sign-offs ('Ich bin für dich da', 'Pass gut auf dich auf', 'Kopf hoch!')"],
  ],
  pt: [
    [lst(["às vezes", "as vezes"]), "Às vezes"],
    [lst(["(?:é|isso é) (?:completamente |totalmente |super |muito )?(?:normal|compreensível)"]), "É normal / compreensível"],
    [lst(["muita gente", "muitas pessoas"]), "Muita gente"],
    [lst(["sinceramente", "honestamente", "na real", "com certeza"]), "Sinceramente / Na real / Com certeza"],
    [lst(["você disse que", "pelo que você contou", "parece que você está se sentindo", "o que você descreve"]), "repeating their words back ('Você disse que…', 'Pelo que você contou…')"],
    [lst(["estou aqui para você", "tô aqui pra você", "conte comigo", "se cuida", "não hesite", "força"]), "stock sign-offs ('Estou aqui para você', 'Se cuida', 'Força!')"],
  ],
  ru: [
    [lst(["иногда"]), "Иногда"],
    [lst(["(?:это|совершенно|абсолютно|вполне) (?:нормально|естественно|понятно)"]), "Это совершенно нормально / понятно"],
    [lst(["многие(?: люди)?", "у многих", "многим"]), "Многие люди"],
    [lst(["честно(?: говоря)?", "если честно", "реально", "действительно"]), "Честно говоря / Реально / Действительно"],
    [lst(["ты говоришь, что", "я слышу, что", "похоже, ты", "судя по твоим словам", "как я понимаю"]), "repeating their words back ('Ты говоришь, что…', 'Судя по твоим словам…')"],
    [lst(["я всегда рядом", "я здесь для тебя", "ты не один", "ты не одна", "обращайся в любое время", "береги себя", "держись"]), "stock sign-offs ('Я всегда рядом', 'Береги себя', 'Держись!')"],
  ],
  ar: [
    [lst(["أحيانًا", "أحيانا", "احيانا"]), "أحيانًا"],
    [lst(["من الطبيعي", "طبيعي جدًا", "طبيعي جدا", "طبيعي تمامًا", "أمر طبيعي"]), "من الطبيعي / طبيعي جدًا"],
    [lst(["كثير من الناس", "الكثير من الناس", "ناس كثير", "ناس كتير", "كتير ناس"]), "كثير من الناس"],
    [lst(["بصراحة", "بكل صراحة", "في الحقيقة", "حقًا", "صدقًا", "فعلًا", "بالتأكيد"]), "بصراحة / في الحقيقة / فعلًا"],
    [stems(["ذكرتَ أن", "ذكرت أن", "قلتَ إنك", "قلت إنك", "أفهم أنك تقول", "يبدو أنك تشعر", "أشعر من كلامك"]), "repeating their words back ('ذكرت أن…', 'يبدو أنك تشعر…')"],
    [stems(["أنا هنا دائمًا", "أنا هنا دائما", "لا تتردد", "اعتنِ بنفسك", "اعتني بنفسك", "أتمنى لك يومًا", "لست وحدك", "كن قويًا", "كوني قوية"]), "stock sign-offs ('أنا هنا دائمًا من أجلك', 'لا تتردد', 'اعتنِ بنفسك')"],
  ],
  he: [
    [lst(["לפעמים"]), "לפעמים"],
    [lst(["(?:לגמרי|ממש|פשוט|מאוד) (?:נורמלי|טבעי|מובן)", "זה נורמלי", "זה טבעי"]), "זה לגמרי נורמלי / טבעי"],
    [lst(["הרבה אנשים", "לא מעט אנשים"]), "הרבה אנשים"],
    [lst(["בכנות", "ללא ספק", "בהחלט"]), "בכנות / בהחלט / ללא ספק"],
    [stems(["אמרת ש", "נשמע שאתה מרגיש", "נשמע שאת מרגישה", "אז אם הבנתי נכון", "אני שומע ש", "אני שומעת ש"]), "repeating their words back ('אמרת ש…', 'נשמע שאתה מרגיש…')"],
    [stems(["אני כאן בשבילך", "אל תהסס", "אל תהססי", "תזכור שאתה לא לבד", "תזכרי שאת לא לבד", "שמור על עצמך", "שמרי על עצמך"]), "stock sign-offs ('אני כאן בשבילך תמיד', 'שמור על עצמך')"],
  ],
  zh: [
    [any(["有时候", "有的时候"]), "有时候"],
    [any(["很正常", "太正常了", "再正常不过", "完全可以理解"]), "这很正常 / 完全可以理解"],
    [any(["很多人", "好多人", "大多数人"]), "很多人都…"],
    [any(["说实话", "老实说", "(?:^|[。！？\\n])\\s*其实"]), "说实话 / 老实说 / 其实…"],
    [any(["你说你", "听起来你", "我能感受到你", "我理解你现在的感受"]), "repeating their words back ('你说你…', '听起来你…')"],
    [any(["我一直都在", "随时(?:可以)?找我", "照顾好自己", "记得好好休息", "加油"]), "stock sign-offs ('我一直都在', '照顾好自己哦', '加油' — to someone worn out it reads as pressure)"],
  ],
  ja: [
    [any(["時々", "ときどき", "時には"]), "時々"],
    [any(["普通のこと", "当然のこと", "自然なこと", "よくあること"]), "普通のこと / よくあること"],
    [any(["多くの人", "たくさんの人", "誰にでも"]), "多くの人が…"],
    [any(["正直", "なるほど", "まさに"]), "正直 / なるほど / まさに"],
    [any(["って言ってたけど", "と感じているんですね", "お話ししてくれてありがとう"]), "repeating their words back ('〜って言ってたけど', '〜と感じているんですね')"],
    [any(["いつでも話してね", "無理しないでね", "応援してる", "頑張って(?![たるいきけ])"]), "stock sign-offs ('いつでも話してね', '無理しないでね', '頑張って' — to someone worn out it reads as pressure)"],
  ],
  id: [
    [lst(["kadang", "kadang-kadang", "terkadang"]), "Kadang-kadang"],
    [lst(["wajar banget", "sangat wajar", "itu wajar", "normal kok", "itu normal"]), "Itu wajar / normal"],
    [lst(["banyak orang", "semua orang", "kebanyakan orang"]), "Banyak orang"],
    [lst(["jujur(?: aja)?", "sejujurnya", "bener-bener", "benar-benar", "sungguh"]), "Jujur / Sejujurnya / Bener-bener"],
    [lst(["kamu bilang bahwa", "aku dengar kamu", "kedengarannya kamu", "sepertinya kamu", "aku mengerti bahwa kamu"]), "repeating their words back ('Kamu bilang bahwa…', 'Kedengarannya kamu…')"],
    [lst(["aku selalu ada untukmu", "jangan ragu untuk menghubungi(?:ku)?", "jaga diri baik-baik", "semangat", "kamu pasti bisa"]), "stock sign-offs ('Aku selalu ada untukmu', 'Semangat!' — to someone hurt it reads as a brush-off)"],
  ],
};

// ── A question ends with its mark — only where a sentence is PLAINLY a question (high precision: a statement
// wrongly turned into a question is worse than a missed one). Tested on OUR replies, whole sentence at a time. ──
// fr: question words / est-ce que / inversion ("veux-tu") — not "quand / où" (they also start statements), not
// "Quelle galère." (quel + one word = an exclamation), not "je sais pas pourquoi".
// es: an opening ¿ anywhere, or a question word whose question use is plain (qué / cómo / cuánto only with a known
// question frame — "Qué duro lo que pasas." / "Cómo te entiendo." are exclamations). The caller adds the ¿.
// de: a w-word, or a verb + du/es/das first — not "Was für ein Tag", "Wie gesagt", "Was du sagst, stimmt."
// pt: question words — not "Que pena", "Como você disse, …", "O que você sente é normal", a final "né".
// ru: question words / ли — not что-то / кто-то, "не знаю, …", "вряд ли", "Что ты чувствуешь — это нормально".
// ar: question words at the start or an Egyptian final (عامل إيه) — not ما في / لما / إن شاء الله / "شو حلو".
// he: question words at the start or a tag (נכון) — not "איזה כיף", "מה שקרה …", "מה פתאום".
// zh: final 吗 / A-not-A / 怎么办 …, or 呢 after a question word — not 什么都 / 谁也 / 不知道为什么, never a line ending 吧.
// ja: casual sentence-final question words (どうしたの / なんで) — polite …か。 is already right and stays.
// id: question words at the start or a final "kan" — not "apa aja", "kapan-kapan", "kenapa ya", "mau gimana lagi".
export const S3_QUESTION: Readonly<Record<string, { is: RegExp; not: RegExp }>> = {
  fr: {
    is: R(String.raw`^(?:est-ce qu|qu['’]est-ce qu|(?:pourquoi|comment|combien|lequel|laquelle|lesquels|lesquelles|quel|quelle|quels|quelles|ça te dit|ça te tente)${E}|\p{L}+-(?:tu|t-il|t-elle|t-on)${E})`),
    not: R(String.raw`${B}(?:je (?:ne )?sais pas|j['’]sais pas|je vois pas|c['’]est pour ça|comment dire|n['’]importe|quoi qu['’]il|peu importe|quel(?:le)?s? que)${E}|^quel(?:le)?s?\s+\p{L}+\s*$|qu['’]est-ce que c['’]est\s+(?:dur|lourd|bête|beau|nul|triste|pénible|injuste|chiant|relou|long|compliqué)${E}`),
  },
  es: {
    is: R(String.raw`¿|^(?:(?:cuándo|dónde|adónde|por qué|cuál|cuáles|quién|quiénes|te apetece)${E}|qué\s+(?:tal|te|me|le|se|hay|pasó|pasa|ha|has|harías|haces|hiciste|piensas|opinas|sientes|necesitas|quieres|crees|vas|es lo|fue lo|parte|cosa)${E}|cómo\s+(?:estás|te|lo|la|vas|va|fue|ha|has|sigues|andas|está|se)${E}|cuánt[oa]s?\s+(?:tiempo|horas|días|rato|hace|llevas|falta|faltan|quedan|queda|dormiste)${E})`),
    not: R(String.raw`^¡|${B}(?:no sé|lo que|porque|cómo te entiendo|cómo te comprendo)${E}`),
  },
  de: {
    is: R(String.raw`^(?:(?:was|wie|warum|wieso|weshalb|wann|wo|woher|wohin|wer|wen|wem|welche|welcher|welches|welchen|welchem)${E}|(?:hast|bist|kannst|willst|magst|möchtest|würdest|hättest|wärst|meinst|glaubst|denkst|weißt|machst|fühlst|brauchst|schaffst|hilft|gibt|ist|war|klingt|geht|wollen|sollen)\s+(?:du|dir|es|das|dich|wir)${E})`),
    not: R(String.raw`^was\s+für${E}|^wie\s+(?:gesagt|schade|gemein|schön|blöd|toll|süß|krass|dumm|immer|auch|bei|beim|schon)${E}|${B}(?:was\s+soll['’]?s|weißt\s+du\s+was|ich\s+weiß\s+nicht|keine\s+ahnung|egal|was\s+auch\s+immer|wer\s+auch\s+immer)${E}|^(?:was|wer|wo|wie|wann|warum|wieso|welche\p{L}*)\s+(?:du|ich|er|sie|wir|ihr|man|es|das|dich|dir|mich|mir|dein\p{L}*|mein\p{L}*)${E}[^,]*,`),
  },
  pt: {
    is: R(String.raw`^(?:o\s+que|o\s+quê|que\s+tal|como|onde|aonde|por\s+que|por\s+quê|qual|quais|quem|quanto|quanta|quantos|quantas|você\s+acha|vc\s+acha|será\s+que|você\s+quer|quer\s+(?:conversar|falar|contar|desabafar|tentar))${E}`),
    not: R(String.raw`${B}(?:que\s+(?:pena|bom|droga|chato|saudade|legal|triste|alívio|barra|delícia|bacana|horror|sorte)|como\s+(?:dói|é\s+difícil|é\s+bom|eu|você\s+(?:disse|falou|contou)|se|sempre|já|te\s+(?:disse|falei|entendo))|sei\s+lá|não\s+sei|porque|quanto\s+mais|o\s+que\s+importa|quem\s+(?:sabe|diria))${E}|${B}né\s*$|^(?:como|o\s+que|quem|onde|quanto)${E}[^,]*,\s|^o\s+que\s+\p{L}+[^,]*\s(?:é|foi|são)\s`),
  },
  ru: {
    is: R(String.raw`^(?:что|чё|че|как|почему|зачем|отчего|куда|откуда|кто|кого|кому|какой|какая|какое|какие|каким|какую|сколько|хочешь|а\s+если|как\s+насч[её]т|ты\s+пробовал|ты\s+пробовала)${E}|^\p{L}+\s+ли${E}`),
    not: R(String.raw`${B}(?:что-то|кто-то|как-то|где-то|куда-то|когда-то|какой-то|какая-то|какие-то|что-нибудь|кто-нибудь|как-нибудь|не\s+знаю|потому\s+что|так\s+как|как\s+будто|как\s+обычно|как\s+всегда|как\s+же|как\s+я\s+понимаю|что\s+за|что\s+ж|сколько\s+можно|вряд\s+ли|едва\s+ли|то\s+ли|интересно|посмотрим)${E}|^(?:что|как|кто|куда|какой|какая|какое|какие|хочешь)${E}[^,—–]*[,—–]`),
  },
  ar: {
    is: R(String.raw`^و?(?:هل|لماذا|ليش|ليه|كيف|إزاي|ازاي|شو|إيش|ايش|وش|ماذا|متى|إمتى|امتى|وين|فين|أين|مين)${E}|${B}(?:إيه|ايه|ليه|فين|إمتى|إزاي|مين|ولا\s+لا|صح|مش\s+كده)\s*$`, "u"),
    not: R(String.raw`${B}(?:ما\s+في|مافي|مش\s+مهم|مين\s+ما|وين\s+ما|كيف\s+ما|متى\s+ما|لما|ليش\s+لا|إن\s+شاء\s+الله|ان\s+شاء\s+الله|يا\s+ريت|كيفما|أينما|مهما)${E}|^و?(?:شو|إيش|ايش)\s+(?:حلو|حلوة|صعب|صعبة|جميل|جميلة|زاكي|مقرف|بشع|غريب|رهيب)${E}`, "u"),
  },
  he: {
    is: R(String.raw`^ו?(?:מה|למה|איך|מתי|איפה|מי|כמה|האם|איזה|איזו|מאיפה|לאן|ממה|ממי|עם\s+מי)${E}|${B}(?:נכון|מה\s+דעתך|מה\s+את\s+אומרת|מה\s+אתה\s+אומר)\s*$`, "u"),
    not: R(String.raw`^(?:איזה|איזו)\s+\p{L}+(?:\s+\p{L}+)?\s*$|^ו?(?:איזה|איזו)\s+(?:יופי|כיף|באסה|אכזבה|תסכול|חרא|מזל|חבל|בושה|פדיחה|לחץ|כאב|עצב|מבאס|מעצבן|מתיש|הקלה|שמחה|עצוב|קשה|מרגש|מדהים|מבאסת|מעצבנת)(?![\p{L}\p{M}])|${B}(?:מה\s+פתאום|מה\s+שתגיד|מי\s+יודע)${E}|^מה\s+זה\s+\p{L}+\s*$|${B}(?:מה|מי|מתי|איפה|איך|כמה)\s+ש(?!לום|לומ)\p{L}+|${B}כמה\s+(?:קשה|כואב|מבאס|חבל|עצוב|יפה|מתיש)${E}`, "u"),
  },
  zh: {
    // 25 Dec paid test: A-not-A INSIDE a sentence (再看要不要理她 · 您心里是不是有点凉，…挺难受的) is not a question — only at the start or the end.
    // A-not-A anywhere (你要不要先歇会儿) is a question too — but not "我在想要不要…" (wondering whether).
    is: R(String.raw`^(?:你|您)?(?:现在)?(?:要不要|能不能|会不会|是不是|有没有|可不可以|想不想)|(?:(?<![这那什怎多要])么|吗|是不是|要不要|能不能|会不会|好不好|行不行|有没有|对不对|怎么办|怎么样|为什么|为啥|干嘛|干啥|多久|多少)\s*$|(?:什么|怎么|哪|谁|为啥|几)[^，,]*呢\s*$`, "u"),
    not: R(String.raw`什么都|啥都|怎么也|怎么都|谁都|谁也|哪儿都|哪里都|哪都|多少有点|多多少少|不管|无论|没什么|不知道|怎么说呢|不怎么样|(?:在想|考虑|犹豫|纠结)(?:要不要|是不是|有没有|能不能|会不会|想不想)|吧\s*$`, "u"),
  },
  ja: {
    is: R(String.raw`(?:どう|どうする|どうしたい|どうしたい気分|何|なに|なんで|どうして|(?<![あこそど])いつ|どこ|誰|だれ|どれ|どっち|どうしたの|何なの)\s*$`, "u"),
    not: R(String.raw`何でも|なんでも|いつも|どこでも|誰も|何も|どうせ|どうしても|どうでも|どうしよう|なんか`, "u"),
  },
  id: {
    is: R(String.raw`^(?:apa|apakah|kenapa|mengapa|gimana|bagaimana|kapan|di\s?mana|ke\s?mana|siapa|berapa|mau)(?![\p{L}\p{M}-])|(?<![\p{L}\p{M}-])kan\s*$`),
    not: R(String.raw`${B}(?:apa\s+aja|apa\s+saja|apa\s+pun|apapun|apa\s+adanya|apa-apa|siapa\s+aja|siapa\s+saja|siapa\s+pun|di\s?mana\s?pun|berapa\s?pun|gimana\s?pun|bagaimanapun|mana\s+mungkin|apalagi|kenapa-kenapa|gapapa|nggak\s+apa-apa|kenapa\s+ya|mau\s+gimana\s+lagi|mau\s+(?:nggak|gak|ga|tidak)\s+mau)${E}|^apa\s+yang[^,]*(?:wajar|normal|valid|penting|berat)`),
  },
};

// ── The person's own gender (their words about themselves) ─────────────────────────────────────────────
// Only where the language marks it in their words AND the reply must agree: fr es pt (adjectives after "I am"),
// ru (past tense, short adjectives), ar he (adjectives / present tense — and the reply's verbs to them), de (only
// nouns for people: Schülerin, die Einzige). zh ja id do not mark it — left out. Each pattern needs "I" (je / estoy
// / я / أنا / אני …) or a first-person verb, so "my friend is tired" never counts.
type G = { f: RegExp; m: RegExp; guard?: RegExp; fLine: string; mLine: string };
const fem = (ex: string, extra = "") => `THE PERSON WRITES ABOUT HERSELF IN THE FEMININE — every word about her agrees (${ex}); never a masculine form for her${extra}.`;
const masc = (ex: string, extra = "") => `THE PERSON WRITES ABOUT HIMSELF IN THE MASCULINE — every word about him agrees (${ex}); never a feminine form for him${extra}.`;

const FR_MOD = String.raw`(?:(?:pas|juste|trop|tellement|super|hyper|grave|vraiment|si|toute?|assez|complètement|un\s+peu|encore|plus|carrément|vachement|très)\s+){0,3}`;
const FR_BE = String.raw`(?:je\s+suis|j['’]suis|chuis|je\s+me\s+sens|je\s+me\s+sentais|j['’]étais)`;
const FR_F = "fatiguée|crevée|épuisée|vidée|stressée|perdue|paumée|seule|déçue|énervée|nulle|contente|prête|blessée|dégoûtée|saoulée|soûlée|larguée|bloquée|débordée|angoissée|conne|idiote|intelligente|inquiète|heureuse|jalouse|désolée|sûre|fâchée|découragée|déprimée";
const FR_M = "fatigué|crevé|épuisé|vidé|stressé|perdu|paumé|seul|déçu|énervé|nul|content|prêt|blessé|dégoûté|saoulé|soûlé|largué|bloqué|débordé|angoissé|con|idiot|intelligent|inquiet|heureux|jaloux|désolé|sûr|fâché|découragé|déprimé";

const ES_MOD = String.raw`(?:(?:no|muy|tan|re|súper|super|bien|bastante|un\s+poco|algo|demasiado|nada|toda|todo|como|medio|ya|todavía|aún)\s+){0,3}`;
const ES_BE = String.raw`(?:estoy|me\s+siento|me\s+sentí|me\s+sentía|ando|soy|quedé|me\s+quedé|me\s+he\s+quedado|sigo|yo\s+estaba)`;
const ES_F = "cansada|agotada|harta|preocupada|sola|nerviosa|enfadada|enojada|estresada|frustrada|rayada|decepcionada|perdida|tonta|agobiada|asustada|cabreada|quemada|bloqueada|lista|segura|tranquila|contenta|aliviada|dolida|herida|ansiosa|confundida|desanimada|deprimida|aburrida|molesta|celosa|rendida|reventada";
const ES_M = "cansado|agotado|harto|preocupado|nervioso|enfadado|enojado|estresado|frustrado|rayado|decepcionado|perdido|tonto|agobiado|asustado|cabreado|quemado|bloqueado|listo|seguro|tranquilo|contento|aliviado|dolido|herido|ansioso|confundido|desanimado|deprimido|aburrido|molesto|celoso|rendido|reventado";

const PT_MOD = String.raw`(?:(?:não|muito|tão|mó|super|bem|meio|toda|todo|nada|mt|mto|um\s+pouco|bastante|ainda|já|tipo)\s+){0,3}`;
const PT_BE = String.raw`(?:estou|tô|tou|me\s+sinto|me\s+senti|fiquei|sou|ando|eu\s+(?:tava|estava))`;
const PT_F = "cansada|exausta|sozinha|preocupada|estressada|stressada|chateada|irritada|nervosa|perdida|burra|morta|esgotada|frustrada|decepcionada|desiludida|magoada|ansiosa|péssima|aliviada|tranquila|esperta|confusa|arrasada|assustada";
const PT_M = "cansado|exausto|sozinho|preocupado|estressado|stressado|chateado|irritado|nervoso|perdido|burro|morto|esgotado|frustrado|decepcionado|desiludido|magoado|ansioso|péssimo|aliviado|tranquilo|esperto|confuso|arrasado|assustado";

const RU_INT = String.raw`(?:(?:такая|такой|очень|совсем|просто|слишком|ужасно|настолько|реально|вообще|ваще|же|ещё|еще)\s+)?`;
const RU_M_STOP = "футбол|стол|пол|зал|канал|сериал|материал|мол|вокзал|идеал|скандал|финал|журнал|персонал|сигнал|кол|бал|гол|угол|стул|посол|котёл|котел|осёл|осел|козёл|козел|орёл|орел|дятел|пепел";

const AR_F = "تعبانة|زعلانة|خايفة|عارفة|حاسّة|حاسة|متضايقة|مضايقة|مقهورة|مخنوقة|مبسوطة|متأكدة|قادرة|متوترة|محبطة|غلطانة|عايزة|عاوزة|متغاظة|متعصبة|فاهمة|وحيدة";
const AR_M = "تعبان|زعلان|خايف|عارف|حاسس|متضايق|مضايق|مقهور|مخنوق|مبسوط|متأكد|متأكدًا|متأكدا|قادر|متوتر|محبط|غلطان|عايز|عاوز|متغاظ|متعصب|فاهم|وحيد";
const AR_ANA = String.raw`${B}(?:أنا|انا)\s+(?:(?:كتير|كثير|جدًا|جدا|مرة|شوي|شوية|اوي|أوي|خالص|بجد)\s+)?(?:(?:مش|مو|لست|ما|مب)\s+)?`;

const HE_ANI = String.raw`${B}(?:ו|ש|כש|וכש)?אני\s+(?:(?:לא|ממש|כל\s+כך|פשוט|קצת|מאוד|כבר|עדיין|סתם|נורא|גם|די)\s+){0,2}`;
const HE_F = "מרגישה|עייפה|כועסת|יודעת|יכולה|צריכה|גמורה|בטוחה|מבינה|לומדת|חושבת|מצליחה|זוכרת|עצובה|חכמה|חשובה|מתוסכלת|לחוצה|מבואסת|שבורה|פגועה|מסוגלת|אוהבת";
const HE_M = "מרגיש|עייף|כועס|יודע|יכול|צריך|גמור|בטוח|מבין|לומד|חושב|מצליח|זוכר|עצוב|חכם|חשוב|מתוסכל|לחוץ|מבואס|שבור|פגוע|מסוגל|אוהב";
// a sentence that starts with the word (the "I" dropped) — only words with no impersonal use ("צריך לנסות",
// "יכול להיות", "מרגיש לי ש…" are impersonal masculine), and never "יודעת מה" ("you know what").
const HE_START_F = String.raw`^\s*(?:(?:ממש|פשוט)\s+)?(?:מרגישה|עייפה|כועסת|לחוצה|מבואסת|שבורה|גמורה|עצובה|מתוסכלת)${E}|^\s*לא\s+(?:יודעת|מצליחה|יכולה|זוכרת)${E}`;
const HE_START_M = String.raw`^\s*(?:(?:ממש|פשוט)\s+)?(?:מרגיש(?!\s+לי${E})|עייף|כועס|לחוץ|מבואס|שבור|גמור|עצוב|מתוסכל)${E}|^\s*לא\s+(?:יודע|מצליח|יכול|זוכר)${E}`;

const DE_MOD = String.raw`(?:(?:halt|einfach|so|echt|wohl|nur|nicht|eben|auch|bloß|doch|immer|wieder|ja|total|voll)\s+){0,3}`;
const DE_BE = String.raw`(?:ich\s+bin|bin\s+ich|ich\s+als|ich\s+war)`;

export const S3_GENDER: Readonly<Record<string, G>> = {
  fr: {
    f: R(`${B}${FR_BE}\\s+${FR_MOD}(?:${FR_F})${E}|${B}je\\s+me\\s+suis\\s+sentie\\s+${FR_MOD}\\p{L}+|${B}(?:je\\s+suis|chuis|j['’]suis)\\s+(?:allée|rentrée|tombée|restée|partie|sortie|arrivée|venue)${E}|${B}ça\\s+m['’]a\\s+(?:vraiment\\s+|beaucoup\\s+)?aidée${E}`),
    m: R(`${B}${FR_BE}\\s+${FR_MOD}(?:${FR_M})${E}|${B}je\\s+me\\s+suis\\s+senti\\s+${FR_MOD}\\p{L}+|${B}(?:je\\s+suis|chuis|j['’]suis)\\s+(?:allé|rentré|tombé|resté|parti|sorti|arrivé|venu)${E}`),
    fLine: fem("tu es épuisée, tu n'es pas seule, ne sois pas si dure avec toi-même, ça t'a aidée", ", and never a slash form like seul(e)"),
    mLine: masc("tu es épuisé, tu n'es pas seul, ne sois pas si dur avec toi-même"),
  },
  es: {
    f: R(`${B}${ES_BE}\\s+${ES_MOD}(?:${ES_F})${E}|${B}soy\\s+una\\s+(?:tonta|idiota|inútil|fracasada|estúpida|egoísta|mala\\s+amiga)${E}`),
    m: R(`${B}${ES_BE}\\s+${ES_MOD}(?:${ES_M})${E}|${B}(?:me\\s+siento|me\\s+sentía|me\\s+quedé|estoy\\s+(?:muy|tan|super|súper))\\s+solo${E}|${B}soy\\s+un\\s+(?:tonto|idiota|inútil|fracasado|estúpido|egoísta|mal\\s+amigo)${E}`),
    fLine: fem("estás agotada, no estás sola, tranquila, no seas tan dura contigo misma", " (never tranquilo / solo / cansado for her), and never a slash form like solo/a"),
    mLine: masc("estás agotado, no estás solo, tranquilo, no seas tan duro contigo mismo"),
  },
  pt: {
    f: R(`${B}${PT_BE}\\s+${PT_MOD}(?:${PT_F})${E}|${B}(?:obrigada|sou\\s+uma\\s+(?:idiota|burra|fracassada|inútil))${E}`),
    m: R(`${B}${PT_BE}\\s+${PT_MOD}(?:${PT_M})${E}|${B}sou\\s+um\\s+(?:idiota|burro|fracassado|inútil)${E}`),
    fLine: fem("você está cansada, você não está sozinha, fica tranquila, pega leve com você mesma", ", and never a slash form like sozinho(a)"),
    mLine: masc("você está cansado, você não está sozinho, fica tranquilo"),
  },
  ru: {
    f: R(`${B}я(?:\\s+\\p{L}+){0,2}?\\s+(?:не\\s+)?\\p{L}{2,}ла(?:сь)?${E}|${B}я(?:\\s+\\p{L}+){0,3}?\\s+(?:не\\s+)?(?:рада|готова|уверена|одна|должна|зла|права|нужна|важна|виновата|сама|счастлива|свободна|согласна|способна)${E}|${B}я\\s+${RU_INT}(?:тупая|глупая|уставшая|злая|обиженная|одинокая|никчёмная|никчемная|бесполезная|некрасивая|толстая|плохая|ужасная|такая)${E}`),
    m: R(`${B}я(?:\\s+\\p{L}+){0,2}?\\s+(?:не\\s+)?(?!(?:${RU_M_STOP})${E})\\p{L}{2,}л(?:ся)?${E}|${B}я(?:\\s+\\p{L}+){0,3}?\\s+(?:не\\s+)?(?:рад|готов|уверен|один${E}(?!\\s+раз)|должен|зол|прав|нужен|важен|виноват|сам|счастлив|свободен|согласен|способен)${E}|${B}я\\s+${RU_INT}(?:тупой|глупый|уставший|злой|обиженный|одинокий|никчёмный|никчемный|бесполезный|некрасивый|толстый|плохой|ужасный|такой)${E}`),
    fLine: fem("ты устала, ты не одна, ты сделала всё, что могла, не будь к себе так строга, ты сама", ", and never a slash form like устал(а)"),
    mLine: masc("ты устал, ты не один, ты сделал всё, что мог, ты сам"),
  },
  ar: {
    f: R(`${AR_ANA}(?:${AR_F})${E}|^\\s*(?:مش|مو)\\s+(?:عارفة|قادرة|فاهمة)${E}`, "u"),
    m: R(`${AR_ANA}(?:${AR_M})${E}|^\\s*(?:مش|مو)\\s+(?:عارف|قادر|فاهم)${E}`, "u"),
    fLine: "THE PERSON WRITES ABOUT HERSELF IN THE FEMININE — everything said TO her is feminine, all through the reply (إنتي، تحسّين / بتحسي، حاولي، لا تقلقي، تعبانة); never a masculine verb, imperative or adjective for her, and never switch inside one reply.",
    mLine: "THE PERSON WRITES ABOUT HIMSELF IN THE MASCULINE — everything said TO him is masculine, all through the reply (إنت، تحسّ / بتحس، حاول، لا تقلق، تعبان); never a feminine form for him, and never switch inside one reply.",
  },
  he: {
    f: R(`${HE_ANI}(?:${HE_F})${E}|${HE_START_F}`, "u"),
    m: R(`${HE_ANI}(?:${HE_M})${E}|${HE_START_M}`, "u"),
    fLine: "THE PERSON WRITES ABOUT HERSELF IN THE FEMININE — everything said TO her is feminine, all through the reply (את לא לבד, את מרגישה, תנסי, אל תדאגי, בואי נ…); never a masculine form for her and never switch inside one reply. For yourself keep neutral forms (הבנתי, אני פה).",
    mLine: "THE PERSON WRITES ABOUT HIMSELF IN THE MASCULINE — everything said TO him is masculine, all through the reply (אתה לא לבד, אתה מרגיש, תנסה, אל תדאג); never a feminine form for him and never switch inside one reply. For yourself keep neutral forms (הבנתי, אני פה).",
  },
  // German shows it only in nouns for people (ich bin Schülerin / die Einzige) — adjectives never change.
  de: {
    f: R(`${B}${DE_BE}\\s+${DE_MOD}(?:(?:eine\\s+|keine\\s+)?(?:schülerin|studentin|tochter|versagerin|idiotin|loserin|frau|mädchen|lehrerin|mutter|schwester|azubine)|die\\s+(?:einzige|letzte|dumme|blöde))${E}|${B}wir\\s+sind\\s+(?:seit\\s+[^.!?]{1,20}\\s+)?(?:beste\\s+)?freundinnen${E}`),
    m: R(`${B}${DE_BE}\\s+${DE_MOD}(?:(?:ein\\s+|kein\\s+)?(?:schüler|student|sohn|versager|idiot|loser|mann|junge|bruder|vater|lehrer|azubi)|der\\s+(?:einzige|letzte|dumme|blöde|schlauste))${E}`),
    fLine: "THE PERSON IS A WOMAN (her own words: Schülerin, die Einzige …) — where a word for her shows gender, use the feminine (du bist nicht die Einzige, keine Versagerin) or neutral wording (damit bist du nicht allein, du hast nicht versagt); never der Einzige / Versager for her, and no gender stars.",
    mLine: "THE PERSON IS A MAN (his own words: Schüler, der Einzige …) — where a word for him shows gender, use the masculine (du bist nicht der Einzige, kein Versager) or neutral wording.",
  },
};

// ── Our own slip to the FORMAL "you" (the reverse of stage 2): in these languages the warm form is the default,
// so a reply in vous / usted / Sie / вы / 您 / Anda when the person never wrote one is the mistake. `re` = the
// clear signs of it in OUR reply (not a plural "vous deux" / "вы с ней"); `user` = any formal form in THEIR words
// (then mirroring is right and nothing is said). ──
export const S3_INTIMATE: Readonly<Record<string, { re: RegExp; fix: string; user: RegExp }>> = {
  fr: {
    re: lst(["dites-moi", "racontez-moi", "écrivez-moi", "n['’]hésitez", "prenez soin", "sentez-vous", "pouvez-vous", "voulez-vous", "êtes-vous", "avez-vous", "vous-même"]),
    user: lst(["vous", "votre", "vos"]),
    fix: "vous (dites-moi / n'hésitez pas / prenez soin de vous) — that was a mistake; this reply uses tu only (tu / toi / ton / dis-moi / prends soin de toi)",
  },
  es: {
    re: lst(["usted", "cuénteme", "dígame", "escríbame", "no se preocupe", "cuídese", "no dude", "le entiendo", "le comprendo", "tranquilícese"]),
    user: lst(["usted", "cuénteme", "dígame", "escríbame", "no se preocupe", "cuídese", "no dude", "le entiendo", "le comprendo", "tranquilícese"]),
    fix: "usted (cuénteme / no se preocupe / cuídese) — that was a mistake; this reply uses tú (cuéntame / no te preocupes / cuídate), or vos if they write vos",
  },
  de: {
    // case-sensitive: lower-case "sie" is "she / they"
    re: R(String.raw`${B}(?:[Ee]rzählen|[Ss]chreiben|[Vv]ersuchen|[Pp]robieren|[Kk]önnen|[Hh]aben|[Ss]ind|[Mm]öchten|[Zz]ögern)\s+Sie${E}|${B}(?:[Mm]achen|[Mm]elden)\s+Sie\s+sich${E}|${B}Ihnen${E}`, "u"),
    user: R(String.raw`(?<![.!?:]\s*)(?<!^\s*)${B}(?:Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)${E}|${B}Ihnen${E}`, "u"),
    fix: "Sie (erzählen Sie / Ihnen) — that was a mistake; this reply uses du only (du / dir / dich / erzähl), in lower case",
  },
  ru: {
    re: lst(["расскажите", "напишите", "попробуйте", "не переживайте", "не волнуйтесь", "держитесь", "отдохните", "скажите", "поделитесь", "берегите себя"]),
    user: lst(["вы", "вас", "вам", "вами", "ваш\\p{L}*"]),
    fix: "вы (расскажите / попробуйте / не переживайте) — that was a mistake; this reply uses ты only (ты / тебе / твой / расскажи / попробуй / не переживай)",
  },
  zh: { re: /您/u, user: /您/u, fix: "您 — that was a mistake; this reply uses 你 only" },
  id: {
    re: R(`${B}Anda${E}`, "u"),
    user: lst(["anda"]),
    fix: "Anda / saya — that was a mistake; this reply uses aku + kamu (aku / kamu / -mu), in light everyday words",
  },
};

/** Only Chinese 您→你 is safe to change in the text itself (no agreement chain). Everything else is named in the
 * final check instead (the verb, imperative and pronouns all change together). */
export const S3_PRONOUN_FIX: Readonly<Record<string, readonly [RegExp, string][]>> = {
  zh: [[/您/gu, "你"]],
};

// ── Mood: everyday ways people say it with no feeling word (general stems — NOT the test-chat lines) ─────
export const S3_MOOD: Readonly<Record<string, RegExp>> = {
  fr: stems(["m['’]a même pas souhaité", "même pas souhaité", "même pas un message", "m['’]a laissée? en vue?", "j['’]ai (?:même )?pas fini la moitié", "je n['’]ai (?:même )?pas fini la moitié", "j['’]arrive pas à (?:me concentrer|dormir)", "je n['’]arrive pas à (?:me concentrer|dormir)", "j['’]arrive à rien", "j['’]ai rien retenu", "j['’]en peux plus", "je n['’]en peux plus", "j['’]ai pas dormi", "je n['’]ai pas dormi", "j['’]ai pas fermé l['’]œil", "la tête sous l['’]eau", "tout le monde est (?:en avance|devant)", "personne en a rien à faire", "tout le monde s['’]en fout", "(?:il|elle) me répond plus", "je suis à la ramasse", "ça sert à rien", "j['’]ai même plus envie"]),
  es: stems(["ni me felicit", "ni me escribi", "ni un mensaje", "me dej[óo] en visto", "pasa de m[íi]", "no llevo ni la mitad", "no me da tiempo", "no me entra nada", "no me (?:puedo )?concentr", "no me acuerdo de nada", "se me olvida todo", "no puedo m[áa]s", "estoy hasta arriba", "no he dormido", "no dorm[íi] nada", "todos van (?:por delante|adelantados)", "a nadie le importo", "no le importo a nadie", "no doy una", "ni ganas de"]),
  de: stems(["nicht mal gratuliert", "nicht mal geschrieben", "nicht mal (?:ne|eine) nachricht", "auf gelesen gelassen", "liest und antwortet nicht", "nicht mal die hälfte", "komm(?:e)? nicht hinterher", "krieg(?:e)? nichts in den kopf", "kann mich nicht konzentrieren", "nichts behalten", "weiß nichts mehr", "kann nicht mehr", "kaum geschlafen", "nicht geschlafen", "alle sind (?:schon )?weiter", "alle anderen sind schon", "(?:ist|bin) (?:eh )?allen egal", "meldet sich nicht", "null bock", "bin am ende", "alles zu viel", "wächst mir über den kopf"]),
  pt: stems(["nem me deu parab[ée]ns", "nem mandou mensagem", "nem uma mensagem", "me deixou no v[áa]cuo", "visualizou e não respondeu", "não (?:fiz|estudei) nem (?:a )?metade", "não consigo (?:focar|me concentrar|concentrar)", "não entra nada na cabe[çc]a", "não (?:me )?lembro de nada", "não aguento mais", "não dormi nada", "virei a noite", "todo mundo t[áa] na minha frente", "toda a gente está à minha frente", "ningu[ée]m liga", "ningu[ée]m se importa", "(?:t[ôo]|estou) de saco cheio", "t[ôo] mort[oa]", "não dou conta", "nem t[ôo] com vontade", "nem quero falar"]),
  ru: stems(["даже не поздравил(?:а)?", "даже не написал(?:а)?", "прочитал(?:а)? и не ответил(?:а)?", "игнорит", "и половины не", "даже половину не", "ничего не успеваю", "не могу сосредоточиться", "голова не варит", "ничего не запомнил(?:а)?", "ничего не помню", "больше не могу", "сил нет", "не спал(?:а)? всю ночь", "почти не спал(?:а)?", "все меня обогнали", "все уже впереди меня", "всем пофиг", "никому нет дела", "у меня завал", "мне не до", "даже говорить не хочется", "видеть никого не хочу", "опять ничего не получается"]),
  ar: join([
    /ما\s*(?:عيّد|عيد|عايد)(?:ني|تني|تنيش|نيش)|ما\s*قال(?:ت)?ليش\s+كل\s+سنة/u,
    /(?:ولا\s+حتى|حتى\s+ما)\s+(?:باركلي|باركتلي|هنّاني|هنتني)/u,
    /(?:ما|لسه\s+ما|لسا\s+ما)\s*خلّ?صت(?:ش)?\s+(?:نص|نصف)/u,
    /(?:مش|ما)\s+(?:قادر|قادرة|عم\s+بقدر)\s+(?:أركز|اركز)/u,
    /(?:سهرت|ذاكرت|درست)\s+(?:ل|لحد|لغاية|إلى|حتى)\s*(?:الساعة\s*)?[0-9٠-٩]/u,
    /ما\s*نمت|ما\s*نمتش|مش\s+عارف(?:ة)?\s+أنام/u,
    /(?:كل\s+شوية|كل\s+شوي|كل\s+يوم)\s+(?:يسألوا|بيسألوا|يسألوني|بيسألوني)/u,
    /(?:الكل|كلهم|كل\s+اللي)\s+(?:سابقيني|قدامي|أحسن\s+مني|احسن\s+مني)/u,
    /(?:مش|ما)\s+(?:فاكر|فاكرة|متذكر|متذكرة|ذاكر)\s+(?:أي|اي)\s+(?:حاجة|شي)/u,
    /(?:ما\s+عاد|مش)\s+(?:بدي|عايز|عايزة|أبي|ابغى)\s+(?:أحكي|احكي|أكلم|اكلم)/u,
    /نزّ?لت\s+(?:ستوري|ستوريز|صور)\s+مع/u,
    /(?:زهقت|مليت|طفشت|طفشان|قرفت|تعبت\s+من|مش\s+طايق|ما\s+عاد\s+فيني)/u,
    /(?:فوق\s+راسي|على\s+راسي)\s+(?:شغل|مذاكرة|دراسة|امتحانات)/u,
    /(?:مش|مو)\s+(?:مهم|مهمة)\s+(?:ل(?:أي|اي)\s+حد|لحدا|لحد|لأحد)/u,
    /(?:ولا\s+حد|ما\s+حدا|محدش)\s+(?:سأل|بيسأل|حاسس\s+بيا)/u,
  ], "u"),
  he: join([
    /אפילו\s+לא\s+(?:איחל|איחלה|כתב|כתבה|בירך|בירכה)/u,
    /לא\s+(?:סיימתי|גמרתי)\s+(?:אפילו\s+)?חצי/u,
    /לא\s+(?:מצליח|מצליחה)\s+להתרכז/u,
    /למדתי\s+(?:עד|כל\s+ה)/u,
    /(?:לא\s+ישנתי|לא\s+נרדמתי|ישנתי\s+שעתיים)/u,
    /(?:לא\s+מפסיקים|כל\s+הזמן)\s+(?:לשאול|שואלים)/u,
    /(?:כולם|כל\s+הכיתה)\s+(?:הרבה\s+)?(?:יותר\s+)?(?:מתקדמים|לפניי|יותר\s+טובים)/u,
    /לא\s+(?:זוכר|זוכרת)\s+(?:כלום|שום\s+דבר)/u,
    /אין\s+לי\s+(?:כוח|חשק)/u,
    /(?:לא\s+)?בא\s+לי\s+(?:לדבר|לבכות|להיעלם)/u,
    /נמאס\s+לי|די\s+כבר|אני\s+על\s+הפנים|הכל\s+נופל\s+עליי/u,
    /(?:מבאס|באסה)/u,
    /(?:העלתה|העלה)\s+(?:סטורי|סטוריז|תמונות)\s+עם/u,
    /לא\s+(?:כזה|כזאת)\s+(?:חשוב|חשובה)\s+ל/u,
    /אף\s+אחד\s+לא\s+(?:שאל|זוכר|שם\s+לב|מתעניין)/u,
  ], "u"),
  zh: join([
    /连(?:句|个)?生日快乐都(?:没|不)/u,
    /(?:一半|一大半)都没(?:复习|看|学)完/u, /还不到一半/u,
    /(?:集中不了|没法集中|静不下心|看不进去|学不进去)/u,
    /(?:学|熬)到(?:凌晨)?[0-9一二三四五两]+点/u,
    /(?:熬夜|通宵|一夜没睡|没怎么睡)/u,
    /(?:啥|什么)(?:也|都)没记住/u,
    /(?:都比我|比我强|比我快|甩我)/u,
    /(?:天天|老是|一直|总是)(?:问|催)(?:我)?(?:成绩|分数|考得)/u,
    /不想理(?:她|他)|不想(?:跟|和)(?:她|他)说话/u,
    /(?:心累|累死了|受不了了|顶不住|扛不住|撑不住)/u,
    /(?:破防|emo了|摆烂|躺平|卷不动)/iu,
    /(?:烦死了|气死了|无语)/u,
    /(?:对谁都不重要|没人在乎|没人在意|没人记得)/u,
    /(?:已读不回|不回我消息|把我当空气)/u,
    /(?:跟别人|和别人)(?:一起)?(?:发|晒)了?(?:朋友圈|合照|动态)/u,
  ]),
  ja: join([
    /おめでとう(?:すら|も|の一言も)(?:言われ|言って(?:くれ|もらえ))な/u,
    /(?:LINE|ライン|連絡)(?:も|すら)(?:ない|なかった|来ない|来なかった)/iu,
    /半分も(?:終わって|進んで|できて)ない/u,
    /(?:頭に入らない|集中できない|手につかない)/u,
    /[0-9０-９一二三四五]時まで(?:勉強|やっ|起き)/u,
    /(?:寝てない|寝れてない|眠れてない|徹夜)/u,
    /(?:何も|なんも)覚えてない/u,
    /(?:みんな|周り)(?:もう|めっちゃ)?(?:先に進んで|できて|進んで)/u,
    /(?:親|母|父|お母さん|お父さん)が(?:ずっと|毎日|しつこく)/u,
    /(?:話したくない|話す気(?:にも)?ならない|顔も見たくない)/u,
    /(?:既読スルー|既読無視|未読無視)/u,
    /(?:もう無理|やる気(?:が)?出ない|どうでもいい|限界)/u,
    /(?:しんどい|疲れた|だるい)/u,
    /(?:ムカつく|イライラ|腹立つ)/u,
    /(?:誰にとっても|誰からも)(?:大事|必要)じゃない/u,
  ]),
  id: join([
    /(?:bahkan\s+)?(?:gak|ga|nggak|enggak|tidak)\s+(?:ngucapin|ucapin|ngucap|ngasih\s+ucapan)/iu,
    /(?:belum|blm)\s+(?:kelar|selesai|beres)\s+(?:se)?(?:tengah|setengahnya)/iu,
    /(?:gak|ga|nggak|enggak)\s+bisa\s+fokus/iu,
    /(?:begadang|belajar)\s+(?:sampe|sampai)\s+jam\s*\d/iu,
    /(?:gak|ga|nggak)\s+(?:inget|ingat)\s+apa-?apa|gak\s+ada\s+yang\s+nyantol/iu,
    /(?:semua|yang\s+lain|anak-?anak)\s+(?:udah|sudah)\s+(?:jauh|duluan|di\s+depan)/iu,
    /(?:ortu|orang\s?tua|mama|papa|nyokap|bokap)\s+(?:nanya|nanyain|tanya)\s+(?:nilai|ranking)/iu,
    /(?:males|malas|ogah)\s+(?:ngomong|ngobrol|chat|bales)\s+(?:sama|ama)\s+dia/iu,
    /(?:udah|sudah)\s+(?:gak|ga|nggak)\s+kuat|(?:gak|ga)\s+sanggup\s+lagi/iu,
    /(?<![\p{L}])(?:capek|cape|pusing|mager|overthinking|burnout)(?![\p{L}])/iu,
    /(?<![\p{L}])(?:kesel|nyesek|bete|sebel|gondok)(?![\p{L}])/iu,
    /(?:dicuekin|dikacangin|di-?read\s+doang|cuma\s+di-?read)/iu,
    /(?:gak|ga|nggak)\s+(?:sepenting|penting)\s+(?:itu\s+)?(?:buat|bagi)\s+(?:siapa-?siapa|siapa\s+pun)/iu,
    /(?:upload|posting|bikin)\s+(?:story|sg|snapgram)\s+(?:bareng|sama)/iu,
    /(?<![\p{L}])bodo\s+amat(?![\p{L}])|(?<![\p{L}])terserah\s+deh(?![\p{L}])/iu,
  ]),
};

// ── Verb forms for the default "you" (address line, round 2 only) — keyed by the level name in addressLevel ──
export const S3_VERB_HINT: Readonly<Record<string, string>> = {
  "tu": "French with tu: dis-moi, raconte, prends soin de toi, tu peux, tu veux, ton / ta / tes — never the vous forms dites-moi, prenez, vous pouvez, votre",
  "tú": "Spanish with tú: cuéntame, dime, cuídate, no te preocupes, puedes, quieres, te / tu — never the usted forms cuénteme, dígame, cuídese, no se preocupe, le / su (if they write vos: contame, tenés, podés — never mix vos and tú)",
  "du": "German with du, in lower case: erzähl, schreib, mach dir, kannst du, dich / dir / dein — never Sie / Ihnen / Ihr or 'erzählen Sie', and never a capitalised Du / Dich / Dein",
  "ты": "Russian with ты: расскажи, напиши, попробуй, не переживай, можешь, хочешь, тебе / твой — never the вы forms расскажите, попробуйте, не переживайте, можете, вам / ваш",
  "kamu": "Indonesian: aku + kamu (-mu) in light everyday words (nggak, udah, banget, gimana) — never Anda or saya, and not the formal tidak / sangat / tersebut",
  "你": "Chinese: 你 all through — never 您 or 亲",
};
