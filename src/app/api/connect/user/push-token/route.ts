
// PATCH /api/connect/user/push-token
// Saves the caller's Expo push token to their auth user metadata so the server
// can send push notifications (session accepted, declined, force-closed).
// Auth required (any authenticated user, not consultant-only).
// DELETE /api/connect/user/push-token { token } — #332 F6: the app calls it at
// sign-out, so a shared TV / tablet stops ringing for the person who left.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { addPushToken, removePushToken, PUSH_TOKEN_RE } from "@/lib/connect/pushTokens";

export async function PATCH(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const token = body?.token;
  if (typeof token !== "string" || token.length === 0 || token.length > 200) {
    return NextResponse.json({ ok: false, error: "Invalid push token" }, { status: 400 });
  }
  if (!PUSH_TOKEN_RE.test(token)) {
    return NextResponse.json({ ok: false, error: "Invalid push token format" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  // #309 (owner 24 Dec): one ring address per device — read the saved list fresh.
  const { data: au } = await supabase.auth.admin.getUserById(user.id);
  const meta = (au?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: { expo_connect_push_token: token, expo_connect_push_tokens: addPushToken(meta.expo_connect_push_tokens, token) },
  });

  if (error) {
    console.error("[user/push-token] update failed:", error.message);
    return NextResponse.json({ ok: false, error: "Failed to save push token" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const token = body?.token;
  if (typeof token !== "string" || token.length > 200 || !PUSH_TOKEN_RE.test(token)) {
    return NextResponse.json({ ok: false, error: "Invalid push token" }, { status: 400 });
  }
  const supabase = getSupabaseAdmin();
  const { data: au } = await supabase.auth.admin.getUserById(user.id);
  const meta = (au?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const list = removePushToken(meta.expo_connect_push_tokens, token);
  const single = meta.expo_connect_push_token === token ? (list[0] ?? null) : meta.expo_connect_push_token ?? null;
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: { expo_connect_push_token: single, expo_connect_push_tokens: list },
  });
  if (error) {
    console.error("[user/push-token] remove failed:", error.message);
    return NextResponse.json({ ok: false, error: "Failed to remove push token" }, { status: 500 });
  }
  // The companion's own session notices use a column on their profile.
  await supabase.from("connect_consultants").update({ expo_push_token: null })
    .eq("user_id", user.id).neq("status", "deleted").eq("expo_push_token", token);
  return NextResponse.json({ ok: true });
}
