import "./04b_signal_trace_and_bus_timing.js";
import { simideEsmPublish } from "./00b_esm_core.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { executeSerialCommand, simideModelFirmware, stepFirmwareSimulation, updateHardwareUI } from "./04_json_sync_and_firmware_sim.js";
import { appendSerialLog, getIecDesignatorForPart, showToast, simideNotifySchematicChanged } from "./03_canvas_svg_and_wiring.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideAnalyzerState, simideDownloadTrace, simideRenderBusTiming, simideRenderLogicAnalyzer, simideRenderSerialPlotter, simideSampleTrace, simideTrace } from "./04b_signal_trace_and_bus_timing.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideBuildGenericScenarios, simideLastScenarioResult, simideLoadScenarioLibrary, simideRenderAnalyzerTab, simideRenderScenarioPanel, simideRunScenario, simideScenarioLibrary;
function simideBind__(name, value) {
  switch (name) {
    case "simideBuildGenericScenarios":
      simideBuildGenericScenarios = value;
      break;
    case "simideLastScenarioResult":
      simideLastScenarioResult = value;
      break;
    case "simideLoadScenarioLibrary":
      simideLoadScenarioLibrary = value;
      break;
    case "simideRenderAnalyzerTab":
      simideRenderAnalyzerTab = value;
      break;
    case "simideRenderScenarioPanel":
      simideRenderScenarioPanel = value;
      break;
    case "simideRunScenario":
      simideRunScenario = value;
      break;
    case "simideScenarioLibrary":
      simideScenarioLibrary = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 04c: scenario test runner (fault scenarios vs firmware state transitions)
// ---------------------------------------------------------------------------------------------
// Purpose: run scenarios — timed actions (open / restore a conductor, set a part attribute or model field,
//   send a Serial Monitor command) — against the behavioural model in fast-forward (1 s steps), record a trace
//   (src/04b) and check expectations ("eventually" / "always" / "never" / "end" conditions on lanes, Serial
//   lines, state transitions). Every run also compares the transitions it observed with the state machines
//   found in the firmware (enum + switch/case), and with an approved "golden" trace when the scenario has one.
// Scenario tiers (universal): "generic" = generated from the design + firmware of ANY project (open each
//   input / sensor / link / supply and check no runtime error, no chattering outputs, recovery);
//   "draft" = generated from the firmware (state machines, timeout / threshold constants) for the user to
//   complete; "approved" = reviewed scenarios stored with the project in projects/<node>/scenarios/*.json.
//   Sample-project scenarios live in assets/examples/<example>/scenarios/ (never in core code).
// Layout: @@SIMIDE_SCENARIO_BEGIN / _END is pure (tests_js/test_trace_scenarios.js); browser glue follows.
// Main globals: simideExtractStateMachines, simideCompareTransitions, simideValidateScenario,
//   simideEvaluateScenario, simideGoldenFromTrace, simideCompareGolden, simideGenerateGenericScenarios,
//   simideDraftScenarios (pure); window.simideRunScenario, window.simideScenarioLibrary,
//   window.simideLoadScenarioLibrary, window.simideBuildGenericScenarios, window.simideRenderScenarioPanel,
//   window.simideRenderAnalyzerTab.
// Depends on: src/04b (trace + sampler), src/04 (stepFirmwareSimulation, simState, executeSerialCommand,
//   simideModelFirmware), src/03 / 03f (net graph, getIecDesignatorForPart, simideCollectDesign), src/06 (none).

    // @@SIMIDE_SCENARIO_BEGIN
    simideEsmPublish("scenario_runner"); // pure core: src/modules/scenario_runner.mjs (P148 CLEAN-4b)
    // @@SIMIDE_SCENARIO_END

    // ========================================================================
    // Browser glue: runner, library (project / examples / generic / drafts), Analyzer tab
    // ========================================================================
    (function () {
      if (typeof window === "undefined" || typeof document === "undefined") return;
      const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));

      function rootPage() { return (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic; }
      function allPages() {
        const r = rootPage();
        const pages = r ? [r] : [];
        ((r && r.parts) || []).forEach(p => { if (p && p.sub_schematic && Array.isArray(p.sub_schematic.parts)) pages.push(p.sub_schematic); });
        return pages;
      }
      function findPart(id) {
        for (const pg of allPages()) { const p = (pg.parts || []).find(x => x && String(x.id) === String(id)); if (p) return p; }
        return null;
      }
      function findConductors(sel) {
        const r = rootPage();
        const conns = (r && r.connections) || [];
        if (!sel) return [];
        return conns.filter(c => {
          if (!Array.isArray(c)) return false;
          const meta = c[4] || {};
          if (sel.id) return meta.id === sel.id;
          if (sel.role) return meta.role === sel.role;
          if (sel.endpoint) return c[0] === sel.endpoint || c[1] === sel.endpoint;
          if (sel.from && sel.to) return (c[0] === sel.from && c[1] === sel.to) || (c[0] === sel.to && c[1] === sel.from);
          return false;
        });
      }
      function activeNode() {
        const t = (typeof simState !== "undefined") ? simState.projectTree : null;
        return (t && Array.isArray(t.nodes)) ? (t.nodes.find(n => n.id === t.active_node_id) || null) : null;
      }
      function targetFirmware(target) {
        try { return (typeof simideModelFirmware === "function") ? simideModelFirmware(target, "mcu") : null; } catch (e) { return null; }
      }
      function laneResolver(target) {
        const fw = targetFirmware(target);
        const br = (() => { try { return simideModelFirmware(target, "bridge"); } catch (e) { return null; } })();
        return name => {
          const n = String(name || "");
          const m = n.match(/^signal:(.+)$/);
          if (!m) return n;
          const sym = m[1];
          for (const [src, dev] of [[fw, "mcu1"], [br, "esp_bridge"]]) {
            const pins = src && src.usage && src.usage.pins;
            if (!pins) continue;
            const g = Object.keys(pins).find(k => (pins[k].symbols || []).indexOf(sym) !== -1);
            if (g !== undefined) return `pin:${dev}:${g}`;
          }
          return n;
        };
      }

      // ---- runner
      window.simideRunScenario = function (scenario, opts) {
        const o = opts || {};
        const sc = scenario;
        const errs = window.simideValidateScenario(sc);
        if (errs.length) return { scenario: sc, error: "Invalid scenario: " + errs.join("; ") };
        if (simState.firmwareCompileError) return { scenario: sc, error: "Firmware has a compile error — the model cannot step." };
        if (window.__simideScenarioContext) return { scenario: sc, error: "Another scenario is running." };
        const target = sc.target || simState.activePreset || "mega1";
        const snap = {
          mega1: JSON.stringify(simState.mega1), mega2: JSON.stringify(simState.mega2),
          sim: { running: simState.running, speed: simState.speed, autoFlow: simState.autoFlow, uptimeSec: simState.uptimeSec }
        };
        const undo = [];
        const trace = window.simideCreateTrace({ maxPoints: 100000, maxSerial: 5000 });
        const ctx = { trace, t: 0, quiet: o.quiet !== false, fast: true };
        const errStart = (window.__simideErrorLog || []).length;
        const notes = [];
        const apply = st => {
          if (st.action === "cut" || st.action === "restore") {
            const list = findConductors(st.conductor);
            if (!list.length) notes.push(`t=${st.at}s: no conductor matches ${JSON.stringify(st.conductor)}`);
            list.forEach(c => {
              c[4] = c[4] || {};
              const hadCut = Object.prototype.hasOwnProperty.call(c[4], "cut");
              const prevCut = c[4].cut;
              undo.push(() => { if (hadCut) c[4].cut = prevCut; else delete c[4].cut; });
              c[4].cut = st.action === "cut";
            });
          } else if (st.action === "set") {
            const p = findPart(st.part);
            if (!p) { notes.push(`t=${st.at}s: part '${st.part}' not found`); return; }
            p.attrs = p.attrs || {};
            const had = Object.prototype.hasOwnProperty.call(p.attrs, st.attr);
            const prev = p.attrs[st.attr];
            undo.push(() => { if (had) p.attrs[st.attr] = prev; else delete p.attrs[st.attr]; });
            p.attrs[st.attr] = st.value === undefined ? "" : String(st.value);
          } else if (st.action === "state") {
            const [tgt, field] = String(st.path).split(".");
            if (simState[tgt]) simState[tgt][field] = st.value;
          } else if (st.action === "sim") {
            if (["autoFlow", "speed"].indexOf(st.key) !== -1) simState[st.key] = st.value;
            else notes.push(`t=${st.at}s: sim key '${st.key}' is not allowed`);
          } else if (st.action === "serial") {
            if (typeof executeSerialCommand === "function") executeSerialCommand(String(st.command));
          }
        };
        const steps = (sc.steps || []).slice().sort((a, b) => Number(a.at) - Number(b.at));
        const dur = Math.round(Number(sc.duration));
        const t0 = performance.now();
        window.__simideScenarioContext = ctx;
        simState.running = false;
        simState.speed = 1;
        try {
          steps.filter(st => Number(st.at) === 0).forEach(apply);
          simideSampleTrace(trace, 0);
          for (let t = 1; t <= dur; t++) {
            steps.filter(st => Number(st.at) > t - 1 - 1e-9 && Number(st.at) <= t - 1 + 1e-9 && Number(st.at) !== 0).forEach(apply);
            ctx.t = t;
            simState.uptimeSec = (Number(simState.uptimeSec) || 0) + 1;
            stepFirmwareSimulation(1.0);
            simideSampleTrace(trace, t);
          }
        } catch (err) {
          notes.push("runner error: " + ((err && err.message) || err));
        } finally {
          for (let i = undo.length - 1; i >= 0; i--) { try { undo[i](); } catch (e) { /* keep restoring */ } }
          const restoreObj = (cur, json) => { const v = JSON.parse(json); Object.keys(cur).forEach(k => { if (!(k in v)) delete cur[k]; }); Object.assign(cur, v); };
          restoreObj(simState.mega1, snap.mega1);
          restoreObj(simState.mega2, snap.mega2);
          Object.assign(simState, snap.sim);
          window.__simideScenarioContext = null;
          if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("scenario-restore", { canvas: "full" });
          try { if (typeof updateHardwareUI === "function") updateHardwareUI(); } catch (e) { /* UI refresh only */ }
        }
        const elapsedMs = performance.now() - t0;
        const errors = (window.__simideErrorLog || []).slice(errStart);
        const resolve = laneResolver(target);
        const evaluation = window.simideEvaluateScenario(sc, trace, { errors, step: 1, resolve });
        const fw = targetFirmware(target);
        const machines = fw && fw.code ? window.simideExtractStateMachines(fw.code) : [];
        const transitions = window.simideCompareTransitions(machines, trace, v => trace.lane(`${target}.${v}`) ? `${target}.${v}` : null);
        const golden = sc.golden ? window.simideCompareGolden(sc.golden, trace, { duration: dur, toleranceS: 1 }) : null;
        const deviations = transitions.filter(x => !x.ok).length;
        const status = notes.some(n => /runner error/.test(n)) ? "ERROR" : (!evaluation.pass ? "FAIL" : (golden && !golden.match ? "GOLDEN-DIFF" : (deviations ? "PASS*" : "PASS")));
        const res = { scenario: sc, target, trace, evaluation, transitions, golden, notes, errors, elapsedMs, status, firmware: fw ? fw.filename : "" };
        window.simideLastScenarioResult = simideBind__("simideLastScenarioResult", res);
        if (typeof appendSerialLog === "function" && !o.silentLog) {
          appendSerialLog("SCENARIO", `${sc.name}: ${status} (${evaluation.results.filter(r => r.pass).length}/${evaluation.results.length} checks, ${dur} s simulated in ${elapsedMs.toFixed(0)} ms)`, status === "PASS" ? "text-emerald-300" : (status === "PASS*" ? "text-amber-300" : "text-rose-400"));
        }
        return res;
      };

      // ---- generic scenarios from the design + firmware of the active project
      window.simideBuildGenericScenarios = simideBind__("simideBuildGenericScenarios", function () {
        const target = simState.activePreset || "mega1";
        const root = rootPage();
        if (!root) return [];
        const conns = root.connections || [];
        const ref = c => (c[4] && c[4].id) ? { id: c[4].id } : { from: c[0], to: c[1] };
        const touching = key => conns.filter(c => Array.isArray(c) && (c[0] === key || c[1] === key)).map(ref);
        const fw = targetFirmware(target);
        const inputs = [];
        const links = [];
        if (fw && fw.usage && fw.usage.pins) {
          Object.keys(fw.usage.pins).forEach(g => {
            const p = fw.usage.pins[g];
            const sym = (p.symbols || []).filter(s => !/^Serial/.test(s))[0];
            const isInput = (p.modes || []).some(m => /INPUT/.test(m)) || (p.reads && !p.writes);
            if (sym && isInput && !p.onboard) {
              const cs = touching(`mcu1:${g}`);
              if (cs.length) inputs.push({ symbol: sym, pin: g, conductors: cs });
            }
          });
          const uartPins = Object.keys(fw.usage.pins).filter(g => (fw.usage.pins[g].buses || []).some(b => /^Serial\d/.test(b)));
          const byPort = {};
          uartPins.forEach(g => (fw.usage.pins[g].buses || []).forEach(b => { const port = b.split(" ")[0]; if (/^Serial\d/.test(port)) (byPort[port] = byPort[port] || []).push(...touching(`mcu1:${g}`)); }));
          Object.keys(byPort).forEach(port => links.push({ name: port, conductors: byPort[port] }));
        }
        const des = p => { try { return getIecDesignatorForPart(p, root); } catch (e) { return { code: p.id }; } };
        const sensors = [], supplies = [];
        (root.parts || []).forEach(p => {
          if (!p || !p.id) return;
          const d = des(p);
          const cs = conns.filter(c => Array.isArray(c) && (String(c[0]).startsWith(p.id + ":") || String(c[1]).startsWith(p.id + ":"))).map(ref);
          if (!cs.length) return;
          if (/^-B\d/.test(d.code)) sensors.push({ tag: d.code, title: d.title, conductors: cs });
          if (/^-G\d/.test(d.code)) supplies.push({ tag: d.code, title: d.title, conductors: cs.filter((c, i) => i < 2) });
        });
        return window.simideGenerateGenericScenarios({ target, inputs, sensors, links, supplies });
      });

      // ---- library: project scenarios (bridge), examples (assets), generic, drafts
      window.simideScenarioLibrary = simideBind__("simideScenarioLibrary", simideScenarioLibrary || { project: [], examples: [], generic: [], drafts: [], loadedFor: "" });
      function nodeFolder() { const n = activeNode(); return n ? (n.folder || n.name || "") : ""; }
      async function fetchJson(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); }
      function exampleApplies(sc) {
        const req = sc.requires || {};
        const parts = (req.parts || []).every(id => !!findPart(id));
        const fw = targetFirmware(sc.target || "mega1");
        const syms = (req.firmwareSymbols || []).every(sym => !!(fw && fw.usage && Object.keys(fw.usage.pins || {}).some(g => (fw.usage.pins[g].symbols || []).indexOf(sym) !== -1)));
        return parts && syms;
      }
      window.simideLoadScenarioLibrary = simideBind__("simideLoadScenarioLibrary", async function () {
        const lib = simideScenarioLibrary;
        const folder = nodeFolder();
        lib.project = [];
        lib.examples = [];
        lib.loadError = "";
        if (folder && simState.bridgeUrl) {
          try {
            const j = await fetchJson(`${simState.bridgeUrl}/sim/project/scenarios?folder=${encodeURIComponent(folder)}`);
            (j.files || []).forEach(f => { try { const sc = JSON.parse(f.content); sc.__file = f.name; lib.project.push(sc); } catch (e) { lib.loadError += `${f.name}: invalid JSON. `; } });
          } catch (e) { lib.loadError += "Project scenarios unavailable (bridge offline?). "; }
        }
        try {
          const idx = await fetchJson("assets/examples/index_scenarios.json");
          for (const ex of (idx.examples || [])) {
            for (const file of (ex.files || [])) {
              try { const sc = await fetchJson(`assets/examples/${ex.folder}/scenarios/${file}`); sc.__example = ex.folder; sc.__applies = exampleApplies(sc); lib.examples.push(sc); } catch (e) { /* skip */ }
            }
          }
        } catch (e) { /* no examples */ }
        lib.generic = simideBuildGenericScenarios();
        const target = simState.activePreset || "mega1";
        const fw = targetFirmware(target);
        const modelKeys = new Set(Object.keys(simState[target] || {}).map(k => `${target}.${k}`));
        lib.drafts = fw && fw.code ? window.simideDraftScenarios(fw.code, target, modelKeys) : [];
        lib.loadedFor = folder + "|" + target;
        return lib;
      });
      async function saveProjectScenario(sc) {
        const folder = nodeFolder();
        if (!folder) throw new Error("No active project node");
        const clean = JSON.parse(JSON.stringify(sc, (k, v) => (k.startsWith("__") ? undefined : v)));
        const errs = window.simideValidateScenario(clean);
        if (errs.length) throw new Error(errs.join("; "));
        const name = `${clean.id}.json`;
        const resp = await fetch(`${simState.bridgeUrl}/sim/save_disk_file`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rel_path: `projects/${folder}/scenarios/${name}`, content: JSON.stringify(clean, null, 2) + "\n" })
        });
        if (!resp.ok) throw new Error(`save failed (${resp.status})`);
        return name;
      }
      window.simideSaveProjectScenario = saveProjectScenario;

      // ---- Analyzer tab
      function findScenario(group, id) {
        const lib = simideScenarioLibrary;
        return (lib[group] || []).find(s => s && s.id === id) || null;
      }
      function badge(status) {
        const cls = { PASS: "bg-emerald-500/20 text-emerald-300", "PASS*": "bg-amber-500/20 text-amber-300", FAIL: "bg-rose-500/20 text-rose-300", "GOLDEN-DIFF": "bg-rose-500/20 text-rose-300", ERROR: "bg-rose-500/20 text-rose-300" }[status] || "bg-slate-800 text-slate-300";
        return `<span class="px-1.5 py-0.5 rounded mono text-[10px] font-bold ${cls}">${H(status)}</span>`;
      }
      const lastStatus = Object.create(null);
      function groupHtml(title, group, list, hint) {
        if (!list.length) return `<div class="text-[11px] text-slate-500">${H(title)}: ${H(hint || "none")}</div>`;
        return `<div class="space-y-1"><div class="text-[11px] font-semibold text-slate-300">${H(title)} (${list.length})</div>` + list.map(sc => {
          const na = group === "examples" && !sc.__applies;
          const st = lastStatus[group + ":" + sc.id];
          return `<div class="flex items-center gap-1.5 bg-slate-950/80 border border-slate-800 rounded px-2 py-1 text-[11px]" data-scn-row="${H(group + ":" + sc.id)}">
            <span class="flex-1 min-w-0 truncate text-slate-200" title="${H(sc.description || sc.name)}">${H(sc.name)}</span>
            ${st ? badge(st) : ""}
            ${na ? '<span class="text-slate-500 mono text-[10px]" title="This example needs parts / firmware symbols that the active project does not have">n/a</span>' : ""}
            ${group === "drafts" ? `<button type="button" class="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300" data-scn-action="view" data-scn-group="${group}" data-scn-id="${H(sc.id)}">Review</button>`
              : `<button type="button" class="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200" data-scn-action="run" data-scn-group="${group}" data-scn-id="${H(sc.id)}"${na ? " disabled" : ""}>Run</button>`}
          </div>`;
        }).join("") + `</div>`;
      }
      window.simideRenderScenarioPanel = simideBind__("simideRenderScenarioPanel", function () {
        const host = document.getElementById("scenarioListView");
        if (!host) return;
        const lib = simideScenarioLibrary;
        host.innerHTML = [
          lib.loadError ? `<div class="text-[11px] text-amber-300">${H(lib.loadError)}</div>` : "",
          groupHtml("Project scenarios (approved)", "project", lib.project, "none yet — import an example, save a generic scenario or approve a draft"),
          groupHtml("Examples for this project", "examples", lib.examples, "no example matches"),
          groupHtml("Generic (generated from design + firmware)", "generic", lib.generic, "no wired firmware inputs, sensors, links or supplies found"),
          groupHtml("Drafts from firmware (need review)", "drafts", lib.drafts, "no enum state machine found in the firmware")
        ].join("");
      });
      function resultHtml(res, group) {
        if (res.error) return `<div class="text-[11px] text-rose-300">${H(res.error)}</div>`;
        const ev = res.evaluation;
        const rows = ev.results.map(r => `<tr><td class="px-1 align-top">${r.pass ? '<span class="text-emerald-300">✓</span>' : (r.severity === "warning" ? '<span class="text-amber-300">!</span>' : '<span class="text-rose-300">✗</span>')}</td><td class="px-1 text-slate-200">${H(r.text)}</td><td class="px-1 mono text-slate-400">${H(r.detail || "")}</td></tr>`).join("");
        const tr = res.transitions.map(x => `<div class="text-[11px] ${x.ok ? "text-emerald-300" : "text-amber-300"}">${x.ok ? "✓" : "≠"} ${H(x.lane)} vs firmware ${H(x.enumName)} {${H(x.states.join(", "))}}: ${x.observed.length ? x.observed.map(o => `${o.t}s ${H(o.from)}→${H(o.to)}${o.allowed ? "" : ` <span class="text-rose-300">(${H(o.reason)})</span>`}`).join(", ") : "no transition observed"}</div>`).join("");
        const gd = res.golden ? (res.golden.match ? `<div class="text-[11px] text-emerald-300">Golden trace: identical (±1 s)</div>` : `<div class="text-[11px] text-rose-300">Golden trace differs: ${res.golden.diffs.slice(0, 5).map(d => `${H(d.lane)} @${d.t}s expected ${H(JSON.stringify(d.expected))} got ${H(JSON.stringify(d.got))}`).join("; ")}</div>`) : "";
        const notes = res.notes.length ? `<div class="text-[11px] text-amber-300">${res.notes.map(H).join("<br>")}</div>` : "";
        const canSave = group === "generic" || group === "examples";
        return `<div class="space-y-1.5" data-scn-result="${H(res.scenario.id)}">
          <div class="flex items-center gap-2"><span class="text-xs font-semibold text-white">${H(res.scenario.name)}</span>${badge(res.status)}<span class="text-[10px] text-slate-500 mono">${res.scenario.duration} s · ${res.elapsedMs.toFixed(0)} ms · ${H(res.firmware || "no firmware")}</span></div>
          <table class="w-full text-[11px]"><tbody>${rows}</tbody></table>
          <div class="text-[11px] font-semibold text-slate-300 mt-1">State transitions vs firmware</div>${tr || '<div class="text-[11px] text-slate-500">No firmware state machine matches a recorded model field.</div>'}
          ${gd}${notes}
          <div class="flex flex-wrap gap-1.5 pt-1">
            <button type="button" class="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px]" data-scn-action="show-trace">Show in logic analyzer</button>
            ${canSave ? `<button type="button" class="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px]" data-scn-action="save" data-scn-group="${group}" data-scn-id="${H(res.scenario.id)}">Save to project</button>` : ""}
            ${group === "project" ? `<button type="button" class="px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px]" data-scn-action="golden" data-scn-group="${group}" data-scn-id="${H(res.scenario.id)}" title="Store this run as the approved reference; later runs are compared with it">Approve as golden trace</button>` : ""}
          </div></div>`;
      }
      function showResult(res, group) {
        const host = document.getElementById("scenarioResultView");
        if (host) host.innerHTML = resultHtml(res, group);
      }
      function showDraft(sc) {
        const host = document.getElementById("scenarioResultView");
        if (!host) return;
        const d = sc.draft || {};
        host.innerHTML = `<div class="space-y-1.5 text-[11px]" data-scn-draft="${H(sc.id)}">
          <div class="text-xs font-semibold text-white">${H(sc.name)} <span class="text-amber-300">(draft)</span></div>
          <div class="text-slate-300">Firmware transitions: <span class="mono">${H((d.firmwareTransitions || []).join(", ") || "none")}</span></div>
          <div class="text-slate-300">Model lane: <span class="mono">${H(d.lane || "not exposed by the model")}</span></div>
          ${(d.notes || []).length ? `<div class="text-slate-400">Firmware constants / notes:<br><span class="mono">${(d.notes || []).map(H).join("<br>")}</span></div>` : ""}
          <div class="text-amber-300">${H(d.todo || "")}</div>
          <textarea id="scenarioDraftEditor" spellcheck="false" class="w-full mono text-[11px] bg-slate-950 border border-slate-700 rounded p-1.5 text-slate-200" rows="12" style="user-select:text;-webkit-user-select:text">${H(JSON.stringify(Object.assign({}, sc, { tier: "approved" }), (k, v) => (k.startsWith("__") || k === "draft" ? undefined : v), 2))}</textarea>
          <div class="flex gap-1.5"><button type="button" class="px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-200" data-scn-action="approve-draft" data-scn-id="${H(sc.id)}">Approve &amp; save to project</button>
          <button type="button" class="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 text-cyan-200" data-scn-action="try-draft">Run edited draft</button></div></div>`;
      }

      window.simideRenderAnalyzerTab = simideBind__("simideRenderAnalyzerTab", async function (opts) {
        window.simideAnalyzerVisible = true;
        const lib = simideScenarioLibrary;
        const key = nodeFolder() + "|" + (simState.activePreset || "mega1");
        if ((opts && opts.reload) || lib.loadedFor !== key) {
          const host = document.getElementById("scenarioListView");
          if (host) host.innerHTML = `<div class="text-[11px] text-slate-400">Loading scenarios…</div>`;
          await simideLoadScenarioLibrary();
        }
        simideRenderScenarioPanel();
        simideRenderLogicAnalyzer();
        simideRenderSerialPlotter();
        simideRenderBusTiming();
        renderLanePicker();
      });

      function renderLanePicker() {
        const host = document.getElementById("analyzerLanePicker");
        if (!host) return;
        const st = simideAnalyzerState;
        const tr = (st.source === "scenario" && st.scenarioTrace) ? st.scenarioTrace : simideTrace;
        const filter = String((document.getElementById("analyzerLaneFilter") || {}).value || "").toLowerCase();
        const shown = new Set(st.renderedLanes || []);
        const plots = new Set(st.renderedPlotLanes || []);
        const keys = tr.keys().filter(k => !filter || k.toLowerCase().includes(filter) || String(tr.lane(k).label).toLowerCase().includes(filter)).slice(0, 150);
        host.innerHTML = keys.map(k => {
          const lane = tr.lane(k);
          const isNum = lane.kind === "analog";
          const on = isNum ? plots.has(k) : shown.has(k);
          return `<label class="flex items-center gap-1 text-[10px] text-slate-300 mono"><input type="checkbox" data-lane-key="${H(k)}" data-lane-kind="${isNum ? "plot" : "logic"}"${on ? " checked" : ""}> ${H(String(lane.label).slice(0, 42))} <span class="text-slate-500">${isNum ? "~" : ""}</span></label>`;
        }).join("") || `<div class="text-[10px] text-slate-500">No lanes recorded yet.</div>`;
      }

      async function runFromUi(group, id) {
        const sc = findScenario(group, id);
        if (!sc) return;
        const res = window.simideRunScenario(sc);
        lastStatus[group + ":" + id] = res.status || "ERROR";
        window.simideScenarioLastGroup = group;
        showResult(res, group);
        simideRenderScenarioPanel();
        if (res.trace) {
          simideAnalyzerState.source = "scenario";
          simideAnalyzerState.scenarioTrace = res.trace;
          const src = document.getElementById("analyzerSource");
          if (src) src.value = "scenario";
          simideAnalyzerState.lanes = scenarioLanes(res);
          simideRenderLogicAnalyzer();
          simideRenderSerialPlotter();
          renderLanePicker();
        }
        return res;
      }
      function scenarioLanes(res) {
        const tr = res.trace;
        const resolve = laneResolver(res.target);
        const fromExpect = [];
        const walk = e => { if (!e) return; if (e.lane) fromExpect.push(resolve(e.lane)); if (e.transition) fromExpect.push(resolve(e.transition.lane)); (e.all || []).forEach(walk); (e.any || []).forEach(walk); };
        (res.scenario.expect || []).forEach(walk);
        const changedPins = tr.keys().filter(k => k.startsWith("pin:") && tr.lane(k).points.length > 1).slice(0, 8);
        return Array.from(new Set(fromExpect.filter(k => tr.lane(k) && tr.lane(k).kind !== "analog").concat(changedPins))).slice(0, 14);
      }

      document.addEventListener("click", async ev => {
        const el = ev.target && ev.target.closest ? ev.target.closest("[data-scn-action],[data-analyzer-action]") : null;
        if (!el) return;
        const act = el.getAttribute("data-scn-action") || el.getAttribute("data-analyzer-action");
        const group = el.getAttribute("data-scn-group");
        const id = el.getAttribute("data-scn-id");
        try {
          if (act === "run") await runFromUi(group, id);
          else if (act === "run-all") {
            const lib = simideScenarioLibrary;
            let pass = 0, total = 0;
            for (const [g, list] of [["project", lib.project], ["examples", lib.examples.filter(s => s.__applies)], ["generic", lib.generic]]) {
              for (const sc of list) { total++; const r = window.simideRunScenario(sc, { silentLog: true }); lastStatus[g + ":" + sc.id] = r.status || "ERROR"; if (/^PASS/.test(r.status)) pass++; }
            }
            simideRenderScenarioPanel();
            if (typeof showToast === "function") showToast(`Scenarios: ${pass}/${total} passed`, pass === total ? "success" : "warning");
          } else if (act === "reload") await simideRenderAnalyzerTab({ reload: true });
          else if (act === "view") showDraft(findScenario(group, id));
          else if (act === "try-draft") {
            const sc = JSON.parse(document.getElementById("scenarioDraftEditor").value);
            showResult(window.simideRunScenario(sc), "drafts");
          } else if (act === "approve-draft") {
            const sc = JSON.parse(document.getElementById("scenarioDraftEditor").value);
            sc.tier = "approved";
            const name = await saveProjectScenario(sc);
            if (typeof showToast === "function") showToast(`Scenario saved to projects/${nodeFolder()}/scenarios/${name}`, "success");
            await simideRenderAnalyzerTab({ reload: true });
          } else if (act === "save") {
            const sc = Object.assign({}, findScenario(group, id), { tier: "approved" });
            const name = await saveProjectScenario(sc);
            if (typeof showToast === "function") showToast(`Scenario saved to projects/${nodeFolder()}/scenarios/${name}`, "success");
            await simideRenderAnalyzerTab({ reload: true });
          } else if (act === "golden") {
            const sc = findScenario(group, id);
            const res = simideLastScenarioResult;
            if (!sc || !res || res.scenario !== sc) { if (typeof showToast === "function") showToast("Run the scenario first, then approve its trace.", "warning"); return; }
            const keys = res.trace.keys().filter(k => (k.startsWith("pin:") || /^mega[12]\.(state_|override_state|data_src|pump_|fan_on|error_|perm_|toren_lt5_valid|sensor_active)/.test(k)) && res.trace.lane(k).points.length > 0);
            sc.golden = Object.assign(window.simideGoldenFromTrace(res.trace, keys), { approvedAt: new Date().toISOString(), firmware: res.firmware });
            const name = await saveProjectScenario(sc);
            if (typeof showToast === "function") showToast(`Golden trace stored in ${name} (${keys.length} lanes)`, "success");
          } else if (act === "show-trace") {
            const tabBtn = document.getElementById("logicAnalyzerView");
            if (tabBtn && tabBtn.scrollIntoView) tabBtn.scrollIntoView({ block: "nearest" });
          } else if (act === "export-csv" || act === "export-vcd") {
            simideDownloadTrace(act === "export-vcd" ? "vcd" : "csv");
          } else if (act === "clear-live") {
            simideTrace.clear();
            window.simideTraceClock = 0;
            simideRenderLogicAnalyzer();
            simideRenderSerialPlotter();
          }
        } catch (err) {
          if (typeof showToast === "function") showToast(`Scenario: ${(err && err.message) || err}`, "error");
        }
      });
      document.addEventListener("change", ev => {
        const t = ev.target;
        if (!t) return;
        const st = simideAnalyzerState;
        if (t.id === "analyzerSource") { st.source = t.value; st.lanes = null; st.plotLanes = null; simideRenderLogicAnalyzer(); simideRenderSerialPlotter(); renderLanePicker(); }
        else if (t.id === "analyzerSpan") { st.spanS = Number(t.value) || 120; simideRenderLogicAnalyzer(); simideRenderSerialPlotter(); }
        else if (t.getAttribute && t.getAttribute("data-lane-key")) {
          const key = t.getAttribute("data-lane-key");
          const kind = t.getAttribute("data-lane-kind");
          const listKey = kind === "plot" ? "plotLanes" : "lanes";
          const cur = (st[listKey] && st[listKey].length ? st[listKey] : (kind === "plot" ? st.renderedPlotLanes : st.renderedLanes) || []).slice();
          const i = cur.indexOf(key);
          if (t.checked && i === -1) cur.push(key);
          if (!t.checked && i !== -1) cur.splice(i, 1);
          st[listKey] = cur;
          if (kind === "plot") simideRenderSerialPlotter(); else simideRenderLogicAnalyzer();
        }
      });
      document.addEventListener("input", ev => { if (ev.target && ev.target.id === "analyzerLaneFilter") renderLanePicker(); });
    })();
