// P184: docs-only QA (`node run_full_simide_qa.js --docs-only`). A change that touches only documentation runs the
// static + unit checks locally; the browser runtime suites then run in CI (`runtime-qa`), which tools/pr_merge.py
// requires before every merge. This guard decides "documentation only" from the files changed against the merge base
// with origin/main — committed, uncommitted and untracked, renames as delete + add. Any other file → full QA.
// Usage: node tools/docs_only.js   (prints the changed files; exit 0 = documentation only, 1 = not, 2 = git unavailable)
"use strict";
const { spawnSync } = require("child_process");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
/** Root files that count as documentation (generated outputs of the doc tools included). */
const DOC_FILES = new Set(["SIMIDE_ROADMAP_RESUME.html", "SimIDE_Skills_Bundle.zip", "release_manifest.json", "LICENSE", "NOTICE"]);
/** Folders whose files count as documentation. `assets/` is not one: example projects there are loaded by the app. */
const DOC_DIRS = ["docs/", "Skills/", ".claude/skills/", "LICENSES/"];

/**
 * @param {string} file repo-relative path
 * @returns {boolean} true when the file is documentation only
 */
function isDocPath(file) {
  const f = file.replace(/\\/g, "/");
  if (DOC_FILES.has(f) || DOC_DIRS.some((d) => f.startsWith(d))) return true;
  return !f.includes("/") && f.endsWith(".md");
}

/**
 * @param {string[]} args git arguments
 * @param {string} cwd repository folder
 * @returns {string | null} stdout, or null when git fails
 */
function git(args, cwd) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  return r.status === 0 ? r.stdout : null;
}

/**
 * Files changed since the merge base with `base`: committed, staged, unstaged and untracked.
 * @param {{cwd?: string, base?: string}} [opts]
 * @returns {string[] | null} sorted unique paths, or null when git or the base ref is unavailable
 */
function changedFiles(opts = {}) {
  const cwd = opts.cwd || ROOT;
  const mergeBase = git(["merge-base", "HEAD", opts.base || "origin/main"], cwd);
  if (mergeBase === null) return null;
  const diff = git(["diff", "--name-only", "--no-renames", mergeBase.trim()], cwd);
  const untracked = git(["ls-files", "--others", "--exclude-standard"], cwd);
  if (diff === null || untracked === null) return null;
  const all = (diff + "\n" + untracked)
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set(all)].sort();
}

// P192: `.gitattributes` also sets line endings (eol=lf) and keeps vendored bytes exact (-text), which the hash/drift
// checks depend on — so it is documentation only when every changed line is a GitHub Linguist rule, a comment or blank.
const LINGUIST_LINE = /^\S+(\s+-?linguist-[A-Za-z-]+(=\S+)?)+\s*$/;

/**
 * @param {string} diffText `git diff -U0` output of .gitattributes
 * @returns {boolean} true when the diff only adds/removes linguist-* rules, comments or blank lines
 */
function linguistOnlyDiff(diffText) {
  const changed = diffText
    .split("\n")
    .filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l))
    .map((l) => l.slice(1).trim());
  return changed.length > 0 && changed.every((l) => !l || l.startsWith("#") || LINGUIST_LINE.test(l));
}

/**
 * @param {{cwd?: string, base?: string}} [opts]
 * @returns {boolean} true when .gitattributes changed only in linguist-* rules (committed or not)
 */
function attributesLinguistOnly(opts = {}) {
  const cwd = opts.cwd || ROOT;
  const mergeBase = git(["merge-base", "HEAD", opts.base || "origin/main"], cwd);
  if (mergeBase === null) return false;
  const diff = git(["diff", "-U0", "--no-renames", mergeBase.trim(), "--", ".gitattributes"], cwd);
  return diff !== null && linguistOnlyDiff(diff);
}

/**
 * @param {string[] | null} files changed files, null when unknown
 * @param {{cwd?: string, base?: string}} [opts] repository for the .gitattributes line check
 * @returns {{ok: boolean, other: string[], message: string}} the guard verdict
 */
function docsOnlyVerdict(files, opts = {}) {
  if (!files) return { ok: false, other: [], message: "git or origin/main not available — run the full QA" };
  const other = files.filter((f) => !isDocPath(f) && !(f === ".gitattributes" && attributesLinguistOnly(opts)));
  if (!other.length) return { ok: true, other, message: `${files.length} changed file(s), all documentation` };
  const shown = other.slice(0, 8).join(", ") + (other.length > 8 ? ` … (+${other.length - 8})` : "");
  return { ok: false, other, message: `not documentation: ${shown} — run the full QA` };
}

module.exports = { isDocPath, changedFiles, docsOnlyVerdict, linguistOnlyDiff, attributesLinguistOnly };

if (require.main === module) {
  const files = changedFiles();
  const v = docsOnlyVerdict(files);
  (files || []).forEach((f) => console.log(`${isDocPath(f) ? "doc  " : "CODE "} ${f}`));
  console.log(v.ok ? `docs-only: yes — ${v.message}` : `docs-only: no — ${v.message}`);
  process.exit(files ? (v.ok ? 0 : 1) : 2);
}
