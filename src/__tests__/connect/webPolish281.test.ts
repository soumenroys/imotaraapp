// #281 web polish (owner 22 Dec): translation gender · earnings rows say the mode ·
// admin card 'Offers' line · companion's session page shows time, never the person's money.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { genderRule } from "@/lib/connect/translate";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("chat translation knows the companion's gender, never guesses the person's", () => {
  it("known writer ⇒ that gender; unknown reader ⇒ rephrase, no masculine default", () => {
    const r = genderRule({ writer: "female", reader: null });
    expect(r).toMatch(/WRITER is a woman/);
    expect(r).toMatch(/मैं करूँगी/);
    expect(r).toMatch(/READER's gender is NOT known/);
    expect(r).toMatch(/never assume masculine/);
    expect(r).toMatch(/Never carry one person's gender over to the other/);
  });
  it("both unknown ⇒ both rephrase", () => {
    const r = genderRule({});
    expect(r).toMatch(/WRITER's gender is NOT known/);
    expect(r).toMatch(/READER's gender is NOT known/);
  });
  it("the messages route passes the companion's profile gender (writer when the companion writes, reader otherwise)", () => {
    const m = read("src/app/api/connect/sessions/[id]/messages/route.ts");
    expect(m).toMatch(/select\("user_id, gender"\)/);
    expect(m).toMatch(/writer: isConsultant \? companionGender : null/);
    expect(m).toMatch(/reader: isConsultant \? null : companionGender/);
  });
  it("both translation prompts carry the gender rule", () => {
    const t = read("src/lib/connect/translate.ts");
    expect(t.match(/\$\{genderRule\(gender\)\}/g)?.length).toBe(2);
  });
});

describe("companion earnings rows say chat / audio / video", () => {
  it("API returns mode and the row shows its label", () => {
    expect(read("src/app/api/connect/consultant/sessions/route.ts")).toMatch(/currency_code, mode"/);
    const p = read("src/app/connect/page.tsx");
    expect(p).toMatch(/const MODE_LABEL/);
    expect(p).toMatch(/MODE_LABEL\[s\.mode \?\? "chat"\]/);
  });
});

describe("admin companion card has its own 'Offers' line", () => {
  it("lists the session types", () => {
    expect(read("src/app/admin/page.tsx")).toMatch(/Offers: \{\(c\.session_types\?\.length/);
  });
});

describe("companion's session page: time only, never the person's money or the companion's own name", () => {
  const s = read("src/app/connect/session/[id]/page.tsx");
  it("Used + Balance boxes only for the person", () => {
    expect(s).toMatch(/\{isMine && \(<>\s*\{\/\* Consumed \*\/\}/);
    expect(s).toMatch(/isMine \? "grid-cols-4" : "grid-cols-2"/);
  });
  it("header shows the person to the companion", () => {
    expect(s).toMatch(/isMine \? \(consultant\?\.display_name \?\? "Companion"\) : "The person you're supporting"/);
  });
});
