// P185 search hygiene: no searchable text line may be longer than LIMIT characters. A search hit prints the whole line,
// so one 284 KB data line turned `rg pin` into 1.28 MB of output for an AI agent. Searchable = tracked by git and not
// skipped by the agents' search tools (.gitignore + .ignore, matched by git itself); binary files are skipped.
// Data with long lines goes into its own file listed in .ignore / .cursorignore / .geminiignore.
// Usage: node tools/long_lines.js   exit 0 = ok · 1 = long lines found · 2 = git unavailable (QA: SKIP)
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const LIMIT = 10000;

/**
 * @param {string} text file content
 * @param {number} limit longest allowed line
 * @returns {{line: number, length: number}[]} the lines over the limit (1-based)
 */
function longLines(text, limit) {
  const out = [];
  text.split("\n").forEach((l, i) => {
    if (l.length > limit) out.push({ line: i + 1, length: l.length });
  });
  return out;
}

/**
 * @param {string[]} args git arguments
 * @param {string} cwd repository folder
 * @param {string} [input] stdin
 * @returns {{status: number | null, stdout: string}} git result
 */
function git(args, cwd, input) {
  const r = spawnSync("git", args, { cwd, input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || "" };
}

/**
 * Tracked files that the search tools do not skip.
 * @param {string} cwd repository folder
 * @returns {string[] | null} repo-relative paths, or null when git is unavailable
 */
function searchableFiles(cwd) {
  const ls = git(["ls-files", "-z"], cwd);
  if (ls.status !== 0) return null;
  const files = ls.stdout.split("\0").filter(Boolean);
  const ignoreFile = path.join(cwd, ".ignore");
  const args = fs.existsSync(ignoreFile) ? ["-c", "core.excludesFile=" + ignoreFile] : [];
  // exit 0 = some ignored, 1 = none ignored; both are fine
  const ci = git(args.concat(["check-ignore", "--no-index", "--stdin", "-z"]), cwd, files.join("\0"));
  const ignored = new Set(ci.stdout.split("\0").filter(Boolean));
  return files.filter((f) => !ignored.has(f));
}

/**
 * @param {string} cwd repository folder
 * @param {number} [limit] longest allowed line
 * @returns {string[] | null} "file:line (N chars)" for every long line, or null when git is unavailable
 */
function scan(cwd, limit = LIMIT) {
  const files = searchableFiles(cwd);
  if (!files) return null;
  const hits = [];
  for (const f of files) {
    const p = path.join(cwd, f);
    if (!fs.existsSync(p)) continue;
    const buf = fs.readFileSync(p);
    if (buf.subarray(0, 8000).includes(0)) continue; // binary
    for (const h of longLines(buf.toString("utf8"), limit)) hits.push(`${f}:${h.line} (${h.length} chars)`);
  }
  return hits;
}

module.exports = { LIMIT, longLines, searchableFiles, scan };

if (require.main === module) {
  const hits = scan(ROOT);
  if (!hits) {
    console.log("SKIP: git not available");
    process.exit(2);
  }
  if (hits.length) {
    console.log(
      `${hits.length} searchable line(s) over ${LIMIT} chars — move the data to its own file listed in .ignore/.cursorignore/.geminiignore: ` +
        hits.slice(0, 10).join(", ") +
        (hits.length > 10 ? " …" : ""),
    );
    process.exit(1);
  }
  console.log(`long lines OK: no searchable line over ${LIMIT} chars`);
}
