// #334 TV (owner 26 Dec 2026, option A): the only new words on the TV screen. "Today's sky" reuses the
// chart legend's translated title; everything else comes from the Your stars strings.
import { chartLegend } from "@/lib/astro/chartLegend";

const SCAN: Record<string, [string, string]> = {
  en: ["Scan with your phone", "Add your birth details on your phone or the web once — your chart and readings then show here on the TV."],
  bn: ["ফোনে স্ক্যান করো", "একবার ফোনে বা ওয়েবে জন্মের তথ্য দাও — তারপর তোমার ছক আর ফলাফল এই টিভিতেই দেখাবে।"],
  hi: ["फ़ोन से स्कैन करें", "एक बार फ़ोन या वेब पर जन्म की जानकारी दें — फिर आपकी कुंडली और फल यहीं टीवी पर दिखेंगे।"],
  mr: ["फोनने स्कॅन करा", "एकदा फोनवर किंवा वेबवर जन्माची माहिती द्या — मग तुमची कुंडली आणि भविष्य इथे टीव्हीवर दिसेल."],
  gu: ["ફોનથી સ્કેન કરો", "એક વાર ફોન કે વેબ પર જન્મની વિગતો આપો — પછી તમારી કુંડળી અને ફળ અહીં ટીવી પર દેખાશે."],
  pa: ["ਫ਼ੋਨ ਨਾਲ ਸਕੈਨ ਕਰੋ", "ਇੱਕ ਵਾਰ ਫ਼ੋਨ ਜਾਂ ਵੈੱਬ 'ਤੇ ਜਨਮ ਦੀ ਜਾਣਕਾਰੀ ਦਿਓ — ਫਿਰ ਤੁਹਾਡੀ ਕੁੰਡਲੀ ਅਤੇ ਫਲ ਇੱਥੇ ਟੀਵੀ 'ਤੇ ਦਿਖਣਗੇ।"],
  or: ["ଫୋନରେ ସ୍କାନ କର", "ଥରେ ଫୋନ କିମ୍ବା ୱେବରେ ଜନ୍ମ ତଥ୍ୟ ଦିଅ — ତା'ପରେ ତୁମ କୁଣ୍ଡଳୀ ଓ ଫଳ ଏହି ଟିଭିରେ ଦେଖାଯିବ।"],
  ta: ["ஃபோனில் ஸ்கேன் செய்யுங்கள்", "ஒருமுறை ஃபோனில் அல்லது இணையத்தில் பிறப்பு விவரங்களைத் தாருங்கள் — பிறகு உங்கள் ஜாதகமும் பலன்களும் இங்கே டிவியில் தெரியும்."],
  te: ["ఫోన్‌తో స్కాన్ చేయండి", "ఒకసారి ఫోన్‌లో లేదా వెబ్‌లో పుట్టిన వివరాలు ఇవ్వండి — తర్వాత మీ జాతకం, ఫలితాలు ఇక్కడ టీవీలో కనిపిస్తాయి."],
  kn: ["ಫೋನ್‌ನಲ್ಲಿ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ", "ಒಮ್ಮೆ ಫೋನ್ ಅಥವಾ ವೆಬ್‌ನಲ್ಲಿ ಜನ್ಮ ವಿವರಗಳನ್ನು ನೀಡಿ — ನಂತರ ನಿಮ್ಮ ಜಾತಕ ಮತ್ತು ಫಲಗಳು ಇಲ್ಲಿ ಟಿವಿಯಲ್ಲಿ ಕಾಣುತ್ತವೆ."],
  ml: ["ഫോണിൽ സ്കാൻ ചെയ്യൂ", "ഒരിക്കൽ ഫോണിലോ വെബിലോ ജനന വിവരങ്ങൾ നൽകൂ — പിന്നെ നിങ്ങളുടെ ജാതകവും ഫലങ്ങളും ഇവിടെ ടിവിയിൽ കാണാം."],
  ur: ["فون سے اسکین کرو", "ایک بار فون یا ویب پر پیدائش کی تفصیل دو — پھر تمہارا زائچہ اور پیش گوئیاں یہیں ٹی وی پر نظر آئیں گی۔"],
  ar: ["امسح بهاتفك", "أدخل بيانات ميلادك مرة واحدة على الهاتف أو الويب — ثم تظهر خريطتك وقراءاتك هنا على التلفاز."],
  he: ["סרקו בטלפון", "הזינו פעם אחת את פרטי הלידה בטלפון או באתר — ואז המפה והקריאות שלכם יופיעו כאן בטלוויזיה."],
  es: ["Escanea con tu teléfono", "Añade tus datos de nacimiento una vez en el teléfono o la web; después tu carta y tus lecturas aparecen aquí en la tele."],
  fr: ["Scannez avec votre téléphone", "Saisissez une fois vos données de naissance sur le téléphone ou le web — votre thème et vos lectures s'affichent ensuite ici sur la télé."],
  pt: ["Escaneie com o celular", "Informe seus dados de nascimento uma vez no celular ou na web — depois seu mapa e suas leituras aparecem aqui na TV."],
  de: ["Mit dem Handy scannen", "Gib deine Geburtsdaten einmal am Handy oder im Web ein — dann erscheinen dein Horoskop und deine Deutungen hier auf dem Fernseher."],
  ru: ["Отсканируйте телефоном", "Один раз укажите данные рождения на телефоне или в вебе — после этого ваша карта и прогнозы появятся здесь, на телевизоре."],
  id: ["Pindai dengan ponselmu", "Isi data kelahiranmu sekali di ponsel atau web — lalu petamu dan bacaanmu tampil di TV ini."],
  zh: ["用手机扫码", "在手机或网页上填写一次出生信息——之后您的星盘和解读就会显示在这台电视上。"],
  ja: ["スマホでスキャン", "スマホかウェブで一度だけ出生情報を入力すると、あなたのチャートと読みがこのテレビに表示されます。"],
};

export interface StarsTvStrings { sky: string; scanTitle: string; scanBody: string }
export function starsTvStrings(lang: string): StarsTvStrings {
  const [scanTitle, scanBody] = SCAN[lang] ?? SCAN.en;
  return { sky: chartLegend(lang).skyTitle, scanTitle, scanBody };
}
export const STARS_TV_LANGS = Object.keys(SCAN);
