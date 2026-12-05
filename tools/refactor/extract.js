// SimIDE refactor helper (P147 CLEAN-3). See Skills/legacy-js-lint-typecheck-ratchet and docs/ARCHITECTURE.md (P147).
// Move each branch of an if/else-if chain inside a big function to a named function in a new file.
// Usage: node extract.js <file> <ifLine> <tableName> <newFile> <header> name1,name2,...   (one name per branch, incl. final else)
// Each branch must not write the enclosing function's locals and must not return/this/arguments (check first).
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
const [file, line, table, newFile, header, namesArg] = process.argv.slice(2);
const names = namesArg.split(",");
let s = fs.readFileSync(file, "utf8");
const ast = espree.parse(s, { ecmaVersion: 2022, loc: true, range: true });
const sm = scope.analyze(ast, { ecmaVersion: 2022 });
let ifn = null,
  fn = null;
(function w(n, f) {
  if (!n || typeof n !== "object" || ifn) return;
  if (/Function/.test(n.type)) f = n;
  if (n.type === "IfStatement" && n.loc.start.line === +line) {
    ifn = n;
    fn = f;
    return;
  }
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach((c) => w(c, f));
    else if (v && typeof v.type === "string") w(v, f);
  }
})(ast, null);
const br = [];
let n = ifn;
while (n && n.type === "IfStatement") {
  br.push(n.consequent);
  n = n.alternate;
}
if (n) br.push(n);
if (br.length !== names.length) throw new Error("branches " + br.length + " != names " + names.length);
// locals of the enclosing function (and enclosing scopes up to, not incl., global) read by the branches
const inR = (r, x) => r[0] >= x.range[0] && r[1] <= x.range[1];
const ctxNames = new Set();
for (const sc of sm.scopes) {
  if (sc.type === "global") continue;
  if (!(sc.block.range[0] <= ifn.range[0] && sc.block.range[1] >= ifn.range[1])) continue;
  for (const v of sc.variables) {
    if (v.name === "arguments") continue;
    for (const ref of v.references) {
      if (br.some((b) => inR(ref.identifier.range, b))) {
        if (ref.isWrite()) throw new Error("branch writes " + v.name);
        ctxNames.add(v.name);
      }
    }
  }
}
const ctx = [...ctxNames];
// indentation of the if statement
const ind = s.slice(s.lastIndexOf("\n", ifn.range[0]) + 1, ifn.range[0]);
let out = `// ${header}\n// Moved out of one if/else-if chain without code changes (P147 CLEAN-3); each entry gets the same locals it read before.\n    window.${table} = {\n`;
br.forEach((b, i) => {
  const body = b.type === "BlockStatement" ? s.slice(b.range[0] + 1, b.range[1] - 1) : s.slice(b.range[0], b.range[1]);
  out += `      ${names[i]}({ ${ctx.join(", ")} }) { {${body}} },\n`;
});
out += "    };\n";
fs.writeFileSync(newFile, out);
// replace branch bodies (back to front)
const call = (nm) => `{ window.${table}.${nm}(sectionCtx); }`;
br.map((b, i) => [b, i])
  .sort((a, b) => b[0].range[0] - a[0].range[0])
  .forEach(([b, i]) => {
    s = s.slice(0, b.range[0]) + call(names[i]) + s.slice(b.range[1]);
  });
s = s.slice(0, ifn.range[0]) + `const sectionCtx = { ${ctx.join(", ")} };\n${ind}` + s.slice(ifn.range[0]);
fs.writeFileSync(file, s);
console.log("ctx:", ctx.join(","), "| moved", br.length, "branches");
