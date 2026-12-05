// SimIDE QA text-pin ratchet (P148 CLEAN-5): counts the "source text pins" in run_full_simide_qa.js — string
// needles a static check looks for inside source files (`[js, "function foo"]` pairs and string lists filtered with
// indexOf / includes). Such pins break on harmless refactors and pass even when the behaviour is broken, so their
// number may only go down: new checks are behaviour tests (tests/*.py, tests_js/*.js, qa/ runtime suites R…).
// Usage: node tools/qa_text_pins.js            → prints the count per check, exits 1 if above the baseline
//        node tools/qa_text_pins.js --update   → writes tools/qa_text_pins_baseline.json (only when it went down)
const fs = require("fs"),
  path = require("path");
const ROOT = path.resolve(__dirname, "..");
const BASE = path.join(__dirname, "qa_text_pins_baseline.json");
const src = fs.readFileSync(path.join(ROOT, "run_full_simide_qa.js"), "utf8");

// Light scanner (no parser dependency): split into check("ID", …) blocks and count pins inside each.
const counts = {};
const re = /\bcheck\("([SU][\w.]+)",/g;
const starts = [];
let m;
while ((m = re.exec(src))) starts.push([m.index, m[1]]);
starts.forEach(([at, id], i) => {
  const body = src.slice(at, i + 1 < starts.length ? starts[i + 1][0] : src.length);
  let n = 0;
  // [srcVar, "needle"] / [srcVar, 'needle'] pairs
  n += (body.match(/\[\s*[A-Za-z_$][\w$]*\s*,\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*\]/g) || []).length;
  // ["needle", "needle"].filter(k => x.indexOf(k) === -1 / !x.includes(k))
  for (const lm of body.matchAll(
    /\[((?:\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*,?)+)\]\s*\.filter\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*(?:!\s*\w+\.includes\(\s*\2|\w+\.indexOf\(\s*\2\s*\)\s*===\s*-1)/g,
  )) {
    n += (lm[1].match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g) || []).length;
  }
  if (n) counts[id] = (counts[id] || 0) + n;
});
const total = Object.values(counts).reduce((a, b) => a + b, 0);
const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, "utf8")) : null;
if (process.argv.includes("--list"))
  Object.entries(counts)
    .sort()
    .forEach(([k, v]) => console.log(`${k} ${v}`));
if (process.argv.includes("--update")) {
  if (base && total > base.total) {
    console.log(`qa text pins: ${total} > baseline ${base.total} — replace pins with behaviour tests instead`);
    process.exit(1);
  }
  fs.writeFileSync(BASE, JSON.stringify({ total, perCheck: counts }, null, 1) + "\n");
  console.log(`qa text pins baseline written: ${total}`);
  process.exit(0);
}
if (!base) {
  console.log(`qa text pins: ${total} (no baseline — run with --update)`);
  process.exit(1);
}
if (total > base.total) {
  console.log(
    `qa text pins: ${total} > baseline ${base.total} — new source-text pins are not allowed; write a behaviour test (tests/, tests_js/, qa/ R…)`,
  );
  process.exit(1);
}
console.log(
  `qa text pins OK: ${total} (baseline ${base.total})${total < base.total ? " — lower the baseline: node tools/qa_text_pins.js --update" : ""}`,
);
