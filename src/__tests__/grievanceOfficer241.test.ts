/**
 * #241 (owner OK'd the exact text, 12 Dec 2026): the privacy policy names a Grievance Officer.
 * Official number only (never the owner's personal one), social@ (owner 26 Dec; was info@) with "Grievance" subject,
 * no "AI" word, placed just above Contact.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/privacy/page.tsx"), "utf8");
const flat = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/\{" "\}/g, " ").replace(/&ldquo;|&rdquo;/g, '"').replace(/\s+/g, " ");

describe("#241 Grievance Officer on /privacy", () => {
  const start = SRC.indexOf('id="grievance-officer"');
  const section = SRC.slice(start, SRC.indexOf("</section>", start));
  const text = flat(section);

  it("has the owner-approved wording", () => {
    expect(start).toBeGreaterThan(-1);
    expect(text).toContain("If you have a complaint about how Imotara handles your personal data, or about anything else on Imotara, you can write to our Grievance Officer:");
    expect(text).toContain("Tapan Kumar Karmakar, Grievance Officer, M/S IMOTARA");
    expect(text).toContain('(please put "Grievance" in the subject line)');
    expect(text).toContain("We will acknowledge your complaint within 48 hours and aim to resolve it within 30 days. If you are in India and are not satisfied with our answer, you may also approach the Data Protection Board of India.");
  });

  it("uses only the official contact details", () => {
    expect(section).toContain('href="mailto:social@imotara.com?subject=Grievance"');
    expect(section).toContain('href="tel:+917003969936"');
    expect(section).not.toMatch(/9007310248/);
  });

  it("sits just above Contact, and says no 'AI'", () => {
    expect(start).toBeLessThan(SRC.indexOf("{/* Contact */}"));
    expect(text).not.toMatch(/\bAI\b/);
  });
});
