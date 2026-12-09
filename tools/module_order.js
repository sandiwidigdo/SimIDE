// FND-A2 (ADR-0002): the load order of the app's source modules, read from the ES module import chain that starts at
// src/main.js. Every module first imports its predecessor(s) with a bare `import "./x.js";`, so following those side-effect
// imports depth-first gives the old <script> order. Shared by QA, lint, typecheck and the code index.
"use strict";
const fs = require("fs"),
  path = require("path");

function moduleOrder(root) {
  const seen = new Set(),
    order = [];
  const visit = (rel) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    for (const m of src.matchAll(/^import "\.\/([A-Za-z0-9_.\-]+\.js)";$/gm)) visit("src/" + m[1]);
    if (rel !== "src/main.js") order.push(rel);
  };
  visit("src/main.js");
  return order;
}

// P190 `--check`: every src/*.js module (except main.js) must be in the bare-import chain (same rule as QA S1.4).
function orphans(root) {
  const inChain = new Set(moduleOrder(root));
  return fs
    .readdirSync(path.join(root, "src"))
    .filter((f) => f.endsWith(".js") && f !== "main.js" && !inChain.has("src/" + f))
    .map((f) => "src/" + f);
}

// P190: a new module must also be named in these docs (QA S5.1/S5.2 and S5.8) — report it before the long QA run.
const DOCS_NAMING_MODULES = ["docs/ARCHITECTURE.md", "docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md"];
function undocumented(root) {
  const out = [];
  for (const doc of DOCS_NAMING_MODULES) {
    const p = path.join(root, doc);
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, "utf8");
    for (const rel of moduleOrder(root)) if (!text.includes(path.basename(rel))) out.push(path.basename(rel) + " in " + doc);
  }
  return out;
}

module.exports = { moduleOrder, orphans, undocumented };
if (require.main === module) {
  const root = path.resolve(__dirname, "..");
  if (process.argv.includes("--check")) {
    const o = orphans(root),
      u = undocumented(root);
    if (o.length) console.log('not in the import chain (add a bare import "./x.js"; line, no trailing comment): ' + o.join(", "));
    if (u.length) console.log("module not named (ARCHITECTURE diagram + table, context log Ch. 1 + 3): " + u.join(", "));
    if (!o.length && !u.length) console.log("module chain + docs OK");
    process.exit(o.length || u.length ? 1 : 0);
  }
  console.log(moduleOrder(root).join("\n"));
}
