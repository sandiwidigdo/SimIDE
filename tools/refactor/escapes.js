// SimIDE refactor helper (P147 CLEAN-3). See Skills/legacy-js-lint-typecheck-ratchet and docs/ARCHITECTURE.md (P147).
// returns/this/arguments/break/continue in each branch of an if-chain, outside nested functions
const fs = require("fs"),
  { createRequire } = require("module");
const req = createRequire(
  require("path").join(
    require("os").homedir(),
    process.platform === "darwin"
      ? "Library/Application Support/SimIDE/devtools"
      : process.platform === "win32"
        ? "AppData/Roaming/SimIDE/devtools"
        : ".simide/devtools",
    "package.json",
  ),
);
const er = createRequire(req.resolve("eslint"));
const espree = er("espree");
const [file, line] = process.argv.slice(2);
const s = fs.readFileSync(file, "utf8");
const ast = espree.parse(s, { ecmaVersion: 2022, loc: true, range: true });
let ifn = null;
(function w(n) {
  if (!n || typeof n !== "object" || ifn) return;
  if (n.type === "IfStatement" && n.loc.start.line === +line) {
    ifn = n;
    return;
  }
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(w);
    else if (v && typeof v.type === "string") w(v);
  }
})(ast);
const br = [];
let n = ifn;
while (n && n.type === "IfStatement") {
  br.push(n.consequent);
  n = n.alternate;
}
if (n) br.push(n);
br.forEach((b, i) => {
  const hits = [];
  (function w(x, inLoop) {
    if (!x || typeof x !== "object") return;
    if (/Function/.test(x.type) && x.type !== "ArrowFunctionExpression") {
      return;
    }
    if (x.type === "ArrowFunctionExpression") {
      (function w2(y) {
        if (!y || typeof y !== "object") return;
        if (/Function/.test(y.type) && y.type !== "ArrowFunctionExpression") return;
        if (y.type === "ThisExpression" || (y.type === "Identifier" && y.name === "arguments")) hits.push(y.type + "@" + y.loc.start.line);
        for (const k in y) {
          const v = y[k];
          if (Array.isArray(v)) v.forEach(w2);
          else if (v && typeof v.type === "string") w2(v);
        }
      })(x.body);
      return;
    }
    if (x.type === "ReturnStatement") hits.push("return@" + x.loc.start.line + (x.argument ? "(val)" : ""));
    if (x.type === "ThisExpression") hits.push("this@" + x.loc.start.line);
    if (x.type === "Identifier" && x.name === "arguments") hits.push("arguments@" + x.loc.start.line);
    const loop = /^(For|ForIn|ForOf|While|DoWhile)Statement$|SwitchStatement/.test(x.type);
    if ((x.type === "BreakStatement" || x.type === "ContinueStatement") && (!inLoop || x.label)) hits.push(x.type + "@" + x.loc.start.line);
    for (const k in x) {
      const v = x[k];
      if (Array.isArray(v)) v.forEach((c) => w(c, inLoop || loop));
      else if (v && typeof v.type === "string") w(v, inLoop || loop);
    }
  })(b, false);
  console.log(i + 1, hits.join(" ") || "-");
});
