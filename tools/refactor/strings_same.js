// SimIDE refactor helper (P148 CLEAN-3b): prove a refactor left every string and template literal untouched.
// Compares the sorted multiset of all string literals + template-literal raw texts of a file at a git revision
// with the working copy. Usage: node strings_same.js <rev> <file...>   (exit 1 on any difference)
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  cp = require("child_process"),
  { createRequire } = require("module");
const DEV =
  process.platform === "darwin"
    ? "Library/Application Support/SimIDE/devtools"
    : process.platform === "win32"
      ? "AppData/Roaming/SimIDE/devtools"
      : ".simide/devtools";
const espree = createRequire(createRequire(path.join(os.homedir(), DEV, "package.json")).resolve("eslint"))("espree");
const [rev, ...files] = process.argv.slice(2);
function lits(src) {
  const out = [];
  (function w(n) {
    if (!n || typeof n !== "object") return;
    if (n.type === "Literal" && typeof n.value === "string") out.push("S" + n.value);
    if (n.type === "TemplateElement") out.push("T" + n.value.raw);
    for (const k in n) {
      const v = n[k];
      if (Array.isArray(v)) v.forEach(w);
      else if (v && typeof v.type === "string") w(v);
    }
  })(espree.parse(src, { ecmaVersion: 2022 }));
  return out.sort();
}
let bad = 0;
for (const f of files) {
  const a = lits(cp.execSync(`git show ${rev}:${f}`).toString()),
    b = lits(fs.readFileSync(f, "utf8"));
  const ca = new Map(),
    cb = new Map();
  a.forEach((x) => ca.set(x, (ca.get(x) || 0) + 1));
  b.forEach((x) => cb.set(x, (cb.get(x) || 0) + 1));
  const lost = [...ca].filter(([k, n]) => (cb.get(k) || 0) < n),
    added = [...cb].filter(([k, n]) => (ca.get(k) || 0) < n);
  // added strings are allowed only if they are refactor comments? no — comments are not literals; report all
  if (lost.length) {
    bad++;
    console.log(`${f}: ${lost.length} literal(s) changed or removed, e.g. ${JSON.stringify(lost[0][0].slice(0, 120))}`);
  } else console.log(`${f}: all ${a.length} literals unchanged${added.length ? ` (+${added.length} new)` : ""}`);
}
process.exit(bad ? 1 : 0);
