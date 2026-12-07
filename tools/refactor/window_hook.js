// SimIDE FND-A2 M2 (P177): turn a late-bound window function `window.X = function … ` (installed inside an IIFE of its owner
// module and wrapped or silenced by other modules through window.X) into an exported, hoisted hook:
//   export function X(...a)            — dispatcher; calls the current implementation (nothing until one is installed)
//   export function simideSwap__X(fn)  — installs fn, returns the previous implementation
//   export function simideCurrent__X() — the current implementation (wrappers check it before wrapping)
// The owner's `window.X = <fn>` becomes `simideSwap__X(<fn>)`; window.X stays the dispatcher for inline handlers and QA.
// Function declarations are hoisted, so modules that load before the owner can import and call the hook safely.
// Usage: node tools/refactor/window_hook.js <name> <src/owner.js>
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
const espree = createRequire(createRequire(path.join(os.homedir(), DEV, "package.json")).resolve("eslint"))("espree");
const [name, rel] = process.argv.slice(2);
const file = path.resolve(__dirname, "..", "..", rel);
let src = fs.readFileSync(file, "utf8");
const ast = espree.parse(src, { ecmaVersion: 2022, sourceType: "module", range: true });
const sites = [];
(function walk(n) {
  if (!n || typeof n.type !== "string") return;
  if (
    n.type === "AssignmentExpression" &&
    n.left.type === "MemberExpression" &&
    n.left.object.name === "window" &&
    n.left.property.name === name &&
    /Function/.test(n.right.type)
  )
    sites.push(n);
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v.type === "string") walk(v);
  }
})(ast);
if (sites.length !== 1) throw new Error(`expected exactly one window.${name} = function in ${rel}, found ${sites.length}`);
const s = sites[0];
src = src.slice(0, s.range[0]) + `simideSwap__${name}(` + src.slice(s.right.range[0], s.right.range[1]) + ")" + src.slice(s.range[1]);
src =
  src.replace(/\n*$/, "\n") +
  `
// FND-A2 M2: ${name} is a late-bound hook (tools/refactor/window_hook.js). The implementation is installed by this module
// and may be wrapped by others through simideSwap__${name}; it lives on the hoisted dispatcher, so the hook can be imported
// and called before this module has run (it does nothing until an implementation is installed).
export function ${name}(...args) {
  const impl = /** @type {any} */ (${name}).__impl;
  return typeof impl === "function" ? impl.apply(this, args) : undefined;
}
export function simideSwap__${name}(fn) {
  const prev = /** @type {any} */ (${name}).__impl;
  /** @type {any} */ (${name}).__impl = fn;
  return prev;
}
export function simideCurrent__${name}() {
  return /** @type {any} */ (${name}).__impl;
}
window.${name} = ${name};
`;
fs.writeFileSync(file, src);
console.log(`${name}: hook installed in ${rel}`);
