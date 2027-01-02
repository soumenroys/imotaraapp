import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isReadyVideoPath, readyVideoUrl, READY_LINK_SECONDS } from "@/lib/social/readyVideo";
import { CARD_BUCKET } from "@/lib/social/cardStore";

describe("ready-made videos (owner 02 Jan 2027: post the 26 finished videos on FB + IG)", () => {
  it("knows a ready-made path from a drawn card's path", () => {
    expect(isReadyVideoPath("ready/2027-01/A1.mp4")).toBe(true);
    expect(isReadyVideoPath("ready/B12L.mp4")).toBe(true);
    // ensureCard.ts writes `<post-id>/…` — never mistaken for a ready video.
    expect(isReadyVideoPath("3f1c/card.jpg")).toBe(false);
    expect(isReadyVideoPath("3f1c/video.mp4")).toBe(false);
    expect(isReadyVideoPath(null)).toBe(false);
    expect(isReadyVideoPath("ready/../secret.mp4")).toBe(false);
    expect(isReadyVideoPath("ready/A1.gif")).toBe(false);
  });

  it("asks storage for a short-lived signed link in the card bucket", async () => {
    const calls: unknown[] = [];
    const db = {
      storage: {
        from(bucket: string) {
          return {
            async createSignedUrl(path: string, secs: number) {
              calls.push([bucket, path, secs]);
              return { data: { signedUrl: `https://test.supabase.co/sign/${path}?token=t` }, error: null };
            },
          };
        },
      },
    } as never;
    const r = await readyVideoUrl(db, "ready/A1.mp4");
    expect(r).toEqual({ ok: true, url: "https://test.supabase.co/sign/ready/A1.mp4?token=t" });
    expect(calls).toEqual([[CARD_BUCKET, "ready/A1.mp4", READY_LINK_SECONDS]]);
  });

  it("says why when storage gives no link, and refuses a path that is not ready-made", async () => {
    const db = {
      storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: { message: "Object not found" } }) }) },
    } as never;
    const r = await readyVideoUrl(db, "ready/A1.mp4");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.why).toMatch(/Object not found/);
    const bad = await readyVideoUrl(db, "abc/video.mp4");
    expect(bad.ok).toBe(false);
  });

  it("the publish cron reads media_path and uses the signed link only for ready-made videos", () => {
    const src = readFileSync(join(process.cwd(), "src/app/api/cron/social-publish/route.ts"), "utf8");
    expect(src).toMatch(/media_kind, media_path,/);
    expect(src).toMatch(/isReadyVideoPath\(post\.media_path/);
    // Drawn videos keep our own route.
    expect(src).toMatch(/let videoUrl = videoUrlFor\(/);
  });
});
