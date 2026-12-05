// SimIDE ES module (P148 CLEAN-4b): scenario runner, generic scenarios and firmware drafts (pure)
// Pure core moved verbatim from src/04c_scenario_runner.js (block @@SIMIDE_SCENARIO_BEGIN/_END). Linked into src/00b_esm_modules.gen.js by
// tools/build_esm_modules.py; src/04c_scenario_runner.js publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.


function stripComments(code) {
  return String(code || "").replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, m => " ".repeat(m.length));
}
function lineAt(text, idx) { return text.slice(0, idx).split("\n").length; }
// Index of the closing quote of a string literal that opens at i (escapes skipped).
function skipQuoted(src, i) {
  const q = src[i];
  i++;
  while (i < src.length && src[i] !== q) { if (src[i] === "\\") i++; i++; }
  return i;
}
function matchBrace(src, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return i; }
    else if (ch === '"' || ch === "'") i = skipQuoted(src, i);
  }
  return src.length - 1;
}

// ------------------------------------------------------------------ firmware state machines
// Enums with at least two values: [{ name, states }].
function findEnums(src) {
  const enums = [];
  const enumRe = /\benum\s+(?:class\s+|struct\s+)?([A-Za-z_]\w*)\s*(?::\s*[\w\s]+?)?\s*\{([^}]*)\}/g;
  let m;
  while ((m = enumRe.exec(src))) {
    const states = m[2].split(",").map(x => x.split("=")[0].trim()).filter(x => /^[A-Za-z_]\w*$/.test(x));
    if (states.length >= 2) enums.push({ name: m[1], states });
  }
  return enums;
}
// Bodies of every function whose header matches re (the match ends at the opening brace): [{ match, body }].
function functionBodies(src, re) {
  const out = [];
  let f;
  while ((f = re.exec(src))) {
    const open = f.index + f[0].length - 1;
    out.push({ match: f, body: src.slice(open, matchBrace(src, open)) });
  }
  return out;
}
// Name functions: const char* overrideStateName(OverrideState s) { switch (s) { case OS_X: return "X"; } }
// -> published name "X" is an alias of the enum value OS_X (models / dashboards use the published names).
function stateAliases(src, en) {
  const aliases = {};
  const fnRe = new RegExp(`\\b(?:const\\s+)?(?:char\\s*\\*|String|__FlashStringHelper\\s*\\*)\\s*[A-Za-z_]\\w*\\s*\\(\\s*(?:const\\s+)?${en.name}\\s*&?\\s+([A-Za-z_]\\w*)\\s*\\)\\s*\\{`, "g");
  functionBodies(src, fnRe).forEach(({ body }) => {
    const caseRe = new RegExp(`case\\s+(?:${en.name}::)?(${en.states.join("|")})\\s*:\\s*return\\s+(?:F\\(\\s*)?"([^"]*)"`, "g");
    let c;
    while ((c = caseRe.exec(body))) if (c[2] && !Object.prototype.hasOwnProperty.call(aliases, c[2])) aliases[c[2]] = c[1];
  });
  return aliases;
}
// Setter functions: void enterState(EnumName s, ...) { ... variable = s; }
function stateSetters(src, en, variable) {
  const setterRe = new RegExp(`\\b(?:static\\s+)?(?:inline\\s+)?(?:void|bool|int)\\s+([A-Za-z_]\\w*)\\s*\\(\\s*(?:const\\s+)?${en.name}\\s*&?\\s+([A-Za-z_]\\w*)[^)]*\\)\\s*\\{`, "g");
  return functionBodies(src, setterRe).filter(({ match, body }) => new RegExp(`\\b${variable}\\s*=\\s*${match[2]}\\b`).test(body)).map(({ match }) => match[1]);
}
// Unique edges (from, to) with the source line of their first assignment.
function createEdgeSet(src) {
  const edges = [];
  return { edges, add(from, to, idx) { if (!edges.some(e => e.from === from && e.to === to)) edges.push({ from, to, line: lineAt(src, idx) }); } };
}
// case / default labels of a switch body; consecutive labels without statements share the next segment.
function caseLabels(body, stateRef) {
  const labelRe = new RegExp(`\\bcase\\s+${stateRef}\\s*:|\\bdefault\\s*:`, "g");
  const labels = [];
  let lm;
  while ((lm = labelRe.exec(body))) labels.push({ idx: lm.index, end: labelRe.lastIndex, state: lm[1] || "*" });
  return labels;
}
function fallThroughStates(body, labels, i) {
  const from = [labels[i].state];
  for (let j = i - 1; j >= 0; j--) {
    if (body.slice(labels[j].end, labels[j + 1].idx).trim() !== "") break;
    from.push(labels[j].state);
  }
  return from;
}
// Edges from assignments inside switch (variable) { case X: … variable = Y; }. Returns the switch ranges.
function addSwitchEdges(src, variable, stateRef, assignRe, edgeSet) {
  const ranges = [];
  const switchRe = new RegExp(`switch\\s*\\(\\s*${variable}\\s*\\)\\s*\\{`, "g");
  let sm;
  while ((sm = switchRe.exec(src))) {
    const open = sm.index + sm[0].length - 1;
    const close = matchBrace(src, open);
    ranges.push([open, close]);
    const body = src.slice(open + 1, close);
    const labels = caseLabels(body, stateRef);
    labels.forEach((lab, i) => {
      const seg = body.slice(lab.end, i + 1 < labels.length ? labels[i + 1].idx : body.length);
      const from = fallThroughStates(body, labels, i);
      let am;
      const ar = new RegExp(assignRe.source, "g");
      while ((am = ar.exec(seg))) from.forEach(f => edgeSet.add(f, am[1], open + 1 + lab.end + am.index));
    });
  }
  return ranges;
}
// Assignments outside every switch on the variable come from anywhere ("*"); the declaration's initial value is skipped.
function addFreeEdges(src, assignRe, ranges, decl, edgeSet) {
  let am;
  const ar = new RegExp(assignRe.source, "g");
  while ((am = ar.exec(src))) {
    const at = am.index;
    if (ranges.some(([a, b]) => at > a && at < b)) continue;
    if (at >= decl.index && at < decl.index + decl[0].length) continue;
    edgeSet.add("*", am[1], at);
  }
}
// One state variable (declaration match decl) of enum en -> machine, or null when nothing assigns or switches on it.
function machineOf(src, en, decl, aliases) {
  const variable = decl[1];
  const stateRef = `(?:${en.name}::)?(${en.states.join("|")})\\b`;
  const setters = stateSetters(src, en, variable);
  const assignRe = new RegExp(`(?:\\b${variable}\\s*=\\s*(?!=)` + (setters.length ? `|\\b(?:${setters.join("|")})\\s*\\(\\s*` : "") + `)${stateRef}`, "g");
  const edgeSet = createEdgeSet(src);
  const ranges = addSwitchEdges(src, variable, stateRef, assignRe, edgeSet);
  addFreeEdges(src, assignRe, ranges, decl, edgeSet);
  if (!edgeSet.edges.length && !ranges.length) return null;
  return { enumName: en.name, variable, states: en.states.slice(), initial: decl[2] || en.states[0], edges: edgeSet.edges, switches: ranges.length, setters, aliases };
}
// [{ enumName, variable, states, initial, edges: [{ from ("*" = anywhere), to, line }] }]
export function extractStateMachines(code) {
  const src = stripComments(code);
  const machines = [];
  findEnums(src).forEach(en => {
    const aliases = stateAliases(src, en);
    const varRe = new RegExp(`(?:^|[;{}\\s])(?:static\\s+|volatile\\s+)*${en.name}\\s+([A-Za-z_]\\w*)\\s*(?:=\\s*(?:${en.name}::)?([A-Za-z_]\\w*))?\\s*[;,)]`, "g");
    let vm;
    const seen = new Set();
    while ((vm = varRe.exec(src))) {
      if (seen.has(vm[1]) || en.states.indexOf(vm[1]) !== -1) continue;
      seen.add(vm[1]);
      const mc = machineOf(src, en, vm, aliases);
      if (mc) machines.push(mc);
    }
  });
  return machines;
}

function transitionsOf(trace, key) {
  const lane = trace && typeof trace.lane === "function" ? trace.lane(key) : null;
  if (!lane) return [];
  const out = [];
  for (let i = 1; i < lane.points.length; i++) out.push({ t: lane.points[i][0], from: lane.points[i - 1][1], to: lane.points[i][1] });
  return out;
}
// Shared enum prefix (OS_NORMAL, OS_TRY_A …): the model may store the bare name (NORMAL).
function sharedEnumPrefix(states) {
  const m = states.map(s => (s.match(/^([A-Z0-9]+_)/) || [])[1] || "");
  return m.every(x => x && x === m[0]) ? m[0] : "";
}
// Recorded value -> enum value: exact, published alias, or prefix + bare name; otherwise unchanged.
function stateNormalizer(known, aliases, prefix) {
  return v => {
    const s = String(v);
    if (known.has(s)) return s;
    if (Object.prototype.hasOwnProperty.call(aliases, s)) return aliases[s];
    return prefix && known.has(prefix + s) ? prefix + s : s;
  };
}
function transitionReason(from, to, known, enumName) {
  if (!known.has(to)) return `'${to}' is not a ${enumName} value`;
  if (!known.has(from)) return `'${from}' is not a ${enumName} value`;
  return `firmware has no ${from} → ${to} assignment`;
}
function checkMachine(mc, trace, key) {
  const lane = trace.lane(key);
  const known = new Set(mc.states);
  const aliases = mc.aliases || {};
  const norm = stateNormalizer(known, aliases, sharedEnumPrefix(mc.states));
  const unknownValues = Array.from(new Set(lane.points.map(p => norm(p[1])).filter(v => !known.has(v))));
  const observed = transitionsOf(trace, key).map(tr => {
    const from = norm(tr.from), to = norm(tr.to);
    const allowed = mc.edges.some(e => (e.from === from || e.from === "*") && e.to === to);
    return { t: tr.t, from, to, allowed, reason: allowed ? "" : transitionReason(from, to, known, mc.enumName) };
  });
  return { variable: mc.variable, enumName: mc.enumName, lane: key, states: mc.states, edges: mc.edges, aliases, observed, unknownValues,
    ok: observed.every(o => o.allowed) && unknownValues.length === 0 };
}
// laneFor(variable) -> trace key or null (e.g. "state_a" -> "mega1.state_a")
export function compareTransitions(machines, trace, laneFor) {
  const out = [];
  (machines || []).forEach(mc => {
    const key = laneFor ? laneFor(mc.variable) : null;
    if (key && trace.lane(key)) out.push(checkMachine(mc, trace, key));
  });
  return out;
}

// ------------------------------------------------------------------ scenarios
const ACTIONS = ["cut", "restore", "set", "state", "sim", "serial"];
const WHEN = ["eventually", "always", "never", "end"];
// First problem of one step, or null.
function stepError(st, i, d) {
  if (!st || ACTIONS.indexOf(st.action) === -1) return `steps[${i}].action must be one of ${ACTIONS.join(", ")}`;
  if (!(Number(st.at) >= 0 && Number(st.at) <= d)) return `steps[${i}].at must be within 0..duration`;
  if ((st.action === "cut" || st.action === "restore") && !st.conductor) return `steps[${i}].conductor is required`;
  if (st.action === "set" && (!st.part || !st.attr)) return `steps[${i}] needs part and attr`;
  if (st.action === "state" && !/^(mega1|mega2)\.[A-Za-z_]\w*$/.test(String(st.path || ""))) return `steps[${i}].path must look like mega1.<field>`;
  if (st.action === "serial" && !st.command) return `steps[${i}].command is required`;
  return null;
}
// Problems of one expectation (generic checks need nothing else).
function expectErrors(e, i) {
  if (!e || typeof e !== "object") return [`expect[${i}] is not an object`];
  if (e.generic) return [];
  const errs = [];
  if (e.when && WHEN.indexOf(e.when) === -1) errs.push(`expect[${i}].when must be one of ${WHEN.join(", ")}`);
  if (!Array.isArray(e.within) || e.within.length !== 2) errs.push(`expect[${i}].within must be [from, to]`);
  if (!e.lane && !e.all && !e.any && !e.serial && !e.transition) errs.push(`expect[${i}] needs lane, all, any, serial or transition`);
  return errs;
}
export function validateScenario(s) {
  if (!s || typeof s !== "object") return ["scenario is not an object"];
  const errs = [];
  if (!s.id || !/^[A-Za-z0-9_.-]{1,80}$/.test(String(s.id))) errs.push("id: 1-80 characters A-Z a-z 0-9 _ . -");
  if (!s.name) errs.push("name is required");
  const d = Number(s.duration);
  if (!(d >= 1 && d <= 3600)) errs.push("duration must be 1..3600 s");
  (s.steps || []).forEach((st, i) => { const e = stepError(st, i, d); if (e) errs.push(e); });
  (s.expect || []).forEach((e, i) => errs.push(...expectErrors(e, i)));
  return errs;
}

// Comparison operators of a condition: (value, reference, numbers?) -> boolean.
const COMPARE = {
  eq: (v, ref, n) => n.numeric ? n.nv === n.nr : String(v) === String(ref),
  ne: (v, ref, n) => n.numeric ? n.nv !== n.nr : String(v) !== String(ref),
  gt: (v, ref, n) => n.numeric && n.nv > n.nr,
  ge: (v, ref, n) => n.numeric && n.nv >= n.nr,
  lt: (v, ref, n) => n.numeric && n.nv < n.nr,
  le: (v, ref, n) => n.numeric && n.nv <= n.nr,
  in: (v, ref) => Array.isArray(ref) && ref.map(String).indexOf(String(v)) !== -1
};
function cmp(v, op, ref) {
  if (v === undefined || v === null) return op === "ne" ? ref !== undefined : false;
  const f = Object.prototype.hasOwnProperty.call(COMPARE, op || "eq") ? COMPARE[op || "eq"] : null;
  if (!f) return false;
  const nv = Number(v), nr = Number(ref);
  return f(v, ref, { nv, nr, numeric: Number.isFinite(nv) && Number.isFinite(nr) && v !== "" && ref !== "" });
}
function valueAt(trace, key, t) {
  const lane = trace.lane(key);
  if (!lane) return undefined;
  let v;
  for (const [pt, pv] of lane.points) { if (pt <= t) v = pv; else break; }
  return v;
}
function condAt(trace, c, t, resolve) {
  if (c.all) return c.all.every(x => condAt(trace, x, t, resolve));
  if (c.any) return c.any.some(x => condAt(trace, x, t, resolve));
  const key = resolve ? resolve(c.lane) : c.lane;
  return cmp(valueAt(trace, key, t), c.op || "eq", c.value);
}
function describe(c) {
  if (c.all) return c.all.map(describe).join(" AND ");
  if (c.any) return c.any.map(describe).join(" OR ");
  return `${c.lane} ${c.op || "eq"} ${JSON.stringify(c.value)}`;
}
function firstActionAt(s) {
  const ats = (s.steps || []).filter(st => st && st.action !== "sim" && !(st.action === "state" && Number(st.at) === 0) && !(st.action === "set" && Number(st.at) === 0)).map(st => Number(st.at));
  return ats.length ? Math.min.apply(null, ats) : 0;
}
// Outputs that already toggle at least twice before the first fault are periodic (blinkers, PWM): ignored.
function periodicOutputs(trace, outputKeys, fault) {
  const toggles = (key, a, b) => transitionsOf(trace, key).filter(tr => tr.t > a && tr.t <= b).length;
  return new Set(outputKeys.filter(k => fault > 0 && toggles(k, 0, fault) >= 2));
}
function evalNoErrors(r, ev) {
  r.text = r.text || "No runtime error during the scenario";
  r.pass = ev.errors.length === 0;
  r.detail = r.pass ? "" : ev.errors.slice(0, 3).map(x => String(x.message || x)).join(" | ");
}
// Does any window of win seconds hold more than max toggles?
function chatters(ts, win, max) {
  for (let a = 0; a < ts.length; a++) {
    let n = 0;
    for (let b = a; b < ts.length && ts[b] - ts[a] < win; b++) n++;
    if (n > max) return true;
  }
  return false;
}
function evalNoChatter(e, r, ev) {
  const win = Number(e.window) || 10, max = Number(e.maxToggles) || 6;
  r.text = r.text || `No output toggles more than ${max}× in ${win} s`;
  const bad = ev.steadyOutputs.filter(k => chatters(transitionsOf(ev.trace, k).map(tr => tr.t), win, max)).map(k => ev.trace.lane(k).label);
  r.pass = bad.length === 0;
  r.detail = bad.length ? "chattering: " + bad.slice(0, 5).join(", ") : (ev.periodic.size ? `${ev.periodic.size} periodic output(s) ignored` : "");
}
function evalRecovers(e, r, ev) {
  const after = Number(e.after) || ev.dur, within = Number(e.within) || 10;
  const tEnd = Math.min(ev.dur, after + within);
  r.text = r.text || `Outputs return to their pre-fault state within ${within} s after restore`;
  const diff = ev.steadyOutputs.filter(k => String(valueAt(ev.trace, k, Math.max(0, ev.fault))) !== String(valueAt(ev.trace, k, tEnd)));
  r.pass = diff.length === 0;
  r.detail = diff.length ? "still different: " + diff.slice(0, 5).map(k => ev.trace.lane(k).label).join(", ") + " (may be an intentional latch)" : "";
}
const safeRegExp = (src) => { try { return new RegExp(src, "i"); } catch (err) { return null; } };
// win: { a, b, when }
function evalSerial(e, r, ev, win) {
  const re = safeRegExp(e.serial);
  const hit = re ? ev.trace.serial.find(l => l.t >= win.a && l.t <= win.b && re.test(`${l.tag} ${l.text}`)) : null;
  r.text = r.text || `Serial line matching /${e.serial}/ in ${win.a}–${win.b} s`;
  r.pass = win.when === "never" ? !hit : !!hit;
  r.at = hit ? hit.t : null;
  r.detail = hit ? `t=${hit.t}s: ${hit.text.slice(0, 120)}` : (re ? "" : "invalid regular expression");
}
function evalTransition(e, r, ev, win) {
  const tr0 = e.transition;
  const key = ev.resolve(tr0.lane);
  const matches = tr => tr.t >= win.a && tr.t <= win.b && (tr0.from === undefined || String(tr.from) === String(tr0.from)) && String(tr.to) === String(tr0.to);
  const hit = transitionsOf(ev.trace, key).find(matches);
  r.text = r.text || `${tr0.lane}: ${tr0.from !== undefined ? tr0.from : "*"} → ${tr0.to} in ${win.a}–${win.b} s`;
  r.pass = win.when === "never" ? !hit : !!hit;
  r.at = hit ? hit.t : null;
  r.detail = hit ? `t=${hit.t}s` : `observed: ${transitionsOf(ev.trace, key).slice(0, 6).map(tr => `${tr.t}s ${tr.from}→${tr.to}`).join(", ") || "none"}`;
}
// Sample times a, a+step, … b (rounded to ms).
function sampleTimes(a, b, step) {
  const times = [];
  for (let t = Math.max(0, a); t <= b + 1e-9; t += step) times.push(Math.round(t * 1000) / 1000);
  return times;
}
// when: end (holds at b) / always / never / eventually over the sample times -> { pass, at }.
function temporalResult(when, times, b, holds) {
  if (when === "end") return { pass: holds(b), at: b };
  if (when === "always") { const bad = times.find(t => !holds(t)); return { pass: bad === undefined, at: bad === undefined ? null : bad }; }
  const hit = times.find(t => holds(t));
  if (when === "never") return { pass: hit === undefined, at: hit === undefined ? null : hit };
  return { pass: hit !== undefined, at: hit === undefined ? null : hit };
}
function conditionFailDetail(e, r, ev, b) {
  const k = e.lane ? ev.resolve(e.lane) : null;
  if (!k) return `failed at t=${r.at}s`;
  const t = r.at !== null ? r.at : b;
  return `${e.lane} was ${JSON.stringify(valueAt(ev.trace, k, t))} at t=${t}s` + (ev.trace.lane(k) ? "" : " (lane not recorded)");
}
function evalCondition(e, r, ev, win) {
  r.text = r.text || `${win.when} ${describe(e)} in ${win.a}–${win.b} s`;
  const res = temporalResult(win.when, sampleTimes(win.a, win.b, ev.step), win.b, t => condAt(ev.trace, e, t, ev.resolve));
  r.pass = res.pass; r.at = res.at;
  if (!r.pass) r.detail = conditionFailDetail(e, r, ev, win.b);
  else if (r.at !== null) r.detail = `t=${r.at}s`;
}
const GENERIC_EVALUATORS = { noErrors: (e, r, ev) => evalNoErrors(r, ev), noChatter: evalNoChatter, recovers: evalRecovers };
// One expectation -> result { id, text, severity, pass, detail, at }.
function evaluateExpectation(e, i, ev) {
  const r = { id: e.id || `e${i + 1}`, text: e.text || "", severity: e.severity === "warning" ? "warning" : "error", pass: false, detail: "", at: null };
  const generic = Object.prototype.hasOwnProperty.call(GENERIC_EVALUATORS, e.generic) ? GENERIC_EVALUATORS[e.generic] : null;
  if (generic) { generic(e, r, ev); return r; }
  const [a, b] = (e.within || [0, ev.dur]).map(Number);
  const win = { a, b, when: e.when || "eventually" };
  if (e.serial) evalSerial(e, r, ev, win);
  else if (e.transition) evalTransition(e, r, ev, win);
  else evalCondition(e, r, ev, win);
  return r;
}
// ctx: { errors: [], step: 1, resolve(laneName) -> key, outputKeys: [] }
export function evaluateScenario(s, trace, ctx) {
  const c = ctx || {};
  const fault = firstActionAt(s);
  const outputKeys = (c.outputKeys || trace.keys().filter(k => k.startsWith("pin:")));
  const periodic = periodicOutputs(trace, outputKeys, fault);
  // Read-only view of the run shared by every expectation.
  const ev = { trace, dur: Number(s.duration) || trace.t, fault, periodic, steadyOutputs: outputKeys.filter(k => !periodic.has(k)),
    step: c.step || 1, resolve: c.resolve || (x => x), errors: c.errors || [] };
  const results = (s.expect || []).map((e, i) => evaluateExpectation(e, i, ev));
  const failed = results.filter(r => !r.pass && r.severity === "error");
  const warned = results.filter(r => !r.pass && r.severity === "warning");
  return { pass: failed.length === 0, failed: failed.length, warnings: warned.length, results };
}

// ------------------------------------------------------------------ golden trace
export function goldenFromTrace(trace, keys) {
  const lanes = {};
  (keys || []).forEach(k => { const l = trace.lane(k); if (l) lanes[k] = l.points.map(p => [p[0], p[1]]); });
  return { lanes };
}
const pointValueAt = (points, t) => { let v; for (const [pt, pv] of points) { if (pt <= t) v = pv; else break; } return v; };
// A mismatch at t is forgiven when either side shows the other's value within ±tol seconds.
function nearMatch(gv, tv, t, tol) {
  const exp = gv(t), got = tv(t);
  for (let d = -tol; d <= tol; d++) if (String(gv(t + d)) === String(got) || String(tv(t + d)) === String(exp)) return true;
  return false;
}
// First whole second where one lane differs from its golden copy (beyond the tolerance), or null.
function firstLaneDiff(k, points, trace, o) {
  const gv = t => pointValueAt(points, t), tv = t => valueAt(trace, k, t);
  for (let t = 0; t <= o.dur; t++) {
    const exp = gv(t), got = tv(t);
    if (String(exp) !== String(got) && !nearMatch(gv, tv, t, o.tol)) return { lane: k, t, expected: exp, got };
  }
  return null;
}
export function compareGolden(golden, trace, opts) {
  const o = opts || {};
  const limits = { tol: Number(o.toleranceS) >= 0 ? Number(o.toleranceS) : 1, dur: Number(o.duration) || trace.t };
  const diffs = [];
  Object.keys((golden && golden.lanes) || {}).forEach(k => { const d = firstLaneDiff(k, golden.lanes[k], trace, limits); if (d) diffs.push(d); });
  return { match: diffs.length === 0, diffs };
}

// ------------------------------------------------------------------ generated scenarios
// info: { target, inputs: [{ symbol, pin, conductors }], sensors: [{ tag, title, conductors }],
//         links: [{ name, conductors }], supplies: [{ tag, title, conductors }] }   conductors: [{ id } | { from, to }]
export function generateGenericScenarios(info) {
  const i = info || {};
  const target = i.target || "mega1";
  const out = [];
  const mk = (kind, key, name, conductors) => {
    if (!conductors || !conductors.length) return;
    const steps = [];
    conductors.slice(0, 8).forEach(c => { steps.push({ at: 5, action: "cut", conductor: c }); steps.push({ at: 20, action: "restore", conductor: c }); });
    out.push({
      id: `generic_${kind}_${String(key).replace(/[^A-Za-z0-9_.-]+/g, "_")}`.slice(0, 80), name, tier: "generic", target, duration: 35, steps,
      expect: [
        { generic: "noErrors" },
        { generic: "noChatter", window: 10, maxToggles: 6 },
        { generic: "recovers", after: 20, within: 10, severity: "warning" }
      ]
    });
  };
  (i.inputs || []).slice(0, 12).forEach(x => mk("input", x.symbol || x.pin, `Open input ${x.symbol || ""} (pin ${x.pin})`.replace("  ", " "), x.conductors));
  (i.sensors || []).slice(0, 8).forEach(x => mk("sensor", x.tag, `Sensor ${x.tag} disconnected${x.title ? " — " + x.title : ""}`, x.conductors));
  (i.links || []).slice(0, 4).forEach(x => mk("link", x.name, `Link ${x.name} lost`, x.conductors));
  (i.supplies || []).slice(0, 4).forEach(x => mk("supply", x.tag, `Supply ${x.tag} lost${x.title ? " — " + x.title : ""}`, x.conductors));
  return out;
}
// Drafts from the firmware: one per state machine that the model exposes, with the firmware constants
// (timeouts, thresholds) listed as notes. They need a human review before they become "approved".
export function draftScenarios(code, target, modelKeys) {
  const keys = modelKeys instanceof Set ? modelKeys : new Set(modelKeys || []);
  const src = stripComments(code);
  const consts = [];
  src.replace(/#define\s+([A-Z][A-Z0-9_]*(?:TIMEOUT|_MS|_S|DELAY|INTERVAL|THRESHOLD|_TH|MAX|MIN|LIMIT)[A-Z0-9_]*)\s+\(?\s*(-?\d+(?:\.\d+)?)\s*[uUlLfF]*/g, (m, n, v) => { consts.push({ name: n, value: Number(v) }); return m; });
  src.replace(/\bconst\s+(?:unsigned\s+)?(?:long|int|float|double|uint\d+_t|int\d+_t)\s+([A-Z][A-Z0-9_]*(?:TIMEOUT|_MS|_S|DELAY|INTERVAL|THRESHOLD|_TH|MAX|MIN|LIMIT)[A-Z0-9_]*)\s*=\s*(-?\d+(?:\.\d+)?)/g, (m, n, v) => { consts.push({ name: n, value: Number(v) }); return m; });
  const notes = consts.slice(0, 20).map(c => `${c.name} = ${c.value}${/_MS\b|_MS_|TIMEOUT|DELAY|INTERVAL/.test(c.name) && c.value >= 100 ? ` (≈ ${(c.value / 1000).toFixed(c.value % 1000 ? 1 : 0)} s)` : ""}`);
  const drafts = [];
  extractStateMachines(code).forEach(mc => {
    const lane = `${target}.${mc.variable}`;
    const mapped = keys.has(lane);
    drafts.push({
      id: `draft_${target}_${mc.variable}`.slice(0, 80), name: `State machine ${mc.variable} (${mc.enumName})`, tier: "draft", target, duration: 120,
      steps: [],
      expect: [{ generic: "noErrors" }],
      draft: {
        variable: mc.variable, lane: mapped ? lane : null, states: mc.states,
        firmwareTransitions: mc.edges.map(e => `${e.from}→${e.to} (line ${e.line})`),
        notes: (mapped ? [] : [`The behavioural model has no field '${lane}': transitions cannot be compared until the model exposes it.`]).concat(notes),
        todo: "Add the actions that should drive this state machine (e.g. open a conductor) and the expected transitions, then approve."
      }
    });
  });
  return drafts;
}

export const SIMIDE_GLOBALS = Object.freeze({
  simideExtractStateMachines: extractStateMachines,
  simideCompareTransitions: compareTransitions,
  simideValidateScenario: validateScenario,
  simideEvaluateScenario: evaluateScenario,
  simideGoldenFromTrace: goldenFromTrace,
  simideCompareGolden: compareGolden,
  simideGenerateGenericScenarios: generateGenericScenarios,
  simideDraftScenarios: draftScenarios
});
