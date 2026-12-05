// SimIDE refactor helper (P148 CLEAN-3b). See Skills/legacy-js-lint-typecheck-ratchet.
// Move a run of consecutive sibling statements (startLine..endLine) out of a big function into a helper function
// declared right before the statement that holds the big function (same closure, so outer names still resolve).
// Inputs = locals of the big function the run reads; outputs = names the run declares that are used later.
//   const { out1, out2 } = helper({ in1, in2 });
// Refuses (throws) whenever the move could change behaviour: return / yield / foreign break-continue / this /
// arguments, writes to outer locals, closures over a local that is reassigned elsewhere, hoisting surprises.
// Usage: node split.js <file> <startLine> <endLine> <helperName> [--dry]
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  { createRequire } = require("module");
const DEV =
  process.platform === "darwin"
    ? "Library/Application Support/SimIDE/devtools"
    : process.platform === "win32"
      ? "AppData/Roaming/SimIDE/devtools"
      : ".simide/devtools";
const req = createRequire(path.join(os.homedir(), DEV, "package.json"));
const er = createRequire(req.resolve("eslint"));
const espree = er("espree"),
  escope = er("eslint-scope");

const [file, sl, el, helper] = process.argv.slice(2);
const dry = process.argv.includes("--dry");
const startLine = +sl,
  endLine = +el;
let src = fs.readFileSync(file, "utf8");
const ast = espree.parse(src, { ecmaVersion: 2022, loc: true, range: true });
const sm = escope.analyze(ast, { ecmaVersion: 2022 });
const fail = (m) => {
  console.error("REFUSED: " + m);
  process.exit(1);
};

const parent = new Map();
(function walk(n) {
  for (const k in n) {
    if (k === "parent") continue;
    const v = n[k];
    const kids = Array.isArray(v) ? v : v && typeof v.type === "string" ? [v] : [];
    for (const c of kids)
      if (c && typeof c.type === "string") {
        parent.set(c, n);
        walk(c);
      }
  }
})(ast);
const isFn = (n) => /Function/.test(n.type);
const within = (r, n) => r[0] >= n.range[0] && r[1] <= n.range[1];

// 1. find the block whose consecutive children span exactly startLine..endLine
let block = null,
  run = null;
(function find(n) {
  if (block) return;
  const list = n.type === "BlockStatement" || n.type === "Program" ? n.body : n.type === "SwitchCase" ? n.consequent : null;
  if (list) {
    const i = list.findIndex((s) => s.loc.start.line === startLine);
    if (i >= 0) {
      let j = i;
      while (j < list.length && list[j].loc.end.line < endLine) j++;
      if (j < list.length && list[j].loc.end.line === endLine) {
        block = n;
        run = list.slice(i, j + 1);
        return;
      }
    }
  }
  for (const k in n) {
    const v = n[k];
    const kids = Array.isArray(v) ? v : v && typeof v.type === "string" ? [v] : [];
    for (const c of kids) if (c && typeof c.type === "string") find(c);
  }
})(ast);
if (!block) fail(`no sibling statements span exactly lines ${startLine}-${endLine}`);
// Guarded-return form: one `if (test) { …; return; }` (no else, only `return;`) — the test stays, the body moves:
//   if (test) { helper(ctx); return; }
let guarded = null;
if (run.length === 1 && run[0].type === "IfStatement" && !run[0].alternate && run[0].consequent.type === "BlockStatement") {
  const body = run[0].consequent.body,
    last = body[body.length - 1];
  if (last && last.type === "ReturnStatement" && !last.argument) {
    guarded = run[0];
    run = body.slice(0, -1);
  }
}
if (!run.length) fail("empty run");
const R = [run[0].range[0], run[run.length - 1].range[1]];
let F = block;
while (F && !isFn(F)) F = parent.get(F);
if (!F) fail("run is not inside a function");
const RUN_FN = F;
// --levels k: place the helper k function levels further out; locals of every level in between become inputs
const levelsArg = process.argv.indexOf("--levels");
for (let k = levelsArg > 0 ? +process.argv[levelsArg + 1] : 0; k > 0; k--) {
  let up = parent.get(F);
  while (up && !isFn(up)) up = parent.get(up);
  if (!up) fail("not enough enclosing functions for --levels");
  F = up;
}
const fnAsync = !!RUN_FN.async;

// 2. control flow / this / arguments inside the run
let usesAwait = false;
// inFn: inside any nested function (return/break/await belong to it); inPlainFn: inside a non-arrow one (this/arguments too)
(function check(n, inLoop, inSwitch, inFn, inPlainFn) {
  if (!inFn) {
    if (n.type === "ReturnStatement" && !(guarded && !n.argument)) fail(`return at line ${n.loc.start.line}`);
    if (n.type === "YieldExpression") fail(`yield at line ${n.loc.start.line}`);
    if (n.type === "AwaitExpression") usesAwait = true;
    if (n.type === "BreakStatement" || n.type === "ContinueStatement") {
      if (n.label) fail(`labelled ${n.type} at line ${n.loc.start.line}`);
      if (n.type === "ContinueStatement" ? !inLoop : !(inLoop || inSwitch)) fail(`${n.type} leaves the run at line ${n.loc.start.line}`);
    }
  }
  if (!inPlainFn) {
    if (n.type === "ThisExpression") fail(`this at line ${n.loc.start.line}`);
    if (n.type === "Identifier" && n.name === "arguments") fail(`arguments at line ${n.loc.start.line}`);
  }
  const fnHere = isFn(n),
    loop = /^(For|ForIn|ForOf|While|DoWhile)Statement$/.test(n.type);
  for (const k in n) {
    const v = n[k];
    const kids = Array.isArray(v) ? v : v && typeof v.type === "string" ? [v] : [];
    for (const c of kids)
      if (c && typeof c.type === "string") {
        if (fnHere) check(c, false, false, true, inPlainFn || n.type !== "ArrowFunctionExpression");
        else check(c, inLoop || loop, inSwitch || n.type === "SwitchStatement", inFn, inPlainFn);
      }
  }
})({ type: "RunRoot", body: run }, false, false, false, false);
if (usesAwait && !fnAsync) fail("await outside an async function?");

// 3. scopes: locals of F (F's scopes and blocks between F and the run) vs. names declared by the run
const fScopes = sm.scopes.filter(
  (sc) => within(sc.block.range, F) && !within(sc.block.range, { range: R }) && sc.block.range[0] <= R[0] && sc.block.range[1] >= R[1],
);
const fScopeSet = new Set(fScopes);
const inputs = new Set(),
  inouts = new Set(),
  outputs = [],
  outKinds = new Set();
const nestedFnRanges = [];
(function nf(n) {
  if (isFn(n)) {
    nestedFnRanges.push(n.range);
    return;
  }
  for (const k in n) {
    const v = n[k];
    const kids = Array.isArray(v) ? v : v && typeof v.type === "string" ? [v] : [];
    for (const c of kids) if (c && typeof c.type === "string") nf(c);
  }
})({ type: "RunRoot", body: run });
const inNestedFn = (r) => nestedFnRanges.some((x) => r[0] >= x[0] && r[1] <= x[1]);

for (const sc of fScopes)
  for (const v of sc.variables) {
    if (v.name === "arguments") continue;
    const def = v.defs[0];
    const declaredInRun = v.defs.some((d) => within(d.name.range, { range: R }));
    const refsIn = v.references.filter((r) => within(r.identifier.range, { range: R }));
    const refsOut = v.references.filter((r) => !within(r.identifier.range, { range: R }));
    if (declaredInRun) {
      if (v.defs.some((d) => !within(d.name.range, { range: R }))) fail(`${v.name} is declared both inside and outside the run`);
      if (!refsOut.length) continue;
      if (refsOut.some((r) => r.identifier.range[0] < R[0])) fail(`${v.name} (declared in the run) is used before it`);
      const kind = def.type === "FunctionName" ? "function" : def.parent && def.parent.kind;
      if (sc !== fScopes.find((s) => s.block === block) && kind !== "var" && !(sc.block === F)) {
        // let/const declared in the run live in the run's own block scope
      }
      const reassignedLater = refsOut.some((r) => r.isWrite());
      if (reassignedLater && refsIn.some((r) => inNestedFn(r.identifier.range)))
        fail(`${v.name} is captured by a closure in the run and reassigned after it`);
      outputs.push(v.name);
      outKinds.add(
        kind === "const" ? (reassignedLater ? "let" : "const") : kind === "function" ? (reassignedLater ? "let" : "const") : kind,
      );
      continue;
    }
    if (!refsIn.length) continue;
    if (refsIn.some((r) => r.isWrite())) {
      // in-out: allowed only when no closure anywhere references the variable (a copy cannot go stale unseen)
      const declFnScope = sc.variableScope;
      const inClosure = v.references.some((r) => r.from.variableScope !== declFnScope);
      const constLike = def && def.parent && def.parent.kind === "const";
      if (inClosure || constLike || def.type === "FunctionName" || def.type === "ClassName")
        fail(`the run assigns outer local ${v.name} (line ${refsIn.find((r) => r.isWrite()).identifier.loc.start.line})`);
      if (def.type !== "Parameter" && def.name.range[0] > R[0]) fail(`${v.name} is declared after the run (TDZ)`);
      inouts.add(v.name);
      continue;
    }
    if (v.references.some((r) => r.isWrite() && !r.init && r.from.variableScope !== sc.variableScope))
      fail(`${v.name} is reassigned from a closure; a context copy could go stale`);
    const writtenElsewhere = refsOut.some((r) => r.isWrite() && !r.init);
    if (writtenElsewhere && refsIn.some((r) => inNestedFn(r.identifier.range)))
      fail(`closure in the run captures ${v.name}, which is reassigned elsewhere`);
    // let/const/class declared after the run would be in its temporal dead zone when the context object is built
    if (def && def.type !== "FunctionName" && def.type !== "Parameter" && def.name.range[0] > R[0])
      fail(`${v.name} is declared after the run (TDZ)`);
    inputs.add(v.name);
  }
// P149 CLEAN-6: a helper that needs many of the caller's locals is not a concept, it is a data clump. Refuse unless the
// interface stays small (≤ 5 values, inputs + in-outs) — pick a different run that forms one nameable idea instead.
if (inputs.size + inouts.size > 5 && !process.argv.includes("--allow-wide"))
  fail(
    `helper would need ${inputs.size + inouts.size} caller locals (${[...inputs, ...inouts].join(", ")}); max 5 — split by concept, not by line count`,
  );
// names declared by the run but bound in scopes created inside the run are private to it (fine).
if (outKinds.has("var") && outKinds.size > 1) fail("mixed var and let/const outputs");
const declKw = outKinds.has("var") ? "var" : [...outKinds].some((k) => k === "let") ? "let" : "const";

// 4. emit
const ins = [...inputs].sort(),
  ios = [...inouts].sort(),
  outs = outputs;
let anchor = F;
while (parent.get(anchor) && !/^(BlockStatement|Program|StaticBlock)$/.test(parent.get(anchor).type)) anchor = parent.get(anchor);
if (anchor.range[0] > R[0]) fail("anchor after run");
const lineStart = (pos) => src.lastIndexOf("\n", pos - 1) + 1;
const anchorIndent = src.slice(lineStart(anchor.range[0]), anchor.range[0]);
const runIndent = src.slice(lineStart(R[0]), R[0]);
const bodyText = src.slice(lineStart(R[0]), R[1]);
const fname = path.basename(file);
const asyncKw = usesAwait ? "async " : "";
// Re-indent the moved lines, except lines that start inside a template literal (their whitespace is data).
const tplRanges = [];
(function tw(n) {
  if (n.type === "TemplateLiteral") tplRanges.push(n.range);
  for (const k in n) {
    const v = n[k];
    const kids = Array.isArray(v) ? v : v && typeof v.type === "string" ? [v] : [];
    for (const c of kids) if (c && typeof c.type === "string") tw(c);
  }
})(ast);
const inTemplate = (pos) => tplRanges.some(([a, b]) => pos > a && pos < b);
function reindent(text, base) {
  let pos = base;
  return text
    .split("\n")
    .map((l) => {
      const at = pos;
      pos += l.length + 1;
      if (inTemplate(at)) return l;
      return l.startsWith(runIndent) ? anchorIndent + "  " + l.slice(runIndent.length) : l;
    })
    .join("\n");
}
const helperText =
  `${anchorIndent}// Split out of a long function in ${fname} (P148 CLEAN-3b); behaviour unchanged.\n` +
  `${anchorIndent}${asyncKw}function ${helper}(ctx) {\n` +
  (ins.length ? `${anchorIndent}  const { ${ins.join(", ")} } = ctx;\n` : "") +
  (ios.length ? `${anchorIndent}  let { ${ios.join(", ")} } = ctx;\n` : "") +
  reindent(bodyText, lineStart(R[0])) +
  "\n" +
  (outs.length || ios.length ? `${anchorIndent}  return { ${[...ios, ...outs].join(", ")} };\n` : "") +
  `${anchorIndent}}\n\n`;
const call = `${usesAwait ? "await " : ""}${helper}({ ${[...ins, ...ios].sort().join(", ")} })`;
let repl;
if (!ios.length) repl = outs.length ? `${declKw} { ${outs.join(", ")} } = ${call};` : `${call};`;
else {
  const r = helper + "Result";
  if (new RegExp("\\b" + r + "\\b").test(src)) fail(`name ${r} already used`);
  repl =
    `const ${r} = ${call};\n` +
    ios.map((n) => `${runIndent}${n} = ${r}.${n};`).join("\n") +
    (outs.length ? `\n${runIndent}${declKw} { ${outs.join(", ")} } = ${r};` : "");
}
if (new RegExp("\\b" + helper + "\\b").test(src)) fail(`name ${helper} already used in ${fname}`);
if (guarded && (outs.length || ios.length)) fail("guarded-return form cannot have outputs");
const lastRet = guarded ? guarded.consequent.body[guarded.consequent.body.length - 1] : null;
const out = guarded
  ? src.slice(0, lineStart(anchor.range[0])) +
    helperText +
    src.slice(lineStart(anchor.range[0]), R[0]) +
    repl +
    "\n" +
    runIndent +
    src.slice(lastRet.range[0])
  : src.slice(0, lineStart(anchor.range[0])) + helperText + src.slice(lineStart(anchor.range[0]), R[0]) + repl + src.slice(R[1]);
console.log(
  `${helper}: ${run.length} statements, lines ${startLine}-${endLine}; in [${ins.join(", ")}] inout [${ios.join(", ")}] out [${outs.join(", ")}] ${declKw}`,
);
if (!dry) fs.writeFileSync(file, out);
