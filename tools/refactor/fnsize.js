// SimIDE refactor helper (P147 CLEAN-3). See Skills/legacy-js-lint-typecheck-ratchet and docs/ARCHITECTURE.md (P147).
const fs = require("fs"),
  { createRequire } = require("module");
const req = createRequire(
  require("path").join(
    require("os").homedir(),
    process.platform === "darwin"
      ? "Library/Application Support/SimIDE/devtools"
      : process.platform === "win32"
        ? "AppData/Roaming/SimIDE/devtools"
        : ".simide/devtools",
    "package.json",
  ),
);
const espree = createRequire(req.resolve("eslint"))("espree");
const out = [];
for (const f of fs.readdirSync("src").filter((f) => f.endsWith(".js"))) {
  const s = fs.readFileSync("src/" + f, "utf8");
  const ast = espree.parse(s, { ecmaVersion: 2022, loc: true });
  (function w(n, name) {
    if (!n || typeof n !== "object") return;
    if (/Function/.test(n.type)) {
      const nm = (n.id && n.id.name) || name || "(anon)";
      out.push([n.loc.end.line - n.loc.start.line + 1, f, nm, n.loc.start.line]);
      name = null;
    }
    for (const k in n) {
      const v = n[k];
      const nm =
        n.type === "VariableDeclarator" && k === "init"
          ? n.id.name
          : n.type === "AssignmentExpression" && k === "right"
            ? (n.left.property && n.left.property.name) || n.left.name
            : n.type === "Property" && k === "value"
              ? n.key && (n.key.name || n.key.value)
              : null;
      if (Array.isArray(v)) v.forEach((c) => w(c, nm));
      else if (v && typeof v.type === "string") w(v, nm);
    }
  })(ast);
}
out.sort((a, b) => b[0] - a[0]);
console.log(
  out
    .slice(0, +process.argv[2] || 25)
    .map((x) => x.join(" "))
    .join("\n"),
);
console.log(
  "functions >300 lines:",
  out.filter((x) => x[0] > 300).length,
  "| >150:",
  out.filter((x) => x[0] > 150).length,
  "| total:",
  out.length,
);
