#!/usr/bin/env node
// SimIDE — search hygiene (P185, tools/long_lines.js): long-line detection and the "searchable" file list (tracked,
// not skipped by .gitignore / .ignore) in a temporary git repo. No npm packages: `node tests_js/test_long_lines.js`.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const { spawnSync } = require("child_process");
const { longLines, searchableFiles, scan } = require("../tools/long_lines.js");

let failed = 0;
const test = (name, fn) => {
  try {
    fn();
    console.log("ok   " + name);
  } catch (e) {
    failed++;
    console.log("FAIL " + name + "\n     " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n     ") : e));
  }
};

test("longLines reports 1-based line numbers and lengths over the limit only", () => {
  assert.deepStrictEqual(longLines("ab\n" + "x".repeat(6) + "\nabc", 5), [{ line: 2, length: 6 }]);
  assert.deepStrictEqual(longLines("x".repeat(5), 5), []);
});

test("scan skips .ignore'd, .gitignore'd, untracked and binary files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "simide_long_lines_"));
  const git = (...a) => {
    const r = spawnSync("git", a, { cwd: dir, encoding: "utf8" });
    assert.strictEqual(r.status, 0, `git ${a.join(" ")}: ${r.stderr}`);
  };
  const put = (f, s) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), s);
  };
  const long = "y".repeat(50);
  try {
    git("init", "-q");
    put(".ignore", "data/\n*.bak2\n");
    put("src/code.js", "short\n" + long + "\n");
    put("data/blob.js", long);
    put("p/diagram.json.bak2", long);
    put("bin.dat", Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(long)]));
    git("add", "-A");
    put("untracked.js", long);
    assert.deepStrictEqual(searchableFiles(dir), [".ignore", "bin.dat", "src/code.js"]);
    assert.deepStrictEqual(scan(dir, 40), ["src/code.js:2 (50 chars)"]);
    assert.deepStrictEqual(scan(dir, 60), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

if (failed) {
  console.log(`\n${failed} test(s) FAILED`);
  process.exit(1);
}
console.log("\nall long-line tests passed");
