// SimIDE FND-A2 M2 step C (P176): promote names that a src module publishes with `window.X = …` (usually inside an IIFE,
// where X is a closure) to real exports, so other modules can import them:
//   - the module gets `export let X, Y, …;` plus one helper `simideBind__(name, value)` that assigns the module binding and
//     returns the value;
//   - every `window.X = expr` in that module becomes `window.X = simideBind__("X", expr)` (window.X stays for inline
//     handlers and the QA suites; works even when an IIFE local of the same name shadows the module binding).
// Afterwards tools/refactor/window_reads_to_imports.js turns the reads into imports.
// Promoted: names read somewhere in src/ as window.X, written on window by exactly one module, not a browser global and
// not already a top-level name of any module.
// Usage: node tools/refactor/promote_window_names.js [--dry]
"use strict";
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  { createRequire } = require("module");
const ROOT = path.resolve(__dirname, "..", "..");
const DEV =
  process.platform === "darwin"
    ? "Library/Application Support/SimIDE/devtools"
    : process.platform === "win32"
      ? "AppData/Roaming/SimIDE/devtools"
      : ".simide/devtools";
const req = createRequire(path.join(os.homedir(), DEV, "package.json"));
const espree = createRequire(req.resolve("eslint"))("espree");
const browser = new Set(Object.keys(req("globals").browser));
const dry = process.argv.includes("--dry");

const files = require("../module_order.js")
  .moduleOrder(ROOT)
  .filter((f) => !f.endsWith(".gen.js"));
function walk(n, p, cb) {
  if (!n || typeof n.type !== "string") return;
  cb(n, p);
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach((x) => walk(x, n, cb));
    else if (v && typeof v.type === "string") walk(v, n, cb);
  }
}
const winMember = (n) =>
  n.type === "MemberExpression" && !n.computed && n.object.type === "Identifier" && /^(window|globalThis)$/.test(n.object.name);

const src = {},
  ast = {},
  top = new Set(),
  writers = {},
  reads = new Set();
for (const f of files) {
  src[f] = fs.readFileSync(path.join(ROOT, f), "utf8");
  ast[f] = espree.parse(src[f], { ecmaVersion: 2022, sourceType: "module", range: true });
  for (const st of ast[f].body) {
    const d = st.type === "ExportNamedDeclaration" ? st.declaration : st;
    if (d && d.declarations) d.declarations.forEach((x) => x.id.type === "Identifier" && top.add(x.id.name));
    else if (d && d.id && /Declaration$/.test(d.type)) top.add(d.id.name);
  }
  walk(ast[f], null, (n, p) => {
    if (!winMember(n)) return;
    if (p && p.type === "AssignmentExpression" && p.left === n && p.operator === "=")
      (writers[n.property.name] = writers[n.property.name] || new Set()).add(f);
    else reads.add(n.property.name);
  });
}
// names that code outside src/ writes (bridge-injected inline scripts, the HTML shell, the desktop app, QA suites, vendor
// shims) must stay window-only: a module binding would never see those writes
const outside = [
  "simide_studio_modular.html",
  "simide_desktop.py",
  ...fs.readdirSync(path.join(ROOT, "bridge_parts")).map((f) => "bridge_parts/" + f),
  ...fs.readdirSync(path.join(ROOT, "qa")).map((f) => "qa/" + f),
]
  .filter((f) => fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).isFile())
  .map((f) => fs.readFileSync(path.join(ROOT, f), "utf8"))
  .join("\n");
const writtenOutside = (x) => new RegExp(`\\b(?:window\\.)?${x.replace(/\$/g, "\\$")}\\s*=(?!=)`).test(outside);
const promote = Object.keys(writers).filter(
  (x) => writers[x].size === 1 && reads.has(x) && !top.has(x) && !browser.has(x) && !/^(on|__)/.test(x) && !writtenOutside(x),
);
const byFile = {};
for (const x of promote) (byFile[[...writers[x]][0]] = byFile[[...writers[x]][0]] || []).push(x);

let sites = 0;
for (const [f, names] of Object.entries(byFile)) {
  const set = new Set(names),
    edits = [];
  walk(ast[f], null, (n, p) => {
    if (!winMember(n) || !set.has(n.property.name) || !(p && p.type === "AssignmentExpression" && p.left === n && p.operator === "="))
      return;
    edits.push([
      p.right.range[0],
      p.right.range[1],
      `simideBind__("${n.property.name}", ${src[f].slice(p.right.range[0], p.right.range[1])})`,
    ]);
  });
  // non-overlapping: a nested `window.A = window.B = v` gives nested ranges — apply inner first by rebuilding per edit
  edits.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  let body = src[f];
  const applied = [];
  for (const [s, e, t] of edits) {
    if (applied.some(([s2, e2]) => s2 >= s && e2 <= e)) continue; // contains an applied edit: skip (rare chain)
    body = body.slice(0, s) + t + body.slice(e);
    applied.push([s, e]);
  }
  sites += applied.length;
  names.sort();
  const header =
    `// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)\n` +
    `export let ${names.join(", ")};\n` +
    `function simideBind__(name, value) {\n  switch (name) {\n` +
    names.map((x) => `    case "${x}":\n      ${x} = value;\n      break;\n`).join("") +
    `  }\n  return value;\n}\n`;
  const lines = body.split("\n");
  let last = -1;
  lines.forEach((l, i) => {
    if (/^import /.test(l)) last = i;
  });
  lines.splice(last + 1, 0, header.replace(/\n$/, ""));
  if (!dry) fs.writeFileSync(path.join(ROOT, f), lines.join("\n"));
}
console.log(JSON.stringify({ promoted: promote.length, files: Object.keys(byFile).length, writeSites: sites }));
