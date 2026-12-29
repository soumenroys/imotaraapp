// src/content/blog/binamulye-kundli-vedic-western-kp.tsx
// 29 Dec 2026 (owner): Bengali version of the Your stars post (free-birth-chart-western-vedic-kp).
// Same honesty limits; ?en=1 shows the English post body.
/* eslint-disable react/no-unescaped-entities */
import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import EnglishBody from "@/content/blog/free-birth-chart-western-vedic-kp";

export const meta: BlogPost = {
  slug: "binamulye-kundli-vedic-western-kp",
  title: "বিনামূল্যে জন্মছক — পাশ্চাত্য, বৈদিক আর KP জ্যোতিষ পাশাপাশি",
  description:
    "Imotara-র Your stars: তিন পদ্ধতিতে আপনার ছক, আপনার ভাবে আজকের আকাশ, দৈনিক ফল, কেরিয়ার, টাকা, ভালোবাসা আর আরও অনেক কিছুর লাইফ-ট্রেন্ডস ড্যাশবোর্ড, আর কণ্ঠে প্রশ্ন। বিনামূল্যে, ২২টি ভাষায়, আত্মচিন্তার জন্য।",
  date: "2026-12-29",
  category: "Product",
  tags: ["Bengali", "বাংলা", "জ্যোতিষ", "কোষ্ঠী", "বৈদিক জ্যোতিষ", "KP", "রাশিফল"],
  author: { name: "Imotara টিম", role: "Imotara Team" },
  readingTime: 6,
  coverEmoji: "🔮",
  coverImage: "/blog/videos/stars.jpg",
  language: "বাংলা",
  languageCode: "bn",
  titleEn: "A free birth chart in Western, Vedic and KP astrology — side by side",
  descriptionEn:
    "Your stars in Imotara: your chart in three systems, today's sky in your houses, daily readings, a life-trends dashboard for career, money, love and more, and questions by voice. Free, in 22 languages, for reflection.",
  video: "stars",
};

const h2 = "mt-8 text-base font-semibold text-zinc-100 sm:text-lg";
const li = "list-inside list-disc space-y-1 pl-2 text-zinc-400";
const a = "text-sky-300 underline-offset-2 hover:underline";

function BengaliContent() {
  return (
    <div lang="bn" className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        মানুষ আসল প্রশ্ন নিয়েই নক্ষত্রের দিকে তাকায়: আজকের রাশিফল, কোষ্ঠী, চাকরি
        বদলের ঠিক সময়, পরীক্ষা আর পড়াশোনা, টাকা, ভালোবাসা আর সম্পর্ক। কিন্তু
        বেশিরভাগ জায়গায় একটাই পদ্ধতি দেখায়, পর্দা ভরা কঠিন শব্দে, নয়তো কাজের কিছু
        দেখার আগেই টাকা চায়।
      </p>
      <p>
        Imotara-র <strong className="text-zinc-100">Your stars</strong> অন্যভাবে
        তৈরি — আর এর মূল অংশগুলো বিনামূল্যে।
      </p>

      <h2 className={h2}>তিনটি পদ্ধতি, পাশাপাশি</h2>
      <ul className={li}>
        <li><strong className="text-zinc-200">পাশ্চাত্য</strong> — স্পষ্ট রাশিচক্র, প্লাসিডাস ভাব সহ</li>
        <li><strong className="text-zinc-200">বৈদিক</strong> — চেনা উত্তর ভারতীয় ছক, আপনার লগ্ন, নক্ষত্র আর লাহিড়ী অয়নাংশ</li>
        <li><strong className="text-zinc-200">KP (কৃষ্ণমূর্তি পদ্ধতি)</strong> — প্লাসিডাস ভাবসন্ধি সহ</li>
      </ul>
      <p>
        এক ট্যাপে বদলান। আপনার বৈদিক ছক আঁকা হয় আপনার নিজের লিপিতে — বাংলা,
        হিন্দি, তামিল এবং আরও অনেক ভাষায় — স্থানীয় সংখ্যায়, বক্রী, উচ্চ, নীচ আর
        স্বক্ষেত্রী গ্রহের স্পষ্ট চিহ্ন সহ, আর একটা তালিকা যাতে সবসময় বোঝেন কী
        দেখছেন।
      </p>

      <h2 className={h2}>শুরু করা সহজ</h2>
      <p>
        জন্মতারিখ, জন্মসময় (সঠিক, আন্দাজে, বা "জানি না") আর জন্মস্থান দিন —
        ২,০০,০০০-এরও বেশি জায়গা থেকে, বা ম্যাপে বেছে নিন, স্যাটেলাইট ভিউতেও। নাম
        বা লিঙ্গ লাগে না। জন্মসময় জানেন না? জীবনের দুই থেকে পাঁচটা বড় ঘটনা বলুন —
        বাড়ি বদল, নতুন চাকরি, বিয়ে, সন্তানের জন্ম, পড়াশোনা শেষ — Imotara একটা
        সম্ভাব্য সময় আন্দাজ করে, যা সবসময় স্পষ্টভাবে আন্দাজ বলেই দেখানো হয়।
      </p>

      <h2 className={h2}>আজকের আকাশ আর আপনার ফল</h2>
      <p>
        "আজকের আকাশ" দেখায় গ্রহরা এখন কোথায়, আপনার নিজের ভাবে — যাতে দেখতে পান আজকের
        গোচর আপনার ছককে কীভাবে ছোঁয়। আজ, এই সপ্তাহ আর এই মাসের ফল আসে আপনার নিজের
        ছক থেকে, সাধারণ রাশিফল থেকে নয় — আর যেকোনো ফল শুনতেও পারেন।
      </p>

      <h2 className={h2}>লাইফ ট্রেন্ডস — আপনার নিজের ড্যাশবোর্ড</h2>
      <p>
        দেখুন জীবনের নানা দিক কীভাবে চলে — বারো মাস পেছনে আর বারো মাস সামনে:
        কেরিয়ার, টাকা, সম্পর্ক, ভালোবাসা, পড়াশোনা, বাড়ি-পরিবার, আর শক্তি ও বিশ্রাম
        নিয়ে শরীর-স্বাস্থ্যের একটা হালকা রেখা। কোনো মাসে ট্যাপ করে কারণ দেখুন — কোনো
        গোচর, কোনো দশা। এই মাসের এক ঝলক, সামনের সবচেয়ে ভালো মাসগুলো, আর গত বছরটা
        দেখে মিলিয়ে নিন জীবনের সাথে মিলেছিল কিনা। কৌতূহলীদের জন্য "পুরো গণনা দেখুন"-এ
        আছে গ্রহ, রাশি, ভাব, অংশ, নক্ষত্র আর বর্গ ছক।
      </p>

      <h2 className={h2}>নক্ষত্রকে জিজ্ঞেস করুন — লিখে বা বলে</h2>
      <p>
        জিজ্ঞেস করুন "এই বছর আমার কেরিয়ার কেমন যাবে?" বা "আমার পড়াশোনার কী হবে?"
        Imotara উত্তর দেয় আপনার নিজের ছক থেকে, সহজ কথায়, হালকা প্রবণতা হিসেবে —
        প্রতিশ্রুতি হিসেবে নয় — আর সামনের একটা পদক্ষেপ সাজেস্ট করে। হ্যান্ডস-ফ্রি
        কণ্ঠে আপনি জিজ্ঞেস করেন, শোনেন, আর মাইক নিজে থেকেই আবার খুলে যায়। আপনার
        প্রশ্ন-উত্তর রাখা থাকে, পরে দেখার জন্য।
      </p>

      <h2 className={h2}>২২টি ভাষা, সব স্ক্রিন</h2>
      <p>
        Your stars চলে Imotara-র সব ২২টি ভাষায়, আর বাকি অ্যাপ থেকে আলাদা ভাষাও বেছে
        নিতে পারে। মেনু থেকে খুলুন বা{" "}
        <Link href="/stars" className={a}>imotara.com/stars</Link>-এ যান। ওয়েব,
        iPhone আর iPad-এ, আর Imotara অ্যাপের নতুন আপডেটের সাথে Android ফোন, ট্যাবলেট
        আর Android TV-তেও। TV-তে ফোন দিয়ে কোড স্ক্যান করে জন্মের তথ্য দিন।
      </p>

      <h2 className={h2}>কী কী বিনামূল্যে</h2>
      <p>আপনার ছক, দৈনিক ফল, আজকের আকাশ আর লাইফ ট্রেন্ডস বিনামূল্যে। প্রশ্নগুলো আপনার রোজকার বিনামূল্যের উত্তর থেকে গোনা হয়।</p>

      <h2 className={h2}>Imotara-তে আরও আছে</h2>
      <p>Your stars, Imotara-র একটা অংশ — আপনার আসল অনুভূতির জন্য এক ব্যক্তিগত সঙ্গী:</p>
      <ul className={li}>
        <li>যখন খুশি কথা বলুন — চ্যাটে বা হ্যান্ডস-ফ্রি কণ্ঠে, ২২টি ভাষায় — কোনো ফল যদি আসল কোনো দুশ্চিন্তা ছুঁয়ে যায়, তা নিয়ে কথা বলতে পারেন</li>
        <li><Link href="/yoga" className={a}>যোগ, প্রাণায়াম আর মুদ্রা</Link> — বিনামূল্যে, ছবি, নিরাপত্তার প্রশ্ন আর শান্ত কণ্ঠের নির্দেশনা সহ</li>
        <li>৭০টি আত্মচিন্তা আর গ্রাউন্ডিং অনুশীলন, শান্ত জায়গা আর নানা ঐতিহ্যের গল্প</li>
        <li>আপনার মনের অবস্থার ইতিহাস আর প্রবণতা, সাপ্তাহিক আর মাসিক চিঠি সহ</li>
        <li>ওয়েব, iPhone আর iPad, Android ফোন আর ট্যাবলেট, আর Android TV-তে</li>
      </ul>

      <h2 className={h2}>সৎভাবে তৈরি</h2>
      <p className="text-zinc-400">
        জ্যোতিষ বৈজ্ঞানিকভাবে প্রমাণিত নয়। Your stars আত্মচিন্তার জন্য,
        ভবিষ্যদ্বাণীর জন্য নয় — দয়া করে কখনো স্বাস্থ্য, টাকা বা আইনি সিদ্ধান্তে এটা
        ব্যবহার করবেন না। স্বাস্থ্য, মৃত্যু, দুর্ঘটনা বা আইনি বিষয়ের প্রশ্নের উত্তর
        দেওয়া হয় না। কোনো পেশাদার জ্যোতিষীর সাথে সামনাসামনি কথা বলতে{" "}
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
