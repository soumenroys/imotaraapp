// src/app/api/reply-fallback/route.ts
//
// #235 (owner, 10 Dec 2026): "Imotara says the network is not available while
// every other app works, and replies on the device." We could not count how
// often: history keeps no cloud/local mark and a reply made on the phone never
// reaches the server. The app and the website send ONE line here when a reply
// falls back, and this writes ONE log line — nothing is stored.
//
// ⛔ COUNTS ONLY. Every field is checked against a fixed list; anything else
// becomes "other". No words, no user, no token, no IP is read or written.

import { NextResponse } from "next/server";
import { formatReplyFallbackLine } from "@/lib/imotara/replyFallbackLine";

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    // A real body is ~90 bytes. Anything large is not ours — ignore it.
    if (raw.length <= 512) {
      let body: unknown = null;
      try { body = JSON.parse(raw); } catch { body = null; }
      console.info(formatReplyFallbackLine(body));
    }
  } catch {
    /* counting must never fail loudly */
  }
  return new NextResponse(null, { status: 204 });
}
