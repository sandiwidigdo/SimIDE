#!/usr/bin/env node
// SimIDE format gate (P161 FND-4): Prettier (JS/YAML) and ruff format (Python) over the paths in tools/format_paths.json.
// Ratchet by path: the list only grows. Exit 0 = formatted, 1 = files need formatting, 2 = tools missing.
//   node tools/format.js            check (QA S5.26, pre-commit, CI)
//   node tools/format.js --write    format the listed files in place
"use strict";
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  cp = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const DEVTOOLS =
  process.env.SIMIDE_DEVTOOLS ||
  (process.platform === "darwin"
    ? path.join(os.homedir(), "Library/Application Support/SimIDE/devtools")
    : process.platform === "win32"
      ? path.join(process.env.APPDATA || os.homedir(), "SimIDE/devtools")
      : path.join(os.homedir(), ".simide/devtools"));
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "format_paths.json"), "utf8"));

// minimal glob: "dir/*.ext" or "dir/**" style patterns relative to the repo root (no dependency)
function expand(pattern) {
  const dir = path.dirname(pattern),
    base = path.basename(pattern);
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  const re = new RegExp("^" + base.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$");
  return fs
    .readdirSync(abs)
    .filter((f) => re.test(f) && fs.statSync(path.join(abs, f)).isFile())
    .map((f) => path.join(dir, f));
}
const files = (list) => [...new Set(list.flatMap(expand))].sort();

function main() {
  const write = process.argv.includes("--write");
  const prettier = path.join(DEVTOOLS, "node_modules/prettier/bin/prettier.cjs");
  const ruff = path.join(DEVTOOLS, "py", process.platform === "win32" ? "Scripts/ruff.exe" : "bin/ruff");
  if (!fs.existsSync(prettier) || !fs.existsSync(ruff)) {
    console.log("format: developer tools missing — run: python3 tools/setup_devtools.py");
    process.exit(2);
  }
  const js = files(cfg.js),
    py = files(cfg.py);
  const bad = [];
  if (js.length) {
    const r = cp.spawnSync(process.execPath, [prettier, write ? "--write" : "--list-different", ...js], { cwd: ROOT, encoding: "utf8" });
    if (!write && r.status !== 0)
      bad.push(
        ...String(r.stdout || "")
          .split("\n")
          .filter(Boolean),
        ...(r.status === 2 ? [String(r.stderr).trim()] : []),
      );
  }
  if (py.length) {
    const r = cp.spawnSync(ruff, ["format", ...(write ? [] : ["--check"]), "--no-cache", ...py], { cwd: ROOT, encoding: "utf8" });
    if (!write && r.status !== 0) {
      const named = String(r.stdout || "")
        .split("\n")
        .map((l) => (l.match(/^Would reformat: (.+)$/) || l.match(/^\s*-->\s+(.+?):\d+:\d+/) || [])[1])
        .filter(Boolean);
      bad.push(...(named.length ? named : ["Python files (ruff format --check failed)"]));
    }
  }
  if (write) {
    console.log(`format: wrote ${js.length} JS/YAML + ${py.length} Python files`);
    return;
  }
  if (bad.length) {
    console.log("format: files need formatting (node tools/format.js --write):\n  " + bad.join("\n  "));
    process.exit(1);
  }
  console.log(`format OK: ${js.length} JS/YAML + ${py.length} Python files`);
}
main();
