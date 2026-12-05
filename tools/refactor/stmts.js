// SimIDE refactor helper (P148 CLEAN-3b): list the top-level statements of the function starting at <line>
// (line span, size, first text) to choose split points for split.js. Usage: node stmts.js <file> <line> [minLines]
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
const [file, line, min] = process.argv.slice(2);
const src = fs.readFileSync(file, "utf8");
const ast = er("espree").parse(src, { ecmaVersion: 2022, loc: true, range: true });
let F = null;
(function w(n) {
  if (F || !n || typeof n !== "object") return;
  if (/Function/.test(n.type) && n.loc.start.line === +line) {
    F = n;
    return;
  }
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(w);
    else if (v && typeof v.type === "string") w(v);
  }
})(ast);
if (!F) throw new Error("no function at " + line);
let list = F.body.body || [];
// descend into the biggest { … } block when it holds most of the body
for (;;) {
  const big = list.find(
    (s) => s.type === "BlockStatement" && s.loc.end.line - s.loc.start.line > 0.8 * (F.loc.end.line - F.loc.start.line),
  );
  if (!big) break;
  list = big.body;
}
for (const s of list) {
  const n = s.loc.end.line - s.loc.start.line + 1;
  if (n >= (+min || 0))
    console.log(`${s.loc.start.line}-${s.loc.end.line} (${n}) ${src.slice(s.range[0], s.range[0] + 70).replace(/\s+/g, " ")}`);
}
