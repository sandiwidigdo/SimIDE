#!/usr/bin/env node
// SimIDE — audit Tailwind-style arbitrary classes (e.g. text-[10px], hover:bg-[#123]) used in the UI
// against the offline CSS (src/01_offline_tailwind.css). Offline CSS is a hand-kept subset: a class
// that is not defined there silently does nothing (Permintaan 126/127, QA S2.13).
// Usage: node tools/css_class_audit.js [--list]
"use strict";
const fs = require("fs"),
  path = require("path");
const ROOT = path.join(__dirname, "..");
function cssEscape(cls) {
  return cls.replace(/([:\[\]#.%\/(),'!])/g, "\\$1");
}
function files() {
  return ["simide_studio_modular.html"].concat(
    fs
      .readdirSync(path.join(ROOT, "src"))
      .filter((f) => f.endsWith(".js"))
      .map((f) => "src/" + f),
  );
}
function used() {
  const out = new Map();
  const re = /(?<![\w\-\[])((?:[a-z]+:)*!?-?[a-z][a-z0-9-]*-\[[^\]\s"'`<>{}]+\])(?![\w\-\]])/g;
  files().forEach((f) => {
    const lines = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n");
    lines.forEach((ln, i) => {
      // only inside class contexts: class="…", className = "…", classList.add(…)
      if (!/class(Name|List)?\b|class=/.test(ln)) return;
      for (const m of ln.matchAll(re)) {
        const c = m[1];
        if (!out.has(c)) out.set(c, []);
        out.get(c).push(f + ":" + (i + 1));
      }
    });
  });
  return out;
}
function scan() {
  const css = fs.readFileSync(path.join(ROOT, "src/01_offline_tailwind.css"), "utf8");
  const res = [];
  for (const [cls, where] of used()) if (!css.includes("." + cssEscape(cls))) res.push({ cls, where });
  return res.sort((a, b) => a.cls.localeCompare(b.cls));
}
module.exports = { scan, used, cssEscape };
if (require.main === module) {
  const r = scan();
  r.forEach((x) => console.log(x.cls.padEnd(34), x.where.length + "x", x.where[0]));
  console.log(r.length + " undefined arbitrary class(es)");
  process.exit(r.length ? 1 : 0);
}
