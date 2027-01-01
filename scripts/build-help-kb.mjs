#!/usr/bin/env node
// Compiles the public help docs (src/content/help/*.md) into a single JSON
// bundle (src/content/help/helpKb.json) that the /api/help-chat route imports
// statically. Run after editing any help doc:
//   node scripts/build-help-kb.mjs
// The JSON is committed so no build-time hook is needed.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const helpDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "content", "help");
const files = readdirSync(helpDir).filter((f) => f.endsWith(".md")).sort();

if (files.length === 0) {
  console.error("No .md files found in src/content/help — nothing to build.");
  process.exit(1);
}

const docs = files.map((file) => {
  const content = readFileSync(join(helpDir, file), "utf8").trim();
  const firstLine = content.split("\n")[0] ?? "";
  const title = firstLine.replace(/^#\s*/, "").trim() || file.replace(/\.md$/, "");
  return { id: file.replace(/\.md$/, ""), title, content };
});

// #361 step 33 (owner OK 01 Jan): token versions of the docs that talk about plans live in
// src/content/help/tokens/<same name>.md. docsTokens = every doc, with those swapped in; the help
// chat uses it once IMOTARA_TOKENS=on (helpSearch.ts). No tokens/ file ⇒ the doc is the same in both.
const tokDir = join(helpDir, "tokens");
const tokFiles = new Set(readdirSync(tokDir).filter((f) => f.endsWith(".md")));
for (const f of tokFiles) if (!files.includes(f)) { console.error(`tokens/${f} has no matching help doc`); process.exit(1); }
const docsTokens = files.map((file) => {
  if (!tokFiles.has(file)) return docs.find((d) => d.id === file.replace(/\.md$/, ""));
  const content = readFileSync(join(tokDir, file), "utf8").trim();
  const title = (content.split("\n")[0] ?? "").replace(/^#\s*/, "").trim() || file.replace(/\.md$/, "");
  return { id: file.replace(/\.md$/, ""), title, content };
});

const out = join(helpDir, "helpKb.json");
writeFileSync(out, JSON.stringify({ generatedAt: null, docs, docsTokens }, null, 1) + "\n");
const totalKb = (docs.reduce((n, d) => n + d.content.length, 0) / 1024).toFixed(1);
console.log(`helpKb.json written: ${docs.length} docs, ${totalKb} KB of content.`);
