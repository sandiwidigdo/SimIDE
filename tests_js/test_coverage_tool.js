#!/usr/bin/env node
// SimIDE — Node tests for tools/coverage.js (P154 CLEAN-9): module mapping of the linked core, code-line filter,
// nested V8 range counts and the ratchet rules. No npm packages: `node tests_js/test_coverage_tool.js`.
"use strict";
const assert = require("assert");
const { moduleSpans, codeLines, charCounts, compare, pct } = require("../tools/coverage.js");

const src = "(function () {\n  // ---- module ./a.mjs\n  x();\n  // note\n  }\n  // ---- module ./b.mjs\n  y();\n})();\n";
const spans = moduleSpans(src);
assert.deepStrictEqual(
  spans.map((s) => s.name),
  ["a", "b"],
);
assert.ok(spans[0].end === spans[1].start && spans[1].end === src.length);
const aLines = codeLines(src, spans[0]).map((o) => src.slice(o, o + 4));
assert.deepStrictEqual(aLines, ["x();"], "comments, headers-as-comments and lone brackets are not code lines");

const counts = charCounts(
  [
    {
      ranges: [
        { startOffset: 0, endOffset: 10, count: 1 },
        { startOffset: 3, endOffset: 5, count: 0 },
      ],
    },
  ],
  10,
);
assert.deepStrictEqual(Array.from(counts), [1, 1, 1, 0, 0, 1, 1, 1, 1, 1], "nested range overrides the outer one");

assert.strictEqual(pct(1, 3), 33.3);
assert.strictEqual(pct(0, 0), 100);
const base = { "js:m": { lines: 90, branches: 70 } };
assert.deepStrictEqual(compare({ "js:m": { lines: 90, branches: 70.05 } }, base).errs, [], "within tolerance");
assert.strictEqual(compare({ "js:m": { lines: 89, branches: 70 } }, base).errs.length, 1, "a drop fails");
assert.strictEqual(compare({ "js:new": { lines: 100, branches: 79 } }, base).errs.length, 1, "new core module needs 80 % branches");
assert.strictEqual(compare({ "py:new.py": { lines: 10, branches: 0 } }, base).errs.length, 0, "new Python file is only recorded");
assert.strictEqual(compare({ "js:m": { lines: 95, branches: 70 } }, base).better.length, 1, "improvement is reported");
console.log("test_coverage_tool: OK");
