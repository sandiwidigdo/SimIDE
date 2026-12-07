#!/usr/bin/env node
// SimIDE lint gate (P147 CLEAN-1). JS: ESLint (core rules that catch real bugs) over src/*.js, which share ONE
// global scope in the browser (plain <script> tags) — so every top-level name of every file, and every
// window.X = …, is declared as a global for all files. Python: ruff (pyflakes rules F).
// Ratchet: tools/lint_baseline.json holds the accepted count per file+rule; the gate fails when any count rises or a
// new file/rule appears, and reminds you to lower the baseline when counts fall (node tools/lint.js --update).
// Tools live outside the project (python3 tools/setup_devtools.py). Exit 0 = OK, 1 = new findings, 2 = tools missing.
"use strict";
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  cp = require("child_process");
const { createRequire } = require("module");
const ROOT = path.resolve(__dirname, "..");
// FND-13: baseline keys use forward slashes on every OS (Windows paths would never match)
const relPosix = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const DEVTOOLS =
  process.env.SIMIDE_DEVTOOLS ||
  (process.platform === "darwin"
    ? path.join(os.homedir(), "Library/Application Support/SimIDE/devtools")
    : process.platform === "win32"
      ? path.join(process.env.APPDATA || os.homedir(), "SimIDE/devtools")
      : path.join(os.homedir(), ".simide/devtools"));
const BASELINE = path.join(__dirname, "lint_baseline.json");
const PY_TARGETS = ["simide_bridge.py", "bridge_parts", "tools", "tests", "simide_desktop.py", "build_simide_bundle.py"];

const RULES = {
  "no-undef": "error",
  "no-unused-vars": ["error", { vars: "local", args: "none", caughtErrors: "none" }],
  "no-redeclare": ["error", { builtinGlobals: false }],
  "no-dupe-keys": "error",
  "no-dupe-else-if": "error",
  "no-duplicate-case": "error",
  "no-unreachable": "error",
  "no-const-assign": "error",
  "no-func-assign": "error",
  "no-self-assign": "error",
  "no-self-compare": "error",
  "use-isnan": "error",
  "valid-typeof": "error",
  "no-unsafe-negation": "error",
  "no-dupe-class-members": "error",
  "no-import-assign": "error",
  "no-loss-of-precision": "error",
  "no-sparse-arrays": "error",
  // P147 CLEAN-3: no new giant functions (file wrappers and the remaining giants are in the baseline and may only shrink)
  "no-unsafe-finally": "error",
  "no-constant-binary-expression": "error",
  // P149 CLEAN-6 — clean-code gate measures how hard code is to UNDERSTAND, not how long it is (ratchet: new code
  // must meet the limits; old findings are in the baseline and may only go down):
  "simide/cognitive-complexity": ["error", { max: 15 }], // SonarSource default
  "max-depth": ["error", 4],
  "max-params": ["error", 5],
  // hard stop for giants; a function above 80 lines is only a warning (WARN_RULES), never a gate
  "max-lines-per-function": ["error", { max: 300, skipComments: true, skipBlankLines: true }],
};
const LONG_FN = 80;
// P149 CLEAN-6 layer rule: src/modules/*.mjs is the pure CORE layer (data in → data out). It never touches the UI
// (DOM, window) or I/O (bridge fetch, storage); those stay in the UI / I/O layers that call the core. Dependency
// direction: core ← UI ← I/O. Never accepted into the baseline.
const LAYER_MSG =
  "core layer (src/modules) must stay pure: pass data in and return data; DOM / storage / network belong to the UI or I/O layer";
const CORE_LAYER_RULES = {
  "no-restricted-globals": [
    "error",
    ...[
      "document",
      "window",
      "localStorage",
      "sessionStorage",
      "fetch",
      "XMLHttpRequest",
      "navigator",
      "alert",
      "confirm",
      "prompt",
      "location",
      "history",
    ].map((name) => ({ name, message: LAYER_MSG })),
  ],
};
// Report-only rules: printed as a hint, never counted by the ratchet.
const WARN_RULES = new Set(["simide/long-function"]);

// Rules that point at a crash or a clear bug: never accepted into the baseline, always fixed.
const ZERO_RULES = new Set([
  "no-undef",
  "no-const-assign",
  "no-dupe-keys",
  "no-func-assign",
  "no-redeclare",
  "no-dupe-class-members",
  "no-import-assign",
  "use-isnan",
  "valid-typeof",
  "no-unsafe-negation",
  "parse",
  "no-restricted-globals",
  "ruff/F821",
  "ruff/F822",
  "ruff/F823",
  "ruff/F811",
  "ruff/F841",
  "ruff/F401",
  "no-unused-vars",
]); // P154 CLEAN-10: unused variables are never accepted

function srcFiles() {
  const html = fs.readFileSync(path.join(ROOT, "simide_studio_modular.html"), "utf8");
  return [...html.matchAll(/<script\s+src="(src\/[^"?]+\.js)/g)].map((m) => m[1]);
}

function esmFiles() {
  const dir = path.join(ROOT, "src", "modules");
  return fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".mjs"))
        .sort()
        .map((f) => "src/modules/" + f)
    : [];
}

// Names visible to every script: everything declared in a file's top-level (global) scope — found with the
// parser and scope analyser ESLint itself uses — plus window.X / globalThis.X assignments.
function projectGlobals(files, req) {
  const eslintReq = createRequire(req.resolve("eslint"));
  const espree = eslintReq("espree"),
    eslintScope = eslintReq("eslint-scope");
  const names = new Set();
  for (const f of files) {
    const s = fs.readFileSync(path.join(ROOT, f), "utf8");
    const ast = espree.parse(s, { ecmaVersion: 2022, sourceType: "script", range: true, loc: true });
    const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: "script" });
    sm.globalScope.variables.forEach((v) => names.add(v.name));
    for (const m of s.matchAll(/\b(?:window|globalThis|self)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) names.add(m[1]);
  }
  ["avr8js", "Chart"].forEach((n) => names.add(n)); // offline vendor libraries loaded before src/
  names.add("module"); // `typeof module !== "undefined"` export guards for Node tests
  return names;
}

async function lintJs() {
  const req = createRequire(path.join(DEVTOOLS, "package.json"));
  const { ESLint } = req("eslint"),
    globalsPkg = req("globals");
  const files = srcFiles(),
    g = {};
  for (const k of Object.keys(globalsPkg.browser)) g[k] = "readonly";
  const browserOnly = { ...g };
  for (const k of projectGlobals(files, req)) g[k] = "writable";
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [
      {
        plugins: { simide: { rules: { "cognitive-complexity": require("./eslint_rules/cognitive_complexity.js") } } },
        files: ["**/*.js"],
        languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: g },
        rules: RULES,
        linterOptions: { reportUnusedDisableDirectives: "off" },
      },
      {
        // CLEAN-4: real ES modules see only browser built-ins + their own imports — never the legacy shared globals.
        plugins: { simide: { rules: { "cognitive-complexity": require("./eslint_rules/cognitive_complexity.js") } } },
        files: ["src/modules/**/*.mjs"],
        languageOptions: { ecmaVersion: 2022, sourceType: "module", globals: browserOnly },
        rules: { ...RULES, ...CORE_LAYER_RULES },
      },
    ],
  });
  const results = await eslint.lintFiles([...files, ...esmFiles()]);
  const out = [];
  const warnLint = new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.js", "**/*.mjs"],
        languageOptions: { ecmaVersion: 2022, sourceType: "module" },
        rules: { "max-lines-per-function": ["warn", { max: LONG_FN, skipComments: true, skipBlankLines: true }] },
      },
    ],
  });
  for (const r of await warnLint.lintFiles([...files, ...esmFiles()]))
    for (const m of r.messages)
      if (m.ruleId) out.push({ file: relPosix(r.filePath), rule: "simide/long-function", line: m.line, msg: m.message });
  for (const r of results)
    for (const m of r.messages) out.push({ file: relPosix(r.filePath), rule: m.ruleId || "parse", line: m.line, msg: m.message });
  return out;
}

// P148 CLEAN-4b: every distinct window.X / globalThis.X a legacy src file publishes is one "simide/window-global"
// finding. The baseline holds today's count per file and may only go down: new shared code goes into an ES module
// (src/modules/*.mjs) and reaches legacy code only through that module's SIMIDE_GLOBALS.
function windowGlobals() {
  const out = [];
  for (const f of srcFiles()) {
    if (f.endsWith(".gen.js")) continue;
    const s = fs.readFileSync(path.join(ROOT, f), "utf8"),
      seen = new Set();
    for (const m of s.matchAll(/\b(?:window|globalThis)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      out.push({
        file: f,
        rule: "simide/window-global",
        line: s.slice(0, m.index).split("\n").length,
        msg: "new legacy global window." + m[1] + " (put new shared code in src/modules/*.mjs)",
      });
    }
  }
  return out;
}

function lintPy() {
  const bin = path.join(DEVTOOLS, "py", process.platform === "win32" ? "Scripts/ruff.exe" : "bin/ruff");
  const r = cp.spawnSync(bin, ["check", "--select", "F", "--no-cache", "--output-format", "json", ...PY_TARGETS], {
    cwd: ROOT,
    encoding: "utf8",
  });
  if (r.error) throw r.error;
  return JSON.parse(r.stdout || "[]").map((m) => ({
    file: relPosix(m.filename),
    rule: "ruff/" + m.code,
    line: m.location.row,
    msg: m.message,
  }));
}

(async () => {
  if (!fs.existsSync(path.join(DEVTOOLS, "node_modules/eslint"))) {
    console.log("lint: developer tools missing — run: python3 tools/setup_devtools.py");
    process.exit(2);
  }
  const all = [...(await lintJs()), ...lintPy(), ...windowGlobals()];
  const warnings = all.filter((f) => WARN_RULES.has(f.rule)),
    findings = all.filter((f) => !WARN_RULES.has(f.rule));
  if (process.argv.includes("--warnings")) warnings.forEach((f) => console.log(`${f.file}:${f.line} ${f.msg}`));
  const counts = {};
  for (const f of findings) {
    const k = f.file + " " + f.rule;
    counts[k] = (counts[k] || 0) + 1;
  }
  if (process.argv.includes("--list")) {
    findings.forEach((f) => console.log(`${f.file}:${f.line} ${f.rule} ${f.msg}`));
  }
  const hard = findings.filter((f) => ZERO_RULES.has(f.rule));
  if (hard.length) {
    console.log("lint: findings that are never accepted (fix them):");
    hard.slice(0, 20).forEach((f) => console.log(`  ${f.file}:${f.line} ${f.rule} ${f.msg}`));
    process.exit(1);
  }
  if (process.argv.includes("--update")) {
    fs.writeFileSync(BASELINE, JSON.stringify(Object.fromEntries(Object.entries(counts).sort()), null, 1) + "\n");
    console.log("lint baseline written: " + findings.length + " accepted findings");
    return;
  }
  const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, "utf8")) : {};
  const worse = Object.entries(counts).filter(([k, n]) => n > (base[k] || 0));
  const better = Object.entries(base).filter(([k, n]) => (counts[k] || 0) < n);
  if (worse.length) {
    console.log("lint: NEW findings (fix them; never raise the baseline for new code):");
    for (const [k, n] of worse) {
      console.log(`  ${k}: ${n} (baseline ${base[k] || 0})`);
      const [file, rule] = k.split(" ");
      findings
        .filter((f) => f.file === file && f.rule === rule)
        .slice(0, 5)
        .forEach((f) => console.log(`    ${f.file}:${f.line} ${f.msg}`));
    }
    process.exit(1);
  }
  const total = findings.length,
    baseTotal = Object.values(base).reduce((a, b) => a + b, 0);
  console.log(
    `lint OK: ${total} findings (baseline ${baseTotal}); ${warnings.length} functions over ${LONG_FN} lines (hint only, --warnings)` +
      (better.length ? " — counts fell, lower the baseline: node tools/lint.js --update" : ""),
  );
})().catch((e) => {
  console.error("lint error:", (e && e.stack) || e);
  process.exit(3);
});
