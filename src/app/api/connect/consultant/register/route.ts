
// POST /api/connect/consultant/register
// Auth required. Creates a pending consultant application.
// Body: { display_name, gender, role_category?, photo_url?, bio, expertise_tags, languages,
//         rate_per_min, currency_code, availability_note?, coc_agreed, family_only? }

import { legalNameEnabled, validateLegalName, normalizeLegalName } from "@/lib/connect/legalName";
import { NextRequest, NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { connectAgeOf, UNDER_13_MESSAGE, PUBLIC_ADULTS_MESSAGE } from "@/lib/connect/ageGate";
import nodemailer from "nodemailer";
import { bookableSessionTypes } from "@/lib/connect/callsEnabled";
import { parseCallRate } from "@/lib/connect/callPricing";
import { isActiveConsultantStatus } from "@/lib/connect/currentConsultant";
import { registrationHistoryFor, historyLines } from "@/lib/connect/registrationHistory";
import { doctorsEnabled, DOCTOR_ROLE, validateDoctorFields, validateProfessionalRegistration, hasLicenceDocument, LICENCE_DOCUMENT_MISSING, eligibilityRequired, ELIGIBILITY_MISSING, type DoctorFields, type ProfessionalRegistration } from "@/lib/connect/doctors";

const SUPPORTED_CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD"];
const VALID_ROLE_CATEGORIES = [
  "wellness_companion", "friend", "dad", "mom", "sister", "brother",
  "grandfather", "grandmother", "yoga_instructor", "fitness_companion",
];

export async function POST(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });

  // #309 "Only my family can see me" (owner 24 Dec): the SAME full checks and admin
  // approval, but never listed, never paid per minute, no payout. Family talk is charged
  // at Imotara family prices from the family's shared balance (/api/connect/family).
  // The family schedule is set per family member on the link, not here.
  const familyOnly = body.family_only === true;
  // #309 ⑧ age rules, enforced here (the form's checkbox alone was the only gate):
  // under 13 ⇒ no Connect · 13–17 ⇒ family-only (a guardian's OK is part of the agreement) · public = 18+.
  const age = connectAgeOf(user.user_metadata as Record<string, unknown> | undefined);
  if (age === "under_13") {
    return NextResponse.json({ ok: false, error: UNDER_13_MESSAGE }, { status: 403 });
  }
  if (age === "minor" && !familyOnly) {
    return NextResponse.json({ ok: false, error: PUBLIC_ADULTS_MESSAGE }, { status: 403 });
  }
  if (familyOnly) {
    body.rate_per_min = 0;
    body.rate_per_min_audio = undefined;
    body.rate_per_min_video = undefined;
    body.session_types = ["chat"];
    body.payout_info = null;
    body.availability_windows = null;
    body.role_category = "wellness_companion"; // unused: the relation lives on each family link
    if (!Array.isArray(body.expertise_tags) || body.expertise_tags.length === 0) body.expertise_tags = ["Family"];
  }

  const {
    display_name, gender, role_category, contact_email, contact_phone, website_url, social_links,
    photo_url, bio, expertise_tags, languages, session_types,
    rate_per_min, rate_per_min_audio, rate_per_min_video, currency_code, availability_note, availability_windows,
    verification_docs, payout_info, coc_agreed, digital_signature, preferred_lang, legal_name,
  } = body;

  // Owner 24 Dec: real name for verification (admin only); display_name is the public name.
  let legalName: string | null = null;
  if (legalNameEnabled()) {
    const err = validateLegalName(legal_name);
    if (err) return NextResponse.json({ ok: false, error: err }, { status: 400 });
    legalName = normalizeLegalName(legal_name);
  }

  if (!display_name?.trim()) {
    return NextResponse.json({ ok: false, error: "display_name is required" }, { status: 400 });
  }
  if (display_name.trim().length > 100) {
    return NextResponse.json({ ok: false, error: "display_name must be 100 characters or fewer" }, { status: 400 });
  }
  if (!["male", "female"].includes(gender)) {
    return NextResponse.json({ ok: false, error: "gender must be male or female" }, { status: 400 });
  }
  // #310 doctors: only when the doctor switch is on, never family-only, and with
  // all licence fields (verbal guidance only — see src/lib/connect/doctors.ts).
  let doctorFields: DoctorFields | null = null;
  if (role_category === DOCTOR_ROLE) {
    if (!doctorsEnabled() || familyOnly) {
      return NextResponse.json({ ok: false, error: "Doctor sign-up is not open yet" }, { status: 400 });
    }
    const v = validateDoctorFields(body as Record<string, unknown>);
    if (!v.ok) return NextResponse.json({ ok: false, error: v.error }, { status: 400 });
    // #332 D2b: the licence certificate is required, not only asked for by the form.
    if (!hasLicenceDocument(body.verification_docs, user.id)) {
      return NextResponse.json({ ok: false, error: LICENCE_DOCUMENT_MISSING }, { status: 400 });
    }
    doctorFields = v.fields;
  }
  // Optional professional registration for counsellors / therapists / psychologists.
  // Its columns come with connect_v53, so it is read only while the doctor switch is on.
  let registration: ProfessionalRegistration | null = null;
  if (!doctorFields && !familyOnly && doctorsEnabled()) {
    const r = validateProfessionalRegistration(body as Record<string, unknown>);
    if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: 400 });
    if (r.fields.qualification || r.fields.licence_number) registration = r.fields;
  }
  const normalizedCategory = doctorFields
    ? DOCTOR_ROLE
    : role_category && VALID_ROLE_CATEGORIES.includes(role_category)
      ? role_category
      : "wellness_companion";
  if (!bio?.trim() || bio.length > 500) {
    return NextResponse.json({ ok: false, error: "bio is required (max 500 chars)" }, { status: 400 });
  }
  if (!Array.isArray(expertise_tags) || expertise_tags.length === 0) {
    return NextResponse.json({ ok: false, error: "At least one expertise tag required" }, { status: 400 });
  }
  if (expertise_tags.length > 20 || expertise_tags.some((t: unknown) => typeof t !== "string" || t.length > 50)) {
    return NextResponse.json({ ok: false, error: "expertise_tags: max 20 items, each max 50 characters" }, { status: 400 });
  }
  if (!Array.isArray(languages) || languages.length === 0) {
    return NextResponse.json({ ok: false, error: "At least one language required" }, { status: 400 });
  }
  if (languages.length > 20 || languages.some((l: unknown) => typeof l !== "string" || l.length > 20)) {
    return NextResponse.json({ ok: false, error: "languages: max 20 items, each max 20 characters" }, { status: 400 });
  }
  if (availability_note && availability_note.length > 500) {
    return NextResponse.json({ ok: false, error: "availability_note must be 500 characters or fewer" }, { status: 400 });
  }
  // Whole numbers only, or exactly 0 for a free companion. A fractional rate
  // (e.g. 0.005) can round to a per-session total below Razorpay's own ₹1
  // minimum order amount, making the companion silently unbookable — the
  // user sees a rate but can never actually pay it. 0 is the one deliberate
  // exception: it means genuinely free, and recharge/create skips payment
  // entirely for it rather than trying to charge ₹0.
  const rateNum = Number(rate_per_min);
  if (rate_per_min === undefined || rate_per_min === null || isNaN(rateNum) || rateNum < 0) {
    return NextResponse.json({ ok: false, error: "rate_per_min must be 0 (free) or a positive whole number" }, { status: 400 });
  }
  if (rateNum !== 0 && (!Number.isInteger(rateNum) || rateNum < 1)) {
    return NextResponse.json({ ok: false, error: "rate_per_min must be 0 (free) or a whole number of 1 or more" }, { status: 400 });
  }
  if (rateNum > 10000) {
    return NextResponse.json({ ok: false, error: "rate_per_min cannot exceed 10000" }, { status: 400 });
  }
  if (!SUPPORTED_CURRENCIES.includes(currency_code)) {
    return NextResponse.json({ ok: false, error: "Unsupported currency" }, { status: 400 });
  }
  if (coc_agreed !== true) {
    return NextResponse.json({ ok: false, error: "You must agree to the Code of Conduct" }, { status: 400 });
  }
  // URL scheme allow-list prevents javascript: and other dangerous schemes from being
  // stored and later rendered as <img src> or <a href> in the browse UI.
  if (photo_url !== undefined && photo_url !== null) {
    const scheme = String(photo_url).trim().toLowerCase().slice(0, 10);
    if (String(photo_url).trim() !== "" && !scheme.startsWith("https://")) {
      return NextResponse.json({ ok: false, error: "photo_url must be a valid https:// URL" }, { status: 400 });
    }
  }
  if (website_url !== undefined && website_url !== null && String(website_url).trim() !== "") {
    const scheme = String(website_url).trim().toLowerCase().slice(0, 10);
    if (!scheme.startsWith("https://")) {
      return NextResponse.json({ ok: false, error: "website_url must be a valid https:// URL" }, { status: 400 });
    }
  }
  // Audio and video are phase 3. Both registration UIs disable them and label
  // them "Coming soon" (connect/register/page.tsx, ConnectScreen.tsx), and the
  // booking screen refuses them outright (connect/session/new/page.tsx), so a
  // companion carrying them advertises a modality nobody can book.
  //
  // The server used to accept them anyway, which is how a companion ends up in
  // that state despite the UI: validation here was laxer than the client's.
  // When phase 3 ships, move these into VALID_SESSION_TYPES and the UIs unlock
  // themselves from the same `phase` field.
  // #281: audio/video unlock only with the calls switch (callsEnabled.ts).
  const VALID_SESSION_TYPES = bookableSessionTypes();
  const NOT_YET_BOOKABLE_SESSION_TYPES = ["audio", "video"].filter((t) => !VALID_SESSION_TYPES.includes(t));
  // Reject rather than silently drop: a companion who believed they were
  // signing up to offer video should be told it is not available yet, not have
  // it quietly removed from their profile.
  if (Array.isArray(session_types)) {
    const notYet = session_types.filter((t: string) => NOT_YET_BOOKABLE_SESSION_TYPES.includes(t));
    if (notYet.length > 0) {
      return NextResponse.json(
        { ok: false, error: `${notYet.join(" and ")} sessions are not available yet — they are coming in a later phase.` },
        { status: 400 },
      );
    }
  }

  const normalizedSessionTypes = Array.isArray(session_types)
    ? session_types.filter((t: string) => VALID_SESSION_TYPES.includes(t))
    : ["chat"];
  if (normalizedSessionTypes.length === 0) {
    return NextResponse.json({ ok: false, error: "Select at least one session type (chat, audio, or video)" }, { status: 400 });
  }
  // #281: each call mode offered needs its own price (owner 19 Dec Q3), and a
  // paid chat price — the one balance is counted in chat minutes.
  const callRates: { rate_per_min_audio?: number; rate_per_min_video?: number } = {};
  for (const m of ["audio", "video"] as const) {
    if (!normalizedSessionTypes.includes(m)) continue;
    const r = parseCallRate(m === "audio" ? rate_per_min_audio : rate_per_min_video);
    if (r === null) {
      return NextResponse.json({ ok: false, error: `Please set your ${m} price per minute (a whole number from 1 to 10000).` }, { status: 400 });
    }
    callRates[m === "audio" ? "rate_per_min_audio" : "rate_per_min_video"] = r;
  }
  if (Object.keys(callRates).length > 0 && !(Number(rate_per_min) > 0)) {
    return NextResponse.json({ ok: false, error: "Audio and video calls need a chat price of 1 or more." }, { status: 400 });
  }
  if (contact_email !== undefined && contact_email !== null && String(contact_email).trim() !== "") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(contact_email).trim())) {
      return NextResponse.json({ ok: false, error: "contact_email must be a valid email address" }, { status: 400 });
    }
  }
  if (social_links !== undefined && social_links !== null) {
    if (JSON.stringify(social_links).length > 4096) {
      return NextResponse.json({ ok: false, error: "social_links payload too large" }, { status: 400 });
    }
    if (Array.isArray(social_links)) {
      const ALLOWED_LINK_KEYS = new Set(["platform", "url", "handle", "label"]);
      for (const link of social_links) {
        if (!link || typeof link !== "object" || Array.isArray(link)) {
          return NextResponse.json({ ok: false, error: "Each social_links entry must be an object" }, { status: 400 });
        }
        for (const k of Object.keys(link as Record<string, unknown>)) {
          if (!ALLOWED_LINK_KEYS.has(k)) {
            return NextResponse.json({ ok: false, error: `social_links: unexpected key '${k}'` }, { status: 400 });
          }
        }
        if (link && typeof link.url === "string" && link.url.trim() !== "") {
          if (!link.url.trim().toLowerCase().startsWith("https://")) {
            return NextResponse.json({ ok: false, error: "All social_links URLs must use https://" }, { status: 400 });
          }
        }
      }
    }
  }
  if (verification_docs !== undefined && verification_docs !== null) {
    if (JSON.stringify(verification_docs).length > 4096) {
      return NextResponse.json({ ok: false, error: "verification_docs payload too large" }, { status: 400 });
    }
    // Key names must be safe identifiers (no HTML/script injection via key rendering in admin UI)
    if (typeof verification_docs === "object" && !Array.isArray(verification_docs)) {
      for (const [key, entry] of Object.entries(verification_docs as Record<string, unknown>)) {
        if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,49}$/.test(key)) {
          return NextResponse.json({ ok: false, error: "verification_docs keys must be alphanumeric identifiers" }, { status: 400 });
        }
        // Each doc's storage path must belong to the submitting user — without
        // this, a consultant could reference another user's real uploaded
        // document (e.g. their private ID photo) as their own, and the admin
        // doc-review UI would generate a signed URL for it.
        if (entry && typeof entry === "object" && "path" in entry) {
          const path = (entry as { path?: unknown }).path;
          if (typeof path === "string" && path.length > 0 && !path.startsWith(`${user.id}/`)) {
            return NextResponse.json({ ok: false, error: `verification_docs.${key}: path does not belong to this account` }, { status: 403 });
          }
        }
      }
    }
  }
  // #332 F7: same document rule as both forms (doctors were checked above).
  if (!doctorFields && eligibilityRequired(familyOnly) && !hasLicenceDocument(verification_docs, user.id)) {
    return NextResponse.json({ ok: false, error: ELIGIBILITY_MISSING }, { status: 400 });
  }
  if (payout_info !== undefined && payout_info !== null) {
    if (JSON.stringify(payout_info).length > 2048) {
      return NextResponse.json({ ok: false, error: "payout_info payload too large" }, { status: 400 });
    }
  }
  if (contact_phone !== undefined && contact_phone !== null && String(contact_phone).trim().length > 30) {
    return NextResponse.json({ ok: false, error: "contact_phone must be 30 characters or fewer" }, { status: 400 });
  }
  if (digital_signature !== undefined && digital_signature !== null && String(digital_signature).trim().length > 200) {
    return NextResponse.json({ ok: false, error: "digital_signature must be 200 characters or fewer" }, { status: 400 });
  }
  if (availability_windows !== undefined && availability_windows !== null) {
    if (!Array.isArray(availability_windows) || availability_windows.length > 28 || JSON.stringify(availability_windows).length > 8192) {
      return NextResponse.json({ ok: false, error: "availability_windows is invalid or too large" }, { status: 400 });
    }
    // Shape matches what the registration form actually sends (web
    // connect/register/page.tsx and mobile ConnectScreen.tsx, both built the
    // same day): { days: string[], months: string[], start, end, timezone,
    // year }. A stricter { day, start_time, end_time } allowlist was added
    // later without being matched to this real shape, silently rejecting
    // every submission — see docs/connect_availability_windows_bug for detail.
    const ALLOWED_DAYS   = new Set(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]);
    const ALLOWED_MONTHS = new Set(["january","february","march","april","may","june","july","august","september","october","november","december"]);
    const TIME_RE = /^\d{2}:\d{2}$/;
    const ALLOWED_WIN_KEYS = new Set(["days","months","start","end","timezone","year"]);
    for (const w of availability_windows) {
      if (!w || typeof w !== "object" || Array.isArray(w)) {
        return NextResponse.json({ ok: false, error: "Each availability_windows entry must be an object" }, { status: 400 });
      }
      for (const k of Object.keys(w as Record<string, unknown>)) {
        if (!ALLOWED_WIN_KEYS.has(k)) {
          return NextResponse.json({ ok: false, error: `availability_windows: unexpected key '${k}'` }, { status: 400 });
        }
      }
      const win = w as Record<string, unknown>;
      if (!Array.isArray(win.days) || win.days.length === 0 || win.days.length > 7 ||
          !win.days.every((d) => typeof d === "string" && ALLOWED_DAYS.has(d.toLowerCase()))) {
        return NextResponse.json({ ok: false, error: "availability_windows: days must be a non-empty array of days of the week" }, { status: 400 });
      }
      if (win.months !== undefined) {
        if (!Array.isArray(win.months) || win.months.length > 12 ||
            !win.months.every((m) => typeof m === "string" && ALLOWED_MONTHS.has(m.toLowerCase()))) {
          return NextResponse.json({ ok: false, error: "availability_windows: months must be an array of month names" }, { status: 400 });
        }
      }
      if (typeof win.start !== "string" || !TIME_RE.test(win.start)) {
        return NextResponse.json({ ok: false, error: "availability_windows: start must be HH:MM" }, { status: 400 });
      }
      if (typeof win.end !== "string" || !TIME_RE.test(win.end)) {
        return NextResponse.json({ ok: false, error: "availability_windows: end must be HH:MM" }, { status: 400 });
      }
      if (win.timezone !== undefined && (typeof win.timezone !== "string" || win.timezone.length > 64)) {
        return NextResponse.json({ ok: false, error: "availability_windows: timezone must be a string (max 64 chars)" }, { status: 400 });
      }
      if (win.year !== undefined && (typeof win.year !== "string" || win.year.length > 16)) {
        return NextResponse.json({ ok: false, error: "availability_windows: year must be a string (max 16 chars)" }, { status: 400 });
      }
    }
  }

  const supabase = getSupabaseAdmin();

  // Prevent duplicate registrations (#305): an account may hold several entries over
  // time — a deleted or rejected one may sign up again; an active one (pending /
  // approved / suspended) may not. The earlier entries stay, so the admin sees the
  // history at approval (registrationHistory).
  const { data: mine, error: existingErr } = await supabase
    .from("connect_consultants")
    .select("id, status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (existingErr) {
    console.error("[consultant/register] duplicate check failed:", existingErr.message);
    return NextResponse.json({ ok: false, error: "Registration check failed. Please try again." }, { status: 500 });
  }
  const existing = (mine ?? []).find((r) => isActiveConsultantStatus(r.status));
  if (existing) {
    const msg = existing.status === "pending"
      ? "You already have a pending application"
      : existing.status === "suspended"
        ? "Your companion profile is on hold. Please contact us before signing up again."
        : "You are already registered as a consultant";
    return NextResponse.json({ ok: false, error: msg, existing_status: existing.status }, { status: 409 });
  }

  // Insert consultant row
  const { data: consultant, error } = await supabase
    .from("connect_consultants")
    .insert({
      user_id:              user.id,
      display_name:         display_name.trim(),
      ...(legalName ? { legal_name: legalName } : {}),
      gender,
      role_category:        normalizedCategory,
      contact_email:        contact_email?.trim() ?? null,
      contact_phone:        contact_phone?.trim() ?? null,
      website_url:          website_url?.trim() || null,
      social_links:         Array.isArray(social_links) ? social_links : null,
      photo_url:            photo_url ?? null,
      bio:                  bio.trim(),
      expertise_tags,
      languages,
      rate_per_min:         Number(rate_per_min),
      currency_code,
      availability_note:    availability_note ?? null,
      availability_windows: availability_windows ?? null,
      verification_docs:    verification_docs ?? null,
      payout_info:          payout_info ?? null,
      session_types:        normalizedSessionTypes,
      ...callRates,
      coc_agreed:           true,
      digital_signature:    digital_signature?.trim() ?? null,
      preferred_lang:       (typeof preferred_lang === "string" && ["en","hi","bn","mr","ta","te","gu","pa","kn","ml","or","ur","ar","he","ru","zh","ja","es","fr","de","pt","id"].includes(preferred_lang.trim())) ? preferred_lang.trim() : "en",
      status:               "pending",
      ...(familyOnly ? { visibility: "family_only" } : {}),
      ...(doctorFields ?? {}),
      ...(registration ?? {}),
    })
    .select("id, status")
    .single();

  if (error || !consultant) {
    console.error("[consultant/register] insert failed:", error?.message);
    return NextResponse.json({ ok: false, error: "Registration failed. Please try again." }, { status: 500 });
  }

  // Ensure wallet row exists for this user
  await supabase
    .from("connect_wallet")
    .upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });

  // Notify admin + confirm receipt to applicant (fire-and-forget — SMTP latency must not block the response)
  const applicantEmail = contact_email?.trim() || user.email || "";
  after(async () => { try {
    // #305: tell the admin when this is a repeat sign-up (same account or same contact).
    const history = await registrationHistoryFor(supabase, [{
      id: consultant.id, user_id: user.id, status: "pending", display_name: display_name.trim(),
      created_at: new Date().toISOString(), updated_at: null,
      contact_email: contact_email?.trim() ?? null, contact_phone: contact_phone?.trim() ?? null,
    }]).catch(() => ({} as Record<string, never>));
    await sendRegistrationEmails({
    display_name,
    legal_name: legalName,
    doctor_lines: doctorFields
      ? [
          `Type:          🩺 DOCTOR (verbal guidance only)`,
          `Medical system: ${doctorFields.medical_system}`,
          `Qualification: ${doctorFields.qualification}`,
          `Licence:       ${doctorFields.licence_number} · ${doctorFields.licensing_authority} · ${doctorFields.licence_country}`,
          `               ⇒ check this number on the council/board's own register before approving`,
        ]
      : registration
        ? [`Background:    ${[registration.qualification, registration.licence_number && `Reg. ${registration.licence_number} · ${registration.licensing_authority} · ${registration.licence_country}`].filter(Boolean).join(" · ")}`]
        : undefined,
    applicant_email: applicantEmail,
    auth_email: user.email ?? "",
    currency_code,
    rate_per_min,
    family_only: familyOnly,
    history_lines: historyLines(history[consultant.id]),
  }).catch((e) => console.error("[consultant/register] email error:", e)); } catch (e) { console.error("[email after response]", e); } });

  return NextResponse.json({ ok: true, id: consultant.id, status: "pending" }, { status: 201 });
}

function makeTransporter() {
  const gmailUser = process.env.ALERT_GMAIL_USER?.trim();
  const gmailPass = process.env.ALERT_GMAIL_APP_PASSWORD?.trim();
  if (!gmailUser || !gmailPass) {
    console.error("[Connect email] ALERT_GMAIL_USER or ALERT_GMAIL_APP_PASSWORD env var not set");
    return null;
  }
  return {
    transporter: nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.hostinger.com", port: 465, secure: true,
      auth: { user: gmailUser, pass: gmailPass },
    }),
    from: `"Imotara Connect" <${gmailUser}>`,
  };
}

async function sendRegistrationEmails(data: {
  display_name: string;
  legal_name?: string | null;
  applicant_email: string;
  doctor_lines?: string[];
  auth_email: string;
  currency_code: string;
  rate_per_min: number;
  family_only?: boolean;
  history_lines?: string[];
}) {
  const t = makeTransporter();
  if (!t) return;
  const repeat = (data.history_lines?.length ?? 0) > 0;

  // Notify admin
  try {
    await t.transporter.sendMail({
      from:    t.from,
      to:      "info@imotara.com",
      subject: `[Connect] ${repeat ? "Repeat" : "New"} companion application — ${data.display_name}`,
      text: [
        `A ${repeat ? "repeat" : "new"} companion application on Imotara Connect.`,
        ``,
        `Name shown:    ${data.display_name}`,
        ...(data.legal_name ? [`Full name (ID): ${data.legal_name}   (admin only — check against the ID document)`] : []),
        ...(data.doctor_lines ?? []),
        `Auth email:    ${data.auth_email}`,
        `Contact email: ${data.applicant_email || "(not provided)"}`,
        data.family_only
          ? `Type:          FAMILY ONLY (seen only by linked family; no rate, no payout)`
          : `Rate:          ${data.rate_per_min} ${data.currency_code}/min`,
        ...(repeat ? [``, ...(data.history_lines ?? [])] : []),
        ``,
        `Review at: https://imotara.com/admin → Connect tab`,
      ].join("\n"),
    });
  } catch (err) {
    console.error("[Connect email] Failed to send admin notification:", err);
  }

  // Confirm receipt to applicant
  const recipientEmail = data.applicant_email || data.auth_email;
  if (!recipientEmail) return;
  try {
    await t.transporter.sendMail({
      from:    t.from,
      to:      recipientEmail,
      subject: `[Imotara Connect] We've received your application`,
      text: [
        `Hi ${data.display_name},`,
        ``,
        data.family_only
          ? `Thank you for joining Imotara Connect to talk with your family!`
          : `Thank you for applying to become a Wellness Companion on Imotara Connect!`,
        ``,
        `We've received your application and our team will review it carefully. This usually takes 1–3 business days.`,
        ``,
        `You'll receive another email as soon as a decision has been made.`,
        ``,
        `In the meantime, if you have any questions, please reply to this email.`,
        ``,
        `With warmth,`,
        `The Imotara Team`,
      ].join("\n"),
    });
  } catch (err) {
    console.error("[Connect email] Failed to send applicant confirmation:", err);
  }
}
