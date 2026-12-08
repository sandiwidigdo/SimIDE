#!/usr/bin/env node
// SimIDE test-coverage ratchet (P154 CLEAN-9) — 100% offline.
//   JS: the pure core src/modules/*.mjs, measured with Node's built-in V8 block coverage (NODE_V8_COVERAGE, no npm
//       package) while tests_js/*.js run. The tests load the linked file tests_js/.generated/esm_core.js through vm, so
//       ranges are mapped back to each module by its "// ---- module ./<name>.mjs" header.
//   Python: bridge_parts/ and tools/ with coverage.py --branch while tests/ run (coverage.py lives in the devtools venv
//       outside the project: python3 tools/setup_devtools.py).
// Ratchet: tools/coverage_baseline.json holds line % and branch % per module/file; the gate fails when one drops
// (more than 0.1 point), and a NEW pure-core module needs at least 80 % branch coverage. Raise the baseline after
// adding tests: node tools/coverage.js --update.  --report prints every row.
// Exit 0 = OK, 1 = coverage dropped, 2 = coverage.py missing (JS part still checked).
// Note: V8 does not report blocks inside functions that never ran, so a module's branch % counts the blocks of the
// functions the tests reached; untested functions still lower the line %.
"use strict";
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  cp = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const BASELINE = path.join(__dirname, "coverage_baseline.json");
const GEN = "tests_js/.generated/esm_core.js"; // FND-A2 M3: test-only link of src/modules (tests_js/link_esm_for_tests.py)
const TOLERANCE = 0.1;
const NEW_CORE_MIN_BRANCH = 80;
const PY_SOURCES = ["bridge_parts", "tools"];
const DEVTOOLS =
  process.env.SIMIDE_DEVTOOLS ||
  (process.platform === "darwin"
    ? path.join(os.homedir(), "Library/Application Support/SimIDE/devtools")
    : process.platform === "win32"
      ? path.join(process.env.APPDATA || os.homedir(), "SimIDE/devtools")
      : path.join(os.homedir(), ".simide/devtools"));

const pct = (hit, total) => (total ? Math.round((1000 * hit) / total) / 10 : 100);

// ---------------------------------------------------------------- JS (V8 block coverage of the linked core)
function moduleSpans(src) {
  const spans = [];
  const re = /^ {2}\/\/ ---- module \.\/([A-Za-z0-9_]+)\.mjs$/gm;
  let m;
  while ((m = re.exec(src))) spans.push({ name: m[1], start: m.index });
  spans.forEach((s, i) => {
    s.end = i + 1 < spans.length ? spans[i + 1].start : src.length;
  });
  return spans;
}
// offsets of code lines (not blank, not a comment, not a lone closing bracket)
function codeLines(src, span) {
  const out = [];
  let pos = span.start;
  for (const line of src.slice(span.start, span.end).split("\n")) {
    const t = line.trim();
    if (t && !t.startsWith("//") && !t.startsWith("/*") && !t.startsWith("*") && !/^[})\];,]+$/.test(t)) out.push(pos + line.indexOf(t));
    pos += line.length + 1;
  }
  return out;
}
// per-character execution count of one script: outer ranges first, nested ranges override
function charCounts(fns, length) {
  const counts = new Int32Array(length);
  const ranges = [];
  fns.forEach((f) => f.ranges.forEach((r) => ranges.push(r)));
  ranges.sort((a, b) => b.endOffset - b.startOffset - (a.endOffset - a.startOffset));
  ranges.forEach((r) => counts.fill(r.count, r.startOffset, Math.min(r.endOffset, length)));
  return counts;
}
function collectJs() {
  require("../tests_js/esm_core_script.js").esmCoreFile(); // generate GEN first: a fresh checkout has none yet
  const src = fs.readFileSync(path.join(ROOT, GEN), "utf8");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "simide-v8cov-"));
  const tests = fs
    .readdirSync(path.join(ROOT, "tests_js"))
    .filter((f) => f.endsWith(".js"))
    .sort();
  const failed = [];
  tests.forEach((t) => {
    const r = cp.spawnSync(process.execPath, [path.join("tests_js", t)], {
      cwd: ROOT,
      encoding: "utf8",
      env: Object.assign({}, process.env, { NODE_V8_COVERAGE: dir }),
      timeout: 600000,
    });
    if (r.status !== 0) failed.push(t);
  });
  const hitChars = new Uint8Array(src.length);
  const blocks = new Map(); // "start-end" -> covered?
  fs.readdirSync(dir).forEach((f) => {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    j.result
      .filter((s) => /esm_core_for_tests\.js$/.test(s.url))
      .forEach((s) => {
        const counts = charCounts(s.functions, src.length);
        for (let i = 0; i < src.length; i++) if (counts[i] > 0) hitChars[i] = 1;
        s.functions.forEach(
          (fn) =>
            fn.isBlockCoverage &&
            fn.ranges.slice(1).forEach((r) => {
              const key = r.startOffset + "-" + r.endOffset;
              blocks.set(key, blocks.get(key) || r.count > 0);
            }),
        );
      });
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const rows = {};
  moduleSpans(src).forEach((span) => {
    const lines = codeLines(src, span);
    let bTotal = 0,
      bHit = 0;
    blocks.forEach((hit, key) => {
      const start = Number(key.split("-")[0]);
      if (start < span.start || start >= span.end) return;
      bTotal++;
      // union over test processes: V8 reports a block as its own range only where it was NOT run, so a block another
      // process ran shows up there as plain executed characters, not under the same key
      if (hit || hitChars[start]) bHit++;
    });
    rows["js:src/modules/" + span.name + ".mjs"] = {
      lines: pct(lines.filter((o) => hitChars[o]).length, lines.length),
      branches: pct(bHit, bTotal),
    };
  });
  return { rows, failed };
}

// ---------------------------------------------------------------- Python (coverage.py --branch)
function devPython() {
  const py = path.join(DEVTOOLS, "py", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  if (!fs.existsSync(py)) return null;
  const r = cp.spawnSync(py, ["-c", "import coverage"], { encoding: "utf8" });
  return r.status === 0 ? py : null;
}
function collectPy(py) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "simide-pycov-"));
  const env = Object.assign({}, process.env, { COVERAGE_FILE: path.join(dir, ".coverage"), PYTHONDONTWRITEBYTECODE: "1" });
  const run = cp.spawnSync(
    py,
    ["-m", "coverage", "run", "--branch", "--source=" + PY_SOURCES.join(","), "-m", "unittest", "discover", "-s", "tests"],
    { cwd: ROOT, env, encoding: "utf8", timeout: 600000 },
  );
  const out = path.join(dir, "cov.json");
  cp.spawnSync(py, ["-m", "coverage", "json", "-q", "-o", out], { cwd: ROOT, env, encoding: "utf8" });
  const rows = {};
  if (fs.existsSync(out)) {
    const j = JSON.parse(fs.readFileSync(out, "utf8"));
    Object.keys(j.files)
      .sort()
      .forEach((file) => {
        const s = j.files[file].summary;
        if (!s.num_statements) return;
        rows["py:" + file.split(path.sep).join("/")] = {
          lines: pct(s.covered_lines, s.num_statements),
          branches: pct(s.covered_branches, s.num_branches),
        };
      });
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return { rows, failed: run.status === 0 ? [] : ["tests/ (unittest)"] };
}

// ---------------------------------------------------------------- ratchet
function compare(rows, base) {
  const errs = [],
    better = [];
  Object.keys(rows).forEach((k) => {
    const now = rows[k],
      was = base[k];
    if (!was) {
      if (k.startsWith("js:") && now.branches < NEW_CORE_MIN_BRANCH)
        errs.push(`${k}: new pure-core module has ${now.branches} % branch coverage (needs ≥ ${NEW_CORE_MIN_BRANCH} %)`);
      else better.push(`${k}: new`);
      return;
    }
    ["lines", "branches"].forEach((m) => {
      if (now[m] < was[m] - TOLERANCE) errs.push(`${k}: ${m} ${now[m]} % < baseline ${was[m]} %`);
      else if (now[m] > was[m] + TOLERANCE) better.push(`${k}: ${m} ${was[m]} → ${now[m]} %`);
    });
  });
  return { errs, better };
}

function main() {
  const argv = process.argv.slice(2);
  const js = collectJs();
  const py = devPython();
  const pyRes = py ? collectPy(py) : { rows: {}, failed: [] };
  const rows = Object.assign({}, js.rows, pyRes.rows);
  if (argv.includes("--report"))
    Object.keys(rows).forEach((k) =>
      console.log(`${rows[k].lines.toFixed(1).padStart(6)} % lines ${rows[k].branches.toFixed(1).padStart(6)} % branches  ${k}`),
    );
  const failed = js.failed.concat(pyRes.failed);
  if (failed.length) {
    console.log("coverage: tests failed while measuring: " + failed.join(", "));
    process.exit(1);
  }
  const raw = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, "utf8")) : {};
  // Python coverage depends on the OS (sys.platform branches), so it is ratcheted only on the platform that
  // recorded the baseline ("@py_platform"); elsewhere (e.g. Linux CI) it is measured but not compared.
  const pyPlatform = raw["@py_platform"] || "darwin";
  const base = Object.fromEntries(Object.entries(raw).filter(([k]) => !k.startsWith("@")));
  const pyHere = py && pyPlatform === process.platform;
  if (argv.includes("--update")) {
    const merged = pyHere
      ? Object.assign({ "@py_platform": process.platform }, rows)
      : Object.assign(
          { "@py_platform": pyPlatform },
          Object.fromEntries(Object.entries(base).filter(([k]) => k.startsWith("py:"))),
          js.rows,
        );
    fs.writeFileSync(BASELINE, JSON.stringify(merged, Object.keys(merged).sort().concat(["lines", "branches"]), 1) + "\n");
    console.log(`coverage baseline written: ${Object.keys(merged).length} modules/files`);
    return;
  }
  const scoped = pyHere ? base : Object.fromEntries(Object.entries(base).filter(([k]) => k.startsWith("js:")));
  const { errs, better } = compare(pyHere ? rows : js.rows, scoped);
  if (errs.length) {
    console.log("coverage DROPPED:\n  " + errs.join("\n  "));
    process.exit(1);
  }
  const jsRows = Object.values(js.rows);
  const pyNote = py && !pyHere ? ` (Python measured, not ratcheted on ${process.platform}; baseline is ${pyPlatform})` : "";
  const summary = `coverage OK: ${jsRows.length} core modules, ${Object.keys(pyRes.rows).length} Python files at or above tools/coverage_baseline.json${pyNote}`;
  console.log(summary + (better.length ? ` — improved, raise the baseline: node tools/coverage.js --update (${better.length})` : ""));
  if (!py) {
    console.log("coverage.py missing (python3 tools/setup_devtools.py): Python coverage not checked");
    process.exit(2);
  }
}

if (require.main === module) main();
module.exports = { moduleSpans, codeLines, charCounts, compare, pct };
