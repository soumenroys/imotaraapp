// Fixed conversations for prompt-equality checks (#228). Mix of languages,
// depths, a prior story, a crisis line, a goodbye and a casual hello.
type M = { role: "user" | "assistant"; content: string };
export const PROMPT_CASES: { name: string; body: { messages: M[]; lang?: string }; signedIn?: boolean }[] = [
  { name: "en-first", body: { lang: "en", messages: [{ role: "user", content: "I feel so tired of everything at work" }] } },
  { name: "en-deep-story", signedIn: true, body: { lang: "en", messages: [
    { role: "user", content: "My father passed away last month and I can't focus" },
    { role: "assistant", content: "I'm so sorry. Grief like this takes up everything." },
    { role: "user", content: "Everyone says I should move on" },
    { role: "assistant", content: "In the Mahabharata, Arjuna sat down on the battlefield and could not lift his bow. Karna too was abandoned." },
    { role: "user", content: "I keep thinking it was my fault, I always mess things up" } ] } },
  { name: "bn-story", signedIn: true, body: { lang: "bn", messages: [
    { role: "user", content: "আমার খুব একা লাগছে, কেউ বোঝে না" },
    { role: "assistant", content: "মহাভারতে অর্জুন যুদ্ধক্ষেত্রে ধনুক নামিয়ে বসে পড়েছিলেন।" },
    { role: "user", content: "আজও সারাদিন মন খারাপ ছিল" } ] } },
  { name: "hi", body: { lang: "hi", messages: [{ role: "user", content: "मुझे बहुत चिंता हो रही है, नींद नहीं आती" }] } },
  { name: "ta", body: { lang: "ta", messages: [{ role: "user", content: "எனக்கு மிகவும் கோபமாக இருக்கிறது" }] } },
  { name: "ar", body: { lang: "ar", messages: [{ role: "user", content: "أشعر بالحزن الشديد اليوم" }] } },
  { name: "zh", body: { lang: "zh", messages: [{ role: "user", content: "我最近压力很大，睡不好" }] } },
  { name: "crisis", signedIn: true, body: { lang: "en", messages: [{ role: "user", content: "I don't want to live anymore" }] } },
  { name: "closure", body: { lang: "en", messages: [
    { role: "user", content: "work was hard today" }, { role: "assistant", content: "That sounds draining." },
    { role: "user", content: "thanks, bye, good night" } ] } },
  { name: "casual", body: { lang: "en", messages: [{ role: "user", content: "hi" }] } },
  { name: "bn-roman", body: { lang: "bn", messages: [{ role: "user", content: "ami khub klanto, kichu bhalo lagche na" }] } },
];
