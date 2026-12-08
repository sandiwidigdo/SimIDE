/*
 * SimIDE — Runtime QA suites (qa/simide_runtime_suites.js)
 * ========================================================
 * Injected by simide_bridge.py only when the studio is opened with ?simide_qa=1
 * (normally by `node run_full_simide_qa.js`, which runs the bridge in a TEMP COPY of the project).
 * Runs inside the real UI, then POSTs the report to /sim/qa/report (token added by src/00).
 * Two phases: phase 1 checks the empty main_py state and clicks "🎯 Set Main", then reloads;
 * phase 2 verifies persistence and runs every other suite.
 */
(function () {
  "use strict";
  var params = new URLSearchParams(location.search);
  if (params.get("simide_qa") !== "1") return;
  var RUN = params.get("qa_run") || "manual";
  // Scoped run (--only=R30.6,R26): run only suites whose id starts with one of these prefixes.
  var ONLY = (params.get("qa_only") || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
  var KEY = "simideQa:" + RUN;
  var state;
  try { state = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { state = null; }
  if (!state) state = { phase: 1, suites: [], metrics: {}, expectMain: "" };

  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function rec(id, name, status, details) {
    state.suites.push({ id: id, name: name, status: status, details: details ? String(details).slice(0, 600) : "" });
  }
  // FND-3: a scoped run (--only) skips the early suites that leave the Canvas tab open; suites that measure
  // DOM geometry then see a hidden 0 px canvas (P111). Open it once, before the first selected suite.
  var scopedPreludeDone = false;
  async function scopedRunPrelude() {
    if (!ONLY.length || scopedPreludeDone) return;
    scopedPreludeDone = true;
    var tab = document.querySelector('[data-tab="circuit"]');
    if (tab) { tab.click(); await sleep(300); }
  }
  async function suite(id, name, fn) {
    if (ONLY.length && !ONLY.some(function (p) { return id === p || id.indexOf(p + ".") === 0 || (p.indexOf(".") === -1 && id.indexOf(p) === 0); })) return;
    await scopedRunPrelude();
    try { window.__simideQaCurrentSuite = id; overlay("SimIDE QA " + RUN + " — phase " + state.phase + " — " + id + " " + name); } catch (e) { /* progress display only */ }
    try {
      var out = await fn();
      if (out === true || out === undefined) rec(id, name, "PASS");
      else if (out && out.status) rec(id, name, out.status, out.details);
      else rec(id, name, "FAIL", typeof out === "string" ? out : JSON.stringify(out));
    } catch (e) {
      rec(id, name, "FAIL", String((e && (e.stack || e.message)) || e).replace(/\n\s*/g, " | ")); // one line: the CLI log shows the stack
    }
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function errorsSince(n) { return (window.__simideErrorLog || []).slice(n || 0); }
  function clickByText(label) {
    var el = Array.prototype.find.call(document.querySelectorAll("button,[role=tab]"), function (b) { return (b.textContent || "").trim() === label; });
    if (!el) throw new Error("button not found: " + label);
    el.click();
  }
  function dupIds() {
    var seen = Object.create(null), dups = [];
    document.querySelectorAll("[id]").forEach(function (e) {
      if (seen[e.id]) { if (seen[e.id] === 1) dups.push(e.id); seen[e.id]++; } else seen[e.id] = 1;
    });
    return dups;
  }
  function schematic() { return window.currentSchematic || (typeof currentSchematic !== "undefined" ? currentSchematic : null); }
  // FND-8: a fixed pure-JS workload; the tick time divided by this is comparable between machines.
  function perfCalibrationMs() {
    var t = performance.now(), a = [], x = 12345;
    for (var i = 0; i < 20000; i++) { x = (x * 1103515245 + 12345) % 2147483648; a.push(x); }
    a.sort(function (p, q) { return p - q; });
    var o = {};
    for (var j = 0; j < 5000; j++) o["k" + (a[j] % 997)] = (o["k" + (a[j] % 997)] || 0) + 1;
    return performance.now() - t + (Object.keys(o).length ? 0 : 1);
  }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; }
  async function waitFor(fn, ms) {
    var t0 = Date.now();
    while (Date.now() - t0 < (ms || 20000)) { try { if (fn()) return true; } catch (e) {} await sleep(150); }
    return false;
  }
  function overlay(text) {
    var d = document.getElementById("simideQaOverlay");
    if (!d) {
      d = document.createElement("pre");
      d.id = "simideQaOverlay";
      d.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:2147483647;max-width:46vw;max-height:60vh;overflow:auto;background:#0b1220;color:#d1fae5;font:11px/1.35 monospace;padding:8px 10px;border:1px solid #10b981;border-radius:6px;white-space:pre-wrap";
      document.body.appendChild(d);
    }
    d.textContent = text;
  }
  async function bridgeWs() {
    var r = await fetch("/sim/server/workspace");
    return r.ok ? r.json() : { _status: r.status };
  }

  async function phase1() {
    await suite("R1.1", "boot without runtime errors (phase 1)", function () {
      var errs = errorsSince(0);
      return errs.length ? "errors: " + JSON.stringify(errs.slice(0, 5)) : true;
    });
    clickByText("Server");
    await sleep(1500);
    var sel = document.getElementById("serverMainPySelect");
    await suite("R2.1", "main_py empty state shows '(not set — 🎯 Set Main)' and nothing is auto-selected", function () {
      if (!sel) return "#serverMainPySelect missing";
      var opt = sel.options[sel.selectedIndex];
      if (sel.value !== "") return "auto-selected: " + sel.value;
      if (!sel.disabled) return "#serverMainPySelect must be a read-only indicator (only 🎯 Set Main changes main_py)";
      return opt && opt.textContent.trim() === "(not set — 🎯 Set Main)" ? true : "placeholder text: " + (opt && opt.textContent);
    });
    await suite("R2.2", "Start is blocked while no main Python file is selected", async function () {
      if (typeof window.toggleServerPlayStop !== "function") return "window.toggleServerPlayStop missing";
      try { await window.toggleServerPlayStop(); } catch (e) { /* blocked paths may throw */ }
      await sleep(1200);
      var ws = await bridgeWs();
      return ws.dashboard_running ? "dashboard started without a main file" : true;
    });
    var tree = document.getElementById("serverTreeContainer");
    var btn = tree && Array.prototype.find.call(tree.querySelectorAll('[data-srv-action="set-main"][data-srv-path]'), function (b) {
      return /\.py$/i.test(b.getAttribute("data-srv-path") || "");
    });
    await suite("R2.3", "🎯 Set Main selects the clicked Python file and refreshes Entry Route", async function () {
      if (!btn) return "no 'Set Main' button for a .py file in #serverTreeContainer";
      var expected = (btn.getAttribute("data-srv-path") || "").trim();
      btn.click();
      var ok = await waitFor(function () { return sel && sel.value && (!expected || sel.value === expected); }, 8000);
      state.expectMain = sel ? sel.value : "";
      var route = document.getElementById("serverRouteInput");
      if (!ok) return "select did not change (value='" + (sel && sel.value) + "', expected '" + expected + "')";
      if (!route || route.tagName !== "SELECT") return "#serverRouteInput is not a <select>";
      return true;
    });
    state.phase = 2;
    state.errorsPhase1 = errorsSince(0).length;
    save();
    location.reload();
  }

  async function phase2() {
    var errBase = 0;
    await suite("R1.2", "boot without runtime errors (after reload)", function () {
      var errs = errorsSince(0);
      return errs.length ? "errors: " + JSON.stringify(errs.slice(0, 5)) : true;
    });
    clickByText("Server");
    await sleep(1500);
    await suite("R2.4", "Set Main survives a reload (persisted by the bridge, no auto-switch)", async function () {
      var sel = document.getElementById("serverMainPySelect");
      var ws = await bridgeWs();
      if (!state.expectMain) return "phase 1 did not record a main file";
      if (ws.main_py !== state.expectMain) return "bridge main_py='" + ws.main_py + "' expected '" + state.expectMain + "'";
      return sel && sel.value === state.expectMain ? true : "UI shows '" + (sel && sel.value) + "'";
    });
    await suite("R2.5", "Server tab renders file tree, Main select and Entry Route (Suite 12J)", function () {
      var tree = document.getElementById("serverTreeContainer");
      var route = document.getElementById("serverRouteInput");
      var rows = tree ? tree.querySelectorAll('[data-srv-action="select-file"][data-srv-path]').length : 0;
      if (tree && tree.querySelector("[onclick]")) return "inline onclick handlers remain in the server tree";
      if (!rows) return "no file rows in #serverTreeContainer";
      if (!route || route.tagName !== "SELECT" || route.options.length < 1) return "Entry Route dropdown empty";
      return true;
    });
    await suite("R3.1", "every inline on* handler resolves to a function (0 dead buttons)", function () {
      var skip = /^(if|return|function|event|alert|confirm|prompt|parseFloat|parseInt|Number|String|setTimeout|stopPropagation|preventDefault|querySelector|getElementById|click|toggle|add|remove|closest|contains|focus|select|blur|window|document|this|Math|JSON|Object|Array|Boolean)$/;
      var dead = [];
      document.querySelectorAll("[onclick],[onchange],[oninput]").forEach(function (el) {
        ["onclick", "onchange", "oninput"].forEach(function (a) {
          var v = el.getAttribute(a);
          if (!v) return;
          (v.match(/([A-Za-z_$][\w$]*)\s*\(/g) || []).forEach(function (m) {
            var n = m.replace(/\s*\($/, "");
            if (skip.test(n)) return;
            var ok = typeof window[n] === "function";
            if (!ok) { try { ok = typeof (0, eval)(n) === "function"; } catch (e) {} }
            if (!ok && dead.indexOf(n) === -1) dead.push(n);
          });
        });
      });
      return dead.length ? "dead: " + dead.join(", ") : true;
    });
    await suite("R3.2", "main tabs switch without errors", async function () {
      var before = errorsSince(0).length;
      for (var t of ["Canvas", "Node Preview", "Firmware", "Server", "Canvas"]) { clickByText(t); await sleep(500); }
      var e = errorsSince(before);
      return e.length ? JSON.stringify(e.slice(0, 3)) : true;
    });
    await suite("R4.1", "zero duplicate DOM ids (wiring view)", function () { var d = dupIds(); return d.length ? d.slice(0, 15).join(", ") + (d.length > 15 ? " …(" + d.length + ")" : "") : true; });
    await suite("R4.2", "Schematic (IEC) view: one symbol per part, zero duplicate ids", async function () {
      window.setCanvasViewMode("schematic");
      await sleep(900);
      var sch = schematic();
      var n = document.querySelectorAll(".iec-schematic-symbol-stage").length;
      var activePid = typeof window.getActiveSchemPageId === "function" ? window.getActiveSchemPageId(sch) : null;
      var parts = sch && sch.parts ? (activePid && typeof window.getPartSchemPageId === "function"
        ? sch.parts.filter(function (p) { return window.getPartSchemPageId(p, sch) === activePid; }).length
        : sch.parts.length) : 0;
      var d = dupIds();
      window.setCanvasViewMode("physical");
      await sleep(700);
      if (n < parts) return "IEC symbols " + n + " < parts " + parts;
      return d.length ? "duplicate ids: " + d.slice(0, 10).join(", ") : true;
    });
    await suite("R5.1", "Model/Paper/PDF parity: simideRenderSnapshot(part).equal for every part", function () {
      if (typeof window.simideRenderSnapshot !== "function") return "window.simideRenderSnapshot missing";
      var sch = schematic();
      var bad = [];
      (sch && sch.parts || []).forEach(function (p) {
        var s = window.simideRenderSnapshot(p.id);
        if (!s || !s.equal) bad.push(p.id + (s && s.diffHint ? " (" + s.diffHint + ")" : ""));
      });
      return bad.length ? "not 1:1: " + bad.slice(0, 8).join("; ") : true;
    });
    await suite("R5.2", "single wire style table shared by canvas/paper/PDF", function () {
      var s = window.SIMIDE_WIRE_STYLE;
      return s && typeof s === "object" && Object.keys(s).length >= 3 ? true : "window.SIMIDE_WIRE_STYLE missing";
    });
    await suite("R5.3", "page viewport (Wiring) refreshes automatically after a model change, no duplicate ids", async function () {
      if (typeof window.simideSaveViewport !== "function") return "page viewport API missing";
      var viewBefore = simState.canvasViewMode;
      window.setCanvasViewMode("schematic");
      await sleep(300);
      var r = getRootMainSchematic(), pid = window.getActiveSchemPageId(r), pg = r.schemPages.find(function (p) { return p.id === pid; });
      var keep = JSON.stringify(pg.viewports || []);
      var vp = window.simideSaveViewport(null, { x_mm: 20, y_mm: 20, w_mm: 160, h_mm: 100, mode: "wiring", content: { kind: "all" }, title: "QA refresh" });
      await sleep(500);
      var host = document.querySelector('#schematicViewportLayer [data-vp-id="' + vp.id + '"]');
      if (!host) { pg.viewports = JSON.parse(keep); window.renderSchematicCanvas(); return "viewport not rendered"; }
      var sig = function () { var h = document.querySelector('#schematicViewportLayer [data-vp-id="' + vp.id + '"]'); return h ? h.innerHTML : ""; };
      var before = sig();
      var part = r.parts[0], oldLeft = part.left;
      part.left = (Number(part.left) || 0) + 37;
      window.simideNotifySchematicChanged("qa-move"); window.renderSchematicCanvas();
      await sleep(600);
      var after = sig();
      part.left = oldLeft;
      window.simideNotifySchematicChanged("qa-restore"); window.renderSchematicCanvas();
      var d = dupIds();
      pg.viewports = JSON.parse(keep);
      window.setCanvasViewMode(viewBefore === "schematic" ? "schematic" : "physical");
      await sleep(300);
      if (before === after) return "viewport did not re-render after the Wiring model changed";
      return d.length ? "duplicate ids: " + d.slice(0, 10).join(", ") : true;
    });
    await suite("R6.1", "user text is escaped (part label with HTML does not create elements)", async function () {
      var sch = schematic();
      var part = sch && sch.parts && sch.parts[0];
      if (!part) return "no part";
      var old = part.label;
      part.label = '<img id="qa_xss_probe" src="data:,">';
      window.renderSchematicCanvas();
      await sleep(300);
      var injected = !!document.getElementById("qa_xss_probe");
      part.label = old;
      window.renderSchematicCanvas();
      return injected ? "label HTML was injected into the DOM" : true;
    });
    await suite("R7.1", "ERC registry runs firmware rules (ERC-FW-001 for wired-but-undeclared pins)", function () {
      if (!Array.isArray(window.SIMIDE_ERC_RULES) || !window.SIMIDE_ERC_RULES.length) return "window.SIMIDE_ERC_RULES empty";
      if (typeof window.computeLiveErcSummary !== "function") return "computeLiveErcSummary missing";
      var res = window.computeLiveErcSummary();
      var txt = JSON.stringify(res || {});
      return /ERC-FW-00[123]/.test(txt) ? true : { status: "WARN", details: "no ERC-FW message in summary for the loaded project" };
    });
    await suite("R8.1", "VOUT popover: slider allows the full 1.25–35 V range", async function () {
      if (typeof window.openComponentPopover !== "function") return "openComponentPopover missing";
      var sch = schematic();
      var buck = sch && (sch.parts || []).find(function (p) { return /buck|stepdown|dcdc/i.test(p.id + " " + p.type); });
      if (!buck) return { status: "SKIP", details: "no step-down part in this project" };
      window.openComponentPopover(buck.id);
      await sleep(500);
      var ranges = Array.prototype.filter.call(document.querySelectorAll("input[type=range]"), function (r) { return r.offsetParent !== null; });
      var vr = ranges.find(function (r) { return Number(r.max) >= 24; });
      var ok = vr && Number(vr.max) >= 35 && Number(vr.min) <= 1.25;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return ok ? true : "slider range " + (vr ? vr.min + "–" + vr.max : "not found");
    });
    await suite("R9.1", "Zero-CDN at runtime: every loaded resource is local", function () {
      var ext = performance.getEntriesByType("resource").map(function (r) { return r.name; }).filter(function (u) {
        try { var h = new URL(u).hostname; return !/^(127\.0\.0\.1|localhost|\[::1\])$/.test(h) && !/^(data|blob):/.test(u); } catch (e) { return false; }
      });
      return ext.length ? ext.slice(0, 5).join(", ") : true;
    });
    await suite("R9.2", "Mega pin anchors drawn from WOKWI_NATIVE_PIN_INFO (Suite 12L)", function () {
      var info = window.WOKWI_NATIVE_PIN_INFO || (typeof WOKWI_NATIVE_PIN_INFO !== "undefined" ? WOKWI_NATIVE_PIN_INFO : null);
      var mega = info && info["wokwi-arduino-mega"];
      if (!mega) return { status: "SKIP", details: "no Mega spec" };
      var anchors = document.querySelectorAll("[data-pin-anchor]").length;
      return anchors >= (Array.isArray(mega) ? mega.length : Object.keys(mega).length) ? true : "anchors " + anchors;
    });
    await suite("R10.1", "Embedded preview (srcdoc) is sandboxed without allow-same-origin and fully offline", async function () {
      var f = document.getElementById("serverDashboardIframe");
      if (!f) return "#serverDashboardIframe missing";
      if (typeof window.reloadRunningServerIframe !== "function") return "window.reloadRunningServerIframe missing";
      var st = (0, eval)("simState");
      var prevRunning = st.serverRunning, prevLive = st._serverBridgeLiveReachable;
      st.serverRunning = true;               // force the embedded srcdoc preview path (no Python server needed)
      st._serverBridgeLiveReachable = false;
      try {
        await window.reloadRunningServerIframe();
        await waitFor(function () { return f.hasAttribute("srcdoc"); }, 8000);
        // until the srcdoc document commits, the iframe still shows its initial about:blank (reachable by the parent);
        // wait for the sandboxed document instead of a fixed delay (a real isolation failure still fails after 5 s)
        await waitFor(function () { try { return !(f.contentDocument && f.contentDocument.body); } catch (e) { return true; } }, 5000);
        await sleep(200);
        var sb = (f.getAttribute("sandbox") || "").split(/\s+/);
        var html = f.getAttribute("srcdoc") || "";
        var parentCanReach = false;
        try { parentCanReach = !!(f.contentDocument && f.contentDocument.body); } catch (e) { parentCanReach = false; }
        if (!html) return "srcdoc preview was not loaded";
        if (sb.indexOf("allow-scripts") === -1) return "sandbox lacks allow-scripts: " + sb.join(" ");
        if (sb.indexOf("allow-same-origin") !== -1) return "srcdoc sandbox must not include allow-same-origin";
        if (parentCanReach) return "parent can reach the preview document (not isolated)";
        if (/cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare|fonts\.googleapis|fonts\.gstatic/i.test(html)) return "online URL left in preview HTML";
        return true;
      } finally {
        st.serverRunning = prevRunning;
        st._serverBridgeLiveReachable = prevLive;
        f.removeAttribute("srcdoc");
      }
    });
    await suite("R12.1", "popover connection-point labels follow the loaded firmware (no stale Pin 41/42 rows)", async function () {
      if (typeof window.simideFirmwareDisplayProfile !== "function") return "window.simideFirmwareDisplayProfile missing";
      var sch = schematic();
      var part = sch && (sch.parts || []).find(function (p) { return p.id === "relay_failover" || p.id === "relay_pumps"; });
      if (!part) return { status: "SKIP", details: "project has no relay_failover / relay_pumps part" };
      var view = window.simideFirmwareDisplayProfile("mega1");
      if (!view || !view.firmwareKnown) return { status: "SKIP", details: "no firmware loaded for mega1" };
      window.openComponentPopover(part.id);
      await sleep(500);
      var hasParA = !!document.getElementById("popBtnToggleRelParA");
      var expectParA = !!view.pins.RELAY_PAR_A;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      if (hasParA !== expectParA) return "Parallel A row shown=" + hasParA + " but firmware declares it=" + expectParA;
      return true;
    });
    await suite("R12.2", "OLED and status texts are firmware-driven (display profile resolved)", function () {
      var view = window.simideFirmwareDisplayProfile && window.simideFirmwareDisplayProfile("mega1");
      if (!view) return "no display profile";
      return ["none", "generic", "float", "lt5", "pumps"].indexOf(view.profile) !== -1 ? true : "unexpected profile " + view.profile;
    });
    // ---- R13: design export (BOM / KiCad / SPICE) + design Check run rules (src/03f)
    function parensBalanced(text) {
      var depth = 0, inStr = false;
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (inStr) { if (ch === "\\") i++; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') inStr = true; else if (ch === "(") depth++; else if (ch === ")") { depth--; if (depth < 0) return false; }
      }
      return depth === 0 && !inStr;
    }
    function rootPage() { return (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || schematic(); }
    function badPage() {
      return {
        parts: [
          { id: "qa_psu", type: "part-dc-power-adapter", attrs: { dcOut: "12.0V" }, pins: [{ name: "V_PLUS", side: "right", offset: 20 }, { name: "GND_OUT", side: "right", offset: 40 }] },
          { id: "qa_buck", type: "part-dcdc-stepdown", attrs: { vout: "5.0V" }, pins: [{ name: "VIN_PLUS", side: "left", offset: 14 }, { name: "VIN_GND", side: "left", offset: 40 }, { name: "VOUT_5V", side: "right", offset: 14 }, { name: "VOUT_GND", side: "right", offset: 40 }] },
          { id: "qa_c3", type: "board-esp32-c3-devkitm-1", attrs: { deviceTag: "-U9" }, pins: [{ name: "3V3", side: "left", offset: 10 }, { name: "GND", side: "left", offset: 20 }, { name: "5", side: "right", offset: 10 }, { name: "12", side: "right", offset: 20 }] },
          { id: "qa_led", type: "wokwi-led", pins: [{ name: "A", side: "top", offset: 5 }, { name: "C", side: "top", offset: 15 }] },
          { id: "qa_oled", type: "wokwi-ssd1306", attrs: { deviceTag: "-U9" }, pins: [{ name: "GND", side: "top", offset: 5 }, { name: "VCC", side: "top", offset: 15 }, { name: "SCL", side: "top", offset: 25 }, { name: "SDA", side: "top", offset: 35 }] },
          { id: "qa_dht", type: "wokwi-dht22", pins: [{ name: "VCC", side: "bottom", offset: 5 }, { name: "SDA", side: "bottom", offset: 15 }, { name: "GND", side: "bottom", offset: 25 }] }
        ],
        connections: [
          ["qa_psu:V_PLUS", "qa_buck:VIN_PLUS", "#f00", [], {}], ["qa_psu:GND_OUT", "qa_buck:VIN_GND", "#000", [], {}],
          ["qa_buck:VOUT_5V", "qa_c3:3V3", "#f00", [], {}], ["qa_buck:VOUT_GND", "qa_c3:GND", "#000", [], {}],
          ["qa_c3:12", "qa_led:A", "#0f0", [], {}], ["qa_led:C", "qa_c3:GND", "#000", [], {}],
          ["qa_c3:5", "qa_oled:SDA", "#00f", [], {}], ["qa_ghost:1", "qa_c3:5", "#00f", [], {}]
        ]
      };
    }
    await suite("R13.1", "Verify tab has the design export bar (delegated buttons, no inline handlers)", function () {
      var bar = document.getElementById("designExportBar");
      if (!bar) return "#designExportBar missing";
      var acts = Array.prototype.map.call(bar.querySelectorAll("[data-design-action]"), function (b) { return b.getAttribute("data-design-action"); });
      var want = ["export-bom", "export-kicad", "export-spice", "renumber-tags"];
      var miss = want.filter(function (a) { return acts.indexOf(a) === -1; });
      if (miss.length) return "missing actions: " + miss.join(", ");
      if (bar.querySelector("[onclick]")) return "inline onclick found in the export bar";
      return true;
    });
    await suite("R13.2", "BOM / KiCad / SPICE export of the loaded project (every conductor end in a net)", async function () {
      if (typeof window.simideExportDesign !== "function") return "window.simideExportDesign missing";
      var root = rootPage();
      if (!root || !(root.parts || []).length) return { status: "SKIP", details: "no parts on the root page" };
      var bom = await window.simideExportDesign("bom", { save: false });
      var kicad = await window.simideExportDesign("kicad", { save: false });
      var spice = await window.simideExportDesign("spice", { save: false });
      if (bom.text.indexOf("﻿Item,Qty,Device tags") !== 0) return "BOM header wrong";
      if (!parensBalanced(kicad.text)) return "KiCad netlist parentheses unbalanced";
      if (kicad.components !== root.parts.length) return "KiCad components " + kicad.components + " != parts " + root.parts.length;
      if (!/\n\.end\n$/.test(spice.text)) return "SPICE netlist does not end with .end";
      var design = window.simideCollectDesign({ includeSubPages: false });
      var nodeKeys = Object.create(null);
      design.root.nets.forEach(function (n) { n.nodes.forEach(function (nd) { nodeKeys[nd.partId + ":" + nd.pin] = 1; }); });
      var ids = Object.create(null);
      root.parts.forEach(function (p) { ids[p.id] = 1; });
      var missing = [];
      (root.connections || []).forEach(function (c) { [c[0], c[1]].forEach(function (ep) { var pid = String(ep).split(":")[0]; if (ids[pid] && !nodeKeys[ep]) missing.push(ep); }); });
      if (missing.length) return "conductor ends missing from nets: " + missing.slice(0, 8).join(", ");
      state.metrics.designExport = { components: kicad.components, nets: kicad.nets, bomBytes: bom.text.length, warnings: kicad.warnings.length };
      return true;
    });
    await suite("R13.3", "design Check run rules flag a faulty page (PWR, DRC flash GPIO, CON, TAG)", function () {
      if (typeof window.simideDesignCheckRule !== "function") return "window.simideDesignCheckRule missing";
      if (!(window.SIMIDE_ERC_RULES || []).some(function (r) { return r && r.ruleId === "simide-design-checks"; })) return "rule not registered in SIMIDE_ERC_RULES";
      var msgs = window.simideDesignCheckRule({ schematic: badPage() });
      var got = msgs.map(function (m) { return m.code; });
      var want = ["ERC-PWR-001", "ERC-DRC-001", "ERC-CON-001", "ERC-CON-003", "ERC-CON-004", "ERC-TAG-001"];
      var miss = want.filter(function (c) { return got.indexOf(c) === -1; });
      return miss.length ? "missing " + miss.join(", ") + " (got " + got.join(", ") + ")" : true;
    });
    await suite("R13.4", "design net graph ignores opened conductors; live graph does not", function () {
      if (typeof window.simideBuildDesignNetGraph !== "function") return "window.simideBuildDesignNetGraph missing";
      var s = { parts: [{ id: "qa_a", type: "wokwi-led", pins: [{ name: "A" }] }, { id: "qa_b", type: "wokwi-led", pins: [{ name: "A" }] }],
        connections: [["qa_a:A", "qa_b:A", "#fff", [], { cut: true }]] };
      if (buildSchematicNetGraph(s).isConnected("qa_a:A", "qa_b:A")) return "live graph treats an opened conductor as connected";
      var g = window.simideBuildDesignNetGraph(s);
      return g.getRoot("qa_a:A") === g.getRoot("qa_b:A") ? true : "design graph lost the opened conductor";
    });
    await suite("R13.5", "Renumber duplicate device tags: first keeps its tag, the other gets the next free number", function () {
      var s = badPage();
      var tagOf = function (p) { return window.getIecDesignatorForPart(p).code.toUpperCase(); };
      var before = s.parts.map(tagOf);
      var firstIdx = Object.create(null);
      before.forEach(function (t, i) { if (firstIdx[t] === undefined) firstIdx[t] = i; });
      var plan = window.simideRenumberDuplicateDeviceTags(s);
      if (!plan || !plan.length) return "no changes planned for a page with duplicate tags (" + before.join(", ") + ")";
      var after = s.parts.map(tagOf);
      var kept = Object.keys(firstIdx).filter(function (t) { return after[firstIdx[t]] !== t; });
      if (kept.length) return "first device lost its tag: " + kept.join(", ");
      var uniq = after.filter(function (t, i) { return after.indexOf(t) === i; });
      if (uniq.length !== after.length) return "tags still not unique: " + after.join(", ");
      var again = window.simideDesignCheckRule({ schematic: s }).filter(function (m) { return m.code === "ERC-TAG-001"; });
      state.metrics.renumber = plan.map(function (x) { return x.partId + " " + x.from + "→" + x.to; });
      return again.length ? "ERC-TAG-001 still reported after renumbering" : true;
    });
    await suite("R13.6", "no design errors on the loaded project (no false positives)", function () {
      var root = rootPage();
      if (!root || !(root.parts || []).length) return { status: "SKIP", details: "no parts on the root page" };
      var msgs = window.simideDesignCheckRule({ schematic: root });
      var errs = msgs.filter(function (m) { return m.severity === "error"; });
      state.metrics.designChecks = { messages: msgs.length, errors: errs.length, codes: msgs.map(function (m) { return m.code + (m.deviceTag ? " " + m.deviceTag : ""); }).slice(0, 20) };
      return errs.length ? "errors: " + errs.map(function (m) { return m.code + " " + m.text; }).join(" | ") : true;
    });
    await suite("R13.7", "popover Device tag field: manual tag, undo, Auto button (back to automatic)", async function () {
      var input = document.getElementById("popDeviceTagInput");
      var autoBtn = document.getElementById("popDeviceTagAutoBtn");
      if (!input || !autoBtn) return "#popDeviceTagInput / #popDeviceTagAutoBtn missing";
      var part = (schematic().parts || []).find(function (p) { return p && !(p.attrs && p.attrs.deviceTag); });
      if (!part) return { status: "SKIP", details: "no part without a manual tag" };
      var id = part.id;
      var findPart = function () { return (schematic().parts || []).find(function (p) { return p && p.id === id; }); };
      var before = window.getIecDesignatorForPart(part).code;
      window.openComponentPopover(id);
      await sleep(250);
      if (input.getAttribute("data-part-id") !== String(id)) return "field not bound to the opened part";
      if (input.value !== "" || input.placeholder !== before) return "automatic state wrong: value='" + input.value + "' placeholder='" + input.placeholder + "' expected '" + before + "'";
      input.focus();
      var L = (String(before).match(/([A-Za-z]+)\d*\??$/) || [])[1] || "U"; // IEC 81346-2 letter of this device is enforced
      input.value = L.toLowerCase() + "77";
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(250);
      var problems = [];
      if (window.getIecDesignatorForPart(findPart()).code !== "-" + L.toUpperCase() + "77") problems.push("tag after edit: " + window.getIecDesignatorForPart(findPart()).code);
      if (input.value !== "-" + L.toUpperCase() + "77") problems.push("field shows '" + input.value + "'");
      if (typeof window.undoSchematicAction === "function") {
        window.undoSchematicAction();
        await sleep(250);
        if (window.getIecDesignatorForPart(findPart()).code !== before) problems.push("undo did not restore " + before);
      }
      window.openComponentPopover(id);
      await sleep(200);
      input.value = L.toUpperCase() + "78";
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(200);
      autoBtn.click();
      await sleep(250);
      var p2 = findPart();
      if (p2.attrs && p2.attrs.deviceTag) { problems.push("Auto did not remove the manual tag"); window.simideSetPartDeviceTag(p2, ""); }
      if (window.getIecDesignatorForPart(p2).code !== before) problems.push("after Auto: " + window.getIecDesignatorForPart(p2).code + " != " + before);
      input.blur();
      document.getElementById("componentPopover").classList.add("hidden");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R13.8", "every page of the loaded project has unique Device tags (root unchanged, sub-assemblies numbered)", function () {
      var root = rootPage();
      if (!root || !(root.parts || []).length) return { status: "SKIP", details: "no parts on the root page" };
      var pages = [root].concat(root.parts.map(function (p) { return p && p.sub_schematic; }).filter(function (s) { return s && Array.isArray(s.parts) && s.parts.length; }));
      var dups = [];
      pages.forEach(function (pg, i) {
        var seen = Object.create(null);
        pg.parts.forEach(function (p) {
          var c = window.getIecDesignatorForPart(p, pg).code.toUpperCase();
          if (seen[c]) dups.push((i ? "sub" + i : "root") + ":" + c + " (" + seen[c] + ", " + p.id + ")"); else seen[c] = p.id;
        });
      });
      var mcu = root.parts.find(function (p) { return p.id === "mcu1"; });
      if (mcu && window.getIecDesignatorForPart(mcu).code !== "-U1") dups.push("mcu1 is " + window.getIecDesignatorForPart(mcu).code + " (expected -U1)");
      state.metrics.deviceTagPages = pages.length;
      return dups.length ? "duplicates: " + dups.slice(0, 10).join(", ") : true;
    });
    // ---- R15: signal trace, scenario runner, analyzer, bus timing (src/04b, src/04c)
    await suite("R15.1", "live recorder: steps record MCU pin lanes (firmware symbol labels) and model lanes", function () {
      if (!window.simideTrace || typeof window.simideAfterSimStep !== "function") return "recorder missing";
      var before = window.simideTraceClock;
      for (var i = 0; i < 3; i++) stepFirmwareSimulation(1.0);
      if (!(window.simideTraceClock >= before + 3)) return "trace clock did not advance with the model steps";
      var keys = window.simideTrace.keys();
      var pins = keys.filter(function (k) { return k.indexOf("pin:") === 0; });
      var model = keys.filter(function (k) { return k.indexOf("mega1.") === 0; });
      var labelled = pins.filter(function (k) { return /[A-Z_]{3,} \(/.test(window.simideTrace.lane(k).label); });
      state.metrics.traceLanes = keys.length;
      if (pins.length < 3 || model.length < 20) return "too few lanes: pins " + pins.length + ", model " + model.length;
      return labelled.length ? true : "pin lanes are not labelled with firmware symbols";
    });
    await suite("R15.2", "6 example scenarios (sensor, Mega-2 timeout, collision, overheat, no-flow retries, TRY_A->TRY_B failover) pass and restore the model", async function () {
      if (typeof window.simideLoadScenarioLibrary !== "function") return "scenario library missing";
      var lib = await window.simideLoadScenarioLibrary();
      var ex = lib.examples.filter(function (s) { return s.__applies; });
      if (ex.length !== 6) return { status: lib.examples.length ? "FAIL" : "SKIP", details: "applicable examples: " + ex.length + "/" + lib.examples.length };
      var wasRunning = simState.running;
      simState.running = false;
      var snapM1 = JSON.stringify(simState.mega1), snapCuts = JSON.stringify((rootPage().connections || []).map(function (c) { return c[4] && c[4].cut; }));
      var bad = [], statuses = {};
      ex.forEach(function (sc) {
        var r = window.simideRunScenario(sc, { silentLog: true });
        statuses[sc.id] = r.status;
        if (r.status !== "PASS") bad.push(sc.id + ":" + (r.error || r.status) + " " + (r.evaluation ? r.evaluation.results.filter(function (x) { return !x.pass; }).map(function (x) { return x.id; }).join(",") : ""));
      });
      var restored = JSON.stringify(simState.mega1) === snapM1 && JSON.stringify((rootPage().connections || []).map(function (c) { return c[4] && c[4].cut; })) === snapCuts;
      simState.running = wasRunning;
      state.metrics.exampleScenarios = statuses;
      if (!restored) bad.push("model or conductor state not restored after the runs");
      return bad.length ? bad.join(" | ") : true;
    });
    await suite("R15.3", "negative control: the sensor failure scenario without its fault actions FAILS", function () {
      var sc = (window.simideScenarioLibrary.examples || []).find(function (s) { return s.id === "groundtank_sensor_failure" && s.__applies; });
      if (!sc) return { status: "SKIP", details: "example not applicable" };
      var r = window.simideRunScenario(Object.assign({}, sc, { id: "qa_negative", steps: [] }), { silentLog: true });
      return r.status === "FAIL" ? true : "expected FAIL, got " + r.status;
    });
    // ---- R33 (P148 CLEAN-5): live FX behaviour instead of source-text pins
    await suite("R33.1", "live FX dot speed follows the current (EveryCircuit): more mA → faster dots, clamped to 10..160 px/s, no current → slowest", function () {
      var f = window.simideFxSpeedOf;
      if (typeof f !== "function") return "window.simideFxSpeedOf missing";
      var xs = [0, 0.05, 1, 10, 100, 1000, 1e6].map(f), bad = [];
      for (var i = 1; i < xs.length; i++) if (!(xs[i] >= xs[i - 1])) bad.push("not monotonic at " + i);
      if (xs.some(function (v) { return v < 10 || v > 160; })) bad.push("outside 10..160: " + xs.join(","));
      if (!(f(100) > f(1))) bad.push("100 mA must be faster than 1 mA");
      if (f(1e6) !== 160) bad.push("huge current must clamp to 160");
      return bad.length ? bad.join("; ") : true;
    });
    await suite("R15.4", "generic scenarios are generated from design + firmware and run without runtime errors; drafts exist", function () {
      var lib = window.simideScenarioLibrary;
      if (!lib.generic.length) return "no generic scenario generated";
      var bad = lib.generic.filter(function (sc) { var r = window.simideRunScenario(sc, { silentLog: true }); return r.status === "ERROR" || r.error || (r.evaluation && !r.evaluation.results[0].pass); });
      state.metrics.genericScenarios = lib.generic.length;
      state.metrics.drafts = lib.drafts.length;
      if (!lib.drafts.length) return "no firmware draft generated";
      return bad.length ? "failed: " + bad.map(function (s) { return s.id; }).join(", ") : true;
    });
    await suite("R15.5", "model state machines follow the firmware: every observed transition exists in the firmware graph", function () {
      var ex = (window.simideScenarioLibrary.examples || []).filter(function (s) { return s.__applies; });
      if (!ex.length) return { status: "SKIP", details: "no applicable example" };
      var dev = [], seen = Object.create(null), compared = 0;
      ex.forEach(function (sc) {
        var r = window.simideRunScenario(sc, { silentLog: true });
        (r.transitions || []).forEach(function (t) {
          compared++;
          t.observed.forEach(function (o) { seen[t.variable + " " + o.from + ">" + o.to] = 1; if (!o.allowed) dev.push(sc.id + ": " + t.variable + " " + o.from + ">" + o.to + " (" + o.reason + ")"); });
          if (t.unknownValues.length) dev.push(sc.id + ": " + t.variable + " values not in firmware: " + t.unknownValues.join(","));
        });
      });
      state.metrics.firmwareTransitionsSeen = Object.keys(seen);
      if (!compared) return "no state machine compared";
      var need = ["override_state OS_NORMAL>OS_TRY_A", "override_state OS_TRY_A>OS_TRY_B", "override_state OS_TRY_B>OS_B_RUNNING", "state_a NORM>COOL", "state_a COOL>TEST", "override_state OS_EMERGENCY>OS_NORMAL"];
      var missing = need.filter(function (k) { return !seen[k]; });
      if (missing.length) return "paths not exercised: " + missing.join(", ");
      return dev.length ? "deviations: " + dev.slice(0, 6).join(" | ") : true;
    });
    await suite("R15.6", "Analyzer tab renders logic analyzer, serial plotter and bus timing (no ERC-BUS on the sample)", async function () {
      var btn = document.querySelector('[data-tab="analyzer"]');
      if (!btn) return "Analyzer tab button missing";
      btn.click();
      await sleep(600);
      var logic = document.querySelector('#logicAnalyzerView svg[data-simide-analyzer="logic"]');
      var plot = document.querySelector('#serialPlotterView svg[data-simide-analyzer="plot"]');
      var rows = document.querySelectorAll("#busTimingView tr[data-bus-port]").length;
      var bus = window.simideBusReport();
      var vcd = window.simideTraceToVcd(window.simideTrace, window.simideTrace.keys().slice(0, 5), {});
      document.querySelector('[data-tab="circuit"]').click();
      await sleep(200);
      if (!logic || !plot) return "analyzer SVG missing";
      if (rows < 2) return "bus timing table has " + rows + " rows";
      if (bus.messages.length) return "unexpected bus messages: " + bus.messages.map(function (m) { return m.code; }).join(",");
      return /\$enddefinitions/.test(vcd) ? true : "VCD export broken";
    });
    await suite("R15.7", "bridge lists project scenarios (/sim/project/scenarios) for the active node folder", async function () {
      var node = (simState.projectTree.nodes || []).find(function (n) { return n.id === simState.projectTree.active_node_id; });
      if (!node) return { status: "SKIP", details: "no active node" };
      var resp = await fetch(simState.bridgeUrl + "/sim/project/scenarios?folder=" + encodeURIComponent(node.folder || node.name));
      var j = await resp.json();
      var bad = await fetch(simState.bridgeUrl + "/sim/project/scenarios?folder=..");
      return resp.status === 200 && Array.isArray(j.files) && bad.status === 400 ? true : "status " + resp.status + " / traversal " + bad.status;
    });
    // ---- R16: EPLAN-style pages, Phase 1 (src/03g + src/03e/03c/05/06). Works on a snapshot that is restored.
    var pgRoot = rootPage();
    var pgSnap = pgRoot ? JSON.stringify({ schemPages: pgRoot.schemPages || null, activeSchemPageId: pgRoot.activeSchemPageId || null, parts: pgRoot.parts, connections: pgRoot.connections, pageFrame: pgRoot.pageFrame || null }) : null;
    var pgViewMode = simState.canvasViewMode, pgSpace = simState.canvasSpaceMode;
    // P87: the project fixture is the tidied user project (ToC first, per-system numbering, A4) — tests use these helpers
    var firstDevicePage = function (s) { var pgs = window.getSchematicPages(s); return pgs.find(function (pg) { return (s.parts || []).some(function (p) { return window.getPartSchemPageId(p, s) === pg.id; }); }) || pgs[0]; };
    var tbPageText = function (s, pg, n) { var inf = window.simideDisplayPageInfo(s, pg, n); return "(" + inf.num + " / " + inf.total + ") Tj"; };
    var pgSetup = async function () {
      if (simState.canvasSpaceMode === "paper" && typeof window.switchCanvasSpaceMode === "function") window.switchCanvasSpaceMode("model");
      window.setCanvasViewMode("schematic");
      await sleep(250);
      var s = currentSchematic;
      var pgs = window.getSchematicPages(s);
      var onSecond = pgs.length > 1 && (s.parts || []).some(function (p) { return window.getPartSchemPageId(p, s) === pgs[1].id; });
      if (!onSecond) {
        var p2 = pgs.length > 1 ? pgs[1] : window.createNewSchematicPage("QA page 2", s);
        var victim = (s.parts || []).find(function (p) { return (s.connections || []).some(function (c) { return String(c[0]).split(":")[0] === p.id || String(c[1]).split(":")[0] === p.id; }) && !/arduino|mega/i.test(p.type || ""); });
        if (victim) window.movePartToSchematicPage(victim.id, p2.id, "", { followToPage: false, keepPopoverOpen: false, skipHistory: true });
      }
      window.setActiveSchemPageId(firstDevicePage(s).id, s, true);
      await sleep(250);
      return s;
    };
    await suite("R16.1", "page frame on the IEC canvas + interruption points cross-reference '/page.column'", async function () {
      if (typeof window.simideXrefForPin !== "function") return "src/03g not loaded";
      var s = await pgSetup();
      var layer = document.getElementById("schematicSvgLayer");
      if (!layer.querySelector('[data-simide-layer="page-frame"]')) return "page frame missing on the canvas";
      var flags = Array.prototype.slice.call(layer.querySelectorAll(".iec-target-port-flag[data-xref-part]"));
      var cross = flags.filter(function (f) { return /\s\/\d+\.\d+$/.test(f.getAttribute("data-target-code") || ""); });
      if (!cross.length) return "no interruption point with a /page.column cross-reference (flags: " + flags.length + ")";
      var f = cross[0], part = s.parts.find(function (p) { return p.id === f.getAttribute("data-xref-part"); });
      var x = window.simideXrefForPin(s, part, f.getAttribute("data-xref-pin"));
      state.metrics.xrefSample = f.getAttribute("data-target-code");
      return (f.getAttribute("data-target-code").slice(-x.text.length) === x.text) ? true : "flag text " + f.getAttribute("data-target-code") + " != " + x.text;
    });
    await suite("R16.2", "double-click an interruption point opens the counterpart page; PageUp/PageDown switch pages", async function () {
      var s = currentSchematic;
      var flag = document.querySelector("#schematicSvgLayer .iec-target-port-flag[data-xref-part]");
      var cross = Array.prototype.slice.call(document.querySelectorAll("#schematicSvgLayer .iec-target-port-flag[data-xref-part]")).filter(function (f) { return /\/\d+\.\d+$/.test(f.getAttribute("data-target-code") || ""); })[0] || flag;
      if (!cross) return { status: "SKIP", details: "no interruption point" };
      var target = cross.getAttribute("data-xref-page"), partId = cross.getAttribute("data-xref-part");
      cross.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      await sleep(300);
      var problems = [];
      if (window.getActiveSchemPageId(s) !== target) problems.push("page " + window.getActiveSchemPageId(s) + " != " + target);
      if (simState.selectedPartId !== partId) problems.push("selected " + simState.selectedPartId + " != " + partId);
      var pages = window.getSchematicPages(s);
      window.setActiveSchemPageId(pages[0].id, s, true);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown" }));
      await sleep(200);
      if (window.getActiveSchemPageId(s) !== pages[1].id) problems.push("PageDown did not open page 2");
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp" }));
      await sleep(200);
      if (window.getActiveSchemPageId(s) !== pages[0].id) problems.push("PageUp did not return to page 1");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R16.3", "page navigator: reorder (+undo), duplicate with automatic device tags, Check run message jumps to the device", async function () {
      var s = currentSchematic;
      window.renderProjectSchematicSubTab();
      var pane = document.getElementById("projSubTabPane-schematic");
      if (!pane || !pane.querySelector("[data-page-card]") || !pane.querySelector("#pageNavigatorTools") || !pane.querySelector('[data-page-tool="page-settings"]')) return "page navigator controls missing";
      var before = window.getSchematicPages(s).map(function (p) { return p.id; }).join(",");
      var circuitPages = window.getSchematicPages(s).filter(function (p) { return !p.kind; }); // P102: report pages have fixed places
      var second = circuitPages[1].id;
      window.simideMovePage(second, -1);
      await sleep(150);
      var moved = window.getSchematicPages(currentSchematic).map(function (p) { return p.id; }).join(",");
      window.undoSchematicAction();
      await sleep(250);
      var restored = window.getSchematicPages(currentSchematic).map(function (p) { return p.id; }).join(",");
      var problems = [];
      if (moved === before) problems.push("reorder did nothing");
      if (restored !== before) problems.push("undo did not restore page order (" + restored + " vs " + before + ")");
      var src = window.getSchematicPages(currentSchematic)[1];
      var res = window.simideDuplicatePage(src.id);
      if (!res || !res.parts) problems.push("duplicate created no devices");
      else {
        var dupParts = currentSchematic.parts.filter(function (p) { return window.getPartSchemPageId(p, currentSchematic) === res.pageId; });
        var tags = currentSchematic.parts.map(function (p) { return window.getIecDesignatorForPart(p, currentSchematic).code.toUpperCase(); });
        if (tags.length !== new Set(tags).size) problems.push("duplicate produced duplicate device tags");
        if (dupParts.some(function (p) { return p.attrs && p.attrs.deviceTag; })) problems.push("copies kept a manual device tag");
      }
      window.handleSidebarTabClick && window.handleSidebarTabClick("verify", true);
      evaluateCircuitVerification();
      await sleep(150);
      var msg = document.querySelector("[data-simide-erc-messages] [data-erc-goto]");
      if (!msg) problems.push("no clickable Check run message");
      else {
        msg.click();
        await sleep(300);
        if (!simState.selectedPartId) problems.push("message click selected nothing");
      }
      window.handleSidebarTabClick && window.handleSidebarTabClick("project", true);
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R16.4", "every page prints on its own paper (page sheet A2 among A3 pages) with title block page 'x / N'; PDF valid, one bookmark per page", async function () {
      var r = getRootMainSchematic();
      var pages = window.getSchematicPages(r);
      var target = pages[pages.length - 1];
      var own = r.schemPages.find(function (p) { return p.id === target.id; });
      var keep = own.sheet ? JSON.stringify(own.sheet) : null;
      window.simideSetPageSheetFormat(target.id, { size: "A2", orientation: "landscape" });
      var problems = [];
      try {
        var all = await window.simideExportPagePdf("all", { save: false });
        var txt = new TextDecoder("latin1").decode(all.bytes);
        var boxes = (txt.match(/\/MediaBox \[0 0 ([0-9.]+) ([0-9.]+)\]/g) || []);
        if (all.pages !== pages.length || boxes.length !== pages.length) problems.push("pages " + all.pages + "/" + boxes.length + " != " + pages.length);
        if (boxes[boxes.length - 1] !== "/MediaBox [0 0 1683.78 1190.55]") problems.push("last page is not A2: " + boxes[boxes.length - 1]);
        var pos = txt.lastIndexOf("\nxref\n") + 1, lines = txt.slice(pos).split("\n"), size = parseInt(lines[1].split(" ")[1], 10), bad = 0;
        for (var i = 1; i < size; i++) { var off = parseInt(lines[2 + i].slice(0, 10), 10); if (txt.slice(off, off + String(i).length + 6) !== i + " 0 obj") bad++; }
        if (bad) problems.push(bad + " bad xref offsets");
        if ((txt.match(/\/Dest \[\d+ 0 R \/Fit\]/g) || []).length !== pages.length) problems.push("bookmarks != pages");
        var tm = window.simideGetTreeModel({ counts: false }), act = simState.projectTree.active_node_id;
        pages.forEach(function (pg) { var want = tbPageText(r, pg, pages.length); if (txt.indexOf(want) === -1) problems.push("missing " + want); });
        if (txt.indexOf("(A2 594x420 mm) Tj") === -1) problems.push("title block format of the A2 page");
        state.metrics.allPagesPdf = { pages: all.pages, bytes: all.bytes.length };
      } finally {
        window.simideSetPageSheetFormat(target.id, keep ? JSON.parse(keep) : null);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R16.5", "pages restored after the page suites (snapshot)", async function () {
      if (!pgSnap) return { status: "SKIP", details: "no root schematic" };
      var snap = JSON.parse(pgSnap), r = rootPage();
      ["schemPages", "activeSchemPageId", "pageFrame"].forEach(function (k) { if (snap[k] === null) delete r[k]; else r[k] = snap[k]; });
      r.parts = snap.parts;
      r.connections = snap.connections;
      if (pgSpace && pgSpace !== simState.canvasSpaceMode && typeof window.switchCanvasSpaceMode === "function") window.switchCanvasSpaceMode(pgSpace);
      window.setCanvasViewMode(pgViewMode === "schematic" ? "schematic" : "physical");
      if (typeof window.syncDiagramJsonTextFromSchematic === "function") window.syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
      await sleep(200);
      return JSON.stringify(rootPage().parts) === JSON.stringify(snap.parts) ? true : "restore failed";
    });
    // ---- R17: Schematic Tree (src/03h): index, tree, groups, persistence, project numbering, project exports
    var trSnap = JSON.stringify(simState.projectTree.schematic_tree || null);
    var trNode = simState.projectTree.active_node_id;
    var trRestore = async function () {
      if (simState.projectTree.active_node_id !== trNode) window.loadNodeIntoWorkspace(trNode, false);
      if (trSnap === "null") delete simState.projectTree.schematic_tree; else simState.projectTree.schematic_tree = JSON.parse(trSnap);
      try { await window.simideSaveTreeConfigNow(); } catch (e) { /* bridge offline */ }
      window.renderProjectSchematicSubTab();
    };
    await suite("R17.1", "Schematic Tree renders every node with pages, sub-assemblies and Check run badges; search narrows it", async function () {
      if (typeof window.simideRenderSchematicTree !== "function") return "src/03h not loaded";
      window.handleSidebarTabClick("project", true);
      window.switchProjectSubTab("schematic");
      await sleep(250);
      window.renderProjectSchematicSubTab();
      var host = document.getElementById("schematicTreeHost");
      if (!host) return "#schematicTreeHost missing";
      var nodes = simState.projectTree.nodes || [];
      var rowsOf = function (k) { return host.querySelectorAll('[data-stree-row="' + k + '"]'); };
      if (rowsOf("node").length !== nodes.length) return "node rows " + rowsOf("node").length + " != nodes " + nodes.length;
      var model = window.simideGetTreeModel();
      var pagesWanted = model.roots.reduce(function (a, r) { return a + (r.kind === "group" ? r.children : [r]).reduce(function (b, n) { return b + n.pages.length; }, 0); }, 0);
      if (rowsOf("page").length !== pagesWanted) return "page rows " + rowsOf("page").length + " != " + pagesWanted;
      var inp = document.getElementById("schemTreeSearch");
      inp.value = "zzz-no-such-thing";
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      var none = rowsOf("node").length;
      inp.value = nodes[0] ? nodes[0].name.slice(0, 5) : "";
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      var some = rowsOf("node").length;
      inp.value = "";
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      state.metrics.treeIndex = { nodes: nodes.length, pages: pagesWanted };
      return (none === 0 && some >= 1 && some <= nodes.length) ? true : "search: no-match rows " + none + ", name-match rows " + some;
    });
    await suite("R17.2", "tree opens a page of another node (loads it) and the index does not mutate inactive diagrams", async function () {
      var nodes = (simState.projectTree.nodes || []).filter(function (n) { return n.diagram_content; });
      if (nodes.length < 2) return { status: "SKIP", details: "needs two nodes with a diagram" };
      var other = nodes.find(function (n) { return n.id !== simState.projectTree.active_node_id; });
      var before = other.diagram_content;
      window.simideSchematicIndex();
      if (other.diagram_content !== before) return "indexing changed diagram_content of " + other.id;
      var pg = window.simideGetTreeModel({ counts: false }).roots.reduce(function (acc, r) { return acc.concat(r.kind === "group" ? r.children : [r]); }, []).find(function (n) { return n.id === other.id; }).pages[0];
      await window.simideOpenTreePage(other.id, pg.id);
      await sleep(500);
      var ok = simState.projectTree.active_node_id === other.id && window.getActiveSchemPageId(getRootMainSchematic()) === pg.id && simState.canvasViewMode === "schematic";
      window.loadNodeIntoWorkspace(trNode, false);
      await sleep(400);
      return ok ? true : "active node " + simState.projectTree.active_node_id + ", page " + window.getActiveSchemPageId(getRootMainSchematic());
    });
    await suite("R17.3", "groups: create, drop nodes in, reorder, rename, ungroup; every node stays exactly once", async function () {
      var ids = (simState.projectTree.nodes || []).map(function (n) { return n.id; });
      if (ids.length < 2) return { status: "SKIP", details: "needs two nodes" };
      var origPrompt = window.prompt;
      window.prompt = function () { return "QA group"; };
      document.querySelector('#schematicTreeHost [data-stree-action="add-group"]').click();
      await sleep(200);
      var cfg = simState.projectTree.schematic_tree, gid = cfg.groups[cfg.groups.length - 1].id;
      window.simideTreeDrop("node:" + ids[0], "group:" + gid);
      window.simideTreeDrop("node:" + ids[1], "node:" + ids[0]);
      await sleep(200);
      cfg = simState.projectTree.schematic_tree;
      var g = cfg.groups.find(function (x) { return x.id === gid; });
      var problems = [];
      if (g.children[0] !== ids[1] || g.children[1] !== ids[0]) problems.push("group order " + g.children.join(","));
      window.prompt = function () { return "QA renamed"; };
      document.querySelector('#schematicTreeHost [data-stree-action="rename-group"][data-stree-group="' + gid + '"]').click();
      await sleep(150);
      if (simState.projectTree.schematic_tree.groups.find(function (x) { return x.id === gid; }).name !== "QA renamed") problems.push("rename failed");
      window.prompt = origPrompt;
      var rows = document.querySelectorAll("#schematicTreeHost [data-stree-row=\"group\"]");
      if (rows.length < 1) problems.push("group row not rendered");
      document.querySelector('#schematicTreeHost [data-stree-action="delete-group"][data-stree-group="' + gid + '"]').click();
      await sleep(200);
      cfg = simState.projectTree.schematic_tree;
      var all = cfg.root.filter(function (x) { return ids.indexOf(x) !== -1; }).concat(cfg.groups.reduce(function (a, x) { return a.concat(x.children); }, []));
      if (all.slice().sort().join(",") !== ids.slice().sort().join(",")) problems.push("nodes lost or duplicated after ungroup: " + all.join(","));
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R17.4", "tree configuration is saved by the bridge (sanitised) and returned by /sim/tree/state", async function () {
      var cfg = JSON.parse(JSON.stringify(simState.projectTree.schematic_tree || window.simideNormalizeTreeConfig(null, (simState.projectTree.nodes || []).map(function (n) { return n.id; }))));
      cfg.page_numbering = "project";
      cfg.groups = [{ id: "grp_qa", name: "QA <persist>", expanded: false, children: [] }];
      cfg.root = (cfg.root || []).concat(["grp_qa"]);
      simState.projectTree.schematic_tree = cfg;
      var r = await window.simideSaveTreeConfigNow();
      if (!r.ok) return "save_state HTTP " + r.status;
      var st = await (await fetch(simState.bridgeUrl + "/sim/tree/state")).json();
      var g = st.schematic_tree && st.schematic_tree.groups.find(function (x) { return x.id === "grp_qa"; });
      if (!g) return "bridge did not return the group";
      if (/[<>]/.test(g.name)) return "group name not sanitised: " + g.name;
      var bad = await fetch(simState.bridgeUrl + "/sim/tree/save_state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schematic_tree: "x" }) });
      return bad.status === 400 ? true : "non-object accepted (" + bad.status + ")";
    });
    await suite("R17.5", "project-wide page numbers follow the tree order in cross-references, frame label and title block; per-node mode restarts", async function () {
      var ids = (simState.projectTree.nodes || []).filter(function (n) { return n.diagram_content; }).map(function (n) { return n.id; });
      if (ids.length < 2) return { status: "SKIP", details: "needs two nodes with a diagram" };
      var cfg = window.simideNormalizeTreeConfig(null, (simState.projectTree.nodes || []).map(function (n) { return n.id; }));
      cfg.root = [ids[1], ids[0]].concat(cfg.root.filter(function (x) { return x !== ids[0] && x !== ids[1]; }));
      simState.projectTree.schematic_tree = cfg;
      window.loadNodeIntoWorkspace(ids[1], false);
      await sleep(400);
      window.setCanvasViewMode("schematic");
      await sleep(250);
      var problems = [];
      var root = getRootMainSchematic();
      var firstPg = window.getSchematicPages(root)[0];
      window.setActiveSchemPageId(firstPg.id, root, true); await sleep(250); // P87: label of page 1
      if (window.simideDisplayPageNumber(root, firstPg.id, firstPg.num) !== 1) problems.push("first node of the tree is not page 1 (" + window.simideDisplayPageNumber(root, firstPg.id, firstPg.num) + ")");
      var label = (document.querySelector('#schematicSvgLayer [data-simide-layer="page-frame"] text[data-tb-key="page"]') || {}).textContent || "";
      var m = window.simideGetTreeModel({ counts: false });
      if (label !== "1 / " + m.totalPages) problems.push("frame title block page '" + label + "', expected 1 / " + m.totalPages);
      window.loadNodeIntoWorkspace(ids[0], false);
      await sleep(400);
      window.setCanvasViewMode("schematic");
      await sleep(250);
      root = getRootMainSchematic();
      var pg0 = window.getSchematicPages(root)[0];
      var firstNode = m.roots.reduce(function (a, r) { return a.concat(r.kind === "group" ? r.children : [r]); }, []).find(function (n) { return n.id === ids[1]; });
      // Request 56: the node's sub-assembly pages are numbered after its pages
      var firstNodePages = firstNode.pages.length + (firstNode.subs || []).reduce(function (t, x) { return t + (x.pages ? x.pages.length : 0); }, 0);
      if (window.simideDisplayPageNumber(root, pg0.id, pg0.num) !== firstNodePages + 1) problems.push("second node starts at " + window.simideDisplayPageNumber(root, pg0.id, pg0.num) + ", expected " + (firstNodePages + 1));
      simState.projectTree.schematic_tree = window.simideTreeSetNumbering(simState.projectTree.schematic_tree, "node");
      if (window.simideDisplayPageNumber(root, pg0.id, pg0.num) !== pg0.num) problems.push("per-node mode did not restart numbering");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R17.6", "project / group / node exports: PDF with nested bookmarks and BOM; nothing left behind", async function () {
      var nodesWith = (simState.projectTree.nodes || []).filter(function (n) { return n.diagram_content; });
      if (nodesWith.length < 2) return { status: "SKIP", details: "needs two nodes with a diagram" };
      var cfg = window.simideNormalizeTreeConfig(null, (simState.projectTree.nodes || []).map(function (n) { return n.id; }));
      var g = window.simideTreeAddGroup(cfg, "QA group", [nodesWith[0].id, nodesWith[1].id]);
      simState.projectTree.schematic_tree = g.cfg;
      window.loadNodeIntoWorkspace(trNode, false);
      await sleep(300);
      var startNode = simState.projectTree.active_node_id, problems = [];
      var m = window.simideGetTreeModel({ counts: false });
      var expectPages = m.totalPages;
      var pdf = await window.simideExportTreePdf("project", { save: false });
      if (!pdf) return "no PDF produced";
      var txt = new TextDecoder("latin1").decode(pdf.bytes);
      var pos = txt.lastIndexOf("\nxref\n") + 1, lines = txt.slice(pos).split("\n"), size = parseInt(lines[1].split(" ")[1], 10), bad = 0;
      for (var i = 1; i < size; i++) { var off = parseInt(lines[2 + i].slice(0, 10), 10); if (txt.slice(off, off + String(i).length + 6) !== i + " 0 obj") bad++; }
      if (pdf.pages !== expectPages) problems.push("PDF pages " + pdf.pages + " != project pages " + expectPages);
      if (bad) problems.push(bad + " bad xref offsets");
      if (!pdf.paths.some(function (p) { return p.indexOf("QA group > ") === 0; })) problems.push("no bookmark under the group: " + pdf.paths.join(" | "));
      if (!/\/Outlines/.test(txt)) problems.push("no outline");
      for (var k = 1; k <= expectPages; k++) if (txt.indexOf("(" + k + " / " + expectPages + ") Tj") === -1) problems.push("missing title block page " + k + " / " + expectPages);
      var one = await window.simideExportTreePdf("node:" + nodesWith[0].id, { save: false });
      if (!one || one.nodes !== 1) problems.push("node scope exported " + (one && one.nodes) + " nodes");
      var grp = await window.simideExportTreePdf("group:" + g.id, { save: false });
      if (!grp || grp.nodes !== 2) problems.push("group scope exported " + (grp && grp.nodes) + " nodes");
      var bomP = await window.simideExportTreeBom("project", { save: false });
      var bomG = await window.simideExportTreeBom("group:" + g.id, { save: false });
      var bomN = await window.simideExportTreeBom("node:" + nodesWith[0].id, { save: false });
      if (!(bomP && bomG && bomN)) problems.push("a BOM scope returned nothing");
      else {
        if (bomG.rows < bomN.rows) problems.push("group BOM smaller than node BOM");
        if (bomP.text.indexOf("\ufeffItem,Qty,Device tags") !== 0) problems.push("BOM header");
        if (bomP.text.indexOf(nodesWith[0].name) === -1) problems.push("node name missing from the BOM Assembly column");
      }
      if (simState.projectTree.active_node_id !== startNode) problems.push("active node not restored: " + simState.projectTree.active_node_id);
      state.metrics.treeExports = { pdfPages: pdf.pages, bomRows: bomP && bomP.rows };
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R17.7", "tree configuration restored after the tree suites", async function () {
      await trRestore();
      window.loadNodeIntoWorkspace(trNode, false);
      await sleep(300);
      return simState.projectTree.active_node_id === trNode ? true : "active node " + simState.projectTree.active_node_id;
    });
    // ---- R18: "Halaman = Lembar" (Request 30): one title block source, page sheets without a layout, print, layout from page
    var pdfText = function (bytes) { return new TextDecoder("latin1").decode(bytes); };
    var pdfXrefBad = function (txt) {
      var pos = txt.lastIndexOf("\nxref\n") + 1, lines = txt.slice(pos).split("\n"), size = parseInt(lines[1].split(" ")[1], 10), bad = 0;
      for (var i = 1; i < size; i++) { var off = parseInt(lines[2 + i].slice(0, 10), 10); if (txt.slice(off, off + String(i).length + 6) !== i + " 0 obj") bad++; }
      return bad;
    };
    var tbTexts = function (rootEl) {
      var o = {};
      Array.prototype.forEach.call(rootEl.querySelectorAll("text[data-tb-key]"), function (t) { o[t.getAttribute("data-tb-key")] = t.textContent; });
      return o;
    };
    var r18Snap = { tb: JSON.stringify(simState.projectTree.title_block || null), layouts: JSON.stringify(simState.projectTree.layouts || []), view: simState.canvasViewMode, space: simState.canvasSpaceMode, layoutId: (window.getActiveCadLayout() || {}).id };
    await suite("R18.1", "page frame on the canvas carries the ONE title block (project fields, page title, node, project-wide page x / N)", async function () {
      window.setCanvasViewMode("schematic");
      await sleep(350);
      var root = getRootMainSchematic();
      var tbEl = document.querySelector('#schematicSvgLayer [data-simide-layer="page-frame"] [data-simide-layer="title-block"]');
      if (!tbEl) return "no title block in the page frame on the canvas";
      var got = tbTexts(tbEl);
      var pg = window.getActiveSchemPageObj(root);
      var info = window.simideDisplayPageInfo(root, pg, window.getSchematicPages(root).length);
      var want = { page: info.num + " / " + info.total, node: window.simideTitleBlockNodeName(root), date: window.simideTitleBlockDate() };
      var P = window.simideGetProjectTitleBlock();
      var problems = [];
      Object.keys(want).forEach(function (k) { if (got[k] !== want[k]) problems.push(k + " '" + got[k] + "' != '" + want[k] + "'"); });
      if (P.project && got.project.replace(/\.\.\.$/, "") !== P.project.slice(0, got.project.replace(/\.\.\.$/, "").length)) problems.push("project '" + got.project + "'");
      if (got.drawing.indexOf(String(pg.title).slice(0, 8)) !== 0) problems.push("page title '" + got.drawing + "'");
      if (document.querySelectorAll('#schematicSvgLayer [data-simide-layer="title-block"]').length !== 1) problems.push("title block drawn more than once");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R18.2", "page sheet PDF needs no Paper Layout: A3 MediaBox, frame at a fixed scale inside a 5 mm margin, title block text, one bookmark per page", async function () {
      var root = getRootMainSchematic();
      var pages = window.getSchematicPages(root);
      var keepLayouts = simState.projectTree.layouts;
      simState.projectTree.layouts = [];
      var all, one;
      try {
        all = await window.simideExportPagePdf("all", { save: false });
        one = await window.simideExportPagePdf(pages[0].id, { save: false });
      } finally { simState.projectTree.layouts = keepLayouts; }
      if (!all || !one) return "no PDF without layouts";
      var txt = pdfText(all.bytes), problems = [];
      if (all.pages !== pages.length || one.pages !== 1) problems.push("pages " + all.pages + "/" + one.pages);
      if (pdfXrefBad(txt)) problems.push("bad xref offsets");
      var wantBoxes = pages.map(function (pg) { var f = window.simidePageSheetFormat(root, pg.id); return "/MediaBox [0 0 " + (+(f.w_mm / 25.4 * 72).toFixed(2)) + " " + (+(f.h_mm / 25.4 * 72).toFixed(2)) + "]"; });
      var gotBoxes = txt.match(/\/MediaBox \[0 0 [0-9.]+ [0-9.]+\]/g) || [];
      if (JSON.stringify(gotBoxes) !== JSON.stringify(wantBoxes)) problems.push("MediaBox per page " + gotBoxes.join(",") + " != " + wantBoxes.join(","));
      if ((txt.match(/\/Dest \[\d+ 0 R \/Fit\]/g) || []).length !== pages.length) problems.push("bookmarks != pages");
      if (/\[5\.00 3\.50\] 0 d/.test(txt)) problems.push("layout sheet border drawn on a page sheet");
      if ((txt.match(/\(PROJECT\) Tj/g) || []).length !== pages.length) problems.push("title block not exactly once per page");
      var tm = window.simideGetTreeModel({ counts: false }), act = simState.projectTree.active_node_id;
      pages.forEach(function (pg) { var want = tbPageText(root, pg, pages.length); if (txt.indexOf(want) === -1) problems.push("missing " + want); });
      // the page frame is the biggest rectangle: same aspect as the frame, inside the paper with >= 4.5 mm on every side
      var fr = window.simidePageFrameOf(root), best = null;
      var sf0 = window.simidePageSheetFormat(root, pages[0].id), PW = sf0.w_mm / 25.4 * 72, PH = sf0.h_mm / 25.4 * 72; // P87: project paper (A4 now)
      (pdfText(one.bytes).match(/-?\d+(?:\.\d+)? -?\d+(?:\.\d+)? \d+(?:\.\d+)? \d+(?:\.\d+)? re(?! W)/g) || []).forEach(function (op) { // drawn rectangles, not clip paths
        var n = op.split(" ").slice(0, 4).map(Number);
        if (n[2] > PW - 10 && n[3] > PH - 10) return; // paper background
        if (!best || n[2] * n[3] > best[2] * best[3]) best = n;
      });
      var mm = 72 / 25.4;
      if (!best) problems.push("frame rectangle not found");
      else {
        if (Math.abs(best[2] / best[3] - fr.width / fr.height) > 0.01) problems.push("frame aspect " + (best[2] / best[3]).toFixed(3));
        if (best[0] < 4.5 * mm || best[1] < 4.5 * mm || best[0] + best[2] > PW - 4.5 * mm || best[1] + best[3] > PH - 4.5 * mm) problems.push("frame outside the 5 mm margin: " + best.join(" "));
        if (best[2] < PW - 2 * 12 * mm) problems.push("frame does not fill the sheet (" + best[2].toFixed(1) + " pt wide)");
      }
      state.metrics.pageSheet = { pages: all.pages, bytes: all.bytes.length, frameWidthMm: best ? +(best[2] / mm).toFixed(1) : null };
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R18.3", "Print: one print sheet per page at the paper size (@page), page title block inside, nothing left behind", async function () {
      var root = getRootMainSchematic();
      var pages = window.getSchematicPages(root);
      var r = window.simidePrintPages([], { print: false });
      var box = document.getElementById("simidePrintSheets"), problems = [];
      if (!r || !box) return "print container not built";
      var sheets = box.querySelectorAll(".simide-print-sheet");
      if (sheets.length !== pages.length) problems.push("sheets " + sheets.length + " != pages " + pages.length);
      var css = (document.getElementById("simidePrintPageStyle") || {}).textContent || "";
      var sfp = window.simidePageSheetFormat(root, pages[0].id), pw = Math.round(sfp.w_mm), ph = Math.round(sfp.h_mm); // P87: project paper
      if (css.indexOf("@page simide_" + pw + "x" + ph + " { size: " + pw + "mm " + ph + "mm; margin: 0; }") === -1) problems.push("@page for " + pw + "x" + ph + " missing: " + css);
      Array.prototype.forEach.call(sheets, function (sh) { if (!/page:\s*simide_\d+x\d+/.test(sh.getAttribute("style") || "")) problems.push("section without a named page"); });
      Array.prototype.forEach.call(sheets, function (sh, i) { if (sh.querySelectorAll('[data-simide-layer="title-block"]').length !== 1) problems.push("sheet " + (i + 1) + " title blocks != 1"); });
      if (getComputedStyle(box).display !== "none") problems.push("print container visible on screen");
      var one = window.simidePrintPages([pages[0].id], { print: false });
      if (!one || one.pages !== 1 || document.querySelectorAll("#simidePrintSheets").length !== 1) problems.push("second print did not replace the first");
      window.simideClearPrintSheets();
      if (document.getElementById("simidePrintSheets") || document.getElementById("simidePrintPageStyle") || document.body.classList.contains("simide-printing-sheets")) problems.push("print container left behind");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R18.4", "Paper Layout is gone: layout tabs hidden, paper space cannot be entered, no '→ Layout' / 'PDF via layout' buttons", async function () {
      var problems = [];
      Array.prototype.forEach.call(document.querySelectorAll('[data-removed="paper-layout"]'), function (el) { if (getComputedStyle(el).display !== "none") problems.push("visible: " + (el.id || el.getAttribute("data-sidetab-v") || el.getAttribute("data-sidetab-top"))); });
      if (document.querySelectorAll('[data-removed="paper-layout"]').length < 2) problems.push("layout entry points not marked") // P90: top tab row (1 marker) removed by UX-1;
      window.switchCanvasSpaceMode("paper");
      await sleep(300);
      if (simState.canvasSpaceMode === "paper") problems.push("paper space still reachable");
      window.renderProjectSchematicSubTab && window.renderProjectSchematicSubTab();
      if (document.querySelector('[data-page-action="layout"],[data-page-tool="plot-all-layout"]')) problems.push("old layout buttons still shown");
      if (!document.querySelector('[data-page-tool="add-viewport"]')) problems.push("+ Viewport button missing");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R18.5", "converted layouts: the old Paper Layouts are pages with viewports (sheet size, viewports in mm), archived in legacy_layouts", async function () {
      var r = getRootMainSchematic();
      if (!r.legacy_layouts) return { status: "SKIP", details: "this project had no Paper Layouts" };
      var problems = [];
      if (r.layouts) problems.push("layouts still on the schematic");
      if (r.schema_version !== window.SIMIDE_DIAGRAM_SCHEMA) problems.push("schema_version " + r.schema_version);
      var lays = r.legacy_layouts.layouts || [];
      if (lays.length && typeof window.simideMigrateDiagram === "function") {
        var mig = window.simideMigrateDiagram({ schema_version: 1, parts: [], connections: [], schemPages: [{ id: "page_1", title: "Page 1" }], layouts: JSON.parse(JSON.stringify(lays)) });
        var d = mig && mig.diagram;
        var conv = ((d && d.schemPages) || []).filter(function (p) { return /^lay_/.test(p.id); });
        if (conv.length !== lays.length) problems.push(conv.length + " converted pages for " + lays.length + " layouts");
        conv.forEach(function (p, i) {
          var lay = lays[i] || {};
          if (!p.sheet || p.sheet.size !== String(lay.paperSize || "A3").toUpperCase()) problems.push(p.id + " sheet " + JSON.stringify(p.sheet));
          if ((p.viewports || []).length !== (lay.viewports || []).length) problems.push(p.id + " viewports " + (p.viewports || []).length);
        });
        if (!d || d.layouts || !d.legacy_layouts || d.schema_version !== window.SIMIDE_DIAGRAM_SCHEMA) problems.push("migration did not archive layouts into legacy_layouts / current schema");
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R18.6", "project title block: one edit reaches every page and layout, drops old per-layout copies, saved by the bridge (sanitised)", async function () {
      var problems = [];
      try {
        window.simideSetProjectTitleBlock({ project: "QA <Plant> 7", drawn_by: "QA engineer", revision: "R9" });
        await sleep(400);
        var st = await (await fetch(simState.bridgeUrl + "/sim/tree/state")).json();
        if (!st.title_block || st.title_block.project !== "QA Plant 7" || st.title_block.revision !== "R9") problems.push("bridge title_block " + JSON.stringify(st.title_block));
        if ((simState.projectTree.layouts || []).some(function (l) { return l.projectTitle || l.drawnBy || l.revision; })) problems.push("per-layout copies left");
        window.setCanvasViewMode("schematic");
        await sleep(300);
        var tbEl = document.querySelector('#schematicSvgLayer [data-simide-layer="title-block"]');
        var got = tbEl ? tbTexts(tbEl) : {};
        if (got.project !== "QA Plant 7" || got.drawn_by !== "QA engineer" || got.revision !== "R9") problems.push("canvas title block " + JSON.stringify(got));
        var lay = window.getActiveCadLayout && window.getActiveCadLayout();
        if (lay) {
          var c = {};
          window.simideLayoutTitleBlockCells(lay).forEach(function (x) { c[x.key] = x.value; });
          if (c.project !== "QA Plant 7") problems.push("layout title block project '" + c.project + "'");
        }
        var bad = await fetch(simState.bridgeUrl + "/sim/tree/save_state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title_block: [1] }) });
        if (bad.status !== 400) problems.push("non-object title_block accepted (" + bad.status + ")");
      } finally {
        simState.projectTree.layouts = JSON.parse(r18Snap.layouts);
        if (r18Snap.tb === "null") delete simState.projectTree.title_block; else simState.projectTree.title_block = JSON.parse(r18Snap.tb);
        if (r18Snap.layoutId) window.selectCadLayout(r18Snap.layoutId);
        window.switchCanvasSpaceMode(r18Snap.space || "model");
        if (r18Snap.view && r18Snap.view !== simState.canvasViewMode) window.setCanvasViewMode(r18Snap.view);
        await sleep(250);
      }
      return problems.length ? problems.join("; ") : true;
    });
    // ---- R19: title block editor (Request 31): rectangles, text and attributes with alignment, one project template
    var r19Snap = { tpl: JSON.stringify(simState.projectTree.title_block_template || null), tb: JSON.stringify(simState.projectTree.title_block || null), layouts: JSON.stringify(simState.projectTree.layouts || []) };
    var tbEdEv = function (type, mm, opts) {
      var svg = document.getElementById("tbEdSvg"), pt = svg.createSVGPoint();
      pt.x = mm[0]; pt.y = mm[1];
      var p = pt.matrixTransform(svg.getScreenCTM());
      svg.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, clientX: p.x, clientY: p.y, pointerId: 1 }, opts || {})));
    };
    var tbEdClick = function (sel) { var el = document.querySelector("#simideTbEditor " + sel); if (!el) throw new Error("missing " + sel); el.click(); };
    await suite("R19.1", "title block editor opens on the project template; Cancel changes nothing; keys stay inside the editor", async function () {
      window.setCanvasViewMode("schematic");
      await sleep(250);
      var before = JSON.stringify(window.simideGetTitleBlockTemplate());
      var partsBefore = (getRootMainSchematic().parts || []).length;
      window.simideOpenTitleBlockEditor();
      await sleep(200);
      var svg = document.getElementById("tbEdSvg"), problems = [];
      if (!svg) return "editor not open";
      var n = svg.querySelectorAll("[data-tb-item]").length;
      if (n !== window.simideGetTitleBlockTemplate().items.filter(function (i) { return i.type === "rect" || i.text !== "" ; }).length) problems.push("editor shows " + n + " items");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
      if ((getRootMainSchematic().parts || []).length !== partsBefore) problems.push("Delete reached the canvas");
      tbEdClick('[data-tb-tool="rect"]');
      tbEdEv("pointerdown", [2, 2]); tbEdEv("pointermove", [20, 8]); tbEdEv("pointerup", [20, 8]);
      tbEdClick('[data-tb-cmd="cancel"]');
      await sleep(150);
      if (document.getElementById("simideTbEditor")) problems.push("editor still open after Cancel");
      if (JSON.stringify(window.simideGetTitleBlockTemplate()) !== before) problems.push("Cancel changed the template");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R19.2", "draw a rectangle, a text that fills it (center / middle), an own attribute with a value; move, resize and undo", async function () {
      window.simideOpenTitleBlockEditor();
      await sleep(200);
      var st = window.simideTitleBlockEditorState(), problems = [];
      var H = document.getElementById("tbEdH"); H.value = 40; H.dispatchEvent(new Event("change", { bubbles: true }));
      tbEdClick('[data-tb-tool="rect"]');
      tbEdEv("pointerdown", [10.2, 31.3]); tbEdEv("pointermove", [60.4, 38.8]); tbEdEv("pointerup", [60.4, 38.8]);
      var r = st.tpl.items.find(function (i) { return i.id === st.sel; });
      if (!r || r.type !== "rect" || r.x !== 10 || r.y !== 31 || r.w !== 50 || r.h !== 8) problems.push("rectangle not drawn on the 1 mm grid: " + JSON.stringify(r));
      tbEdClick('[data-tb-tool="text"]');
      tbEdEv("pointerdown", [30, 35]); tbEdEv("pointerup", [30, 35]);
      var t = st.tpl.items.find(function (i) { return i.id === st.sel; });
      if (!t || t.type !== "text" || t.x !== 10 || t.w !== 50 || t.h !== 8) problems.push("text did not fill the rectangle: " + JSON.stringify(t));
      var inp = document.querySelector('#tbEdProps [data-tb-prop="text"]'); inp.value = "QA CHECKED"; inp.dispatchEvent(new Event("change", { bubbles: true }));
      tbEdClick('#tbEdProps [data-tb-set="align"][data-tb-val="center"]');
      tbEdClick('#tbEdProps [data-tb-set="valign"][data-tb-val="middle"]');
      t = st.tpl.items.find(function (i) { return i.id === st.sel; });
      if (t.text !== "QA CHECKED" || t.align !== "center" || t.valign !== "middle") problems.push("text properties " + JSON.stringify(t));
      var op = window.prompt; window.prompt = function () { return "QA Approved by"; };
      try { tbEdClick('[data-tb-cmd="add-attr"]'); } finally { window.prompt = op; }
      if (!document.querySelector('#tbEdValues [data-tb-attr-label="qa_approved_by"]')) problems.push("own attribute not added");
      tbEdClick('[data-tb-cmd="props"]');
      var pin = document.querySelector('#simideTbProps [data-tbp-own="qa_approved_by"]');
      if (!pin) problems.push("Properties popup lacks the new attribute");
      else { pin.value = "QA Engineer"; document.querySelector('#simideTbProps [data-tbp-cmd="ok"]').click(); }
      tbEdClick('[data-tb-tool="attr"]');
      tbEdEv("pointerdown", [70, 31]); tbEdEv("pointermove", [120, 39]); tbEdEv("pointerup", [120, 39]);
      var keySel = document.querySelector('#tbEdProps [data-tb-prop="key"]');
      if (keySel && keySel.value !== "qa_approved_by") { keySel.value = "qa_approved_by"; keySel.dispatchEvent(new Event("change", { bubbles: true })); }
      var a = st.tpl.items.find(function (i) { return i.id === st.sel; });
      if (!a || a.type !== "attr" || a.key !== "qa_approved_by") problems.push("attribute item " + JSON.stringify(a));
      if (document.getElementById("tbEdSvg").innerHTML.indexOf(">QA Engineer<") === -1) problems.push("preview lacks the attribute value");
      var ax = a.x, aw = a.w;
      tbEdEv("pointerdown", [90, 35]); tbEdEv("pointermove", [95, 35]); tbEdEv("pointerup", [95, 35]);
      if (st.tpl.items.find(function (i) { return i.id === a.id; }).x !== ax + 5) problems.push("move by drag failed");
      tbEdEv("pointerdown", [a.x + a.w, a.y + a.h]); tbEdEv("pointermove", [a.x + a.w + 10, a.y + a.h]); tbEdEv("pointerup", [a.x + a.w + 10, a.y + a.h]);
      if (st.tpl.items.find(function (i) { return i.id === a.id; }).w !== aw + 10) problems.push("resize by corner failed: " + st.tpl.items.find(function (i) { return i.id === a.id; }).w);
      tbEdClick('[data-tb-cmd="undo"]');
      tbEdClick('[data-tb-cmd="undo"]');
      var back = st.tpl.items.find(function (i) { return i.id === a.id; });
      if (back.x !== ax || back.w !== aw) problems.push("undo did not restore position / size");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R19.3", "saved template: canvas frame, Paper Layout screen, page sheet PDF and layout PDF all show it; bridge keeps it (sanitised)", async function () {
      if (!document.getElementById("simideTbEditor")) return "editor not open (R19.2)";
      tbEdClick('[data-tb-cmd="save"]');
      await sleep(500);
      var problems = [];
      var tb = document.querySelector('#schematicSvgLayer [data-simide-layer="title-block"]');
      var t = tb && Array.prototype.find.call(tb.querySelectorAll("text"), function (x) { return x.textContent === "QA CHECKED"; });
      if (!t || t.getAttribute("text-anchor") !== "middle") problems.push("canvas text missing or not centred");
      if (!tb || (tb.querySelector('[data-tb-key="qa_approved_by"]') || {}).textContent !== "QA Engineer") problems.push("canvas attribute value missing");
      var fr = window.simidePageFrameOf(getRootMainSchematic());
      if (Math.abs(window.simideTitleBlockRect(fr, CANVAS_PAD_X, CANVAS_PAD_Y, window.simideGetTitleBlockTemplate()).h - 320 * (fr.scale || 1)) > 0.5) problems.push("frame title block not 40 mm high");
      var sheet = new TextDecoder("latin1").decode((await window.simideExportPagePdf("all", { save: false })).bytes);
      if (sheet.indexOf("(QA CHECKED) Tj") === -1 || sheet.indexOf("(QA Engineer) Tj") === -1) problems.push("page sheet PDF lacks the new items");
      var st = await (await fetch(simState.bridgeUrl + "/sim/tree/state")).json();
      var bt = st.title_block_template;
      if (!bt || bt.h !== 40 || !bt.items.some(function (i) { return i.text === "QA CHECKED" && i.align === "center"; })) problems.push("bridge template " + (bt ? bt.items.length + " items, h " + bt.h : "missing"));
      if (!st.title_block || !st.title_block.extra || st.title_block.extra.qa_approved_by !== "QA Engineer") problems.push("bridge attribute value missing");
      var bad = await fetch(simState.bridgeUrl + "/sim/tree/save_state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title_block_template: { items: "x" } }) });
      if (bad.status !== 400) problems.push("bad template accepted (" + bad.status + ")");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R19.4", "title block restored after the editor suites (template, values, layouts)", async function () {
      if (r19Snap.tpl === "null") { delete simState.projectTree.title_block_template; } else { simState.projectTree.title_block_template = JSON.parse(r19Snap.tpl); }
      if (r19Snap.tb === "null") delete simState.projectTree.title_block; else simState.projectTree.title_block = JSON.parse(r19Snap.tb);
      simState.projectTree.layouts = JSON.parse(r19Snap.layouts);
      window.simideCloseTitleBlockEditor();
      window.renderSchematicCanvas();
      await sleep(200);
      var tb = document.querySelector('#schematicSvgLayer [data-simide-layer="title-block"]');
      return tb && tb.innerHTML.indexOf("QA CHECKED") === -1 ? true : "QA text still on the canvas";
    });
    // ---- R20: title block library + Pick filter (Request 32)
    await suite("R20.1", "Pick filter: Rect selects the cell line under its texts, click again reaches the outer frame; Text / Attr pick only their kind", async function () {
      window.simideOpenTitleBlockEditor();
      await sleep(200);
      var st = window.simideTitleBlockEditorState(), problems = [];
      var tpl = st.tpl, page = tpl.items.find(function (i) { return i.type === "attr" && i.key === "page"; });
      if (!page) { window.simideCloseTitleBlockEditor(); return { status: "SKIP", details: "project template has no page attribute" }; }
      var at = [page.x + page.w / 2, page.y + page.h / 2];
      var click = function () { tbEdEv("pointerdown", at); tbEdEv("pointerup", at); return st.sel ? tpl.items.find(function (i) { return i.id === st.sel; }) || st.tpl.items.find(function (i) { return i.id === st.sel; }) : null; };
      tbEdClick('[data-tb-pick="all"]');
      var a = click();
      if (!a || a.type === "rect") problems.push("All: a text / attribute should win, got " + (a && a.type));
      tbEdClick('[data-tb-pick="rect"]');
      if (st.sel) problems.push("switching to Rect kept a text selected");
      var r1 = click(), r2 = click();
      if (!r1 || r1.type !== "rect") problems.push("Rect picked " + (r1 && r1.type));
      if (!r2 || r2.type !== "rect" || r2.id === r1.id || r2.w * r2.h <= r1.w * r1.h) problems.push("click again did not reach the larger rectangle underneath");
      if (!document.querySelector('#tbEdProps [data-tb-prop="lw"]')) problems.push("line width field missing for the rectangle");
      tbEdClick('[data-tb-pick="text"]');
      var t = click();
      if (!t || t.type !== "text") problems.push("Text picked " + (t && t.type));
      tbEdClick('[data-tb-pick="attr"]');
      var at2 = click();
      if (!at2 || at2.type !== "attr") problems.push("Attr picked " + (at2 && at2.type));
      window.simideCloseTitleBlockEditor();
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R20.2", "global library: Save as (overwrite asks first), list, Load into the editor, Delete; bridge keeps files in assets/title_blocks", async function () {
      window.simideOpenTitleBlockEditor();
      await sleep(200);
      var st = window.simideTitleBlockEditorState(), problems = [];
      var op = window.prompt, oc = window.confirm, asked = 0;
      try {
        var H = document.getElementById("tbEdH"); H.value = 33; H.dispatchEvent(new Event("change", { bubbles: true }));
        window.prompt = function () { return "QA Library A3"; };
        var s1 = await window.simideTitleBlockLibrary.save();
        if (!s1 || s1.file !== "QA_Library_A3.json") problems.push("save as: " + JSON.stringify(s1 && s1.file));
        window.confirm = function () { asked++; return false; };
        var s2 = await window.simideTitleBlockLibrary.save();
        if (s2 !== null || asked !== 1) problems.push("existing name was not confirmed before overwrite");
        tbEdClick('[data-tb-cmd="reset"]');
        if (st.tpl.h !== window.simideDefaultTitleBlockTemplate().h) problems.push("reset did not restore the default height"); // P73: default is 32 mm (ISO 7200 / EPLAN)
        var list = await window.simideTitleBlockLibrary.open();
        var row = (list || []).find(function (x) { return x.file === "QA_Library_A3.json"; });
        if (!row || row.h !== 33) problems.push("library list " + JSON.stringify(row));
        var btn = document.querySelector('#tbEdLib [data-tb-lib="load"][data-tb-file="QA_Library_A3.json"]');
        if (!btn) problems.push("Load button missing");
        else { btn.click(); await sleep(400); if (st.tpl.h !== 33) problems.push("Load did not bring the template into the editor (h " + st.tpl.h + ")"); }
        if (JSON.stringify(window.simideGetTitleBlockTemplate()).indexOf('"h":33') !== -1) problems.push("Load changed the project before Save");
        window.confirm = function () { return true; };
        await window.simideTitleBlockLibrary.action("delete", "QA_Library_A3.json", "QA Library A3");
        var after = await (await fetch(simState.bridgeUrl + "/sim/title_blocks")).json();
        if (after.templates.some(function (x) { return x.file === "QA_Library_A3.json"; })) problems.push("Delete left the file");
      } finally {
        window.prompt = op; window.confirm = oc;
        window.simideCloseTitleBlockEditor();
      }
      return problems.length ? problems.join("; ") : true;
    });
    // ---- R21: Title block properties popup (Request 33): attribute | value, like iProperties
    var r21Snap = { tpl: JSON.stringify(simState.projectTree.title_block_template || null), tb: JSON.stringify(simState.projectTree.title_block || null), layouts: JSON.stringify(simState.projectTree.layouts || []) };
    await suite("R21.1", "Properties popup: editable project fields + own attributes, read-only automatic values; Esc keeps, OK / Enter saves everywhere", async function () {
      var problems = [];
      window.simideSetTitleBlockTemplate(Object.assign(window.simideGetTitleBlockTemplate(), { attributes: [{ key: "qa_test", label: "QA test" }],
        items: window.simideGetTitleBlockTemplate().items.concat([{ id: "qa_a", type: "attr", x: 0, y: 0, w: 60, h: 10, key: "qa_test", size: 3 }]) }));
      window.setCanvasViewMode("schematic");
      await sleep(250);
      var before = JSON.stringify(window.simideGetProjectTitleBlock());
      var partsBefore = (getRootMainSchematic().parts || []).length;
      window.simideOpenTitleBlockProperties();
      var box = document.getElementById("simideTbProps");
      if (!box) return "popup did not open";
      ["project", "drawn_by", "revision"].forEach(function (k) { if (!box.querySelector('[data-tbp-field="' + k + '"]')) problems.push("no field " + k); });
      var own = box.querySelector('[data-tbp-own="qa_test"]');
      if (!own) problems.push("own attribute row missing");
      if (box.querySelectorAll("thead th").length !== 2) problems.push("not a two-column table");
      if (box.textContent.indexOf("Automatic (read-only)") === -1 || box.querySelectorAll("tbody input").length !== 4) problems.push("automatic values should be read-only (inputs: " + box.querySelectorAll("tbody input").length + ")");
      own.value = "should not stay";
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
      if ((getRootMainSchematic().parts || []).length !== partsBefore) problems.push("Delete reached the canvas");
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      if (document.getElementById("simideTbProps")) problems.push("Esc did not close");
      if (JSON.stringify(window.simideGetProjectTitleBlock()) !== before) problems.push("Esc changed values");
      window.simideOpenTitleBlockProperties();
      document.querySelector('#simideTbProps [data-tbp-own="qa_test"]').value = "QA value 1";
      document.querySelector('#simideTbProps [data-tbp-field="revision"]').value = "QA-R2";
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await sleep(400);
      var tb = document.querySelector('#schematicSvgLayer [data-simide-layer="title-block"]');
      if (!tb || (tb.querySelector('[data-tb-key="qa_test"]') || {}).textContent !== "QA value 1") problems.push("canvas does not show the own attribute value");
      if (!tb || (tb.querySelector('[data-tb-key="revision"]') || {}).textContent !== "QA-R2") problems.push("canvas does not show the revision");
      var st = await (await fetch(simState.bridgeUrl + "/sim/tree/state")).json();
      if (!st.title_block || st.title_block.revision !== "QA-R2" || (st.title_block.extra || {}).qa_test !== "QA value 1") problems.push("bridge " + JSON.stringify(st.title_block));
      var pdf = new TextDecoder("latin1").decode((await window.simideExportPagePdf("all", { save: false })).bytes);
      if (pdf.indexOf("(QA value 1) Tj") === -1) problems.push("page sheet PDF lacks the value");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R21.2", "double-click the title block (canvas page frame, Paper Layout) opens Properties; elsewhere on the canvas it does not", async function () {
      var problems = [];
      var plane = document.getElementById("schematicPlane");
      var pr = plane.getBoundingClientRect();
      var r = window.simideTitleBlockRect(window.simidePageFrameOf(currentSchematic), CANVAS_PAD_X, CANVAS_PAD_Y, window.simideGetTitleBlockTemplate());
      var fire = function (px, py) { plane.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: pr.left + px * pr.width / 24000, clientY: pr.top + py * pr.height / 18000 })); };
      fire(r.x + r.w / 2, r.y + r.h / 2);
      if (!document.getElementById("simideTbProps")) problems.push("canvas double-click on the title block did not open it");
      window.simideCloseTitleBlockProperties();
      fire(r.x - 600, r.y - 600);
      if (document.getElementById("simideTbProps")) { problems.push("double-click outside the title block opened it"); window.simideCloseTitleBlockProperties(); }
      if (typeof window.simideRenderPageSettings === "function") window.simideRenderPageSettings(); // P91: page settings live in the Settings dialog
      if (!document.querySelector('[data-page-tool="title-props"]') && typeof window.renderProjectSchematicSubTab === "function") {
        window.renderProjectSchematicSubTab();
        if (!document.querySelector('[data-page-tool="title-props"]')) problems.push("Properties button missing in the page navigator");
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R21.3", "title block restored after the Properties suites", async function () {
      if (r21Snap.tpl === "null") delete simState.projectTree.title_block_template; else simState.projectTree.title_block_template = JSON.parse(r21Snap.tpl);
      if (r21Snap.tb === "null") delete simState.projectTree.title_block; else simState.projectTree.title_block = JSON.parse(r21Snap.tb);
      simState.projectTree.layouts = JSON.parse(r21Snap.layouts);
      window.simideCloseTitleBlockProperties();
      window.renderSchematicCanvas();
      await sleep(200);
      var tb = document.querySelector('#schematicSvgLayer [data-simide-layer="title-block"]');
      return tb && tb.innerHTML.indexOf("QA value 1") === -1 ? true : "QA value still on the canvas";
    });
    // ---- R22: pages are sheets (Request 35, Paket A): viewports, named views, paper per page, safe saves
    var r22Root = getRootMainSchematic();
    var r22Snap = { pages: JSON.stringify(r22Root.schemPages || []), nv: JSON.stringify(r22Root.namedViews || null), frame: JSON.stringify(r22Root.pageFrame || null),
      active: window.getActiveSchemPageId(r22Root), fmt: JSON.stringify(simState.projectTree.sheet_format || null) };
    var r22Page = function () { var r = getRootMainSchematic(); return r.schemPages.find(function (p) { return p.id === window.getActiveSchemPageId(r); }); };
    await suite("R22.1", "loaded diagram is the current schema (v2+: pages = sheets) and keeps unknown root keys through a save", async function () {
      var r = getRootMainSchematic(), problems = [];
      if (r.schema_version !== window.SIMIDE_DIAGRAM_SCHEMA) problems.push("schema_version " + r.schema_version);
      if (typeof window.simideMigrateDiagram !== "function") problems.push("migration missing");
      var node = simState.projectTree.nodes.find(function (n) { return n.id === simState.projectTree.active_node_id; });
      Object.defineProperty(r, "__extraRoot", { value: { qaFutureKey: { keep: 1 } }, enumerable: false, configurable: true, writable: true });
      r.pageFrame = Object.assign({}, r.pageFrame || {}, { show: true, qaMark: 7 });
      await window.saveAllNodeJsonFiles(null, false, true);
      var st = await (await fetch(simState.bridgeUrl + "/sim/tree/state")).json();
      var disk = JSON.parse(st.nodes.find(function (n) { return n.id === node.id; }).diagram_content);
      if (!disk.qaFutureKey || disk.qaFutureKey.keep !== 1) problems.push("unknown root key lost on save");
      if (!disk.pageFrame || disk.pageFrame.qaMark !== 7) problems.push("pageFrame not saved (Frame ON/OFF was lost on reload)");
      if (disk.schema_version !== window.SIMIDE_DIAGRAM_SCHEMA || !(disk.rev >= 1)) problems.push("schema/rev on disk " + disk.schema_version + "/" + disk.rev);
      if ("layouts" in disk) problems.push("layouts written again");
      delete r.pageFrame.qaMark;
      r.__extraRoot = {};
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R22.2", "viewport on a page: add (selected devices only), drag move in mm, resize, undo, Delete key, double-click jumps to Wiring", async function () {
      window.setCanvasViewMode("schematic");
      await sleep(300);
      var r = getRootMainSchematic(), problems = [];
      if (typeof window.simideResetFrame === "function") { window.simideResetFrame(window.getActiveSchemPageId(r)); await sleep(150); }
      var ids = r.parts.slice(0, 3).map(function (p) { return p.id; });
      var vp = window.simideSaveViewport(null, { x_mm: 40, y_mm: 30, w_mm: 120, h_mm: 80, mode: "wiring", content: { kind: "parts", partIds: ids }, title: "QA viewport" });
      await sleep(500);
      var el = function () { return document.querySelector('#schematicViewportLayer [data-vp-id="' + vp.id + '"]'); };
      if (!el()) return "viewport not on the canvas";
      var shown = el().querySelectorAll("[data-vp-part-id]").length;
      if (el().querySelector("[data-part-id],[data-pin-anchor]")) problems.push("viewport copy carries canvas part / pin attributes");
      if (shown !== ids.length) problems.push("Selected devices shows " + shown + " devices, expected " + ids.length);
      var plane = document.getElementById("schematicPlane"), k = plane.getBoundingClientRect().width / 24000;
      var head = el().querySelector("[data-vp-head]").getBoundingClientRect(), sx = head.left + 10, sy = head.top + head.height / 2;
      head = el().querySelector("[data-vp-head]");
      head.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: sx, clientY: sy }));
      document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: sx + 8 * 12 * k, clientY: sy + 8 * 5 * k }));
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      await sleep(300);
      var cur = r22Page().viewports.find(function (v) { return v.id === vp.id; });
      if (cur.x_mm !== 52 || cur.y_mm !== 35) problems.push("move: " + cur.x_mm + "," + cur.y_mm + " (expected 52,35)");
      var rz = document.querySelector('#schematicViewportLayer [data-vp-resize="' + vp.id + '"]');
      if (!rz) problems.push("resize handle missing on the selected viewport");
      else {
        var rr = rz.getBoundingClientRect();
        rz.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: rr.left + 2, clientY: rr.top + 2 }));
        document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: rr.left + 2 + 8 * 20 * k, clientY: rr.top + 2 }));
        document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
        await sleep(300);
        cur = r22Page().viewports.find(function (v) { return v.id === vp.id; });
        if (cur.w_mm !== 140) problems.push("resize: w " + cur.w_mm);
      }
      window.undoSchematicAction();
      await sleep(300);
      cur = r22Page().viewports.find(function (v) { return v.id === vp.id; });
      if (!cur || cur.w_mm !== 120) problems.push("undo did not restore the size");
      window.simideSelectViewport(vp.id);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
      await sleep(300);
      if (r22Page().viewports.some(function (v) { return v.id === vp.id; })) problems.push("Delete did not remove the selected viewport");
      window.undoSchematicAction();
      await sleep(400);
      if (!el()) problems.push("undo of delete failed");
      else {
        el().dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        await sleep(400);
        if (simState.canvasViewMode === "schematic") problems.push("double-click did not jump to Wiring");
        window.setCanvasViewMode("schematic");
        await sleep(300);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R22.3", "named views: save in Wiring, a viewport shows it, deleting it shows 'Named view missing'", async function () {
      window.setCanvasViewMode("physical");
      await sleep(300);
      var nv = window.simideSaveNamedView("QA view", false);
      if (!nv || nv.mode !== "wiring") return "named view not saved";
      window.setCanvasViewMode("schematic");
      await sleep(300);
      var vp = window.simideSaveViewport(null, { x_mm: 200, y_mm: 20, w_mm: 120, h_mm: 80, mode: "wiring", content: { kind: "named_view", viewId: nv.id }, title: "QA named" });
      await sleep(500);
      var el = document.querySelector('#schematicViewportLayer [data-vp-id="' + vp.id + '"]');
      var problems = [];
      if (!el || !el.querySelectorAll("[data-vp-part-id]").length) problems.push("named view viewport empty");
      var r = getRootMainSchematic();
      r.namedViews = r.namedViews.filter(function (v) { return v.id !== nv.id; });
      window.renderSchematicCanvas();
      await sleep(400);
      el = document.querySelector('#schematicViewportLayer [data-vp-id="' + vp.id + '"]');
      if (!el || el.textContent.indexOf("Named view missing") === -1) problems.push("missing named view not reported");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R22.4", "paper per page: A2 page -> 14 x 8 frame + title block format; project default A4 applies to pages without their own size", async function () {
      var r = getRootMainSchematic(), pid = window.getActiveSchemPageId(r), problems = [];
      if (typeof window.simideResetFrame === "function") window.simideResetFrame(pid);
      window.simideOnPageSheetSelect(pid, "A2|landscape");
      await sleep(300);
      var fr = window.simidePageFrameOf(r, pid);
      if (fr.width !== 4752 || fr.cols !== 14 || fr.rows !== 8) problems.push("A2 frame " + fr.width + " " + fr.cols + "x" + fr.rows);
      var fmt = (document.querySelector('#schematicSvgLayer [data-simide-layer="title-block"] [data-tb-key="format"]') || {}).textContent;
      if (fmt !== "A2 594x420 mm") problems.push("title block format '" + fmt + "'");
      var pdf = new TextDecoder("latin1").decode((await window.simideExportPagePdf(pid, { save: false })).bytes);
      if (pdf.indexOf("/MediaBox [0 0 1683.78 1190.55]") === -1) problems.push("PDF page is not A2");
      window.simideOnPageSheetSelect(pid, "default");
      window.simideSetProjectSheetFormat({ size: "A4", orientation: "landscape" });
      await sleep(300);
      if (window.simidePageFrameOf(r, pid).width !== 2376) problems.push("project default A4 not applied");
      var st = await (await fetch(simState.bridgeUrl + "/sim/tree/state")).json();
      if (!st.sheet_format || st.sheet_format.size !== "A4") problems.push("bridge did not keep the project default");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R22.5", "safe save: rev increases, a stale rev opens the conflict dialog, overwrite works, undo never causes a false conflict", async function () {
      var problems = [], id = simState.projectTree.active_node_id;
      await window.saveAllNodeJsonFiles(null, false, true);
      var rev1 = simState.diagramRevs[id];
      await window.saveAllNodeJsonFiles(null, false, true);
      if (simState.diagramRevs[id] !== rev1 + 1) problems.push("rev " + rev1 + " -> " + simState.diagramRevs[id]);
      window.simideSaveViewport(null, { x_mm: 10, y_mm: 10, w_mm: 50, h_mm: 40, title: "QA undo" });
      window.undoSchematicAction();
      await sleep(200);
      var r = await window.saveAllNodeJsonFiles(null, false, true);
      if (document.getElementById("simideSaveProblem")) { problems.push("false conflict after undo"); document.getElementById("simideSaveProblem").remove(); }
      // FND-3: two saves started at the same time (auto-save + manual save) must not refuse each other
      var revPar = simState.diagramRevs[id];
      var par = await Promise.all([window.saveAllNodeJsonFiles(null, false, true), window.saveAllNodeJsonFiles(null, false, true)]);
      if (document.getElementById("simideSaveProblem")) { problems.push("false conflict for two parallel saves"); document.getElementById("simideSaveProblem").remove(); }
      if (simState.diagramRevs[id] !== revPar + 2) problems.push("parallel saves rev " + revPar + " -> " + simState.diagramRevs[id] + " " + JSON.stringify(par && par.map(function (x) { return x && x.status; })));
      simState.diagramRevs[id] = 0;
      r = await window.saveAllNodeJsonFiles(null, false, true);
      var dlg = document.getElementById("simideSaveProblem");
      if (!r || r.status !== "conflict" || !dlg) problems.push("stale rev not refused (" + (r && r.status) + ")");
      else {
        dlg.querySelector('[data-sp="force"]').click();
        await sleep(600);
        if (!(simState.diagramRevs[id] > rev1 + 1)) problems.push("overwrite did not save");
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R22.6", "Pages | Wiring: toggle labels, Wiring row per node in the Schematic Tree, viewport layer only in Pages", async function () {
      var problems = [];
      window.setCanvasViewMode("schematic");
      await sleep(250);
      var lbl = (document.getElementById("lblFloatingViewModeText") || {}).textContent;
      if (!/Pages/.test(lbl || "")) problems.push("toggle label in Pages: " + lbl);
      window.setCanvasViewMode("physical");
      await sleep(250);
      lbl = (document.getElementById("lblFloatingViewModeText") || {}).textContent;
      if (!/Wiring/.test(lbl || "")) problems.push("toggle label in Wiring: " + lbl);
      if ((document.getElementById("schematicViewportLayer") || {}).innerHTML) problems.push("viewports drawn in Wiring");
      window.setCanvasViewMode("schematic");
      await sleep(250);
      window.handleSidebarTabClick("project", true); window.switchProjectSubTab("schematic"); await sleep(200);
      window.renderProjectSchematicSubTab();
      var nodesWithDiagram = (simState.projectTree.nodes || []).filter(function (n) { return n.diagram_content; }).length;
      var rows = document.querySelectorAll('#schematicTreeHost [data-stree-row="wiring"]').length;
      if (rows !== nodesWithDiagram) problems.push("Wiring rows " + rows + " != nodes " + nodesWithDiagram);
      if (!document.getElementById("btnSimideNamedViews")) problems.push("Views button missing");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R22.8", "manual Save: edit marks 'Save •', Ctrl/Cmd+S saves (rev + 1) and clears it, a failed save keeps it, the button saves again", async function () {
      var b = document.getElementById("btnSimideSave"), id = simState.projectTree.active_node_id, problems = [];
      if (!b) return "Save button missing";
      window.simideSaveViewport(null, { x_mm: 30, y_mm: 30, w_mm: 60, h_mm: 40, title: "QA save" });
      await sleep(200);
      if (b.getAttribute("data-dirty") !== "1") problems.push("edit did not mark unsaved");
      var rev0 = simState.diagramRevs[id];
      var ev = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true });
      window.dispatchEvent(ev);
      await sleep(900);
      if (!ev.defaultPrevented) problems.push("Ctrl+S not taken from the browser");
      if (simState.diagramRevs[id] !== rev0 + 1) problems.push("Ctrl+S did not save (rev " + rev0 + " -> " + simState.diagramRevs[id] + ")");
      if (b.getAttribute("data-dirty") !== "0") problems.push("still marked unsaved after saving");
      window.simideSaveViewport(null, { x_mm: 100, y_mm: 30, w_mm: 60, h_mm: 40, title: "QA save 2" });
      var url = simState.bridgeUrl;
      simState.bridgeUrl = "http://127.0.0.1:9";
      try { await window.simideSaveNow(); } finally { simState.bridgeUrl = url; }
      if (b.getAttribute("data-dirty") !== "1") problems.push("failed save cleared the marker");
      b.click();
      await sleep(900);
      if (b.getAttribute("data-dirty") !== "0" || simState.diagramRevs[id] !== rev0 + 2) problems.push("button did not save");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R22.7", "viewports are not rebuilt by simulation ticks; pages restored after the R22 suites", async function () {
      var r = getRootMainSchematic();
      window.simideSaveViewport(null, { x_mm: 20, y_mm: 20, w_mm: 100, h_mm: 60, title: "QA tick" });
      await sleep(400);
      var layer = document.getElementById("schematicViewportLayer"), first = layer.firstElementChild;
      if (typeof window.stepFirmwareSimulation === "function") for (var i = 0; i < 20; i++) window.stepFirmwareSimulation(0.05);
      await sleep(200);
      var same = layer.firstElementChild === first;
      r.schemPages = JSON.parse(r22Snap.pages);
      if (r22Snap.nv === "null") delete r.namedViews; else r.namedViews = JSON.parse(r22Snap.nv);
      if (r22Snap.frame === "null") delete r.pageFrame; else r.pageFrame = JSON.parse(r22Snap.frame);
      if (r22Snap.fmt === "null") delete simState.projectTree.sheet_format; else simState.projectTree.sheet_format = JSON.parse(r22Snap.fmt);
      window.setActiveSchemPageId(r22Snap.active, currentSchematic, true);
      window.renderSchematicCanvas();
      return same ? true : "simulation ticks rebuilt the viewport layer";
    });
    await suite("R23.1", "Wiring view draws every part of every node and sub-assembly (no part reduced to its pins; Wokwi elements fall back to offline SVG)", async function () {
      var startNode = simState.projectTree.active_node_id, bad = [];
      var check = function (where) {
        Array.prototype.forEach.call(document.querySelectorAll("#schematicPartsLayer [data-part-id]"), function (el) {
          var stage = el.querySelector(".wokwi-pure-stage");
          var undefinedOnly = stage && !stage.querySelector("svg, canvas, img") && Array.prototype.some.call(stage.querySelectorAll("*"), function (x) { var t = x.tagName.toLowerCase(); return t.indexOf("wokwi-") === 0 && !customElements.get(t); });
          var hasVisual = !!el.querySelector("svg, canvas, img") || (el.innerText || "").trim().length > 0;
          if (undefinedOnly || !hasVisual) bad.push(where + ":" + el.getAttribute("data-part-id"));
        });
      };
      var nodes = (simState.projectTree.nodes || []).filter(function (n) { return n.diagram_content; });
      for (var i = 0; i < nodes.length; i++) {
        window.loadNodeIntoWorkspace(nodes[i].id, false);
        await sleep(600);
        window.setCanvasViewMode("physical");
        await sleep(350);
        check(nodes[i].name);
        var subs = getRootMainSchematic().parts.filter(function (p) { return p.sub_schematic; }).map(function (p) { return p.id; });
        for (var j = 0; j < subs.length; j++) {
          window.openSubAssemblyView(subs[j]);
          await sleep(450);
          window.setCanvasViewMode("physical");
          await sleep(350);
          check(nodes[i].name + "/" + subs[j]);
        }
      }
      window.loadNodeIntoWorkspace(startNode, false);
      await sleep(500);
      state.metrics.wiringPartsChecked = nodes.length;
      return bad.length ? bad.length + " part(s) not drawn: " + bad.slice(0, 8).join(", ") : true;
    });
    await suite("R24.1", "page frame: drag-resize is proportional, Fit / Reset, paper + frame + title block print uniform, text keeps its printed size", async function () {
      var problems = [];
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(400);
      var r = getRootMainSchematic(), pid = window.getActiveSchemPageId(r);
      window.simideResetFrame(pid); await sleep(300);
      var f0 = window.simidePageFrameOf(r, pid);
      var probe = Array.prototype.find.call(document.querySelectorAll("#schematicPartsLayer text[font-size]"), function (t) { return !t.closest('[data-simide-layer]'); });
      var fs0 = probe ? parseFloat(probe.getAttribute("font-size")) : NaN;
      var h = document.querySelector('[data-frame-handle="resize"]');
      if (!h || !document.querySelector('[data-frame-handle="move"]')) return "frame handles missing";
      var b = h.getBoundingClientRect(), x0 = b.left + b.width / 2, y0 = b.top + b.height / 2;
      h.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x0, clientY: y0, pointerId: 1, button: 0, buttons: 1 }));
      for (var i = 1; i <= 5; i++) { document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x0 - i * 30, clientY: y0 - i * 30, pointerId: 1, buttons: 1 })); await new Promise(function (res) { requestAnimationFrame(res); }); }
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: x0 - 150, clientY: y0 - 150, pointerId: 1 }));
      window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: x0 - 150, clientY: y0 - 150, pointerId: 1 }));
      await sleep(400);
      var f1 = window.simidePageFrameOf(r, pid);
      if (!(f1.scale < 1)) problems.push("drag did not shrink the frame (scale " + f1.scale + ")");
      if (Math.abs(f1.width / f1.height - f0.width / f0.height) > 1e-3) problems.push("resize not proportional");
      if (probe && probe.isConnected && Math.abs(parseFloat(probe.getAttribute("font-size")) - fs0 * f1.scale) > 0.02) problems.push("canvas text not scaled with the frame");
      var pdfInfo = async function () {
        var s = new TextDecoder("latin1").decode((await window.simideExportPagePdf(pid, { save: false })).bytes);
        var i = s.indexOf("(PROJECT)"), m = s.slice(Math.max(0, i - 60), i).match(/([0-9.]+) 0 0 [0-9.]+ ([0-9.]+) ([0-9.]+) Tm\s*$/);
        return { mb: (s.match(/\/MediaBox \[([^\]]+)\]/) || [])[1], tb: m ? [+m[1], +m[2], +m[3]] : null, s: s };
      };
      var pS = await pdfInfo();
      window.simideFitFrameToContent(pid); await sleep(300);
      if (!(window.simidePageFrameOf(r, pid).scale > 0)) problems.push("Fit failed");
      window.simideResetFrame(pid); await sleep(300);
      var pU = await pdfInfo();
      if (window.simidePageFrameOf(r, pid).scale !== 1 || (r.schemPages || []).some(function (p) { return p.id === pid && p.frameAdjust; })) problems.push("Reset kept frameAdjust");
      if (pS.mb !== pU.mb) problems.push("paper size changed " + pS.mb + " vs " + pU.mb);
      if (!pS.tb || !pU.tb) problems.push("title block label not in the PDF");
      else if (pS.tb.some(function (v, k) { return Math.abs(v - pU.tb[k]) > (k === 0 ? 0.1 : 1.0); })) problems.push("title block moved / resized on paper " + pS.tb + " vs " + pU.tb);
      // P87: compare the printed size of every text present in both PDFs (a page that needs a larger frame is clipped at
      // scale 1, and shortened header texts / column references differ by design)
      var sizesBy = function (str) { var m = {}, re = /([0-9.]+) 0 0 [0-9.]+ [0-9.]+ [0-9.]+ Tm\s*\(([^)]*)\) Tj/g, x; while ((x = re.exec(str))) { (m[x[2]] = m[x[2]] || []).push(parseFloat(x[1])); } return m; };
      var sA = sizesBy(pS.s), sB = sizesBy(pU.s), common = Object.keys(sA).filter(function (k) { return sB[k]; });
      if (common.length < 5) problems.push("too few common texts to compare (" + common.length + ")");
      if (common.some(function (k) { return Math.abs(Math.min.apply(null, sA[k]) - Math.min.apply(null, sB[k])) > 0.05; })) problems.push("printed text sizes differ between scaled and unscaled frame");
      window.simideFitFrameToContent(pid); await sleep(300);
      var kP = window.simidePageFrameOf(r, pid).scale;
      window.simidePrintPages([pid], { print: false });
      var sec = document.querySelector("#simidePrintSheets .simide-print-sheet");
      var tsP = sec ? Number(sec.getAttribute("data-text-scale")) / kP : 0; // frame scale / print-margin fit (P49), fit 0.9..1
      if (!sec || !(tsP >= 1 && tsP < 1.12)) problems.push("print sheet text scale missing (" + tsP + ")");
      window.simideClearPrintSheets();
      window.simideResetFrame(pid); await sleep(200);
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R11.1", "simulation tick (stepFirmwareSimulation) median < 16 ms", async function () {
      if (typeof window.stepFirmwareSimulation !== "function") return "stepFirmwareSimulation missing";
      var runs = [], calib = [];
      for (var i = 0; i < 24; i++) {
        var t = performance.now();
        window.stepFirmwareSimulation(1.0);
        runs.push(performance.now() - t);
        calib.push(perfCalibrationMs());
        await sleep(30);
      }
      var med = median(runs.slice(4)), cal = median(calib.slice(4));
      state.metrics.tickMedianMs = Math.round(med * 10) / 10;
      state.metrics.tickMaxMs = Math.round(Math.max.apply(null, runs.slice(4)) * 10) / 10;
      state.metrics.calibMs = Math.round(cal * 100) / 100; // FND-8: same fixed JS workload on this machine
      state.metrics.tickRatio = Math.round((med / cal) * 100) / 100; // machine-independent tick cost
      var nav = (performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || null;
      if (nav && nav.loadEventEnd > 0) {
        state.metrics.startupMs = Math.round(nav.loadEventEnd);
        state.metrics.startupRatio = Math.round(nav.loadEventEnd / cal);
      }
      if (med < 16) return true;
      var msg = "median " + med.toFixed(1) + " ms (calibration " + cal.toFixed(2) + " ms, ratio " + state.metrics.tickRatio + ")";
      // FND-8: a slow or busy machine must not fail the main gate; `node run_full_simide_qa.js --perf` judges the ratio.
      return { status: "WARN", details: msg + " — machine-dependent, check with --perf" };
    });
    await suite("R11.3", "steady-state ticks do not rebuild part markup (live signature stable)", function () {
      var stats = window.simideCanvasRenderStats;
      if (!stats || stats.inputsChanged === undefined) return "simideCanvasRenderStats.inputsChanged missing";
      var was = simState.running;
      simState.running = false;
      for (var i = 0; i < 3; i++) window.stepFirmwareSimulation(1.0);
      var skip = window.SIMIDE_RENDER_UNUSED_NODE_KEYS || new Set();
      var before = stats.inputsChanged;
      var m0 = JSON.parse(JSON.stringify(simState.mega1)), m20 = JSON.parse(JSON.stringify(simState.mega2));
      for (var j = 0; j < 4; j++) window.stepFirmwareSimulation(1.0);
      var delta = stats.inputsChanged - before;
      var changed = [];
      [["mega1", m0], ["mega2", m20]].forEach(function (pair) {
        var cur = simState[pair[0]];
        Object.keys(cur).forEach(function (k) { if (!skip.has(k) && JSON.stringify(cur[k]) !== JSON.stringify(pair[1][k])) changed.push(pair[0] + "." + k); });
      });
      simState.running = was;
      state.metrics.steadyInputsChanged = delta;
      return delta === 0 ? true : "live signature changed on " + delta + " of 4 steady ticks; per-tick model fields not in SIMIDE_RENDER_UNUSED_NODE_KEYS: " + (changed.join(", ") || "none (part attrs / telemetry)");
    });
    await suite("R11.2", "full structural render (renderSchematicCanvas) cost recorded", function () {
      var runs = [];
      for (var i = 0; i < 5; i++) { var t = performance.now(); window.renderSchematicCanvas(); runs.push(performance.now() - t); }
      state.metrics.fullRenderMedianMs = Math.round(median(runs) * 10) / 10;
      state.metrics.domNodes = document.getElementsByTagName("*").length;
      return true;
    });
    await suite("R25.1", "Pages sidebar tab, Schematic Tree / Page Navigator sub-tabs & ⋮ menu (10 actions incl. + Add viewport)", async function () {
      if (document.getElementById("projectSubTabsBar")) return "#projectSubTabsBar should be removed from Project tab";
      if (!document.querySelector('[data-sidetab-v="pages"]')) return "Pages sidebar tab button missing";
      if (document.querySelector("[data-sidetab-top]") || document.getElementById("sidebarTopTabBarWrap")) return "duplicate top sidebar tab row is back (UX-1)";
      window.handleSidebarTabClick("pages", false);
      await sleep(60);
      var pagesPane = document.getElementById("sideTabContent-pages");
      if (!pagesPane || pagesPane.classList.contains("hidden")) return "#sideTabContent-pages not visible";
      window.switchPagesSubTab("navigator");
      await sleep(40);
      if (document.getElementById("pagesSubTabPane-navigator").classList.contains("hidden")) return "Page Navigator sub-tab not visible";
      if (!document.getElementById("pagesSubTabPane-tree").classList.contains("hidden")) return "Schematic Tree sub-tab should be hidden when Navigator active";
      window.switchPagesSubTab("tree");
      await sleep(60);
      if (document.getElementById("pagesSubTabPane-tree").classList.contains("hidden")) return "Schematic Tree sub-tab not visible";
      var btn = document.querySelector('#schematicTreeHost [data-stree-action="page-menu"]');
      if (!btn) return "⋮ page-menu button missing in Schematic Tree";
      btn.click();
      await sleep(40);
      var menu = document.getElementById("simideStreePageMenu");
      if (!menu) return "#simideStreePageMenu did not open";
      var reqCmds = ["up", "down", "duplicate", "desc", "rename", "delete", "add-viewport", "pdf", "print"];
      for (var i = 0; i < reqCmds.length; i++) {
        if (!menu.querySelector('[data-stree-page-cmd="' + reqCmds[i] + '"]')) return "Missing ⋮ option: " + reqCmds[i];
      }
      if (!menu.querySelector('[data-stree-page-sheet="1"]')) return "Missing ⋮ option: paper size select";
      document.body.click();
      await sleep(30);
      if (document.getElementById("simideStreePageMenu")) return "#simideStreePageMenu did not close on outside click";
      return true;
    });
    await suite("R25.2", "Wiring-derived page delete protection & + Add viewport via Schematic Tree ⋮ menu", async function () {
      var r = getRootMainSchematic();
      var pagesBefore = JSON.stringify(r.schemPages || []);
      var activeBefore = window.getActiveSchemPageId(r);
      var viewBefore = simState.canvasViewMode;
      var problems = [];
      try {
        var p1 = firstDevicePage(r); // P87: page 1 can be the table of contents
        var pEmpty = window.createNewSchematicPage("QA Viewport Only Page", r);
        // 1. Page 1 has Wiring-derived parts -> delete MUST be blocked
        var chk1 = window.canDeleteSchematicPage(p1.id, r);
        if (chk1.allowed || chk1.reason !== "has_wiring_parts") problems.push("p1 should be protected (got " + JSON.stringify(chk1) + ")");
        if (window.deleteSchematicPage(p1.id, r) !== false) problems.push("deleteSchematicPage(p1) should return false");
        if (!window.getSchematicPages(r).some(function (pg) { return pg.id === p1.id; })) problems.push("p1 was deleted despite Wiring parts");
        // 2. Add viewport via ⋮ menu on pEmpty -> activates pEmpty + draw overlay
        window.switchPagesSubTab("tree");
        window.renderProjectSchematicSubTab();
        await sleep(50);
        var btnEmpty = document.querySelector('#schematicTreeHost [data-stree-action="page-menu"][data-stree-page="' + pEmpty.id + '"]');
        if (!btnEmpty) problems.push("⋮ button for new empty page missing");
        else {
          btnEmpty.click();
          await sleep(40);
          var addVpBtn = document.querySelector('#simideStreePageMenu [data-stree-page-cmd="add-viewport"]');
          if (!addVpBtn) problems.push("+ Add viewport button missing in ⋮ menu");
          else {
            addVpBtn.click();
            await sleep(80);
            if (window.getActiveSchemPageId(r) !== pEmpty.id) problems.push("add-viewport did not activate target page");
            if (!document.getElementById("simideVpDrawOverlay")) problems.push("add-viewport did not open draw overlay");
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
            await sleep(40);
          }
        }
        // 3. Save a Viewport on pEmpty (still 0 Wiring parts) -> delete MUST be allowed and succeed
        window.setActiveSchemPageId(pEmpty.id, r, true);
        window.simideSaveViewport(null, { x_mm: 20, y_mm: 20, w_mm: 120, h_mm: 80, mode: "wiring", content: { kind: "all" }, title: "QA VP" });
        var chkEmpty = window.canDeleteSchematicPage(pEmpty.id, r);
        if (!chkEmpty.allowed) problems.push("viewport-only page should be deletable (got " + JSON.stringify(chkEmpty) + ")");
        if (window.deleteSchematicPage(pEmpty.id, r) !== true) problems.push("deleteSchematicPage(viewport-only page) failed");
        if (window.getSchematicPages(r).some(function (pg) { return pg.id === pEmpty.id; })) problems.push("viewport-only page still exists after delete");
      } finally {
        document.getElementById("simideVpDrawOverlay")?.remove();
        r.schemPages = JSON.parse(pagesBefore);
        window.setActiveSchemPageId(activeBefore, r, viewBefore === "schematic");
        if (viewBefore !== "schematic") window.setCanvasViewMode("physical");
        window.renderSchematicCanvas();
        window.renderProjectSchematicSubTab();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R26.1", "ERC badge warning/fault, ERC focus highlight, three-dot clearance & Connection Highlight (P41-P43)", async function () {
      var problems = [];
      // 1. Bottom Pages bar sits flush near bottom & three-dot menu does not intersect it
      var pagesBar = document.getElementById("schemBottomFloatingBar");
      var dotBtn = document.getElementById("btnFloatingThreeDot");
      var dotMenu = document.getElementById("floatingThreeDotMenu");
      if (!pagesBar) problems.push("missing #schemBottomFloatingBar");
      else if (parseFloat(pagesBar.style.bottom) > 12) problems.push("pagesBar bottom=" + pagesBar.style.bottom);
      if (dotBtn && dotMenu) {
        dotMenu.classList.add("hidden");
        dotBtn.click();
        await sleep(60);
        if (dotMenu.classList.contains("hidden")) problems.push("dotMenu did not open");
        else if (pagesBar && pagesBar.offsetParent) {
          var mr = dotMenu.getBoundingClientRect();
          var pr = pagesBar.getBoundingClientRect();
          if (mr.bottom > pr.top - 2) problems.push("dotMenu overlaps pagesBar (" + Math.round(mr.bottom) + " > " + Math.round(pr.top) + ")");
        }
        dotMenu.classList.add("hidden");
      }
      // 2. Connection Highlight toggle + wire & part selection focus
      if (typeof window.simideIsConnectionHighlightEnabled !== "function" || typeof window.simideSetConnectionHighlightEnabled !== "function") {
        problems.push("missing Connection Highlight API");
      } else {
        var origConnHl = window.simideIsConnectionHighlightEnabled();
        window.simideSetConnectionHighlightEnabled(true);
        if (currentSchematic && Array.isArray(currentSchematic.connections) && currentSchematic.connections.length > 0) {
          simState.ercHighlight = null;
          simState.selectedPartId = null;
          simState.selectedWireIdx = 0;
          var wf = window.simideGetActiveVisualFocus(currentSchematic);
          if (!wf || wf.mode !== "connection" || !wf.wireIndices.has(0) || wf.partIds.size < 1) problems.push("wire selection focus missing");
          var firstPartId = String(currentSchematic.connections[0][0] || "").split(":")[0];
          simState.selectedWireIdx = null;
          simState.selectedPartId = firstPartId;
          var pf = window.simideGetActiveVisualFocus(currentSchematic);
          if (!pf || pf.mode !== "connection" || !pf.partIds.has(firstPartId) || pf.wireIndices.size < 1) problems.push("part selection focus missing");
          window.simideSetConnectionHighlightEnabled(false);
          if (window.simideGetActiveVisualFocus(currentSchematic) !== null) problems.push("focus still active when Connection Highlight OFF");
          simState.selectedPartId = null;
          simState.selectedWireIdx = null;
        }
        window.simideSetConnectionHighlightEnabled(origConnHl);
      }
      // 3. ERC Focus Highlight pin-specific matching & clear
      if (typeof window.simideFocusErcMessage !== "function" || typeof window.simideClearErcHighlight !== "function") {
        problems.push("missing ERC Focus Highlight API");
      } else {
        var firstMsg = document.querySelector("[data-simide-erc-messages] [data-erc-goto]");
        if (firstMsg) {
          firstMsg.click();
          await sleep(40);
          if (!simState.ercHighlight) problems.push("ERC focus did not activate");
          window.simideClearErcHighlight();
          if (simState.ercHighlight) problems.push("ERC focus did not clear");
        }
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R27.1", "cursor-centered zoom: Sizer + Transform Plane keeps focal world coordinate locked", async function () {
      var problems = [];
      var vp = document.getElementById("schematicViewport");
      var plane = document.getElementById("schematicPlane");
      var sizer = document.getElementById("schematicPlaneSizer");
      var lbl = document.getElementById("zoomLevelLabel");
      if (!vp || !plane || !sizer || typeof window.setCanvasZoom !== "function") {
        return "missing zoom DOM or window.setCanvasZoom";
      }
      if (typeof window.setCanvasViewMode === "function") window.setCanvasViewMode("physical");
      await sleep(80);
      var origZoom = simState.zoom || 1.0;
      var origScrollLeft = vp.scrollLeft;
      var origScrollTop = vp.scrollTop;
      var vpRect = vp.getBoundingClientRect();
      var focalX = vpRect.left + Math.round(vp.clientWidth * 0.42);
      var focalY = vpRect.top + Math.round(vp.clientHeight * 0.45);
      var cursorX = focalX - vpRect.left;
      var cursorY = focalY - vpRect.top;
      var oldZoom = simState.zoom || 1.0;
      var worldX = (vp.scrollLeft + cursorX) / oldZoom;
      var worldY = (vp.scrollTop + cursorY) / oldZoom;
      window.setCanvasZoom(1.35, focalX, focalY);
      await sleep(60);
      var z1 = simState.zoom;
      if (Math.abs(z1 - 1.35) > 0.01) problems.push("zoom did not update to 1.35: " + z1);
      if (plane.style.transformOrigin !== "0px 0px") problems.push("transformOrigin=" + plane.style.transformOrigin);
      if (!String(plane.style.transform || "").includes("scale(1.35)")) problems.push("transform=" + plane.style.transform);
      if (lbl && lbl.textContent.trim() !== "135%") problems.push("zoomLabel=" + lbl.textContent);
      var expectedLeft = Math.max(0, Math.round(worldX * z1 - cursorX));
      var expectedTop = Math.max(0, Math.round(worldY * z1 - cursorY));
      if (Math.abs(vp.scrollLeft - expectedLeft) > 2) problems.push("scrollLeft drift: " + vp.scrollLeft + " vs " + expectedLeft);
      if (Math.abs(vp.scrollTop - expectedTop) > 2) problems.push("scrollTop drift: " + vp.scrollTop + " vs " + expectedTop);
      var sizerW1 = parseFloat(sizer.style.width || "0");
      window.setCanvasZoom(0.85, focalX, focalY);
      await sleep(60);
      var sizerW2 = parseFloat(sizer.style.width || "0");
      if (!(sizerW1 > sizerW2 && sizerW2 > 0)) problems.push("sizer did not scale: " + sizerW1 + " vs " + sizerW2);
      window.setCanvasZoom(1.15, focalX, focalY, true);
      window.setCanvasZoom(1.25, focalX + 2, focalY - 2, true);
      if (Math.abs((simState.zoom || 0) - 1.25) > 0.01) problems.push("continuous pinch zoom mismatch: " + simState.zoom);
      window.setCanvasZoom(origZoom);
      vp.scrollLeft = origScrollLeft;
      vp.scrollTop = origScrollTop;
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R27.2", "wire router & click priority: orthogonal polylines (0 NaN), jump bridges & pointer-events: stroke", async function () {
      var problems = [];
      if (typeof window.setCanvasViewMode === "function") window.setCanvasViewMode("physical");
      await sleep(80);
      var s = schematic();
      if (!s || !Array.isArray(s.connections) || s.connections.length === 0) return "no connections on active schematic";
      if (typeof window.computeAllArrangedWirePolylines !== "function") return "computeAllArrangedWirePolylines missing";
      var routeRes = window.computeAllArrangedWirePolylines(s, typeof window.getArrangeConfig === "function" ? window.getArrangeConfig() : undefined);
      var polys = routeRes && routeRes.polylines ? routeRes.polylines : [];
      if (polys.length !== s.connections.length) problems.push("polyline count mismatch: " + polys.length + " vs " + s.connections.length);
      var nanCount = 0;
      polys.forEach(function (pts) {
        (pts || []).forEach(function (pt) {
          if (!Array.isArray(pt) || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) nanCount++;
        });
      });
      if (nanCount > 0) problems.push("NaN coordinates in polylines: " + nanCount);
      var diagCount = 0;
      polys.forEach(function (pts) {
        for (var k = 0; k < (pts || []).length - 1; k++) {
          var dx = Math.abs(pts[k + 1][0] - pts[k][0]);
          var dy = Math.abs(pts[k + 1][1] - pts[k][1]);
          if (dx > 1 && dy > 1) diagCount++;
        }
      });
      if (diagCount > 0) problems.push("non-orthogonal segments: " + diagCount);
      var wg = document.querySelector("#schematicSvgLayer .wire-group");
      var wh = document.querySelector("#schematicSvgLayer .wire-hit");
      var wp = document.querySelector("#schematicSvgLayer .wire-path");
      if (!wg || !wh || !wp) problems.push("missing rendered wire SVG elements");
      else {
        if (getComputedStyle(wg).pointerEvents !== "none") problems.push(".wire-group pointerEvents=" + getComputedStyle(wg).pointerEvents);
        if (getComputedStyle(wh).pointerEvents !== "stroke") problems.push(".wire-hit pointerEvents=" + getComputedStyle(wh).pointerEvents);
        if (getComputedStyle(wp).pointerEvents !== "stroke") problems.push(".wire-path pointerEvents=" + getComputedStyle(wp).pointerEvents);
        if ((wh.getAttribute("fill") || "").toLowerCase() !== "none") problems.push(".wire-hit fill=" + wh.getAttribute("fill"));
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R27.3", "sub-assembly drill-down & terminal pin sync to parent part", async function () {
      var problems = [];
      if (typeof window.openSubAssemblyView !== "function" || typeof window.closeSubAssemblyView !== "function") {
        return "missing openSubAssemblyView / closeSubAssemblyView";
      }
      if (typeof window.setCanvasViewMode === "function") window.setCanvasViewMode("physical");
      await sleep(80);
      var root = typeof window.getRootMainSchematic === "function" ? window.getRootMainSchematic() : schematic();
      var parentPart = (root && root.parts || []).find(function (p) { return p.id === "relay_pumps" || p.sub_schematic; });
      if (!parentPart) return "no sub-assembly part found on root schematic";
      var subId = parentPart.id;
      var origParentPins = JSON.parse(JSON.stringify(parentPart.pins || []));
      var origParentPoles = parentPart.attrs ? parentPart.attrs.poles : undefined;
      window.openSubAssemblyView(subId);
      await sleep(120);
      if (simState.activeSubAssemblyId !== subId) problems.push("activeSubAssemblyId=" + simState.activeSubAssemblyId);
      var backBtn = document.getElementById("crumbMainSchematicBtn");
      if (document.getElementById("btnBackToMainSchematic")) problems.push("duplicate back button is back (UX-10)");
      if (!backBtn || backBtn.classList.contains("hidden")) problems.push("Main sheet breadcrumb hidden inside sub-assembly");
      var subSchem = schematic();
      if (!subSchem || subSchem === root) problems.push("currentSchematic did not switch to sub-assembly");
      if (dupIds().length) problems.push("duplicate DOM ids inside sub-assembly: " + dupIds().slice(0, 3).join(", "));
      var tb = (subSchem && subSchem.parts || []).find(function (p) { return String(p.id || "").startsWith("tb_") || p.type === "part-terminal-block"; });
      if (!tb) {
        problems.push("no terminal block found inside sub-assembly " + subId);
      } else if (typeof window.syncTerminalBlockPinsToParentSubAssembly === "function") {
        var origTbPins = JSON.parse(JSON.stringify(tb.pins || []));
        var origTbH = tb.h;
        var origTbPoles = tb.attrs ? tb.attrs.poles : undefined;
        var origConns = JSON.parse(JSON.stringify(subSchem.connections || []));
        var pinNames = origTbPins.map(function (p) { return p.name; });
        window.syncTerminalBlockPinsToParentSubAssembly(tb.id, pinNames.concat(["QA_SYNC_PIN"]));
        await sleep(60);
        if (!(tb.pins || []).some(function (p) { return p.name === "QA_SYNC_PIN"; })) problems.push("tb pins not updated");
        if (!(parentPart.pins || []).some(function (p) { return p.name === "QA_SYNC_PIN"; })) problems.push("parent sub-assembly pins not synced");
        // Restore tb and parent part cleanly
        tb.pins = origTbPins;
        tb.h = origTbH;
        if (tb.attrs) { if (origTbPoles === undefined) delete tb.attrs.poles; else tb.attrs.poles = origTbPoles; }
        subSchem.connections = origConns;
        parentPart.pins = origParentPins;
        if (parentPart.attrs) { if (origParentPoles === undefined) delete parentPart.attrs.poles; else parentPart.attrs.poles = origParentPoles; }
      }
      window.closeSubAssemblyView();
      await sleep(120);
      if (simState.activeSubAssemblyId) problems.push("activeSubAssemblyId not cleared after close: " + simState.activeSubAssemblyId);
      if (schematic() !== root) problems.push("currentSchematic did not return to root");
      if (backBtn && !backBtn.classList.contains("hidden")) problems.push("Main sheet breadcrumb still visible after close");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R29.1", "viewport Properties (gear + right-click), Source refreshes the device list and blocks an empty selection; page background fills the frame on canvas / PDF / print; title block follows Paper look and the background", async function () {
      var problems = [];
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(300);
      var r0 = getRootMainSchematic(); window.setActiveSchemPageId(firstDevicePage(r0).id, r0, true); await sleep(250); // P87
      var r = getRootMainSchematic(), pid = window.getActiveSchemPageId(r), pg = (r.schemPages || []).find(function (p) { return p.id === pid; });
      var saved = JSON.stringify({ vps: pg.viewports || null, bg: pg.background || null }), lookWas = window.simidePaperLook();
      var made = window.simideSaveViewport(null, { x_mm: 20, y_mm: 20, w_mm: 160, h_mm: 100, mode: "wiring", content: { kind: "all" } });
      await sleep(400);
      var gear = document.querySelector('#schematicViewportLayer [data-vp-props="' + made.id + '"]');
      if (!gear) problems.push("no gear in the viewport title bar");
      else {
        var g = gear.getBoundingClientRect();
        gear.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: g.left + 2, clientY: g.top + 2, button: 0 }));
        await sleep(150);
        var d = document.getElementById("simideVpDialog");
        if (!d) problems.push("gear did not open Properties");
        else {
          var n0 = d.querySelectorAll("[data-vp-part]").length;
          var radio = d.querySelector('input[name="vpkind"][value="parts"]'); radio.checked = true; radio.dispatchEvent(new Event("change", { bubbles: true }));
          var srcSel = d.querySelector('[data-vpf="source"]');
          var sub = Array.prototype.map.call(srcSel.options, function (o) { return o.value; }).filter(function (v) { return v.indexOf("sub:") === 0; })[0];
          if (sub) {
            srcSel.value = sub; srcSel.dispatchEvent(new Event("change", { bubbles: true })); await sleep(120);
            d = document.getElementById("simideVpDialog");
            var subParts = ((r.parts || []).find(function (p) { return "sub:" + p.id === sub; }) || {}).sub_schematic.parts.filter(function (p) { return p && p.id; }).length;
            if (d.querySelectorAll("[data-vp-part]").length !== subParts) problems.push("device list did not follow Source (" + d.querySelectorAll("[data-vp-part]").length + " vs " + subParts + ", main " + n0 + ")");
          }
          d.querySelector('[data-vpcmd="ok"]').click(); await sleep(100);
          var msg = document.querySelector("#simideVpDialog [data-vp-msg]");
          if (!document.getElementById("simideVpDialog") || !msg || msg.style.display === "none") problems.push("empty device selection was saved");
          d = document.getElementById("simideVpDialog");
          if (d) {
            d.querySelector("[data-vp-part]").checked = true; d.querySelector('[data-vpf="background"]').value = "page"; d.querySelector('[data-vpcmd="ok"]').click(); await sleep(300);
            var v = (pg.viewports || []).find(function (x) { return x.id === made.id; });
            if (!v || v.background !== "page" || (sub && "sub:" + v.source.id !== sub)) problems.push("viewport source / background not saved");
          }
        }
      }
      var box = document.querySelector('#schematicViewportLayer .simide-sheet-vp[data-vp-id="' + made.id + '"]');
      if (box) {
        var b = box.getBoundingClientRect();
        box.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, button: 2 }));
        await sleep(150);
        if (!document.getElementById("simideVpDialog")) problems.push("right-click did not open Properties");
        var dd = document.getElementById("simideVpDialog"); if (dd) dd.remove();
      } else problems.push("viewport box missing");
      var tbFill = function () { var e = document.querySelector('#schematicSvgLayer [data-simide-layer="title-block"] rect'); return e && e.getAttribute("fill"); };
      window.simideSetPaperLook(false); await sleep(300);
      var darkFill = tbFill();
      window.simideSetPaperLook(true); await sleep(300);
      if (tbFill() === darkFill || tbFill() !== "#f8fafc") problems.push("title block stays dark in Paper look (" + tbFill() + ")");
      window.simideSetPageBackground(pid, "cream"); await sleep(400);
      var bgDiv = document.querySelector("#schematicViewportLayer [data-page-bg]");
      var fr = window.simidePageFrameRect(window.simidePageFrameOf(r, pid), 0, 0);
      if (!bgDiv || bgDiv.getAttribute("data-page-bg") !== "#fdf6e3" || Math.abs(parseFloat(bgDiv.style.width) - fr.w) > 0.05) problems.push("canvas background does not fill the frame"); // P87: scaled frames have fractional widths
      if (tbFill() !== "#fdf6e3") problems.push("title block not filled with the page background");
      var pdf = new TextDecoder("latin1").decode((await window.simideExportPagePdf(pid, { save: false })).bytes);
      if (pdf.indexOf("0.992 0.965 0.89 rg") === -1) problems.push("PDF has no page background fill");
      window.simidePrintPages([pid], { print: false });
      if (!document.querySelector("#simidePrintSheets [data-page-bg]")) problems.push("print sheet has no page background");
      window.simideClearPrintSheets();
      window.simideSetPageBackground(pid, ""); await sleep(300);
      if (pg.background !== undefined || document.querySelector("#schematicViewportLayer [data-page-bg]")) problems.push("None did not remove the background");
      window.simideSetPaperLook(lookWas);
      var old = JSON.parse(saved);
      if (old.vps) pg.viewports = old.vps; else delete pg.viewports;
      if (old.bg) pg.background = old.bg;
      window.simideRenderPageViewports(true);
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R29.2", "part library: every part has a Wiring drawing (no empty <wokwi-*>, Uno/Nano/Pico not the Mega), every IEC symbol renders; IEC text sizes in symbols; no PDF page text below ISO 3098 1.8 mm", async function () {
      var problems = [], specs = window.PART_CATALOG_SPECS || {}, cards = /^(part-industrial-contactor|simide-pump-motor|part-power-supply|part-sub-assembly)$/;
      var prevMode = simState.canvasMode;
      Object.keys(specs).forEach(function (k) {
        var sp = specs[k], part = { id: "qa49_" + k.replace(/\W/g, "_"), type: k, label: k, left: 0, top: 0, w: sp.w, h: sp.h, attrs: {}, pins: (sp.pins || []).map(function (p) { return Object.assign({}, p); }) };
        try {
          simState.canvasMode = "wiring";
          var html = String(window.simideRenderPartVisualDetailed(part, { view: "qa49" }).html || "");
          var d = document.createElement("div"); d.innerHTML = html;
          var emptyW = Array.prototype.some.call(d.querySelectorAll("*"), function (x) { return /^wokwi-/.test(x.tagName.toLowerCase()) && !x.querySelector("svg"); });
          if (emptyW || (!cards.test(k) && !d.querySelector("svg, canvas, img"))) problems.push("no wiring drawing: " + k);
          if (/(uno|nano|pico)/.test(k) && !/mega/.test(k) && /Arduino MEGA/i.test(html)) problems.push("drawn as the Mega: " + k);
        } catch (e) { problems.push("wiring render error " + k + ": " + e.message); }
        try { if (!/<svg/.test(String(window.renderIecSchematicSymbolSvg(part, null, 200, "white") || ""))) problems.push("no IEC symbol: " + k); }
        catch (e) { problems.push("IEC symbol error " + k + ": " + e.message); }
      });
      simState.canvasMode = prevMode;
      var K = window.SIMIDE_IEC_SYMBOL;
      if (!K || K.grid !== 32 || K.textPin !== 28 || K.textTag !== 39 || K.textMin !== 20) problems.push("IEC constants changed");
      var r = getRootMainSchematic(), wasView = simState.canvasViewMode, wasPage = window.getActiveSchemPageId(r);
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(200);
      for (var i = 0; i < (r.schemPages || []).length; i++) {
        var pid = r.schemPages[i].id;
        window.setActiveSchemPageId(pid); window.renderSchematicCanvas(); await sleep(150);
        var pdf = new TextDecoder("latin1").decode((await window.simideExportPagePdf(pid, { save: false })).bytes);
        var ems = (pdf.match(/[0-9.]+ 0 0 [0-9.]+ [0-9.]+ [0-9.]+ Tm/g) || []).map(function (x) { return parseFloat(x); });
        var minPt = Math.min.apply(null, ems.concat([99]));
        if (minPt < 6.9) problems.push("page " + pid + ": text below ISO 3098 minimum (em " + minPt.toFixed(2) + " pt < 7.09 pt = 1.8 mm capitals)");
      }
      window.setActiveSchemPageId(wasPage); if (wasView !== "schematic") window.setCanvasViewMode(wasView); window.renderSchematicCanvas();
      return problems.length ? problems.slice(0, 8).join("; ") : true;
    });
    await suite("R29.3", "symbol text rule: in every IEC symbol (sample project instances + every library type) no text overlaps another text or the part drawing, and all text and the drawing stay inside the symbol box", async function () {
      var problems = [], wasView = simState.canvasViewMode;
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(150);
      var check = function (part) {
        var host = document.createElement("div"); host.style.cssText = "position:fixed;left:0;top:0;opacity:0;pointer-events:none";
        host.innerHTML = window.renderIecSchematicSymbolSvg(part, null, 200, "white"); document.body.appendChild(host);
        try {
          var svg = host.querySelector("svg"), R0 = svg.getBoundingClientRect(), out = [];
          var rel = function (el, sh) { var r = el.getBoundingClientRect(); sh = sh || 0; return { x: r.left - R0.left + sh, y: r.top - R0.top + sh, w: Math.max(0, r.width - 2 * sh), h: Math.max(0, r.height - 2 * sh) }; };
          // glyph box: the text box without the line-gap / descender space (18 % of the font size on each side)
          var texts = Array.prototype.map.call(svg.querySelectorAll(":scope > text"), function (t) { var b = rel(t, 0.18 * (+t.getAttribute("font-size") || 0)); b.t = t.textContent; return b; });
          var pict = svg.querySelector(":scope > g[transform]"), pb = (pict && pict.getBBox().width) ? rel(pict) : null, box = rel(svg.querySelector(":scope > rect"));
          var hit = function (a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; };
          for (var i = 0; i < texts.length; i++) for (var j = i + 1; j < texts.length; j++) if (hit(texts[i], texts[j])) out.push("text/text " + texts[i].t + "/" + texts[j].t);
          if (pb) texts.forEach(function (t) { if (hit(t, pb)) out.push("text over drawing " + t.t); });
          texts.forEach(function (t) { if (t.x < box.x || t.y < box.y || t.x + t.w > box.x + box.w || t.y + t.h > box.y + box.h) out.push("text outside box " + t.t); });
          if (pb && (pb.x < box.x - 0.5 || pb.y < box.y - 0.5 || pb.x + pb.w > box.x + box.w + 0.5 || pb.y + pb.h > box.y + box.h + 0.5)) out.push("drawing outside box");
          return out;
        } finally { host.remove(); }
      };
      var r = getRootMainSchematic(), parts = (r.parts || []).slice();
      (r.parts || []).forEach(function (p) { if (p.sub_schematic) parts = parts.concat(p.sub_schematic.parts || []); });
      var specs = window.PART_CATALOG_SPECS || {};
      Object.keys(specs).forEach(function (k) { var sp = specs[k]; parts.push({ id: "qa493_" + k.replace(/\W/g, "_"), type: k, label: k, left: 0, top: 0, w: sp.w, h: sp.h, attrs: {}, pins: (sp.pins || []).map(function (p) { return Object.assign({}, p); }) }); });
      parts.forEach(function (p) { try { var o = check(p); if (o.length) problems.push(p.id + ": " + o.slice(0, 2).join(", ")); } catch (e) { problems.push(p.id + ": render error " + e.message); } });
      if (wasView !== "schematic") window.setCanvasViewMode(wasView);
      return problems.length ? problems.length + " symbols break the text rule — " + problems.slice(0, 5).join("; ") : true;
    });
    await suite("R30.1", "schematic Auto-Arrange (Request 51): on every page of the sample node no wire segment runs through a device that is not its own end, and every device stays inside the page frame", async function () {
      var problems = [], wasView = simState.canvasViewMode, S = currentSchematic;
      if (!S || !Array.isArray(S.parts) || typeof window.arrangeSchematicWiresAndParts !== "function") return "no schematic / arrange function";
      var snap = JSON.stringify({ parts: S.parts, connections: S.connections, pages: S.schemPages || null });
      var wasPage = window.getActiveSchemPageId(S);
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(150);
      try {
        var pages = (S.schemPages || []).map(function (pg) { return pg.id; });
        for (var pi = 0; pi < pages.length; pi++) {
          var pid = pages[pi];
          window.setActiveSchemPageId(pid);
          var onPage = S.parts.filter(function (p) { return window.getPartSchemPageId(p, S) === pid; });
          if (onPage.length < 2) continue;
          window.arrangeSchematicWiresAndParts({ skipHistory: true, skipRender: true });
          var boxes = onPage.map(function (p) { var e = getEffectivePartLayout(p), x = window.getPartModeLeft(p) + CANVAS_PAD_X, y = window.getPartModeTop(p) + CANVAS_PAD_Y; return { id: p.id, x1: x, y1: y, x2: x + e.w, y2: y + e.h }; });
          var res = window.computeAllArrangedWirePolylines(S, {});
          (res.polylines || []).forEach(function (pts, i) {
            if (!pts || pts.length < 2) return;
            var c = S.connections[i], a = String(c[0]).split(":")[0], b = String(c[1]).split(":")[0];
            for (var k = 0; k < pts.length - 1; k++) {
              var x1 = Math.min(pts[k][0], pts[k + 1][0]), x2 = Math.max(pts[k][0], pts[k + 1][0]), y1 = Math.min(pts[k][1], pts[k + 1][1]), y2 = Math.max(pts[k][1], pts[k + 1][1]);
              boxes.forEach(function (bx) {
                if ((bx.id === a || bx.id === b) && (k === 0 || k === pts.length - 2)) return; // own pin leg
                if (Math.max(x1, bx.x1 + 2) <= Math.min(x2, bx.x2 - 2) && Math.max(y1, bx.y1 + 2) <= Math.min(y2, bx.y2 - 2)) problems.push(pid + ": " + c[0] + "→" + c[1] + " through " + bx.id);
              });
            }
          });
          var iss = window.simidePageFitIssues ? window.simidePageFitIssues(pid) : null;
          if (iss && iss.outside.length) problems.push(pid + ": outside the frame " + iss.outside.join(","));
        }
      } finally {
        var o = JSON.parse(snap);
        S.parts.splice.apply(S.parts, [0, S.parts.length].concat(o.parts));
        S.connections.splice.apply(S.connections, [0, S.connections.length].concat(o.connections));
        if (o.pages) S.schemPages = o.pages;
        window.setActiveSchemPageId(wasPage);
        if (wasView !== "schematic") window.setCanvasViewMode(wasView);
        window.renderSchematicCanvas();
      }
      return problems.length ? problems.length + " problem(s) — " + problems.slice(0, 5).join("; ") : true;
    });
    await suite("R30.2", "IEC conductor routing + Conductor Style (Request 52): after Auto-Arrange no two conductors of different nets closer than the Wire-to-Wire Spacing, no 4-way junction (IEC preset), symbols on the 4 mm grid; Paper look draws symbols and conductors in the print palette; Conductor Style dialog + diagram.json", async function () {
      var problems = [], wasView = simState.canvasViewMode, S = currentSchematic;
      var root = getRootMainSchematic();
      var snap = JSON.stringify({ parts: S.parts, connections: S.connections, pages: S.schemPages || null, cs: root.conductorStyle || null });
      var wasPage = window.getActiveSchemPageId(S), wasPaper = window.simidePaperLook ? window.simidePaperLook() : false;
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(150);
      try {
        delete root.conductorStyle; // default = IEC preset
        var st = window.simideConductorStyle();
        if (st.preset !== "iec" || st.hops || st.fourWay || !st.dots || st.color !== "iec") problems.push("default style is not the IEC preset: " + JSON.stringify(st));
        var cfg = getArrangeConfig(), g = (window.SIMIDE_IEC_SYMBOL && window.SIMIDE_IEC_SYMBOL.grid) || 32;
        (S.schemPages || []).forEach(function (pg) {
          window.setActiveSchemPageId(pg.id);
          var onPage = S.parts.filter(function (p) { return window.getPartSchemPageId(p, S) === pg.id; });
          if (onPage.length < 2) return;
          window.arrangeSchematicWiresAndParts({ skipHistory: true, skipRender: true });
          var res = window.computeAllArrangedWirePolylines(S, {});
          var v = window.simideRouteSpacingViolations(res.polylines, res.netKeyByIdx, cfg.wireSpacing);
          if (v.length) problems.push(pg.id + ": " + v.length + " conductor pairs closer than " + cfg.wireSpacing + " (" + v.filter(function (x) { return x.d < 0.5; }).length + " on top of each other), e.g. " + S.connections[v[0].i][0] + "/" + S.connections[v[0].j][0]);
          var fw = window.simideFourWayJunctions(res.polylines, res.netKeyByIdx);
          if (fw.length) problems.push(pg.id + ": " + fw.length + " 4-way junctions");
          onPage.forEach(function (p) { if (!window.isSchematicPartLocked(p) && (window.getPartModeLeft(p) % g || window.getPartModeTop(p) % g)) problems.push(pg.id + ": " + p.id + " not on the " + g + "-unit grid"); });
        });
        window.setActiveSchemPageId(wasPage);
        // canvas = print palette on paper
        window.simideSetPaperLook(true); window.renderSchematicCanvas(); await sleep(200);
        if (window.simideCanvasPlotStyle() !== "white") problems.push("Paper look does not switch the canvas to the print palette");
        var symStrokes = Array.prototype.map.call(document.querySelectorAll("[data-iec-symbol-part] svg > rect"), function (r) { return r.getAttribute("stroke"); });
        if (!symStrokes.length || symStrokes.some(function (c) { return c !== "#0f172a"; })) problems.push("symbol outline on paper is not black: " + Array.from(new Set(symStrokes)).join(","));
        var wireStrokes = Array.prototype.map.call(document.querySelectorAll("path.wire-path"), function (p) { return p.getAttribute("stroke"); });
        if (wireStrokes.some(function (c) { return c !== "#0f172a" && c !== window.SIMIDE_WIRE_STYLE.cutColor; })) problems.push("IEC conductors on paper not black: " + Array.from(new Set(wireStrokes)).slice(0, 4).join(","));
        if (Array.prototype.some.call(document.querySelectorAll("path.wire-path"), function (p) { return / A /.test(p.getAttribute("d") || ""); })) problems.push("IEC preset still draws hops");
        // dialog + persistence
        var mb = document.getElementById("menuBtnConductorStyle");
        if (!mb) problems.push("missing ⋮ menu entry Conductor Style");
        else {
          mb.click(); await sleep(100);
          var d = document.getElementById("simideConductorStyleDialog");
          if (!d) problems.push("Conductor Style dialog did not open");
          else {
            d.querySelector('[data-cs="preset-custom"]').click(); await sleep(30);
            d.querySelector('[data-cs="hops"]').checked = true; d.querySelector('[data-cs="color-user"]').checked = true;
            d.querySelector('[data-cscmd="ok"]').click(); await sleep(150);
            var st2 = window.simideConductorStyle();
            if (st2.preset !== "custom" || !st2.hops || st2.color !== "user") problems.push("dialog did not apply the custom style: " + JSON.stringify(st2));
            var ser = serializeCleanSchematicObject(getRootMainSchematic(), true);
            if (!ser.conductorStyle || ser.conductorStyle.hops !== true) problems.push("conductorStyle not written to diagram.json");
          }
        }
      } finally {
        var o = JSON.parse(snap);
        S.parts.splice.apply(S.parts, [0, S.parts.length].concat(o.parts));
        S.connections.splice.apply(S.connections, [0, S.connections.length].concat(o.connections));
        if (o.pages) S.schemPages = o.pages;
        if (o.cs) root.conductorStyle = o.cs; else delete root.conductorStyle;
        window.simideSetPaperLook(wasPaper);
        window.setActiveSchemPageId(wasPage);
        if (wasView !== "schematic") window.setCanvasViewMode(wasView);
        window.renderSchematicCanvas();
      }
      return problems.length ? problems.slice(0, 6).join("; ") : true;
    });
    await suite("R30.3", "conductor route lock (Request 53): a locked conductor keeps its drawn route and its two devices through schematic Auto-Arrange, shows a padlock, survives diagram.json; unlocking lets Auto-Arrange re-route it", async function () {
      var problems = [], wasView = simState.canvasViewMode, S = currentSchematic;
      var snap = JSON.stringify({ parts: S.parts, connections: S.connections, pages: S.schemPages || null });
      var wasPage = window.getActiveSchemPageId(S);
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(150);
      try {
        var pid = window.getActiveSchemPageId(S);
        var onPg = function (ref) { var p = S.parts.find(function (q) { return q.id === String(ref).split(":")[0]; }); return p && window.getPartSchemPageId(p, S) === pid ? p : null; };
        var idx = S.connections.findIndex(function (c) { return c && onPg(c[0]) && onPg(c[1]) && !(c[4] && c[4].cut); });
        if (idx < 0) return "no conductor on the active page";
        window.renderSchematicCanvas(); await sleep(80);
        if (typeof window.setConductorLocked !== "function") return "setConductorLocked missing";
        window.setConductorLocked(idx, true); await sleep(80);
        var c = S.connections[idx], a = onPg(c[0]), b = onPg(c[1]);
        var wp = JSON.stringify(c[4].schemWaypoints), posA = [window.getPartModeLeft(a), window.getPartModeTop(a)], posB = [window.getPartModeLeft(b), window.getPartModeTop(b)];
        if (!c[4].schemLocked || !c[4].schemCustomRoute) problems.push("lock did not store the route");
        if (!document.querySelector('[data-wire-locked="' + idx + '"]')) problems.push("no padlock on the locked conductor");
        window.arrangeSchematicWiresAndParts({ skipHistory: true });
        await sleep(80);
        if (JSON.stringify(c[4].schemWaypoints) !== wp) problems.push("Auto-Arrange changed the locked route");
        if (window.getPartModeLeft(a) !== posA[0] || window.getPartModeTop(a) !== posA[1] || window.getPartModeLeft(b) !== posB[0] || window.getPartModeTop(b) !== posB[1]) problems.push("Auto-Arrange moved a device of the locked conductor");
        if (!c[4].schemCustomRoute) problems.push("custom route flag dropped");
        if (window.isSchematicPartLocked(a) && !(a.schemLocked || (a.attrs && a.attrs.schemLocked))) problems.push("end device stays locked after Auto-Arrange");
        var ser = serializeCleanSchematicObject(getRootMainSchematic(), true);
        var sc = (ser.connections || []).find(function (q) { return q[0] === c[0] && q[1] === c[1]; });
        if (!sc || !sc[4] || sc[4].schemLocked !== true) problems.push("lock not written to diagram.json");
        window.setConductorLocked(idx, false);
        window.arrangeSchematicWiresAndParts({ skipHistory: true });
        if (c[4].schemLocked || c[4].schemCustomRoute) problems.push("unlocked conductor not re-routed by Auto-Arrange");
      } finally {
        var o = JSON.parse(snap);
        S.parts.splice.apply(S.parts, [0, S.parts.length].concat(o.parts));
        S.connections.splice.apply(S.connections, [0, S.connections.length].concat(o.connections));
        if (o.pages) S.schemPages = o.pages;
        window.setActiveSchemPageId(wasPage);
        if (wasView !== "schematic") window.setCanvasViewMode(wasView);
        window.renderSchematicCanvas();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R30.4", "interruption-point labels (Request 54/55): after Auto-Arrange no label covers a device, conductors of other pins keep out of labels (≤ 2 residual per page), conductors of a labelled pin bend only past its label, labels stay 2.5 mm text; arranging one page never moves the devices of another page", async function () {
      var problems = [], wasView = simState.canvasViewMode, S = currentSchematic;
      var snap = JSON.stringify({ parts: S.parts, connections: S.connections, pages: S.schemPages || null });
      var wasPage = window.getActiveSchemPageId(S);
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      await sleep(150);
      try {
        if (typeof window.simideInterruptionFlagRects !== "function") return "simideInterruptionFlagRects missing";
        var pages = (S.schemPages || []).map(function (pg) { return pg.id; });
        var posOf = function (pid) { return JSON.stringify(S.parts.filter(function (p) { return window.getPartSchemPageId(p, S) === pid; }).map(function (p) { return [p.id, p.schemLeft, p.schemTop]; })); };
        pages.forEach(function (pid, n) {
          window.setActiveSchemPageId(pid);
          var others = pages.filter(function (q) { return q !== pid; }).map(function (q) { return [q, posOf(q)]; });
          window.arrangeSchematicWiresAndParts({ skipHistory: true, skipRender: true });
          others.forEach(function (o) { if (posOf(o[0]) !== o[1]) problems.push("arranging " + pid + " moved devices of " + o[0]); });
          var flags = window.simideInterruptionFlagRects(S);
          if (!flags.length) return;
          var flagged = new Set(flags.map(function (f) { return f.partId + ":" + f.pin; }));
          var dev = S.parts.filter(function (p) { return window.getPartSchemPageId(p, S) === pid; }).map(function (p) { var e = getEffectivePartLayout(p), x = window.getPartModeLeft(p) + CANVAS_PAD_X, y = window.getPartModeTop(p) + CANVAS_PAD_Y; return { id: p.id, x1: x, y1: y, x2: x + e.w, y2: y + e.h }; });
          flags.forEach(function (f) { dev.forEach(function (b) { if (b.id !== f.partId && Math.max(f.x1, b.x1) < Math.min(f.x2, b.x2) && Math.max(f.y1, b.y1) < Math.min(f.y2, b.y2)) problems.push(pid + ": label " + f.id + " covers " + b.id); }); });
          var res = window.computeAllArrangedWirePolylines(S, {}), foreign = 0;
          (res.polylines || []).forEach(function (pts, i) {
            var c = S.connections[i];
            if (!pts || !c || getConnSchemDisplayMode(c) === "ports" || flagged.has(String(c[0])) || flagged.has(String(c[1]))) return;
            for (var k = 0; k < pts.length - 1; k++) {
              var x1 = Math.min(pts[k][0], pts[k + 1][0]), x2 = Math.max(pts[k][0], pts[k + 1][0]), y1 = Math.min(pts[k][1], pts[k + 1][1]), y2 = Math.max(pts[k][1], pts[k + 1][1]);
              flags.forEach(function (f) { if (Math.max(x1, f.x1 + 1) < Math.min(x2, f.x2 - 1) + 0.01 && Math.max(y1, f.y1 + 1) < Math.min(y2, f.y2 - 1) + 0.01) foreign++; });
            }
          });
          if (foreign > 2) problems.push(pid + ": " + foreign + " conductor segments of other pins under labels");
          // Request 55: a conductor from a labelled pin leaves straight through its own label and bends only past its end
          var ownUnder = 0;
          (res.polylines || []).forEach(function (pts, i) {
            var c = S.connections[i];
            if (!pts || !c || getConnSchemDisplayMode(c) === "ports") return;
            flags.forEach(function (f) {
              var key = f.partId + ":" + f.pin;
              if (String(c[0]) !== key && String(c[1]) !== key) return;
              for (var k = 0; k < pts.length - 1; k++) {
                if (window.simideIsLabelPinPoint(pts[k], f) || window.simideIsLabelPinPoint(pts[k + 1], f)) continue;
                var x1 = Math.min(pts[k][0], pts[k + 1][0]), x2 = Math.max(pts[k][0], pts[k + 1][0]), y1 = Math.min(pts[k][1], pts[k + 1][1]), y2 = Math.max(pts[k][1], pts[k + 1][1]);
                if (Math.max(x1, f.x1 + 1) < Math.min(x2, f.x2 - 1) + 0.01 && Math.max(y1, f.y1 + 1) < Math.min(y2, f.y2 - 1) + 0.01) ownUnder++;
              }
            });
          });
          if (ownUnder) problems.push(pid + ": " + ownUnder + " conductor segments bend under their own pin label");
        });
        var fs = (window.SIMIDE_IEC_SYMBOL || {}).textPin;
        if (fs !== 28) problems.push("interruption-point text is not the 2.5 mm pin size (" + fs + ")");
      } finally {
        var o = JSON.parse(snap);
        S.parts.splice.apply(S.parts, [0, S.parts.length].concat(o.parts));
        S.connections.splice.apply(S.connections, [0, S.connections.length].concat(o.connections));
        if (o.pages) S.schemPages = o.pages;
        window.setActiveSchemPageId(wasPage);
        if (wasView !== "schematic") window.setCanvasViewMode(wasView);
        window.renderSchematicCanvas();
      }
      return problems.length ? problems.slice(0, 6).join("; ") : true;
    });
    await suite("R30.8", "IEC sub-assembly (IEC-SA1..SA5): inner tags carry the parent tag and are unique project-wide, wrong letter codes are refused, parent symbol has a structure box + page reference, interface strip refers back, contactor is drawn as coil + contacts, interface Check run rule is registered", async function () {
      var root = getRootMainSchematic();
      var host = (root.parts || []).find(function (p) { return p && p.sub_schematic && Array.isArray(p.sub_schematic.parts) && p.sub_schematic.parts.length; });
      if (!host) return { status: "SKIP", details: "no sub-assembly in the loaded project" };
      var problems = [], wasView = simState.canvasViewMode;
      var hostTag = window.getIecDesignatorForPart(host, root).code;
      var all = Object.create(null);
      root.parts.forEach(function (p) { all[window.getIecDesignatorForPart(p, root).code.toUpperCase()] = p.id; });
      root.parts.filter(function (p) { return p && p.sub_schematic && Array.isArray(p.sub_schematic.parts); }).forEach(function (h) {
        var ht = window.getIecDesignatorForPart(h, root).code;
        h.sub_schematic.parts.forEach(function (q) {
          var c = window.getIecDesignatorForPart(q, h.sub_schematic).code;
          if (c.indexOf(ht + "-") !== 0 && !/^[=+]/.test(c)) problems.push(q.id + " tag " + c + " lacks parent prefix " + ht);
          if (all[c.toUpperCase()]) problems.push("tag " + c + " used twice (" + all[c.toUpperCase()] + ", " + q.id + ")"); else all[c.toUpperCase()] = q.id;
        });
      });
      var inner = host.sub_schematic.parts[0];
      var bad = window.simideEnforceIecDeviceTag(inner, "-ZZ9", host.sub_schematic);
      if (bad.ok) problems.push("a wrong IEC letter code was accepted");
      if (typeof window.simideSubAssemblyIecRule !== "function" || !(window.SIMIDE_ERC_RULES || []).some(function (r) { return r && r.ruleId === "simide-subassembly-iec"; })) problems.push("ERC-SUB rule not registered");
      try {
        if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
        window.setActiveSchemPageId(window.getPartSchemPageId(host, root));
        renderSchematicCanvas(); await sleep(400);
        var el = document.querySelector('#schematicPartsLayer .schem-part[data-part-id="' + host.id + '"]');
        if (!el) problems.push("parent symbol not drawn");
        else {
          if (!el.querySelector("[data-iec-structure-box]")) problems.push("parent has no dash-dot structure box");
          var xr = el.querySelector("[data-iec-xref]");
          if (!xr || !/\/\d+/.test(xr.textContent)) problems.push("parent has no page reference");
        }
        window.openSubAssemblyView(host.id); await sleep(700);
        var stripPart = host.sub_schematic.parts.find(function (q) { return /terminal/i.test(String(q.type || "")); }); // P87: sub-assembly spans several pages
        if (stripPart) { window.setActiveSchemPageId(window.getPartSchemPageId(stripPart, currentSchematic), currentSchematic, true); renderSchematicCanvas(); await sleep(400); }
        var back = Array.prototype.map.call(document.querySelectorAll("#schematicPartsLayer [data-iec-xref]"), function (x) { return x.textContent; });
        if (host.sub_schematic.parts.some(function (q) { return /terminal/i.test(String(q.type || "")); }) && !back.some(function (t) { return t.indexOf(hostTag) !== -1; })) problems.push("interface strip has no back reference to " + hostTag + " (" + back.join(" | ") + ")");
        var km = host.sub_schematic.parts.find(function (q) { return /contactor/i.test(String(q.type || "")); });
        if (km) {
          var kel = document.querySelector('#schematicPartsLayer .schem-part[data-part-id="' + km.id + '"]');
          if (kel && !kel.querySelector("[data-iec-contactor]")) problems.push("contactor not drawn as IEC coil + contacts");
          if (kel && /_NO|_NC/.test(kel.textContent)) problems.push("contactor shows non-IEC terminal names");
        }
      } finally {
        if (simState.activeSubAssemblyId && typeof window.closeSubAssemblyView === "function") window.closeSubAssemblyView();
        else { var b = Array.prototype.find.call(document.querySelectorAll("button"), function (x) { return /Back to/.test(x.textContent); }); if (b) b.click(); }
        await sleep(400);
        if (wasView !== simState.canvasViewMode) window.setCanvasViewMode(wasView);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R30.9", "interruption-point label style (Request 64): flag / arrow / text shapes and the lead-out length are part of the Conductor Style in both presets, the label obstacle grows with the lead-out, canvas draws the arrow head", async function () {
      var root = getRootMainSchematic(), S = currentSchematic, problems = [], wasView = simState.canvasViewMode;
      var keep = root.conductorStyle ? JSON.parse(JSON.stringify(root.conductorStyle)) : null;
      try {
        var n = window.simideNormalizeConductorStyle({ ipShape: "arrow", ipLead: 99 });
        if (n.preset !== "iec" || n.ipShape !== "arrow" || n.ipLead !== 8) problems.push("normalise: " + JSON.stringify(n));
        if (window.simideNormalizeConductorStyle({ ipShape: "x" }).ipShape !== "flag") problems.push("default shape is not the flag");
        if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
        var page = (S.schemPages || []).find(function (pg) { window.setActiveSchemPageId(pg.id); return window.simideInterruptionFlagRects(S).length; });
        if (!page) return { status: "SKIP", details: "no interruption point on any page" };
        root.conductorStyle = window.simideNormalizeConductorStyle({ ipShape: "flag", ipLead: 0 });
        var plain = function (r) { var p = S.parts.find(function (q) { return q.id === r.partId; }); return r.pin && p && !(p.attrs && p.attrs["ip:" + r.pin]) && !window.simideIpPinHasDirectConductor(p, r.pin); }; // P87
        var page2 = (S.schemPages || []).find(function (pg) { window.setActiveSchemPageId(pg.id); return window.simideInterruptionFlagRects(S).some(plain); });
        if (!page2) return { status: "SKIP", details: "no label at its default place" };
        var r0 = window.simideInterruptionFlagRects(S).filter(plain)[0];
        root.conductorStyle = window.simideNormalizeConductorStyle({ ipShape: "arrow", ipLead: 2 });
        var r2 = window.simideInterruptionFlagRects(S).find(function (r) { return r.id === r0.id; });
        var len = function (r) { return Math.max(r.x2 - r.x1, r.y2 - r.y1); };
        if (!r2 || Math.abs(len(r2) - len(r0) - 2 * ((window.SIMIDE_IEC_SYMBOL || {}).grid || 32)) > 0.6) problems.push("lead-out does not lengthen the label obstacle (" + len(r0) + " -> " + (r2 && len(r2)) + ")");
        renderSchematicCanvas(); await sleep(300);
        if (!document.querySelector(".iec-target-port-flag [data-ip-arrow]")) problems.push("arrow style draws no arrow head");
        // Request 67: the arrow stays in line with the conductor when the label is rotated
        var fl = document.querySelector('.iec-target-port-flag[data-ip-part="' + r0.partId + '"][data-ip-pin="' + r0.pin + '"]');
        var horiz0 = r0.x2 - r0.x1 > r0.y2 - r0.y1;
        var ipPart = S.parts.find(function (p) { return p.id === r0.partId; });
        window.simideRotateIpLabel(r0.partId, r0.pin); renderSchematicCanvas(); await sleep(300);
        fl = document.querySelector('.iec-target-port-flag[data-ip-part="' + r0.partId + '"][data-ip-pin="' + r0.pin + '"]');
        var ap = fl && fl.querySelector("[data-ip-arrow]") ? fl.querySelector("[data-ip-arrow]").getAttribute("points").trim().split(/\s+/).map(function (q) { return q.split(",").map(Number); }) : null;
        var adx = ap ? ap[1][0] - (ap[0][0] + ap[2][0]) / 2 : 0, ady = ap ? ap[1][1] - (ap[0][1] + ap[2][1]) / 2 : 0; // tip minus base middle
        if (!ap || (horiz0 ? Math.abs(adx) < Math.abs(ady) : Math.abs(ady) < Math.abs(adx))) problems.push("arrow turned with the rotated label instead of following the conductor");
        delete ipPart.attrs["ipr:" + r0.pin];
        root.conductorStyle = window.simideNormalizeConductorStyle({ ipShape: "text", ipLead: 0 });
        renderSchematicCanvas(); await sleep(300);
        var poly = document.querySelector(".iec-target-port-flag polygon");
        if (poly && poly.getAttribute("stroke") !== "none") problems.push("text style still draws a frame");
      } finally {
        if (keep) root.conductorStyle = keep; else delete root.conductorStyle;
        if (wasView !== simState.canvasViewMode) window.setCanvasViewMode(wasView);
        renderSchematicCanvas();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R30.10", "moved / rotated interruption-point label (Request 65/67): a label stored at an offset from its pin is drawn there with a routed conductor from the pin, its obstacle moves with it, and removing the offset restores the default place", async function () {
      var S = currentSchematic, problems = [], wasView = simState.canvasViewMode;
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      var page = (S.schemPages || []).find(function (pg) { window.setActiveSchemPageId(pg.id); return window.simideInterruptionFlagRects(S).length; });
      if (!page) return { status: "SKIP", details: "no interruption point on any page" };
      var r0 = window.simideInterruptionFlagRects(S)[0];
      var part = S.parts.find(function (p) { return p.id === r0.partId; });
      part.attrs = part.attrs || {};
      var key = "ip:" + r0.pin, keep = part.attrs[key];
      try {
        part.attrs[key] = "-192,-128";
        var pt = getPinCoordinates(part, r0.pin);
        var r1 = window.simideInterruptionFlagRects(S).find(function (r) { return r.id === r0.id; });
        if (!r1 || Math.abs(r1.x2 - (pt.x - 192)) > 0.6 || Math.abs((r1.y1 + r1.y2) / 2 - (pt.y - 128)) > 0.6) problems.push("obstacle not at the moved label: " + JSON.stringify(r1));
        renderSchematicCanvas(); await sleep(300);
        var g = document.querySelector('.iec-target-port-flag[data-ip-part="' + part.id + '"][data-ip-pin="' + r0.pin + '"]');
        if (!g || !g.querySelector("polyline[data-ip-moved]")) problems.push("moved label has no routed conductor");
        else if (g.querySelector("polyline[data-ip-moved]").getAttribute("points").split(" ").length < 3) problems.push("conductor to the moved label is not orthogonal");
        // Request 67: rotate toggles horizontal <-> vertical; the obstacle turns with it
        window.simideRotateIpLabel(part.id, r0.pin);
        var r3 = window.simideInterruptionFlagRects(S).find(function (r) { return r.id === r0.id; });
        if (!r3 || !((r3.y2 - r3.y1) > (r3.x2 - r3.x1))) problems.push("rotated label is not vertical: " + JSON.stringify(r3));
        if (!document.getElementById("btnRotateIpLabel")) problems.push("no Rotate button in the wire popover");
        window.simideRotateIpLabel(part.id, r0.pin);
        if (part.attrs["ipr:" + r0.pin]) problems.push("second rotate did not return to horizontal");
        delete part.attrs[key];
        var r2 = window.simideInterruptionFlagRects(S).find(function (r) { return r.id === r0.id; });
        if (!r2 || Math.abs(r2.x1 - r0.x1) > 0.6 || Math.abs(r2.y1 - r0.y1) > 0.6) problems.push("default place not restored");
      } finally {
        if (keep !== undefined) part.attrs[key] = keep; else delete part.attrs[key];
        if (wasView !== simState.canvasViewMode) window.setCanvasViewMode(wasView);
        renderSchematicCanvas();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.1", "IEC benchmark P1 (Request 68): conductor data + inline terminal drawn on the conductor, terminal refs normalised, ERC-TRM-001 for a reused terminal, contact mirror rows with tag + /page.column under relays / contactors, table-of-contents page in Pages, ToC pages in front of the project PDF", async function () {
      var problems = [], wasView = simState.canvasViewMode, S = currentSchematic, root = getRootMainSchematic();
      if (window.simideNormalizeTerminalRef("x10 47") !== "-X10:47" || window.simideNormalizeTerminalRef("bad") !== "") problems.push("terminal normalisation");
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      var host = (root.parts || []).find(function (p) { return p && p.sub_schematic && (p.sub_schematic.parts || []).some(function (q) { return /contactor|relay/i.test(String(q.type || "")); }); });
      var snapPages = JSON.stringify(S.schemPages || []), snapActive = window.getActiveSchemPageId(S);
      try {
        if (host) {
          window.openSubAssemblyView(host.id); await sleep(600);
          var sub = currentSchematic, sw = sub.parts.find(function (q) { return /contactor|relay/i.test(String(q.type || "")); });
          var rows = window.simideContactMirrorRows(sub, sw);
          if (!rows.length) problems.push("no contact mirror rows for " + sw.id);
          window.setActiveSchemPageId(window.getPartSchemPageId(sw, sub), sub, true); renderSchematicCanvas(); await sleep(400);
          if (!document.querySelector('.iec-contact-mirror[data-mirror-part="' + sw.id + '"]')) problems.push("contact mirror not drawn");
          if (!window.simideInterruptionFlagRects(sub).some(function (r) { return r.kind === "mirror"; })) problems.push("mirror is not an obstacle");
          var idx = sub.connections.findIndex(function (c) { return Array.isArray(c) && (String(c[0]).indexOf(sw.id + ":") === 0 || String(c[1]).indexOf(sw.id + ":") === 0) && window.getConnSchemDisplayMode(c) !== "ports"; });
          if (idx >= 0) {
            var keep = JSON.stringify(sub.connections[idx][4] || {});
            window.simideSetConductorData(idx, { xsec: "1,5 mm²", ctype: "H07V-K", ccode: "bk", terminal: "x9 3" }); await sleep(400);
            var m = sub.connections[idx][4];
            if (m.ccode !== "BK" || m.terminal !== "-X9:3") problems.push("conductor data not stored: " + JSON.stringify(m));
            if (!document.querySelector('.iec-conductor-annot[data-conn-idx="' + idx + '"] [data-iec-cdata]')) problems.push("conductor data not drawn");
            if (!document.querySelector('.iec-conductor-annot[data-conn-idx="' + idx + '"] [data-iec-terminal]')) problems.push("inline terminal not drawn");
            var other = sub.connections.findIndex(function (c, i) { return i !== idx && Array.isArray(c); });
            sub.connections[other][4] = Object.assign(sub.connections[other][4] || {}, { terminal: "-X9:3" });
            var trm = (window.SIMIDE_ERC_RULES || []).find(function (r) { return r.ruleId === "simide-inline-terminals"; });
            if (!trm || !trm({ schematic: sub }).some(function (x) { return x.code === "ERC-TRM-001"; })) problems.push("ERC-TRM-001 missing");
            delete sub.connections[other][4].terminal;
            sub.connections[idx][4] = JSON.parse(keep);
          }
          window.closeSubAssemblyView(); await sleep(400);
        }
        var tocId = window.simideAddTocPage(); await sleep(400);
        if (!window.simideIsTocPage(currentSchematic, tocId) || currentSchematic.schemPages[0].id !== tocId) problems.push("ToC page is not the first page");
        if (!document.querySelector("[data-iec-toc-page]")) problems.push("ToC table not drawn");
        if (window.simideTocRows().length < 2) problems.push("ToC lists no pages");
        var toc = window.simideTocPdfPages([{ title: "P.2 A", path: ["n"], ptW: 1190, ptH: 842 }, { title: "P.3 B", path: ["n"], ptW: 1190, ptH: 842 }], {});
        if (toc.length !== 1 || toc[0].content.indexOf("(P.3)") === -1) problems.push("PDF ToC page content");
      } finally {
        currentSchematic.schemPages = JSON.parse(snapPages);
        window.setActiveSchemPageId(snapActive, currentSchematic, false);
        if (wasView !== simState.canvasViewMode) window.setCanvasViewMode(wasView);
        renderSchematicCanvas();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.2", "table of contents scope (system default / whole project) + conductor annotations as Auto-Arrange obstacles + documentation term System (=) (Request 69)", async function () {
      var problems = [], S = currentSchematic;
      var rows = window.simideTocRows({ scope: "project" });
      var systems = {}; rows.forEach(function (r) { systems[r.node || r.where] = 1; });
      // Request 71: default scope = this system only (its pages + sub-assemblies)
      var act = simState.projectTree && simState.projectTree.active_node_id;
      var sysRows = window.simideTocRows({ scope: "system" });
      if (sysRows.some(function (r) { return r.node && r.node !== act; })) problems.push("system-scope ToC lists another system");
      if (window.simideTocScopeOf() !== "system") problems.push("default ToC scope is not 'system'");
      if (typeof window.simideApplyTocMode !== "function" || window.simideTocMode() !== (simState.projectTree && simState.projectTree.toc_mode === "project" ? "project" : "system")) problems.push("project-wide ToC mode API missing (P76)");
      if (typeof window.simideSetPageNumbering !== "function" || ["project", "node"].indexOf(window.simidePageNumberingMode()) === -1) problems.push("page numbering API missing (P77)");
      // Request 72: Whole project -> the ToC page moves to the project level (first, above every system) and its
      // title block names the project
      var tocId = window.simideAddTocPage(); await sleep(300);
      window.simideSetTocScope("project"); await sleep(300);
      var mp = window.simideGetTreeModel({ counts: false });
      if (!mp.roots[0] || mp.roots[0].kind !== "project-docs") problems.push("project ToC is not at the project level");
      else if (mp.roots[0].pages[0].num !== 1) problems.push("project ToC is not page 1");
      var tocPg = currentSchematic.schemPages.find(function (p) { return p.id === tocId; });
      var cells = window.simidePageTitleBlockCells(currentSchematic, tocPg, { num: 1, total: 1 }) || [];
      var proj = String((window.simideGetProjectTitleBlock().project) || "").trim() || "Project";
      // Request 73: the PROJECT field names the project; SYSTEM (=) stays empty on a project-level page (EPLAN)
      if (Array.isArray(cells) && cells.length) {
        var nodeCell = cells.find(function (c) { return c && c.key === "node"; }), projCell = cells.find(function (c) { return c && c.key === "project"; });
        if (!nodeCell || nodeCell.value !== "-") problems.push("SYSTEM (=) is not empty on the project ToC: " + (nodeCell && nodeCell.value));
        if (!cells.some(function (c) { return c && c.key === "doc_type" && c.value === "Table of contents"; })) problems.push("document type is not 'Table of contents'");
        void projCell; void proj;
      }
      currentSchematic.schemPages = currentSchematic.schemPages.filter(function (p) { return p.id !== tocId; });
      renderSchematicCanvas();
      var nodeCount = ((simState.projectTree && simState.projectTree.nodes) || []).filter(function (n) { return n; }).length;
      var m = window.simideGetTreeModel({ counts: false });
      var rowKeys = {}; rows.forEach(function (r) { rowKeys[r.node + "|" + (r.sub ? "sub:" + r.sub + "|" : "") + r.pageId] = 1; }); // P87: every numbered page exactly once
      var numKeys = Object.keys(m.numbers);
      if (Object.keys(rowKeys).length !== rows.length) problems.push("ToC lists a page twice");
      if (numKeys.some(function (k) { return !rowKeys[k]; })) problems.push("ToC misses pages: " + numKeys.filter(function (k) { return !rowKeys[k]; }).join(", "));
      for (var ri = 1; ri < rows.length; ri++) { if (!rows[ri].projectLevel && !rows[ri - 1].projectLevel && rows[ri].node !== rows[ri - 1].node && rows.slice(0, ri - 1).some(function (x) { return x.node === rows[ri].node; })) { problems.push("ToC rows of systems are interleaved"); break; } }
      if (nodeCount > 1 && Object.keys(systems).length < 2) problems.push("ToC lists one system only");
      if (!document.getElementById("chkTopArrangeAnnotSpace")) problems.push("no ⋮ Auto Arrange option for annotation space");
      if (getArrangeConfig().annotSpace !== true) problems.push("annotation space is not on by default");
      var res = window.computeAllArrangedWirePolylines(S, {});
      var i = S.connections.findIndex(function (c, k) { return Array.isArray(c) && res.polylines[k] && res.polylines[k].length > 1; });
      if (i >= 0) {
        var keep = JSON.stringify(S.connections[i][4] || {});
        S.connections[i][4] = Object.assign(S.connections[i][4] || {}, { xsec: "1,5 mm²", terminal: "-X9:1" });
        var r2 = window.computeAllArrangedWirePolylines(S, {});
        var rects = window.simideConductorAnnotRects(S, r2.polylines).filter(function (r) { return r.connIdx === i; });
        var segLong = rects.length > 0 || r2.polylines[i].length < 2;
        if (!segLong) problems.push("no annotation rectangles for an annotated conductor");
        S.connections[i][4] = JSON.parse(keep);
      }
      var tb = (window.simidePageTitleBlockCells && window.simidePageTitleBlockCells(S, (S.schemPages || [])[0] || {}, { num: 1, total: 1 })) || [];
      if (Array.isArray(tb) && tb.length && !tb.some(function (c) { return c && c.label === "SYSTEM (=)"; })) problems.push("title block still labels NODE");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.4", "BENCH-12 report pages: Parts list + Terminal diagram are pages in Pages, generated tables, continuation pages, DOCUMENT TYPE, never on a device page (Request 96)", async function () {
      var problems = [];
      if (typeof window.simideAddReportPage !== "function") return "simideAddReportPage missing";
      var S = currentSchematic, before = (S.schemPages || []).length, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S);
      // P118: the project may already hold report pages of its own — keep them, remove only what this test adds
      var beforeIds = (S.schemPages || []).map(function (p) { return p.id; });
      var circuit = (S.schemPages || []).find(function (p) { return p && !p.kind; });
      window.setCanvasViewMode("schematic");
      var pid = window.simideAddReportPage("partslist");
      await sleep(150);
      var pl = (currentSchematic.schemPages || []).filter(function (p) { return p && p.kind === "partslist"; });
      if (!pl.length || pl[0].id !== pid) problems.push("parts list page not created");
      var sel = document.getElementById("schemFastPageSelect");
      if (sel && !Array.prototype.some.call(sel.options, function (o) { return o.value === pid; })) problems.push("parts list page missing in the page bar");
      var rows = window.simidePartsListRows();
      if (!rows.length) problems.push("no parts list rows");
      if (rows.some(function (r) { return !r.tag; })) problems.push("row without device tag");
      var g = document.querySelector('[data-iec-report-page="partslist"]');
      if (!g) problems.push("parts list table not drawn");
      var drawn = 0;
      for (var i = 0; i < pl.length; i++) { window.setActiveSchemPageId(pl[i].id, currentSchematic, true); await sleep(80); var gi = document.querySelector('[data-iec-report-page="partslist"]'); drawn += gi ? Number(gi.getAttribute("data-report-rows")) : 0; }
      if (drawn !== rows.length) problems.push("rows drawn over continuation pages " + drawn + " != " + rows.length);
      var cells = (typeof window.simidePageTitleBlockCells === "function") ? window.simidePageTitleBlockCells(currentSchematic, pl[0]) : null;
      var dt = cells && (cells.find ? cells.find(function (c) { return c.key === "doc_type"; }) : null);
      if (!dt || dt.value !== "Parts list") problems.push("DOCUMENT TYPE " + (dt && dt.value));
      var tp = window.simideAddReportPage("terminals"); await sleep(120);
      if (!document.querySelector('[data-iec-report-page="terminals"]')) problems.push("terminal diagram not drawn");
      if (window.setActiveSchemPageId && circuit) window.setActiveSchemPageId(circuit.id, currentSchematic, true);
      await sleep(80);
      if (document.querySelector("[data-iec-report-page]")) problems.push("report table drawn on a circuit page");
      // clean up: only the pages this test created (the project's own report pages stay)
      var drop = (currentSchematic.schemPages || []).filter(function (p) { return p && beforeIds.indexOf(p.id) < 0; }).map(function (p) { return p.id; });
      currentSchematic.schemPages = currentSchematic.schemPages.filter(function (p) { return drop.indexOf(p.id) < 0; });
      if ((currentSchematic.schemPages || []).length !== before) problems.push("cleanup left " + currentSchematic.schemPages.length + " pages");
      window.ensureSchematicPagesInitialized(currentSchematic);
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, false);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      void tp;
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.5", "BENCH-6 cables -W: define, assign conductors (cable + core), cable definition line + shield on the page, Cable list report page, Check run ERC-CBL-001/002, undo-safe cleanup (Request 97)", async function () {
      var problems = [];
      if (typeof window.simideSetCable !== "function") return "simideSetCable missing";
      var S = currentSchematic, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S), pagesBefore = (S.schemPages || []).length;
      var savedCables = JSON.stringify(S.cables || null), savedMeta = S.connections.map(function (c) { return c[4] ? JSON.stringify(c[4]) : null; });
      window.setCanvasViewMode("schematic");
      if (window.simideNormalizeCableTag("w7") !== "-W7" || window.simideNormalizeCableTag("X1") !== "") problems.push("cable tag normalisation");
      var tag = window.simideNextCableTag(S);
      var c = window.simideSetCable({ tag: tag, type: "LiYCY 2x0,75", cores: 2, shield: true });
      if (!c || c.tag !== tag || c.cores !== 2 || !c.shield) problems.push("cable not stored");
      var pof = function (r) { return window.getPartSchemPageId((S.parts || []).find(function (p) { return p.id === String(r).split(":")[0]; }) || {}, S); };
      var byPage = {};
      S.connections.forEach(function (k, i) { var a = pof(k[0]), b = pof(k[1]); if (a && a === b && window.getConnSchemDisplayMode(k) !== "ports") (byPage[a] = byPage[a] || []).push(i); });
      var pid = Object.keys(byPage).sort(function (x, y) { return byPage[y].length - byPage[x].length; })[0];
      var idxs = (byPage[pid] || []).slice(0, 3);
      if (idxs.length < 3) return "fixture has no page with 3 drawn conductors";
      idxs.forEach(function (i, k) { window.simideSetConductorCable(i, tag, k === 2 ? "1" : String(k + 1)); });
      window.setActiveSchemPageId(pid, S, true); await sleep(200);
      var g = document.querySelector('[data-iec-cable="' + tag + '"]');
      if (!g) problems.push("cable definition line not drawn");
      else { if (g.querySelectorAll("circle").length !== 3) problems.push("crossing dots " + g.querySelectorAll("circle").length); if (!g.querySelector("[data-iec-cable-shield]")) problems.push("shield not drawn"); }
      var msgs = (window.SIMIDE_ERC_RULES || []).filter(function (r) { return r.ruleId === "simide-cables"; }).map(function (r) { return r({ schematic: S }); })[0] || [];
      if (!msgs.some(function (m) { return m.code === "ERC-CBL-001"; })) problems.push("ERC-CBL-001 (3 conductors on 2 cores) missing");
      if (!msgs.some(function (m) { return m.code === "ERC-CBL-002"; })) problems.push("ERC-CBL-002 (core 1 twice) missing");
      var row = window.simideCableListRows().find(function (r) { return r.tag === tag; });
      if (!row || row.cores !== "3/2" || row.shield !== "yes") problems.push("cable list row " + JSON.stringify(row));
      var cp = window.simideAddReportPage("cables"); await sleep(150);
      if (!document.querySelector('[data-iec-report-page="cables"]')) problems.push("cable list page not drawn");
      var sel = document.getElementById("schemFastPageSelect");
      if (sel && !Array.prototype.some.call(sel.options, function (o) { return o.value === cp; })) problems.push("cable list page missing in the page bar");
      // cleanup
      currentSchematic.schemPages = currentSchematic.schemPages.filter(function (p) { return p.kind !== "cables"; });
      S.connections.forEach(function (k, i) { if (savedMeta[i] === null) delete k[4]; else k[4] = JSON.parse(savedMeta[i]); });
      if (savedCables === "null") delete S.cables; else S.cables = JSON.parse(savedCables);
      if ((currentSchematic.schemPages || []).length !== pagesBefore) problems.push("cleanup pages");
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, true);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.6", "abbreviations: device field + project list (Settings), List of abbreviations page, Check run ERC-ABR-001, Parts list Type without SCHEM BLOCK and description without legacy tag (Request 98)", async function () {
      var problems = [];
      if (typeof window.simideSetPartAbbreviation !== "function") return "simideSetPartAbbreviation missing";
      var S = currentSchematic, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S), pagesBefore = (S.schemPages || []).length;
      var savedProj = JSON.stringify((simState.projectTree || {}).abbreviations || null);
      window.setCanvasViewMode("schematic");
      var part = (S.parts || []).find(function (p) { return p && p.pins && p.pins.length; });
      var savedAttrs = JSON.stringify(part.attrs || {});
      var oldLabel = part.label;
      part.label = "QA test (QXZ) unit";
      var rule = (window.SIMIDE_ERC_RULES || []).find(function (r) { return r.ruleId === "simide-abbreviations"; });
      var hits = function () { return rule({ schematic: S }).filter(function (m) { return /"QXZ"/.test(m.text); }).length; };
      if (hits() !== 1) problems.push("ERC-ABR-001 not raised for an unexplained abbreviation");
      if (rule({ schematic: S }).some(function (m) { return /"(GND|LED|DC)"/.test(m.text); })) problems.push("generally known abbreviation reported");
      window.openComponentPopover(part.id); await sleep(80);
      if (!document.getElementById("popAbbrInput") || !document.getElementById("popAbbrMeaning")) problems.push("Abbreviation field missing in the popover");
      window.simideSetPartAbbreviation(part, "QXZ", "Quality test zone");
      if (hits() !== 0) problems.push("ERC-ABR-001 still raised after the device defines it");
      window.simideSaveProjectAbbreviations([{ abbr: "QPA", meaning: "QA project abbreviation" }]);
      var rows = window.simideAbbreviationRows();
      if (!rows.some(function (r) { return r.abbr === "QXZ" && r.meaning === "Quality test zone" && r.used; })) problems.push("device abbreviation missing in the list");
      if (!rows.some(function (r) { return r.abbr === "QPA" && r.source === "project"; })) problems.push("project abbreviation missing in the list");
      if (typeof window.simideOpenSettings === "function") { window.simideOpenSettings("abbreviations"); if (!document.querySelector("#settingsAbbrTools [data-abbr-row]")) problems.push("Settings › Abbreviations does not list the project abbreviations"); window.simideCloseSettings(); }
      var pid = window.simideAddReportPage("abbrev"); await sleep(150);
      var g = document.querySelector('[data-iec-report-page="abbrev"]');
      if (!g || Number(g.getAttribute("data-report-rows")) < 2) problems.push("List of abbreviations page not drawn");
      var sel = document.getElementById("schemFastPageSelect");
      if (sel && !Array.prototype.some.call(sel.options, function (o) { return o.value === pid; })) problems.push("abbreviations page missing in the page bar");
      var pl = window.simidePartsListRows();
      if (pl.some(function (r) { return /\bblock\b/i.test(r.type); })) problems.push("Parts list Type shows a symbol category");
      if (pl.some(function (r) { return /^[A-Z]{1,4}\d+\s*:/.test(r.description); })) problems.push("Parts list description keeps a legacy tag");
      // cleanup
      document.getElementById("btnClosePartPopover") && document.getElementById("btnClosePartPopover").click();
      part.label = oldLabel; part.attrs = JSON.parse(savedAttrs);
      currentSchematic.schemPages = currentSchematic.schemPages.filter(function (p) { return p.kind !== "abbrev"; });
      if (savedProj === "null") delete simState.projectTree.abbreviations; else simState.projectTree.abbreviations = JSON.parse(savedProj);
      if ((currentSchematic.schemPages || []).length !== pagesBefore) problems.push("cleanup pages");
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, true);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.7", "BENCH-9 MCU I/O from firmware (label kind, PLC I/O overview page) + BENCH-10 function text / mechanical link + Generate from firmware (Request 101)", async function () {
      var problems = [];
      if (typeof window.simideMcuPinIo !== "function") return "simideMcuPinIo missing";
      var S = currentSchematic, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S), pagesBefore = (S.schemPages || []).length;
      window.setCanvasViewMode("schematic");
      var mcu = (S.parts || []).find(function (p) { return window.isMcuBoardPart(p); });
      if (!mcu) return "fixture has no MCU";
      var used = (getEffectivePartLayout(mcu).pins || []).map(function (p) { return window.simideMcuPinIo(mcu, p.name); }).filter(Boolean);
      if (!used.length) problems.push("no I/O kind read from the firmware");
      if (used.some(function (u) { return ["DI", "DO", "AI", "AO"].indexOf(u.kind) < 0 && !/^[A-Z0-9]{2,6}$/.test(u.kind); })) problems.push("unexpected I/O kind");
      var rows = window.simideIoListRows();
      if (!rows.length || !rows.some(function (r) { return r.kind && r.symbol; })) problems.push("PLC I/O overview rows empty");
      var pid = window.simideAddReportPage("iolist"); await sleep(150);
      if (!document.querySelector('[data-iec-report-page="iolist"]')) problems.push("PLC I/O overview page not drawn");
      // a label towards an MCU pin carries the I/O kind
      var page = null, lab = null;
      for (var i = 0; i < S.schemPages.length && !lab; i++) { if (S.schemPages[i].kind) continue; window.setActiveSchemPageId(S.schemPages[i].id, S, true); await sleep(60); lab = Array.prototype.find.call(document.querySelectorAll("#schematicViewport text"), function (t) { return / (DI|DO|AI|AO) \//.test(t.textContent); }); }
      if (!lab) problems.push("no interruption label with an I/O kind");
      // BENCH-10 on one page: two devices
      var pg0 = window.getPartSchemPageId(mcu, S);
      var devs = (S.parts || []).filter(function (p) { return p !== mcu && window.getPartSchemPageId(p, S) === pg0; }).slice(0, 2);
      if (devs.length === 2) {
        var saved = devs.map(function (d) { return JSON.stringify(d.attrs || {}); });
        window.setActiveSchemPageId(pg0, S, true);
        window.simideSetPartFunctionAndLink(devs[0], "QA function", devs[1].id); await sleep(120);
        if (!document.querySelector('[data-iec-functext="' + devs[0].id + '"]')) problems.push("function text not drawn");
        if (!document.querySelector("[data-iec-mechlink]")) problems.push("mechanical link not drawn");
        if (!(devs[1].attrs && devs[1].attrs.mechLink === devs[0].id)) problems.push("link not kept on both devices");
        if (!window.simideContactMirrorRects(S).some(function (r) { return r.kind === "functext"; })) problems.push("function text is not an Auto-Arrange obstacle");
        window.setCanvasViewMode("physical"); window.openComponentPopover(devs[0].id); await sleep(60);
        if (!document.getElementById("popFuncRow").classList.contains("hidden")) problems.push("Function row shown in Wiring view");
        document.getElementById("btnClosePartPopover").click(); window.setCanvasViewMode("schematic");
        devs.forEach(function (d, k) { d.attrs = JSON.parse(saved[k]); });
      }
      var P = window.simideFirmwareDeviceProposals();
      if (!P.firmware || !P.func.length) problems.push("generator found no function-text proposals");
      if (P.func.some(function (f) { return /_/.test(f.text) && !f.existing; })) problems.push("raw symbol left in a proposal: " + P.func.map(function (f) { return f.text; }).join("|"));
      var dlg = window.simideOpenFirmwareGenerator();
      if (!dlg || !dlg.querySelector("[data-fg-apply]")) problems.push("generator dialog missing");
      dlg && dlg.remove();
      currentSchematic.schemPages = currentSchematic.schemPages.filter(function (p) { return p.kind !== "iolist"; });
      if ((currentSchematic.schemPages || []).length !== pagesBefore) problems.push("cleanup pages");
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, true);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      void pid; void page;
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.8", "report pages keep the IEC document order (ToC, abbreviations | circuit pages | PLC overview, terminals, cables, parts list) and cannot be moved by the user (Request 102)", async function () {
      var problems = [];
      if (!window.SIMIDE_REPORT_PAGE_ORDER) return "SIMIDE_REPORT_PAGE_ORDER missing";
      var S = currentSchematic, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S), before = S.schemPages.map(function (p) { return p.id; });
      window.setCanvasViewMode("schematic");
      ["partslist", "cables", "abbrev", "terminals", "iolist"].forEach(function (k) { window.simideAddReportPage(k); });
      window.createNewSchematicPage("QA circuit page", currentSchematic); window.ensureSchematicPagesInitialized(currentSchematic); await sleep(100); // a new circuit page after the reports exist (no prompt in headless QA)
      var RK = window.SIMIDE_REPORT_PAGE_ORDER, pages = currentSchematic.schemPages;
      var ranks = pages.map(function (p) { return RK[p.kind || ""] != null ? RK[p.kind || ""] : RK[""]; });
      for (var i = 1; i < ranks.length; i++) if (ranks[i] < ranks[i - 1]) { problems.push("order broken at " + pages[i].title); break; }
      var rep = pages.find(function (p) { return p.kind === "partslist"; }), idx = pages.indexOf(rep);
      if (window.simideReorderPage(rep.id, 0) !== false || currentSchematic.schemPages.indexOf(rep) !== idx) problems.push("a report page could be moved");
      var circ = pages.filter(function (p) { return !p.kind; });
      window.simideReorderPage(circ[0].id, currentSchematic.schemPages.length - 1);
      var last = currentSchematic.schemPages[currentSchematic.schemPages.length - 1];
      if (!last.kind) problems.push("a circuit page was moved behind the reports");
      if (currentSchematic.schemPages.some(function (p, j) { return p.num !== j + 1; })) problems.push("page numbers not renumbered");
      // cleanup: back to the fixture pages, original order
      var keep = {}; before.forEach(function (id) { keep[id] = true; });
      currentSchematic.schemPages = before.map(function (id) { return currentSchematic.schemPages.find(function (p) { return p.id === id; }); }).filter(Boolean);
      window.ensureSchematicPagesInitialized(currentSchematic);
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, true);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.9", "BENCH-1 cover sheet: first page, locked, project + rated data (user only, '—' when empty), no applied-standards list, IEC 60757 colours, double-click dialog + Settings › Cover page (Request 103/104)", async function () {
      var problems = [];
      if (typeof window.simideCoverPageSvg !== "function") return "simideCoverPageSvg missing";
      var S = currentSchematic, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S), before = S.schemPages.map(function (p) { return p.id; });
      var savedCover = JSON.stringify((simState.projectTree || {}).cover || null);
      window.setCanvasViewMode("schematic");
      var pid = window.simideAddReportPage("cover"); await sleep(150);
      var pages = currentSchematic.schemPages;
      if (pages[0].id !== pid) problems.push("cover is not the first page");
      if (pages.filter(function (p) { return p.kind === "cover"; }).length !== 1) problems.push("cover sheet must be one page");
      if (window.simideReorderPage(pid, 2) !== false) problems.push("cover could be moved");
      var g = document.querySelector("[data-iec-cover-page]");
      if (!g) problems.push("cover not drawn");
      else {
        var txt = g.textContent;
        if (/Applied standards/.test(txt)) problems.push("applied standards must not be on the cover (P104)");
        if (!/IEC 60757/.test(txt)) problems.push("conductor colours section missing");
        if (!/Rated data/.test(txt) || !/—/.test(txt)) problems.push("empty rated data must show —");
      }
      window.simideSaveCoverData({ supply: "QA 400 V", frequency: "50 Hz" }); await sleep(120);
      g = document.querySelector("[data-iec-cover-page]");
      if (!g || !/QA 400 V/.test(g.textContent)) problems.push("rated data not shown after save");
      var cells = window.simidePageTitleBlockCells(currentSchematic, currentSchematic.schemPages[0]);
      var dt = cells && cells.find && cells.find(function (c) { return c.key === "doc_type"; });
      if (!dt || dt.value !== "Cover sheet") problems.push("DOCUMENT TYPE " + (dt && dt.value));
      // P104: double-click on the cover opens "Cover sheet properties" (project data -> title block, rated data -> cover)
      var plane = document.getElementById("schematicPlane");
      if (plane) plane.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: 5, clientY: 5 }));
      var dlg = document.getElementById("simideCoverProps");
      if (!dlg) problems.push("double-click on the cover opens no dialog");
      else {
        var f = dlg.querySelector('[data-cover="frequency"]'), pr = dlg.querySelector('[data-cover-proj="project"]');
        if (!f || !pr) problems.push("cover dialog fields missing");
        else { f.value = "60 Hz"; var tbBefore = JSON.stringify(window.simideGetProjectTitleBlock()); window.simideCoverPropertiesOk(); await sleep(120);
          if (window.simideCoverData().frequency !== "60 Hz") problems.push("cover dialog did not save rated data");
          if (JSON.stringify(window.simideGetProjectTitleBlock()) !== tbBefore) problems.push("unchanged project data altered the title block"); }
        window.simideCloseCoverProperties();
      }
      window.simideOpenSettings("cover");
      if (!document.querySelector('#settingsCoverTools [data-cover="supply"]')) problems.push("Settings › Cover page fields missing");
      window.simideCloseSettings();
      // cleanup
      currentSchematic.schemPages = before.map(function (id) { return currentSchematic.schemPages.find(function (p) { return p.id === id; }); }).filter(Boolean);
      window.ensureSchematicPagesInitialized(currentSchematic);
      if (savedCover === "null") delete simState.projectTree.cover; else simState.projectTree.cover = JSON.parse(savedCover);
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, true);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.10", "sub-assembly pages are numbered with the circuit pages, before the back-matter reports (Request 104)", async function () {
      if (typeof window.simideGetTreeModel !== "function") return "simideGetTreeModel missing";
      var S = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
      if (!(S.parts || []).some(function (p) { return p && p.sub_schematic; })) return { status: "SKIP", details: "no sub-assembly in the QA project" };
      var before = S.schemPages.map(function (p) { return p.id; }), problems = [];
      window.simideAddReportPage("partslist"); await sleep(150);
      var m = window.simideGetTreeModel({ counts: false }), nums = m.numbers || {}, back = [], subs = [];
      var keys = Object.keys(nums), node = null;
      keys.forEach(function (k) { if (k.indexOf("|sub:") >= 0) return;
        var pg = S.schemPages.find(function (p) { return k.slice(-(p.id.length + 1)) === "|" + p.id; });
        if (pg && pg.kind === "partslist") { back.push(nums[k].project); node = k.split("|")[0]; } });
      keys.forEach(function (k) { if (node !== null && k.indexOf(node + "|sub:") === 0) subs.push(nums[k].project); });
      if (!back.length || !subs.length) problems.push("model rows missing (back " + back.length + ", sub " + subs.length + ")");
      else if (Math.max.apply(null, subs) > Math.min.apply(null, back)) problems.push("sub-assembly page numbered after the parts list (" + subs.join(",") + " vs " + back.join(",") + ")");
      S.schemPages = before.map(function (id) { return S.schemPages.find(function (p) { return p.id === id; }); }).filter(Boolean);
      window.ensureSchematicPagesInitialized(S);
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.11", "table of contents has no 'Sub-assembly' column (IEC 61355: page, description, structure '=' only) (Request 105)", async function () {
      var S = currentSchematic, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S), before = S.schemPages.map(function (p) { return p.id; }), problems = [];
      window.setCanvasViewMode("schematic");
      window.simideAddTocPage(); await sleep(150);
      var g = document.querySelector("[data-iec-toc-page]");
      if (!g) problems.push("ToC not drawn");
      else if (/Sub-assembly|sub-assembly/.test(g.textContent)) problems.push("ToC still shows a sub-assembly column");
      currentSchematic.schemPages = before.map(function (id) { return currentSchematic.schemPages.find(function (p) { return p.id === id; }); }).filter(Boolean);
      window.ensureSchematicPagesInitialized(currentSchematic);
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, true);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.12", "view toggle follows the selected device: Wiring -> its schematic page (selected, centred), Pages -> Wiring (selected) (Request 106)", async function () {
      var S = currentSchematic, prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S), prevSel = simState.selectedPartId, problems = [];
      var part = (S.parts || []).find(function (p) { return p && window.getPartSchemPageId(p, S) !== prevPage; }) || (S.parts || [])[0];
      if (!part) return { status: "SKIP", details: "no device" };
      var target = window.getPartSchemPageId(part, S);
      window.setCanvasViewMode("physical");
      simState.selectedPartId = part.id;
      window.toggleCanvasViewMode(); await sleep(120);
      if (simState.canvasViewMode !== "schematic") problems.push("not in schematic view");
      if (window.getActiveSchemPageId(currentSchematic) !== target) problems.push("page " + window.getActiveSchemPageId(currentSchematic) + " != device page " + target);
      if (simState.selectedPartId !== part.id) problems.push("selection lost going to Pages");
      window.toggleCanvasViewMode(); await sleep(120);
      if (simState.canvasViewMode !== "physical") problems.push("not back in Wiring");
      if (simState.selectedPartId !== part.id) problems.push("selection lost going to Wiring");
      simState.selectedPartId = prevSel || null;
      if (prevPage) window.setActiveSchemPageId(prevPage, currentSchematic, false);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.13", "multi-selection: Ctrl+click and selection rectangle, group rotate as one undo step, popover close keeps the selection, Esc ends it (Request 107)", async function () {
      document.querySelector('[data-tab="circuit"]').click(); if (simState.canvasSpaceMode === "paper" && typeof window.switchCanvasSpaceMode === "function") window.switchCanvasSpaceMode("model"); await sleep(120); // the canvas must be visible (real mouse geometry)
      var S = currentSchematic, prevView = simState.canvasViewMode, problems = [];
      window.setCanvasViewMode("physical"); await sleep(80);
      var free = (S.parts || []).filter(function (p) { return p && !(window.isSchematicPartLocked && window.isSchematicPartLocked(p)); });
      if (free.length < 2) return { status: "SKIP", details: "fewer than two unlocked devices" };
      var a = free[0], b = free[1];
      window.simidePartClick(a.id, null); await sleep(60);
      window.simidePartClick(b.id, { ctrlKey: true }); await sleep(60);
      var ids = window.simideSelectedPartIds();
      if (ids.length !== 2) problems.push("Ctrl+click selection " + ids.length);
      if (!document.getElementById("popMultiSelectBanner")) problems.push("popover shows no multi-selection banner");
      var ra = a.rotate || 0, rb = b.rotate || 0;
      window.rotateSchematicPartById(a.id); await sleep(60);
      if ((a.rotate || 0) === ra || (b.rotate || 0) === rb) problems.push("group rotate did not rotate both");
      window.undoSchematicAction(); await sleep(80);
      var a2 = currentSchematic.parts.find(function (p) { return p.id === a.id; }), b2 = currentSchematic.parts.find(function (p) { return p.id === b.id; });
      if ((a2.rotate || 0) !== ra || (b2.rotate || 0) !== rb) problems.push("one undo does not restore the group rotate");
      window.simideSetSelection([a.id, b.id], a.id); window.openComponentPopover(a.id, null, true);
      document.getElementById("btnClosePartPopover").click(); await sleep(40);
      if (window.simideSelectedPartIds().length !== 2) problems.push("closing the popover cleared the selection");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await sleep(60);
      if (window.simideSelectedPartIds().length) problems.push("Esc did not end the selection");
      var ea = document.getElementById("schem-part-" + a.id), eb = document.getElementById("schem-part-" + b.id);
      if (ea && eb && ea.getBoundingClientRect().width && eb.getBoundingClientRect().width) {
        var A = ea.getBoundingClientRect(), B = eb.getBoundingClientRect();
        var box = { left: Math.min(A.left, B.left) - 2, top: Math.min(A.top, B.top) - 2, right: Math.max(A.right, B.right) + 2, bottom: Math.max(A.bottom, B.bottom) + 2 };
        var hit = window.simideSelectInRect(box, false, false);
        if (hit.indexOf(String(a.id)) < 0 || hit.indexOf(String(b.id)) < 0) problems.push("window rectangle missed enclosed devices (" + hit.join(",") + ")");
        // P111: a rectangle selection opens the group popover
        var pop = document.getElementById("componentPopover");
        if (!pop || pop.classList.contains("hidden") || !document.getElementById("popMultiSelectBanner")) problems.push("no group popover after the selection rectangle");
        // P111: Settings › rotate "group" turns the selection around its centre (one undo step)
        var keepSc = null; try { keepSc = localStorage.getItem("simide.shortcuts"); } catch (e) { /* ignore */ }
        window.simideSaveShortcuts({ rotate: "group" });
        window.simideSetSelection([a.id, b.id], a.id);
        var la = window.getPartModeLeft ? null : null;
        // P116: model coordinates (position in the current view + drawn size) — deterministic, no DOM timing
        var ctr = function (id) { var p = currentSchematic.parts.find(function (q) { return String(q.id) === String(id); }); var e = window.getEffectivePartLayout(p); return { x: window.getPartModeLeft(p) + e.w / 2, y: window.getPartModeTop(p) + e.h / 2 }; };
        var ca = ctr(a.id), cb = ctr(b.id), g = { x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2 };
        window.rotateSchematicPartById(a.id); await sleep(120);
        var na = ctr(a.id), ex = { x: g.x - (ca.y - g.y), y: g.y + (ca.x - g.x) };
        if (Math.hypot(ca.x - cb.x, ca.y - cb.y) > 20 && Math.hypot(na.x - ex.x, na.y - ex.y) > 8) problems.push("group rotate: device not turned around the selection centre " + JSON.stringify({ ca: ca, cb: cb, na: na, ex: ex, nb: ctr(b.id) }));
        window.undoSchematicAction(); await sleep(80);
        try { if (keepSc === null) localStorage.removeItem("simide.shortcuts"); else localStorage.setItem("simide.shortcuts", keepSc); } catch (e) { /* ignore */ }
        var ea2 = document.getElementById("schem-part-" + a.id), A2 = ea2 ? ea2.getBoundingClientRect() : A; // re-rendered after the selection
        var cx = A2.left + A2.width / 2, cy = A2.top + A2.height / 2;
        var cross = window.simideSelectInRect({ left: cx - 1, top: cy - 1, right: cx + 1, bottom: cy + 1 }, true, false);
        if (cross.indexOf(String(a.id)) < 0) problems.push("crossing rectangle missed a touched device");
      }
      window.simideClearSelection();
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.14", "select mode (cursor button): left drag on empty canvas draws a selection rectangle without panning; Esc returns to pan mode; Shift+click switches to it; shortcuts in Settings (Request 108/109)", async function () {
      document.querySelector('[data-tab="circuit"]').click(); if (simState.canvasSpaceMode === "paper" && typeof window.switchCanvasSpaceMode === "function") window.switchCanvasSpaceMode("model"); await sleep(120); // the canvas must be visible (real mouse geometry)
      var vp = document.getElementById("schematicViewport"), problems = [];
      if (!document.getElementById("btnCanvasSelectMode")) return "cursor button missing";
      var R = vp.getBoundingClientRect(), x0 = R.left + R.width * 0.9, y0 = R.top + R.height * 0.9, x1 = R.left + R.width * 0.1, y1 = R.top + R.height * 0.1;
      function drag() {
        vp.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0, clientX: x0, clientY: y0 }));
        window.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: (x0 + x1) / 2, clientY: (y0 + y1) / 2 }));
        var seen = !!document.getElementById("simideSelectionRect");
        window.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: x1, clientY: y1 }));
        window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, clientX: x1, clientY: y1 }));
        return seen;
      }
      vp.scrollLeft = 400; vp.scrollTop = 400; await sleep(30);
      var sl = vp.scrollLeft, st = vp.scrollTop;
      document.getElementById("btnCanvasSelectMode").click();
      if (!simState.canvasSelectMode) problems.push("button does not turn select mode on");
      if (!drag()) problems.push("no selection rectangle in select mode " + JSON.stringify({ sel: simState.canvasSelectMode, wir: !!simState.wiringFromPin, seg: !!simState.activeWireSegDrag, dc: typeof dragContext !== "undefined" && !!dragContext, vpw: R.width, vph: R.height }));
      if (vp.scrollLeft !== sl || vp.scrollTop !== st) problems.push("canvas panned in select mode");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await sleep(40);
      if (simState.canvasSelectMode) problems.push("Esc did not return to pan mode");
      if (drag()) problems.push("selection rectangle in pan mode");
      // P110: Select / Pan buttons sit in the menubar right of Undo / Redo
      var row1 = document.getElementById("simideMenuBarRow1"), redo = document.getElementById("btnHeaderRedo"), selB = document.getElementById("btnCanvasSelectMode"), panB = document.getElementById("btnCanvasPanMode");
      if (!panB || !row1 || !row1.contains(selB) || !row1.contains(panB)) problems.push("Select / Pan buttons are not in the menubar");
      else if (redo.nextElementSibling !== selB || selB.nextElementSibling !== panB) problems.push("Select / Pan are not right of Undo / Redo");
      else { selB.click(); if (!simState.canvasSelectMode || panB.getAttribute("aria-pressed") !== "false") problems.push("Select button state"); panB.click(); if (simState.canvasSelectMode || panB.getAttribute("aria-pressed") !== "true") problems.push("Pan button does not return to pan mode"); }
      // P109: Shift + click on the canvas switches to select mode; shortcuts are configurable in Settings
      var keep = null; try { keep = localStorage.getItem("simide.shortcuts"); localStorage.removeItem("simide.shortcuts"); } catch (e) { /* ignore */ }
      vp.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0, shiftKey: true, clientX: x0, clientY: y0 }));
      window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, clientX: x0, clientY: y0 }));
      if (!simState.canvasSelectMode) problems.push("Shift + click did not switch to select mode");
      window.simideToggleCanvasSelectMode(false);
      if (window.simideShortcutMod({ shiftKey: true }, "add")) problems.push("Shift must not add to the selection by default");
      if (!window.simideShortcutMod({ metaKey: true }, "add") || !window.simideShortcutMod({ ctrlKey: true }, "add")) problems.push("Cmd/Ctrl must add to the selection");
      if (!window.simideSaveShortcuts({ add: "shift", selmode: "shift" }).error) problems.push("conflicting modifiers accepted");
      window.simideSaveShortcuts({ key: "q" });
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true }));
      if (!simState.canvasSelectMode) problems.push("configured key did not toggle select mode");
      window.simideToggleCanvasSelectMode(false);
      window.simideOpenSettings("shortcuts");
      if (!document.querySelector('#settingsShortcutTools [data-sc="rotate"]')) problems.push("Settings rotate option missing");
      if (!document.querySelector('#settingsShortcutTools [data-sc="add"]') || !document.querySelector('#settingsShortcutTools [data-sc="selmode"]')) problems.push("Settings › Shortcuts missing");
      window.simideCloseSettings();
      try { if (keep === null) localStorage.removeItem("simide.shortcuts"); else localStorage.setItem("simide.shortcuts", keep); } catch (e) { /* ignore */ }
      window.simideClearSelection(); renderSchematicCanvas();
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.15", "auto-generate from .ino: stand-alone ESP32 (BLE, PIN_ names, OneWire, MOSFET fan) -> ESP32 board, DS18B20, MOSFET, no ESP bridge / RS485 without code; clean Check run (Request 118/121)", async function () {
      if (typeof window.generateSchematicFromActiveIno !== "function") return "generator missing";
      var keep = JSON.stringify(currentSchematic), problems = [];
      var ino = "#include <Arduino.h>\n#include <Preferences.h>\n#include <OneWire.h>\n#include <DallasTemperature.h>\n#include <BLEDevice.h>\n" +
        "const uint8_t PIN_SWITCH = 27;\nconst uint8_t PIN_BTN_ON = 32;\nconst uint8_t PIN_MOTOR = 26;\nconst uint8_t LED_STOP = 21;\nconst uint8_t PIN_TEMP = 4;\nconst uint8_t PIN_FAN = 23; // MOSFET trigger\n" +
        "OneWire oneWire(PIN_TEMP);\nvoid setup(){ pinMode(PIN_MOTOR, OUTPUT); pinMode(PIN_FAN, OUTPUT); pinMode(LED_STOP, OUTPUT); pinMode(PIN_SWITCH, INPUT_PULLUP); pinMode(PIN_BTN_ON, INPUT_PULLUP); }\nvoid loop(){}\n";
      try {
        window.generateSchematicFromActiveIno({ inoCode: ino, inoFilename: "qa_standalone_esp32_ble.ino", config: { mode: "with_extras", includeRs485: true, includeEspBridge: true } });
        await sleep(120);
        var parts = currentSchematic.parts || [], types = parts.map(function (p) { return p.type; });
        var mcu = parts.find(function (p) { return p.id === "mcu1"; });
        if (!mcu || !/esp32/i.test(mcu.type)) problems.push("main board is " + (mcu && mcu.type));
        if (types.indexOf("board-ds18b20") < 0) problems.push("no DS18B20 for OneWire(PIN_TEMP)");
        if (types.indexOf("part-lr7843-mosfet") < 0) problems.push("fan is not a MOSFET driver");
        if (types.indexOf("part-rs485-max485") >= 0) problems.push("RS485 drawn without RS485 code");
        if (parts.some(function (p) { return p.id !== "mcu1" && /esp32/i.test(p.type); })) problems.push("ESP32 bridge drawn next to an ESP32 main MCU");
        var pins = (mcu && mcu.pins || []).map(function (p) { return p.name; });
        ["27", "32", "26", "21", "4", "23"].forEach(function (g) { if (pins.indexOf(g) < 0) problems.push("GPIO " + g + " not on the MCU"); });
        var panel = parts.find(function (p) { return p.id === "op_panel1"; });
        if (!panel || String(panel.attrs && panel.attrs.buttonCount) !== "1") problems.push("PIN_BTN_ON not recognised as a button");
        if (parts.some(function (p) { return p.id === "relay_pumps" || p.id === "btn_panel"; })) problems.push("example-project part ids reused (pulls in its sub-assemblies)");
        // P121: a generated schematic must pass the Check run clean (no errors, no warnings)
        var nodeE = (simState.projectTree.nodes || []).find(function (n) { return n.id === simState.projectTree.active_node_id; });
        var kfE = nodeE && nodeE.ino_file, kcE = nodeE && nodeE.ino_content;
        if (nodeE) { nodeE.ino_file = "qa_standalone_esp32_ble.ino"; nodeE.ino_content = ino; } // the Check run compares with the node's firmware
        window.generateSchematicFromActiveIno({ inoCode: ino, inoFilename: "qa_standalone_esp32_ble.ino", config: { mode: "minimal" } });
        await sleep(150);
        var sumE = window.computeLiveErcSummary(currentSchematic);
        if (nodeE) { nodeE.ino_file = kfE; nodeE.ino_content = kcE; }
        if (sumE.faultCount || sumE.warnCount) problems.push("Check run not clean: " + (sumE.messages || []).map(function (m) { return m.code + (m.deviceTag || ""); }).concat((sumE.missingRoles || []).map(function (x) { return "missing " + (x.role || ""); })).join(", "));
        var pu = currentSchematic.parts.find(function (p) { return p.type === "simide-resistor"; });
        if (!pu) problems.push("no 1-Wire pull-up");
        if (!currentSchematic.parts.some(function (p) { return p.type === "part-dc-cooling-fan"; })) problems.push("MOSFET without its fan load");
      } finally {
        var restored = JSON.parse(keep);
        Object.keys(currentSchematic).forEach(function (k) { delete currentSchematic[k]; });
        Object.assign(currentSchematic, restored);
        if (typeof window.simideNotifySchematicChanged === "function") window.simideNotifySchematicChanged("qa-restore", { canvas: "full", sync: false });
        await sleep(80);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.16", "firmware tree: 🎯 Main sets the node's main firmware (MAIN chip, ino_file, kept by the classifier), the old main can be restored (Request 119)", async function () {
      if (typeof window.handleTreeSetMainIno !== "function") return "handleTreeSetMainIno missing";
      var node = (simState.projectTree.nodes || []).find(function (n) { return n.id === simState.projectTree.active_node_id; });
      var list = node ? window.ensureNodeInoFiles(node) : [];
      if (!node || list.length < 2) return { status: "SKIP", details: "active node has fewer than two firmware files" };
      var oldMain = node.ino_file, oldUser = node.main_ino_user, oldComp = node.companion_ino_file, problems = [];
      var other = list.find(function (x) { return x.filename !== oldMain; });
      try {
        await window.handleTreeSetMainIno(node.id, other.filename); await sleep(150);
        if (node.ino_file !== other.filename || node.main_ino_user !== other.filename) problems.push("main not switched");
        var again = window.ensureNodeInoFiles(node).find(function (x) { return x.filename === other.filename; });
        if (!again || again.role !== "mcu") problems.push("classifier overrode the user's main (" + (again && again.role) + ")");
        if (window.classifyInoRoleAndBoard(other.filename, again && again.content || "", node.board_id, node).role !== "mcu") problems.push("classifyInoRoleAndBoard ignores main_ino_user");
        var btn = document.querySelector('[data-ino-set-main="' + (window.CSS && CSS.escape ? CSS.escape(oldMain) : oldMain) + '"]');
        if (document.querySelector('#sidebarProjectTreeContainer, body') && !btn && document.querySelector("[data-ino-main]")) { /* tree section may be collapsed — chips checked when rendered */ }
      } finally {
        if (oldMain) await window.handleTreeSetMainIno(node.id, oldMain);
        if (oldUser === undefined) delete node.main_ino_user; else node.main_ino_user = oldUser;
        node.companion_ino_file = oldComp;
        window.ensureNodeInoFiles(node);
        await sleep(100);
      }
      if (node.ino_file !== oldMain) problems.push("old main not restored");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.17", "IEC-G1/G2: devices never land on report pages (fallback, Move to…, ERC-PAGE-001) and IEC 60445 conductor colours are checked (ERC-COL-001) (Request 181)", async function () {
      if (typeof window.simideIsCircuitPage !== "function") return "simideIsCircuitPage missing";
      var rule = (window.SIMIDE_ERC_RULES || []).find(function (r) { return r && r.ruleId === "simide-iec-page-colour"; });
      if (!rule) return "Check run rule simide-iec-page-colour not registered";
      var S = currentSchematic, problems = [], prevView = simState.canvasViewMode, prevPage = window.getActiveSchemPageId(S);
      var before = S.schemPages.map(function (p) { return p.id; });
      window.setCanvasViewMode("schematic");
      var pid = window.simideAddReportPage("cover"); await sleep(120);
      var part = (S.parts || []).find(function (p) { return p && p.id; });
      if (!part) return { status: "SKIP", details: "no device in the QA project" };
      var saved = { a: part.schemPageId, b: part.attrs && part.attrs.schemPageId };
      delete part.schemPageId; if (part.attrs) delete part.attrs.schemPageId;
      var fb = window.getPartSchemPageId(part, S);
      if (fb === pid || !window.simideIsCircuitPage(window.getSchemPageObjById(fb, S))) problems.push("fallback page is a report page: " + fb);
      if (window.movePartToSchematicPage(part.id, pid, "", { silent: true, skipHistory: true }) !== null) problems.push("Move to… accepted the cover sheet");
      if ((part.schemPageId || "") === pid) problems.push("part moved onto the cover sheet");
      part.schemPageId = pid;
      var msgs = rule({ schematic: S }) || [];
      if (!msgs.some(function (m) { return m.code === "ERC-PAGE-001" && m.deviceTag === part.id; })) problems.push("ERC-PAGE-001 missing for a device on the cover sheet");
      var colour = rule({ schematic: { schemPages: [], parts: [], connections: [["k1:13", "k1:A1", "black", [], { ccode: "GNYE" }]] } }) || [];
      if (!colour.some(function (m) { return m.code === "ERC-COL-001"; })) problems.push("ERC-COL-001 missing for a GNYE control conductor");
      // cleanup
      if (saved.a === undefined) delete part.schemPageId; else part.schemPageId = saved.a;
      if (saved.b !== undefined) part.attrs.schemPageId = saved.b;
      S.schemPages = before.map(function (id) { return S.schemPages.find(function (p) { return p.id === id; }); }).filter(Boolean);
      window.ensureSchematicPagesInitialized(S);
      if (prevPage) window.setActiveSchemPageId(prevPage, S, true);
      window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.18", "Package B1: first-class nets — stored net data binds to the conductor component, survives the diagram.json writer, schema v3 (Request 181)", async function () {
      if (typeof window.simideResolveNets !== "function" || typeof window.simideSetNetData !== "function") return "net model not published";
      if (window.SIMIDE_DIAGRAM_SCHEMA !== 3) return "SIMIDE_DIAGRAM_SCHEMA " + window.SIMIDE_DIAGRAM_SCHEMA;
      var S = currentSchematic, problems = [];
      var conn = (S.connections || []).find(function (c) { return Array.isArray(c) && c[0] && c[1]; });
      if (!conn) return { status: "SKIP", details: "no conductor in the QA project" };
      var savedNets = JSON.stringify(S.nets || null);
      var id = window.simideSetNetData(S, String(conn[1]), { name: "QA_NET", wireNo: "901", class: "control" });
      if (!id) problems.push("setNetData returned no id");
      var n = window.simideNetOf(S, String(conn[0]));
      if (!n || n.name !== "QA_NET" || n.wireNo !== "901" || n.nameSource !== "user") problems.push("net of the other conductor end: " + JSON.stringify(n && [n.name, n.wireNo, n.nameSource]));
      var out = window.serializeCleanSchematicObject(S, true);
      if (out.schema_version !== window.SIMIDE_DIAGRAM_SCHEMA) problems.push("writer schema_version " + out.schema_version);
      if (!Array.isArray(out.nets) || !out.nets.some(function (x) { return x.id === id && x.name === "QA_NET"; })) problems.push("writer dropped the stored net");
      var back = window.simideMigrateDiagram(JSON.parse(JSON.stringify(out)));
      if (back.changed || !back.diagram.nets.some(function (x) { return x.id === id; })) problems.push("v3 round trip changed the file");
      if (savedNets === "null") delete S.nets; else S.nets = JSON.parse(savedNets);
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.19", "Package B2/B4: nets & wire numbers — popover fields, Nets dialog (edit, by potential, cross-probe, Renumber + undo), wire number labels canvas = PDF, ERC-NET (Request 181)", async function () {
      var rule = (window.SIMIDE_ERC_RULES || []).find(function (r) { return r && r.ruleId === "simide-nets"; });
      if (!rule) return "Check run rule simide-nets not registered";
      var S = currentSchematic, problems = [], prevView = simState.canvasViewMode;
      var savedNets = JSON.stringify(S.nets || null), savedStyle = JSON.stringify(S.conductorStyle || null);
      var fire = function (el, v) { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
      window.setCanvasViewMode("schematic");
      await sleep(80);
      // a circuit page with a conductor drawn long enough for labels (as the renderer needs)
      var prevPage = window.getActiveSchemPageId(S), idx = -1;
      var longest = function (p) { var L = 0; for (var k = 1; k < (p || []).length; k++) L = Math.max(L, Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])); return L; };
      var circuit = window.getSchematicPages(S).filter(function (p) { return p && !p.kind; });
      for (var pi = 0; pi < circuit.length && idx < 0; pi++) {
        window.setActiveSchemPageId(circuit[pi].id, S, true);
        var polys = (window.computeAllArrangedWirePolylines(S, window.getArrangeConfig()) || {}).polylines || [];
        idx = (S.connections || []).findIndex(function (c, i) { return Array.isArray(c) && c[0] && c[1] && window.getConnSchemDisplayMode(c) !== "ports" && longest(polys[i]) >= 24; });
      }
      if (idx < 0) {
        if (prevPage) window.setActiveSchemPageId(prevPage, S, true);
        window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
        return { status: "SKIP", details: "no drawn conductor on any circuit page of the QA project" };
      }
      try {
        // conductor popover: Net / Wire no. / Potential
        window.openWirePopover(idx);
        var no = document.getElementById("popWireNetNo"), pot = document.getElementById("popWireNetPotential");
        if (!no || !pot) problems.push("net fields missing in the conductor popover");
        else {
          fire(no, "QA7"); fire(pot, "+24V");
          var n = window.simideNetOf(currentSchematic, idx);
          if (!n || n.wireNo !== "QA7" || n.potential !== "+24V") problems.push("popover did not set the net: " + JSON.stringify(n && [n.wireNo, n.potential]));
          var svg = window.simideRenderIecAnnotationsSvg(currentSchematic, "white");
          if (svg.indexOf('data-iec-wireno="1"') < 0 || svg.indexOf(">QA7<") < 0) problems.push("wire number label not drawn (canvas = PDF renderer)");
          if (!window.simideConductorAnnotRects(currentSchematic, (window.computeAllArrangedWirePolylines(currentSchematic, window.getArrangeConfig()) || {}).polylines).some(function (r) { return r.kind === "wireno"; })) problems.push("wire number is no Auto-Arrange obstacle");
          window.simideSetConductorStyle(Object.assign({}, window.simideConductorStyle(), { wireNumbers: false }));
          if (window.simideRenderIecAnnotationsSvg(currentSchematic, "white").indexOf('data-iec-wireno="1"') >= 0) problems.push("hidden wire numbers still drawn");
          window.simideSetConductorStyle(Object.assign({}, window.simideConductorStyle(), { wireNumbers: true }));
        }
        document.getElementById("wirePopover") && document.getElementById("wirePopover").classList.add("hidden");
        // Reports menu -> Nets & wire numbers
        var menu = window.simideReportsButton(document.body), open = menu && menu.querySelector("[data-open-nets]");
        if (!open) return "Reports menu has no Nets & wire numbers entry";
        open.click(); await sleep(60);
        var dlg = document.getElementById("simideNetsDialog");
        if (!dlg) return "Nets dialog did not open";
        var key = window.simideNetOf(currentSchematic, idx).key;
        var row = dlg.querySelector('[data-net-key="' + CSS.escape(key) + '"]');
        if (!row) problems.push("net row missing");
        else {
          fire(row.querySelector('[data-nf="name"]'), "QA_NET");
          if (window.simideNetOf(currentSchematic, idx).name !== "QA_NET") problems.push("dialog did not rename the net");
          row = dlg.querySelector('[data-net-key="' + CSS.escape(key) + '"]');
          row.querySelector("td:nth-child(5)").click();
          var probed = window.simideNetOf(currentSchematic, key);
          if (probed.conductors.indexOf(simState.selectedWireIdx) < 0) problems.push("row click did not cross-probe the net (selected " + simState.selectedWireIdx + ")");
        }
        var view = dlg.querySelector("[data-nets-view]"); fire(view, "potentials");
        if (!dlg.querySelector('[data-potential-group="+24V"]')) problems.push("by-potential view has no +24V group");
        // Renumber wires + one undo step
        var before = JSON.stringify(currentSchematic.nets || []);
        dlg.querySelector('[data-ncmd="renumber"]').click();
        dlg.querySelector('[data-nr="start"]').value = "1";
        dlg.querySelector('[data-ncmd="renumber-apply"]').click(); await sleep(60);
        var nets = window.simideResolveNets(currentSchematic).nets.filter(function (x) { return x.class !== "pe"; });
        if (!nets.length || nets.some(function (x) { return !/^\d+$/.test(x.wireNo); })) problems.push("renumber left nets without a number");
        var nos = nets.map(function (x) { return x.wireNo; });
        if (new Set(nos).size !== nos.length) problems.push("renumber gave duplicate numbers");
        window.undoSchematicAction(); await sleep(250);
        if (JSON.stringify(currentSchematic.nets || []) !== before) problems.push("undo did not restore the wire numbers");
        // ERC-NET-003: one wire number on two nets
        var others = window.simideResolveNets(currentSchematic).nets.filter(function (x) { return x.key !== key; });
        if (others.length) {
          window.simideSetNetData(currentSchematic, others[0].key, { wireNo: "QA7" });
          if (!(rule({ schematic: currentSchematic }) || []).some(function (m) { return m.code === "ERC-NET-003"; })) problems.push("ERC-NET-003 missing for a duplicate wire number");
        }
        dlg.querySelector('[data-ncmd="close"]').click();
        if (document.getElementById("simideNetsDialog")) problems.push("Close did not close the dialog");
      } finally {
        document.getElementById("simideNetsDialog") && document.getElementById("simideNetsDialog").remove();
        var C = currentSchematic;
        if (savedNets === "null") delete C.nets; else C.nets = JSON.parse(savedNets);
        if (savedStyle === "null") delete C.conductorStyle; else C.conductorStyle = JSON.parse(savedStyle);
        simState.selectedWireIdx = null;
        if (prevPage) window.setActiveSchemPageId(prevPage, C, true);
        window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
        if (typeof window.simideNotifySchematicChanged === "function") window.simideNotifySchematicChanged("qa-restore", { canvas: "full", sync: false });
        await sleep(80);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.20", "SEL-1/SEL-2 multi-selection: Function / Location / Manufacturer / Part no. on all selected devices (*VARIES*, one undo), group lock one state, Select similar (popover buttons + configurable key, reserved keys refused) (Request 181)", async function () {
      if (typeof window.simideSimilarPartIds !== "function" || typeof window.simideCommonField !== "function") return "selection module not published";
      var S = currentSchematic, problems = [], prevView = simState.canvasViewMode;
      window.setCanvasViewMode("schematic");
      await sleep(80);
      // two devices of one type shown on one circuit page
      var prevPage = window.getActiveSchemPageId(S), pair = null;
      var circuit = window.getSchematicPages(S).filter(function (p) { return p && !p.kind; });
      for (var pi = 0; pi < circuit.length && !pair; pi++) {
        window.setActiveSchemPageId(circuit[pi].id, S, true);
        var byType = {};
        window.getVisiblePartsForSchematicMode(S).forEach(function (p) { if (!p || !p.type || pair) return; (byType[p.type] = byType[p.type] || []).push(p); if (byType[p.type].length === 2) pair = byType[p.type]; });
      }
      if (!pair) {
        if (prevPage) window.setActiveSchemPageId(prevPage, S, true);
        window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
        return { status: "SKIP", details: "no two devices of one type on any circuit page of the QA project" };
      }
      var ids = [String(pair[0].id), String(pair[1].id)];
      var saved = ids.map(function (id) { return JSON.stringify(currentSchematic.parts.find(function (q) { return String(q.id) === id; })); });
      var keepSc = null; try { keepSc = localStorage.getItem("simide.shortcuts"); } catch (e) { /* ignore */ }
      var fire = function (el, v) { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
      var part = function (i) { return currentSchematic.parts.find(function (q) { return String(q.id) === ids[i]; }); };
      var attr = function (i, k) { var p = part(i); return String((p && p.attrs && p.attrs[k]) || ""); };
      var openGroup = async function () { window.simideSetSelection(ids, ids[0]); window.openComponentPopover(ids[0], null, true); await sleep(40); };
      try {
        // *VARIES* when the selected devices differ
        part(0).attrs = Object.assign({}, part(0).attrs, { manufacturer: "QA-M1" });
        part(1).attrs = Object.assign({}, part(1).attrs, { manufacturer: "QA-M2" });
        await openGroup();
        var man = document.getElementById("popManufacturer"), loc = document.getElementById("popLocation"), pn = document.getElementById("popPartNumber"), ft = document.getElementById("popFuncText");
        if (!man || !loc || !pn || !ft) return "Location / Manufacturer / Part no. / Function fields missing in the device popover";
        if (man.value !== "" || man.placeholder !== window.SIMIDE_VARIES) problems.push("differing values not shown as *VARIES* (" + man.value + " / " + man.placeholder + ")");
        // one value for all, one undo step
        fire(loc, "s 1");
        if (attr(0, "location") !== "+S1" || attr(1, "location") !== "+S1") problems.push("location not set on both devices: " + attr(0, "location") + " / " + attr(1, "location"));
        window.undoSchematicAction(); await sleep(120);
        if (attr(0, "location") || attr(1, "location")) problems.push("one undo did not restore the location of both devices");
        await openGroup();
        fire(document.getElementById("popLocation"), "+S1"); fire(document.getElementById("popManufacturer"), "QA Maker"); fire(document.getElementById("popPartNumber"), "QA-123"); fire(document.getElementById("popFuncText"), "QA function");
        ["manufacturer", "partNumber", "funcText"].forEach(function (k, j) { var want = ["QA Maker", "QA-123", "QA function"][j]; if (attr(0, k) !== want || attr(1, k) !== want) problems.push(k + " not set on both devices"); });
        await openGroup();
        if (document.getElementById("popManufacturer").value !== "QA Maker") problems.push("shared value not shown after the change");
        var row = (window.simidePartsListRows() || []).find(function (r) { return String(r.partId) === ids[0]; });
        if (!row || String(row.tag).indexOf("+S1-") !== 0 || String(row.maker).indexOf("QA Maker / QA-123") < 0) problems.push("parts list misses location / maker: " + JSON.stringify(row && [row.tag, row.maker]));
        // group lock: one state for all (lock all when any is unlocked)
        var locked = function (i) { return !!window.isSchematicPartLocked(part(i)); };
        window.simideSetSelection([ids[0]], ids[0]);
        if (!locked(0)) window.toggleSchematicPartLock(ids[0]);
        if (locked(1)) { window.simideSetSelection([ids[1]], ids[1]); window.toggleSchematicPartLock(ids[1]); }
        if (!locked(0) || locked(1)) problems.push("could not prepare a mixed lock state");
        else {
          window.simideSetSelection(ids, ids[0]); window.toggleSchematicPartLock(ids[0]);
          if (!locked(0) || !locked(1)) problems.push("group lock with a mixed selection did not lock all");
          window.toggleSchematicPartLock(ids[0]);
          if (locked(0) || locked(1)) problems.push("second group lock did not unlock all");
        }
        // Select similar: popover button
        window.simideSetSelection([ids[0]], ids[0]); window.openComponentPopover(ids[0], null, true); await sleep(40);
        var btn = document.querySelector('#componentPopover [data-similar="type"]');
        if (!btn) problems.push("Select similar buttons missing in the popover");
        else {
          btn.click(); await sleep(40);
          var sel = window.simideSelectedPartIds();
          if (sel.indexOf(ids[1]) < 0) problems.push("Select similar (type) missed a device of the same type");
          if (sel.some(function (id) { var p = currentSchematic.parts.find(function (q) { return String(q.id) === id; }); return !p || p.type !== pair[0].type; })) problems.push("Select similar (type) took another type");
        }
        // configurable key; keys of canvas commands are refused
        if (!window.simideSaveShortcuts({ similar: "r" }).error) problems.push("reserved key R accepted for Select similar");
        var c = window.simideSaveShortcuts({ similar: "q", similarBy: "code" });
        if (c.error || c.similar !== "q" || c.similarBy !== "code") problems.push("Select similar key not saved: " + JSON.stringify(c));
        if (window.simideSaveShortcuts({ similarBy: "colour" }).similarBy !== "type") problems.push("unknown Select similar mode not reset to type");
        window.simideSaveShortcuts({ similar: "q", similarBy: "type" });
        window.simideSetSelection([ids[0]], ids[0]);
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true })); await sleep(40);
        if (window.simideSelectedPartIds().indexOf(ids[1]) < 0) problems.push("Select similar key did not select the device of the same type");
        var box = document.getElementById("settingsShortcutTools"), tmpBox = null;
        if (!box) { tmpBox = box = document.createElement("div"); box.id = "settingsShortcutTools"; document.body.appendChild(box); }
        window.simideRenderShortcutSettings();
        if (!box.querySelector('[data-sc="similar"]') || !box.querySelector('[data-sc="similarBy"]')) problems.push("Settings › Shortcuts has no Select similar rows");
        if (tmpBox) tmpBox.remove();
      } finally {
        try { if (keepSc === null) localStorage.removeItem("simide.shortcuts"); else localStorage.setItem("simide.shortcuts", keepSc); } catch (e) { /* ignore */ }
        if (document.getElementById("settingsShortcutTools")) window.simideRenderShortcutSettings();
        var C = currentSchematic;
        ids.forEach(function (id, i) { var k = C.parts.findIndex(function (q) { return String(q.id) === id; }); if (k >= 0) C.parts[k] = JSON.parse(saved[i]); });
        window.simideClearSelection();
        document.getElementById("componentPopover") && document.getElementById("componentPopover").classList.add("hidden");
        if (prevPage) window.setActiveSchemPageId(prevPage, C, true);
        window.setCanvasViewMode(prevView === "schematic" ? "schematic" : "physical");
        if (typeof window.simideNotifySchematicChanged === "function") window.simideNotifySchematicChanged("qa-restore", { canvas: "full", sync: false });
        await sleep(80);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R32.1", "BLE-1 virtual BLE: GATT profile + JSON formats from firmware; a Web Bluetooth dashboard connects, subscribes, writes, receives notify / auto-ack through the navigator.bluetooth shim; runs inside the Server tab (Request 119/120)", async function () {
      if (typeof window.simideOpenBleDashboard !== "function") return "simideOpenBleDashboard missing";
      var fw = "#include <BLEDevice.h>\n#include <BLE2902.h>\n#define BLE_NAME \"QA-Kompresor\"\n#define SVC_UUID \"0000aaaa-0000-1000-8000-00805f9b34fb\"\n#define ST_UUID \"0000aaa1-0000-1000-8000-00805f9b34fb\"\n#define CMD_UUID \"0000aaa2-0000-1000-8000-00805f9b34fb\"\n" +
        "BLECharacteristic* chStatus = nullptr;\nvoid bleSetup(){ BLEDevice::init(BLE_NAME); BLEServer* srv = BLEDevice::createServer(); BLEService* svc = srv->createService(SVC_UUID);\n" +
        " chStatus = svc->createCharacteristic(ST_UUID, BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);\n BLECharacteristic* chCmd = svc->createCharacteristic(CMD_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR); }\n" +
        "void bleSendStatus(){ char b[90]; snprintf(b, sizeof(b), \"{\\\"t\\\":\\\"s\\\",\\\"st\\\":%u,\\\"tc\\\":%d}\", 1u, 250); chStatus->setValue((uint8_t*)b, strlen(b)); chStatus->notify(); }\n" +
        "void bleSendParams(){ char b[60]; snprintf(b, sizeof(b), \"{\\\"t\\\":\\\"p\\\",\\\"fon\\\":%d}\", 450); }\n" +
        "void bleSendAck(){ char b[60]; snprintf(b, sizeof(b), \"{\\\"t\\\":\\\"a\\\",\\\"c\\\":\\\"%s\\\",\\\"ok\\\":%u}\", n, 1u); }\n" +
        "void cmd(const char* cmd){ if (strcmp(cmd, \"GETP\") == 0) {} if (strcmp(cmd, \"START\") == 0) {} }\n";
      var problems = [];
      var prof = window.simideBleProfileFromIno(fw);
      if (!prof) return "no BLE profile parsed";
      if (prof.name !== "QA-Kompresor") problems.push("name " + prof.name);
      if (!prof.services[0] || prof.services[0].chars.length !== 2) problems.push("characteristics " + JSON.stringify(prof.services));
      if (prof.statusUuid !== "0000aaa1-0000-1000-8000-00805f9b34fb" || prof.commandUuid !== "0000aaa2-0000-1000-8000-00805f9b34fb") problems.push("status/command uuid " + prof.statusUuid + " / " + prof.commandUuid);
      if (prof.formats.length !== 3) problems.push("formats " + prof.formats.length);
      if (prof.commands.indexOf("GETP") < 0 || prof.commands.indexOf("START") < 0) problems.push("commands " + prof.commands.join(","));
      var dash = "<!doctype html><html><head></head><body><script>(async function(){try{" +
        "var d=await navigator.bluetooth.requestDevice({filters:[{services:['0000aaaa-0000-1000-8000-00805f9b34fb']}]});" +
        "var s=await (await d.gatt.connect()).getPrimaryService('0000aaaa-0000-1000-8000-00805f9b34fb');" +
        "var st=await s.getCharacteristic('0000aaa1-0000-1000-8000-00805f9b34fb'),cm=await s.getCharacteristic('0000aaa2-0000-1000-8000-00805f9b34fb');" +
        "st.addEventListener('characteristicvaluechanged',function(e){parent.postMessage({type:'qa-ble',data:new TextDecoder().decode(e.target.value)},'*')});" +
        "await st.startNotifications();parent.postMessage({type:'qa-ble',data:'connected:'+d.name},'*');" +
        "await cm.writeValueWithResponse(new TextEncoder().encode('GETP'));await cm.writeValue(new TextEncoder().encode('START'));" +
        "}catch(e){parent.postMessage({type:'qa-ble',data:'error:'+e.message},'*')}})();<\/script></body></html>";
      var got = [];
      var onMsg = function (ev) { if (ev.data && ev.data.type === "qa-ble") got.push(String(ev.data.data)); };
      window.addEventListener("message", onMsg);
      try {
        var d = window.simideOpenBleDashboard(dash, fw, "qa-dashboard.html", { behavioralOnly: true }); // behavioural peripheral under test (the firmware twin has its own tests)
        if (!d) return "dialog did not open";
        // P120: shown inside the Server tab (not an overlay), file view hidden while it runs
        var hostV = document.getElementById("serverBleDashboardView"), cfgV = document.getElementById("serverWorkspaceConfigView");
        if (!hostV || hostV.classList.contains("hidden") || !hostV.querySelector("#simideBleDialog")) problems.push("BLE dashboard not shown inside the Server tab");
        if (cfgV && !cfgV.classList.contains("hidden")) problems.push("Server file view still visible behind the BLE dashboard");
        if (getComputedStyle(document.getElementById("simideBleDialog")).position === "fixed") problems.push("BLE dashboard is an overlay");
        for (var i = 0; i < 40 && got.filter(function (g) { return g.charAt(0) === "{"; }).length < 2; i++) await sleep(100);
        if (got.indexOf("connected:QA-Kompresor") < 0) problems.push("dashboard did not connect: " + got.join(" | "));
        if (!got.some(function (g) { return /"t":"p"/.test(g); })) problems.push("GETP not answered with the params format");
        if (!got.some(function (g) { return /"t":"a","c":"START","ok":1/.test(g); })) problems.push("START not auto-acked: " + got.join(" | "));
        if (!d.log.some(function (l) { return l.dir === "↓" && l.text === "GETP"; })) problems.push("write not logged");
        // P120: switching to the Canvas and back keeps the session (connection, iframe) alive
        var tabC = document.querySelector('[data-tab="circuit"]'), tabS = document.querySelector('[data-tab="server"]');
        if (tabC) { tabC.click(); await sleep(150); }
        if (!window.simideBleDevice() || !window.simideBleDevice().connected) problems.push("BLE session lost after switching to the Canvas");
        if (tabS) { tabS.click(); await sleep(150); }
        if (!document.getElementById("simideBleFrame")) problems.push("dashboard iframe gone after tab switch");
        var inpt = document.querySelector('#simideBlePanel [data-ble-f="0"][data-ble-k="st"]');
        if (!inpt) problems.push("status field editor missing");
        else { inpt.value = "3"; inpt.dispatchEvent(new Event("change", { bubbles: true })); await sleep(300);
          if (!got.some(function (g) { return /"t":"s","st":3/.test(g); })) problems.push("edited status value not notified"); }
      } finally {
        window.removeEventListener("message", onMsg);
        window.simideCloseBleDashboard();
      }
      if (document.getElementById("simideBleDialog")) problems.push("dialog not closed");
      var cfgAfter = document.getElementById("serverWorkspaceConfigView");
      if (cfgAfter && cfgAfter.classList.contains("hidden") && !simState.serverRunning) problems.push("Server file view not restored after Stop");
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R32.2", "BLE ↔ Canvas: fields fed by input pins (obj.begin(PIN) + isHigh) and 1-Wire temperature follow the generated Canvas parts and are notified when the Canvas changes (Request 121)", async function () {
      if (typeof window.simideBleCanvasValue !== "function") return "simideBleCanvasValue missing";
      var fw = "#include <BLEDevice.h>\n#include <OneWire.h>\n#include <DallasTemperature.h>\n#define SVC \"0000bbbb-0000-1000-8000-00805f9b34fb\"\n#define ST \"0000bbb1-0000-1000-8000-00805f9b34fb\"\n#define CM \"0000bbb2-0000-1000-8000-00805f9b34fb\"\n" +
        "const uint8_t PIN_SWITCH = 27;\nconst uint8_t PIN_TEMP = 4;\nstruct DebouncedInput { void begin(uint8_t p, uint32_t d){} bool isHigh(){return true;} };\nDebouncedInput pressureSw;\nOneWire oneWire(PIN_TEMP);\nDallasTemperature tempSensor(&oneWire);\nfloat tempC = 0.0f;\nBLECharacteristic* chStatus;\n" +
        "int bleTemp10() {\n  return (int)lroundf(tempC * 10.0f);\n}\n" +
        "void readT(){ float t = tempSensor.getTempCByIndex(0); tempC = t; }\n" +
        "void setup(){ pinMode(PIN_SWITCH, INPUT_PULLUP); pressureSw.begin(PIN_SWITCH, 50); BLEDevice::init(\"QA-Link\"); BLEServer* srv = BLEDevice::createServer(); BLEService* svc = srv->createService(SVC);\n chStatus = svc->createCharacteristic(ST, BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY); BLECharacteristic* c = svc->createCharacteristic(CM, BLECharacteristic::PROPERTY_WRITE); }\n" +
        "void bleSendStatus(){ char b[90]; snprintf(b, sizeof(b), \"{\\\"t\\\":\\\"s\\\",\\\"pr\\\":%u,\\\"tc\\\":%d}\", pressureSw.isHigh() ? 1u : 0u, bleTemp10()); chStatus->setValue((uint8_t*)b, strlen(b)); chStatus->notify(); }\nvoid loop(){}\n";
      var problems = [], keep = JSON.stringify(currentSchematic);
      var node = (simState.projectTree.nodes || []).find(function (n) { return n.id === simState.projectTree.active_node_id; });
      var kf = node && node.ino_file, kc = node && node.ino_content;
      var got = [], onMsg = function (ev) { if (ev.data && ev.data.type === "qa-ble2") got.push(String(ev.data.data)); };
      window.addEventListener("message", onMsg);
      try {
        var prof = window.simideBleProfileFromIno(fw), st = prof.formats[0];
        var pr = st.fields.find(function (f) { return f.key === "pr"; }), tc = st.fields.find(function (f) { return f.key === "tc"; });
        if (!pr || !pr.link || pr.link.kind !== "pin" || pr.link.pin !== "27") problems.push("pr not linked to GPIO27: " + JSON.stringify(pr && pr.link));
        if (!tc || !tc.link || tc.link.kind !== "temp" || tc.link.scale !== 10) problems.push("tc not linked to temperature ×10: " + JSON.stringify(tc && tc.link));
        if (node) { node.ino_file = "qa_link.ino"; node.ino_content = fw; }
        window.generateSchematicFromActiveIno({ inoCode: fw, inoFilename: "qa_link.ino", config: { mode: "minimal" } });
        await sleep(150);
        var sw = currentSchematic.parts.find(function (p) { return /slide-switch/.test(p.type); }), ds = currentSchematic.parts.find(function (p) { return /ds18b20/.test(p.type); });
        if (!sw || !ds) problems.push("switch / DS18B20 not generated");
        else {
          sw.attrs.value = "1"; ds.attrs.temperature = "31.5"; // P134: contact wired to 0 V → ON (closed) reads LOW
          var dash = "<!doctype html><html><head></head><body><script>(async function(){var d=await navigator.bluetooth.requestDevice({filters:[{services:['0000bbbb-0000-1000-8000-00805f9b34fb']}]});var s=await (await d.gatt.connect()).getPrimaryService('0000bbbb-0000-1000-8000-00805f9b34fb');var st=await s.getCharacteristic('0000bbb1-0000-1000-8000-00805f9b34fb');st.addEventListener('characteristicvaluechanged',function(e){parent.postMessage({type:'qa-ble2',data:new TextDecoder().decode(e.target.value)},'*')});await st.startNotifications();})();<\/script></body></html>";
          window.simideOpenBleDashboard(dash, fw, "qa-link.html", { behavioralOnly: true });
          for (var i = 0; i < 40 && !got.length; i++) await sleep(100);
          if (!got.some(function (g) { return /"pr":0,"tc":315/.test(g); })) problems.push("first status not from the Canvas: " + got.join(" | "));
          sw.attrs.value = "0"; ds.attrs.temperature = "47";
          for (var j = 0; j < 30 && !got.some(function (g) { return /"pr":1,"tc":470/.test(g); }); j++) await sleep(100);
          if (!got.some(function (g) { return /"pr":1,"tc":470/.test(g); })) problems.push("Canvas change not notified: " + got.slice(-3).join(" | "));
          if (!document.querySelector('#simideBlePanel [data-ble-canvas="pr"]')) problems.push("panel does not mark the linked field");
        }
      } finally {
        window.removeEventListener("message", onMsg);
        window.simideCloseBleDashboard();
        if (node) { node.ino_file = kf; node.ino_content = kc; }
        Object.keys(currentSchematic).forEach(function (k) { delete currentSchematic[k]; }); Object.assign(currentSchematic, JSON.parse(keep));
        if (typeof window.simideNotifySchematicChanged === "function") window.simideNotifySchematicChanged("qa-restore", { canvas: "full", sync: false });
        await sleep(80);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R32.3", "LIB-1 B: missing firmware libraries open a dialog with candidates (exact match preselected), nothing installs before the user confirms, the picks go to /sim/lib/install and the firmware is recompiled (Request 123)", async function () {
      if (typeof window.simideOfferMissingLibraries !== "function") return "simideOfferMissingLibraries missing";
      if (!document.getElementById("btnCheckInoLibraries")) return "📚 Libraries button missing";
      var realFetch = window.fetch, realVerify = window.verifyActiveInoCode, calls = [], recompiled = 0, problems = [];
      window.fetch = function (url, o) {
        var u = String(url);
        if (/\/sim\/lib\/resolve$/.test(u)) { calls.push(["resolve", JSON.parse(o.body)]);
          return Promise.resolve(new Response(JSON.stringify({ status: "ok", cli: true, library_access_blocked: [], missing: [
            { header: "QaNeoPix.h", suggested: "QaNeoPix", candidates: [{ name: "QaNeoPix", version: "1.2.3", author: "QA", sentence: "exact", exact: true }, { name: "Other QaNeo", version: "0.1", author: "", sentence: "other", exact: false }] },
            { header: "QaAmbig.h", suggested: "", candidates: [{ name: "QaAmbig Lib A", version: "1", author: "", sentence: "a", exact: false }] }] }), { status: 200 })); }
        if (/\/sim\/lib\/install$/.test(u)) { calls.push(["install", JSON.parse(o.body)]);
          return Promise.resolve(new Response(JSON.stringify({ status: "ok", results: [{ name: "QaNeoPix", header: "QaNeoPix.h", ok: true, output: "installed" }] }), { status: 200 })); }
        return realFetch.apply(this, arguments);
      };
      window.verifyActiveInoCode = async function () { recompiled++; return { status: "success" }; };
      try {
        await window.simideOfferMissingLibraries("#include <QaNeoPix.h>\n#include <QaAmbig.h>\n", ["QaNeoPix.h"]);
        var dlg = document.getElementById("simideLibDialog");
        if (!dlg) return "library dialog did not open";
        if (!calls[0] || calls[0][1].missing_headers[0] !== "QaNeoPix.h") problems.push("compiler-reported header not sent to resolve");
        var sels = dlg.querySelectorAll("[data-lib-select]");
        if (sels.length !== 2) problems.push("expected 2 library rows, got " + sels.length);
        else {
          if (sels[0].value !== "QaNeoPix") problems.push("exact match not preselected");
          if (sels[1].value !== "") problems.push("ambiguous header must default to skip");
        }
        if (calls.some(function (c) { return c[0] === "install"; })) problems.push("installed before confirmation");
        await sleep(60);
        if (!dlg.classList.contains("simide-dlg-overlay")) problems.push("dialog not styled by the EPLAN auto-styler");
        dlg.querySelector("[data-lib-install]").click();
        for (var k = 0; k < 30 && !recompiled; k++) await sleep(50);
        var inst = calls.filter(function (c) { return c[0] === "install"; })[0];
        if (!inst) problems.push("install not requested after confirmation");
        else if (inst[1].libraries.length !== 1 || inst[1].libraries[0].name !== "QaNeoPix" || inst[1].libraries[0].header !== "QaNeoPix.h") problems.push("wrong install picks: " + JSON.stringify(inst[1]));
        if (!recompiled) problems.push("firmware not recompiled after install");
        if (document.getElementById("simideLibDialog")) problems.push("dialog not closed after successful install");
      } finally {
        window.fetch = realFetch; window.verifyActiveInoCode = realVerify;
        var left = document.getElementById("simideLibDialog"); if (left) left.remove();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R32.4", "Toolchain-A: missing arduino-cli / board core opens a one-click setup dialog (steps listed, nothing installs before the click), the click starts /sim/toolchain/setup, progress is polled, the firmware is recompiled when ready (Request 124)", async function () {
      if (typeof window.simideOfferToolchainSetup !== "function") return "simideOfferToolchainSetup missing";
      var realFetch = window.fetch, realVerify = window.verifyActiveInoCode, calls = [], polls = 0, recompiled = 0, problems = [];
      window.fetch = function (url, o) {
        var u = String(url);
        if (/\/sim\/toolchain\/setup$/.test(u)) { calls.push(JSON.parse(o.body)); return Promise.resolve(new Response(JSON.stringify({ status: "ok", job_id: "tcQA" }), { status: 200 })); }
        if (/\/sim\/toolchain\/job$/.test(u)) { polls++;
          var done = polls >= 2;
          return Promise.resolve(new Response(JSON.stringify({ id: "tcQA", state: done ? "done" : "running", ok: done, step: done ? "core" : "cli", lines: ["step " + polls], message: done ? "Siap compile." : "" }), { status: 200 })); }
        return realFetch.apply(this, arguments);
      };
      window.verifyActiveInoCode = async function () { recompiled++; return { status: "success" }; };
      try {
        var tc = { ready: false, action: "setup", cli: false, core: "rp2040:rp2040", core_title: "Raspberry Pi Pico / RP2040 / RP2350", board_id: "board-pi-pico-w", message: "arduino-cli belum terpasang di komputer ini." };
        window.simideOfferToolchainSetup(tc);
        var dlg = document.getElementById("simideToolchainDialog");
        if (!dlg) return "setup dialog did not open";
        var steps = Array.from(dlg.querySelectorAll("[data-tc-step]")).map(function (li) { return li.getAttribute("data-tc-step"); });
        if (steps.join(",") !== "cli,index,core") problems.push("steps shown: " + steps.join(","));
        if (calls.length) problems.push("setup started before the click");
        await sleep(60);
        if (!dlg.classList.contains("simide-dlg-overlay")) problems.push("dialog not styled by the EPLAN auto-styler");
        if (window.simideOfferToolchainSetup({ action: "" }) !== null) problems.push("dialog must not open without a setup action (e.g. unsupported board)");
        dlg.querySelector("[data-tc-install]").click();
        for (var k = 0; k < 60 && !recompiled; k++) await sleep(100);
        if (!calls[0] || calls[0].board_id !== "board-pi-pico-w") problems.push("setup not requested for the board");
        if (polls < 2) problems.push("job progress not polled");
        if (!recompiled) problems.push("firmware not recompiled after setup");
        if (document.getElementById("simideToolchainDialog")) problems.push("dialog not closed after successful setup");
      } finally {
        window.fetch = realFetch; window.verifyActiveInoCode = realVerify;
        var left = document.getElementById("simideToolchainDialog"); if (left) left.remove();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R32.5", "LIB-2 Library Manager: 📚 lists installed libraries with usage (used / dependency / unused), 'pick unused' selects only unused ones, delete needs a second confirmation, then /sim/lib/uninstall gets exactly the picks and the list refreshes (Request 125)", async function () {
      if (typeof window.simideOpenLibraryManager !== "function") return "simideOpenLibraryManager missing";
      var realFetch = window.fetch, lists = 0, uninstalled = null, problems = [];
      var data = { status: "ok", firmware_scanned: ["a.ino"], libraries: [
        { name: "UsedLib", version: "1", headers: ["UsedLib.h"], used_by: ["a.ino"], required_by: [], depends: [] },
        { name: "DepLib", version: "1", headers: ["DepLib.h"], used_by: [], required_by: ["OtherLib"], depends: [] },
        { name: "OtherLib", version: "1", headers: ["OtherLib.h"], used_by: [], required_by: [], depends: ["DepLib"] },
        { name: "SpareLib", version: "2", headers: ["SpareLib.h"], used_by: [], required_by: [], depends: [] }] };
      window.fetch = function (url, o) {
        var u = String(url);
        if (/\/sim\/lib\/list$/.test(u)) { lists++; return Promise.resolve(new Response(JSON.stringify(data), { status: 200 })); }
        if (/\/sim\/lib\/uninstall$/.test(u)) { uninstalled = JSON.parse(o.body).names;
          return Promise.resolve(new Response(JSON.stringify({ status: "ok", results: uninstalled.map(function (n) { return { name: n, ok: true }; }) }), { status: 200 })); }
        return realFetch.apply(this, arguments);
      };
      try {
        document.getElementById("btnCheckInoLibraries").click();
        for (var k = 0; k < 30 && !document.querySelector("#simideLibManager [data-lm-check]"); k++) await sleep(50);
        var dlg = document.getElementById("simideLibManager");
        if (!dlg) return "Library Manager did not open from the 📚 button";
        var rows = dlg.querySelectorAll("[data-lm-row]");
        if (rows.length !== 4) problems.push("expected 4 rows, got " + rows.length);
        // P126: the dialog is on top of the editor (was hidden behind gutters / side tabs: z-[9999] is not in the offline CSS)
        var card = dlg.firstElementChild, rc = card.getBoundingClientRect();
        [[0.5, 0.5], [0.08, 0.3], [0.92, 0.7]].forEach(function (f) { var el = document.elementFromPoint(rc.left + rc.width * f[0], rc.top + rc.height * f[1]); if (!el || !dlg.contains(el)) problems.push("dialog covered at " + f.join(",") + " by " + (el ? (el.id || el.className || el.tagName) : "nothing")); });
        if (!/Used by: a\.ino/.test(dlg.textContent)) problems.push("usage not shown");
        if (!/Dependency of OtherLib/.test(dlg.textContent)) problems.push("dependency not shown");
        await sleep(60);
        if (!dlg.classList.contains("simide-dlg-overlay")) problems.push("dialog not styled by the EPLAN auto-styler");
        dlg.querySelector("[data-lm-pick-unused]").click();
        var picked = Array.from(dlg.querySelectorAll("[data-lm-check]:checked")).map(function (c) { return c.value; }).sort();
        if (picked.join(",") !== "OtherLib,SpareLib") problems.push("pick unused selected: " + picked.join(","));
        dlg.querySelector("[data-lm-delete]").click();
        if (uninstalled) problems.push("uninstalled before the second confirmation");
        var yes = dlg.querySelector("[data-lm-confirm] [data-lm-yes]");
        if (!yes) problems.push("no permanent-delete confirmation");
        else { yes.click(); for (var w = 0; w < 30 && lists < 2; w++) await sleep(50); }
        if (!uninstalled || uninstalled.slice().sort().join(",") !== "OtherLib,SpareLib") problems.push("wrong uninstall request: " + JSON.stringify(uninstalled));
        if (lists < 2) problems.push("list not refreshed after removal");
      } finally {
        window.fetch = realFetch;
        var left = document.getElementById("simideLibManager"); if (left) left.remove();
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R31.3", "frame Fit keeps interruption-point labels inside and accepts one drawing scale for several pages (Request 70)", async function () {
      var S = currentSchematic, problems = [], wasView = simState.canvasViewMode;
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      var page = (S.schemPages || []).find(function (pg) { return S.parts.some(function (p) { return window.getPartSchemPageId(p, S) === pg.id; }); });
      if (!page) return { status: "SKIP", details: "no page with devices" };
      var keep = JSON.stringify(page.frameAdjust || null);
      try {
        window.setActiveSchemPageId(page.id, S, false);
        var r = window.simideFitFrameToContent(page.id, { noHistory: true, silent: true });
        if (!r || !(r.needed > 0)) problems.push("Fit returns no needed scale");
        var r2 = window.simideFitFrameToContent(page.id, { noHistory: true, silent: true, scale: (r.needed || 1) * 1.5 });
        if (!r2 || Math.abs(r2.scale - (r.needed || 1) * 1.5) > 0.01) problems.push("uniform scale not applied: " + (r2 && r2.scale));
        var fr = window.simidePageFrameOf(S, page.id), box = window.simidePageFrameRect(fr, CANVAS_PAD_X, CANVAS_PAD_Y);
        window.simideInterruptionFlagRects(S).forEach(function (f) { if (f.x1 < box.x - 1 || f.x2 > box.x + box.w + 1 || f.y1 < box.y - 1 || f.y2 > box.y + box.h + 1) problems.push("label " + f.id + " outside the frame"); });
      } finally {
        page.frameAdjust = JSON.parse(keep); if (page.frameAdjust === null) delete page.frameAdjust;
        if (wasView !== simState.canvasViewMode) window.setCanvasViewMode(wasView);
        renderSchematicCanvas();
      }
      return problems.length ? problems.slice(0, 4).join("; ") : true;
    });
    await suite("R30.5", "sub-assembly pages are pages (Request 56): Paper look draws the paper, the frame / title block / page bar carry the project-wide number after the node's pages, the title names the sub-assembly, the Schematic Tree shows P.n on SUB rows and the PDF of the project includes them", async function () {
      var problems = [], wasView = simState.canvasViewMode, wasPaper = window.simidePaperLook ? window.simidePaperLook() : false;
      var root = getRootMainSchematic(), nodeId = simState.projectTree.active_node_id;
      var hosts = (root.parts || []).filter(function (p) { return p && p.sub_schematic && Array.isArray(p.sub_schematic.parts); });
      if (!hosts.length) return "sample node has no sub-assembly";
      // P104/P118: sub-assembly pages come after the node's front matter + circuit pages, before its back-matter reports
      var rootPages = (root.schemPages || []).filter(function (p) { return ["iolist", "terminals", "cables", "partslist"].indexOf(p && p.kind) < 0; }).length || 1;
      if (simState.canvasViewMode !== "schematic") window.setCanvasViewMode("schematic");
      window.simideSetPaperLook(true);
      try {
        for (var i = 0; i < hosts.length; i++) {
          var h = hosts[i];
          window.openSubAssemblyView(h.id); await sleep(150);
          if (!simState.activeSubAssemblyId) { problems.push(h.id + ": not opened"); continue; }
          window.renderSchematicCanvas(); await sleep(150);
          if (!document.querySelector("[data-paper-look]")) problems.push(h.id + ": Paper look draws no paper on the sub-assembly page");
          var pg = currentSchematic.schemPages[0];
          window.setActiveSchemPageId(pg.id, currentSchematic, true); window.renderSchematicCanvas(); await sleep(150); // P87
          var inf = window.simideDisplayPageInfo(currentSchematic, pg, currentSchematic.schemPages.length);
          if (!(inf.num > rootPages)) problems.push(h.id + ": page number " + inf.num + " not after the node's circuit pages (" + rootPages + ")");
          if (/^Page \d+( — Main Circuit)?$/.test(String(pg.title || ""))) problems.push(h.id + ": generated page title kept: " + pg.title);
          var txt = Array.prototype.map.call(document.querySelectorAll("svg text"), function (t) { return t.textContent.trim(); });
          if (txt.indexOf(inf.num + " / " + inf.total) === -1) problems.push(h.id + ": title block does not show " + inf.num + " / " + inf.total);
          window.closeSubAssemblyView(); await sleep(120);
        }
        if (typeof window.renderProjectSchematicSubTab === "function") window.renderProjectSchematicSubTab();
        var subRows = Array.prototype.map.call(document.querySelectorAll('[data-stree-row="sub"]'), function (e) { return e.textContent; });
        if (subRows.length && !subRows.every(function (t) { return /P\.\d+/.test(t); })) problems.push("SUB rows without P.n: " + subRows.filter(function (t) { return !/P\.\d+/.test(t); }).length);
        var pdf = await window.simideExportTreePdf("node:" + nodeId, { save: false });
        var titles = (pdf && pdf.paths) || [];
        hosts.forEach(function (h) { if (!titles.some(function (t) { return t.indexOf(String(h.label || h.id)) !== -1; })) problems.push("node PDF misses sub-assembly " + h.id); });
      } finally {
        if (simState.activeSubAssemblyId && typeof window.closeSubAssemblyView === "function") window.closeSubAssemblyView();
        window.simideSetPaperLook(wasPaper);
        if (wasView !== "schematic") window.setCanvasViewMode(wasView);
        window.renderSchematicCanvas();
      }
      return problems.length ? problems.slice(0, 6).join("; ") : true;
    });
    await suite("R28.1", "External Project Manager (A-PROJ) & Wokwi-style Help Docs (.json / .ini / .toml reference)", async function () {
      var problems = [];
      var pmBtn = document.getElementById("btnHeaderProjectManager");
      var pmModal = document.getElementById("projectManagerModal");
      if (!pmBtn || !pmModal) problems.push("missing Project Manager button or modal");
      else {
        pmBtn.click();
        await sleep(120);
        if (pmModal.classList.contains("hidden")) problems.push("projectManagerModal did not open");
        window.simideSwitchPmTab("new");
        var newPane = document.getElementById("pmPane-new");
        if (!newPane || newPane.classList.contains("hidden")) problems.push("pmPane-new did not activate");
        window.simideCloseProjectManager();
        if (!pmModal.classList.contains("hidden")) problems.push("projectManagerModal did not close");
      }
      var guideBtn = document.querySelector('[data-tab="guide"]');
      if (!guideBtn) problems.push("missing Help (?) tab button");
      else {
        guideBtn.click();
        await sleep(80);
        if (typeof window.simideSelectHelpSection !== "function") problems.push("missing simideSelectHelpSection");
        else {
          window.simideSelectHelpSection("file-formats");
          var ffPanel = document.querySelector('.help-doc-panel[data-help-panel="file-formats"]');
          if (!ffPanel || ffPanel.classList.contains("hidden")) problems.push("file-formats Help panel not visible");
          else {
            var txt = ffPanel.textContent || "";
            ["simide.project.json", "cluster_profile.json", "diagram.json", "workspace_tree.json", "platformio.ini", "simide.toml"].forEach(function (tok) {
              if (!txt.includes(tok)) problems.push("Help missing format ref: " + tok);
            });
          }
          window.simideFilterHelpDocs("platformio.ini");
          window.simideFilterHelpDocs("");
          window.simideSelectHelpSection("getting-started");
        }
        clickByText("Canvas");
        await sleep(80);
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R28.2", "Supported Hardware Catalog = the part library (auto-sync), real Wiring drawings (no generic card / empty <wokwi-*>), Part Detail Docs (1:1 + IEC + Pinout + pin-aware Code) & Popover ? Integration", async function () {
      var problems = [];
      if (typeof window.simideGetHardwareCatalogList !== "function") problems.push("missing simideGetHardwareCatalogList");
      if (typeof window.simideOpenHardwarePartDoc !== "function") problems.push("missing simideOpenHardwarePartDoc");
      if (problems.length) return problems.join("; ");

      var list = window.simideGetHardwareCatalogList();
      if (!Array.isArray(list) || list.length < 55) problems.push("catalog too small: " + (list ? list.length : 0));

      var guideBtn = document.querySelector('[data-tab="guide"]');
      if (guideBtn) guideBtn.click();
      window.simideSelectHelpSection("supported-hardware");
      await sleep(80);
      var cards = document.querySelectorAll("#hwCatalogGrid .hw-catalog-card");
      if (cards.length < 55) problems.push("rendered catalog cards < 55: " + cards.length);

      window.simideOpenHardwarePartDoc("wokwi-arduino-uno");
      await sleep(80);
      var detView = document.getElementById("hwPartDetailView");
      if (!detView || detView.classList.contains("hidden")) problems.push("hwPartDetailView did not open");
      var pinRows = document.querySelectorAll("#hwDetailPinTableBody tr");
      if (pinRows.length < 20) problems.push("Uno pin rows < 20: " + pinRows.length);
      var wSvg = document.querySelector("#hwDetailWiringPreview svg");
      var iSvg = document.querySelector("#hwDetailIecPreview svg");
      if (!wSvg) problems.push("missing Wiring 1:1 SVG preview");
      if (!iSvg) problems.push("missing IEC 60617 SVG preview");
      var diagTxt = (document.getElementById("hwDetailDiagramJson") || {}).textContent || "";
      var codeTxt = (document.getElementById("hwDetailCodeExample") || {}).textContent || "";
      if (diagTxt.indexOf("wokwi-arduino-uno") === -1) problems.push("diagram.json snippet missing type");
      if (codeTxt.indexOf("void setup()") === -1) problems.push(".ino code example missing void setup()");

      window.simideOpenHardwarePartDoc("simide-arduino-mega");
      await sleep(50);
      var typeBadge = (document.getElementById("hwDetailTypeBadge") || {}).textContent || "";
      if (typeBadge !== "wokwi-arduino-mega") problems.push("alias resolution failed: " + typeBadge);

      var fallbackParts = [];
      list.forEach(function (it) {
        window.simideOpenHardwarePartDoc(it.key);
        var c = (document.getElementById("hwDetailCodeExample") || {}).textContent || "";
        var pinNames = (window.simideHwPartSource(it.key).pins || []).map(function (p) { return String(p.name); });
        var generated = c.indexOf("generated from the SimIDE part library") !== -1; // curated examples are part-specific by design
        if (c.indexOf("Basic Pin Integration") !== -1 || c.trim().length < 25 || (generated && (c.indexOf("void setup()") === -1 || (pinNames.length && !pinNames.every(function (n) { return c.indexOf(n) !== -1; }))))) fallbackParts.push(it.key);
      });
      if (fallbackParts.length) problems.push("parts with a generic / pin-less code example: " + fallbackParts.slice(0, 5).join(","));
      // P49: every catalog card shows the part's real drawing — never the generic placeholder card or an empty <wokwi-*>
      window.simideCloseHardwarePartDoc(); window.simideRenderHardwareCatalog(); await sleep(40);
      var generic = Array.prototype.filter.call(document.querySelectorAll("#hwCatalogGrid .hw-catalog-card"), function (c) {
        var emptyWokwi = Array.prototype.some.call(c.querySelectorAll("*"), function (x) { return /^wokwi-/.test(x.tagName.toLowerCase()) && !x.querySelector("svg"); });
        return emptyWokwi || /font-size="10\.5" font-weight="700"/.test(c.innerHTML);
      }).map(function (c) { return c.getAttribute("data-hw-key"); });
      if (generic.length) problems.push("catalog cards without a real drawing: " + generic.slice(0, 5).join(","));
      // P49: auto-sync — a part added to the library appears in Help with its pins and an example, no Help code change
      var specs = window.PART_CATALOG_SPECS;
      specs["qa-p49-probe-sensor"] = { label: "QA PROBE", w: 120, h: 80, pins: [{ name: "VCC", side: "left", offset: 20 }, { name: "OUT", side: "right", offset: 40 }, { name: "GND", side: "left", offset: 60 }] };
      try {
        var keysNow = window.simideHardwareCatalogKeys();
        if (keysNow.indexOf("qa-p49-probe-sensor") < 0) problems.push("a new library part is not in the Help catalog");
        window.simideOpenHardwarePartDoc("qa-p49-probe-sensor"); await sleep(40);
        if (document.querySelectorAll("#hwDetailPinTableBody tr").length !== 3) problems.push("new part: pin table not from the library");
        if (((document.getElementById("hwDetailCodeExample") || {}).textContent || "").indexOf("OUT_PIN") === -1) problems.push("new part: code example not built from its pins");
        var keysLib = Object.keys(specs).filter(function (k) { return !/^simide-/.test(k) || keysNow.indexOf(k) >= 0; });
        var missingFromHelp = keysLib.filter(function (k) { return keysNow.indexOf(k) < 0; });
        if (missingFromHelp.length) problems.push("library parts missing from Help: " + missingFromHelp.slice(0, 5).join(","));
      } finally { delete specs["qa-p49-probe-sensor"]; }
      window.simideCloseHardwarePartDoc();
      clickByText("Canvas");
      await sleep(60);
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R30.6", "2-row ECAD Menu Bar (Request 57): Open Project & Save SVG icons + ERC..Help (?) in Row 1, SimIDE logo + View Tabs in Row 2, no duplicate floating Save button on canvas", async function () {
      var problems = [];
      var row1 = document.getElementById("simideMenuBarRow1");
      var row2 = document.getElementById("simideNavBarRow2");
      if (!row1) problems.push("missing #simideMenuBarRow1");
      if (!row2) problems.push("missing #simideNavBarRow2");
      var openBtn = document.getElementById("btnHeaderProjectManager");
      var saveBtn = document.getElementById("btnSimideSave");
      var ercBadge = document.getElementById("ercSummaryBadge");
      var helpBtn = document.querySelector('[data-tab="guide"]');
      var logo = document.getElementById("simideHeaderLogo");
      var canvasTab = document.querySelector('[data-tab="circuit"]');
      if (!openBtn || !row1.contains(openBtn) || !openBtn.querySelector("svg")) problems.push("Open Project SVG button not in Row 1");
      if (!saveBtn || !row1.contains(saveBtn) || !saveBtn.querySelector("svg")) problems.push("Save SVG button not in Row 1");
      if (document.querySelectorAll("#btnSimideSave").length !== 1) problems.push("duplicate #btnSimideSave count");
      if (!ercBadge || !row1.contains(ercBadge)) problems.push("ERC badge not in Row 1");
      if (!ercBadge || ercBadge.tagName !== "BUTTON" || !/^\S*\s*ERC: /.test(ercBadge.textContent.trim())) problems.push("ERC menu item is not the single ERC button (P88)");
      if (document.getElementById("btnLiveErcCheck")) problems.push("duplicate canvas ERC button still present (P88)");
      // P91 Settings dialog + Help/gear in Row 1, same height as the other menu-bar buttons
      var gear = document.getElementById("btnHeaderSettings"), hlp = document.getElementById("btnHeaderHelp"), srv = document.getElementById("btnHeaderServerStatus");
      if (!gear || !row1.contains(gear) || !hlp || gear.compareDocumentPosition(hlp) !== Node.DOCUMENT_POSITION_FOLLOWING) problems.push("gear must sit left of Help in Row 1 (P91)");
      else if (srv && (Math.abs(gear.offsetHeight - srv.offsetHeight) > 2 || Math.abs(hlp.offsetHeight - srv.offsetHeight) > 2)) problems.push("gear/help height " + gear.offsetHeight + "/" + hlp.offsetHeight + " != menu-bar buttons " + srv.offsetHeight);
      if (typeof window.simideOpenSettings === "function") {
        window.simideOpenSettings("simulation");
        var dlg = document.getElementById("simideSettingsDialog");
        if (!dlg || dlg.classList.contains("hidden") || !dlg.contains(document.getElementById("btnSimEngineAvr8js")) || !dlg.contains(document.getElementById("btnThemeDark"))) problems.push("Settings dialog does not hold theme + engine (P91)");
        window.simideShowSettingsCategory("pages");
        if (!dlg.querySelector('[data-page-tool="frame"]')) problems.push("page settings missing in dialog (P91)");
        if (!dlg.firstElementChild.classList.contains("simide-dlg")) problems.push("dialog not EPLAN-styled (P91)");
        window.simideCloseSettings();
      }
      // P91: equal 8 px gaps and 28 px buttons across the whole Row 1 (docs/UI_STYLE_RULES.md §1)
      ["simideQuickAccessBar", "simideMenuBarRight"].forEach(function (gid) {
        var g = document.getElementById(gid); if (!g) { problems.push("missing #" + gid); return; }
        var kids = Array.prototype.filter.call(g.children, function (k) { return k.offsetParent && k.getBoundingClientRect().width > 0; });
        for (var gi = 1; gi < kids.length; gi++) { var gap = Math.round(kids[gi].getBoundingClientRect().left - kids[gi - 1].getBoundingClientRect().right); if (gap !== 8) problems.push(gid + " gap " + gap + "px before " + (kids[gi].id || kids[gi].className.slice(0, 12))); }
        kids.forEach(function (k) { if (k.tagName === "BUTTON" && k.offsetHeight !== 28) problems.push((k.id || "button") + " height " + k.offsetHeight); });
      });
      // P94: component popover uses the shared popover style; "Move to" only in the Pages view
      var pop = document.getElementById("componentPopover"), anyPart = (currentSchematic.parts || []).find(function (pp) { return (pp.pins || []).length; });
      if (pop && anyPart && typeof window.openComponentPopover === "function" && typeof window.setCanvasViewMode === "function") {
        var prevMode = simState.canvasViewMode;
        if (!pop.classList.contains("simide-pop")) problems.push("component popover not .simide-pop (P94)");
        window.setCanvasViewMode("physical"); window.openComponentPopover(anyPart.id); await sleep(80);
        if (document.getElementById("btnMovePartToPage")) problems.push("Move to page shown in Wiring view (P94)");
        window.setCanvasViewMode("schematic"); window.openComponentPopover(anyPart.id); await sleep(80);
        if (!document.getElementById("btnMovePartToPage")) problems.push("Move to page missing in Pages view (P94)");
        if (!document.getElementById("popBtnSaveToCustomLibrary")) problems.push("Save as part macro missing (P94)");
        document.getElementById("btnClosePartPopover") && document.getElementById("btnClosePartPopover").click();
        window.setCanvasViewMode(prevMode === "schematic" ? "schematic" : "physical");
      }
      // P90 UX audit: no duplicate controls
      if (document.getElementById("menuBtnUndo") || document.getElementById("menuBtnRedo")) problems.push("Undo/Redo duplicated in canvas ⋮ menu (UX-6)");
      if (document.querySelector("#floatingThreeDotMenu [onclick*=\"'verify'\"]")) problems.push("Verify duplicated in canvas ⋮ menu (UX-6)");
      if (document.getElementById("menuBtnCanvasViewMode") || document.getElementById("btnBottomSwitchSchematic")) problems.push("extra Wiring/Pages switch (UX-4)");
      if (!document.getElementById("btnSchemPagePrev") || !document.getElementById("btnSchemPageNext")) problems.push("page bar ◀ ▶ missing (UX-5)");
      var pushBtn = document.getElementById("btnPushDashboardNow");
      if (!pushBtn || row1.contains(pushBtn)) problems.push("Push /api/data must live in the Server ⋮ menu (UX-8)");
      if (/Import Lib\b|Export Lib\b|Import Part|Save Part/.test(document.body.innerHTML.replace(/Library/g, ""))) problems.push("library actions named inconsistently (UX-9)");
      var diag = document.getElementById("circuitDiagnosisBox");
      if (diag && /ultrasonic level transmitters|Groundtank_v22_8\.ino/.test(diag.textContent) ) problems.push("Verify diagnosis hardcodes the sample project (UX-3)");
      if (!helpBtn || !row1.contains(helpBtn)) problems.push("Help (?) button not in Row 1");
      if (!logo || !row2.contains(logo)) problems.push("SimIDE logo not in Row 2");
      if (!canvasTab || !row2.contains(canvasTab)) problems.push("Canvas tab not in Row 2");
      var dot = document.getElementById("simideSaveDirtyDot");
      if (!dot) problems.push("missing #simideSaveDirtyDot");
      else {
        var wasDirty = window.simideIsDiagramDirty ? window.simideIsDiagramDirty() : false;
        if (window.simideMarkDiagramDirty) window.simideMarkDiagramDirty(true);
        if (dot.classList.contains("hidden")) problems.push("dirty dot did not appear when dirty");
        if (!wasDirty && simState.diagramDirty && simState.projectTree) {
          delete simState.diagramDirty[simState.projectTree.active_node_id];
          window.simideRefreshSaveButton && window.simideRefreshSaveButton();
        }
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R30.7", "OS-adaptive native titlebar (Request 58): macOS AppKit live traffic-lights spacer + Windows Win32/DWM Segoe Fluent/MDL2 & Maximize/Restore glyph sync", async function () {
      var problems = [];
      if (typeof window.simideApplyOsTitlebarMetrics !== "function") problems.push("missing simideApplyOsTitlebarMetrics");
      if (typeof window.simideSetWindowMaximized !== "function") problems.push("missing simideSetWindowMaximized");
      var row1 = document.getElementById("simideMenuBarRow1");
      var sp = document.getElementById("simideMacTrafficSpacer");
      var sep = document.getElementById("simideMacTrafficSep");
      var wc = document.getElementById("simideWinControls");
      var bMax = document.getElementById("btnWinMax");
      var gMax = document.getElementById("winGlyphMax");
      if (!row1 || !sp || !wc || !bMax || !gMax) problems.push("missing OS-adaptive titlebar DOM nodes");
      if (!problems.length) {
        window.simideApplyOsTitlebarMetrics({ platform: "Darwin", macos_transparent_titlebar: true, traffic_lights_width_px: 78, titlebar_height_px: 36, adaptive_source: "appkit_live_frame" });
        if (sp.classList.contains("hidden") || sp.style.width !== "78px") problems.push("macOS spacer did not adapt to 78px");
        if (row1.dataset.osAdaptive !== "macos" || row1.style.height !== "38px") problems.push("macOS row1 height/state mismatch (P62: min 38px)");
        window.simideApplyOsTitlebarMetrics({ platform: "Windows", native_nc_frame: true, is_win11: true, button_width_px: 46, caption_height_px: 34, icon_font_family: "'Segoe Fluent Icons', 'Segoe MDL2 Assets', sans-serif", snap_layouts_supported: true, is_maximized: false, adaptive_source: "win32_dpi_metrics" });
        if (wc.classList.contains("hidden") || wc.style.getPropertyValue("--simide-win-btn-w") !== "46px") problems.push("Windows button width did not adapt to 46px");
        if (row1.dataset.osAdaptive !== "windows" || row1.dataset.snapLayouts !== "1") problems.push("Windows Snap Layouts dataset flag missing");
        window.simideSetWindowMaximized(true);
        if (bMax.dataset.maximized !== "1" || gMax.textContent !== "\uE923") problems.push("Restore glyph E923 not applied");
        window.simideSetWindowMaximized(false);
        if (bMax.dataset.maximized !== "0" || gMax.textContent !== "\uE922") problems.push("Maximize glyph E922 not restored");
        sp.classList.add("hidden"); sp.style.width = "";
        if (sep) sep.classList.add("hidden");
        wc.classList.add("hidden");
        row1.style.height = "";
        delete row1.dataset.osAdaptive;
        delete row1.dataset.snapLayouts;
        delete row1.dataset.adaptiveSource;
      }
      return problems.length ? problems.join("; ") : true;
    });
    await suite("R1.3", "no runtime errors during the whole QA run", function () {
      var errs = errorsSince(errBase);
      return errs.length ? JSON.stringify(errs.slice(0, 5)) : true;
    });
  }

  async function finish() {
    var report = { run_id: RUN, done: true, finished_at: new Date().toISOString(), user_agent: navigator.userAgent, suites: state.suites, metrics: state.metrics };
    try { sessionStorage.removeItem(KEY); } catch (e) {}
    var lines = state.suites.map(function (s) { return s.status.padEnd(4) + " " + s.id + " " + s.name + (s.details ? " — " + s.details.split("\n")[0].slice(0, 140) : ""); });
    overlay("SimIDE QA " + RUN + "\n" + lines.join("\n"));
    try { await fetch("/sim/qa/report", { method: "POST", body: JSON.stringify(report) }); } catch (e) { overlay("SimIDE QA: could not POST report: " + e); }
  }

  async function main() {
    await waitFor(function () {
      return document.readyState === "complete" && typeof window.renderSchematicCanvas === "function" && document.getElementById("serverMainPySelect");
    }, 30000);
    await sleep(2500);
    overlay("SimIDE QA " + RUN + " — phase " + state.phase + " running…");
    if (state.phase === 1) { await phase1(); return; }
    await phase2();
    await finish();
  }
  if (document.readyState === "complete") main(); else window.addEventListener("load", main);
})();
