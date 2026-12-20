// src/lib/auth/tvSignIn.ts — #290 (owner 20 Dec 2026): sign in on the TV with your phone, the way
// Netflix does it. ⇒ api/tv/code · api/tv/approve · api/tv/token · app/tv (the phone page)
// Table: docs/sql/tv_sign_in_codes.sql (service role only).
//
// 1. The TV asks for a code: it gets a SECRET device code (kept here only as a SHA-256 hash), a short
//    code to show (KQ7M-4XPD) and a QR picture of imotara.com/tv?code=KQ7M-4XPD. 10 minutes.
// 2. On the phone, signed in with a real account (not a guest), the person approves that code.
// 3. The TV polls with its secret. The first poll after approval takes the row (single use) and
//    receives a one-time sign-in token — Supabase makes it WITHOUT sending any mail
//    (admin.generateLink, same as lib/auth/issueEmailCode.ts). The TV turns it into a session with
//    supabase.auth.verifyOtp({ token_hash, type: "email" }).
//
// ⛔ The device code never leaves the TV and the server; the phone only ever sees the short code.
// ⛔ Logs: outcomes only — never codes, tokens or email addresses.
import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import QRCode from "qrcode";
import { getSupabaseAdmin } from "@/lib/supabaseServer";

export const TV_CODE_TTL_SECONDS = 600;
export const TV_POLL_INTERVAL_SECONDS = 3;

// No 0/O, 1/I/L, 5/S — read off a TV across a room and typed on a phone.
const ALPHABET = "ABCDEFGHJKMNPQRTUVWXYZ2346789";

export function makeUserCode(): string {
    let s = "";
    for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
    return `${s.slice(0, 4)}-${s.slice(4)}`;
}

/** What the person typed ⇒ the stored form, or null if it cannot be one of our codes. */
export function normalizeUserCode(raw: unknown): string | null {
    if (typeof raw !== "string") return null;
    const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (s.length !== 8) return null;
    for (const ch of s) if (!ALPHABET.includes(ch)) return null;
    return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export function hashDeviceCode(deviceCode: string): string {
    return createHash("sha256").update(deviceCode).digest("hex");
}

export type NewTvCode = {
    deviceCode: string;
    userCode: string;
    verifyUrl: string;
    qrPng: string; // data:image/png;base64,… of `${verifyUrl}?code=${userCode}`
    expiresIn: number;
    interval: number;
};

export async function createTvCode(origin: string): Promise<NewTvCode | null> {
    const admin = getSupabaseAdmin();
    const now = Date.now();
    // Old rows are useless after expiry; keep the table small (best effort).
    void admin.from("tv_sign_in_codes").delete().lt("expires_at", new Date(now - 3600_000).toISOString())
        .then(({ error }) => { if (error) console.warn("[tvSignIn] cleanup:", error.message); });

    const deviceCode = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now + TV_CODE_TTL_SECONDS * 1000).toISOString();
    // A short code can collide with a live one — try a few.
    for (let attempt = 0; attempt < 4; attempt++) {
        const userCode = makeUserCode();
        const { error } = await admin.from("tv_sign_in_codes").insert({
            device_code_hash: hashDeviceCode(deviceCode),
            user_code: userCode,
            expires_at: expiresAt,
        });
        if (error) {
            if (/duplicate|unique/i.test(error.message)) continue;
            console.error("[tvSignIn] create:", error.message);
            return null;
        }
        const verifyUrl = `${origin}/tv`;
        const qrPng = await QRCode.toDataURL(`${verifyUrl}?code=${userCode}`, { margin: 1, width: 360, errorCorrectionLevel: "M" });
        return { deviceCode, userCode, verifyUrl, qrPng, expiresIn: TV_CODE_TTL_SECONDS, interval: TV_POLL_INTERVAL_SECONDS };
    }
    console.error("[tvSignIn] create: no free short code after 4 tries");
    return null;
}

export type ApproveResult = "ok" | "invalid_or_expired" | "failed";

/** The signed-in person (already checked: real account with an email) approves a TV's code. */
export async function approveTvCode(userCode: string, userId: string): Promise<ApproveResult> {
    const { data, error } = await getSupabaseAdmin()
        .from("tv_sign_in_codes")
        .update({ approved_user_id: userId, approved_at: new Date().toISOString() })
        .eq("user_code", userCode)
        .is("approved_user_id", null)
        .is("consumed_at", null)
        .gt("expires_at", new Date().toISOString())
        .select("id");
    if (error) { console.error("[tvSignIn] approve:", error.message); return "failed"; }
    return data && data.length === 1 ? "ok" : "invalid_or_expired";
}

export type PollResult =
    | { status: "pending" }
    | { status: "expired" }
    | { status: "approved"; tokenHash: string }
    | { status: "failed" };

export async function pollTvCode(deviceCode: string): Promise<PollResult> {
    const admin = getSupabaseAdmin();
    const hash = hashDeviceCode(deviceCode);
    const { data: row, error } = await admin
        .from("tv_sign_in_codes")
        .select("id, expires_at, approved_user_id, consumed_at")
        .eq("device_code_hash", hash)
        .maybeSingle();
    if (error) { console.error("[tvSignIn] poll:", error.message); return { status: "failed" }; }
    if (!row || row.consumed_at || new Date(row.expires_at).getTime() <= Date.now()) return { status: "expired" };
    if (!row.approved_user_id) return { status: "pending" };

    // Take the row — exactly one poll can win, even if two arrive together.
    const { data: taken, error: takeErr } = await admin
        .from("tv_sign_in_codes")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", row.id)
        .is("consumed_at", null)
        .select("approved_user_id");
    if (takeErr) { console.error("[tvSignIn] consume:", takeErr.message); return { status: "failed" }; }
    if (!taken || taken.length !== 1) return { status: "expired" };

    const { data: u, error: userErr } = await admin.auth.admin.getUserById(String(taken[0].approved_user_id));
    const email = u?.user?.email;
    if (userErr || !email) { console.error("[tvSignIn] user lookup failed"); return { status: "failed" }; }

    // One-time token — Supabase sends NOTHING here (same as issueEmailCode).
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link?.properties?.hashed_token;
    if (linkErr || !tokenHash) { console.error("[tvSignIn] generateLink:", linkErr?.message ?? "no token"); return { status: "failed" }; }
    console.log("[tvSignIn] approved TV signed in");
    return { status: "approved", tokenHash };
}
