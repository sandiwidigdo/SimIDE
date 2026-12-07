// FND-A2 (ADR-0002): the src/*.js files are ES modules now. Node tests that evaluate parts of them in a vm sandbox (as
// the classic scripts they were) read them through esmScript(): import lines and the `export` keyword are removed,
// nothing else changes, so marker slices and line-based extraction keep working.
"use strict";

function esmScript(src) {
  return (
    src
      .replace(/^import [^\n]*;\n/gm, "")
      .replace(/^(\s*)export (?=(?:async\s+)?function\b|const\b|let\b|class\b)/gm, "$1")
      // M2 step C: window.X = simideBind__("X", v)  ->  window.X = (X = v), so the bare name is set in the sandbox too
      .replace(/\bsimideBind__\("([\w$]+)", /g, "($1 = ")
  );
}

module.exports = { esmScript };
