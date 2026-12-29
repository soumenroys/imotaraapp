// src/content/blog/binamulye-yoga-pranayam-mudra.tsx
// 29 Dec 2026 (owner): Bengali version of the yoga post (free-yoga-pranayama-mudras).
// Same honesty limits; ?en=1 shows the English post body.
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-yoga-pranayama-mudras";

export const meta: BlogPost = {
  slug: "binamulye-yoga-pranayam-mudra",
  title: "বিনামূল্যে যোগ, প্রাণায়াম আর মুদ্রা — এক শান্ত কণ্ঠের সাথে",
  description:
    "যে যোগ শুরু হয় আপনি এখন কেমন বোধ করছেন সেখান থেকে। ২৮টি আসন, ১০টি প্রাণায়াম আর ১৮টি মুদ্রা — প্রতিটির ছবি, সহজ ধাপ, কার করা উচিত নয়, আর পথ দেখানো কণ্ঠ। বিনামূল্যে, ২২টি ভাষায়।",
  date: "2026-12-29",
  category: "Mindfulness",
  tags: ["Bengali", "বাংলা", "যোগ", "প্রাণায়াম", "মুদ্রা", "দুশ্চিন্তা", "ঘুম"],
  author: { name: "Imotara টিম", role: "Imotara Team" },
  readingTime: 5,
  coverEmoji: "🧘",
  coverImage: "/blog/videos/yoga.jpg",
  language: "বাংলা",
  languageCode: "bn",
  titleEn: "Free yoga, pranayama and mudras, with a calm voice to guide you",
  descriptionEn:
    "Gentle yoga that starts from how you feel. 28 postures, 10 breathing practices and 18 mudras, each with a picture, plain steps, who should not do it and a voice that guides you. Free, in 22 languages.",
  video: "yoga",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function BengaliContent() {
  return (
    <div lang="bn" className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        আমরা সবাই জানি, কয়েক মিনিটের যোগ বা ধীর শ্বাস কাজে দেয়। কঠিন হলো শুরু
        করা। কোন আসন? কতক্ষণ? আমার হাঁটু, প্রেশার, অন্তঃসত্ত্বা অবস্থায় — নিরাপদ
        তো? তারপর আরেকটা ভিডিও স্ক্রল করে আমরা এগিয়ে যাই, কিছুই করা হয় না।
      </p>
      <p>
        Imotara-তে এখন আছে <strong className="text-zinc-100">যোগ, প্রাণায়াম আর মুদ্রা</strong> —
        আর এটা শুরু হয় সেই কথা দিয়ে যা আপনি সবসময় জানেন: এই মুহূর্তে আপনি কেমন আছেন।
      </p>

      <h2 className={h2}>নিজের অনুভূতি দিয়ে শুরু করুন</h2>
      <p>
        যা কষ্ট দিচ্ছে তাতে ট্যাপ করুন — চাপ, বেশি ভাবনা, ঘুম না আসা, অস্থিরতা,
        ক্লান্তি, মন খারাপ, পিঠ শক্ত হয়ে থাকা, ঘাড় আর কাঁধে টান — অথবা নিজের
        ভাষায় বলুন। Imotara আগে কয়েকটা সহজ নিরাপত্তার প্রশ্ন করে: অন্তঃসত্ত্বা
        কিনা, প্রেশার বা হার্টের সমস্যা, হাঁটু বা কোমরের সমস্যা, সাম্প্রতিক
        অস্ত্রোপচার বা আঘাত। এর কোনোটা জানালে শুধু হালকা অভ্যাসই দেখায়।
      </p>

      <h2 className={h2}>পঞ্চাশটারও বেশি অভ্যাস, তাদের আসল নামে</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">২৮টি হালকা আসন</strong> — তাড়াসন, বৃক্ষাসন, ভুজঙ্গাসন, শবাসন এবং আরও</li>
        <li><strong className="text-zinc-200">১০টি প্রাণায়াম</strong> — অনুলোম-বিলোম, ভ্রামরী, উজ্জায়ী এবং আরও</li>
        <li><strong className="text-zinc-200">১৮টি মুদ্রা</strong> — জ্ঞান, প্রাণ, পৃথ্বী, অঞ্জলি এবং আরও</li>
      </ul>
      <p>
        প্রতিটির নিজের ছবি, সহজ লেখা ধাপ, মানুষ কেন করে — আর ঠিক ততটাই জরুরি —
        কার এটা করা উচিত নয়।
      </p>

      <h2 className={h2}>এক শান্ত কণ্ঠ, যে পথ দেখায় আর গুনে দেয়</h2>
      <p>
        স্টার্ট টিপুন, এক শান্ত কণ্ঠ প্রতিটি ধাপে আপনাকে নিয়ে যাবে আর শ্বাস গুনে
        দেবে। থামান, পরের ধাপ, বা পুরো একটা ছোট রুটিন — সবই হ্যান্ডস-ফ্রি: শুধু
        শুনুন আর করুন। প্রাণায়ামে একটা নরম বৃত্ত আপনার শ্বাসের সাথে বাড়ে-কমে।
        পাঁচ মিনিট সময়ও যথেষ্ট — মিটিং, পরীক্ষা বা ঘুমের আগে।
      </p>

      <h2 className={h2}>মুদ্রা — সৎভাবে</h2>
      <p>
        মুদ্রা নিঃশব্দ, প্রায় যেকোনো জায়গায় করা যায় — ট্রেনে, ডেস্কে, ঘুমের
        আগে। Imotara দেখিয়ে দেয় কোন আঙুল কোথায় যাবে। যোগ ঐতিহ্যে বিশ্বাস করা হয়
        প্রতিটি মুদ্রা কোনো গুণ আনে, যেমন শান্তি বা মনোযোগ — আর Imotara স্পষ্ট
        বলে: এটা প্রচলিত বিশ্বাস, চিকিৎসা নয়।
      </p>

      <h2 className={h2}>আপনার ভাষায়, সব স্ক্রিনে</h2>
      <p>
        স্ক্রিন, ধাপ আর পথ দেখানো কণ্ঠ — সবই Imotara-র ২২টি ভাষায়। ☰ মেনুতে{" "}
        <em>Yoga &amp; mudras</em> খুলুন, অথবা সরাসরি{" "}
        <Link href="/yoga" className={a}>imotara.com/yoga</Link>-তে যান। ওয়েব,
        iPhone আর iPad-এ চলে, আর Imotara অ্যাপের নতুন আপডেটের সাথে Android ফোন,
        ট্যাবলেট আর Android TV-তেও। TV-তে এর নিজের যোগ ট্যাব আছে — বড় পর্দায়
        অভ্যাস করুন, আর রিমোটের মাইকে বলুন কী কষ্ট দিচ্ছে।
      </p>

      <h2 className={h2}>সম্পূর্ণ বিনামূল্যে</h2>
      <p>যোগ, প্রাণায়াম আর মুদ্রা সম্পূর্ণ বিনামূল্যে। যোগের জন্য কোনো সাবস্ক্রিপশন নেই, কিছু আনলক করতে হয় না।</p>

      <h2 className={h2}>Imotara-তে আরও আছে</h2>
      <p>যোগ Imotara-র একটা অংশ — আপনার আসল অনুভূতির জন্য এক ব্যক্তিগত সঙ্গী:</p>
      <ul className={li}>
        <li>যখন খুশি কথা বলুন — চ্যাটে, বা হ্যান্ডস-ফ্রি কণ্ঠে কথোপকথনে, ২২টি ভাষায়</li>
        <li><Link href="/stars" className={a}>Your stars</Link> — বিনামূল্যে জন্মছক, পাশ্চাত্য, বৈদিক আর KP জ্যোতিষে, লাইফ-ট্রেন্ডস ড্যাশবোর্ড সহ, আত্মচিন্তার জন্য</li>
        <li>৭০টি আত্মচিন্তা আর গ্রাউন্ডিং অনুশীলন, শান্ত জায়গা আর নানা ঐতিহ্যের গল্প</li>
        <li>আপনার মনের অবস্থার ইতিহাস আর প্রবণতা, সাপ্তাহিক আর মাসিক চিঠি সহ</li>
        <li>ওয়েব, iPhone আর iPad, Android ফোন আর ট্যাবলেট, আর Android TV-তে</li>
      </ul>

      <h2 className={h2}>ধীরে ধীরে অভ্যাস করুন</h2>
      <p className="text-zinc-400">
        ব্যথা, মাথা ঘোরা বা শ্বাসকষ্ট হলে থামুন। Imotara-র যোগ চিকিৎসা নয়।
        গুরুতর শারীরিক সমস্যায় প্রশিক্ষিত যোগ শিক্ষকের সাথে অভ্যাস করাই ভালো —
        যোগাযোগের জন্য{" "}
        <a href="mailto:social@imotara.com" className={a}>social@imotara.com</a>-এ
        লিখুন। Imotara থেরাপি নয়, সংকটকালীন পরিষেবাও নয়।
      </p>
    </div>
  );
}

export default function Content({ lang }: { lang?: "en" } = {}) {
  if (lang === "en") return <EnglishBody />;
  return <BengaliContent />;
}
