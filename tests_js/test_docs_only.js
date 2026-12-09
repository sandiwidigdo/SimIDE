#!/usr/bin/env node
// SimIDE — docs-only QA guard (P184, tools/docs_only.js): which changed files count as documentation, and the
// changed-file list against the merge base in a real temporary git repo. No npm packages: `node tests_js/test_docs_only.js`.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const { spawnSync } = require("child_process");
const { isDocPath, changedFiles, docsOnlyVerdict, linguistOnlyDiff } = require("../tools/docs_only.js");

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

test("documentation paths are accepted", () => {
  [
    "CLAUDE.md",
    "SIMIDE_ROADMAP_RESUME.md",
    "SIMIDE_ROADMAP_RESUME.html",
    "docs/adr/0001-git-github-source-of-truth.md",
    "docs/CODE_INDEX.md",
    "Skills/clean-code/SKILL.md",
    ".claude/skills/simide-engineering-guardrails/SKILL.md",
    "SimIDE_Skills_Bundle.zip",
    "release_manifest.json",
    "LICENSE",
    "LICENSES/MIT.txt",
    "docs\\GIT_WORKFLOW.md",
  ].forEach((f) => assert.ok(isDocPath(f), f));
});

test("code, data, tools and app assets are not documentation", () => {
  [
    "src/03d_canvas_component_popovers.js",
    "src/modules/nets.mjs",
    "tools/pr_merge.py",
    "tools/coverage_baseline.json",
    "run_full_simide_qa.js",
    "simide_studio.html",
    "simide_studio_modular.html",
    "assets/examples/groundtank/README.md",
    "projects/server_workspace/diagram.json",
    "qa/simide_runtime_suites.js",
    ".github/workflows/ci.yml",
    "tests_js/test_nets.js",
  ].forEach((f) => assert.ok(!isDocPath(f), f));
});

test("verdict names the files that need the full QA", () => {
  assert.deepStrictEqual(docsOnlyVerdict(["CLAUDE.md", "docs/a.md"]).ok, true);
  const v = docsOnlyVerdict(["CLAUDE.md", "src/05_x.js"]);
  assert.strictEqual(v.ok, false);
  assert.deepStrictEqual(v.other, ["src/05_x.js"]);
  assert.match(v.message, /src\/05_x\.js — run the full QA/);
  assert.strictEqual(docsOnlyVerdict(null).ok, false);
  assert.strictEqual(docsOnlyVerdict([]).ok, true);
});

test("changed files: committed, unstaged and untracked since the merge base; a rename counts both paths", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "simide_docs_only_"));
  const git = (...a) => {
    const r = spawnSync("git", a, { cwd: dir, encoding: "utf8" });
    assert.strictEqual(r.status, 0, `git ${a.join(" ")}: ${r.stderr}`);
  };
  const put = (f, s) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), s);
  };
  try {
    git("init", "-q");
    git("config", "user.email", "qa@example.invalid");
    git("config", "user.name", "QA");
    git("config", "commit.gpgsign", "false");
    git("config", "core.hooksPath", ".no-hooks");
    put("src/a.js", "const a = 1;\n");
    put("README.md", "# x\n");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    assert.deepStrictEqual(changedFiles({ cwd: dir }), []);
    put("docs/new.md", "new\n");
    git("add", "-A");
    git("commit", "-q", "-m", "doc");
    put("README.md", "# y\n");
    put("Skills/s/SKILL.md", "s\n");
    assert.deepStrictEqual(changedFiles({ cwd: dir }), ["README.md", "Skills/s/SKILL.md", "docs/new.md"]);
    git("mv", "src/a.js", "docs/a.md");
    const files = changedFiles({ cwd: dir }) || [];
    assert.ok(files.includes("src/a.js") && files.includes("docs/a.md"), files.join(", "));
    assert.strictEqual(docsOnlyVerdict(files).ok, false);
    assert.strictEqual(changedFiles({ cwd: dir, base: "origin/missing" }), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

if (failed) {
  console.log(`\n${failed} test(s) FAILED`);
  process.exit(1);
}
console.log("\nall docs-only guard tests passed");

// P192: .gitattributes is documentation only when the change is limited to GitHub Linguist rules
{
  const head = "diff --git a/.gitattributes b/.gitattributes\n--- a/.gitattributes\n+++ b/.gitattributes\n@@ -19,0 +20,4 @@\n";
  assert.ok(
    linguistOnlyDiff(head + "+\n+# GitHub Linguist\n+simide_studio.html linguist-generated=true\n+vendor_packages/** linguist-vendored\n"),
  );
  assert.ok(linguistOnlyDiff(head + "-docs/** linguist-documentation\n+docs/** -linguist-documentation linguist-detectable=false\n"));
  assert.ok(!linguistOnlyDiff(head + "-* text=auto eol=lf\n+* text=auto\n"), "line-ending rule changes need full QA");
  assert.ok(!linguistOnlyDiff(head + "+assets/vendor/** -text linguist-vendored\n"), "mixed rule needs full QA");
  assert.ok(!linguistOnlyDiff(""), "no change is not a linguist change");
  console.log("test_docs_only: linguist-only .gitattributes checks passed");
}
