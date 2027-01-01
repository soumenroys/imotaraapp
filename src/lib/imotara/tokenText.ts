"use client";
// #361 step 25: the token words in the one Imotara language (22 languages). English lives in
// src/lib/lang/pageText/tokens/en.json and fills any gap; other languages load as small chunks.
import TOKENS_EN from "@/lib/lang/pageText/tokens/en.json";
import { usePageText } from "@/lib/lang/pageText";

export type TokensText = typeof TOKENS_EN;
export { TOKENS_EN };

export function useTokenText(): { t: TokensText; lang: string } {
  return usePageText("tokens", TOKENS_EN);
}
