// src/content/blog/yoga-majani-tanaffus-mudra.tsx
// 29 Dec 2026 (owner): Arabic version of the yoga post (free-yoga-pranayama-mudras).
// Same honesty limits; right to left; ?en=1 shows the English post body.
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-yoga-pranayama-mudras";

export const meta: BlogPost = {
  slug: "yoga-majani-tanaffus-mudra",
  title: "يوغا وتمارين تنفّس ومودرا مجانًا، مع صوت هادئ يرشدك",
  description:
    "يوغا لطيفة تبدأ من شعورك الآن. 28 وضعية و10 تمارين تنفّس و18 مودرا، لكل منها صورة وخطوات بسيطة ومن لا ينبغي له ممارستها وصوت يرشدك. مجانًا، بـ22 لغة.",
  date: "2026-12-29",
  category: "Mindfulness",
  tags: ["Arabic", "العربية", "يوغا", "تنفّس", "مودرا", "توتر", "نوم"],
  author: { name: "فريق إيموتارا", role: "Imotara Team" },
  readingTime: 5,
  coverEmoji: "🧘",
  coverImage: "/blog/videos/yoga.jpg",
  language: "العربية",
  languageCode: "ar",
  titleEn: "Free yoga, pranayama and mudras, with a calm voice to guide you",
  descriptionEn:
    "Gentle yoga that starts from how you feel. 28 postures, 10 breathing practices and 18 mudras, each with a picture, plain steps, who should not do it and a voice that guides you. Free, in 22 languages.",
  video: "yoga",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pr-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function ArabicContent() {
  return (
    <div lang="ar" dir="rtl" className="space-y-5 text-right text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        كلّنا نعرف أن بضع دقائق من اليوغا أو التنفّس البطيء تساعد. الصعب هو
        البداية. أي وضعية؟ كم من الوقت؟ هل هي آمنة مع ركبتي، أو ضغط دمي، أو
        حملي؟ فنمرّ على مقطع آخر ولا نفعل شيئًا.
      </p>
      <p>
        في إيموتارا الآن <strong className="text-zinc-100">اليوغا والتنفّس والمودرا</strong>،
        وكلّها تبدأ من الشيء الوحيد الذي تعرفه دائمًا: كيف تشعر الآن.
      </p>

      <h2 className={h2}>ابدأ من شعورك</h2>
      <p>
        اضغط على ما يزعجك — التوتر، كثرة التفكير، الأرق، القلق، التعب، الحزن،
        تيبّس الظهر، شدّ الرقبة والكتفين — أو قله بكلماتك. تسألك إيموتارا أولًا
        بعض أسئلة السلامة البسيطة: الحمل، ضغط الدم أو القلب، مشاكل الركبة أو
        الورك، عملية جراحية أو إصابة حديثة. إذا ذكرت أيًّا منها، تقترح فقط
        تمارين لطيفة.
      </p>

      <h2 className={h2}>أكثر من خمسين تمرينًا، بأسمائها الحقيقية</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">28 وضعية لطيفة (آسانا)</strong> — تاداسانا، فريكشاسانا، بوجانغاسانا، شافاسانا وغيرها</li>
        <li><strong className="text-zinc-200">10 تمارين براناياما للتنفّس</strong> — أنولوم فيلوم، بهراماري، أوجايي وغيرها</li>
        <li><strong className="text-zinc-200">18 مودرا</strong> — غيان، برانا، بريثفي، أنجالي وغيرها</li>
      </ul>
      <p>
        لكل تمرين صورته وخطواته المكتوبة بوضوح، ولماذا يمارسه الناس — وبالأهمية
        نفسها — من لا ينبغي له ممارسته.
      </p>

      <h2 className={h2}>صوت هادئ يرشدك ويعدّ عنك</h2>
      <p>
        اضغط ابدأ، وصوت هادئ يرافقك في كل خطوة ويعدّ أنفاسك. أوقف مؤقتًا، انتقل
        إلى الخطوة التالية، أو ابدأ روتينًا قصيرًا كاملًا — من دون استخدام يديك:
        فقط استمع واتبع. في تمارين التنفّس، تكبر دائرة ناعمة وتصغر مع نفَسك. خمس
        دقائق فقط تكفي — قبل اجتماع أو امتحان أو نوم.
      </p>

      <h2 className={h2}>المودرا، بصدق</h2>
      <p>
        المودرا هادئة ويمكن ممارستها في أي مكان تقريبًا — في القطار، على مكتبك،
        قبل النوم. تُريك إيموتارا أين يوضع كل إصبع. في تقاليد اليوغا يُعتقد أن كل
        مودرا تجلب صفة ما، كالهدوء أو التركيز، وإيموتارا تقول ذلك بوضوح: إنه
        اعتقاد تقليدي، وليس علاجًا طبيًا.
      </p>

      <h2 className={h2}>بلغتك، على كل شاشة</h2>
      <p>
        الشاشات والخطوات والصوت المرشد تعمل بكل لغات إيموتارا الـ22. افتح قائمة ☰
        واختر <em>Yoga &amp; mudras</em>، أو ادخل مباشرة إلى{" "}
        <Link href="/yoga" className={a}>imotara.com/yoga</Link>. تعمل على الويب،
        وعلى iPhone وiPad، وعلى هواتف وأجهزة Android اللوحية وAndroid TV مع آخر
        تحديث لتطبيق إيموتارا. على التلفاز لها تبويب يوغا خاص بها، ويمكنك استخدام
        ميكروفون جهاز التحكم لتقول ما يزعجك.
      </p>

      <h2 className={h2}>مجانًا</h2>
      <p>اليوغا والتنفّس والمودرا مجانية تمامًا. لا اشتراك لليوغا ولا شيء تحتاج إلى فتحه.</p>

      <h2 className={h2}>وفي إيموتارا أيضًا</h2>
      <p>اليوغا جزء من إيموتارا، رفيق خاص لما تشعر به حقًا:</p>
      <ul className={li}>
        <li>تحدّث في أي وقت، بالدردشة أو بمحادثة صوتية من دون يدين، بـ22 لغة</li>
        <li><Link href="/stars" className={a}>Your stars</Link> — خريطة ميلاد مجانية بالتنجيم الغربي والفيدي وKP، مع لوحة لاتجاهات الحياة، للتأمّل</li>
        <li>70 تمرينًا للتأمّل الذاتي والتهدئة، ومساحات هادئة، وقصص من تقاليد كثيرة</li>
        <li>سجلّ مزاجك واتجاهاته، مع رسائل أسبوعية وشهرية</li>
        <li>على الويب، وiPhone وiPad، وهواتف وأجهزة Android اللوحية، وAndroid TV</li>
      </ul>

      <h2 className={h2}>مارس برفق</h2>
      <p className="text-zinc-400">
        توقّف إذا شعرت بألم أو دوار أو ضيق في التنفّس. اليوغا في إيموتارا ليست
        علاجًا طبيًا. مع مشكلة صحية خطيرة، الأفضل دائمًا أن تمارس مع معلّم يوغا
        مدرَّب — للتواصل مع أحدهم اكتب إلى{" "}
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
