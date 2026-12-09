#!/usr/bin/env node
// SimIDE — P190: tools/module_order.js --check finds src modules missing from the bare-import chain (QA S1.4 rule).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const { orphans, moduleOrder, undocumented } = require("../tools/module_order.js");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "simide_mo_"));
fs.mkdirSync(path.join(root, "src"));
fs.writeFileSync(path.join(root, "src", "main.js"), 'import "./b.js";\n');
fs.writeFileSync(path.join(root, "src", "a.js"), "");
fs.writeFileSync(path.join(root, "src", "b.js"), 'import "./a.js";\n');
fs.writeFileSync(path.join(root, "src", "c.js"), 'import "./a.js"; // trailing comment breaks the chain\n');
fs.writeFileSync(path.join(root, "src", "d.js"), "");
fs.writeFileSync(path.join(root, "src", "b.js"), 'import "./a.js";\nimport "./c.js"; // comment\n');
assert.deepStrictEqual(moduleOrder(root), ["src/a.js", "src/b.js"]);
assert.deepStrictEqual(orphans(root), ["src/c.js", "src/d.js"]);
assert.deepStrictEqual(orphans(path.resolve(__dirname, "..")), [], "the real app has no orphan module");
fs.mkdirSync(path.join(root, "docs"));
fs.writeFileSync(path.join(root, "docs", "ARCHITECTURE.md"), "a.js\n");
assert.deepStrictEqual(undocumented(root), ["b.js in docs/ARCHITECTURE.md"]);
assert.deepStrictEqual(undocumented(path.resolve(__dirname, "..")), [], "every real module is named in the docs");
fs.rmSync(root, { recursive: true, force: true });
console.log("test_module_order: 5 checks passed");
