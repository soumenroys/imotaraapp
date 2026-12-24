// src/lib/connect/doctorTerms.ts
// #310 DRAFT doctor terms — shown ONLY to doctors on the Connect sign-up page,
// and only while the doctor switch (NEXT_PUBLIC_CONNECT_DOCTORS) is on.
// ⚠️ DRAFT for the owner's review (24 Dec 2026). Nothing here changes the
// Wellness Companion Code of Conduct, the platform disclaimer, /terms or
// /privacy. Owner decisions behind it: verbal guidance only, no prescriptions,
// any medical system, cross-border talk as general discussion, US/Canada out.

export const DOCTOR_TERMS_VERSION = "draft-2026-12-24";

export const DOCTOR_CODE: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: "Licensed doctor",
    text: "I hold a valid registration or licence to practise in the medical system and country I have declared. I will keep it current and tell Imotara at once if it is suspended, cancelled or expires.",
  },
  {
    title: "General health discussion only",
    text: "On Imotara Connect I give general health guidance by chat, audio or video. I will not diagnose, prescribe or name medicines with doses. I will not issue reports, certificates or test orders. When a person needs examination or treatment, I will tell them to see a doctor in person.",
  },
  {
    title: "People in other countries",
    text: "I may talk with people in other countries only as general discussion, never as treatment. I follow the rules of my own licensing authority. I will not claim to be licensed where I am not.",
  },
  {
    title: "Emergencies",
    text: "If someone describes a medical emergency, or any risk to life, including thoughts of self-harm, I will tell them at once to contact their local emergency services, and I may end the session.",
  },
  {
    title: "Conduct and boundaries",
    text: "I will treat every person with dignity and respect, and keep professional boundaries at all times. No romantic, sexual or intimate conduct.",
  },
  {
    title: "Payments",
    text: "Sessions on Imotara are paid only through Imotara. I will not ask for money, gifts or payments outside the platform for a session held here. Imotara keeps a platform fee from my earnings, as shown to me at approval. If a person asks how to see me for treatment, I may tell them. Any such appointment is between us and is not part of Imotara.",
  },
  {
    title: "Privacy",
    text: "I keep everything said in a session confidential. I do not record sessions or share a person's health details with anyone, except where the law requires it.",
  },
  {
    title: "My responsibility",
    text: "I am solely responsible for the guidance I give and for following the laws and professional rules that apply to me, including professional indemnity insurance where my licensing authority requires it.",
  },
  {
    title: "Tax, indemnity, platform authority, governing law",
    text: "Items 8 to 11 of the Imotara Wellness Companion Code of Conduct (tax obligations, indemnification, platform authority, governing law and dispute resolution) apply to me in the same way.",
  },
];

export const DOCTOR_DISCLAIMER: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: "A platform for general health discussion",
    text: "Imotara Connect is a technology platform that lets people talk with independent licensed doctors for general health discussion. Imotara itself is not a hospital, clinic or healthcare provider, and no prescriptions are issued through the platform.",
  },
  {
    title: "What Imotara checks",
    text: "Before approval, Imotara checks the registration or licence details a doctor provides. Imotara does not supervise or guarantee any doctor's guidance.",
  },
  {
    title: "Limitation of liability",
    text: "To the maximum extent permitted by law, Imotara is not liable for any harm arising from guidance given in a session. Doctors are independent and responsible for their own guidance.",
  },
  {
    title: "Not for emergencies",
    text: "Imotara Connect is not for emergencies. In an emergency, people must contact their local emergency services.",
  },
];

export const DOCTOR_AGREE_GUIDANCE_ONLY =
  "I will give general health guidance only: no diagnosis, no prescriptions, no medicine doses, no reports or certificates. I will tell people to see a doctor in person for examination and treatment.";
export const DOCTOR_AGREE_CODE =
  "I have read, understood, and agree to abide by the Imotara Doctor Code of Conduct in its entirety.";
export const DOCTOR_AGREE_DISCLAIMER =
  "I have read and accept the Doctor Platform Disclaimer, and agree that I am solely responsible for the guidance I give.";
