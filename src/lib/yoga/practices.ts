// #358 (owner 28 Dec 2026): Indian yoga — postures (asanas), breathing (pranayama) and hand gestures (mudras).
// Free for everyone, in the ☰ menu, voice guided. Source: docs study ~/Documents/Imotara/Reports/
// Yoga_Feature_Study_28Dec2026.md (Ministry of AYUSH Common Yoga Protocol + standard classical practice).
//
// 🔒 Wording rules (therapist review 27 Dec, #349): never "cure", "treat", "heal", "therapy", "AI", a disease
// promise, weight loss or "detox". Say what a practice is COMMONLY PRACTISED FOR / may help you feel.
// Mudra effects are TRADITIONAL BELIEF — every mudra text says so. Tests in __tests__/yoga keep this true.
//
// 🔒 Safety rules (enforced in code, see suggest.ts):
//   • only "gentle" and "beginner" practices are ever suggested; "advanced" = browse only, no steps
//   • a practice is hidden when any of its `avoid` flags is ticked in the safety check
//   • kriyas (Neti, Nauli, Dhauti …) and breath-retention practices are not in this list at all

export type YogaKind = "posture" | "breath" | "mudra";
export type YogaLevel = "gentle" | "beginner" | "advanced";

/** The safety check (one-time, editable). Every flag is one checkbox. */
export const SAFETY_FLAGS = [
  "pregnancy", "surgery", "heart", "back", "knee", "eye", "hernia", "epilepsy", "vertigo", "period",
] as const;
export type SafetyFlag = (typeof SAFETY_FLAGS)[number];

/** One spoken step. `hold` = seconds of quiet after it is said (the person holds / breathes). */
export type YogaStep = { say: string; hold?: number };

/** Breathing rounds: the calm circle grows on the in-breath. Seconds per phase. */
export type BreathRounds = { count: number; inhale: number; hold?: number; exhale: number; inCue: string; outCue: string };

export type YogaPractice = {
  id: string;
  kind: YogaKind;
  level: YogaLevel;
  /** Latin-script Sanskrit name, as commonly written */
  name: string;
  /** Devanagari */
  deva: string;
  /** Plain English name */
  common: string;
  /** About how long, for the card */
  minutes: number;
  /** One line under the name on a card */
  short: string;
  /** "Why people do it" (posture/breath) or "Traditional belief" (mudra) — never a medical promise */
  why: string;
  /** Spoken + shown steps. Advanced practices have none (learn from a teacher). */
  steps: YogaStep[];
  /** Breathing practices: the guided rounds after the steps */
  rounds?: BreathRounds;
  /** Mudras: quiet minutes with the gesture after the steps */
  holdMinutes?: number;
  /** "Not for you if" — shown as a list */
  notFor: string[];
  /** Hidden when any of these is ticked */
  avoid: SafetyFlag[];
  /** Under 18: only practices marked teenOk are shown — the gentle set only (owner 02 Jan 2027, study §7: no beginner poses, no fast breathing, no breath holds) */
  teenOk: boolean;
};

const MUDRA_NOTE = "In yoga tradition this gesture is believed to";

// ───────────────────────────── POSTURES ─────────────────────────────
const POSTURES: YogaPractice[] = [
  {
    id: "tadasana", kind: "posture", level: "gentle", name: "Tadasana", deva: "ताड़ासन", common: "Palm tree pose", minutes: 1,
    short: "Stand tall and stretch upward.", why: "Commonly practised to stand taller and feel more awake — a calm way to start.",
    steps: [
      { say: "Stand with your feet together and your arms by your sides." },
      { say: "Breathe in and raise both arms overhead. Interlock your fingers, palms facing up." },
      { say: "If it feels steady, rise onto your toes and stretch up.", hold: 10 },
      { say: "Breathe out, lower your heels and your arms." },
      { say: "Once more: breathe in and stretch up.", hold: 10 },
      { say: "Breathe out and come down. Stand still for a moment.", hold: 4 },
    ],
    notFor: ["Vertigo or dizziness — keep your heels on the floor", "Poor balance — stand near a wall"],
    avoid: [], teenOk: true,
  },
  {
    id: "vrikshasana", kind: "posture", level: "beginner", name: "Vrikshasana", deva: "वृक्षासन", common: "Tree pose", minutes: 2,
    short: "Balance on one leg, palms together.", why: "Commonly practised for balance and focus — holding still gives a busy mind one thing to do.",
    steps: [
      { say: "Stand tall. Shift your weight onto your left foot." },
      { say: "Place your right sole on the inside of your left thigh or calf. Never on the knee." },
      { say: "Join your palms in front of your chest, or raise them overhead." },
      { say: "Fix your gaze on one point and breathe slowly.", hold: 20 },
      { say: "Lower your foot and arms. Now the other side: stand on your right foot." },
      { say: "Left sole on the inside of your right thigh or calf. Palms together.", hold: 20 },
      { say: "Come down slowly and stand still.", hold: 3 },
    ],
    notFor: ["Vertigo or often dizzy", "Knee or ankle injury", "Poor balance — practise near a wall"],
    avoid: ["vertigo", "knee"], teenOk: false,
  },
  {
    id: "pada-hastasana", kind: "posture", level: "beginner", name: "Pada Hastasana", deva: "पादहस्तासन", common: "Hands to feet", minutes: 1,
    short: "A soft forward fold, knees bent.", why: "Commonly practised to stretch the back of the legs and let go of tension.",
    steps: [
      { say: "Stand with your feet a little apart. Breathe in and raise your arms." },
      { say: "Breathe out and fold forward from the hips. Keep your knees soft." },
      { say: "Let your hands rest on your shins, ankles or the floor — wherever they reach.", hold: 15 },
      { say: "Breathe in and roll up slowly, head last.", hold: 3 },
    ],
    notFor: ["Slipped disc or bad back pain", "High blood pressure or heart condition", "Glaucoma", "Vertigo", "Pregnancy", "Recent surgery", "Hernia"],
    avoid: ["back", "heart", "eye", "vertigo", "pregnancy", "surgery", "hernia"], teenOk: false,
  },
  {
    id: "ardha-chakrasana", kind: "posture", level: "beginner", name: "Ardha Chakrasana", deva: "अर्धचक्रासन", common: "Half wheel (standing back bend)", minutes: 1,
    short: "Hands on the lower back, open the chest.", why: "Commonly practised to open the chest — a counter to sitting hunched at a desk.",
    steps: [
      { say: "Stand with your feet together. Place your hands on your lower back, fingers pointing down." },
      { say: "Breathe in and gently bend backward, opening your chest. Keep your neck relaxed." },
      { say: "Breathe normally and hold.", hold: 10 },
      { say: "Breathe out and come back up to standing.", hold: 3 },
    ],
    notFor: ["Vertigo or dizziness", "High blood pressure", "Neck or back injury", "Recent abdominal surgery", "Pregnancy"],
    avoid: ["vertigo", "heart", "back", "surgery", "pregnancy"], teenOk: false,
  },
  {
    id: "trikonasana", kind: "posture", level: "beginner", name: "Trikonasana", deva: "त्रिकोणासन", common: "Triangle pose", minutes: 2,
    short: "A wide side stretch.", why: "Commonly practised to stretch the sides of the body and feel energised.",
    steps: [
      { say: "Stand with your feet wide apart. Raise your arms out to the sides, level with your shoulders." },
      { say: "Breathe out and bend to the right. Rest your right hand on your shin. Left arm points up." },
      { say: "Look ahead, or up at your left hand if your neck is comfortable.", hold: 15 },
      { say: "Breathe in and come up. Now breathe out and bend to the left.", hold: 15 },
      { say: "Breathe in, come up and lower your arms.", hold: 3 },
    ],
    notFor: ["Vertigo or low blood pressure", "Neck problem — look down instead", "Back pain flare-up", "Recent surgery"],
    avoid: ["vertigo", "back", "surgery"], teenOk: false,
  },
  {
    id: "utkatasana", kind: "posture", level: "beginner", name: "Utkatasana", deva: "उत्कटासन", common: "Chair pose", minutes: 1,
    short: "Sit back as if on a chair.", why: "Commonly practised to warm up the legs and feel more energy.",
    steps: [
      { say: "Stand with your feet hip-width apart. Stretch your arms forward." },
      { say: "Bend your knees and sit back, as if onto a chair. Keep your knees behind your toes." },
      { say: "Breathe steadily and hold.", hold: 12 },
      { say: "Straighten your legs and lower your arms. Rest.", hold: 3 },
    ],
    notFor: ["Knee or hip problem", "High blood pressure — keep it short"],
    avoid: ["knee"], teenOk: false,
  },
  {
    id: "virabhadrasana", kind: "posture", level: "beginner", name: "Virabhadrasana", deva: "वीरभद्रासन", common: "Warrior pose", minutes: 2,
    short: "A strong lunge, arms out wide.", why: "Commonly practised for strength and stamina — many people say it helps them feel steady and confident.",
    steps: [
      { say: "Step your feet wide. Turn your right foot out." },
      { say: "Bend your right knee over your ankle. Stretch your arms out to the sides and look past your right hand.", hold: 15 },
      { say: "Straighten the leg. Turn to the left side and bend your left knee.", hold: 15 },
      { say: "Straighten, lower your arms and step your feet together.", hold: 3 },
    ],
    notFor: ["Knee or hip problem", "Bad back pain", "High blood pressure — keep your arms low"],
    avoid: ["knee", "back"], teenOk: false,
  },
  {
    id: "malasana", kind: "posture", level: "beginner", name: "Malasana", deva: "मालासन", common: "Garland squat", minutes: 1,
    short: "A deep squat, palms together.", why: "Commonly practised to open the hips; traditionally also done for comfortable digestion.",
    steps: [
      { say: "Stand with your feet wider than your hips, toes turned out." },
      { say: "Bend your knees and lower into a squat, as deep as is comfortable." },
      { say: "Join your palms and press your elbows gently against your inner knees.", hold: 20 },
      { say: "Place your hands on the floor and come up slowly.", hold: 3 },
    ],
    notFor: ["Knee or hip problem", "Late pregnancy"],
    avoid: ["knee", "pregnancy"], teenOk: false,
  },
  {
    id: "sukhasana", kind: "posture", level: "gentle", name: "Sukhasana", deva: "सुखासन", common: "Easy sitting pose", minutes: 2,
    short: "Sit cross-legged, spine tall.", why: "The base seat for breathing and quiet sitting.",
    steps: [
      { say: "Sit cross-legged on the floor, or sit on a chair with your feet flat." },
      { say: "Let your spine be tall and your shoulders soft. Hands rest on your knees." },
      { say: "Close your eyes and breathe slowly.", hold: 60 },
      { say: "Open your eyes slowly.", hold: 2 },
    ],
    notFor: ["Knee or hip pain — use a chair"],
    avoid: [], teenOk: true,
  },
  {
    id: "vajrasana", kind: "posture", level: "gentle", name: "Vajrasana", deva: "वज्रासन", common: "Thunderbolt pose", minutes: 3,
    short: "Kneel and sit back on your heels.", why: "A calm sitting pose; traditionally the one pose practised after meals for comfortable digestion.",
    steps: [
      { say: "Kneel on a soft surface, knees together." },
      { say: "Sit back on your heels. Rest your hands on your thighs. Keep your spine tall." },
      { say: "Breathe slowly and stay.", hold: 60 },
      { say: "Lean forward, come onto your knees and stretch your legs out.", hold: 3 },
    ],
    notFor: ["Knee or ankle injury", "Varicose veins — keep it short"],
    avoid: ["knee"], teenOk: true,
  },
  {
    id: "baddha-konasana", kind: "posture", level: "gentle", name: "Baddha Konasana", deva: "बद्धकोणासन", common: "Butterfly pose", minutes: 1,
    short: "Soles together, knees relax down.", why: "Commonly practised to open the hips; many people find it comfortable during period cramps.",
    steps: [
      { say: "Sit with your legs out. Bend your knees and bring the soles of your feet together." },
      { say: "Hold your feet. Let your knees relax down. Keep your back tall." },
      { say: "Gently flutter your knees up and down, like wings.", hold: 20 },
      { say: "Stop, and let your knees rest. Stretch your legs out.", hold: 3 },
    ],
    notFor: ["Hip or groin injury"],
    avoid: ["knee"], teenOk: true,
  },
  {
    id: "gomukhasana", kind: "posture", level: "beginner", name: "Gomukhasana", deva: "गोमुखासन", common: "Cow face arms", minutes: 1,
    short: "Hook your hands behind your back.", why: "Commonly practised to stretch stiff shoulders.",
    steps: [
      { say: "Sit tall. Raise your right arm, bend the elbow and let your hand drop behind your neck." },
      { say: "Bring your left hand behind your back from below. Hook your fingers, or hold a cloth between your hands.", hold: 15 },
      { say: "Release. Now the other side: left arm up, right arm from below.", hold: 15 },
      { say: "Release and shake out your arms.", hold: 2 },
    ],
    notFor: ["Shoulder injury"],
    avoid: ["surgery"], teenOk: false,
  },
  {
    id: "ardha-ustrasana", kind: "posture", level: "beginner", name: "Ardha Ustrasana", deva: "अर्ध उष्ट्रासन", common: "Half camel", minutes: 1,
    short: "Kneel and open the chest.", why: "Commonly practised to open the chest and improve posture.",
    steps: [
      { say: "Kneel with your knees hip-width apart. Place your hands on your lower back." },
      { say: "Breathe in and gently lift and open your chest. Keep your neck relaxed.", hold: 10 },
      { say: "Breathe out and come back up slowly. Sit on your heels.", hold: 4 },
    ],
    notFor: ["Neck or back injury", "High blood pressure", "Vertigo", "Hernia", "Recent abdominal surgery", "Pregnancy", "Knee problem"],
    avoid: ["back", "heart", "vertigo", "hernia", "surgery", "pregnancy", "knee"], teenOk: false,
  },
  {
    id: "shashankasana", kind: "posture", level: "gentle", name: "Shashankasana", deva: "शशांकासन", common: "Hare pose (child's pose)", minutes: 1,
    short: "Fold forward and rest.", why: "Commonly practised for deep rest — many people find it settling after crying or anger.",
    steps: [
      { say: "Kneel and sit back on your heels." },
      { say: "Breathe in and raise both arms." },
      { say: "Breathe out and fold forward. Rest your forehead on the floor, arms long in front of you." },
      { say: "Stay here and breathe slowly. Let your back soften with each breath out.", hold: 40 },
      { say: "Breathe in and come up slowly.", hold: 3 },
    ],
    notFor: ["Knee injury", "Late pregnancy — keep your knees wide", "Glaucoma — keep it short", "High blood pressure — rest your forehead on a cushion"],
    avoid: ["knee", "eye"], teenOk: true,
  },
  {
    id: "uttana-mandukasana", kind: "posture", level: "beginner", name: "Uttana Mandukasana", deva: "उत्तान मंडूकासन", common: "Stretched frog", minutes: 1,
    short: "Arms behind the head, chest open.", why: "Commonly practised to stretch the chest and shoulders and breathe more deeply.",
    steps: [
      { say: "Sit on your heels with your knees wide apart." },
      { say: "Lift your right arm over your head and rest your hand near your left shoulder." },
      { say: "Lift your left arm over your head and rest your hand near your right shoulder. Breathe deeply.", hold: 15 },
      { say: "Lower your arms, one at a time.", hold: 2 },
    ],
    notFor: ["Shoulder or neck injury", "Knee problem"],
    avoid: ["knee", "surgery"], teenOk: false,
  },
  {
    id: "vakrasana", kind: "posture", level: "beginner", name: "Vakrasana", deva: "वक्रासन", common: "Seated twist", minutes: 1,
    short: "A gentle twist from the waist.", why: "Commonly practised to loosen the back; traditionally also done for digestion.",
    steps: [
      { say: "Sit with your legs out. Bend your right knee and place the foot beside your left knee." },
      { say: "Wrap your left arm around your right knee and place your right hand behind you. Breathe out and turn gently to the right, looking over your right shoulder.", hold: 15 },
      { say: "Breathe in and come back to the centre. Now bend your left knee and turn to the left the same way.", hold: 15 },
      { say: "Come back and stretch both legs out.", hold: 2 },
    ],
    notFor: ["Slipped disc or bad back pain", "Pregnancy", "Recent abdominal surgery", "Hernia"],
    avoid: ["back", "pregnancy", "surgery", "hernia"], teenOk: false,
  },
  {
    id: "paschimottanasana", kind: "posture", level: "beginner", name: "Paschimottanasana", deva: "पश्चिमोत्तानासन", common: "Seated forward bend", minutes: 1,
    short: "Fold over your legs, knees soft.", why: "Commonly practised to feel calmer — a quiet stretch for the back of the body.",
    steps: [
      { say: "Sit with your legs straight out in front. Breathe in and raise your arms." },
      { say: "Breathe out and fold forward from the hips. Knees can stay soft." },
      { say: "Hold your shins or feet. Let your head relax. Breathe slowly.", hold: 25 },
      { say: "Breathe in and roll up slowly.", hold: 3 },
    ],
    notFor: ["Slipped disc or sciatica", "Pregnancy", "Hernia", "Asthma attack", "Recent abdominal surgery", "Glaucoma", "High blood pressure or heart condition"],
    avoid: ["back", "pregnancy", "hernia", "surgery", "eye", "heart"], teenOk: false,
  },
  {
    id: "marjariasana", kind: "posture", level: "gentle", name: "Marjariasana", deva: "मार्जरीआसन", common: "Cat–cow", minutes: 2,
    short: "Round and arch your back with the breath.", why: "Commonly practised to move the spine gently with the breath; many find it eases period discomfort and a stiff back.",
    steps: [
      { say: "Come onto your hands and knees. Hands under your shoulders, knees under your hips." },
      { say: "Breathe in: let your belly drop, lift your head and look up.", hold: 3 },
      { say: "Breathe out: round your back up and tuck your chin.", hold: 3 },
      { say: "Keep going at your own pace — in, look up; out, round the back.", hold: 30 },
      { say: "Come back to a flat back and sit on your heels.", hold: 3 },
    ],
    notFor: ["Wrist pain — make fists", "Knee pain — use padding", "Neck problem — small movements only"],
    avoid: ["surgery"], teenOk: true,
  },
  {
    id: "simhasana", kind: "posture", level: "gentle", name: "Simhasana", deva: "सिंहासन", common: "Lion pose", minutes: 1,
    short: "A big breath out with a roar.", why: "Commonly practised to release tension in the face and jaw — and to let off steam.",
    steps: [
      { say: "Kneel and sit on your heels. Spread your fingers on your knees." },
      { say: "Breathe in through your nose." },
      { say: "Open your mouth wide, stick out your tongue, look up — and breathe out with a loud haaa.", hold: 3 },
      { say: "Once more: breathe in… and roar.", hold: 3 },
      { say: "One last time.", hold: 3 },
      { say: "Relax your face and sit quietly.", hold: 4 },
    ],
    notFor: ["Recent jaw or face surgery", "Knee problem — sit on a chair instead"],
    avoid: [], teenOk: true,
  },
  {
    id: "makarasana", kind: "posture", level: "gentle", name: "Makarasana", deva: "मकरासन", common: "Crocodile pose", minutes: 2,
    short: "Lie on your front and rest.", why: "Commonly practised to relax the back between other poses.",
    steps: [
      { say: "Lie on your stomach. Fold your arms and rest your forehead on them." },
      { say: "Let your legs be apart, heels turned in. Breathe into your belly.", hold: 60 },
      { say: "Turn to one side and get up slowly.", hold: 2 },
    ],
    notFor: ["Pregnancy", "Recent abdominal surgery"],
    avoid: ["pregnancy", "surgery"], teenOk: true,
  },
  {
    id: "bhujangasana", kind: "posture", level: "beginner", name: "Bhujangasana", deva: "भुजंगासन", common: "Cobra pose", minutes: 1,
    short: "Lift your chest from the floor.", why: "Commonly practised to open the chest and strengthen the back; many people say it lifts their energy.",
    steps: [
      { say: "Lie on your stomach. Place your hands under your shoulders, elbows close to your body." },
      { say: "Breathe in and lift your head and chest a little. Keep your elbows bent and your belly on the floor.", hold: 12 },
      { say: "Breathe out and come down slowly. Rest your cheek on your hands.", hold: 5 },
    ],
    notFor: ["Pregnancy", "Hernia", "Recent abdominal surgery", "Back pain flare-up"],
    avoid: ["pregnancy", "hernia", "surgery", "back"], teenOk: false,
  },
  {
    id: "shalabhasana", kind: "posture", level: "beginner", name: "Ardha Shalabhasana", deva: "अर्धशलभासन", common: "Half locust", minutes: 1,
    short: "Lift one leg at a time, lying face down.", why: "Commonly practised to strengthen the lower back.",
    steps: [
      { say: "Lie on your stomach, chin on the floor. Place your hands under your thighs." },
      { say: "Breathe in and lift your right leg, keeping it straight.", hold: 8 },
      { say: "Breathe out and lower it. Now lift your left leg.", hold: 8 },
      { say: "Lower it and rest.", hold: 4 },
    ],
    notFor: ["High blood pressure or heart condition", "Pregnancy", "Hernia", "Back pain flare-up", "Recent surgery"],
    avoid: ["heart", "pregnancy", "hernia", "back", "surgery"], teenOk: false,
  },
  {
    id: "setu-bandhasana", kind: "posture", level: "beginner", name: "Setu Bandhasana", deva: "सेतुबंधासन", common: "Bridge pose", minutes: 1,
    short: "Lift your hips, lying on your back.", why: "Commonly practised to open the chest and strengthen the back and legs.",
    steps: [
      { say: "Lie on your back. Bend your knees and place your feet near your hips." },
      { say: "Breathe in and lift your hips. Arms stay on the floor.", hold: 12 },
      { say: "Breathe out and lower your back down slowly.", hold: 5 },
    ],
    notFor: ["Neck problem", "Back pain flare-up", "Late pregnancy", "Recent abdominal surgery", "Hernia or stomach ulcer"],
    avoid: ["back", "pregnancy", "surgery", "hernia"], teenOk: false,
  },
  {
    id: "pavanamuktasana", kind: "posture", level: "gentle", name: "Pavanamuktasana", deva: "पवनमुक्तासन", common: "Knee to chest", minutes: 1,
    short: "Hug your knee to your chest.", why: "Traditionally practised for bloating and to release the lower back.",
    steps: [
      { say: "Lie on your back with your legs straight." },
      { say: "Breathe out, bend your right knee and hug it towards your chest. Keep your head down.", hold: 15 },
      { say: "Breathe in and release. Breathe out and hug your left knee.", hold: 15 },
      { say: "Release and stretch both legs out.", hold: 3 },
    ],
    notFor: ["Pregnancy", "Hernia", "Recent abdominal surgery"],
    avoid: ["pregnancy", "hernia", "surgery"], teenOk: true,
  },
  {
    id: "supta-baddha-konasana", kind: "posture", level: "gentle", name: "Supta Baddha Konasana", deva: "सुप्त बद्धकोणासन", common: "Reclining butterfly", minutes: 3,
    short: "Lie back, soles together, knees open.", why: "Commonly practised for deep relaxation; many find it comfortable during periods.",
    steps: [
      { say: "Lie on your back. Bring the soles of your feet together and let your knees fall open." },
      { say: "Put cushions under your knees if you like. Rest your hands on your belly." },
      { say: "Breathe slowly and let your body be heavy.", hold: 90 },
      { say: "Bring your knees together and roll to one side.", hold: 3 },
    ],
    notFor: ["Hip or groin injury — use more cushions", "Late pregnancy — raise your upper body on cushions"],
    avoid: [], teenOk: true,
  },
  {
    id: "viparita-karani", kind: "posture", level: "beginner", name: "Viparita Karani", deva: "विपरीत करणी", common: "Legs up the wall", minutes: 3,
    short: "Rest with your legs up a wall.", why: "Commonly practised to rest tired legs and settle down before sleep.",
    steps: [
      { say: "Sit sideways next to a wall. Lie back and swing your legs up the wall." },
      { say: "Move your hips close to the wall. Arms rest by your sides." },
      { say: "Close your eyes and breathe slowly.", hold: 120 },
      { say: "Bend your knees, roll to one side and sit up slowly.", hold: 3 },
    ],
    notFor: ["Glaucoma or eye condition", "Uncontrolled high blood pressure", "During your period", "Late pregnancy", "Hernia", "Recent surgery"],
    avoid: ["eye", "heart", "period", "pregnancy", "hernia", "surgery"], teenOk: false,
  },
  {
    id: "shavasana", kind: "posture", level: "gentle", name: "Shavasana", deva: "शवासन", common: "Total rest", minutes: 5,
    short: "Lie flat and let everything go.", why: "Commonly practised for deep relaxation — often used to fall asleep more easily.",
    steps: [
      { say: "Lie flat on your back. Let your arms rest away from your body, palms up." },
      { say: "Let your feet fall open. Close your eyes." },
      { say: "Relax your feet… your legs… your belly… your hands… your shoulders… your face.", hold: 20 },
      { say: "Just breathe. Nothing to do.", hold: 150 },
      { say: "Move your fingers and toes. Roll to your side and sit up slowly.", hold: 3 },
    ],
    notFor: ["Late pregnancy — lie on your left side", "Back pain — put a pillow under your knees"],
    avoid: [], teenOk: true,
  },
  // Advanced: browse only, never suggested, no steps — learn from a teacher.
  ...([
    ["dhanurasana", "Dhanurasana", "धनुरासन", "Bow pose"],
    ["matsyasana", "Matsyasana", "मत्स्यासन", "Fish pose"],
    ["padmasana", "Padmasana", "पद्मासन", "Lotus pose"],
    ["sarvangasana", "Sarvangasana", "सर्वांगासन", "Shoulder stand"],
    ["halasana", "Halasana", "हलासन", "Plough pose"],
    ["sirsasana", "Sirsasana", "शीर्षासन", "Headstand"],
  ] as const).map(([id, name, deva, common]): YogaPractice => ({
    id, kind: "posture", level: "advanced", name, deva, common, minutes: 0,
    short: "Learn from a certified yoga teacher.", why: "A classical posture that needs a teacher's guidance.",
    steps: [], notFor: ["Please learn this only with a certified yoga teacher"],
    avoid: ["pregnancy", "surgery", "heart", "back", "eye", "vertigo", "period", "hernia", "knee"], teenOk: false,
  })),
];

// ───────────────────────────── BREATHING ─────────────────────────────
const BREATHS: YogaPractice[] = [
  {
    id: "dirgha", kind: "breath", level: "gentle", name: "Dirgha Shwasa", deva: "दीर्घ श्वास", common: "Three-part breath", minutes: 3,
    short: "Slow breath into belly, ribs and chest.", why: "Commonly practised to settle down and slow the breath.",
    steps: [
      { say: "Sit comfortably, or lie down. Rest one hand on your belly." },
      { say: "Breathe in slowly: first the belly rises, then the ribs, then the chest." },
      { say: "Breathe out slowly in the same order: chest, ribs, belly." },
    ],
    rounds: { count: 8, inhale: 5, exhale: 6, inCue: "Breathe in", outCue: "Breathe out" },
    notFor: [], avoid: [], teenOk: true,
  },
  {
    id: "anulom-vilom", kind: "breath", level: "gentle", name: "Anulom Vilom", deva: "अनुलोम विलोम", common: "Alternate nostril breathing", minutes: 4,
    short: "Breathe through one nostril at a time.", why: "Commonly practised to feel calm and balanced — often before study or sleep.",
    steps: [
      { say: "Sit tall. Rest your left hand on your knee." },
      { say: "Use your right thumb to close your right nostril, and your ring finger to close the left." },
      { say: "Close the right nostril and breathe in through the left." },
      { say: "Close the left, open the right, and breathe out through the right. Then breathe in through the right, and out through the left. That is one round." },
    ],
    rounds: { count: 10, inhale: 4, exhale: 6, inCue: "In", outCue: "Switch, and out" },
    notFor: ["Blocked nose — try three-part breath instead"], avoid: [], teenOk: true,
  },
  {
    id: "bhramari", kind: "breath", level: "gentle", name: "Bhramari", deva: "भ्रामरी", common: "Humming bee breath", minutes: 3,
    short: "A long, low hum on each out-breath.", why: "Commonly practised to quiet a racing mind — often used before sleep or when angry.",
    steps: [
      { say: "Sit comfortably and close your eyes." },
      { say: "You can gently close your ears with your thumbs, or keep your hands on your knees." },
      { say: "Breathe in through your nose. Then breathe out with a long, low humming sound: mmm." },
    ],
    rounds: { count: 7, inhale: 4, exhale: 8, inCue: "Breathe in", outCue: "Hum… mmm" },
    notFor: ["Ear infection — don't press your ears"], avoid: [], teenOk: true,
  },
  {
    id: "ujjayi", kind: "breath", level: "beginner", name: "Ujjayi", deva: "उज्जायी", common: "Ocean breath", minutes: 3,
    short: "A slow breath with a soft ocean sound.", why: "Commonly practised for focus and to slow the breath down.",
    steps: [
      { say: "Sit tall. Gently narrow the back of your throat, as if fogging a mirror with your mouth closed." },
      { say: "Breathe in and out through your nose with a soft ocean sound." },
    ],
    rounds: { count: 8, inhale: 5, exhale: 6, inCue: "In", outCue: "Out" },
    notFor: ["Low blood pressure — keep it gentle", "Feeling dizzy — stop"], avoid: ["vertigo"], teenOk: false,
  },
  {
    id: "shitali", kind: "breath", level: "gentle", name: "Shitali", deva: "शीतली", common: "Cooling breath", minutes: 2,
    short: "Breathe in through a rolled tongue.", why: "Commonly practised to cool down — many use it when angry or irritated.",
    steps: [
      { say: "Sit comfortably. Roll your tongue into a tube and let it peek out of your lips." },
      { say: "If you can't roll your tongue, rest your teeth together and breathe in through them instead." },
      { say: "Breathe in through the tongue. Close your mouth and breathe out through your nose." },
    ],
    rounds: { count: 8, inhale: 4, exhale: 6, inCue: "Cool breath in", outCue: "Out through the nose" },
    notFor: ["Low blood pressure", "Cold, cough or asthma", "Cold weather"], avoid: [], teenOk: true,
  },
  {
    id: "sama-vritti", kind: "breath", level: "gentle", name: "Sama Vritti", deva: "सम वृत्ति", common: "Even breathing", minutes: 3,
    short: "Breathe in and out for the same count.", why: "Commonly practised to feel steady under stress — before an exam or an interview.",
    steps: [
      { say: "Sit comfortably. Breathe through your nose." },
      { say: "Breathe in for a count of four, and out for a count of four. No holding." },
    ],
    rounds: { count: 10, inhale: 4, exhale: 4, inCue: "In, two, three, four", outCue: "Out, two, three, four" },
    notFor: [], avoid: [], teenOk: true,
  },
  {
    id: "chandra-bhedana", kind: "breath", level: "beginner", name: "Chandra Bhedana", deva: "चन्द्र भेदन", common: "Left nostril breathing", minutes: 3,
    short: "In through the left nostril, out through the right.", why: "Traditionally practised to calm down before sleep.",
    steps: [
      { say: "Sit tall. Close your right nostril with your right thumb." },
      { say: "Breathe in through the left nostril. Close it with your ring finger, open the right, and breathe out." },
    ],
    rounds: { count: 8, inhale: 4, exhale: 6, inCue: "In through the left", outCue: "Out through the right" },
    notFor: ["Blocked nose", "Low blood pressure"], avoid: [], teenOk: false,
  },
  {
    id: "kapalabhati", kind: "breath", level: "beginner", name: "Kapalabhati", deva: "कपालभाति", common: "Skull-shining breath", minutes: 2,
    short: "Quick breaths out by pulling the belly in.", why: "Commonly practised in the morning to feel alert and energised. Empty stomach only.",
    steps: [
      { say: "Sit tall on an empty stomach." },
      { say: "Breathe out sharply through your nose by pulling your belly in. Let the breath in happen by itself." },
      { say: "Do 20 quick breaths, then rest and breathe normally. Stop if you feel dizzy." },
    ],
    rounds: { count: 2, inhale: 10, exhale: 25, inCue: "Rest and breathe normally. Then breathe in deeply", outCue: "Now quick breaths out through the nose, pulling the belly in. Twenty of them, at your own pace." },
    notFor: ["High blood pressure or heart condition", "Pregnancy", "During your period", "Hernia or stomach ulcer", "Recent abdominal surgery", "Epilepsy", "Glaucoma", "Slipped disc", "Anxiety or panic attacks", "Under 18"],
    avoid: ["heart", "pregnancy", "period", "hernia", "surgery", "epilepsy", "eye", "back", "vertigo"], teenOk: false,
  },
  {
    id: "udgeeth", kind: "breath", level: "gentle", name: "Udgeeth", deva: "उद्गीथ", common: "Om chanting", minutes: 2,
    short: "A long 'Ooo… mmm' on each out-breath.", why: "Commonly practised for calm and steadiness. You can hum a plain 'mmm' if you prefer.",
    steps: [
      { say: "Sit comfortably and close your eyes." },
      { say: "Breathe in deeply. As you breathe out, chant a long Ooo… that becomes mmm. Or simply hum." },
    ],
    rounds: { count: 5, inhale: 4, exhale: 10, inCue: "Breathe in", outCue: "Ooo… mmm" },
    notFor: [], avoid: [], teenOk: true,
  },
  // Advanced breathing: browse only
  ...([
    ["bhastrika", "Bhastrika", "भस्त्रिका", "Bellows breath"],
    ["nadi-shodhana-kumbhaka", "Nadi Shodhana with breath holding", "नाड़ी शोधन (कुम्भक)", "Alternate nostril with retention"],
  ] as const).map(([id, name, deva, common]): YogaPractice => ({
    id, kind: "breath", level: "advanced", name, deva, common, minutes: 0,
    short: "Learn from a certified yoga teacher.", why: "A strong classical practice that needs a teacher's guidance.",
    steps: [], notFor: ["Please learn this only with a certified yoga teacher"],
    avoid: ["pregnancy", "surgery", "heart", "epilepsy", "eye", "vertigo", "hernia", "period", "back"], teenOk: false,
  })),
];

// ───────────────────────────── MUDRAS ─────────────────────────────
const mudra = (id: string, name: string, deva: string, common: string, how: string, belief: string, short: string, minutes = 5, notFor: string[] = [], avoid: SafetyFlag[] = []): YogaPractice => ({
  id, kind: "mudra", level: "gentle", name, deva, common, minutes, short,
  why: `${MUDRA_NOTE} ${belief}. It is not a medical treatment.`,
  steps: [
    { say: "Sit comfortably, on the floor or on a chair. Let your spine be tall." },
    { say: how },
    { say: "Rest your hands on your knees or in your lap. Close your eyes and breathe slowly." },
  ],
  holdMinutes: minutes,
  notFor: ["Never use a mudra instead of medical care", ...notFor], avoid, teenOk: true,
});

const MUDRAS: YogaPractice[] = [
  mudra("gyan", "Gyan mudra", "ज्ञान मुद्रा", "Gesture of calm", "Touch the tip of your index finger to the tip of your thumb. Keep the other three fingers straight and relaxed, palms up.", "calm the mind and help focus", "Index finger meets the thumb."),
  mudra("prana", "Prana mudra", "प्राण मुद्रा", "Gesture of energy", "Touch the tips of your ring and little fingers to the tip of your thumb. Keep the other two fingers straight.", "bring fresh energy", "Ring and little fingers meet the thumb."),
  mudra("apana", "Apana mudra", "अपान मुद्रा", "Gesture of letting go", "Touch the tips of your middle and ring fingers to the tip of your thumb. Keep the others straight.", "help let go and support comfortable digestion", "Middle and ring fingers meet the thumb."),
  mudra("vayu", "Vayu mudra", "वायु मुद्रा", "Gesture of stillness", "Fold your index finger to the base of your thumb, and press it lightly with your thumb. Other fingers straight.", "calm restlessness", "Index folded under the thumb."),
  mudra("prithvi", "Prithvi mudra", "पृथ्वी मुद्रा", "Gesture of grounding", "Touch the tip of your ring finger to the tip of your thumb. Keep the other fingers straight.", "help you feel grounded and steady", "Ring finger meets the thumb."),
  mudra("surya", "Surya mudra", "सूर्य मुद्रा", "Gesture of warmth", "Fold your ring finger to the base of your thumb, and press it lightly with your thumb.", "bring warmth and energy", "Ring finger folded under the thumb.", 5, ["Fever or feeling overheated"]),
  mudra("varuna", "Varuna mudra", "वरुण मुद्रा", "Gesture of flow", "Touch the tip of your little finger to the tip of your thumb. Keep the others straight.", "bring balance", "Little finger meets the thumb."),
  mudra("shunya", "Shunya mudra", "शून्य मुद्रा", "Gesture of quiet", "Fold your middle finger to the base of your thumb, and press it lightly with your thumb.", "bring quietness", "Middle finger folded under the thumb."),
  mudra("apana-vayu", "Apana Vayu mudra", "अपान वायु मुद्रा", "Gesture of ease", "Fold your index finger to the base of your thumb. Touch the tips of your middle and ring fingers to your thumb.", "bring a feeling of ease. If you ever have chest pain, call emergency help — never rely on a gesture", "Index folded; middle and ring meet the thumb."),
  mudra("dhyana", "Dhyana mudra", "ध्यान मुद्रा", "Gesture of meditation", "Rest your right hand on your left hand in your lap, palms up, and let your thumbs touch.", "bring inner quiet", "Hands rest in the lap, thumbs touching."),
  mudra("anjali", "Anjali mudra", "अंजलि मुद्रा", "Gesture of gratitude", "Press your palms together in front of your heart.", "bring gratitude and a sense of being centred", "Palms together at the heart.", 2),
  mudra("adi", "Adi mudra", "आदि मुद्रा", "First gesture", "Tuck your thumb into your palm and fold your fingers gently over it, like a soft fist.", "bring a feeling of calm", "Thumb tucked inside a soft fist."),
  mudra("hakini", "Hakini mudra", "हाकिनी मुद्रा", "Gesture of focus", "Bring the fingertips of both hands together in front of you, making a small dome.", "help focus", "All fingertips touching."),
  mudra("kubera", "Kubera mudra", "कुबेर मुद्रा", "Gesture of intention", "Join the tips of your thumb, index and middle fingers. Fold your ring and little fingers into your palm.", "help set a clear intention and feel confident", "Thumb, index and middle tips together."),
  mudra("ganesha", "Ganesha mudra", "गणेश मुद्रा", "Gesture of courage", "Hook your fingers together in front of your chest. As you breathe out, gently pull outward without letting go.", "bring courage and open the chest", "Fingers hooked at the chest.", 2),
  mudra("shankh", "Shankh mudra", "शंख मुद्रा", "Conch gesture", "Wrap your right fingers around your left thumb. Touch your right thumb to your left middle finger, like a conch shell.", "calm the voice and throat — often before speaking", "Hands form a conch shell."),
  mudra("bhairava", "Bhairava mudra", "भैरव मुद्रा", "Gesture of balance", "Rest your right hand on your left hand in your lap, palms up.", "bring balance and steadiness", "Right hand resting in the left."),
  mudra("linga", "Linga mudra", "लिंग मुद्रा", "Gesture of inner heat", "Interlock your fingers and keep your left thumb up, circled by your right thumb and index finger.", "bring inner warmth — practised on cold days", "Fingers interlocked, one thumb up.", 3, ["Fever", "High blood pressure", "Pregnancy"], ["heart", "pregnancy"]),
];

export const PRACTICES: YogaPractice[] = [...POSTURES, ...BREATHS, ...MUDRAS];
export const PRACTICE_BY_ID: Record<string, YogaPractice> = Object.fromEntries(PRACTICES.map((p) => [p.id, p]));
