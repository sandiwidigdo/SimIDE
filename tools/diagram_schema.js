#!/usr/bin/env node
// SimIDE — diagram.json schema gate (FND-A4, ADR-0004). QA S5.34.
//
//   node tools/diagram_schema.js           check
//   node tools/diagram_schema.js --update  record the current schema + root keys in tools/diagram_schema_lock.json
//
// Fails when:
//   * the JS migration owner (src/modules/sheets_viewports.mjs SCHEMA) and the bridge guard
//     (bridge_parts/b05_project_files.py SIMIDE_DIAGRAM_SCHEMA) disagree;
//   * a schema version 1..SCHEMA has no fixture tests_js/fixtures/diagram_schema/v<N>_*.json, or a fixture's
//     schema_version does not match its file name (tests_js/test_diagram_schema.js migrates every fixture);
//   * the root keys the app knows (KNOWN_ROOT in src/05b + every `out.<key> =` of serializeCleanSchematicObject in src/04)
//     changed while SCHEMA stayed the same — a data shape change
//     needs a schema bump + migration + old-version fixture in the same change;
//   * SCHEMA changed but the lock was not updated (run --update once the migration and fixture exist).
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const LOCK = path.join(__dirname, "diagram_schema_lock.json");
const FIXTURES = "tests_js/fixtures/diagram_schema";
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function grab(rel, re, what) {
  const m = read(rel).match(re);
  if (!m) throw new Error(`${what} not found in ${rel}`);
  return m[1] === undefined ? m[0] : m[1];
}

function currentShape() {
  const schema = Number(grab("src/modules/sheets_viewports.mjs", /export const SCHEMA = (\d+);/, "SCHEMA"));
  const bridge = Number(grab("bridge_parts/b05_project_files.py", /^SIMIDE_DIAGRAM_SCHEMA = (\d+)/m, "SIMIDE_DIAGRAM_SCHEMA"));
  const list = grab("src/05b_project_tree_sidebar.js", /const KNOWN_ROOT = \[([^\]]*)\]/, "KNOWN_ROOT");
  // the writer (serializeCleanSchematicObject, src/04) is the other half of the shape: every `out.<key> =` it sets
  const writer = grab(
    "src/04_json_sync_and_firmware_sim.js",
    /function serializeCleanSchematicObject\([\s\S]*?\n {4}\}\n/,
    "serializeCleanSchematicObject",
  );
  const written = [...writer.matchAll(/\bout\.(\w+)\s*=/g)].map((m) => m[1]);
  const rootKeys = [...new Set([...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]).concat(written))].sort();
  return { schema, bridge, rootKeys };
}

function fixtureProblems(schema) {
  const dir = path.join(ROOT, FIXTURES);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^v\d+_.+\.json$/.test(f)) : [];
  const problems = [];
  files.forEach((f) => {
    const want = Number(f.match(/^v(\d+)_/)[1]);
    const got = Number(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).schema_version) || 1;
    if (got !== want) problems.push(`${FIXTURES}/${f}: schema_version ${got} does not match its name (v${want})`);
  });
  for (let v = 1; v <= schema; v++) {
    if (!files.some((f) => f.startsWith(`v${v}_`))) problems.push(`no fixture for schema v${v} in ${FIXTURES}/ (add v${v}_<name>.json)`);
  }
  return problems;
}

function lockProblems(shape) {
  if (!fs.existsSync(LOCK)) return ["tools/diagram_schema_lock.json missing — run: node tools/diagram_schema.js --update"];
  const lock = JSON.parse(fs.readFileSync(LOCK, "utf8"));
  const same = JSON.stringify(lock.root_keys) === JSON.stringify(shape.rootKeys);
  if (shape.schema < lock.schema) return [`SCHEMA ${shape.schema} is lower than the locked ${lock.schema}`];
  if (shape.schema === lock.schema && !same) {
    const added = shape.rootKeys.filter((k) => !lock.root_keys.includes(k));
    const removed = lock.root_keys.filter((k) => !shape.rootKeys.includes(k));
    return [
      `diagram root keys changed (added: ${added.join(", ") || "-"}; removed: ${removed.join(", ") || "-"}) without a schema bump — ` +
        "bump SCHEMA (JS + bridge), add the migration and an old-version fixture, then --update (ADR-0004)",
    ];
  }
  if (shape.schema > lock.schema) return [`SCHEMA ${shape.schema} > locked ${lock.schema} — run: node tools/diagram_schema.js --update`];
  return [];
}

function main() {
  const shape = currentShape();
  const problems = [];
  if (shape.schema !== shape.bridge) problems.push(`JS SCHEMA ${shape.schema} != bridge SIMIDE_DIAGRAM_SCHEMA ${shape.bridge}`);
  problems.push(...fixtureProblems(shape.schema));
  if (process.argv.includes("--update")) {
    if (problems.length) return finish(problems);
    fs.writeFileSync(LOCK, JSON.stringify({ schema: shape.schema, root_keys: shape.rootKeys }, null, 2) + "\n");
    console.log(`diagram schema lock written: v${shape.schema}, ${shape.rootKeys.length} root keys`);
    return 0;
  }
  problems.push(...lockProblems(shape));
  if (problems.length) return finish(problems);
  console.log(
    `diagram schema OK: v${shape.schema} (JS = bridge), fixtures v1..v${shape.schema}, ${shape.rootKeys.length} root keys locked`,
  );
  return 0;
}

function finish(problems) {
  problems.forEach((p) => console.log("  - " + p));
  console.log(`diagram schema: ${problems.length} problem(s)`);
  return 1;
}

process.exit(main());
