// src/lib/imotara/checkInEmailStrings.ts
// #184 (owner, 5 Dec 2026): "Or remind me by email" inside the check-in invite (website first).
//
// Same formality and voice as checkInInviteStrings.ts (Hindi आप, Bengali আপনি, French vous,
// German du, …; Imotara feminine in Hindi / Urdu / Punjabi).
// ⛔ No "AI" and no provider names. "It never shows what you wrote" is a promise the email
//    keeps (lib/checkinEmail/content.ts).

export type EmailInviteStrings = {
    /** Extra chip next to the reminder times. */
    btn: string;
    /** The yes button when email is the only way (browser cannot show notifications). */
    yes: string;
    /** What the yes means, shown when email is the only way. */
    sub: string;
    done: string;
};

export const EMAIL_INVITE: Record<string, EmailInviteStrings> = {
    en: {
        btn: "Or remind me by email",
        yes: "Yes, email me",
        sub: "One short email tomorrow. It never shows what you wrote, and you can stop it any time.",
        done: "Done. I'll email you tomorrow.",
    },
    hi: {
        btn: "या ईमेल से याद दिलाएँ",
        yes: "हाँ, ईमेल करें",
        sub: "कल एक छोटा-सा ईमेल। इसमें आपकी लिखी बात कभी नहीं दिखेगी, और आप इसे कभी भी बंद कर सकते हैं।",
        done: "ठीक है। मैं कल आपको ईमेल करूँगी।",
    },
    bn: {
        btn: "অথবা ইমেলে মনে করিয়ে দিন",
        yes: "হ্যাঁ, ইমেল করুন",
        sub: "কাল একটা ছোট্ট ইমেল। এতে আপনার লেখা কখনও দেখা যাবে না, আর আপনি যেকোনো সময় এটা বন্ধ করতে পারেন।",
        done: "ঠিক আছে। কাল আমি আপনাকে ইমেল করব।",
    },
    mr: {
        btn: "किंवा ईमेलने आठवण करून द्या",
        yes: "हो, ईमेल करा",
        sub: "उद्या एक छोटासा ईमेल. त्यात तुम्ही लिहिलेले कधीच दिसणार नाही, आणि तुम्ही तो कधीही बंद करू शकता.",
        done: "ठीक आहे. मी उद्या तुम्हाला ईमेल करेन.",
    },
    ta: {
        btn: "அல்லது மின்னஞ்சலில் நினைவூட்டுங்கள்",
        yes: "ஆம், மின்னஞ்சல் அனுப்புங்கள்",
        sub: "நாளை ஒரு சிறிய மின்னஞ்சல். நீங்கள் எழுதியது அதில் ஒருபோதும் தெரியாது, எப்போது வேண்டுமானாலும் நிறுத்தலாம்.",
        done: "சரி. நாளை உங்களுக்கு மின்னஞ்சல் அனுப்புகிறேன்.",
    },
    te: {
        btn: "లేదా ఈమెయిల్ ద్వారా గుర్తుచేయండి",
        yes: "అవును, ఈమెయిల్ పంపండి",
        sub: "రేపు ఒక చిన్న ఈమెయిల్. మీరు రాసినది అందులో ఎప్పుడూ కనిపించదు, మీరు ఎప్పుడైనా దాన్ని ఆపవచ్చు.",
        done: "సరే. రేపు మీకు ఈమెయిల్ పంపుతాను.",
    },
    gu: {
        btn: "અથવા ઈમેલથી યાદ અપાવો",
        yes: "હા, ઈમેલ કરો",
        sub: "કાલે એક નાનો ઈમેલ. તેમાં તમે લખેલું ક્યારેય દેખાશે નહીં, અને તમે તેને ગમે ત્યારે બંધ કરી શકો છો.",
        done: "ઠીક છે. હું કાલે તમને ઈમેલ કરીશ.",
    },
    kn: {
        btn: "ಅಥವಾ ಇಮೇಲ್ ಮೂಲಕ ನೆನಪಿಸಿ",
        yes: "ಹೌದು, ಇಮೇಲ್ ಮಾಡಿ",
        sub: "ನಾಳೆ ಒಂದು ಚಿಕ್ಕ ಇಮೇಲ್. ನೀವು ಬರೆದದ್ದು ಅದರಲ್ಲಿ ಎಂದಿಗೂ ಕಾಣಿಸುವುದಿಲ್ಲ, ಮತ್ತು ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ಅದನ್ನು ನಿಲ್ಲಿಸಬಹುದು.",
        done: "ಸರಿ. ನಾಳೆ ನಿಮಗೆ ಇಮೇಲ್ ಮಾಡುತ್ತೇನೆ.",
    },
    ml: {
        btn: "അല്ലെങ്കിൽ ഇമെയിലിൽ ഓർമ്മിപ്പിക്കൂ",
        yes: "ശരി, ഇമെയിൽ അയയ്ക്കൂ",
        sub: "നാളെ ഒരു ചെറിയ ഇമെയിൽ. നിങ്ങൾ എഴുതിയത് അതിൽ ഒരിക്കലും കാണില്ല, എപ്പോൾ വേണമെങ്കിലും നിർത്താം.",
        done: "ശരി. നാളെ ഞാൻ നിങ്ങൾക്ക് ഇമെയിൽ അയയ്ക്കാം.",
    },
    pa: {
        btn: "ਜਾਂ ਈਮੇਲ ਰਾਹੀਂ ਯਾਦ ਕਰਾਓ",
        yes: "ਹਾਂ, ਈਮੇਲ ਕਰੋ",
        sub: "ਕੱਲ੍ਹ ਇੱਕ ਛੋਟੀ ਜਿਹੀ ਈਮੇਲ। ਇਸ ਵਿੱਚ ਤੁਹਾਡਾ ਲਿਖਿਆ ਕਦੇ ਨਹੀਂ ਦਿਖੇਗਾ, ਅਤੇ ਤੁਸੀਂ ਇਸਨੂੰ ਕਦੇ ਵੀ ਬੰਦ ਕਰ ਸਕਦੇ ਹੋ।",
        done: "ਠੀਕ ਹੈ। ਮੈਂ ਕੱਲ੍ਹ ਤੁਹਾਨੂੰ ਈਮੇਲ ਕਰਾਂਗੀ।",
    },
    or: {
        btn: "କିମ୍ବା ଇମେଲରେ ମନେ ପକାଇ ଦିଅନ୍ତୁ",
        yes: "ହଁ, ଇମେଲ କରନ୍ତୁ",
        sub: "କାଲି ଏକ ଛୋଟ ଇମେଲ। ଏଥିରେ ଆପଣ ଲେଖିଥିବା କଥା କେବେ ଦେଖାଯିବ ନାହିଁ, ଏବଂ ଆପଣ ଯେକୌଣସି ସମୟରେ ଏହାକୁ ବନ୍ଦ କରିପାରିବେ।",
        done: "ଠିକ ଅଛି। କାଲି ମୁଁ ଆପଣଙ୍କୁ ଇମେଲ କରିବି।",
    },
    ur: {
        btn: "یا ای میل سے یاد دلائیں",
        yes: "ہاں، ای میل کریں",
        sub: "کل ایک مختصر سی ای میل۔ اس میں آپ کی لکھی ہوئی بات کبھی نظر نہیں آئے گی، اور آپ اسے کبھی بھی بند کر سکتے ہیں۔",
        done: "ٹھیک ہے۔ میں کل آپ کو ای میل کروں گی۔",
    },
    ar: {
        btn: "أو ذكّرني بالبريد الإلكتروني",
        yes: "نعم، راسلني",
        sub: "رسالة قصيرة واحدة غدًا. لن يظهر فيها أبدًا ما كتبته، ويمكنك إيقافها في أي وقت.",
        done: "حسنًا. سأراسلك غدًا.",
    },
    ru: {
        btn: "Или напомнить по почте",
        yes: "Да, напишите мне",
        sub: "Одно короткое письмо завтра. В нём никогда не видно, что вы написали, и его можно отключить в любой момент.",
        done: "Хорошо. Завтра я вам напишу.",
    },
    zh: {
        btn: "或者用邮件提醒我",
        yes: "好，发邮件给我",
        sub: "明天发一封简短的邮件。邮件里绝不会显示你写过的内容，你也可以随时停止。",
        done: "好的，明天我会给你发邮件。",
    },
    ja: {
        btn: "またはメールでお知らせ",
        yes: "はい、メールで",
        sub: "明日、短いメールを1通お送りします。書いた内容が表示されることはなく、いつでも停止できます。",
        done: "わかりました。明日メールをお送りしますね。",
    },
    es: {
        btn: "O recuérdamelo por correo",
        yes: "Sí, escríbeme",
        sub: "Un correo breve mañana. Nunca muestra lo que escribiste y puedes desactivarlo cuando quieras.",
        done: "Listo. Mañana te escribo.",
    },
    fr: {
        btn: "Ou me le rappeler par e-mail",
        yes: "Oui, par e-mail",
        sub: "Un court e-mail demain. Il n'affiche jamais ce que vous avez écrit, et vous pouvez l'arrêter à tout moment.",
        done: "C'est noté. Je vous écrirai demain.",
    },
    de: {
        btn: "Oder per E-Mail erinnern",
        yes: "Ja, per E-Mail",
        sub: "Eine kurze E-Mail morgen. Sie zeigt nie, was du geschrieben hast, und du kannst sie jederzeit abbestellen.",
        done: "Gut. Ich schreibe dir morgen.",
    },
    pt: {
        btn: "Ou me lembre por e-mail",
        yes: "Sim, me mande um e-mail",
        sub: "Um e-mail curto amanhã. Ele nunca mostra o que você escreveu, e você pode cancelar quando quiser.",
        done: "Combinado. Amanhã eu te escrevo.",
    },
    id: {
        btn: "Atau ingatkan lewat email",
        yes: "Ya, kirim email",
        sub: "Satu email singkat besok. Tidak pernah menampilkan apa yang kamu tulis, dan kamu bisa menghentikannya kapan saja.",
        done: "Oke. Besok aku kirim email ke kamu.",
    },
    he: {
        btn: "או להזכיר לי במייל",
        yes: "כן, במייל",
        sub: "מייל קצר אחד מחר. הוא אף פעם לא מציג את מה שכתבת, ואפשר להפסיק אותו בכל עת.",
        done: "בסדר. אשלח לך מייל מחר.",
    },
};

export function getEmailInviteStrings(lang?: string | null): EmailInviteStrings {
    const base = (lang ?? "").split(/[-_]/)[0].toLowerCase();
    return EMAIL_INVITE[base] ?? EMAIL_INVITE.en;
}

/** Ask the server whether this signed-in person can be offered the email (and hasn't been already). */
// Asked once per page load: the chat page checks after every reply, and the answer only changes
// when the person says yes (after which the invite is retired anyway).
let offerableCache: Promise<boolean> | null = null;
export function emailInviteOfferable(): Promise<boolean> {
    if (!offerableCache) offerableCache = askOfferable();
    return offerableCache;
}

async function askOfferable(): Promise<boolean> {
    try {
        const r = await fetch("/api/checkin-email", { credentials: "include" });
        if (!r.ok) return false;
        const j = (await r.json()) as { available?: boolean; consented?: boolean; sent?: boolean; stopped?: boolean };
        return !!j.available && !j.consented && !j.sent && !j.stopped;
    } catch {
        return false;
    }
}

/** Record the yes. Returns "ok", "age" (under 18), or "failed". */
export async function saveEmailConsent(source: "invite" | "settings", lang: string | undefined, ageRange: string | undefined): Promise<"ok" | "age" | "failed"> {
    try {
        const r = await fetch("/api/checkin-email", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source, lang, ageRange }),
        });
        if (r.ok) return "ok";
        if (r.status === 403) {
            const j = (await r.json().catch(() => ({}))) as { error?: string };
            if (j.error === "age") return "age";
        }
        return "failed";
    } catch {
        return "failed";
    }
}
