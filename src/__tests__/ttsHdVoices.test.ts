// 13 Dec 2026 (owner: "the reading sounds metallic / artificial — not like Claude or GPT"; picked Aarti by
// ear, OK'd Arjun as the male voice). bn hi ta te kn move to Azure's HD voices; the rest stay as they are.
import { describe, it, expect, afterEach, vi } from "vitest";
import fs from "fs";
import path from "path";
import {
    AZURE_VOICES, resolveVoice, isMultilingualHdVoice, standardVoiceBeforeHd, hdMaxBytes, HD_BYTES_PER_SECOND,
} from "@/lib/azure-tts/voices";
import { azureConfigForHdVoice } from "@/lib/azure-tts/regionRouter";
import { limitStreamBytes } from "@/lib/azure-tts/limitStreamBytes";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/tts/route.ts"), "utf8");
const AARTI = "en-IN-Aarti:DragonHDLatestNeural";
const ARJUN = "en-IN-Arjun:DragonHDLatestNeural";

describe("which languages use the HD voices", () => {
    it("bn hi ta te kn: Aarti for female and neutral, Arjun for male", () => {
        for (const l of ["bn", "hi", "ta", "te", "kn"]) {
            expect(resolveVoice(l, "female"), l).toBe(AARTI);
            expect(resolveVoice(l, "male"), l).toBe(ARJUN);
            expect(resolveVoice(l, undefined), l).toBe(AARTI);
        }
    });
    it("no other language is on an HD voice (ur: nonsense after the sentence; ml: dropped words; mr gu pa or: none exists)", () => {
        for (const [l, v] of Object.entries(AZURE_VOICES)) {
            if (["bn", "hi", "ta", "te", "kn"].includes(l)) continue;
            for (const name of [v.male, v.female, v.neutral]) expect(isMultilingualHdVoice(name), `${l} ${name}`).toBe(false);
        }
    });
    it("each HD language keeps its old voice as the backup", () => {
        expect(standardVoiceBeforeHd("bn", "female")).toBe("bn-IN-TanishaaNeural");
        expect(standardVoiceBeforeHd("bn", "male")).toBe("bn-IN-BashkarNeural");
        expect(standardVoiceBeforeHd("hi", "female")).toBe("hi-IN-Kavya:MAI-Voice-2");
        expect(standardVoiceBeforeHd("ur", "male")).toBeUndefined();
    });
});

describe("HD voices go only to a region that has them", () => {
    afterEach(() => vi.unstubAllEnvs());
    it("eastus and centralindia are used as they are", () => {
        expect(azureConfigForHdVoice({ key: "k", region: "eastus" }).region).toBe("eastus");
        expect(azureConfigForHdVoice({ key: "k", region: "centralindia" }).region).toBe("centralindia");
    });
    it("japaneast → centralindia, northeurope → eastus", () => {
        vi.stubEnv("AZURE_SPEECH_KEY_IN", "kin"); vi.stubEnv("AZURE_SPEECH_REGION_IN", "centralindia");
        vi.stubEnv("AZURE_SPEECH_KEY_US", "kus"); vi.stubEnv("AZURE_SPEECH_REGION_US", "eastus");
        expect(azureConfigForHdVoice({ key: "k", region: "japaneast" })).toEqual({ key: "kin", region: "centralindia" });
        expect(azureConfigForHdVoice({ key: "k", region: "northeurope" })).toEqual({ key: "kus", region: "eastus" });
    });
    it("never throws: missing credentials keep the current region (the backup voice then answers)", () => {
        vi.stubEnv("AZURE_SPEECH_KEY_IN", ""); vi.stubEnv("AZURE_SPEECH_REGION_IN", "");
        expect(azureConfigForHdVoice({ key: "k", region: "japaneast" }).region).toBe("japaneast");
    });
});

describe("the length guard", () => {
    it("allows more than twice any real reading (6 chars/s + 2 s), scaled by speed", () => {
        expect(hdMaxBytes(60)).toBe(HD_BYTES_PER_SECOND * 12);
        expect(hdMaxBytes(60, 0.5)).toBe(HD_BYTES_PER_SECOND * 24);
        expect(hdMaxBytes(60, 9)).toBe(Math.ceil(HD_BYTES_PER_SECOND * 12 / 1.5)); // clamped
        // Measured Bengali 217 chars took 13–14 s; the guard allows ~38 s.
        expect(hdMaxBytes(217) / HD_BYTES_PER_SECOND).toBeGreaterThan(14 * 2);
    });

    const streamOf = (chunks: number[]) => new ReadableStream<Uint8Array>({
        start(c) { for (const n of chunks) c.enqueue(new Uint8Array(n)); c.close(); },
    });
    const total = async (s: ReadableStream<Uint8Array>) => {
        let n = 0; const r = s.getReader();
        for (;;) { const { done, value } = await r.read(); if (done) return n; n += value.byteLength; }
    };
    it("passes a normal clip through untouched", async () => {
        const onCut = vi.fn();
        expect(await total(limitStreamBytes(streamOf([1000, 1000, 500]), 5000, onCut))).toBe(2500);
        expect(onCut).not.toHaveBeenCalled();
    });
    it("ends a clip that runs past the limit, exactly at the limit", async () => {
        const onCut = vi.fn();
        expect(await total(limitStreamBytes(streamOf([3000, 3000, 3000]), 5000, onCut))).toBe(5000);
        expect(onCut).toHaveBeenCalledTimes(1);
    });
});

describe("/api/tts with an HD voice", () => {
    it("tells the multilingual voice the language", () => {
        expect(ROUTE).toContain('`<lang xml:lang="${locale}">${inner}</lang>`');
    });
    it("sends no emotion style or prosody nudge to an HD voice", () => {
        expect(ROUTE).toContain("const style   = isHd ? undefined : resolveStyle(lang, gender, emotion);");
        expect(ROUTE).toContain("const prosody = (style || isHd) ? undefined : resolveProsody(lang, gender, emotion);");
    });
    it("an HD failure asks for the old voice before giving up, and the ok-check still comes before streaming", () => {
        const backup = ROUTE.indexOf("const backup = standardVoiceBeforeHd(baseLang, gender);");
        const okCheck = ROUTE.indexOf("    if (!azureRes.ok) {\n        const errText");
        const stream = ROUTE.indexOf("return new NextResponse(outBody");
        expect(backup).toBeGreaterThan(-1);
        expect(backup).toBeLessThan(okCheck);
        expect(okCheck).toBeLessThan(stream);
    });
    it("only a generative HD voice is length-guarded", () => {
        expect(ROUTE).toMatch(/isMultilingualHdVoice\(usedVoice\) && azureRes\.body\s*\?\s*limitStreamBytes/);
    });
});
