// SimIDE FND-A2 M2 (P177): shrink the blanket window exposure that the M1 codemod gave every module
// (`Object.assign(window, { …functions })` and `Object.defineProperties(window, { …let/const accessors })`) to the names
// something outside the module graph can still reach by name:
//   - the HTML shell and its inline on*= handlers, the bridge / desktop app, the QA runtime suites, tests_js;
//   - HTML built by src code (string and template literals: onclick="fn(…)" in generated markup);
//   - window.X / globalThis.X reads inside src (the explicit window API) and bracket access window["X"].
// Everything else is reached through imports only. Re-runnable; writes nothing with --dry.
// Usage: node tools/refactor/shrink_window_exposure.js [--dry]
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
const espree = createRequire(createRequire(path.join(os.homedir(), DEV, "package.json")).resolve("eslint"))("espree");
const dry = process.argv.includes("--dry");
const files = require("../module_order.js")
  .moduleOrder(ROOT)
  .filter((f) => !f.endsWith(".gen.js"));

const listDir = (d, re) =>
  fs.existsSync(path.join(ROOT, d))
    ? fs
        .readdirSync(path.join(ROOT, d))
        .filter((f) => re.test(f))
        .map((f) => d + "/" + f)
    : [];
const outsideFiles = [
  "simide_studio_modular.html",
  "simide_desktop.py",
  ...listDir("src/modules", /\.mjs$/), // pure ES modules read legacy names through root.X
  ...listDir("bridge_parts", /\.py$/),
  ...listDir("qa", /\.js$/),
  ...listDir("tests_js", /\.js$/),
  ...listDir("assets/hostsim", /\.(js|py|h|cpp)$/),
];
let outside = outsideFiles.map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
// string / template literal text of src (generated markup with inline handlers) + window.X reads
for (const f of files) {
  const ast = espree.parse(fs.readFileSync(path.join(ROOT, f), "utf8"), { ecmaVersion: 2022, sourceType: "module" });
  (function walk(n) {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "Literal" && typeof n.value === "string") outside += "\n" + n.value;
    if (n.type === "TemplateElement") outside += "\n" + n.value.raw;
    if (n.type === "MemberExpression" && n.object.type === "Identifier" && /^(window|globalThis|self)$/.test(n.object.name))
      outside += "\n" + (n.computed ? (n.property.value ?? "") : n.property.name);
    for (const k in n) {
      const v = n[k];
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v.type === "string") walk(v);
    }
  })(ast);
}
const words = new Set(outside.match(/[A-Za-z_$][\w$]*/g));

let kept = 0,
  dropped = 0;
for (const f of files) {
  let src = fs.readFileSync(path.join(ROOT, f), "utf8");
  const before = src;
  src = src.replace(/^Object\.assign\(window, \{ ([^}]*) \}\);\n/m, (m, list) => {
    const names = list.split(",").map((s) => s.trim());
    const keep = names.filter((n) => words.has(n));
    kept += keep.length;
    dropped += names.length - keep.length;
    return keep.length ? `Object.assign(window, { ${keep.join(", ")} });\n` : "";
  });
  src = src.replace(/^Object\.defineProperties\(window, \{\n([\s\S]*?)\n\}\);\n/m, (m, body) => {
    const lines = body.split("\n");
    const keep = lines.filter((l) => words.has((/^\s*([\w$]+):/.exec(l) || [])[1]));
    kept += keep.length;
    dropped += lines.length - keep.length;
    return keep.length ? `Object.defineProperties(window, {\n${keep.join("\n")}\n});\n` : "";
  });
  if (src !== before && !dry) fs.writeFileSync(path.join(ROOT, f), src);
}
console.log(JSON.stringify({ kept, dropped }));
