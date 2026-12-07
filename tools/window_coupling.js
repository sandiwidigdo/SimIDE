// FND-A2 M2 (P175): ratchet on the internal `window.X` coupling of the src/*.js ES modules. Counts every read of
// window.X / globalThis.X whose X is a project name — exported by a module or published by `window.X = …` in src/.
// Browser APIs (window.location …) are not counted. The count per file may only go down; M2 ends at 0 reads of exported
// names, and published names move to exports.
// Usage: node tools/window_coupling.js [--update] [--list]
"use strict";
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  { createRequire } = require("module");
const ROOT = path.resolve(__dirname, "..");
const DEV =
  process.env.SIMIDE_DEVTOOLS ||
  (process.platform === "darwin"
    ? path.join(os.homedir(), "Library/Application Support/SimIDE/devtools")
    : process.platform === "win32"
      ? path.join(process.env.APPDATA || os.homedir(), "SimIDE/devtools")
      : path.join(os.homedir(), ".simide/devtools"));
const espree = createRequire(createRequire(path.join(DEV, "package.json")).resolve("eslint"))("espree");
const BASE = path.join(__dirname, "window_coupling_baseline.json");

function walk(n, p, cb) {
  if (!n || typeof n.type !== "string") return;
  cb(n, p);
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach((x) => walk(x, n, cb));
    else if (v && typeof v.type === "string") walk(v, n, cb);
  }
}
const winMember = (n) =>
  n.type === "MemberExpression" && !n.computed && n.object.type === "Identifier" && /^(window|globalThis)$/.test(n.object.name);

function measure(root = ROOT) {
  const files = require("./module_order.js")
    .moduleOrder(root)
    .filter((f) => !f.endsWith(".gen.js"));
  const parsed = files.map((f) => [
    f,
    espree.parse(fs.readFileSync(path.join(root, f), "utf8"), { ecmaVersion: 2022, sourceType: "module" }),
  ]);
  const project = new Set();
  for (const [, ast] of parsed) {
    for (const st of ast.body)
      if (st.type === "ExportNamedDeclaration" && st.declaration)
        (st.declaration.declarations || [st.declaration]).forEach((d) => project.add(d.id.name));
    walk(ast, null, (n, p) => {
      if (winMember(n) && p && p.type === "AssignmentExpression" && p.left === n) project.add(n.property.name);
    });
  }
  const per = {},
    list = [];
  for (const [f, ast] of parsed)
    walk(ast, null, (n, p) => {
      if (!winMember(n) || (p && p.type === "AssignmentExpression" && p.left === n) || !project.has(n.property.name)) return;
      per[f] = (per[f] || 0) + 1;
      list.push(f + " window." + n.property.name);
    });
  return { per, list };
}

function main() {
  const { per, list } = measure();
  const total = Object.values(per).reduce((a, b) => a + b, 0);
  if (process.argv.includes("--list")) console.log(list.join("\n"));
  if (process.argv.includes("--update")) {
    fs.writeFileSync(BASE, JSON.stringify({ total, files: per }, null, 2) + "\n");
    console.log(`window coupling baseline written: ${total} reads`);
    return 0;
  }
  // ADR-0002 §3: only the explicit window API (tools/window_api.json) may still be read through window
  const api = JSON.parse(fs.readFileSync(path.join(__dirname, "window_api.json"), "utf8"));
  const allowed = new Set(
    Object.entries(api)
      .filter(([k]) => k !== "_doc")
      .flatMap(([, v]) => v),
  );
  const unlisted = [...new Set(list.map((l) => l.split(" window.")[1]).filter((n) => !allowed.has(n)))];
  if (unlisted.length) {
    console.log("window.X read of a name outside tools/window_api.json (use an import): " + unlisted.join(", "));
    return 1;
  }
  const unused = [...allowed].filter((n) => !list.some((l) => l.endsWith(" window." + n)));
  if (unused.length) {
    console.log("tools/window_api.json lists names no module reads through window any more — remove them: " + unused.join(", "));
    return 1;
  }
  const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, "utf8")) : { files: {} };
  const up = Object.keys(per).filter((f) => per[f] > (base.files[f] || 0));
  if (up.length) {
    console.log(
      "window coupling rose (use an import instead of window.X): " + up.map((f) => `${f} ${per[f]} > ${base.files[f] || 0}`).join(", "),
    );
    return 1;
  }
  const down = total < (base.total || 0) ? ` — fell, lower the baseline: node tools/window_coupling.js --update` : "";
  console.log(`window coupling OK: ${total} reads (baseline ${base.total || 0})${down}`);
  return 0;
}

module.exports = { measure };
if (require.main === module) process.exit(main());
