/**
 * #253 (owner 19 Dec 2026): Urdu speech came back written in Hindi letters.
 * The repair changes the SCRIPT only, only for Urdu, and keeps the words as heard on any doubt.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/imotara/openaiModelChain", () => ({
    modelRequestFields: () => ({}),
    sendWithModelChain: (send: (model: string) => Promise<Response>) => send("test-model"),
}));

import {
    isUrduLang,
    needsUrduScript,
    acceptUrduResult,
    repairUrduScript,
} from "@/lib/voice/urduScriptRepair";

const HEARD = "मुझे आज बहुत उदासी महसूस हो रही है";          // Urdu speech, Devanagari letters
const URDU = "مجھے آج بہت اداسی محسوس ہو رہی ہے";              // same words, Urdu script

function answer(content: string, ok = true) {
    return vi.fn(async () => new Response(
        JSON.stringify({ choices: [{ message: { content } }] }),
        { status: ok ? 200 : 500 },
    ));
}

describe("which text is touched", () => {
    it("only Urdu as the language", () => {
        for (const l of ["ur", "ur-PK", "ur-IN", "UR", " ur "]) expect(isUrduLang(l)).toBe(true);
        for (const l of ["hi", "auto", "", null, undefined, "urd", "pa"]) expect(isUrduLang(l)).toBe(false);
    });
    it("only Devanagari with no Urdu letters", () => {
        expect(needsUrduScript(HEARD)).toBe(true);
        expect(needsUrduScript(URDU)).toBe(false);
        expect(needsUrduScript("I feel sad today")).toBe(false);
        expect(needsUrduScript("")).toBe(false);
        expect(needsUrduScript(`${URDU} ठीक`)).toBe(false); // already partly Urdu ⇒ leave it
    });
});

describe("what is accepted from the converter", () => {
    it("a clean Urdu answer", () => expect(acceptUrduResult(HEARD, URDU)).toBe(true));
    it("an echo", () => expect(acceptUrduResult(HEARD, HEARD)).toBe(false));
    it("half converted", () => expect(acceptUrduResult(HEARD, "مجھے آج बहुत उदासी")).toBe(false));
    it("English instead", () => expect(acceptUrduResult(HEARD, "I feel very sad today")).toBe(false));
    it("something added", () => expect(acceptUrduResult(HEARD, URDU + " " + URDU + " " + URDU)).toBe(false));
    it("something dropped", () => expect(acceptUrduResult(HEARD, "مجھے")).toBe(false));
    it("empty", () => expect(acceptUrduResult(HEARD, "  ")).toBe(false));
});

describe("repairUrduScript", () => {
    const realFetch = globalThis.fetch;
    beforeEach(() => { vi.stubEnv("OPENAI_API_KEY", "test-key"); });
    afterEach(() => { globalThis.fetch = realFetch; vi.unstubAllEnvs(); });

    it("converts chosen-Urdu speech to Urdu script", async () => {
        globalThis.fetch = answer(URDU) as unknown as typeof fetch;
        const r = await repairUrduScript(HEARD, "ur");
        expect(r.text).toBe(URDU);
        expect(r.why).toBe("converted");
    });

    it("never calls the model for other languages", async () => {
        const f = answer(URDU);
        globalThis.fetch = f as unknown as typeof fetch;
        const r = await repairUrduScript(HEARD, "hi");
        expect(r.text).toBe(HEARD);
        expect(r.why).toBe("not_urdu");
        expect(f).not.toHaveBeenCalled();
    });

    it("never calls the model when the text is already Urdu", async () => {
        const f = answer(URDU);
        globalThis.fetch = f as unknown as typeof fetch;
        const r = await repairUrduScript(URDU, "ur");
        expect(r.text).toBe(URDU);
        expect(f).not.toHaveBeenCalled();
    });

    it("keeps the words as heard on a server error", async () => {
        globalThis.fetch = answer(URDU, false) as unknown as typeof fetch;
        expect((await repairUrduScript(HEARD, "ur")).text).toBe(HEARD);
    });

    it("keeps the words as heard when the network fails", async () => {
        globalThis.fetch = vi.fn(async () => { throw new Error("offline"); }) as unknown as typeof fetch;
        expect((await repairUrduScript(HEARD, "ur")).text).toBe(HEARD);
    });

    it("keeps the words as heard when the answer fails a check", async () => {
        globalThis.fetch = answer("I feel very sad today") as unknown as typeof fetch;
        const r = await repairUrduScript(HEARD, "ur");
        expect(r.text).toBe(HEARD);
        expect(r.why).toBe("rejected");
    });

    it("keeps the words as heard without a key", async () => {
        vi.stubEnv("OPENAI_API_KEY", "");
        const f = answer(URDU);
        globalThis.fetch = f as unknown as typeof fetch;
        expect((await repairUrduScript(HEARD, "ur", { apiKey: "" })).text).toBe(HEARD);
        expect(f).not.toHaveBeenCalled();
    });

    it("a crisis sentence is never changed in meaning — failed check ⇒ exactly as heard", async () => {
        const crisis = "मैं अब और जीना नहीं चाहता";
        globalThis.fetch = answer("میں ٹھیک ہوں") as unknown as typeof fetch; // wrong meaning, too short
        expect((await repairUrduScript(crisis, "ur")).text).toBe(crisis);
    });
});
