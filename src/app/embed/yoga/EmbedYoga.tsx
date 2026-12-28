"use client";
import { useEffect } from "react";
import YogaClient from "@/app/yoga/YogaClient";
import { followAppToken } from "@/lib/astro/inApp";
import { tellApp } from "@/lib/connect/useAppToken";

export default function EmbedYoga() {
  useEffect(() => followAppToken(), []);
  useEffect(() => { tellApp({ type: "ready" }); }, []);
  return <YogaClient />;
}
