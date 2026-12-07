// SimIDE FND-A2 M2 step A (P175): replace reads of `window.X` / `globalThis.X` by the bare name X when X is exported by a
// src module, adding `import { X } from "./owner.js"` where needed. Skipped (left on window), each for a reason:
//   - X is also written on window with another value anywhere (`window.X = somethingElse`): window may hold a replacement;
//   - the read runs at module load time (outside any function) in a module that loads BEFORE the owner: an import would
//     hit the temporal dead zone where window.X just gave undefined;
//   - `delete window.X`, `"X" in window` style uses (not member reads).
// Usage: node tools/refactor/window_reads_to_imports.js [--dry]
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
const order = Object.fromEntries(files.map((f, i) => [f, i]));
const parse = (src) => espree.parse(src, { ecmaVersion: 2022, sourceType: "module", range: true });
function walk(n, p, fnDepth, cb) {
  if (!n || typeof n.type !== "string") return;
  cb(n, p, fnDepth);
  const d = /Function/.test(n.type) ? fnDepth + 1 : fnDepth;
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach((x) => walk(x, n, d, cb));
    else if (v && typeof v.type === "string") walk(v, n, d, cb);
  }
}
const winMember = (n) =>
  n.type === "MemberExpression" && !n.computed && n.object.type === "Identifier" && /^(window|globalThis)$/.test(n.object.name);

const src = {},
  ast = {},
  owner = {};
for (const f of files) {
  src[f] = fs.readFileSync(path.join(ROOT, f), "utf8");
  ast[f] = parse(src[f]);
  for (const st of ast[f].body)
    if (st.type === "ExportNamedDeclaration" && st.declaration)
      (st.declaration.declarations || [st.declaration]).forEach((d) => (owner[d.id.name] = f));
}
const replaced = new Set();
for (const f of files)
  walk(ast[f], null, 0, (n, p) => {
    if (
      winMember(n) &&
      p &&
      p.type === "AssignmentExpression" &&
      p.left === n &&
      !(p.right.type === "Identifier" && p.right.name === n.property.name) &&
      // step C: `window.X = simideBind__("X", v)` also sets the exported X
      !(p.right.type === "CallExpression" && p.right.callee.name === "simideBind__" && p.right.arguments[0].value === n.property.name)
    )
      replaced.add(n.property.name);
  });

let total = 0;
const skipped = { replaced: 0, loadTime: 0 };
for (const f of files) {
  const edits = [],
    need = new Set();
  // a binding of the same name inside a function (IIFE closures, parameters) would shadow the module name: refuse the
  // edit when X is declared anywhere below the top level of this file
  const localNames = new Set();
  walk(ast[f], null, 0, (n, p, depth) => {
    if (/Function/.test(n.type)) n.params.forEach((q) => q.type === "Identifier" && localNames.add(q.name));
    if (depth === 0) return;
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier") localNames.add(n.id.name);
    if (n.type === "FunctionDeclaration" && n.id) localNames.add(n.id.name);
  });
  walk(ast[f], null, 0, (n, p, depth) => {
    if (!winMember(n)) return;
    const x = n.property.name,
      o = owner[x];
    if (!o || (p && p.type === "AssignmentExpression" && p.left === n)) return;
    if (p && p.type === "UnaryExpression" && p.operator === "delete") return;
    if (replaced.has(x)) return void skipped.replaced++;
    if (depth === 0 && order[o] > order[f]) return void skipped.loadTime++;
    if (localNames.has(x)) return; // a local of the same name would shadow the module binding
    edits.push([n.range[0], n.range[1], x]);
    if (o !== f) need.add(x);
  });
  if (!edits.length) continue;
  total += edits.length;
  let body = src[f];
  for (const [s, e, t] of edits.sort((a, b) => b[0] - a[0])) body = body.slice(0, s) + t + body.slice(e);
  // merge into the existing import line of each owner, else add a new one after the last import
  const byOwner = {};
  for (const x of need) (byOwner[owner[x]] = byOwner[owner[x]] || new Set()).add(x);
  for (const [o, names] of Object.entries(byOwner)) {
    const spec = "./" + path.basename(o);
    const re = new RegExp(`^import \\{ ([^}]*) \\} from "${spec.replace(/[.]/g, "\\.")}";$`, "m");
    const m = re.exec(body);
    if (m) {
      const all = new Set(m[1].split(",").map((s) => s.trim()));
      names.forEach((x) => all.add(x));
      body = body.replace(re, `import { ${[...all].sort().join(", ")} } from "${spec}";`);
    } else {
      const lines = body.split("\n");
      let last = -1;
      lines.forEach((l, i) => {
        if (/^import /.test(l)) last = i;
      });
      lines.splice(last + 1, 0, `import { ${[...names].sort().join(", ")} } from "${spec}";`);
      body = lines.join("\n");
    }
  }
  if (!dry) fs.writeFileSync(path.join(ROOT, f), body);
}
console.log(JSON.stringify({ rewritten: total, skipped }));
