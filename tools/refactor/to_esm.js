// SimIDE refactor helper (P148 CLEAN-4b): move a pure `(function (root) { … const api = {…}; publish })(…)` block
// between // @@SIMIDE_<MARK>_BEGIN / _END into the ES module src/modules/<name>.mjs. The block in the legacy file
// becomes `window.simideEsmPublish("<name>")`, so the globals still appear at exactly the same point of the load
// order. Lines that start inside a template literal keep their whitespace (it is data).
// Usage: node to_esm.js <src/file.js> <MARK> <name> "<one-line description>"
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  { createRequire } = require("module");
const DEV =
  process.platform === "darwin"
    ? "Library/Application Support/SimIDE/devtools"
    : process.platform === "win32"
      ? "AppData/Roaming/SimIDE/devtools"
      : ".simide/devtools";
const er = createRequire(createRequire(path.join(os.homedir(), DEV, "package.json")).resolve("eslint"));
const espree = er("espree"),
  escope = er("eslint-scope");
const [file, mark, name, desc] = process.argv.slice(2);
const src = fs.readFileSync(file, "utf8");
const L = src.split("\n");
const fail = (m) => {
  console.error("REFUSED: " + m);
  process.exit(1);
};
const bi = L.findIndex((l) => l.trim() === `// @@SIMIDE_${mark}_BEGIN`),
  ei = L.findIndex((l) => l.trim() === `// @@SIMIDE_${mark}_END`);
if (bi < 0 || ei < 0) fail("markers not found");
if (!/^\s*\(function \(root\) \{\s*$/.test(L[bi + 1])) fail("expected (function (root) { after BEGIN");
if (!/^\s*\}\)\(typeof window !== "undefined" \? window : globalThis\);\s*$/.test(L[ei - 1])) fail("expected IIFE close before END");
const apiStart = L.findIndex((l, i) => i > bi && i < ei && /^\s*const api = \{\s*$/.test(l));
if (apiStart < 0) fail("no `const api = {` line");
const apiIndent = L[apiStart].match(/^\s*/)[0];
const apiEnd = L.findIndex((l, i) => i > apiStart && l === apiIndent + "};");
if (apiEnd < 0 || apiEnd > ei) fail("api object end not found");
for (let i = apiEnd + 1; i < ei - 1; i++) {
  const t = L[i].trim();
  if (
    t &&
    t !== "Object.keys(api).forEach(k => { root[k] = api[k]; });" &&
    t !== 'if (typeof module !== "undefined" && module && module.exports) module.exports = api;'
  )
    fail(`unexpected statement after api: ${t}`);
}
// template literal ranges (by line start offset) in the original file
const ast = espree.parse(src, { ecmaVersion: 2022, range: true });
const tpl = [];
(function w(n) {
  if (n.type === "TemplateLiteral") tpl.push(n.range);
  for (const k in n) {
    const v = n[k];
    const kids = Array.isArray(v) ? v : v && typeof v.type === "string" ? [v] : [];
    for (const c of kids) if (c && typeof c.type === "string") w(c);
  }
})(ast);
const lineOff = [];
{
  let o = 0;
  for (const l of L) {
    lineOff.push(o);
    o += l.length + 1;
  }
}
const inTpl = (i) => tpl.some(([a, b]) => lineOff[i] > a && lineOff[i] < b);
const ind = apiIndent;
const dedent = (i) =>
  inTpl(i)
    ? L[i]
    : L[i].startsWith(ind)
      ? L[i].slice(ind.length)
      : L[i].trim() === ""
        ? ""
        : fail(`line ${i + 1} is less indented than the block`);
let body = [];
for (let i = bi + 2; i < apiStart; i++) {
  if (!inTpl(i) && L[i].trim() === '"use strict";') continue;
  body.push(dedent(i));
}
const apiLines = [];
for (let i = apiStart; i <= apiEnd; i++) apiLines.push(dedent(i));
// exported names = identifiers used as api values that are top-level functions/consts of the block
const apiText = apiLines
  .join("\n")
  .replace(/^const api = /, "(")
  .replace(/};\s*$/, "})");
const apiAst = espree.parse(apiText, { ecmaVersion: 2022 }).body[0].expression;
const values = new Set(apiAst.properties.map((p) => (p.value.type === "Identifier" ? p.value.name : null)).filter(Boolean));
body = body.map((l) => {
  const m = l.match(/^(async\s+)?function\*?\s+([A-Za-z_$][\w$]*)\s*\(/) || l.match(/^(?:const|let|class)\s+([A-Za-z_$][\w$]*)\b/);
  const nm = m && (m[2] || m[1]);
  return nm && values.has(nm) && !/^export /.test(l) ? "export " + l : l;
});
// does the body read the IIFE parameter `root`?
const bodyText = body.join("\n");
const sm = escope.analyze(espree.parse(bodyText, { ecmaVersion: 2022, sourceType: "module", range: true }), {
  ecmaVersion: 2022,
  sourceType: "module",
});
const usesRoot = sm.globalScope.through.some((r) => r.identifier.name === "root");
const head = [
  `// SimIDE ES module (P148 CLEAN-4b): ${desc}`,
  `// Pure core moved verbatim from ${file} (block @@SIMIDE_${mark}_BEGIN/_END). Linked into src/00b_esm_modules.gen.js by`,
  `// tools/build_esm_modules.py; ${file} publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.`,
  "",
];
if (usesRoot)
  head.push(
    "// Late-bound lookups of legacy runtime globals (the old IIFE parameter `root` was window).",
    "const root = /** @type {any} */ (globalThis);",
    "",
  );
const globalsBlock = ["export const SIMIDE_GLOBALS = Object.freeze({", ...apiLines.slice(1, -1), "});"];
const outPath = path.join("src", "modules", name + ".mjs");
if (fs.existsSync(outPath)) fail(outPath + " exists");
fs.writeFileSync(outPath, head.join("\n") + "\n" + bodyText.replace(/\s+$/, "") + "\n\n" + globalsBlock.join("\n") + "\n");
const keep = L.slice(0, bi + 1).concat(
  [`${L[bi + 1].match(/^\s*/)[0]}window.simideEsmPublish("${name}"); // pure core: src/modules/${name}.mjs (P148 CLEAN-4b)`],
  L.slice(ei),
);
fs.writeFileSync(file, keep.join("\n"));
console.log(`${name}: ${body.length} lines → ${outPath}; ${values.size} exports; root ${usesRoot ? "late-bound" : "unused"}`);
