"use client";
// #309 — one family conversation: chat, audio or video, charged per minute from the
// pair's shared balance. Ringing → Accept/Decline → active (tick each minute) → ended.
// The view itself lives in FamilyCallView (the app's embedded page uses it too).

import { useParams, useRouter } from "next/navigation";
import FamilyCallView from "@/components/connect/FamilyCallView";

export default function FamilyCallPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  return <FamilyCallView id={id} onBack={() => router.push("/connect?tab=family")} />;
}
