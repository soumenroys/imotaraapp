// src/content/blog/kharitat-milad-majaniya-gharbi-vedi-kp.tsx
// 29 Dec 2026 (owner): Arabic version of the Your stars post (free-birth-chart-western-vedic-kp).
// Same honesty limits; right to left; ?en=1 shows the English post body.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-birth-chart-western-vedic-kp";

export const meta: BlogPost = {
  slug: "kharitat-milad-majaniya-gharbi-vedi-kp",
  title: "خريطة ميلاد مجانية بالتنجيم الغربي والفيدي وKP — جنبًا إلى جنب",
  description:
    "Your stars في إيموتارا: خريطتك بثلاثة أنظمة، سماء اليوم في بيوتك، قراءات يومية، لوحة لاتجاهات الحياة في العمل والمال والحب وغيرها، وأسئلة بالصوت. مجانًا، بـ22 لغة، للتأمّل.",
  date: "2026-12-29",
  category: "Product",
  tags: ["Arabic", "العربية", "تنجيم", "خريطة الميلاد", "التنجيم الفيدي", "KP", "الأبراج"],
  author: { name: "فريق إيموتارا", role: "Imotara Team" },
  readingTime: 6,
  coverEmoji: "🔮",
  coverImage: "/blog/videos/stars.jpg",
  language: "العربية",
  languageCode: "ar",
  titleEn: "A free birth chart in Western, Vedic and KP astrology — side by side",
  descriptionEn:
    "Your stars in Imotara: your chart in three systems, today's sky in your houses, daily readings, a life-trends dashboard for career, money, love and more, and questions by voice. Free, in 22 languages, for reflection.",
  video: "stars",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pr-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function ArabicContent() {
  return (
    <div lang="ar" dir="rtl" className="space-y-5 text-right text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        يلجأ الناس إلى النجوم بأسئلة حقيقية: برج اليوم، خريطة الميلاد، الوقت
        المناسب لتغيير العمل، الامتحانات والدراسة، المال، الحب والعلاقات. لكن
        معظم الأماكن تعرض نظامًا واحدًا فقط، أو تملأ الشاشة بالمصطلحات، أو تطلب
        الدفع قبل أن ترى شيئًا مفيدًا.
      </p>
      <p>
        <strong className="text-zinc-100">Your stars</strong> في إيموتارا مصنوع بطريقة
        مختلفة — وأجزاؤه الأساسية مجانية.
      </p>

      <h2 className={h2}>ثلاثة أنظمة، جنبًا إلى جنب</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">الغربي</strong> — دائرة أبراج واضحة مع بيوت بلاسيدوس</li>
        <li><strong className="text-zinc-200">الفيدي</strong> — الخريطة الكلاسيكية لشمال الهند، طالعك (اللاغنا)، والمنازل القمرية (النكشترا)، وأيانامشا لاهيري</li>
        <li><strong className="text-zinc-200">KP (كريشنامورتي بادهاتي)</strong> — مع رؤوس بيوت بلاسيدوس</li>
      </ul>
      <p>
        بدّل بينها بلمسة واحدة. تُرسم خريطتك الفيدية بخطّ لغتك — البنغالية
        والهندية والتاميلية وغيرها — بالأرقام المحلية، مع علامات واضحة للكواكب
        الراجعة والمتشرّفة والهابطة وفي بيتها، ومفتاح يوضّح لك دائمًا ما تنظر إليه.
      </p>

      <h2 className={h2}>سهل البدء</h2>
      <p>
        أدخل تاريخ ميلادك، ووقت ميلادك (دقيق، تقريبي، أو "لا أعرف")، ومكانك من بين
        أكثر من 200,000 مكان — أو اختره على الخريطة، حتى بعرض القمر الصناعي. لا
        حاجة إلى اسم ولا إلى جنس. لا تعرف وقت ميلادك؟ أخبر إيموتارا بحدثين إلى
        خمسة أحداث كبيرة في حياتك — انتقال، عمل جديد، زواج، ولادة طفل، تخرّج —
        فتقدّر وقتًا محتملًا، يُعرض دائمًا بوضوح على أنه تقدير.
      </p>

      <h2 className={h2}>سماء اليوم وقراءاتك</h2>
      <p>
        تُظهر سماء اليوم أين الكواكب الآن، مرسومة في بيوتك أنت، لترى كيف تلمس
        عبورات اليوم خريطتك. قراءات اليوم والأسبوع والشهر تأتي من خريطتك أنت، لا
        من نص عام عن البرج الشمسي — ويمكنك الاستماع إلى أي قراءة بصوت مسموع.
      </p>

      <h2 className={h2}>اتجاهات الحياة — لوحتك الخاصة</h2>
      <p>
        شاهد كيف تتحرّك مجالات حياتك، اثني عشر شهرًا إلى الوراء واثني عشر إلى
        الأمام: العمل، المال، العلاقات، الحب، الدراسة، البيت والعائلة، وخطّ لطيف
        للجسد والصحة عن الطاقة والراحة. اضغط على شهر لترى الأسباب — عبور كوكب،
        أو فترة داشا. نظرة سريعة على هذا الشهر، وأقوى أشهرك القادمة، ونظرة إلى
        العام الماضي لترى هل تطابق مع حياتك. وللفضوليين، يعرض "إظهار الحساب
        الكامل" الكواكب والأبراج والبيوت والدرجات والمنازل القمرية والخرائط الفرعية.
      </p>

      <h2 className={h2}>اسأل نجومك — كتابةً أو كلامًا</h2>
      <p>
        اسأل "كيف يبدو عملي هذا العام؟" أو "وماذا عن دراستي؟". تجيب إيموتارا من
        خريطتك أنت، بكلمات بسيطة، كميول لطيفة — لا وعود — وتقترح خطوة تالية
        لتستكشفها. مع الصوت من دون يدين تسأل وتستمع، ويُفتح الميكروفون من جديد
        تلقائيًا. تُحفظ أسئلتك وأجوبتك لتعود إليها لاحقًا.
      </p>

      <h2 className={h2}>22 لغة، كل الشاشات</h2>
      <p>
        يعمل Your stars بكل لغات إيموتارا الـ22، ويمكنه أيضًا استخدام لغة مختلفة عن
        بقية التطبيق. افتحه من القائمة أو من{" "}
        <Link href="/stars" className={a}>imotara.com/stars</Link>. يعمل على الويب،
        وعلى iPhone وiPad، وعلى هواتف وأجهزة Android اللوحية وAndroid TV مع آخر
        تحديث للتطبيق. على التلفاز تُدخل بيانات ميلادك بمسح رمز بهاتفك.
      </p>

      <h2 className={h2}>ما هو المجاني</h2>
      <p>خريطتك، والقراءة اليومية، وسماء اليوم، واتجاهات الحياة مجانية. الأسئلة تُحسب من ردودك اليومية المجانية.</p>

      <h2 className={h2}>وفي إيموتارا أيضًا</h2>
      <p>Your stars جزء من إيموتارا، رفيق خاص لما تشعر به حقًا:</p>
      <ul className={li}>
        <li>تحدّث في أي وقت، بالدردشة أو بالصوت من دون يدين، بـ22 لغة — وإذا لمست قراءةٌ قلقًا حقيقيًا، يمكنك أن تتحدّث عنه</li>
        <li><Link href="/yoga" className={a}>اليوغا والتنفّس والمودرا</Link> — مجانًا، مع صور وأسئلة سلامة وصوت هادئ يرشدك</li>
        <li>70 تمرينًا للتأمّل الذاتي والتهدئة، ومساحات هادئة، وقصص من تقاليد كثيرة</li>
        <li>سجلّ مزاجك واتجاهاته، مع رسائل أسبوعية وشهرية</li>
        <li>على الويب، وiPhone وiPad، وهواتف وأجهزة Android اللوحية، وAndroid TV</li>
      </ul>

      <h2 className={h2}>صادق في تصميمه</h2>
      <p className="text-zinc-400">
        التنجيم غير مثبت علميًا. Your stars للتأمّل، لا للتنبّؤ — من فضلك لا
        تستخدمه أبدًا في قرارات الصحة أو المال أو القانون. لا تُجاب الأسئلة عن
        الصحة أو الموت أو الحوادث أو المسائل القانونية. للتحدّث وجهًا لوجه مع
        منجّم محترف اكتب إلى{" "}
        <a href="mailto:social@imotara.com" className={a} dir="ltr">social@imotara.com</a>.
        إيموتارا ليست علاجًا نفسيًا وليست خدمة أزمات.
      </p>
    </div>
  );
}

export default function Content({ lang }: { lang?: "en" } = {}) {
  if (lang === "en") return <EnglishBody />;
  return <ArabicContent />;
}
