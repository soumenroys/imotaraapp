// Your stars → saved people (owner 31 Dec 2026, mock-up B "Whose chart"). Each person has their own chart,
// readings, questions and history; "Me" stays exactly as before; nothing of one person shows for another.
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { peopleStrings, PEOPLE_LANGS, fillPeople } from "@/lib/astro/peopleStrings";
import { personIdOf, cleanLabel, MAX_OTHER_PEOPLE } from "@/lib/astro/people";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const LANGS = ["en", "bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml", "ur", "ar", "he", "es", "fr", "pt", "de", "ru", "id", "zh", "ja"];

describe("words in all 22 languages", () => {
  it("has every language and every word", () => {
    expect([...PEOPLE_LANGS].sort()).toEqual([...LANGS].sort());
    const en = peopleStrings("en");
    for (const l of LANGS) {
      const s = peopleStrings(l);
      for (const k of Object.keys(en) as (keyof typeof en)[]) expect(s[k], `${l}.${k}`).toBeTruthy();
      expect(s.full, l).toContain("{n}");
      expect(s.delConfirm, l).toContain("{name}");
      if (l !== "en") { expect(s.whose, l).not.toBe(en.whose); expect(s.permission, l).not.toBe(en.permission); }
      expect(`${s.permission} ${s.add}`, l).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
    }
    expect(fillPeople(peopleStrings("en").full, { n: "10" })).toBe("You can keep up to 10 people, you included.");
  });
});

describe("person ids and names", () => {
  it("only a uuid picks a person; anything else is 'Me'", () => {
    expect(personIdOf("0F1E2D3C-4B5A-6978-8796-A5B4C3D2E1F0")).toBe("0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0");
    for (const bad of [null, undefined, "", "me", "1 or 1=1", "../x", "0f1e2d3c-4b5a-6978-8796"]) expect(personIdOf(bad)).toBeNull();
  });
  it("names are one tidy line of at most 40 characters", () => {
    expect(cleanLabel("  Wife\n —   Riya  ")).toBe("Wife — Riya");
    expect(cleanLabel("   ")).toBeNull();
    expect(cleanLabel("x".repeat(60))!.length).toBe(40);
    expect(MAX_OTHER_PEOPLE).toBe(9);
  });
});

describe("the server keeps each person's things apart", () => {
  it("every chart route loads the chart through loadSubject (scoped to the caller)", () => {
    for (const r of ["reading", "ask", "trends"]) {
      const s = read(`src/app/api/astro/${r}/route.ts`);
      expect(s, r).toMatch(/loadSubject\(/);
      expect(s, r).not.toMatch(/from\("astro_profiles"\)/);
    }
    const people = read("src/lib/astro/people.ts");
    expect(people).toMatch(/from\("astro_people"\)\.select\("\*"\)\.eq\("id", person\)\.eq\("user_id", uid\)/);
  });
  it("questions are saved and read per person ('Me' = no person)", () => {
    const ask = read("src/app/api/astro/ask/route.ts");
    expect(ask).toMatch(/insert\(\{ user_id: uid, person_id: person,/);
    expect(ask).toMatch(/person \? mine\.eq\("person_id", person\) : mine\.is\("person_id", null\)/);
    expect(read("src/app/api/astro/history/route.ts")).toMatch(/person \? mine\.eq\("person_id", person\) : mine\.is\("person_id", null\)/);
  });
  it("a saved person's readings have their own cache", () => {
    const r = read("src/app/api/astro/reading/route.ts");
    expect(r).toMatch(/astro_people_readings/);
    expect(r).toMatch(/onConflict: "person_id,period,period_key,lang,system"/);
  });
  it("deleting 'Me' keeps the saved people; deleting a person removes only theirs", () => {
    const p = read("src/app/api/astro/profile/route.ts");
    expect(p).toMatch(/from\("astro_asks"\)\.delete\(\)\.eq\("user_id", uid\)\.is\("person_id", null\)/);
    expect(p).toMatch(/from\("astro_asks"\)\.delete\(\)\.eq\("user_id", uid\)\.eq\("person_id", person\)/);
    expect(p).toMatch(/from\("astro_people"\)\.delete\(\)\.eq\("id", person\)\.eq\("user_id", uid\)/);
    expect(p).toMatch(/>= MAX_OTHER_PEOPLE/);
  });
  it("the database change only adds", () => {
    const sql = read("docs/sql/astro_people_365.sql").replace(/--.*$/gm, "");
    expect(sql).not.toMatch(/\bdrop\b|\btruncate\b|alter column|rename/i);
    expect(sql).toMatch(/revoke all on public\.astro_people from public, anon, authenticated/);
    expect(sql).toMatch(/revoke all on public\.astro_people_readings from public, anon, authenticated/);
    expect(sql).toMatch(/enable row level security/);
  });
});

describe("the page", () => {
  const c = read("src/app/stars/StarsClient.tsx");
  it("rebuilds the whole page for each chart and passes the person everywhere", () => {
    expect(c).toMatch(/key=\{`\$\{person\}:\$\{who \?\? "me"\}`\}/);
    expect(c).toMatch(/\/api\/astro\/profile\?person=/);
    expect(c).toMatch(/\.\.\.\(pq \? \{ person: pq \} : \{\}\)/);
    expect(c).toMatch(/person: pq, tz:/);
    expect(c).toMatch(/<TrendsCard[^>]*person=\{pq\}/);
    expect(c).toMatch(/<StarsTrail lang=.*person=\{pq\}/);
    expect(c).toMatch(/<StarsTrailTv lang=.*person=\{pq\}/);
    expect(c).toMatch(/<PeopleSelect /);
  });
  it("the form asks for a name and shows the permission note for someone else", () => {
    const f = read("src/components/astro/BirthForm.tsx");
    expect(f).toMatch(/other \? tp\.permission : t\.noNameLine/);
    expect(f).toMatch(/newPerson: true, label: personName/);
  });
  it("the Privacy page has the owner-approved line", () => {
    expect(read("src/app/privacy/page.tsx")).toMatch(/save the birth details of other people, up to nine, each under a name you choose/);
  });
});
