// Hoist a nested function (by start line) out of its closure into a named global function in another file.
// The closure locals it reads are passed as one context object; it must not rebind any of them.
// Usage: node hoist.js <file> <line> <newName> <ctxName> <newFile> [append]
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
const [file, line, newName, ctxName, newFile] = process.argv.slice(2);
let s = fs.readFileSync(file, "utf8");
const ast = espree.parse(s, { ecmaVersion: 2022, loc: true, range: true });
const sm = scope.analyze(ast, { ecmaVersion: 2022 });
let fn = null,
  stmt = null;
(function w(n, st) {
  if (!n || typeof n !== "object" || fn) return;
  if (/Statement|Declaration/.test(n.type) && n.type !== "BlockStatement") st = n;
  if (/Function/.test(n.type) && n.loc.start.line === +line) {
    fn = n;
    stmt = st;
    return;
  }
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach((c) => w(c, st));
    else if (v && typeof v.type === "string") w(v, st);
  }
})(ast, null);
if (!fn) throw new Error("no function at line " + line);
if (fn.type !== "ArrowFunctionExpression") {
  /* this/arguments of the function itself (not of nested non-arrow functions) would change meaning */
  (function w(x, top) {
    if (!x || typeof x !== "object") return;
    if (!top && /Function/.test(x.type) && x.type !== "ArrowFunctionExpression") return;
    if (x.type === "ThisExpression" || (x.type === "Identifier" && x.name === "arguments"))
      throw new Error("uses this/arguments at line " + x.loc.start.line);
    for (const k in x) {
      const v = x[k];
      if (Array.isArray(v)) v.forEach((c) => w(c, false));
      else if (v && typeof v.type === "string") w(v, false);
    }
  })(fn.body, true);
}
const inR = (r, x) => r[0] >= x.range[0] && r[1] <= x.range[1];
const R = new Set();
for (const sc of sm.scopes) {
  if (sc.type === "global" || inR(sc.block.range, fn)) continue;
  if (!(sc.block.range[0] <= fn.range[0] && sc.block.range[1] >= fn.range[1])) continue;
  for (const v of sc.variables)
    for (const ref of v.references)
      if (inR(ref.identifier.range, fn)) {
        if (ref.isWrite()) throw new Error("rebinds " + v.name);
        R.add(v.name);
      }
}
const names = [...R];
// declared after the statement? then the ctx must be built later — refuse
if (fn.type !== "FunctionDeclaration")
  for (const sc of sm.scopes) {
    if (sc.type === "global" || inR(sc.block.range, fn) || !(sc.block.range[0] <= fn.range[0] && sc.block.range[1] >= fn.range[1]))
      continue;
    for (const v of sc.variables) {
      if (!R.has(v.name)) continue;
      const d = v.defs[0];
      if (d && d.type !== "FunctionName" && d.name.range[0] > stmt.range[0]) throw new Error(v.name + " is declared after the call site");
    }
  }
const params = fn.params.map((p) => s.slice(p.range[0], p.range[1])).join(", ");
const body =
  fn.body.type === "BlockStatement"
    ? s.slice(fn.body.range[0] + 1, fn.body.range[1] - 1)
    : "\n return " + s.slice(fn.body.range[0], fn.body.range[1]) + ";\n";
const isAsync = fn.async ? "async " : "";
// Original parameters (incl. defaults that may read the context) are evaluated after the context is unpacked.
const hasDefaults = fn.params.some((p) => p.type !== "Identifier");
const def = hasDefaults
  ? `    // Hoisted from ${file.replace(/^.*\//, "")} (P147 CLEAN-3): reads ${ctxName}.{${names.join(", ")}}.\n    ${isAsync}function ${newName}(${ctxName}, ...args) {\n      const { ${names.join(", ")} } = ${ctxName};\n      return (${isAsync}(${params}) => {${body}}).apply(undefined, args);\n    }\n    window.${newName} = ${newName};\n\n`
  : `    // Hoisted from ${file.replace(/^.*\//, "")} (P147 CLEAN-3): reads ${ctxName}.{${names.join(", ")}}.\n    ${isAsync}function ${newName}(${ctxName}${params ? ", " + params : ""}) {\n      const { ${names.join(", ")} } = ${ctxName};\n      {${body}}\n    }\n    window.${newName} = ${newName};\n\n`;
const prev = fs.existsSync(newFile) ? fs.readFileSync(newFile, "utf8") : "";
fs.writeFileSync(newFile, prev + def);
const callArgs = fn.params.map((p, i) => "a" + i).join(", ");
if (fn.type === "FunctionDeclaration") {
  // keep a hoisted declaration (callers may run before this line); build the context per call
  const wrap = `${isAsync}function ${fn.id.name}(${callArgs}) { return ${newName}({ ${names.join(", ")} }${callArgs ? ", " + callArgs : ""}); }`;
  s = s.slice(0, fn.range[0]) + wrap + s.slice(fn.range[1]);
  fs.writeFileSync(file, s);
  console.log(newName, "(declaration) ctx:", names.length, "names");
  process.exit(0);
}
const repl = `${isAsync}(${callArgs}) => ${newName}(${ctxName}${callArgs ? ", " + callArgs : ""})`;
s = s.slice(0, fn.range[0]) + repl + s.slice(fn.range[1]);
const ind = s.slice(s.lastIndexOf("\n", stmt.range[0]) + 1, stmt.range[0]);
s = s.slice(0, stmt.range[0]) + `const ${ctxName} = { ${names.join(", ")} };\n${ind}` + s.slice(stmt.range[0]);
fs.writeFileSync(file, s);
console.log(newName, "ctx:", names.length, "names");
