"use client";
// #361 step 24 — mock-up screens 2 and 3: one quiet line under the chat box. Amber (only the colour —
// no popup, no sound) when today's free replies are used and fewer than 30 tokens are left.
// Switch off ⇒ renders nothing (the chat looks exactly as before).
import { openSignIn } from "@/lib/auth/signInOptions";
import { tokenChatLine, type TokenStatus } from "@/hooks/useTokenStatus";
import { useTokenText } from "@/lib/imotara/tokenText";
import { localDigits } from "@/lib/lang/localDigits";

export default function TokenChatLine({ status }: { status: TokenStatus | null }) {
  const { t, lang } = useTokenText();
  const raw = tokenChatLine(status, t);
  if (!raw) return null;
  // #361 step 33: the person's own digits (Bengali ৬ …), same as the app.
  const line = { ...raw, text: localDigits(raw.text, lang), actionLabel: localDigits(raw.actionLabel, lang) };
  return (
    <p
      className={`mx-auto mt-1.5 max-w-3xl px-1 text-center text-[11px] ${line.amber ? "text-amber-600 dark:text-amber-300" : "text-zinc-500"}`}
      data-testid="token-chat-line"
    >
      {line.text}
      {line.action === "buy" && (
        <>
          {" · "}
          <a href="/tokens" className="font-semibold text-violet-600 hover:underline dark:text-violet-300">{line.actionLabel}</a>
        </>
      )}
      {line.action === "sign_in" && (
        <>
          {line.text ? " · " : ""}
          <button type="button" onClick={() => openSignIn("/chat")} className="font-semibold text-violet-600 hover:underline dark:text-violet-300">
            {line.actionLabel}
          </button>
        </>
      )}
    </p>
  );
}
