// src/content/blog/doomscrolling-echo-chambers.tsx
/* eslint-disable react/no-unescaped-entities */
import type { BlogPost } from "@/lib/blog";

export const meta: BlogPost = {
  slug: "doomscrolling-echo-chambers",
  title: "알고리즘이 만드는 불안의 굴레 — 둠스크롤링과 에코 챔버",
  description:
    "추천 알고리즘은 당신이 좋아하는 것을 보여주는 게 아닙니다. 당신을 불안하게 만드는 것을 증폭시킵니다. 이것이 감정 뇌에 어떤 영향을 미치는지, 그리고 어떻게 빠져나올 수 있는지 알아봅니다.",
  date: "2026-04-02",
  category: "Mental Health",
  tags: ["Korean", "한국어", "doomscrolling", "social media", "algorithms", "anxiety"],
  author: { name: "Soumen Roy", role: "Founder, Imotara" },
  readingTime: 5,
  coverEmoji: "📱",
  featured: false,
  language: "한국어",
  languageCode: "ko",
  relatedVideo: "teens",
  titleEn: "The Anxiety Loop Algorithms Create — Doomscrolling & Echo Chambers",
  descriptionEn:
    "Recommendation engines don't just show you what you like — they amplify what disturbs you. Here's what that does to the emotional brain, and how to find your way out.",
};

function KoreanContent() {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        평균적인 사람은 하루에 96번 스마트폰을 확인합니다. 깨어 있는 매 10분마다 한 번꼴입니다.
        많은 사람들에게 그 확인의 상당 부분은 같은 의식으로 이어집니다. 앱을 열고, 스크롤하고,
        막연하게 기분이 나빠지고, 또 스크롤합니다.
      </p>

      <p>
        이것은 의지력의 실패가 아닙니다. 현대 추천 시스템이 작동하는 방식의 특성입니다.
        AI가 구동하는 피드와 인간의 감정 시스템 사이의 상호작용이 우리 시대 가장 중요한
        정신 건강 문제 중 하나가 되고 있는 이유이기도 합니다.
      </p>

      <h2 className="mt-8 text-base font-semibold text-zinc-100 sm:text-lg">
        왜 알고리즘은 당신의 두려움을 선호하는가
      </h2>

      <p>
        참여도가 지표입니다. 모든 주요 소셜 플랫폼은 사이트 체류 시간과 상호작용률을 최적화합니다.
        그리고 이 두 가지를 안정적으로 끌어내는 콘텐츠는 강한 감정 반응을 유발하는 콘텐츠,
        특히 위협 기반 감정인 분노, 공포, 불안, 혐오감입니다.
      </p>

      <p>
        부정적인 헤드라인은 긍정적인 것보다 더 빨리 눈길을 끕니다. 우리는 위험을 감지하도록
        진화했습니다. 추천 알고리즘은 정확히 그 편향을 이용하는 법을 배웠습니다.
        결과적으로 당신의 피드는 세상의 거울이 아닙니다. 당신을 낮은 수준의 각성 상태에
        유지하도록 설계된 왜곡된 렌즈입니다.
      </p>

      <h2 className="mt-8 text-base font-semibold text-zinc-100 sm:text-lg">
        에코 챔버가 문제를 악화시키는 방법
      </h2>

      <p>
        추천 엔진은 불안을 증폭시킬 뿐만 아니라 개인화합니다. <em>당신을</em> 참여시키는
        불안의 특정 형태를 학습하고 더 많이 제공합니다. 시간이 지나면서 정보 환경의 다양성이
        좁아집니다. 당신의 두려움을 확인하는 것은 더 많이, 도전하거나 달래줄 수 있는 것은
        더 적게 보게 됩니다.
      </p>

      <h2 className="mt-8 text-base font-semibold text-zinc-100 sm:text-lg">
        Imotara가 이 굴레를 끊는 데 어떻게 도움이 되는가
      </h2>

      <p>
        둠스크롤링을 했다는 것을 알아챘을 때 가장 유용한 일 중 하나는 멈추고 실제로
        무엇을 느끼는지 이름을 붙이는 것입니다. 콘텐츠가 무엇에 관한 것인지가 아니라,
        지금 <em>당신</em>이 몸과 마음에서 경험하는 것을 말입니다.
      </p>

      <p>
        Imotara는 정확히 이를 위해 만들어졌습니다. 알고리즘으로 선택된 또 다른 콘텐츠
        스트림을 하루에 추가하는 것이 아니라, 잠시 멈추고 명확히 표현할 수 있는 공간을
        만듭니다. 감정에 이름을 붙이면 전전두피질이 활성화되고 편도체 활동이 줄어듭니다.
        이는 신경과학에서 잘 입증된 과정입니다.
      </p>

      <p>
        Imotara에는 추천 게시물이 없습니다. 참여 지표도 없습니다. 당신의 불안 중 어떤
        버전을 더 보여줄지 결정하는 알고리즘도 없습니다. 그저 이미 존재하는 것을 처리할
        수 있는 조용한 공간만 있습니다.
      </p>

      <p className="mt-8 border-l-2 border-sky-500/40 pl-4 italic text-zinc-400">
        알고리즘을 선택 해제할 수는 없습니다. 하지만 내면의 세계에 무엇이 들어오는지
        선택하는 순간을 만들 수 있습니다. Imotara는 그런 순간 중 하나입니다.
      </p>
    </div>
  );
}

function EnglishContent() {
  return (
    <div className="space-y-5 text-sm leading-7 text-zinc-300 sm:text-base sm:leading-8">
      <p>
        The average person checks their phone 96 times a day. For many, a significant portion
        of those checks leads to the same ritual: open an app, scroll, feel vaguely worse, scroll
        more. This isn't a failure of willpower. It's a feature of how modern recommendation
        systems work.
      </p>

      <h2 className="mt-8 text-base font-semibold text-zinc-100 sm:text-lg">
        Why algorithms prefer your fear
      </h2>

      <p>
        Engagement is the metric. Content that reliably generates it is content that triggers
        strong emotional responses — particularly threat-based ones: outrage, fear, anxiety,
        disgust. We evolved to scan for danger, and recommendation algorithms have learned to
        exploit exactly that bias. Your feed isn't a mirror of the world. It's a distorted lens
        engineered to keep you in low-grade arousal.
      </p>

      <h2 className="mt-8 text-base font-semibold text-zinc-100 sm:text-lg">
        How Imotara helps break the loop
      </h2>

      <p>
        One of the most useful things you can do when you've been doomscrolling is to stop and
        name what you're actually feeling. That's what Imotara is built for: a pause, a space
        to articulate. Simply naming an emotion activates the prefrontal cortex and reduces
        amygdala activity — a well-documented process called affect labelling.
      </p>

      <p className="mt-8 border-l-2 border-sky-500/40 pl-4 italic text-zinc-400">
        You cannot opt out of the algorithm. But you can create moments where you choose what
        enters your inner world. Imotara is one of those moments.
      </p>
    </div>
  );
}

export default function Content({ lang }: { lang?: "en" } = {}) {
  if (lang === "en") return <EnglishContent />;
  return <KoreanContent />;
}
