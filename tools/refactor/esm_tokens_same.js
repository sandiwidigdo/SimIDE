// SimIDE refactor helper (P148 CLEAN-4b): prove that src/modules/<name>.mjs holds exactly the code of the old
// @@SIMIDE_<MARK>_BEGIN/_END block at a git revision: same token stream (values incl. template text), ignoring only
// the IIFE wrapper, "use strict", `export` keywords, `const root = globalThis` and api → SIMIDE_GLOBALS wrapper.
// Usage: node esm_tokens_same.js <rev> <src/file.js> <MARK> <name>
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  cp = require("child_process"),
  { createRequire } = require("module");
const DEV =
  process.platform === "darwin"
    ? "Library/Application Support/SimIDE/devtools"
    : process.platform === "win32"
      ? "AppData/Roaming/SimIDE/devtools"
      : ".simide/devtools";
const espree = createRequire(createRequire(path.join(os.homedir(), DEV, "package.json")).resolve("eslint"))("espree");
const [rev, file, mark, name] = process.argv.slice(2);
const old = cp.execSync(`git show ${rev}:${file}`).toString();
const a = old.indexOf(`// @@SIMIDE_${mark}_BEGIN`),
  b = old.indexOf(`// @@SIMIDE_${mark}_END`);
const toks = (src, mod) =>
  espree.tokenize(src, { ecmaVersion: 2022, sourceType: mod ? "module" : "script" }).map((t) => t.type + ":" + t.value);
let A = toks(old.slice(a, b), false);
// strip `( function ( root ) { "use strict" ;` head and `} ) ( typeof window … ) ;` tail
const headLen = A.findIndex((t) => t === 'String:"use strict"') + 2;
A = A.slice(headLen);
A = A.slice(0, A.lastIndexOf("Keyword:typeof") - 3);
// api object + publish lines: `const api = {…}; Object.keys(api)… ; if (typeof module …) module.exports = api;`
const apiAt = A.findIndex((t, i) => t === "Keyword:const" && A[i + 1] === "Identifier:api");
let depth = 0,
  apiEnd = apiAt + 3;
for (let i = apiAt + 3; i < A.length; i++) {
  if (A[i] === "Punctuator:{") depth++;
  if (A[i] === "Punctuator:}" && --depth === 0) {
    apiEnd = i;
    break;
  }
}
const apiBody = A.slice(apiAt + 3, apiEnd + 1);
A = A.slice(0, apiAt);
let B = toks(fs.readFileSync(path.join("src/modules", name + ".mjs"), "utf8"), true).filter((t) => t !== "Keyword:export");
const rootDecl = [
  "Keyword:const",
  "Identifier:root",
  "Punctuator:=",
  "Punctuator:(",
  "Identifier:globalThis",
  "Punctuator:)",
  "Punctuator:;",
];
if (B.slice(0, 7).join() === rootDecl.join()) B = B.slice(7);
const gAt = B.findIndex((t, i) => t === "Keyword:const" && B[i + 1] === "Identifier:SIMIDE_GLOBALS");
const gBody = B.slice(gAt + 7, B.length - 2); // const SIMIDE_GLOBALS = Object . freeze ( { … } ) ;
B = B.slice(0, gAt);
const same = A.join("\n") === B.join("\n") && apiBody.join("\n") === gBody.join("\n");
if (!same) {
  const i = A.findIndex((t, k) => t !== B[k]);
  console.log(
    `${name}: DIFFERENT at token ${i}: ${A.slice(i, i + 5)} vs ${B.slice(i, i + 5)} (api same: ${apiBody.join() === gBody.join()})`,
  );
  process.exit(1);
}
console.log(`${name}: identical (${A.length} code tokens + ${apiBody.length} api tokens)`);
