// SimIDE FND-A2 M1 (P174, ADR-0002): convert every classic <script src="src/…js"> of simide_studio_modular.html into an
// ES module, driven only by scope analysis (espree + eslint-scope, the parser ESLint uses), so the result is reproducible:
//   1. every top-level declaration gets `export`;
//   2. every bare reference to another file's top-level name becomes an explicit `import { … } from "./owner.js"`;
//   3. evaluation order = the old <script> order: each file first imports its predecessor (a chain); while file i runs, all
//      later files are still on the evaluation stack, so their imports never evaluate them early (ES module DFS order);
//   4. classic top-level functions were properties of `window`; each module re-exposes its functions with Object.assign(window, …)
//      at the top (function declarations are hoisted) — the explicit, shrinking exposure list for M2;
//   5. the 3 functions that other files REPLACE via `window.X = …` stay routed through `window.X` at every bare use;
//   6. cross-file writes to a `let` (imported bindings are read-only) go through an exported setter `simideSet__<name>`.
// Usage: node tools/refactor/to_esm_all.js [--dry]     (writes src/*.js + src/main.js and the HTML shell)
"use strict";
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

const ROOT = path.resolve(__dirname, "..", "..");
const HTML = path.join(ROOT, "simide_studio_modular.html");
const GENERATED = "src/00b_esm_modules.gen.js"; // rebuilt by tools/build_esm_modules.py: never edited, imported by its successor
const dry = process.argv.includes("--dry");

const html = fs.readFileSync(HTML, "utf8");
const TAG = /<script\s+src="(src\/[A-Za-z0-9_.\-]+\.js)(?:\?v=([^"]*))?"\s*><\/script>\s*\n?/g;
const files = [...html.matchAll(TAG)].map((m) => m[1]);
if (!files.length) throw new Error("no classic <script src=src/…> tags left — already converted?");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// ---- analysis ------------------------------------------------------------------------------------------------
const owner = {}; // name -> file
const kind = {}; // name -> "fn" | "let" | "const" | "class"
const info = {};
for (const f of files) {
  const src = read(f);
  const ast = espree.parse(src, { ecmaVersion: 2022, sourceType: "script", range: true });
  const g = escope.analyze(ast, { ecmaVersion: 2022, sourceType: "script" }).globalScope;
  for (const v of g.variables) {
    if (!v.defs.length) continue;
    if (owner[v.name]) throw new Error(`${v.name} declared in ${owner[v.name]} and ${f}`);
    const d = v.defs[0];
    owner[v.name] = f;
    kind[v.name] = d.type === "FunctionName" ? "fn" : d.type === "ClassName" ? "class" : d.parent.kind;
  }
  info[f] = { src, ast, through: g.through };
}
const overridden = new Set();
for (const f of files)
  for (const m of info[f].src.matchAll(/\b(?:window|globalThis|root|self)\.([A-Za-z_$][\w$]*)\s*=(?!=)\s*([^;\n]*)/g))
    if (kind[m[1]] === "fn" && m[2].trim() !== m[1]) overridden.add(m[1]);
const crossWritten = new Set();
for (const f of files)
  for (const r of info[f].through)
    if (owner[r.identifier.name] && owner[r.identifier.name] !== f && r.isWrite()) crossWritten.add(r.identifier.name);
for (const n of crossWritten) if (kind[n] !== "let") throw new Error(`cross-file write to ${kind[n]} ${n}`);

// ---- rewrite ---------------------------------------------------------------------------------------------------
const spec = (f) => "./" + path.basename(f);
const setter = (n) => "simideSet__" + n;
const chain = files.filter((f) => f !== GENERATED);
const out = {};
for (const f of files) {
  if (f === GENERATED) continue;
  const { src, ast, through } = info[f];
  const edits = []; // [start, end, text]
  const imports = {};
  const need = (n) => {
    if (owner[n] && owner[n] !== f) (imports[owner[n]] = imports[owner[n]] || new Set()).add(n);
  };
  // references: own-file names are resolved inside the file's scope analysis, so collect all references by walking scopes
  const sm = escope.analyze(ast, { ecmaVersion: 2022, sourceType: "script" });
  const own = new Set(sm.globalScope.variables.filter((v) => v.defs.length).map((v) => v.name));
  const refs = [];
  for (const s of sm.scopes)
    for (const r of s.references) if (r.resolved ? r.resolved.scope === sm.globalScope : owner[r.identifier.name]) refs.push(r);
  const parentOf = new Map();
  (function walk(n, p) {
    if (!n || typeof n.type !== "string") return;
    parentOf.set(n, p);
    for (const k in n) {
      if (k === "parent") continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach((x) => walk(x, n));
      else if (v && typeof v.type === "string") walk(v, n);
    }
  })(ast, null);
  for (const r of refs) {
    const id = r.identifier,
      n = id.name;
    if (!owner[n]) continue;
    if (overridden.has(n)) {
      const p = parentOf.get(id);
      const short = p && p.type === "Property" && p.shorthand && p.value === id;
      edits.push([id.range[0], id.range[1], (short ? n + ": " : "") + "window." + n]);
      continue;
    }
    if (crossWritten.has(n) && owner[n] !== f && r.isWrite()) {
      const p = parentOf.get(id);
      if (p.type === "AssignmentExpression" && p.left === id) {
        const rhs = src.slice(p.right.range[0], p.right.range[1]);
        const val = p.operator === "=" ? rhs : `${n} ${p.operator.slice(0, -1)} (${rhs})`;
        edits.push([p.range[0], p.range[1], `${setter(n)}(${val})`]);
      } else if (p.type === "UpdateExpression" && p.prefix) {
        edits.push([p.range[0], p.range[1], `${setter(n)}(${n} ${p.operator[0]} 1)`]);
      } else throw new Error(`unsupported write to ${n} in ${f}`);
      if (!(p.type === "AssignmentExpression" && p.operator === "=")) need(n); // the old value is read
      (imports[owner[n]] = imports[owner[n]] || new Set()).add(setter(n));
      continue;
    }
    if (!own.has(n)) need(n);
  }
  // exports + window exposure
  const fns = [];
  for (const st of ast.body) {
    if (st.type === "FunctionDeclaration") fns.push(st.id.name);
    if (/Declaration$/.test(st.type)) edits.push([st.range[0], st.range[0], "export "]);
  }
  const setters = [...crossWritten]
    .filter((n) => owner[n] === f)
    .map((n) => `export function ${setter(n)}(v) {\n  return (${n} = v);\n}\n`);
  // inserted text must not overlap: apply from the end
  edits.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let body = src;
  let last = Infinity;
  for (const [s, e, t] of edits) {
    if (e > last) throw new Error(`overlapping edits in ${f} at ${s}`);
    body = body.slice(0, s) + t + body.slice(e);
    last = s;
  }
  const i = chain.indexOf(f);
  const head = [];
  if (i === 0)
    head.push(
      "// FND-A2: writing a const name on window turns its accessor into a plain property, as in a classic script.\n" +
        "Object.assign(globalThis, {\n" +
        "  simideWindowValue(n, v) {\n" +
        "    Object.defineProperty(window, n, { value: v, writable: true, configurable: true, enumerable: true });\n" +
        "  },\n" +
        "});",
    );
  if (i > 0) head.push(`import "${spec(chain[i - 1])}";`);
  if (i > 0 && files.indexOf(f) === files.indexOf(GENERATED) + 1) head.push(`import "${spec(GENERATED)}";`);
  for (const o of Object.keys(imports).sort((a, b) => files.indexOf(a) - files.indexOf(b)))
    head.push(`import { ${[...imports[o]].sort().join(", ")} } from "${spec(o)}";`);
  // classic top-level let/const/class lived in the global lexical scope shared by ALL classic scripts (inline on*= handlers,
  // the QA runtime suites): keep them reachable through live window accessors (lazy, so no TDZ at module start). A write to a
  // const name replaces the accessor by a plain property — like the separate window.X a classic `window.X = …` created.
  const lex = Object.keys(owner).filter((n) => owner[n] === f && kind[n] !== "fn");
  const acc = lex.map((n) =>
    kind[n] === "let"
      ? `  ${n}: { configurable: true, get: () => ${n}, set: (v) => { ${n} = v; } },`
      : `  ${n}: { configurable: true, get: () => ${n}, set: (v) => simideWindowValue("${n}", v) },`,
  );
  const expose =
    (fns.length ? `Object.assign(window, { ${fns.join(", ")} });\n` : "") +
    (acc.length ? `Object.defineProperties(window, {\n${acc.join("\n")}\n});\n` : "");
  out[f] = head.join("\n") + (head.length ? "\n" : "") + expose + body + (setters.length ? "\n" + setters.join("") : "");
}

const mainJs =
  "// SimIDE entry point (FND-A2, generated by tools/refactor/to_esm_all.js once): importing the last module evaluates the whole\n" +
  "// import chain in the old <script> order.\n" +
  `import "${spec(chain[chain.length - 1])}";\n`;
// the entry takes the place of the LAST classic tag, so vendor scripts that sat between them (avr8js) still load first
const tags = [...html.matchAll(TAG)];
const lastTag = tags[tags.length - 1];
const ver = lastTag[2] ? "?v=" + lastTag[2] : "";
const newHtml =
  html.slice(0, lastTag.index).replace(TAG, "") +
  `<script type="module" src="src/main.js${ver}"></script>\n` +
  html.slice(lastTag.index + lastTag[0].length);

console.log(
  JSON.stringify({
    files: files.length,
    exportsAdded: Object.keys(owner).length,
    overridden: [...overridden],
    crossWritten: [...crossWritten],
  }),
);
if (!dry) {
  for (const [f, t] of Object.entries(out)) fs.writeFileSync(path.join(ROOT, f), t);
  fs.writeFileSync(path.join(ROOT, "src/main.js"), mainJs);
  fs.writeFileSync(HTML, newHtml);
}
