/**
 * 🔑 Owner, 5 Dec 2026 (option A): "if a model expires or is deactivated, move to the
 * next available higher model". Gemini already self-healed; OpenAI did not — a retired
 * gpt-4.1 would have sent EVERY reply to the Gemini backup with an "OpenAI down" alert.
 *
 * ✅ Now: OpenAI's "model not found" ⇒ the next model set in advance answers, at once,
 *    and a clear "model retired" alert is raised. Any other error (slow, 5xx, 429) never
 *    switches models. No real network: every OpenAI answer here is simulated.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  currentOpenAIModel,
  markOpenAIModelRetired,
  isModelRetiredError,
  modelRequestFields,
  sendWithModelChain,
  DEFAULT_NEXT_MODELS,
  __resetRetiredModelsForTests,
} from "@/lib/imotara/openaiModelChain";

const saved = { ...process.env };
const notFound = (model: string) =>
  new Response(
    JSON.stringify({ error: { message: `The model \`${model}\` does not exist or you do not have access to it.`, type: "invalid_request_error", code: "model_not_found" } }),
    { status: 404, headers: { "Content-Type": "application/json" } },
  );
const okJson = (text: string) =>
  new Response(JSON.stringify({ choices: [{ message: { content: text }, finish_reason: "stop" }] }), {
    status: 200, headers: { "Content-Type": "application/json" },
  });
const okStream = (text: string) =>
  new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`, {
    status: 200, headers: { "Content-Type": "text/event-stream" },
  });

describe("which answers count as 'model retired'", () => {
  it("404, or 400 that names model_not_found / does not exist / deprecated", () => {
    expect(isModelRetiredError(404, "")).toBe(true);
    expect(isModelRetiredError(400, '{"error":{"code":"model_not_found"}}')).toBe(true);
    expect(isModelRetiredError(400, "The model gpt-4.1 has been deprecated")).toBe(true);
    expect(isModelRetiredError(400, "The model `x` does not exist")).toBe(true);
  });
  it("⛔ slow, down, rate-limited, unpaid or a bad request are NOT retirement", () => {
    expect(isModelRetiredError(429, "model_not_found")).toBe(false);
    expect(isModelRetiredError(500, "does not exist")).toBe(false);
    expect(isModelRetiredError(401, "")).toBe(false);
    expect(isModelRetiredError(400, "max_tokens is too large")).toBe(false);
    expect(isModelRetiredError(402, "insufficient_quota")).toBe(false);
  });
});

describe("the model chain", () => {
  beforeEach(() => { __resetRetiredModelsForTests(); process.env.IMOTARA_AI_MODEL = "gpt-4.1"; delete process.env.IMOTARA_AI_MODEL_NEXT; });
  afterEach(() => { process.env = { ...saved }; __resetRetiredModelsForTests(); });

  it("uses IMOTARA_AI_MODEL until it is retired, then the defaults in order, then none", () => {
    expect(currentOpenAIModel()).toBe("gpt-4.1");
    expect(markOpenAIModelRetired("gpt-4.1")).toBe(DEFAULT_NEXT_MODELS[0]);
    expect(currentOpenAIModel()).toBe(DEFAULT_NEXT_MODELS[0]);
    expect(markOpenAIModelRetired(DEFAULT_NEXT_MODELS[0])).toBe(DEFAULT_NEXT_MODELS[1]);
    expect(markOpenAIModelRetired(DEFAULT_NEXT_MODELS[1])).toBeNull();
    expect(currentOpenAIModel()).toBeNull();
  });
  it("IMOTARA_AI_MODEL_NEXT (set in Vercel) replaces the defaults; repeats are ignored", () => {
    process.env.IMOTARA_AI_MODEL_NEXT = " gpt-4.1 , gpt-5.4 ";
    expect(markOpenAIModelRetired("gpt-4.1")).toBe("gpt-5.4");
  });
  it("request fields: gpt-4.x unchanged; gpt-5 family asks for no thinking, no temperature", () => {
    expect(modelRequestFields("gpt-4.1", 350, 0.7)).toEqual({ max_tokens: 350, temperature: 0.7 });
    expect(modelRequestFields("gpt-5.1", 350, 0.7)).toEqual({ max_completion_tokens: 350, reasoning_effort: "none" });
    expect(modelRequestFields("gpt-5.5", 350, 0.7)).toEqual({ max_completion_tokens: 350, reasoning_effort: "none" });
    expect(modelRequestFields("gpt-5", 350, 0.7)).toEqual({ max_completion_tokens: 350, reasoning_effort: "minimal" });
    expect(modelRequestFields("gpt-5-mini", 350, 0.7)).toEqual({ max_completion_tokens: 350, reasoning_effort: "minimal" });
    expect(modelRequestFields("o3", 350, 0.7)).toEqual({ max_completion_tokens: 350, reasoning_effort: "minimal" });
  });
  it("sendWithModelChain: retired ⇒ next model; any other error ⇒ returned as is, no switch", async () => {
    const seen: string[] = [];
    const r1 = await sendWithModelChain(async (m) => { seen.push(m); return m === "gpt-4.1" ? notFound(m) : okJson("hi"); });
    expect(r1?.ok).toBe(true);
    expect(seen).toEqual(["gpt-4.1", DEFAULT_NEXT_MODELS[0]]);

    __resetRetiredModelsForTests();
    const seen2: string[] = [];
    const r2 = await sendWithModelChain(async (m) => { seen2.push(m); return new Response("rate limited", { status: 429 }); });
    expect(r2?.status).toBe(429);
    expect(seen2).toEqual(["gpt-4.1"]);
    expect(currentOpenAIModel()).toBe("gpt-4.1");
  });
});

describe("the real reply path (callImotaraAI / streamImotaraAI)", () => {
  let errors: string[];
  let bodies: Array<Record<string, unknown>>;
  beforeEach(() => {
    vi.resetModules();
    process.env.OPENAI_API_KEY = "test-openai";
    process.env.GEMINI_API_KEY = "test-gemini";
    process.env.IMOTARA_AI_MODEL = "gpt-4.1";
    delete process.env.IMOTARA_AI_MODEL_NEXT;
    delete process.env.ALERT_GMAIL_USER;
    delete process.env.ALERT_GMAIL_APP_PASSWORD;
    errors = [];
    bodies = [];
    vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { errors.push(a.map(String).join(" ")); });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); process.env = { ...saved }; });

  function stubOpenAI(answer: (model: string, stream: boolean) => Response) {
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes("generativelanguage")) throw new Error("Gemini must not be called in this test");
      const body = JSON.parse(String(init?.body ?? "{}"));
      bodies.push(body);
      return answer(body.model, !!body.stream);
    });
    vi.stubGlobal("fetch", f);
    return f;
  }

  it("JSON path: gpt-4.1 'not found' ⇒ gpt-5.1 answers in the same request; next request goes straight to it", async () => {
    stubOpenAI((m) => (m === "gpt-4.1" ? notFound(m) : okJson("That sounds like a heavy day.")));
    const { callImotaraAI } = await import("@/lib/imotara/aiClient");
    const r = await callImotaraAI("I had a long day.", { clientBudgetMs: 30_000 });
    expect(r.text).toBe("That sounds like a heavy day.");
    expect(r.meta.from).toBe("openai");
    expect(bodies.map((b) => b.model)).toEqual(["gpt-4.1", "gpt-5.1"]);
    expect(bodies[1]).toMatchObject({ max_completion_tokens: expect.any(Number), reasoning_effort: "none" });
    expect(bodies[1]).not.toHaveProperty("temperature");
    expect(bodies[1]).not.toHaveProperty("max_tokens");
    expect(errors.some((e) => /OpenAI reply model retired/.test(e))).toBe(true);
    expect(errors.some((e) => /OpenAI unavailable/.test(e))).toBe(false);

    await callImotaraAI("Still here.", { clientBudgetMs: 30_000 });
    expect(bodies.map((b) => b.model)).toEqual(["gpt-4.1", "gpt-5.1", "gpt-5.1"]); // no wasted call
  });

  it("stream path: gpt-4.1 'not found' ⇒ the reply streams from gpt-5.1", async () => {
    stubOpenAI((m, stream) => (m === "gpt-4.1" ? notFound(m) : stream ? okStream("I'm listening.") : okJson("x")));
    const { streamImotaraAI } = await import("@/lib/imotara/aiClient");
    let text = "";
    for await (const t of streamImotaraAI("I had a long day.", { clientBudgetMs: 30_000 })) text += t;
    expect(text).toBe("I'm listening.");
    expect(bodies.map((b) => b.model)).toEqual(["gpt-4.1", "gpt-5.1"]);
    expect(errors.some((e) => /OpenAI reply model retired/.test(e))).toBe(true);
  });

  it("⛔ a 500 from OpenAI does NOT switch models (old path: Gemini backup + 'unavailable' alert)", async () => {
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes("generativelanguage")) {
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Backup reply." }] } }] }), { status: 200 });
      }
      bodies.push(JSON.parse(String(init?.body ?? "{}")));
      return new Response("server error", { status: 500 });
    });
    vi.stubGlobal("fetch", f);
    const { callImotaraAI } = await import("@/lib/imotara/aiClient");
    await callImotaraAI("I had a long day.", { clientBudgetMs: 30_000 });
    expect(bodies.map((b) => b.model)).toEqual(["gpt-4.1"]);
    expect(errors.some((e) => /OpenAI unavailable/.test(e))).toBe(true);
    expect(errors.some((e) => /model retired/.test(e))).toBe(false);
  });

  it("today's request to gpt-4.1 is byte-for-byte the same fields as before (max_tokens + temperature)", async () => {
    stubOpenAI(() => okJson("ok"));
    const { callImotaraAI } = await import("@/lib/imotara/aiClient");
    await callImotaraAI("hi", { clientBudgetMs: 30_000, maxTokens: 333, temperature: 0.6 });
    expect(bodies[0]).toMatchObject({ model: "gpt-4.1", max_tokens: 333, temperature: 0.6 });
    expect(bodies[0]).not.toHaveProperty("max_completion_tokens");
    expect(bodies[0]).not.toHaveProperty("reasoning_effort");
  });
});
