// FND-A2 M3 (P178): path of the pure core (src/modules/*.mjs) linked into one classic script for vm-based Node tests.
// Generated on demand by tests_js/link_esm_for_tests.py into tests_js/.generated/ (gitignored); the app itself bundles
// the same modules with esbuild through src/00b_esm_core.js.
"use strict";
const path = require("path"),
  { execFileSync } = require("child_process");

let cached = null;
function esmCoreFile() {
  if (!cached) {
    const py = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    cached = execFileSync(py, ["-B", path.join(__dirname, "link_esm_for_tests.py")], { encoding: "utf8" }).trim();
  }
  return cached;
}

module.exports = { esmCoreFile };
