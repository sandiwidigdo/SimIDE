#!/usr/bin/env node
/*
 * SimIDE — code index generator (tools/build_code_index.js)
 * ========================================================
 * Writes docs/CODE_INDEX.md: for every module SimIDE loads (in load order) plus the bridge, the bundler,
 * the launcher and the QA files, the module header (purpose / globals / dependencies) and a sorted list of
 * symbols with line numbers — functions, classes, window.* exports, CONSTANTS, section banners, markers,
 * bridge routes and HTML section banners.
 *
 * The output is deterministic (no timestamps), so QA can verify it is current:
 *   node tools/build_code_index.js            # (re)write docs/CODE_INDEX.md
 *   node tools/build_code_index.js --check    # exit 1 when docs/CODE_INDEX.md is missing or stale
 *
 * Read docs/CODE_MAP.md first (where to change what), then grep this index for the exact line.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs", "CODE_INDEX.md");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function loadedModules() {
  const html = read("simide_studio_modular.html");
  const re = /<(?:script\s+src|link\s+rel="stylesheet"\s+href)="(src\/[A-Za-z0-9_.\-]+\.(?:js|css))(?:\?v=[^"]*)?"/g;
  const out = [];
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out.concat(require("./module_order.js").moduleOrder(ROOT)); // FND-A2: JS from the import chain
}

// Leading comment block of a JS module (purpose / main globals / depends on), max 16 lines.
function jsHeader(lines) {
  const out = [];
  for (const raw of lines) {
    const l = raw.trim();
    if (!l.startsWith("//")) break;
    const t = l.replace(/^\/\/\s?/, "");
    if (/^[-=]{6,}$/.test(t)) continue;
    out.push(t);
    if (out.length >= 16) break;
  }
  return out;
}

function jsSymbols(lines) {
  const syms = [];
  const seenWin = new Set();
  lines.forEach((raw, i) => {
    const n = i + 1;
    let m;
    if ((m = raw.match(/^( {0,8})(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/))) {
      syms.push({ n, kind: m[1].length <= 4 ? "fn" : "fn·", name: m[2] });
    } else if ((m = raw.match(/^ {0,8}class\s+([A-Za-z_$][\w$]*)/))) {
      syms.push({ n, kind: "class", name: m[1] });
    } else if ((m = raw.match(/^ {0,8}(?:const|let|var)\s+([A-Z][A-Z0-9_]{3,})\s*=/))) {
      syms.push({ n, kind: "const", name: m[1] });
    }
    if ((m = raw.match(/^\s*window\.([A-Za-z_$][\w$]*)\s*=(?!=)/))) {
      if (!seenWin.has(m[1])) {
        seenWin.add(m[1]);
        syms.push({ n, kind: "window", name: "window." + m[1] });
      }
    }
    if ((m = raw.match(/^\s*\/\/\s*(@@[A-Z0-9_]+)/))) syms.push({ n, kind: "marker", name: m[1] });
    // "// ====" banner followed by "// N. TITLE"
    if (/^\s*\/\/\s*={8,}\s*$/.test(raw) && lines[i + 1] && (m = lines[i + 1].match(/^\s*\/\/\s*(\d+[A-Z]?\.\s+.{3,90})$/))) {
      syms.push({ n: n + 1, kind: "section", name: m[1].trim() });
    }
  });
  syms.sort((a, b) => a.n - b.n);
  return syms;
}

function pySymbols(lines) {
  const syms = [];
  const seenRoute = new Set();
  lines.forEach((raw, i) => {
    const n = i + 1;
    let m;
    if ((m = raw.match(/^(\s*)def\s+([A-Za-z_]\w*)\s*\(/)) && m[1].length <= 4)
      syms.push({ n, kind: m[1].length ? "def·" : "def", name: m[2] });
    else if ((m = raw.match(/^(\s*)class\s+([A-Za-z_]\w*)/)) && m[1].length <= 4) syms.push({ n, kind: "class", name: m[2] });
    else if ((m = raw.match(/^([A-Z][A-Z0-9_]{3,})\s*=/))) syms.push({ n, kind: "const", name: m[1] });
    const re = /route(?:\s*==\s*|\.startswith\()\s*"(\/sim\/[^"]*)"/g;
    while ((m = re.exec(raw))) {
      const key = m[1];
      if (!seenRoute.has(key)) {
        seenRoute.add(key);
        syms.push({ n, kind: "route", name: key });
      }
    }
  });
  syms.sort((a, b) => a.n - b.n);
  return syms;
}

function pyHeader(lines) {
  const src = lines.slice(0, 40).join("\n");
  const m = src.match(/"""([\s\S]*?)"""/);
  if (!m) return [];
  return m[1]
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s && !/^[=\-]{6,}$/.test(s))
    .slice(0, 8);
}

function htmlSymbols(lines) {
  const syms = [];
  lines.forEach((raw, i) => {
    let m;
    if ((m = raw.match(/^\s*<!--\s*([A-Z0-9][^>]{8,110}?)\s*-->\s*$/)) && !/^[=\-\s]+$/.test(m[1])) {
      if (/[A-Z]{3,}/.test(m[1])) syms.push({ n: i + 1, kind: "section", name: m[1] });
    }
    if ((m = raw.match(/<script (?:type="module" )?src="(src\/[^"?]+)/))) syms.push({ n: i + 1, kind: "module", name: m[1] });
  });
  return syms;
}

function block(rel, kind) {
  const text = read(rel);
  const lines = text.split("\n");
  let header = [],
    syms = [];
  if (kind === "js") {
    header = jsHeader(lines);
    syms = jsSymbols(lines);
  } else if (kind === "py") {
    header = pyHeader(lines);
    syms = pySymbols(lines);
  } else if (kind === "html") {
    syms = htmlSymbols(lines);
  } else if (kind === "css") {
    const m = text.match(/\/\*([\s\S]*?)\*\//);
    header = m
      ? m[1]
          .split("\n")
          .map((l) => l.replace(/^\s*\*?\s?/, "").trim())
          .filter((l) => l && !/^[=\-]{6,}$/.test(l))
          .slice(0, 4)
      : [];
  }
  const out = [];
  out.push(`### \`${rel}\` — ${lines.length.toLocaleString("en-US")} lines`);
  if (header.length) {
    out.push("");
    header.forEach((h) => out.push(`> ${h}`));
  }
  if (syms.length) {
    out.push("");
    out.push("```text");
    syms.forEach((s) => out.push(`${rel}:${s.n}`.padEnd(48) + ` ${s.kind.padEnd(7)} ${s.name}`));
    out.push("```");
  }
  out.push("");
  return out.join("\n");
}

function build() {
  const mods = loadedModules();
  const other = [["simide_bridge.py", "py"]]
    .concat(
      exists("bridge_parts")
        ? fs
            .readdirSync(path.join(ROOT, "bridge_parts"))
            .filter((f) => f.endsWith(".py"))
            .sort()
            .map((f) => ["bridge_parts/" + f, "py"])
        : [],
    )
    .concat([
      ["simide_desktop.py", "py"],
      ["build_simide_bundle.py", "py"],
      ["run_full_simide_qa.js", "js"],
      ["qa/simide_runtime_suites.js", "js"],
      ["tools/build_code_index.js", "js"],
    ])
    .filter(([rel]) => exists(rel));
  const tests = []
    .concat(
      exists("tests_js")
        ? fs
            .readdirSync(path.join(ROOT, "tests_js"))
            .filter((f) => f.endsWith(".js"))
            .sort()
            .map((f) => ["tests_js/" + f, "js"])
        : [],
    )
    .concat(
      exists("tests")
        ? fs
            .readdirSync(path.join(ROOT, "tests"))
            .filter((f) => f.endsWith(".py"))
            .sort()
            .map((f) => ["tests/" + f, "py"])
        : [],
    );
  const parts = [];
  parts.push("# SimIDE — Code Index (auto-generated)");
  parts.push("");
  parts.push("> **Do not edit by hand.** Generated by `node tools/build_code_index.js`; QA S5.4 fails when it is stale.");
  parts.push("> Start with [`CODE_MAP.md`](CODE_MAP.md) (where to change what), then search this file for a symbol to get `file:line`.");
  parts.push(
    "> Kinds: `fn` top-level function · `fn·` nested function (inside an IIFE/closure) · `window` global export (first assignment) ·",
  );
  parts.push(
    "> `class` · `const` UPPER_CASE constant · `section` banner · `marker` @@ block marker · `route` bridge endpoint · `def`/`def·` Python function/method · `module` script tag.",
  );
  parts.push("");
  parts.push("## 1. Front-end modules (load order of `simide_studio_modular.html`)");
  parts.push("");
  parts.push(block("simide_studio_modular.html", "html"));
  mods.forEach((rel) => parts.push(block(rel, rel.endsWith(".css") ? "css" : "js")));
  parts.push("## 2. Bridge, launcher, build and QA tooling");
  parts.push("");
  other.forEach(([rel, k]) => parts.push(block(rel, k)));
  parts.push("## 3. Tests");
  parts.push("");
  tests.forEach(([rel, k]) => parts.push(block(rel, k)));
  return (
    parts
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd() + "\n"
  );
}

if (require.main === module) {
  const text = build();
  if (process.argv.includes("--check")) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : null;
    if (cur === text) {
      console.log("[code index] OK: docs/CODE_INDEX.md is current");
      process.exit(0);
    }
    console.log(
      cur === null ? "[code index] MISSING: run node tools/build_code_index.js" : "[code index] STALE: run node tools/build_code_index.js",
    );
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  console.log(`[code index] wrote docs/CODE_INDEX.md (${text.length.toLocaleString("en-US")} bytes, ${text.split("\n").length} lines)`);
}
module.exports = { build };
