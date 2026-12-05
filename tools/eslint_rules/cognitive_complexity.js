// SimIDE ESLint rule "simide/cognitive-complexity" (P149 CLEAN-6) — zero dependencies, offline.
// Implements G. Ann Campbell's Cognitive Complexity (SonarSource white paper, 2017/2023): how hard a function is to
// UNDERSTAND, not how long it is.
//   +1        each break in linear flow: if, else if, else, ?:, switch, for/for-in/for-of, while, do, catch,
//             labelled break/continue, and each new run of different logical operators (a && b || c = +2)
//   +nesting  extra for if, ?:, switch, loops and catch, by how deeply they are nested
// Callbacks passed straight to a call (arr.forEach(x => …)) belong to the enclosing function and add one nesting
// level (as in SonarJS). Other nested functions (declarations, IIFEs, assigned function expressions) are scored on
// their own. Option: { max: 15 } (SonarSource default).
"use strict";
const FN = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const LOOPS = new Set(["ForStatement", "ForInStatement", "ForOfStatement", "WhileStatement", "DoWhileStatement"]);
const isCallback = (n) => n.parent && (n.parent.type === "CallExpression" || n.parent.type === "NewExpression") && n.parent.arguments.includes(n);

function score(fnNode, keys) {
  let total = 0;
  const visitChildren = (n, nesting) => {
    for (const k of keys[n.type] || Object.keys(n)) {
      if (k === "parent") continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === "string" && visit(c, nesting));
      else if (v && typeof v.type === "string") visit(v, nesting);
    }
  };
  const logicalRuns = (n) => {
    const ops = [], operands = [];
    (function flat(e) { if (e.type === "LogicalExpression") { flat(e.left); ops.push(e.operator); flat(e.right); } else operands.push(e); })(n);
    let runs = 0; ops.forEach((o, i) => { if (i === 0 || o !== ops[i - 1]) runs++; });
    return { runs, operands };
  };
  const ifChain = (n, nesting, isElseIf) => {
    total += isElseIf ? 1 : 1 + nesting;
    visit(n.test, nesting);
    visit(n.consequent, nesting + 1);
    if (n.alternate) {
      if (n.alternate.type === "IfStatement") ifChain(n.alternate, nesting, true);
      else { total += 1; visit(n.alternate, nesting + 1); }
    }
  };
  function visit(n, nesting) {
    if (FN.has(n.type)) {
      if (n === fnNode) return visitChildren(n, nesting);
      if (isCallback(n)) return visitChildren(n, nesting + 1);
      return;                                     // scored on its own
    }
    if (n.type === "IfStatement") return ifChain(n, nesting, false);
    if (n.type === "ConditionalExpression") { total += 1 + nesting; visit(n.test, nesting); visit(n.consequent, nesting + 1); visit(n.alternate, nesting + 1); return; }
    if (n.type === "SwitchStatement") { total += 1 + nesting; visit(n.discriminant, nesting); n.cases.forEach((c) => visitChildren(c, nesting + 1)); return; }
    if (LOOPS.has(n.type)) {
      total += 1 + nesting;
      for (const k of ["init", "test", "update", "left", "right"]) if (n[k]) visit(n[k], nesting);
      visit(n.body, nesting + 1); return;
    }
    if (n.type === "CatchClause") { total += 1 + nesting; visit(n.body, nesting + 1); return; }
    if ((n.type === "BreakStatement" || n.type === "ContinueStatement") && n.label) total += 1;
    if (n.type === "LogicalExpression") { const { runs, operands } = logicalRuns(n); total += runs; operands.forEach((o) => visit(o, nesting)); return; }
    visitChildren(n, nesting);
  }
  visit(fnNode, 0);
  return total;
}

module.exports = {
  meta: { type: "suggestion", schema: [{ type: "object", properties: { max: { type: "integer" } }, additionalProperties: false }] },
  create(context) {
    const max = context.options[0] && context.options[0].max != null ? context.options[0].max : 15;
    const keys = context.sourceCode.visitorKeys;
    const check = (node) => {
      if (isCallback(node)) return;               // counted inside its enclosing function
      const s = score(node, keys);
      if (s > max) {
        const name = node.id ? node.id.name : node.parent && node.parent.type === "VariableDeclarator" && node.parent.id.name ? node.parent.id.name
          : node.parent && (node.parent.type === "Property" || node.parent.type === "MethodDefinition") && node.parent.key && (node.parent.key.name || node.parent.key.value) || "(anonymous)";
        context.report({ node, loc: node.loc.start.line ? { start: node.loc.start, end: node.loc.start } : node.loc, message: `Function '${name}' has a Cognitive Complexity of ${s} (max ${max}). Split it by concept: extract the ideas you can name.` });
      }
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
  _score: score,
};
