// Option A (owner, 13 Dec 2026): a clip Azure has not answered in 3 s is asked for again.
import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import path from "path";
import { hedgedFetch } from "@/lib/azure-tts/hedgedFetch";

const ok = (tag: string) => new Response(tag, { status: 200 });
const bad = (status: number) => new Response("x", { status });
const after = <T,>(ms: number, v: () => T, signal?: AbortSignal) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => resolve(v()), ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("aborted", "AbortError")); });
  });

describe("hedgedFetch", () => {
  it("a normal clip: one request, no hedge", async () => {
    const attempt = vi.fn((s: AbortSignal) => after(50, () => ok("a"), s));
    const res = await hedgedFetch(attempt, 300);
    expect(await res.text()).toBe("a");
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("a slow clip: the second request wins and the first is cancelled", async () => {
    let n = 0;
    const aborted: boolean[] = [];
    const onHedge = vi.fn();
    const attempt = (s: AbortSignal) => {
      const i = n++;
      s.addEventListener("abort", () => { aborted[i] = true; });
      return i === 0 ? after(5_000, () => ok("slow"), s) : after(50, () => ok("fast"), s);
    };
    const t0 = Date.now();
    const res = await hedgedFetch(attempt, 200, onHedge);
    expect(await res.text()).toBe("fast");
    expect(Date.now() - t0).toBeLessThan(1_000);
    expect(onHedge).toHaveBeenCalledTimes(1);
    expect(aborted[0]).toBe(true);
  });

  it("slow, then the hedge fails: the original's answer is still used", async () => {
    let n = 0;
    const attempt = (s: AbortSignal) => (n++ === 0 ? after(400, () => ok("orig"), s) : after(10, () => bad(503), s));
    const res = await hedgedFetch(attempt, 100);
    expect(await res.text()).toBe("orig");
  });

  it("an early Azure error comes back as it always did (no hedge)", async () => {
    const attempt = vi.fn((s: AbortSignal) => after(10, () => bad(400), s));
    const res = await hedgedFetch(attempt, 300);
    expect(res.status).toBe(400);
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("both fail ⇒ a normal non-OK answer for the route's existing handling", async () => {
    let n = 0;
    const attempt = (s: AbortSignal) => (n++ === 0 ? after(300, () => bad(500), s) : after(10, () => bad(503), s));
    const res = await hedgedFetch(attempt, 100);
    expect(res.ok).toBe(false);
  });

  it("network error before the hedge point is rethrown as before", async () => {
    const attempt = () => Promise.reject(new Error("ECONNRESET"));
    await expect(hedgedFetch(attempt, 300)).rejects.toThrow("ECONNRESET");
  });
});

describe("the route uses it for the main synthesis", () => {
  const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/tts/route.ts"), "utf8");
  it("hedged at 3 s, same SSML", () => {
    expect(ROUTE).toContain("azureRes = await hedgedFetch((signal) => synthesize(bodyXml, signal), HEDGE_AFTER_MS,");
  });
});
