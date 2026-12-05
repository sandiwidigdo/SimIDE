// SimIDE refactor helper (P147 CLEAN-3). See Skills/legacy-js-lint-typecheck-ratchet and docs/ARCHITECTURE.md (P147).
// For a function and an if-chain inside it: which locals of the function each branch reads / writes.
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
const espree = er("espree"),
  scope = er("eslint-scope");
const [file, name, line] = process.argv.slice(2);
const s = fs.readFileSync(file, "utf8");
const ast = espree.parse(s, { ecmaVersion: 2022, loc: true, range: true });
const sm = scope.analyze(ast, { ecmaVersion: 2022 });
let fn = null;
(function w(n) {
  if (!n || typeof n !== "object" || fn) return;
  if (/Function/.test(n.type) && ((n.id && n.id.name === name) || String(n.loc.start.line) === name)) {
    fn = n;
    return;
  }
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(w);
    else if (v && typeof v.type === "string") w(v);
  }
})(ast);
const fsc = sm.acquire(fn);
console.log("locals:", fsc.variables.map((v) => v.name).join(", "));
const inRange = (r, x) => r[0] >= x.range[0] && r[1] <= x.range[1];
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
})(fn);
const branches = [];
let n = ifn;
while (n && n.type === "IfStatement") {
  branches.push(n.consequent);
  n = n.alternate;
}
if (n) branches.push(n);
const all = { r: new Set(), w: new Set() };
branches.forEach((b, i) => {
  const R = new Set(),
    W = new Set();
  for (const v of fsc.variables)
    for (const ref of v.references)
      if (inRange(ref.identifier.range, b)) {
        (ref.isWrite() ? W : R).add(v.name);
      }
  W.forEach((x) => all.w.add(x));
  R.forEach((x) => all.r.add(x));
  console.log(i + 1, "reads:", [...R].join(","), " WRITES:", [...W].join(","));
});
console.log("ALL WRITES:", [...all.w].join(","));
// what happens after the chain
