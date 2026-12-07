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

module.exports = { moduleOrder };
if (require.main === module) console.log(moduleOrder(path.resolve(__dirname, "..")).join("\n"));
