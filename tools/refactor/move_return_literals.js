// SimIDE refactor helper (P147 CLEAN-3): move big `return { … }` / `return [ … ]` literals of a function into a data
// table in another file: `return window.TABLE.key();` where each entry returns a FRESH copy (same as before).
// Refuses when a literal reads a local of the function (then it is not pure data).
// Usage: node move_return_literals.js <file> <functionName> <TABLE> <newFile> <header> key1,key2,...  (in source order, literals ≥ minLines)
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  { createRequire } = require("module");
const DT = path.join(
  os.homedir(),
  process.platform === "darwin"
    ? "Library/Application Support/SimIDE/devtools"
    : process.platform === "win32"
      ? "AppData/Roaming/SimIDE/devtools"
      : ".simide/devtools",
);
const req = createRequire(path.join(DT, "package.json"));
const er = createRequire(req.resolve("eslint"));
const espree = er("espree"),
  scope = er("eslint-scope");
const [file, name, table, newFile, header, keysArg, minArg] = process.argv.slice(2);
const keys = keysArg.split(",");
const minLines = +(minArg || 30);
let s = fs.readFileSync(file, "utf8");
const ast = espree.parse(s, { ecmaVersion: 2022, loc: true, range: true });
const sm = scope.analyze(ast, { ecmaVersion: 2022 });
let fn = null;
(function w(n) {
  if (!n || typeof n !== "object" || fn) return;
  if (n.type === "FunctionDeclaration" && n.id.name === name) {
    fn = n;
    return;
  }
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(w);
    else if (v && typeof v.type === "string") w(v);
  }
})(ast);
const rets = [];
(function w(n) {
  if (!n || typeof n !== "object") return;
  if (n !== fn && /Function/.test(n.type)) return;
  if (
    n.type === "ReturnStatement" &&
    n.argument &&
    /^(Object|Array)Expression$/.test(n.argument.type) &&
    n.argument.loc.end.line - n.argument.loc.start.line + 1 >= minLines
  )
    rets.push(n);
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(w);
    else if (v && typeof v.type === "string") w(v);
  }
})(fn.body);
if (rets.length !== keys.length) throw new Error(rets.length + " literals, " + keys.length + " keys");
const inR = (r, x) => r[0] >= x.range[0] && r[1] <= x.range[1];
// locals each literal reads are passed in as one object (they cannot be rebound inside a literal)
const reads = rets.map(() => new Set());
for (const sc of sm.scopes) {
  if (sc.type === "global") continue;
  if (!(sc.block.range[0] <= fn.range[0] && sc.block.range[1] >= fn.range[1]) && !inR(sc.block.range, fn)) continue;
  for (const v of sc.variables)
    for (const ref of v.references)
      rets.forEach((r, i) => {
        if (inR(ref.identifier.range, r.argument) && !(v.defs[0] && inR(v.defs[0].name.range, r.argument))) {
          if (ref.isWrite()) throw new Error(keys[i] + " writes " + v.name);
          reads[i].add(v.name);
        }
      });
}
let out = `// ${header}\n// Moved out of ${name} (${path.basename(file)}) without changes (P147 CLEAN-3); each entry returns a fresh object.\n    window.${table} = window.${table} || {};\n`;
rets.forEach((r, i) => {
  const ps = [...reads[i]];
  out += `    window.${table}[${JSON.stringify(keys[i])}] = (${ps.length ? "{ " + ps.join(", ") + " }" : ""}) => (${s.slice(r.argument.range[0], r.argument.range[1])});\n`;
});
fs.writeFileSync(newFile, (fs.existsSync(newFile) ? fs.readFileSync(newFile, "utf8") + "\n" : "") + out);
rets
  .slice()
  .sort((a, b) => b.range[0] - a.range[0])
  .forEach((r) => {
    const i = rets.indexOf(r);
    const ps = [...reads[i]];
    s =
      s.slice(0, r.argument.range[0]) +
      `window.${table}[${JSON.stringify(keys[i])}](${ps.length ? "{ " + ps.join(", ") + " }" : ""})` +
      s.slice(r.argument.range[1]);
  });
fs.writeFileSync(file, s);
console.log("moved", rets.length, "literals:", keys.join(","));
