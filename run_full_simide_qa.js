#!/usr/bin/env node
/*
 * SimIDE — Full QA Runner (run_full_simide_qa.js)
 * ===============================================
 * Zero npm dependencies (Node >= 18). 100% offline.
 *
 *   node run_full_simide_qa.js                 static + unit + backend + runtime (browser) suites
 *   node run_full_simide_qa.js --static-only   skip the browser runtime suites (exit code 2 = incomplete)
 *   node run_full_simide_qa.js --docs-only     documentation-only change (P184): static + unit checks and guard D1
 *                                              (tools/docs_only.js — every file changed against origin/main must be
 *                                              documentation, otherwise FAIL). Runtime suites run in CI (runtime-qa),
 *                                              which tools/pr_merge.py requires before the merge. Exit 0 when green.
 *   node run_full_simide_qa.js --no-open       start the bridge, print the QA URL and wait
 *                                              (open it yourself, e.g. in an agent's browser)
 *   node run_full_simide_qa.js --browser=open  use the OS default browser instead of headless Chrome/Edge
 *   node run_full_simide_qa.js --browser=/path/to/chrome
 *   node run_full_simide_qa.js --only=R30.6,R26   SCOPED run: static checks + only the runtime suites whose id starts
 *                                              with one of the prefixes (CSS/visual-only changes, docs/WORKING_METHOD.md §1.6).
 *                                              Never the final gate before a Drive sync — run the full QA then.
 *   node run_full_simide_qa.js --perf          performance check only (FND-8): R11.1 in 3 rounds, tick/startup cost
 *                                              relative to a fixed JS workload vs tools/perf_baseline.json
 *                                              (--perf-rounds=N, --update writes the baseline). The main gate only WARNs on timing.
 *   node run_full_simide_qa.js --write-banners --request=163   full run that also writes the QA status lines in
 *                                              docs/QA_AUDIT_REPORT.md, docs/SIMIDE_TASK_PROGRESS.md and roadmap §1 (FND-17)
 *   node run_full_simide_qa.js --fail-fast     skip the runtime suites when a static check (other than S5.7/S5.15/S5.10) failed (P190)
 *   node run_full_simide_qa.js --quiet         print only FAIL / WARN / SKIP lines and the RESULT line (P185, for
 *                                              AI agents and scripts; combine with any mode). --json keeps every result.
 *   options: --timeout=240  --keep-temp  --json=qa_report.json
 *   browser: Chrome/Edge/Chromium on PATH, a Playwright Chromium (/opt/pw-browsers, ~/.cache/ms-playwright) or
 *            SIMIDE_QA_BROWSER. With CI set and no browser, R0 fails instead of waiting (FND-3).
 *
 * Exit codes: 0 = everything PASS (WARN allowed) · 1 = at least one FAIL · 2 = runtime suites not run
 *             (except --docs-only with a passing guard: 0).
 *
 * Runtime suites live in qa/simide_runtime_suites.js. The runner copies the project to a temp
 * folder, starts simide_bridge.py there on a free port with a fixed token, opens
 * http://127.0.0.1:<port>/?simide_qa=1&qa_run=<id>, and waits for the page to POST its report
 * to /sim/qa/report. The user's real project folder is never modified.
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const net = require("net");
const crypto = require("crypto");
const { spawnSync, spawn } = require("child_process");

const ROOT = __dirname;
const ARGS = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    return m ? [m[1], m[2] === undefined ? true : m[2]] : [a, true];
  }),
);
const PY = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
const results = [];
const C = process.stdout.isTTY
  ? { g: "\x1b[32m", r: "\x1b[31m", y: "\x1b[33m", d: "\x1b[2m", x: "\x1b[0m" }
  : { g: "", r: "", y: "", d: "", x: "" };

// P185 `--quiet`: print only what needs attention (FAIL / WARN / SKIP lines) and the RESULT line — for AI agents and
// scripts that read the output (a green full run is 1 line instead of ~230). The --json report keeps every result.
const QUIET = !!ARGS.quiet;
const say = (...a) => {
  if (!QUIET) console.log(...a);
};
function record(id, name, status, details) {
  results.push({ id, name, status, details: details || "" });
  if (QUIET && status === "PASS") return;
  const col = status === "PASS" ? C.g : status === "FAIL" ? C.r : C.y;
  console.log(
    `  ${col}${status.padEnd(4)}${C.x} ${id} ${name}${details ? C.d + " — " + String(details).split("\n")[0].slice(0, 220) + C.x : ""}`,
  );
}
let STATIC_FILTER = null; // FND-17: re-run only these static checks after the tracker banners were written
function check(id, name, fn) {
  if (STATIC_FILTER && !STATIC_FILTER.has(id)) return;
  try {
    const out = fn();
    if (out === true || out === undefined) record(id, name, "PASS");
    else if (out && out.status) record(id, name, out.status, out.details);
    else record(id, name, "FAIL", typeof out === "string" ? out : JSON.stringify(out));
  } catch (e) {
    record(id, name, "FAIL", e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : String(e));
  }
}
const read0 = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
// P140: simide_bridge.py runs bridge_parts/*.py in its namespace, so source checks read the bridge as one text.
const BRIDGE_PARTS = () => {
  const d = path.join(ROOT, "bridge_parts");
  return fs.existsSync(d)
    ? fs
        .readdirSync(d)
        .filter((f) => f.endsWith(".py"))
        .sort()
        .map((f) => "bridge_parts/" + f)
    : [];
};
const SRC03B_PARTS = [
  "src/03b2_board_svgs_and_iec_symbols.js",
  "src/03b3_part_visual_builder.js",
  "src/03b5_part_renderers_boards_io.js",
  "src/03b6_part_renderers_power_panels.js",
  "src/03b4_part_render_api_and_live_canvas.js",
]; // P142 MOD-3
const SRC05_PARTS = ["src/05b_project_tree_sidebar.js", "src/05c_server_workspace_dashboard.js"]; // P143 MOD-4
const read = (rel) =>
  rel === "src/05_project_tree_and_node_bundle.js"
    ? [read0(rel)].concat(SRC05_PARTS.filter((f) => fs.existsSync(path.join(ROOT, f))).map(read0)).join("\n")
    : rel === "simide_bridge.py"
      ? [read0(rel)].concat(BRIDGE_PARTS().map(read0)).join("\n")
      : rel === "src/03b_canvas_part_renderers.js"
        ? [read0(rel)].concat(SRC03B_PARTS.filter((f) => fs.existsSync(path.join(ROOT, f))).map(read0)).join("\n")
        : read0(rel);
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const run = (cmd, args, opts) =>
  spawnSync(cmd, args, Object.assign({ cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }, opts || {}));

function htmlModules() {
  const html = read("simide_studio_modular.html");
  const re = /<(?:script\s+src|link\s+rel="stylesheet"\s+href)="(src\/[A-Za-z0-9_.\-]+\.(?:js|css))(?:\?v=([^"]*))?"/g;
  const list = [];
  let m;
  while ((m = re.exec(html))) list.push({ rel: m[1], v: m[2] || "" });
  // FND-A2: JS comes from the ES module import chain of the one entry tag, all carrying the entry's ?v=
  const entry = /<script\s+type="module"\s+src="src\/main\.js(?:\?v=([^"]*))?"/.exec(html);
  if (entry) for (const rel of require("./tools/module_order.js").moduleOrder(ROOT)) list.push({ rel, v: entry[1] || "" });
  return list;
}
function stripJsComments(src) {
  // Good enough for scanning: drops /* */ blocks and // line comments that are not inside quotes.
  return src
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .split("\n")
    .map((l) => {
      let inS = null;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (inS) {
          if (ch === "\\") i++;
          else if (ch === inS) inS = null;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === "`") inS = ch;
        else if (ch === "/" && l[i + 1] === "/") return l.slice(0, i);
      }
      return l;
    })
    .join("\n");
}

// ---------------------------------------------------------------------------------------------
// 1. STATIC SUITES
// ---------------------------------------------------------------------------------------------
function staticSuites() {
  say("\n[S] Static integrity & guardrails");
  const mods = htmlModules();
  const jsMods = mods.filter((m) => m.rel.endsWith(".js"));

  check("S1.1", "node --check on every src module, QA and JS tests", () => {
    const files = jsMods
      .map((m) => m.rel)
      .concat(["run_full_simide_qa.js"])
      .concat(
        exists("qa")
          ? fs
              .readdirSync(path.join(ROOT, "qa"))
              .filter((f) => f.endsWith(".js"))
              .map((f) => "qa/" + f)
          : [],
      )
      .concat(
        exists("tests_js")
          ? fs
              .readdirSync(path.join(ROOT, "tests_js"))
              .filter((f) => f.endsWith(".js"))
              .map((f) => "tests_js/" + f)
          : [],
      );
    const bad = files.filter((f) => run(process.execPath, ["--check", f]).status !== 0);
    return bad.length ? `syntax errors: ${bad.join(", ")}` : true;
  });
  check("S1.2", "python py_compile (bridge, desktop, bundler, tests)", () => {
    const files = ["simide_bridge.py", "simide_desktop.py", "build_simide_bundle.py"].concat(BRIDGE_PARTS()).concat(
      exists("tests")
        ? fs
            .readdirSync(path.join(ROOT, "tests"))
            .filter((f) => f.endsWith(".py"))
            .map((f) => "tests/" + f)
        : [],
    );
    // compile() in memory: unlike py_compile it never writes __pycache__ into the (Drive-synced) project
    const bad = files.filter(
      (f) => run(PY, ["-c", "import sys; compile(open(sys.argv[1], encoding='utf-8').read(), sys.argv[1], 'exec')", f]).status !== 0,
    );
    return bad.length ? `compile errors: ${bad.join(", ")}` : true;
  });
  check("S1.3", "no raw '</script' inside any JS module (bundle safety)", () => {
    const bad = jsMods.filter((m) => /<\/script/i.test(read(m.rel))).map((m) => m.rel);
    return bad.length ? bad.join(", ") : true;
  });
  check("S1.4", "every src/*.js on disk is loaded by the HTML and all share one ?v= cache-buster", () => {
    const onDisk = fs
      .readdirSync(path.join(ROOT, "src"))
      .filter((f) => f.endsWith(".js"))
      .map((f) => "src/" + f);
    const loaded = new Set(jsMods.map((m) => m.rel));
    const orphan = onDisk.filter((f) => !loaded.has(f) && f !== "src/main.js"); // main.js = the ES module entry (FND-A2)
    const versions = new Set(mods.map((m) => m.v));
    if (orphan.length) return `orphan modules: ${orphan.join(", ")}`;
    if (versions.size !== 1 || versions.has("")) return `cache-busters differ or missing: ${[...versions].join(" | ")}`;
    return true;
  });
  check(
    "S5.29",
    "app version (FND-12): VERSION is semver, CHANGELOG.md has an [Unreleased] section and the ?v= cache-buster equals <semver>-<hash of src/> (python3 tools/version.py --stamp; never typed by hand)",
    () => {
      if (!exists("VERSION") || !exists("CHANGELOG.md")) return "VERSION or CHANGELOG.md missing";
      if (!read("CHANGELOG.md").includes("## [Unreleased]")) return "CHANGELOG.md has no '## [Unreleased]' section";
      const r = spawnSync("python3", [path.join(ROOT, "tools", "version.py"), "--check"], { cwd: ROOT, encoding: "utf8" });
      return r.status === 0 ? true : String(r.stdout || r.stderr).trim();
    },
  );
  check("S1.5", "src/00_simide_core_utils.js is loaded before every other module", () =>
    jsMods.length && jsMods[0].rel === "src/00_simide_core_utils.js" ? true : `first module is ${jsMods[0] && jsMods[0].rel}`,
  );

  check("S2.1", "bundler builds a fresh single-file bundle (temp output)", () => {
    const out = path.join(os.tmpdir(), `simide_bundle_qa_${process.pid}.html`);
    const r = run(PY, ["build_simide_bundle.py", "--out", out]);
    const ok = r.status === 0 && fs.existsSync(out);
    if (ok) fs.unlinkSync(out);
    return ok ? true : (r.stderr || r.stdout || "bundler failed").trim();
  });
  check("S2.2", "simide_studio.html exists and matches current sources (not stale)", () => {
    const r = run(PY, ["build_simide_bundle.py", "--check"]);
    return r.status === 0 ? true : (r.stdout || r.stderr).trim();
  });
  check("S2.3", "launcher never deletes the bundle", () => {
    const src = read("simide_desktop.py");
    return /os\.remove\(\s*legacy_html\s*\)/.test(src) || /simide_studio\.html[^\n]*\n[^\n]*os\.remove/.test(src)
      ? "simide_desktop.py still removes simide_studio.html"
      : true;
  });

  check(
    "S2.4",
    "universal: no sample-project title block defaults in core code (project / drawn by / revision come from the project title block)",
    () => {
      const hits = [
        "src/05_project_tree_and_node_bundle.js",
        "src/06_cad_paper_layout_and_custom_parts.js",
        "src/03g_schematic_pages_eplan.js",
      ].filter((rel) => /SMART FACTORY WATER|Sandi Widigdo|["']Rev 4\.0["']/.test(read(rel)));
      return hits.length ? `sample defaults in: ${hits.join(", ")}` : true;
    },
  );

  check(
    "S2.5",
    "offline: every Wokwi element drawn in the Wiring view has an offline SVG — behaviour is tested at runtime by R23.1 (Wiring draws every part, Wokwi elements fall back to offline SVG) and R29.2 (no empty <wokwi-*>); P148 CLEAN-5 replaced the source-text scan",
    () => {
      const qa = read("qa/simide_runtime_suites.js");
      const miss = ["R23.1", "R29.2"].filter((id) => qa.indexOf('suite("' + id + '"') === -1);
      return miss.length ? "runtime suites missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.7",
    "macOS desktop window: the native SimIDE.app (WKWebView) has a transparent full-size title bar, a simideWindow drag/zoom handler and pushes traffic-light metrics; the page's Row 1 handles them (Request 59)",
    () => {
      const py = read("simide_desktop.py"),
        js = read("src/05_project_tree_and_node_bundle.js");
      const need = [
        [py, "NSWindowStyleMaskFullSizeContentView"],
        [py, "setTitlebarAppearsTransparent:YES"],
        [py, "setTitleVisibility:NSWindowTitleHidden"],
        [py, 'addScriptMessageHandler:self name:@"simideWindow"'],
        [py, "performWindowDragWithEvent"],
        [py, "pushTitlebarMetrics"],
        [py, "simideNativeTitlebar"],
        [js, "window.simideNativeTitlebar = function"],
        [js, "messageHandlers.simideWindow"],
        [js, "metrics.fullscreen"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.9",
    "Row 1 quick-access buttons use desktop-toolbar sizing: 32x28 px buttons, 18 px icons, 8 px gap, 38 px row that native title-bar metrics never shrink (Request 62)",
    () => {
      const html = read("simide_studio_modular.html"),
        js = read("src/05_project_tree_and_node_bundle.js");
      const a = html.indexOf('id="simideQuickAccessBar"'),
        seg = html.slice(a, html.indexOf("Center Draggable Active Project Title", a));
      const bad = [];
      if (!/id="simideQuickAccessBar" class="[^"]*gap-2/.test(html)) bad.push("gap-2");
      if ((seg.match(/w-\[32px\] h-\[28px\]/g) || []).length !== 7)
        bad.push("7 buttons 32x28 (New, Open, Save, Undo, Redo, Select, Pan — P110)");
      if ((seg.match(/<svg width="18" height="18" viewBox="0 0 24 24"/g) || []).length !== 7) bad.push("7 icons 18px");
      if (!/id="simideMenuBarRow1" class="[^"]*h-\[38px\]/.test(html)) bad.push("row 38px");
      if (js.indexOf("Math.max(38, Math.round(th))") === -1) bad.push("min row height on macOS");
      return bad.length ? "wrong: " + bad.join(", ") : true;
    },
  );
  check(
    "S2.12",
    "UI language: every user-visible string is English, EPLAN register (docs/UI_STYLE_RULES.md §5; tools/ui_language_scan.js) (Request 126)",
    () => {
      const hits = require("./tools/ui_language_scan.js").scan();
      return hits.length
        ? `${hits.length} Indonesian UI string(s): ` +
            hits
              .slice(0, 6)
              .map((h) => `${h.file}:${h.line} "${h.text.slice(0, 50)}"`)
              .join(" | ")
        : true;
    },
  );
  check(
    "S2.13",
    "offline CSS: every Tailwind arbitrary class used by the UI (z-[…], text-[…], min-w-[…], hover:bg-[…] …) is defined in src/01_offline_tailwind.css — an undefined class silently does nothing, e.g. a dialog without z-index hides behind the editor (tools/css_class_audit.js; docs/UI_UX_RULES.md; Request 126/127)",
    () => {
      const bad = require("./tools/css_class_audit.js").scan();
      return bad.length
        ? bad.length +
            " undefined class(es): " +
            bad
              .slice(0, 8)
              .map((b) => b.cls + " (" + b.where[0] + ")")
              .join(", ")
        : true;
    },
  );
  check(
    "S2.14",
    "project open: sidebar shows 'Loading project…' until the active project's tree arrives (no built-in / previous cards), Browse uses the native OS folder dialog (/sim/fs/pick_folder) with the in-app browser only as fallback, no extra reload delay (Request 128)",
    () => {
      const js5 = read("src/05_project_tree_and_node_bundle.js"),
        js6 = read("src/06_cad_paper_layout_and_custom_parts.js"),
        css = read("src/01_offline_tailwind.css"),
        py = read("simide_bridge.py");
      const need = [
        [js6, 'classList.add("simide-tree-loading")'],
        [js6, 'classList.remove("simide-tree-loading")'],
        [css, "#projectTreeSidebar.simide-tree-loading::after"],
        [js5, "/sim/fs/pick_folder"],
        [py, '"/sim/fs/pick_folder"'],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      if (/setTimeout\(function \(\) \{ location\.reload\(\); \}, 350\)/.test(js5)) miss.push("350 ms reload delay is back");
      // P148 CLEAN-5: the removed source pins are covered by behaviour tests (run in U2/U3): tests/test_native_folder_picker.py
      ["tests/test_native_folder_picker.py"].forEach((t) => {
        if (!exists(t)) miss.push("behaviour test missing: " + t);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.15",
    "PROJ-FILE-1: a project opens from its <Name>.sim project file (format simide-project v1, index of the project), native .sim file dialog, recents keep the file, and .sim files opened from Finder / Explorer reach the running window (open_request queue; macOS document type + openURLs, Windows HKCU association) (Request 129)",
    () => {
      const py = read("simide_bridge.py"),
        dk = read("simide_desktop.py"),
        js5 = read("src/05_project_tree_and_node_bundle.js"),
        html = read("simide_studio_modular.html");
      const need = [
        [py, '"/sim/fs/pick_project_file"'],
        [py, '"/sim/project/open_request"'],
        [dk, "<string>sim</string>"],
        [dk, "LSItemContentTypes"],
        [dk, "openURLs:(NSArray<NSURL *> *)urls"],
        [dk, "def register_windows_file_association"],
        [dk, '"--open-project"'],
        [dk, "def queue_open_project_request"],
        [js5, "window.simidePmPickProjectFile"],
        [js5, "/sim/project/open_request"],
        [html, "Project File (.sim)"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      // P148 CLEAN-5: the removed source pins are covered by behaviour tests (run in U2/U3): tests/test_project_file.py
      ["tests/test_project_file.py"].forEach((t) => {
        if (!exists(t)) miss.push("behaviour test missing: " + t);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.16",
    "BLE dashboard: the Server ▶ / ⋮ floating buttons are hidden while it runs (they covered the dashboard header / Connect), and payload fields start from the firmware's initial values instead of zeros (tests_js/test_ble_initial_values.js) (Request 130)",
    () => {
      const js5 = read("src/05_project_tree_and_node_bundle.js"),
        js4d = read("src/04d_ble_virtual.js");
      const need = [[js5, 'getElementById("serverFloatingControls")?.classList.toggle("hidden", !!on)']];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      // P148 CLEAN-5: the removed source pins are covered by behaviour tests (run in U2/U3): tests_js/test_ble_initial_values.js
      ["tests_js/test_ble_initial_values.js"].forEach((t) => {
        if (!exists(t)) miss.push("behaviour test missing: " + t);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.17",
    "Start Simulation: compile status is kept in the project (<project>/.simide/compile_status.json, key = sha256(board, file, code)) and reused for unchanged firmware — /sim/compile no longer forces a rebuild; Verify forces one; a progress panel with elapsed / estimated time shows while a real compile runs (Request 131)",
    () => {
      const py = read("simide_bridge.py"),
        js5 = read("src/05_project_tree_and_node_bundle.js"),
        css = read("src/01_offline_tailwind.css");
      const need = [
        [py, 'force_recompile=bool(data.get("force"))'],
        [js5, "simStartProgressBegin"],
        [js5, "force: !!options.force"],
        [js5, "verifyActiveInoCode({ silentSuccessToast: false, force: true })"],
        [css, ".simide-sim-progress"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      if (/force_recompile=True\)/.test(py)) miss.push("a forced rebuild on every /sim/compile is back");
      // P148 CLEAN-5: the removed source pins are covered by behaviour tests (run in U2/U3): tests/test_compile_status.py
      ["tests/test_compile_status.py"].forEach((t) => {
        if (!exists(t)) miss.push("behaviour test missing: " + t);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.25",
    "Dot speed follows the estimated current (EveryCircuit style): part draw from its own parameters (currentA / current_mA / powerW + volt) or a typical figure per type and state, supply / 0 V conductors carry the sum of everything downstream (KCL, bucks convert by voltage at 90 %), speed is logarithmic in mA, wires without current show no dots, power labels show the current (Request 139)",
    () => {
      const js = read("src/04e_live_circuit_fx.js");
      const miss = [
        "function paramMa",
        "function partDrawMa",
        "function powerCurrents",
        "animationDuration",
        "m.mA < 0.05",
        "data-ma",
      ].filter((k) => js.indexOf(k) === -1);
      // P148 CLEAN-5: dot speed vs. current is tested at runtime by R33.1 (window.simideFxSpeedOf)
      if (read("qa/simide_runtime_suites.js").indexOf('suite("R33.1"') === -1) miss.push("runtime suite R33.1 missing");
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.24",
    "Current dots flow steadily one way (EveryCircuit style): overlay wire / dot paths are persistent elements keyed by conductor, and every dot animation is anchored to the document clock (startTime 0) so canvas re-renders never restart it; one dot spacing per animation cycle (Request 138)",
    () => {
      const js = read("src/04e_live_circuit_fx.js"),
        css = read("src/01_offline_tailwind.css");
      const miss = [
        [js, "data-fx"],
        [js, "an.startTime = 0"],
        [css, "stroke-dasharray: 0.1 15.9"],
        [css, "stroke-dashoffset: -16"],
      ]
        .filter(([x, k]) => x.indexOf(k) === -1)
        .map(([, k]) => k);
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.23",
    "Live FX on real projects: rail-named supply pins (VOUT_5V, V5_MCU …) are supplies, power / 0 V conductors carry current from the upstream source (adapter > buck > terminal > MCU) whenever the circuit runs, relay COM follows the closed contact (NO on / NC off), bus lines between modules are drawn as data, MCU pins the firmware never sets up are marked 'not used by firmware' (Request 137)",
    () => {
      const js = read("src/04e_live_circuit_fx.js");
      const miss = ["const isSupplyPin", "const powerRank", "const BUS_RE", 'wired("NC")', "not used by firmware"].filter(
        (k) => js.indexOf(k) === -1,
      );
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.22",
    "EMU-AVR8JS: avr8js (MIT) vendored offline in assets/vendor/avr8js with VENDOR.json; /sim/avr/hex compiles the real .hex; src/04f runs ATmega2560 / ATmega328P binaries in a Web Worker (Mega vectors, USART0-3, TWI RTC, pull-ups, echo sensors); the Settings engine selector picks Firmware twin or AVR emulator, the emulator is the automatic fallback for AVR, and the old synthesized avr8 program never runs next to real firmware (Request 136)",
    () => {
      const js = read("src/04f_avr_emulator.js"),
        js4e = read("src/04e_live_circuit_fx.js"),
        js4 = read("src/04_json_sync_and_firmware_sim.js"),
        py = read("simide_bridge.py"),
        html = read("simide_studio_modular.html");
      const need = [
        [js, "new Worker(url)"],
        [js, "driven.has(pin)"],
        [js4e, "function startEmulator"],
        [js4e, "function routeUart"],
        [js4e, 'simState.simEngine === "avr8js"'],
        [js4, "!realFirmwareRuns"],
        [py, '"/sim/avr/hex"'],
        [html, "assets/vendor/avr8js/avr8js.js"],
        [
          htmlModules()
            .map((m) => m.rel)
            .join(" "),
          "src/04f_avr_emulator.js",
        ],
        [html, "<span>AVR emulator</span>"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      [
        "assets/vendor/avr8js/avr8js.js",
        "assets/vendor/avr8js/LICENSE",
        "assets/vendor/avr8js/VENDOR.json",
        "tests_js/test_avr_emulator.js",
        "tests_js/fixtures/avr_mega_selftest.hex",
      ].forEach((f) => {
        if (!fs.existsSync(path.join(ROOT, f))) miss.push(f);
      });
      if (/AST Source|Behavioral Telemetry Bridge|QEMU esp32c3 \(RISC-V/.test(js4 + html))
        miss.push("old synthesized-engine status labels are back");
      // P148 CLEAN-5: the removed source pins are covered by behaviour tests (run in U2/U3): tests_js/test_avr_emulator.js, tests/test_avr_hex.py
      ["tests_js/test_avr_emulator.js", "tests/test_avr_hex.py"].forEach((t) => {
        if (!exists(t)) miss.push("behaviour test missing: " + t);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.21",
    "TWIN-ALL: one firmware twin per MCU of the node (main + companion), bridge keeps many twins and routes UART bytes between linked ports, links made from ports opened at the same baud, WiFi / WebServer / HTTPClient / mDNS / ESP-IDF shims stay on this computer (LAN names → 127.0.0.1, public hosts refused), real pure-software Arduino libraries compiled from the user's library folder (Request 135)",
    () => {
      const js = read("src/04e_live_circuit_fx.js"),
        py = read("simide_bridge.py");
      const need = [
        [js, "function nodeTwinPlan"],
        [js, "function autoLink"],
        [js, '"/sim/hostfw/link"'],
        [js, 'id: "*", since'],
        [py, '"/sim/hostfw/link"'],
        [py, "def _hostfw_find_library"],
        [py, "SIMIDE_TWIN_INDEX"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      ["WiFi.h", "WebServer.h", "HTTPClient.h", "ESPmDNS.h", "esp_wifi.h", "esp_mac.h", "esp_system.h"].forEach((f) => {
        if (!fs.existsSync(path.join(ROOT, "assets", "hostsim", f))) miss.push("assets/hostsim/" + f);
      });
      const wifi = fs.existsSync(path.join(ROOT, "assets", "hostsim", "WiFi.h")) ? read("assets/hostsim/WiFi.h") : "";
      if (wifi.indexOf("simide_is_lan_host") === -1 || wifi.indexOf("net_blocked") === -1)
        miss.push("WiFi.h must keep traffic on this computer (LAN redirect + public block)");
      // P148 CLEAN-5: the removed source pins are covered by behaviour tests (run in U2/U3): tests/test_host_firmware_twin.py
      ["tests/test_host_firmware_twin.py"].forEach((t) => {
        if (!exists(t)) miss.push("behaviour test missing: " + t);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.20",
    "Firmware twin is universal across boards: shims for Wire, U8g2/U8x8 (display text → Canvas OLED), RTClib, EEPROM, avr/wdt, avr/pgmspace, board A-pins (Mega / Uno / ESP32 / C3), Serial1-3, pulseIn fed by Canvas ultrasonic sensors; switch-to-0 V contacts read LOW when ON; the Canvas effects fall back to the behavioural pin states when no twin runs (Request 134)",
    () => {
      const js = read("src/04e_live_circuit_fx.js"),
        py = read("simide_bridge.py"),
        ard = read("assets/hostsim/Arduino.h");
      const need = [
        [js, "function mcuPinNum"],
        [js, "function levelSource"],
        [js, "function switchLevel"],
        [js, "LEGACY_BTN_PIN"],
        [js, 'e.ev === "display"'],
        [js, "Math.round(cm * 58)"],
        [py, "def _hostfw_generated_header"],
        [py, "def _hostfw_board_define"],
        [py, "os.walk(HOSTSIM_DIR)"],
        [ard, "SIMIDE_BOARD_AVR_MEGA"],
        [ard, "extern HardwareSerial Serial3;"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      ["Wire.h", "U8g2lib.h", "U8x8lib.h", "RTClib.h", "EEPROM.h", "avr/wdt.h", "avr/pgmspace.h"].forEach((f) => {
        if (!fs.existsSync(path.join(ROOT, "assets", "hostsim", f))) miss.push("assets/hostsim/" + f);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.19",
    "Live circuit effects: ▶ Start Simulation runs the shared firmware twin (src/04e window.simideTwin, owners canvas / ble), its GPIO outputs drive relay / MOSFET / fan / LED / generated operator panel attrs (restored on stop), and the Canvas overlay #simideLiveFx shows conductor voltage colours, moving current dots and live pin labels in Wiring + Schematic (Request 133)",
    () => {
      const js = read("src/04e_live_circuit_fx.js"),
        js4 = read("src/04_json_sync_and_firmware_sim.js"),
        js3b = read("src/03b_canvas_part_renderers.js"),
        css = read("src/01_offline_tailwind.css"),
        html = read("simide_studio_modular.html"),
        py = read("simide_bridge.py");
      const need = [
        [js, 'window.simideTwin = simideBind__("simideTwin", {'],
        [js, 'owner: "canvas"'],
        [js, "function computePartStates"],
        [js, "function wireModel"],
        [js, 'g.id = "simideLiveFx"'],
        [js, "simide-fx-flow"],
        [js, "window.simideGenericPanelHtml"],
        [js, "restore: nothing the twin wrote is saved"],
        [js4, "simideTwinApplyPartAttrs(schem)"],
        [js3b, "simideGenericPanelHtml(part)"],
        [js3b, 'part.attrs?.fwTwin === "1" ? part.attrs.running'],
        [css, "@keyframes simide-fx-flow"],
        [css, ".schem-part.simide-fx-active"],
        [
          htmlModules()
            .map((m) => m.rel)
            .join(" "),
          "src/04e_live_circuit_fx.js",
        ],
        [py, "reuse: bool = False"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.18",
    "BLE dashboard runs the real firmware logic: the node .ino is built for this computer against assets/hostsim shims (firmware twin, /sim/hostfw/*), dashboard writes reach the firmware onWrite callback, firmware notifies reach the dashboard, Canvas inputs feed digitalRead / DS18B20; behavioral auto-ack only as fallback (Request 132)",
    () => {
      const py = read("simide_bridge.py"),
        js = read("src/04d_ble_virtual.js"),
        js5 = read("src/05_project_tree_and_node_bundle.js");
      const need = [
        [py, '"/sim/hostfw/start"'],
        [py, '"/sim/hostfw/events"'],
        [py, '"/sim/hostfw/stop"'],
        [py, "--preprocess"],
        [js, "twinStart(firmware, opts)"],
        [js, '"W " + String(uuid'],
        [js, 'T().stop("ble")'],
        [js5, "P132: firmware twin"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      ["Arduino.h", "BLEDevice.h", "Preferences.h", "DallasTemperature.h", "OneWire.h", "esp_task_wdt.h", "simide_host_main.cpp"].forEach(
        (f) => {
          if (!fs.existsSync(path.join(ROOT, "assets", "hostsim", f))) miss.push("assets/hostsim/" + f);
        },
      );
      // P148 CLEAN-5: the removed source pins are covered by behaviour tests (run in U2/U3): tests/test_host_firmware_twin.py
      ["tests/test_host_firmware_twin.py"].forEach((t) => {
        if (!exists(t)) miss.push("behaviour test missing: " + t);
      });
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.10",
    "canvas never takes a native selection: -webkit-user-select on every select-none rule and the whole #schematicViewport (WebKit / macOS app), selectstart / dragstart blocked, Esc clears the selection (Request 66)",
    () => {
      const css = read("src/01_offline_tailwind.css"),
        js = read("src/03d_canvas_component_popovers.js");
      const bad = [];
      if (/(^|[^-\w])user-select:\s*none;/.test(css.replace(/-webkit-user-select:\s*none;\s*user-select:\s*none;/g, "")))
        bad.push("unprefixed user-select:none in CSS");
      if (!/#schematicViewport, #schematicViewport \* \{ -webkit-user-select: none;/.test(css)) bad.push("#schematicViewport rule");
      ['"selectstart"', '"dragstart"', "removeAllRanges", 'e.key === "Escape"'].forEach((k) => {
        if (js.indexOf(k) === -1) bad.push(k);
      });
      return bad.length ? "missing: " + bad.join(", ") : true;
    },
  );
  check(
    "S2.8",
    "launchers install Python automatically (Windows: x64 Python, never win-arm64, winget / python.org; macOS: Homebrew / python.org) and the Windows window keeps its native frame with Row 1 as title bar (drag + double-click) (Request 60)",
    () => {
      const bat = read("start_simide.bat"),
        cmd = read("start_simide.command"),
        py = read("simide_desktop.py"),
        js = read("src/05_project_tree_and_node_bundle.js");
      const need = [
        [bat, "PY_OK_CODE"],
        [bat, "win-arm64"],
        [bat, "winget install -e --id Python.Python.3.12"],
        [bat, "python-3.12.10-amd64.exe"],
        [bat, ":refresh_user_path"],
        [cmd, "find_python"],
        [cmd, "brew"],
        [cmd, "python-3.12.10-macos11.pkg"],
        [py, "def window_start_drag"],
        [py, "SC_DRAGMOVE"],
        [py, "class SimideTitlebarHook : NativeWindow"],
        [py, "Marshal.ReadInt32(m.LParam, 4)"],
        [py, "_start_windows_maximize_watch"],
        [py, "0xF020"],
        [py, "PostMessageW(hwnd, 0x0010"],
        [py, "SIMIDE_WEBVIEW_RETRY"],
        [py, "simide_desktop.log"],
        [js, "windows-pywebview"],
        [js, "api.window_start_drag"],
      ];
      const miss = need.filter(([src, k]) => src.indexOf(k) === -1).map(([, k]) => k);
      // the window procedure must never run Python (GIL / Invoke deadlock = "Not Responding", Request 60)
      if (/GWLP_WNDPROC|SetWindowLongPtrW?\b[^\n]*-4/.test(py))
        miss.push("Python WNDPROC subclass (GWLP_WNDPROC) is back — use the C# hook");
      if (bat.indexOf("\r\n") === -1) miss.push("start_simide.bat must use CRLF line endings");
      return miss.length ? "missing: " + miss.join(", ") : true;
    },
  );
  check(
    "S2.6",
    "universal bridge (Paket A5): no sample cluster constants in simide_bridge.py, profile externalised & main_py starts empty",
    () => {
      const py = read("simide_bridge.py");
      const codeNoComments = py
        .split("\n")
        .map((l) => l.replace(/#.*$/, ""))
        .join("\n");
      const bad = [];
      [
        "mega1_groundtank",
        "mega2_toren_lantai5",
        "Dashboard_V13_",
        "esp32ground",
        "esp32toren",
        "esp32devkit.local",
        "esp32extflow.local",
        "GROUND_TANK",
        "TOREN_LANTAI_5",
        "TOREN_SOFTENER",
        "TOREN_TOILET_DK",
        "SOFTENER_RO_OUTLET_EXT",
        "_make_softener_node",
        "Esp32_C3_Groundtank",
        "Esp32_Devkit_V1_Toren",
      ].forEach((tok) => {
        if (codeNoComments.includes(tok)) bad.push(`hardcoded ${tok}`);
      });
      if (!/def\s+load_cluster_profile\s*\(/.test(py)) bad.push("load_cluster_profile() missing");
      if (!/state\s*=\s*\{"main_py":\s*"",\s*"entry_route":\s*""\}/.test(py)) bad.push("default main_py is not empty string");
      if (!exists("assets/examples/groundtank/cluster_profile.json")) bad.push("assets/examples/groundtank/cluster_profile.json missing");
      else {
        const prof = JSON.parse(read("assets/examples/groundtank/cluster_profile.json"));
        if (!prof.node_port_map || !prof.pin_macro_to_role || !prof.initial_nodes) bad.push("cluster_profile.json incomplete");
      }
      return bad.length ? bad.join("; ") : true;
    },
  );

  check(
    "S3.1",
    "core helpers exist in src/05 (normalizeRelPath, getFileIconByPath, appendServerConsole, syncServerWorkspaceToBridge)",
    () => {
      const src = read("src/05_project_tree_and_node_bundle.js");
      const missing = ["normalizeRelPath", "getFileIconByPath", "appendServerConsole", "syncServerWorkspaceToBridge"].filter(
        (n) => !new RegExp(`(?:async\\s+)?function\\s+${n}\\s*\\(`).test(src),
      );
      return missing.length ? `missing: ${missing.join(", ")}` : true;
    },
  );
  check("S3.2", 'main_py is assigned only by window.serverSetMainPy (clearing to "" allowed)', () => {
    const offenders = [];
    for (const m of jsMods) {
      const src = read(m.rel);
      const setMainStart = src.search(/window\.serverSetMainPy\s*=\s*(?:simideBind__\("serverSetMainPy",\s*)?(?:async\s+)?function/);
      let setMainEnd = -1;
      if (setMainStart >= 0) {
        let depth = 0,
          i = src.indexOf("{", setMainStart);
        for (; i < src.length; i++) {
          if (src[i] === "{") depth++;
          else if (src[i] === "}") {
            depth--;
            if (depth === 0) break;
          }
        }
        setMainEnd = i;
      }
      const re = /\bmain_py\s*=(?!=)\s*([^;\n]*)/g;
      let mm;
      while ((mm = re.exec(src))) {
        const rhs = mm[1].trim();
        const inSetMain = setMainStart >= 0 && mm.index > setMainStart && mm.index < setMainEnd;
        const clearing = /^(""|''|``|null|undefined)(?![\w.])/.test(rhs);
        // Lines that only mirror the value persisted by the bridge (set exclusively via 🎯 Set Main)
        // must carry the explicit marker "simide-main-py: mirror-bridge".
        const lineEnd = src.indexOf("\n", mm.index);
        const mirror = /simide-main-py:\s*mirror-bridge/.test(src.slice(mm.index, lineEnd < 0 ? undefined : lineEnd));
        if (!inSetMain && !clearing && !mirror)
          offenders.push(`${m.rel}:${src.slice(0, mm.index).split("\n").length} main_py = ${rhs.slice(0, 50)}`);
      }
    }
    return offenders.length ? offenders.join(" ; ") : true;
  });
  check("S3.3", "bridge: no CORS wildcard, token gate and safe_join present", () => {
    const src = read("simide_bridge.py");
    const issues = [];
    if (/Access-Control-Allow-Origin["']\s*,\s*["']\*/.test(src)) issues.push("Access-Control-Allow-Origin * still sent");
    if (!/X-SimIDE-Token/i.test(src)) issues.push("no X-SimIDE-Token check");
    if (!/def\s+safe_join\s*\(/.test(src)) issues.push("no safe_join helper");
    return issues.length ? issues.join("; ") : true;
  });
  check("S3.4", "skill simide-engineering-guardrails is present in the project", () => {
    const p = ".claude/skills/simide-engineering-guardrails/SKILL.md";
    if (!exists(p)) return `missing ${p}`;
    const s = read(p);
    const need = [
      "main_py",
      "</script>",
      "?v=",
      "run_full_simide_qa.js",
      "logs_sim_archive",
      "docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md",
    ];
    const miss = need.filter((k) => !s.includes(k));
    return miss.length ? `skill lacks: ${miss.join(", ")}` : true;
  });

  check("S4.1", "Zero-CDN: no non-loopback http(s) URL in UI code (src/*, modular HTML)", () => {
    const hits = [];
    const files = mods.map((m) => m.rel).concat(["simide_studio_modular.html"]);
    for (const f of files) {
      const raw = read(f);
      const src = f.endsWith(".js") ? stripJsComments(raw) : raw.replace(/<!--[\s\S]*?-->/g, " ");
      const re = /https?:\/\/([A-Za-z0-9.\-\[\]:]+)[^\s"'`<>)]*/g;
      let m;
      while ((m = re.exec(src))) {
        const host = m[1].replace(/:\d*$/, "").toLowerCase();
        if (["127.0.0.1", "localhost", "[::1]", "www.w3.org", "w3.org", "0.0.0.0"].includes(host)) continue;
        hits.push(`${f}: ${m[0].slice(0, 70)}`);
        if (hits.length > 12) break;
      }
    }
    return hits.length ? hits.join(" ; ") : true;
  });
  check("S4.2", "vendored Chart.js present (assets/vendor/chartjs/chart.umd.js + VENDOR.json)", () => {
    if (!exists("assets/vendor/chartjs/chart.umd.js") || !exists("assets/vendor/chartjs/VENDOR.json")) return "missing vendored Chart.js";
    return /Chart\.js v4\./.test(read("assets/vendor/chartjs/chart.umd.js").slice(0, 200)) ? true : "unexpected chart.umd.js header";
  });
  check("S4.3", "no Telegram-bot-token-like secret in code, examples or QA", () => {
    const re = /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/;
    const roots = ["src", "qa", "assets/examples", "tests", "tests_js"].filter(exists);
    const hits = [];
    const walk = (rel) => {
      for (const ent of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
        const r = rel + "/" + ent.name;
        if (ent.isDirectory()) walk(r);
        else if (/\.(js|py|json|html|ino|md|txt|css)$/i.test(ent.name) && re.test(read(r))) hits.push(r);
      }
    };
    roots.forEach(walk);
    if (re.test(read("simide_studio_modular.html"))) hits.push("simide_studio_modular.html");
    return hits.length ? `token-like strings in: ${hits.join(", ")}` : true;
  });
  check("S5.1", "docs/ARCHITECTURE.md documents every loaded src module", () => {
    if (!exists("docs/ARCHITECTURE.md")) return "docs/ARCHITECTURE.md missing";
    const doc = read("docs/ARCHITECTURE.md");
    const miss = mods.map((m) => path.basename(m.rel)).filter((b) => !doc.includes(b));
    return miss.length ? `not documented: ${miss.join(", ")}` : true;
  });
  check("S5.2", "ARCHITECTURE.md overview diagram (first code block) lists every loaded src module", () => {
    if (!exists("docs/ARCHITECTURE.md")) return "docs/ARCHITECTURE.md missing";
    const block = (read("docs/ARCHITECTURE.md").match(/```[^\n]*\n([\s\S]*?)```/) || [])[1];
    if (!block) return "no code-block diagram found in docs/ARCHITECTURE.md";
    const miss = mods.map((m) => path.basename(m.rel)).filter((b) => !block.includes(b));
    return miss.length ? `diagram is stale, missing: ${miss.join(", ")}` : true;
  });
  check("S5.3", "docs/SIMIDE_TASK_PROGRESS.md status date and batch range match the latest batch", () => {
    if (!exists("docs/SIMIDE_TASK_PROGRESS.md")) return "docs/SIMIDE_TASK_PROGRESS.md missing";
    const doc = read("docs/SIMIDE_TASK_PROGRESS.md");
    const MON = {
      jan: 1,
      feb: 2,
      mar: 3,
      apr: 4,
      mei: 5,
      may: 5,
      jun: 6,
      jul: 7,
      agu: 8,
      agt: 8,
      aug: 8,
      sep: 9,
      okt: 10,
      oct: 10,
      nov: 11,
      des: 12,
      dec: 12,
    };
    const toNum = (d, mon, y) =>
      MON[mon.slice(0, 3).toLowerCase()] ? Number(y) * 10000 + MON[mon.slice(0, 3).toLowerCase()] * 100 + Number(d) : NaN;
    const lastDate = (txt) => {
      const all = [...txt.matchAll(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/g)];
      const m = all[all.length - 1];
      return m ? toNum(m[1], m[2], m[3]) : NaN;
    };
    const head = doc.match(/Current Status Summary \(([^)]*)\)/);
    if (!head) return "header 'Current Status Summary (<date>)' not found";
    const batches = [...doc.matchAll(/\[DONE\] Batch (?:\d+ – Batch )?(\d+) \(([^)]*)\)/g)].map((m) => ({
      n: Number(m[1]),
      d: lastDate(m[2]),
    }));
    if (!batches.length) return "no '[DONE] Batch N (<date>)' lines found";
    const maxN = Math.max(...batches.map((b) => b.n));
    const maxD = Math.max(...batches.map((b) => b.d).filter((d) => !Number.isNaN(d)));
    const problems = [];
    if (!(lastDate(head[1]) >= maxD)) problems.push(`status date '${head[1]}' is older than the latest batch`);
    const range = doc.match(/Batch 1[–-](\d+)(?!\d)/);
    if (range && Number(range[1]) !== maxN) problems.push(`intro says Batch 1–${range[1]} but the latest is Batch ${maxN}`);
    return problems.length ? problems.join("; ") : true;
  });
  // Summaries at the TOP of long documents drift when only the end is appended (Request 34).
  const htmlV = (() => {
    const m = read("simide_studio_modular.html").match(/src\/[^"']+\?v=([^"'&]+)/);
    return m ? m[1] : "";
  })();
  const qaStatus = (txt) => {
    const m = txt.match(/PASSED — (\d+) PASS · (\d+) FAIL · (\d+) WARN · (\d+) SKIP\*\*[^\n]*?cache-buster `([^`]+)`/);
    return m ? { pass: +m[1], fail: +m[2], v: m[5] } : null;
  };
  check("S5.7", "QA_AUDIT_REPORT.md top banner = latest QA result in docs/SIMIDE_TASK_PROGRESS.md and the current ?v= cache-buster", () => {
    if (!exists("docs/QA_AUDIT_REPORT.md") || !exists("docs/SIMIDE_TASK_PROGRESS.md"))
      return "docs/QA_AUDIT_REPORT.md or docs/SIMIDE_TASK_PROGRESS.md missing";
    const report = read("docs/QA_AUDIT_REPORT.md");
    const banner = qaStatus(report.split("\n").slice(0, 8).join("\n"));
    const progress = qaStatus(read("docs/SIMIDE_TASK_PROGRESS.md"));
    if (!banner) return "no 'PASSED — N PASS · … cache-buster `v`' banner in the first lines of docs/QA_AUDIT_REPORT.md";
    if (!progress) return "no 'PASSED — N PASS · … cache-buster `v`' status in docs/SIMIDE_TASK_PROGRESS.md";
    const problems = [];
    if (banner.pass !== progress.pass || banner.v !== progress.v)
      problems.push(`report banner says ${banner.pass} PASS (${banner.v}) but progress says ${progress.pass} PASS (${progress.v})`);
    if (progress.v !== htmlV) problems.push(`progress cache-buster ${progress.v} != HTML ?v=${htmlV}`);
    const results = [...report.matchAll(/\*\*Result\*\*: (\d+) PASS/g)];
    if (results.length && +results[results.length - 1][1] !== banner.pass)
      problems.push(`last 'Result' section says ${results[results.length - 1][1]} PASS, banner says ${banner.pass}`);
    return problems.length ? problems.join("; ") : true;
  });
  // P140: the text around the numbers drifted while the numbers stayed right — date, last request and order are checked too.
  const ID_MONTHS = {
    jan: 0,
    januari: 0,
    feb: 1,
    februari: 1,
    mar: 2,
    maret: 2,
    apr: 3,
    april: 3,
    mei: 4,
    jun: 5,
    juni: 5,
    jul: 6,
    juli: 6,
    agu: 7,
    agustus: 7,
    sep: 8,
    september: 8,
    okt: 9,
    oktober: 9,
    nov: 10,
    november: 10,
    des: 11,
    desember: 11,
    dec: 11,
    december: 11,
    may: 4,
    aug: 7,
    august: 7,
    oct: 9,
    october: 9,
    january: 0,
    february: 1,
    march: 2,
    june: 5,
    july: 6,
  };
  const idDate = (t) => {
    const m = /(\d{1,2}) ([A-Za-z]+) (\d{4})/.exec(t || "");
    const mo = m && ID_MONTHS[m[2].toLowerCase()];
    return m && mo !== undefined ? Date.UTC(+m[3], mo, +m[1]) : null;
  };
  check(
    "S5.15",
    "tracker text agrees (P140): roadmap §1 date/QA/request, QA banner date/request, progress batches strictly ascending",
    () => {
      const need = ["SIMIDE_ROADMAP_RESUME.md", "docs/QA_AUDIT_REPORT.md", "docs/SIMIDE_TASK_PROGRESS.md"].filter((f) => !exists(f));
      if (need.length) return need.join(", ") + " missing";
      const road = read("SIMIDE_ROADMAP_RESUME.md"),
        report = read("docs/QA_AUDIT_REPORT.md"),
        prog = read("docs/SIMIDE_TASK_PROGRESS.md");
      const sec1 = road.slice(road.indexOf("## 1. "), road.indexOf("## 2. "));
      const head = report.split("\n").slice(0, 8).join("\n"),
        banner = qaStatus(head);
      const batches = [...prog.matchAll(/^\* \*\*\[DONE\] Batch (\d+) \(([^)]+)\)/gm)].map((m) => ({ n: +m[1], d: idDate(m[2]) }));
      const problems = [];
      batches.forEach((b, i) => {
        if (i && b.n <= batches[i - 1].n)
          problems.push(`progress: Batch ${b.n} follows Batch ${batches[i - 1].n} (must ascend, append new batches at the end)`);
      });
      const lastDate = Math.max(...batches.map((b) => b.d || 0));
      const roadDate = idDate((/Last Updated:\*\* ([^\n]+)/.exec(sec1) || [])[1]);
      if (!roadDate || roadDate < lastDate) problems.push("roadmap §1 'Last Updated' is older than the newest progress batch");
      const roadPass = /QA Gate v2 Status:\*\* \*\*(\d+) PASS/.exec(sec1);
      if (!roadPass || !banner || +roadPass[1] !== banner.pass)
        problems.push(`roadmap §1 QA says ${roadPass ? roadPass[1] : "?"} PASS, banner says ${banner ? banner.pass : "?"}`);
      const roadReq = /Implementation Baseline:\*\* Request (\d+)[^\n]*\?v=([^`]+)`/.exec(sec1);
      if (!roadReq || roadReq[2] !== htmlV) problems.push(`roadmap §1 baseline ?v=${roadReq ? roadReq[2] : "?"} != HTML ?v=${htmlV}`);
      const banReq = /\(latest: Request (\d+)\)/.exec(head),
        banDate = idDate((/Latest Audit Status \(([^,)]+)/.exec(head) || [])[1]);
      if (!banReq || !roadReq || banReq[1] !== roadReq[1])
        problems.push(
          `QA banner '(latest: Request ${banReq ? banReq[1] : "?"})' != roadmap baseline Request ${roadReq ? roadReq[1] : "?"}`,
        );
      if (!banDate || banDate < lastDate) problems.push("QA banner 'Latest Audit Status (date …)' is older than the newest progress batch");
      return problems.length ? problems.join("; ") : true;
    },
  );
  check(
    "S5.16",
    "no Python bytecode cache in the project root or bridge_parts/ (P140: __pycache__ synced to Drive causes cross-OS conflicts)",
    () => {
      const hits = ["__pycache__", "bridge_parts/__pycache__", "tools/__pycache__", "tests/__pycache__"].filter((d) => exists(d));
      const guards = [
        ["simide_bridge.py", "sys.dont_write_bytecode = True"],
        ["simide_desktop.py", "sys.dont_write_bytecode = True"],
        ["start_simide.command", "PYTHONDONTWRITEBYTECODE=1"],
        ["start_simide.bat", "PYTHONDONTWRITEBYTECODE=1"],
      ]
        .filter(([f, s]) => exists(f) && !read(f).includes(s))
        .map(([f, s]) => `${f} lacks ${s}`);
      return hits.concat(guards).length
        ? hits
            .map((h) => h + " exists")
            .concat(guards)
            .join("; ")
        : true;
    },
  );
  // P140 (B): size budget. New code goes into new modules; files that were already large may not grow past their cap.
  const SIZE_BUDGET = 300 * 1024;
  const SIZE_CAPS = { "src/04_json_sync_and_firmware_sim.js": 328 * 1024 };
  check(
    "S5.18",
    "src/05 shared-name contract (P144 MOD-6): every name a part uses from window.simide05Shared is provided by another part, every simide05.X it reads is declared, and destructured names are declared uses",
    () => {
      const files = {
        "05": "src/05_project_tree_and_node_bundle.js",
        "05b": "src/05b_project_tree_sidebar.js",
        "05c": "src/05c_server_workspace_dashboard.js",
      };
      const prov = {},
        uses = {},
        bad = [];
      const API = new Set(["provide", "uses", "verify", "providedBy", "usedBy"]);
      for (const [id, rel] of Object.entries(files)) {
        const src = read0(rel);
        const u = src.match(new RegExp('simide05\\.uses\\("' + id + '", \\[([^\\]]*)\\]'));
        const p = src.match(new RegExp('simide05\\.provide\\("' + id + '", \\{([\\s\\S]*?)\\}\\);'));
        if (!u || !p) {
          bad.push(id + ": missing uses/provide");
          continue;
        }
        uses[id] = [...u[1].matchAll(/"([\w$]+)"/g)].map((m) => m[1]);
        prov[id] = [
          ...p[1]
            .replace(/\/\/[^\n]*/g, "")
            .replace(/\([^)]*\)\s*=>\s*\{[^}]*\}/g, "")
            .matchAll(/(?:^|[,{\s])([A-Za-z_$][\w$]*)\s*(?=[,:}]|$)/g),
        ].map((m) => m[1]);
        for (const m of src.matchAll(/simide05\.([A-Za-z_$][\w$]*)/g))
          if (!API.has(m[1]) && !uses[id].includes(m[1]) && !prov[id].includes(m[1])) bad.push(id + " reads undeclared simide05." + m[1]);
        for (const m of src.matchAll(/const \{([^}]*)\} = simide05;/g))
          m[1]
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .forEach((n) => {
              if (!uses[id].includes(n)) bad.push(id + " destructures undeclared " + n);
            });
      }
      for (const [id, list] of Object.entries(uses))
        for (const n of list)
          if (!Object.entries(prov).some(([o, pl]) => o !== id && pl.includes(n)))
            bad.push(id + " uses " + n + " but no other part provides it");
      return bad.length ? bad.join("; ") : true;
    },
  );
  check(
    "S5.19",
    "part renderer table (P144 MOD-5, P146 MOD-8): buildPartVisualInner has no per-part if-chain left; every SIMIDE_PART_RENDERERS entry has a unique order and key and a known family; which part goes to which renderer is data in SIMIDE_PART_KEY_RULES (only the view entries keep their own match) — tests_js/test_part_renderer_keys.js passes",
    () => {
      const files = ["src/03b3_part_visual_builder.js", "src/03b5_part_renderers_boards_io.js", "src/03b6_part_renderers_power_panels.js"];
      const fams = new Set(["view", "mcu", "sensor", "input", "display", "output", "passive", "actuator", "power", "interface", "panel"]);
      const entries = files.flatMap((f) =>
        [...read0(f).matchAll(/\{ order: (\d+), key: "([^"]+)", family: "([^"]+)",/g)].map((m) => ({
          order: +m[1],
          key: m[2],
          family: m[3],
          f,
        })),
      );
      const bad = [];
      const body = read0(files[0]).split("function buildPartVisualInner(")[1] || "";
      if (/\n      if \(part\./.test(body)) bad.push("buildPartVisualInner still has a per-part if branch");
      if (entries.length < 20) bad.push("only " + entries.length + " table entries");
      const dup = (k) => entries.map((e) => e[k]).filter((v, i, a) => a.indexOf(v) !== i);
      if (dup("order").length) bad.push("duplicate order " + dup("order").join(","));
      if (dup("key").length) bad.push("duplicate key " + dup("key").join(","));
      entries.filter((e) => !fams.has(e.family)).forEach((e) => bad.push(e.key + " has unknown family " + e.family));
      const allSrc = files.map(read0).join("\n");
      [...allSrc.matchAll(/\{ order: \d+, key: "([^"]+)", family: "([^"]+)",\n {8}match:/g)]
        .filter((m) => m[2] !== "view")
        .forEach((m) => bad.push(m[1] + " has its own match() (put the rule in SIMIDE_PART_KEY_RULES)"));
      if (!/window\.SIMIDE_PART_KEY_RULES = (?:simideBind__\("SIMIDE_PART_KEY_RULES", )?\{/.test(read0(files[0])))
        bad.push("SIMIDE_PART_KEY_RULES missing");
      try {
        require("child_process").execFileSync(process.execPath, [path.join(ROOT, "tests_js/test_part_renderer_keys.js")], {
          stdio: "pipe",
        });
      } catch (e) {
        bad.push(
          "tests_js/test_part_renderer_keys.js: " +
            String(e.stderr || e.message)
              .split("\n")
              .find((l) => /Error|assert/i.test(l)),
        );
      }
      return bad.length ? bad.join("; ") : true;
    },
  );
  check(
    "S5.20",
    "bridge parts are real Python modules (P144 MOD-7): simide_bridge.py imports bridge_parts/* (no exec loader), every bNN.<name> a part uses has an explicit `from bridge_parts import … as bNN`, and parts never use their own file as the bridge file",
    () => {
      const entry = read0("simide_bridge.py"),
        bad = [];
      if (/exec\(compile\(/.test(entry)) bad.push("simide_bridge.py still exec()s the parts");
      if (!/importlib\.import_module\("bridge_parts\." \+/.test(entry)) bad.push("simide_bridge.py does not import bridge_parts modules");
      for (const rel of BRIDGE_PARTS()) {
        if (rel.endsWith("__init__.py")) continue;
        const src = read0(rel),
          own = path.basename(rel).slice(0, 3);
        const imported = new Set([...src.matchAll(/^from bridge_parts import \w+ as (b\d\d)\b/gm)].map((m) => m[1]));
        const used = new Set(
          [...src.replace(/#[^\n]*/g, "").matchAll(/(?<![\w.])(b\d\d)\.[A-Za-z_]/g)].map((m) => m[1]).filter((x) => x !== own),
        );
        const miss = [...used].filter((x) => !imported.has(x));
        if (miss.length) bad.push(rel + " uses " + miss.join(",") + " without import");
        if (own !== "b00" && /\babspath\(__file__\)/.test(src)) bad.push(rel + " uses its own __file__ (use b00.SIMIDE_BRIDGE_FILE)");
      }
      return bad.length ? bad.join("; ") : true;
    },
  );
  check(
    "S5.25",
    "test-coverage ratchet (P154 CLEAN-9): line and branch coverage of the pure core src/modules/*.mjs (V8 block coverage while tests_js run) and of bridge_parts/ + tools/ (coverage.py --branch while tests/ run) never drop below tools/coverage_baseline.json; a new pure-core module needs >= 80 % branch coverage (tools/coverage.js)",
    () => {
      const r = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools/coverage.js")], {
        cwd: ROOT,
        encoding: "utf8",
        timeout: 900000,
      });
      const out = (String(r.stdout || "") + String(r.stderr || "")).trim();
      if (r.status === 0) return { status: "PASS", details: out.split("\n")[0] };
      if (r.status === 2) return { status: "WARN", details: out };
      return out.split("\n").slice(0, 12).join(" | ");
    },
  );
  check(
    "S5.26",
    "format ratchet (P161 FND-4): every path in tools/format_paths.json is formatted (Prettier for JS/YAML, ruff format for Python); the list only grows (tools/format.js)",
    () => {
      const r = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools/format.js")], { cwd: ROOT, encoding: "utf8" });
      const out = (String(r.stdout || "") + String(r.stderr || "")).trim();
      if (r.status === 0) return { status: "PASS", details: out };
      if (r.status === 2) return { status: "WARN", details: out };
      return out.split("\n").slice(0, 12).join(" | ");
    },
  );
  check(
    "S5.27",
    "secret scan (P161 FND-1/FND-10): no tracked file holds a real-looking credential (bot tokens, API keys, private keys); real config stays gitignored (tools/secret_scan.py)",
    () => {
      if (!exists(".git")) return { status: "SKIP", details: "not a git checkout" };
      const r = require("child_process").spawnSync("python3", ["-B", path.join(ROOT, "tools/secret_scan.py")], {
        cwd: ROOT,
        encoding: "utf8",
      });
      const out = (String(r.stdout || "") + String(r.stderr || "")).trim();
      return r.status === 0 ? true : out.split("\n").slice(0, 12).join(" | ");
    },
  );
  check(
    "S5.28",
    "bundle size budget (FND-8): simide_studio.html stays at or under bundleMaxBytes in tools/perf_baseline.json (raising it is a deliberate, reviewed change)",
    () => {
      if (!fs.existsSync(PERF_BASELINE)) return "tools/perf_baseline.json missing";
      const max = Number(JSON.parse(fs.readFileSync(PERF_BASELINE, "utf8")).bundleMaxBytes);
      const size = fs.statSync(path.join(ROOT, "simide_studio.html")).size;
      const pct = ((size / max) * 100).toFixed(1);
      return size <= max ? { status: "PASS", details: `${size} of ${max} bytes (${pct}%)` } : `${size} bytes > budget ${max}`;
    },
  );
  check(
    "S5.22",
    "type check (P147 CLEAN-2): TypeScript checks src/*.js as plain JS (checkJs) with the core shapes in types/simide_types.d.ts; no unknown names, and errors per file never rise above tools/typecheck_baseline.json (tools/typecheck.js)",
    () => {
      const r = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools/typecheck.js")], {
        cwd: ROOT,
        encoding: "utf8",
      });
      const out = String(r.stdout || "") + String(r.stderr || "");
      if (r.status === 0) return true;
      if (r.status === 2) return { status: "WARN", details: out.trim() };
      return out.trim().split("\n").slice(0, 12).join(" | ");
    },
  );
  check(
    "S5.23",
    "ES modules (CLEAN-4 / FND-A2 M3): src/00b_esm_core.js imports every src/modules/*.mjs and loads right after src/00 (esbuild bundles them, no committed linker output), and every module's SIMIDE_GLOBALS is published exactly once by a legacy file via simideEsmPublish(name)",
    () => {
      if (exists("src/00b_esm_modules.gen.js"))
        return "src/00b_esm_modules.gen.js is back — the app bundles src/modules with esbuild (ADR-0002)";
      const order = htmlModules()
        .map((m) => m.rel)
        .filter((r) => r.endsWith(".js"));
      if (order[0] !== "src/00_simide_core_utils.js" || order[1] !== "src/00b_esm_core.js")
        return "src/00b_esm_core.js must be the second module, right after src/00";
      const core = read("src/00b_esm_core.js");
      const bad = [];
      const mods = fs
        .readdirSync(path.join(ROOT, "src/modules"))
        .filter((f) => f.endsWith(".mjs"))
        .map((f) => f.slice(0, -4));
      mods
        .filter((m) => !core.includes(`from "./modules/${m}.mjs"`))
        .forEach((m) => bad.push(`${m}.mjs not imported by src/00b_esm_core.js`));
      const calls = order.flatMap((f) => [...read0(f).matchAll(/simideEsmPublish\("([\w]+)"\)/g)].map((m) => m[1]));
      for (const m of mods) {
        const n = calls.filter((c) => c === m).length;
        if (/export const SIMIDE_GLOBALS/.test(read0("src/modules/" + m + ".mjs")) && n !== 1) bad.push(`${m}: published ${n}×`);
      }
      calls.filter((c) => !mods.includes(c)).forEach((c) => bad.push(`unknown module ${c}`));
      return bad.length ? bad.join("; ") : true;
    },
  );
  check(
    "S5.24",
    "QA text-pin ratchet (P148 CLEAN-5): source-text pins in these static checks (needles looked up in source files) never rise above tools/qa_text_pins_baseline.json — new checks are behaviour tests (tests/, tests_js/, qa/ R…) (tools/qa_text_pins.js)",
    () => {
      const r = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools/qa_text_pins.js")], {
        cwd: ROOT,
        encoding: "utf8",
      });
      return r.status === 0 ? true : String(r.stdout || r.stderr || "").trim();
    },
  );
  check(
    "S5.21",
    "lint gate (P147 CLEAN-1): ESLint over src/*.js (one shared global scope) and ruff (pyflakes rules) over the bridge, tools and tests find nothing beyond tools/lint_baseline.json — fix new findings, never raise the baseline (tools/lint.js; tools via python3 tools/setup_devtools.py)",
    () => {
      const r = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools/lint.js")], { cwd: ROOT, encoding: "utf8" });
      const out = String(r.stdout || "") + String(r.stderr || "");
      if (r.status === 0) return true;
      if (r.status === 2) return { status: "WARN", details: out.trim() };
      return out.trim().split("\n").slice(0, 12).join(" | ");
    },
  );
  check(
    "S5.17",
    "source size budget (P140): every src/ module and bridge part ≤ 300 KB; grandfathered large files stay under their cap",
    () => {
      const files = fs
        .readdirSync(path.join(ROOT, "src"))
        .filter((f) => /\.(js|css)$/.test(f))
        .map((f) => "src/" + f)
        .concat(
          exists("bridge_parts")
            ? fs
                .readdirSync(path.join(ROOT, "bridge_parts"))
                .filter((f) => f.endsWith(".py"))
                .map((f) => "bridge_parts/" + f)
            : [],
        )
        .concat(["simide_bridge.py", "simide_desktop.py"]);
      const over = files
        .filter(exists)
        .map((f) => [f, fs.statSync(path.join(ROOT, f)).size])
        .filter(([f, n]) => n > (SIZE_CAPS[f] || SIZE_BUDGET));
      return over.length
        ? over
            .map(
              ([f, n]) =>
                `${f} ${Math.round(n / 1024)} KB > ${Math.round((SIZE_CAPS[f] || SIZE_BUDGET) / 1024)} KB — put new code in a new module`,
            )
            .join("; ")
        : true;
    },
  );
  check("S5.8", "context log Chapter 1 (map) and Chapter 3 (ownership) name every loaded src module, tools/ and the protocol files", () => {
    if (!exists("docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md")) return "docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md missing";
    const log = read("docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md");
    const sec = (start, end) => {
      const a = log.indexOf(start);
      if (a < 0) return null;
      const b = end ? log.indexOf(end, a + start.length) : -1;
      return log.slice(a, b < 0 ? undefined : b);
    };
    const bab1 = sec("## 1. ", "## 2. "),
      bab3 = sec("## 3. ", null);
    if (!bab1 || !bab3) return "Chapter 1 ('## 1. …') or Chapter 3 ('## 3. …') not found";
    const need = mods
      .map((m) => path.basename(m.rel))
      .concat(["tools/build_code_index.js", "CLAUDE.md", "AGENTS.md", "SIMIDE_WORK_CHECKPOINT.md"]);
    const problems = [];
    [
      ["Chapter 1", bab1],
      ["Chapter 3", bab3],
    ].forEach(([name, txt]) => {
      const miss = need.filter((n) => !txt.includes(n));
      if (miss.length) problems.push(`${name} misses ${miss.join(", ")}`);
    });
    return problems.length ? problems.join("; ") : true;
  });

  check("S5.4", "docs/CODE_INDEX.md is current (node tools/build_code_index.js)", () => {
    if (!exists("tools/build_code_index.js")) return "tools/build_code_index.js missing";
    if (!exists("docs/CODE_INDEX.md")) return "docs/CODE_INDEX.md missing — run: node tools/build_code_index.js";
    const { build } = require(path.join(ROOT, "tools", "build_code_index.js"));
    return build() === read("docs/CODE_INDEX.md") ? true : "stale — run: node tools/build_code_index.js";
  });
  check(
    "S5.10",
    "SIMIDE_ROADMAP_RESUME.html (people's view of the roadmap) matches SIMIDE_ROADMAP_RESUME.md — python3 tools/build_roadmap_html.py (P95)",
    () => {
      if (!exists("tools/build_roadmap_html.py")) return "tools/build_roadmap_html.py missing";
      if (!exists("SIMIDE_ROADMAP_RESUME.html")) return "SIMIDE_ROADMAP_RESUME.html missing — run: python3 tools/build_roadmap_html.py";
      const want = crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(ROOT, "SIMIDE_ROADMAP_RESUME.md")))
        .digest("hex");
      const m = read("SIMIDE_ROADMAP_RESUME.html")
        .slice(0, 4096)
        .match(/name="simide-source-sha256" content="([0-9a-f]{64})"/);
      return m && m[1] === want ? true : "stale — run: python3 tools/build_roadmap_html.py";
    },
  );
  check(
    "S5.11",
    "AI search ignore lists exist and are identical (.ignore = .cursorignore = .geminiignore) and skip the archive + generated bundle (P100)",
    () => {
      const names = [".ignore", ".cursorignore", ".geminiignore"];
      const miss = names.filter((n) => !exists(n));
      if (miss.length) return "missing: " + miss.join(", ");
      const body = read(".ignore");
      if (names.some((n) => read(n) !== body)) return "ignore files differ — keep the three in sync";
      const need = ["logs_sim_archive/", "simide_studio.html", "__pycache__/"].filter((x) => !body.split(/\r?\n/).includes(x));
      return need.length ? "not ignored: " + need.join(", ") : true;
    },
  );
  check(
    "S5.6",
    "resume protocol lives in AGENTS.md (the single rule source, FND-15), CLAUDE.md imports it + work checkpoint exists",
    () => {
      const need = {
        "CLAUDE.md": /^@AGENTS\.md$/m,
        "AGENTS.md": /RESUME PROTOCOL/,
        "docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md": /RESUME PROTOCOL/,
        ".claude/skills/simide-engineering-guardrails/SKILL.md": /AGENTS\.md/,
        "SIMIDE_WORK_CHECKPOINT.md": /## In progress[\s\S]*## History/,
      };
      const bad = Object.keys(need).filter((f) => !exists(f) || !need[f].test(read(f)));
      return bad.length ? `missing or without the resume protocol: ${bad.join(", ")}` : true;
    },
  );
  check(
    "S5.36",
    "short checkpoint (P185): History in SIMIDE_WORK_CHECKPOINT.md keeps at most 5 entries and nothing after it; older entries live in docs/CHECKPOINT_HISTORY.md (resume reads only the checkpoint top)",
    () => {
      const ck = read("SIMIDE_WORK_CHECKPOINT.md");
      const i = ck.indexOf("\n## History");
      if (i < 0) return "section '## History' missing";
      const tail = ck
        .slice(i + 1)
        .split("\n")
        .slice(1);
      const entries = tail.filter((l) => l.startsWith("- ")).length;
      const extra = tail.filter((l) => l.startsWith("## "));
      if (entries > 5) return `${entries} History entries — keep the 5 newest, move the rest to the top of docs/CHECKPOINT_HISTORY.md`;
      if (extra.length) return "sections after History belong in docs/CHECKPOINT_HISTORY.md: " + extra.join(" | ");
      return exists("docs/CHECKPOINT_HISTORY.md") ? true : "docs/CHECKPOINT_HISTORY.md missing";
    },
  );
  check(
    "S5.30",
    "Drive sync PENDING (P165): the checkpoint has a '## Drive sync PENDING' section between 'In progress' and 'History'; every entry is '- `<base>..<head>` …' so the next Mac session can run tools/sync_drive.py from it",
    () => {
      const ck = read("SIMIDE_WORK_CHECKPOINT.md");
      const m = /## In progress[\s\S]*\n## Drive sync PENDING\n([\s\S]*?)\n## History/.exec(ck);
      if (!m) return "section '## Drive sync PENDING' missing (between In progress and History)";
      const bad = m[1].split("\n").filter((l) => l.startsWith("- ") && !/^- `[0-9a-f]{7,40}\.\.[0-9a-f]{7,40}`/.test(l));
      return bad.length ? "entries need '- `<base>..<head>` <date> <task>': " + bad.join(" | ") : true;
    },
  );
  check(
    "S5.31",
    "licensing (FND-11): LICENSE + NOTICE exist, every MIT path keeps its LICENSE, every assets/vendor package is named in NOTICE, and MIT core modules import only each other (docs/LICENSING.md)",
    () => {
      const miss = ["LICENSE", "NOTICE", "LICENSES/MIT.txt", "assets/hostsim/LICENSE", "src/modules/LICENSE"].filter((f) => !exists(f));
      if (miss.length) return "missing: " + miss.join(", ");
      const notice = read("NOTICE");
      const vend = fs.readdirSync(path.join(ROOT, "assets/vendor")).filter((d) => exists("assets/vendor/" + d + "/VENDOR.json"));
      const unnamed = vend.filter((d) => !notice.includes(JSON.parse(read("assets/vendor/" + d + "/VENDOR.json")).name));
      if (unnamed.length) return "vendor packages missing from NOTICE: " + unnamed.join(", ");
      const leaks = fs
        .readdirSync(path.join(ROOT, "src/modules"))
        .filter((f) => f.endsWith(".mjs"))
        .filter((f) => [...read("src/modules/" + f).matchAll(/^\s*import[^"']*["']([^"']+)["']/gm)].some((m) => !m[1].startsWith("./")));
      return leaks.length ? "MIT modules import outside src/modules: " + leaks.join(", ") : true;
    },
  );
  check(
    "S5.32",
    "doc order (P173): roadmap history Rev numbers strictly descend, and an empty checkpoint 'In progress' names the latest request",
    () => {
      const revs = [...read("SIMIDE_ROADMAP_RESUME.md").matchAll(/^\* \*\*[^*]*\(Rev (\d+)\)\*\*/gm)].map((m) => +m[1]);
      const bad = revs.filter((r, i) => i > 0 && r >= revs[i - 1]);
      if (bad.length) return "roadmap history out of order at Rev " + bad.join(", ");
      const ip = /## In progress\n+([^\n]*)/.exec(read("SIMIDE_WORK_CHECKPOINT.md"));
      const nums = [...read("docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md").matchAll(/^### Request (\d+)/gm)].map((m) => +m[1]);
      const last = Math.max(...nums);
      const done = ip && /^\(none — P(\d+) DONE/.exec(ip[1]);
      return done && +done[1] !== last ? `checkpoint 'In progress' says P${done[1]} DONE, context log reaches Request ${last}` : true;
    },
  );
  check(
    "S5.33",
    "window coupling ratchet (FND-A2 M2): reads of project names through window.X per src module never rise above tools/window_coupling_baseline.json — use an import (tools/window_coupling.js)",
    () => {
      const r = run(process.execPath, ["tools/window_coupling.js"]);
      return r.status === 0 ? true : String(r.stdout || r.stderr).trim();
    },
  );
  check(
    "S5.34",
    "diagram.json schema gate (FND-A4, ADR-0004): JS migration owner = bridge guard, an old-version fixture per schema version, and no root-key change without a schema bump (tools/diagram_schema.js)",
    () => {
      const r = run(process.execPath, ["tools/diagram_schema.js"]);
      return r.status === 0 ? true : String(r.stdout || r.stderr).trim();
    },
  );
  check(
    "S5.35",
    "search hygiene (P185): no searchable text line over 10,000 chars — a search hit prints the whole line; data with long lines lives in files listed in .ignore (tools/long_lines.js)",
    () => {
      const r = run(process.execPath, ["tools/long_lines.js"]);
      if (r.status === 2) return { status: "SKIP", details: String(r.stdout).trim() };
      return r.status === 0 ? true : String(r.stdout || r.stderr).trim();
    },
  );
  check("S5.9", "roadmap resume protocol: SIMIDE_ROADMAP_RESUME.md exists and is referenced by every agent entry point", () => {
    if (!exists("SIMIDE_ROADMAP_RESUME.md")) return "SIMIDE_ROADMAP_RESUME.md missing";
    const rm = read("SIMIDE_ROADMAP_RESUME.md");
    const missingSec = ["ROADMAP RESUME PROTOCOL", "## 1. Active Baseline", "## 2. List of Plans", "PENDING APPROVAL"].filter(
      (s) => !rm.includes(s),
    );
    if (missingSec.length) return `SIMIDE_ROADMAP_RESUME.md misses: ${missingSec.join(", ")}`;
    const refs = [
      "README.md",
      "AGENTS.md",
      "docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md",
      ".claude/skills/simide-engineering-guardrails/SKILL.md",
    ].filter((f) => !exists(f) || !read(f).includes("SIMIDE_ROADMAP_RESUME.md"));
    const ptr = AGENT_POINTERS.filter((f) => !exists(f) || !read(f).includes("AGENTS.md"));
    if (ptr.length) return `entry point does not point to AGENTS.md: ${ptr.join(", ")}`;
    return refs.length ? `missing SIMIDE_ROADMAP_RESUME.md reference in: ${refs.join(", ")}` : true;
  });
  check("S5.5", "docs/CODE_MAP.md only names symbols that exist in the code", () => {
    if (!exists("docs/CODE_MAP.md")) return "docs/CODE_MAP.md missing";
    const corpus = mods
      .map((m) => read(m.rel))
      .concat(
        [
          "simide_bridge.py",
          "simide_desktop.py",
          "build_simide_bundle.py",
          "run_full_simide_qa.js",
          "qa/simide_runtime_suites.js",
          "tools/build_code_index.js",
          ...fs
            .readdirSync(path.join(ROOT, "src/modules"))
            .filter((f) => f.endsWith(".mjs"))
            .map((f) => "src/modules/" + f),
        ]
          .filter(exists)
          .map(read),
      )
      .join("\n");
    const tokens = new Set();
    for (const m of read("docs/CODE_MAP.md").matchAll(/`([^`\n]+)`/g)) {
      m[1].split(/[\s,/()]+/).forEach((t) => {
        const name = t.replace(/^window\./, "").replace(/\(.*$/, "");
        if (/^[A-Za-z_$][\w$]{5,}$/.test(name) && (/[a-z][A-Z]/.test(name) || /^[A-Z][A-Z0-9_]{5,}$/.test(name))) tokens.add(name);
      });
    }
    const missing = [...tokens].filter((t) => !new RegExp(`\\b${t.replace(/\$/g, "\\$")}\\b`).test(corpus));
    return missing.length ? `named in CODE_MAP.md but not found in code: ${missing.join(", ")}` : true;
  });
  check("S5.12", "docs/CODE_MAP.md §4 covers every loaded src module and onboarding enforces CODE_MAP + CODE_INDEX lookup", () => {
    if (!exists("docs/CODE_MAP.md")) return "docs/CODE_MAP.md missing";
    const cm = read("docs/CODE_MAP.md");
    const s4Idx = cm.indexOf("## 4.");
    const s5Idx = cm.indexOf("## 5.");
    const sec4 = s4Idx >= 0 && s5Idx > s4Idx ? cm.slice(s4Idx, s5Idx) : cm;
    const missingMods = mods
      .filter((m) => m.rel.startsWith("src/") && m.rel.endsWith(".js"))
      .map((m) => m.rel.slice(0, m.rel.indexOf("_")))
      .filter((prefix) => !new RegExp(`\\b${prefix.replace(/\//g, "\\/")}\\b`).test(sec4));
    if (missingMods.length) return `src modules missing from CODE_MAP.md §4: ${missingMods.join(", ")}`;
    const refs = ["AGENTS.md", "docs/WORKING_METHOD.md"]
      .filter((f) => !exists(f) || !read(f).includes("CODE_MAP.md") || !read(f).includes("CODE_INDEX.md"))
      .concat(AGENT_POINTERS.filter((f) => !exists(f) || !read(f).includes("AGENTS.md")));
    return refs.length ? `missing CODE_MAP.md / CODE_INDEX.md rule in: ${refs.join(", ")}` : true;
  });
  // P116: rollback guard — an old snapshot is consistent with itself, so the checks above cannot see it.
  check(
    "S5.13",
    "rollback guard: the folder (or a file) has not gone back to an older release than this computer last recorded (tools/release_manifest.py, P116)",
    () => {
      if (!exists("tools/release_manifest.py")) return "tools/release_manifest.py missing";
      const r = run(PY, ["tools/release_manifest.py", "--check"], {
        env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }),
      });
      const out = String(r.stdout || "").trim();
      if (r.status !== 0) return out || String(r.stderr || "").trim() || "release_manifest.py failed";
      return /^SKIP/.test(out) ? { status: "SKIP", details: out } : true;
    },
  );
  // P117: shared agent skills — valid, indexed, zipped, and announced to every agent entry point.
  check(
    "S5.14",
    "shared skills: Skills/*/SKILL.md valid, Skills/README.md index and SimIDE_Skills_Bundle.zip current, rule in AGENTS.md, which CLAUDE/GEMINI point to (P117, FND-15)",
    () => {
      if (!exists("tools/build_skills_bundle.py")) return "tools/build_skills_bundle.py missing";
      const r = run(PY, ["tools/build_skills_bundle.py", "--check"], {
        env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }),
      });
      if (r.status !== 0) return String(r.stdout || r.stderr || "").trim();
      const miss = (read("AGENTS.md").includes("Skills/README.md") ? [] : ["AGENTS.md"]).concat(
        AGENT_POINTERS.filter((f) => !exists(f) || !read(f).includes("AGENTS.md")),
      );
      return miss.length ? `shared-skills rule missing in: ${miss.join(", ")}` : true;
    },
  );
  check(
    "S5.37",
    "one source of agent rules (FND-15): CLAUDE.md / GEMINI.md are short pointers to AGENTS.md, the guardrails skill holds no protocol copy or history list, and the Tier-1 sizes stated in AGENTS.md match the files (±30 %)",
    () => singleRuleSourceProblems().join("; ") || true,
  );
}

// ---------------------------------------------------------------------------------------------
// 2. UNIT + BACKEND SUITES
// ---------------------------------------------------------------------------------------------
const AGENT_POINTERS = ["CLAUDE.md", "GEMINI.md"];
const GUARD_SKILL = ".claude/skills/simide-engineering-guardrails/SKILL.md";

function singleRuleSourceProblems() {
  const out = [];
  for (const f of AGENT_POINTERS) {
    const t = exists(f) ? read(f) : "";
    if (!t.includes("AGENTS.md")) out.push(`${f} must point to AGENTS.md`);
    if (t.length > 1500 || /RESUME PROTOCOL|## \d/.test(t)) out.push(`${f} holds rules — move them to AGENTS.md`);
  }
  if (!/^@AGENTS\.md$/m.test(exists("CLAUDE.md") ? read("CLAUDE.md") : ""))
    out.push("CLAUDE.md must import AGENTS.md with a line '@AGENTS.md'");
  const g = read(GUARD_SKILL);
  if (/RESUME PROTOCOL|Anti-regression list|^- P\d/m.test(g))
    out.push("guardrails skill repeats a protocol or the history list (history → docs/ANTI_REGRESSION_HISTORY.md)");
  const tier1 = /### Tier 1[\s\S]*?\n### /.exec(read("AGENTS.md"));
  for (const m of (tier1 ? tier1[0] : "").matchAll(/\*\*`([^`]+)`\*\* \(~(\d+) KB/g)) {
    const kb = exists(m[1]) ? fs.statSync(path.join(ROOT, m[1])).size / 1024 : -1;
    if (kb < 0 || Math.abs(kb - +m[2]) > Math.max(2, kb * 0.3))
      out.push(`AGENTS.md says ${m[1]} ~${m[2]} KB, file is ${Math.round(kb)} KB`);
  }
  if (!exists("docs/ANTI_REGRESSION_HISTORY.md")) out.push("docs/ANTI_REGRESSION_HISTORY.md missing");
  return out;
}

function unitSuites() {
  say("\n[U] Unit & backend tests");
  check("U1.1", "src/00 core helpers (escape, safe path, SVG id scoping, bridge URL)", () => {
    const vm = require("vm");
    const sandbox = { location: { href: "http://127.0.0.1:5055/", port: "5055" }, URL, Headers, Map, Set, console };
    sandbox.window = sandbox;
    sandbox.addEventListener = () => {};
    sandbox.simState = undefined; // FND-A2: src/00 imports simState from src/02, not loaded here
    vm.createContext(sandbox);
    vm.runInContext(require("./tests_js/esm_source.js").esmScript(read("src/00_simide_core_utils.js")), sandbox);
    const w = sandbox;
    const errs = [];
    if (w.simideEscapeHtml(`<a href="x">'&`) !== "&lt;a href=&quot;x&quot;&gt;&#39;&amp;") errs.push("escapeHtml");
    if (w.simideSafeRelPath("a/../b") !== "" || w.simideSafeRelPath("C:/x") !== "" || w.simideSafeRelPath("./a//b") !== "a/b")
      errs.push("safeRelPath");
    const s = w.simideScopeSvgIds(`<g><linearGradient id="g"/><rect fill="url(#g)"/><use href="#g"/></g>`, "p1");
    if (!/id="p1__g"/.test(s) || !/url\(#p1__g\)/.test(s) || !/href="#p1__g"/.test(s)) errs.push("scopeSvgIds");
    if (!w.simideIsBridgeUrl("http://localhost:5055/sim/x") || w.simideIsBridgeUrl("https://example.com/sim")) errs.push("isBridgeUrl");
    return errs.length ? errs.join(", ") : true;
  });
  if (exists("tests_js")) {
    for (const f of fs
      .readdirSync(path.join(ROOT, "tests_js"))
      .filter((x) => x.endsWith(".js"))
      .sort()) {
      check("U2", `tests_js/${f}`, () => {
        const r = run(process.execPath, [path.join("tests_js", f)]);
        return r.status === 0 ? true : ((r.stdout || "") + (r.stderr || "")).trim().split("\n").slice(-6).join(" | ");
      });
    }
  } else record("U2", "tests_js/ (firmware pin-usage tests)", "FAIL", "tests_js/ folder missing");
  check("U3", "bridge unittest suite (python3 -m unittest discover -s tests)", () => {
    if (!exists("tests")) return "tests/ folder missing";
    const r = run(PY, ["-m", "unittest", "discover", "-s", "tests"], {
      env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }),
      timeout: 600000,
    });
    const tail = ((r.stderr || "") + (r.stdout || "")).trim().split("\n").slice(-3).join(" | ");
    return r.status === 0 ? { status: "PASS", details: tail } : tail;
  });
}

// ---------------------------------------------------------------------------------------------
// 3. RUNTIME (BROWSER) SUITES
// ---------------------------------------------------------------------------------------------
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function copyProject(dst) {
  const skip = new Set([
    ".git",
    "node_modules",
    "logs_sim_archive",
    "vendor_packages",
    "exports_pdf",
    "SimIDE.app",
    "__pycache__",
    ".simide_trash",
  ]);
  const skipRel = new Set([
    "logs_sim/Archive_Before_Patch_v2",
    "server_workspace/.simide",
    "projects/logs_sim/Archive_Before_Patch_v2",
    "projects/server_workspace/.simide",
  ]);
  const walk = (rel) => {
    const abs = path.join(ROOT, rel);
    fs.mkdirSync(path.join(dst, rel), { recursive: true });
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? rel + "/" + ent.name : ent.name;
      if (skip.has(ent.name) || skipRel.has(r) || /\.(dmg|zip|pkg|exe)$/i.test(ent.name) || ent.name === ".DS_Store") continue;
      if (ent.isDirectory()) walk(r);
      else if (ent.isFile()) fs.copyFileSync(path.join(ROOT, r), path.join(dst, r));
    }
  };
  walk("");
}

// P169: remove temp project copies / browser profiles left by runs that were killed before cleanup (older than 1 h,
// so a QA run in parallel is never touched).
function purgeStaleQaTemp(maxAgeMs = 3600 * 1000) {
  const now = Date.now();
  let n = 0;
  for (const name of fs.readdirSync(os.tmpdir())) {
    if (!/^simide_qa_(profile_)?[A-Za-z0-9]{6}$/.test(name)) continue;
    const p = path.join(os.tmpdir(), name);
    try {
      if (now - fs.statSync(p).mtimeMs > maxAgeMs) {
        fs.rmSync(p, { recursive: true, force: true });
        n++;
      }
    } catch (e) {}
  }
  if (n) say(`  ${C.d}removed ${n} stale QA temp folder(s) from earlier interrupted runs${C.x}`);
  return n;
}

function findChromium() {
  if (ARGS.browser && ARGS.browser !== "auto" && ARGS.browser !== "open") return fs.existsSync(ARGS.browser) ? ARGS.browser : null;
  if (process.env.SIMIDE_QA_BROWSER && fs.existsSync(process.env.SIMIDE_QA_BROWSER)) return process.env.SIMIDE_QA_BROWSER;
  const cands =
    process.platform === "darwin"
      ? [
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
          "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
          "/Applications/Chromium.app/Contents/MacOS/Chromium",
          path.join(os.homedir(), "Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        ].concat(playwrightChromiums())
      : process.platform === "win32"
        ? [
            "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
            "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
            "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
            "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          ]
        : ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"]
            .map((b) => {
              const r = spawnSync("which", [b], { encoding: "utf8" });
              return r.status === 0 ? r.stdout.trim() : "";
            })
            .concat(playwrightChromiums());
  return cands.find((c) => c && fs.existsSync(c)) || null;
}

// FND-3: Linux machines without Chrome (containers, cloud agents) often carry a Playwright Chromium.
function playwrightChromiums() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    "/opt/pw-browsers",
    path.join(os.homedir(), ".cache/ms-playwright"),
    path.join(os.homedir(), "Library/Caches/ms-playwright"), // macOS (P168)
  ];
  const found = [];
  for (const root of roots.filter(Boolean)) {
    let dirs = [];
    try {
      dirs = fs
        .readdirSync(root)
        .filter((d) => /^chromium-\d+$/.test(d))
        .sort()
        .reverse();
    } catch (e) {
      continue;
    }
    for (const d of dirs)
      for (const sub of [
        "chrome-linux64/chrome",
        "chrome-linux/chrome",
        "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
        "chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      ])
        found.push(path.join(root, d, sub));
  }
  return found;
}

// Flags for the headless browser: Linux containers run as root (no sandbox possible) and have a tiny /dev/shm.
function headlessFlags(profile) {
  const flags = [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${profile}`,
    "--window-size=1680,1050",
  ];
  if (process.platform === "linux") {
    flags.push("--disable-dev-shm-usage");
    if (typeof process.getuid === "function" && process.getuid() === 0) flags.push("--no-sandbox");
  }
  return flags;
}

async function httpJson(url, token, opts) {
  const res = await fetch(url, Object.assign({ headers: { "X-SimIDE-Token": token, "Content-Type": "application/json" } }, opts || {}));
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch (e) {
    return { status: res.status, body: text };
  }
}

let lastRuntimeMetrics = {};

// ---------------------------------------------------------------------------------------------
// FND-17 (`--write-banners [--request=N]`): after a full run whose only failures are the tracker-banner checks,
// write the QA status lines (QA report banner + Result entry, progress status, roadmap §1) from THIS run and
// re-check them. Banners are never typed by hand; a scoped or failing run never writes them.
const BANNER_CHECKS = ["S5.7", "S5.15", "S5.10"];
function writeTrackerBanners(rt, started) {
  const others = results.filter((r) => r.status === "FAIL" && !BANNER_CHECKS.includes(r.id));
  if (rt !== "ran" || ARGS.only || others.length) {
    console.log(`  ${C.y}--write-banners: not written (needs a full run whose only failures are ${BANNER_CHECKS.join("/")})${C.x}`);
    return;
  }
  const kept = results.filter((r) => !BANNER_CHECKS.includes(r.id));
  const count = (st) => kept.filter((r) => r.status === st).length + (st === "PASS" ? BANNER_CHECKS.length : 0);
  const n = { pass: count("PASS"), warn: count("WARN"), skip: count("SKIP") };
  const status = `${n.pass} PASS · 0 FAIL · ${n.warn} WARN · ${n.skip} SKIP`;
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).replace("Sept", "Sep");
  const v = (/\?v=([A-Za-z0-9_.\-]+)/.exec(fs.readFileSync(path.join(ROOT, "simide_studio_modular.html"), "utf8")) || [])[1];
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  const tick = lastRuntimeMetrics.tickMedianMs;
  const roadP = path.join(ROOT, "SIMIDE_ROADMAP_RESUME.md");
  let road = fs.readFileSync(roadP, "utf8");
  const base = /\* \*\*Implementation Baseline:\*\* Request (\d+) \/ Batch (\d+)/.exec(road) || [];
  const request = String(ARGS.request && ARGS.request !== true ? ARGS.request : base[1]);
  const prog = fs.readFileSync(path.join(ROOT, "docs/SIMIDE_TASK_PROGRESS.md"), "utf8");
  const batch = Math.max(...[...prog.matchAll(/^\* \*\*\[DONE\] Batch (\d+)/gm)].map((m) => +m[1]), +base[2] || 0);
  const detail = `(${date}, latest run ${secs} s; median tick ${tick} ms, cache-buster \`${v}\`)`;
  const swap = (file, re, line) => {
    const p = path.join(ROOT, file);
    const txt = fs.readFileSync(p, "utf8");
    if (!re.test(txt)) throw new Error(`${file}: status line not found (${re})`);
    fs.writeFileSync(p, txt.replace(re, line));
  };
  swap(
    "docs/QA_AUDIT_REPORT.md",
    /^> \*\*Latest Audit Status.*$/m,
    `> **Latest Audit Status (${date}, QA Gate v2):** **PASSED — ${status}** ${detail} — details per request are in the "QA Gate v2 Updates" section at the end of the file (latest: Request ${request}). Written by \`node run_full_simide_qa.js --write-banners\` (FND-17); must match \`docs/SIMIDE_TASK_PROGRESS.md\` (QA S5.7).`,
  );
  const repP = path.join(ROOT, "docs/QA_AUDIT_REPORT.md");
  let rep = fs.readFileSync(repP, "utf8");
  const head = `### Request ${request} — QA run (written by --write-banners)`;
  const entry = `${head}\n- **Result**: ${status} (${date}, ${secs} s, \`${v}\`).\n`;
  const at = rep.indexOf(head);
  if (at < 0) rep = rep.replace(/\s*$/, "\n\n" + entry);
  else rep = rep.slice(0, at) + entry + rep.slice(rep.indexOf("\n", rep.indexOf("- **Result**", at)) + 1);
  fs.writeFileSync(repP, rep);
  swap(
    "docs/SIMIDE_TASK_PROGRESS.md",
    /^\* \*\*Runtime QA Status\*\*:.*$/m,
    `* **Runtime QA Status**: **PASSED — ${status}** ${detail} (\`node run_full_simide_qa.js --write-banners\`, FND-17).`,
  );
  road = road
    .replace(/^\* \*\*Last Updated:\*\* .*$/m, `* **Last Updated:** ${date}`)
    .replace(
      /^\* \*\*Implementation Baseline:\*\* .*$/m,
      `* **Implementation Baseline:** Request ${request} / Batch ${batch} (\`?v=${v}\`)`,
    )
    .replace(
      /^\* \*\*QA Gate v2 Status:\*\* .*$/m,
      `* **QA Gate v2 Status:** **${status} — ALL GREEN** (\`node run_full_simide_qa.js --write-banners\` exit 0, verified ${date})`,
    );
  fs.writeFileSync(roadP, road);
  const html = spawnSync(PY, ["-B", path.join(ROOT, "tools/build_roadmap_html.py")], { cwd: ROOT, encoding: "utf8" });
  if (html.status !== 0) console.log(`  ${C.r}build_roadmap_html.py failed: ${html.stderr}${C.x}`);
  // shown in --quiet too: it explains the S5.7/S5.15 FAIL lines printed before the banners were written
  console.log(`  ${C.g}tracker banners written: ${status} (Request ${request}, ?v=${v}) — re-checking ${BANNER_CHECKS.join(", ")}${C.x}`);
  results.splice(0, results.length, ...kept);
  STATIC_FILTER = new Set(BANNER_CHECKS);
  staticSuites();
  STATIC_FILTER = null;
}

// ---------------------------------------------------------------------------------------------
// FND-8 performance check (`--perf`): separate from the main gate. Timing is judged relative to a fixed JS
// workload measured in the same browser (tickRatio, startupRatio), as the median of several rounds, against
// tools/perf_baseline.json. `--perf --update` records the current values (after a deliberate change).
const PERF_BASELINE = path.join(ROOT, "tools", "perf_baseline.json");
function median(values) {
  const s = values.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}
async function perfCheck() {
  console.log("\n[P] Performance check (FND-8)");
  const rounds = Math.max(1, Number(ARGS["perf-rounds"] || 3));
  ARGS.only = "R11.1";
  const samples = [];
  for (let i = 0; i < rounds; i++) {
    lastRuntimeMetrics = {};
    if ((await runtimeSuites()) !== "ran" || !lastRuntimeMetrics.tickRatio) {
      record("P1", "performance round " + (i + 1), "FAIL", "no R11.1 metrics");
      return;
    }
    samples.push(lastRuntimeMetrics);
  }
  const now = {
    tickRatio: median(samples.map((m) => m.tickRatio)),
    startupRatio: median(samples.map((m) => m.startupRatio || 0)),
    tickMedianMs: median(samples.map((m) => m.tickMedianMs)),
    startupMs: median(samples.map((m) => m.startupMs || 0)),
  };
  console.log(`  ${C.d}median of ${rounds} rounds: ${JSON.stringify(now)}${C.x}`);
  const base = fs.existsSync(PERF_BASELINE) ? JSON.parse(fs.readFileSync(PERF_BASELINE, "utf8")) : null;
  if (ARGS.update || !base || !(base.tickRatio > 0) || !(base.startupRatio > 0)) {
    const next = Object.assign({ tolerance: 1.3 }, base || {}, {
      tickRatio: now.tickRatio,
      startupRatio: now.startupRatio,
      recorded: new Date().toISOString().slice(0, 10),
    });
    fs.writeFileSync(PERF_BASELINE, JSON.stringify(next, null, 2) + "\n");
    record("P1", "performance baseline written", "PASS", JSON.stringify(next));
    return;
  }
  const tol = Number(base.tolerance) || 1.3;
  for (const [id, key] of [
    ["P1", "tickRatio"],
    ["P2", "startupRatio"],
  ]) {
    const limit = base[key] * tol;
    const ok = !(now[key] > limit);
    record(id, `${key} ≤ baseline ${base[key]} × ${tol}`, ok ? "PASS" : "FAIL", `now ${now[key]} (limit ${limit.toFixed(2)})`);
  }
}

// P184 (`--docs-only`): a documentation-only change needs no local browser run — CI runs the runtime suites before
// tools/pr_merge.py merges. Guard D1 proves the change really is documentation only (tools/docs_only.js).
function docsOnlyGuard() {
  say("\n[D] Docs-only guard");
  const { changedFiles, docsOnlyVerdict } = require(path.join(ROOT, "tools/docs_only.js"));
  const v = docsOnlyVerdict(changedFiles({ cwd: ROOT }), { cwd: ROOT });
  record("D1", "docs-only guard: every file changed against origin/main is documentation", v.ok ? "PASS" : "FAIL", v.message);
}

/**
 * @param {number} code exit code
 * @param {string} rt runtime result ("ran", "skipped", "docs-only")
 * @returns {string} coloured RESULT label
 */
function resultLabel(code, rt) {
  if (code === 1) return C.r + "FAILED";
  if (code === 2) return C.y + "INCOMPLETE (runtime not run)";
  if (rt === "docs-only") return C.g + "DOCS-ONLY GREEN — runtime suites run in CI (runtime-qa) before the merge";
  if (typeof ARGS.only === "string" && ARGS.only) return C.g + "SCOPED GREEN (" + ARGS.only + ") — not a final gate";
  return C.g + "ALL GREEN";
}

async function runtimeSuites() {
  say("\n[R] Runtime browser suites");
  if (ARGS["docs-only"]) {
    record("R0", "runtime suites", "SKIP", "--docs-only: runtime suites run in CI (runtime-qa) before the merge");
    return "docs-only";
  }
  // P190 `--fail-fast`: a static failure (other than the banner checks --write-banners fixes) stops before the
  // ~2-minute browser suites, so the agent fixes it first instead of waiting for a run that cannot be green.
  const BANNER_IDS = new Set(["S5.7", "S5.15", "S5.10"]);
  const staticFails = results.filter((r) => r.status === "FAIL" && !BANNER_IDS.has(r.id)).map((r) => r.id);
  if (ARGS["fail-fast"] && staticFails.length) {
    record("R0", "runtime suites", "SKIP", "--fail-fast: fix the static failures first (" + staticFails.join(", ") + ")");
    return "skipped";
  }
  if (ARGS["static-only"] || ARGS.browser === "none") {
    record("R0", "runtime suites", "SKIP", "--static-only: runtime suites were NOT run");
    return "skipped";
  }
  purgeStaleQaTemp();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "simide_qa_"));
  const token = crypto.randomBytes(18).toString("hex");
  const runId = crypto.randomBytes(6).toString("hex");
  let bridge = null,
    browser = null,
    profile = null;
  const cleanup = () => {
    try {
      if (browser) browser.kill();
    } catch (e) {}
    try {
      if (bridge) bridge.kill();
    } catch (e) {}
    if (!ARGS["keep-temp"]) {
      try {
        fs.rmSync(tmp, { recursive: true, force: true });
      } catch (e) {}
      try {
        if (profile) fs.rmSync(profile, { recursive: true, force: true });
      } catch (e) {}
    }
  };
  // P169: an interrupted run (Ctrl+C, killed agent, closed terminal) must not leave the temp project copy behind
  const onSignal = (sig) => {
    cleanup();
    process.exit(sig === "SIGINT" ? 130 : 143);
  };
  ["SIGINT", "SIGTERM", "SIGHUP"].forEach((sig) => process.once(sig, onSignal));
  try {
    copyProject(tmp);
    const port = await freePort();
    const env = Object.assign({}, process.env, {
      PYTHONDONTWRITEBYTECODE: "1",
      SIMIDE_USER_CONFIG_DIR: path.join(tmp, ".qa_user_config"),
      SIMIDE_PROJECT_DIR: "",
      PYTHONPATH: [path.join(ROOT, "vendor_packages"), process.env.PYTHONPATH || ""].filter(Boolean).join(path.delimiter),
    });
    const log = fs.openSync(path.join(tmp, "qa_bridge.log"), "w");
    bridge = spawn(PY, ["simide_bridge.py", "--control-port", String(port), "--no-virtual-nodes", "--no-port-cleanup", "--token", token], {
      cwd: tmp,
      env,
      stdio: ["ignore", log, log],
    });
    const base = `http://127.0.0.1:${port}`;
    let healthy = false;
    for (let i = 0; i < 60 && !healthy; i++) {
      await sleep(500);
      try {
        const r = await fetch(base + "/sim/health");
        healthy = r.ok;
      } catch (e) {}
      if (bridge.exitCode !== null) break;
    }
    if (!healthy) {
      record(
        "R0",
        "bridge starts in a temp copy",
        "FAIL",
        fs.readFileSync(path.join(tmp, "qa_bridge.log"), "utf8").split("\n").slice(-8).join(" | "),
      );
      return "failed";
    }
    record("R0", "bridge starts in a temp copy", "PASS", base);

    const url =
      `${base}/?simide_qa=1&qa_run=${runId}` +
      (typeof ARGS.only === "string" && ARGS.only ? `&qa_only=${encodeURIComponent(ARGS.only)}` : "");
    const chromium = ARGS.browser === "open" ? null : findChromium();
    if (ARGS["no-open"]) {
      console.log(`  ${C.y}Open this URL in a browser to run the runtime suites:${C.x}\n  ${url}`);
    } else if (chromium) {
      profile = fs.mkdtempSync(path.join(os.tmpdir(), "simide_qa_profile_"));
      browser = spawn(chromium, headlessFlags(profile).concat([url]), { stdio: "ignore" });
      say(`  ${C.d}headless browser: ${path.basename(chromium)}${C.x}`);
    } else if (process.env.CI) {
      // FND-3: never wait for a person in CI — no headless browser is a clear failure, not a timeout
      record("R0", "headless browser found", "FAIL", "no Chrome/Edge/Chromium found (set SIMIDE_QA_BROWSER or --browser=/path)");
      return "failed";
    } else if (ARGS.browser !== "open") {
      // P169: no silent fallback to the default browser — Safari kept one 127.0.0.1:<random port> website-data
      // folder per run that nothing can clean up. Use a headless Chromium, or opt in with --browser=open.
      record(
        "R0",
        "headless browser found",
        "FAIL",
        "no Chrome/Edge/Chromium found — install one (npx playwright install chromium), set SIMIDE_QA_BROWSER, or opt in with --browser=open (leaves site data in that browser)",
      );
      return "failed";
    } else {
      const opener =
        process.platform === "darwin"
          ? ["open", [url]]
          : process.platform === "win32"
            ? ["cmd", ["/c", "start", "", url]]
            : ["xdg-open", [url]];
      spawn(opener[0], opener[1], { stdio: "ignore", detached: true }).unref();
      console.log(`  ${C.y}No Chrome/Edge found — opened the default browser. Keep the SimIDE QA tab in front until it finishes.${C.x}`);
    }

    const timeoutMs = Number(ARGS.timeout || 240) * 1000;
    const t0 = Date.now();
    let report = null;
    while (Date.now() - t0 < timeoutMs) {
      await sleep(1500);
      try {
        const r = await httpJson(base + "/sim/qa/report", token);
        if (r.status === 200 && r.body && r.body.run_id === runId && r.body.done) {
          report = r.body;
          break;
        }
      } catch (e) {}
    }
    if (!report) {
      record(
        "R0",
        "runtime report received",
        "FAIL",
        `no report within ${timeoutMs / 1000}s (see ${ARGS["keep-temp"] ? tmp : "--keep-temp"})`,
      );
      return "failed";
    }
    for (const s of report.suites || []) record(s.id, s.name, s.status, s.details);
    if (report.metrics) say(`  ${C.d}metrics: ${JSON.stringify(report.metrics)}${C.x}`);
    lastRuntimeMetrics = report.metrics || {};
    return "ran";
  } catch (e) {
    record("R0", "runtime suites", "FAIL", String((e && e.stack) || e));
    return "failed";
  } finally {
    cleanup();
  }
}

// ---------------------------------------------------------------------------------------------
(async () => {
  const started = Date.now();
  say(`SimIDE Full QA — ${new Date().toISOString()} — ${ROOT}`);
  if (ARGS.perf) {
    await perfCheck();
    const failed = results.some((r) => r.status === "FAIL");
    console.log(`\nPERF RESULT: ${failed ? C.r + "FAILED" : C.g + "GREEN"}${C.x} — ${((Date.now() - started) / 1000).toFixed(1)}s`);
    process.exit(failed ? 1 : 0);
  }
  staticSuites();
  unitSuites();
  if (ARGS["docs-only"]) docsOnlyGuard();
  const rt = await runtimeSuites();
  if (ARGS["write-banners"]) writeTrackerBanners(rt, started);
  const fail = results.filter((r) => r.status === "FAIL").length;
  const pass = results.filter((r) => r.status === "PASS").length;
  const warn = results.filter((r) => r.status === "WARN").length;
  const skip = results.filter((r) => r.status === "SKIP").length;
  const code = fail ? 1 : rt === "skipped" ? 2 : 0;
  console.log(
    `\nRESULT: ${pass} PASS · ${fail} FAIL · ${warn} WARN · ${skip} SKIP — ${((Date.now() - started) / 1000).toFixed(1)}s — ${resultLabel(code, rt)}${C.x}`,
  );
  if (ARGS.json)
    fs.writeFileSync(path.resolve(String(ARGS.json)), JSON.stringify({ when: new Date().toISOString(), code, results }, null, 2));
  process.exit(code);
})();
