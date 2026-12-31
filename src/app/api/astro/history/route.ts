// #334 round 3 "🗂️ My stars history" (owner 26 Dec 2026): the person's own earlier questions and answers,
// newest first. Private to the caller (server-only table, RLS with no policies). Staff never read it.
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { personIdOf } from "@/lib/astro/people";

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  // Saved people (31 Dec 2026): each person's own questions; none = "Me".
  const person = personIdOf(req.nextUrl.searchParams.get("person"));
  const mine = getSupabaseAdmin().from("astro_asks").select("id, created_at, system, topic, question, answer").eq("user_id", uid);
  const { data, error } = await (person ? mine.eq("person_id", person) : mine.is("person_id", null))
    .order("created_at", { ascending: false }).limit(500);
  if (error) return NextResponse.json({ error: "Could not load — please try again." }, { status: 500 });
  return NextResponse.json({ items: (data ?? []).map((r) => ({ id: r.id, at: r.created_at, system: r.system, topic: r.topic, question: r.question, answer: r.answer })) }, { headers: { "Cache-Control": "private, no-store" } });
}
