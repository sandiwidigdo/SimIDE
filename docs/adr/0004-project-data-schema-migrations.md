# ADR-0004 — Project data: migrations mandatory during pre-final, format 1.0 later

- **Status:** Accepted — 5 Dec 2026 (the user: "Agreed A4"; P159)
- **Roadmap:** FND-A4; guardrails rule no. 16

## Context
- SimIDE is not final yet; new features often change the shape of project data (`diagram.json`, `workspace_tree.json`, etc.).
- Already in place: `schema_version: 2`, a v1→v2 migration in the JS core (`migrateDiagram` in `src/modules/sheets_viewports.mjs`,
  `SCHEMA = 2`, newer files open read-only) and the bridge refuses to save when the file on disk is newer (`DiagramSaveRejected` 409, `bridge_parts/b05_project_files.py`).
- The Package B plan (B1) needs `schema_version` v3.

## Decision
1. During pre-final, **every change to the shape of project data must, in the same change:**
   bump `schema_version`; add one vN→vN+1 migration; add a fixture file of the old version that a test opens and upgrades;
   back up the file before migrating; refuse (never overwrite) files newer than the application.
2. **The migration owner = the JS core** (`src/modules`, starting from `migrateDiagram`); the Python bridge only guards (refuses newer versions,
   writes atomic backups) and has no second migration logic. If migrations move to their own module, a new ADR is required.
3. Migrations are sequential and are not removed during pre-final; "version-tolerant" readers are not used for shape changes.
4. **When the features are judged sufficient:** write a "format 1.0" JSON Schema, merge the pre-1.0 migrations into a single converter, then
   enforce semver-style compatibility rules (optional additions = minor, changes/removals = major + migration) — a new ADR.

## Implementation (P181, 9 Dec 2026)
- Fixtures per version: `tests_js/fixtures/diagram_schema/v<N>_<name>.json`; `tests_js/test_diagram_schema.js` opens every
  fixture, upgrades it to the current schema, checks parts / connections / unknown keys are kept and that it is idempotent.
- Backup before migrating: the bridge keeps the on-disk file once as `<file>.schema-v<old>.bak` (`_keep_pre_upgrade_copy`,
  b05) on the first save that raises its schema; never overwritten, so it outlives the rotating `.bak` files.
- Gate QA S5.34 (`tools/diagram_schema.js`, lock `tools/diagram_schema_lock.json`): JS `SCHEMA` = bridge
  `SIMIDE_DIAGRAM_SCHEMA`, a fixture for every version, and a change of the app's known root keys (`KNOWN_ROOT`, src/05b)
  without a schema bump fails. After a bump with migration + fixture: `node tools/diagram_schema.js --update`.

## Consequences
- (+) The user's old project files always open and get upgraded; no silent shape changes.
- (+) Per-version fixtures become permanent regression tests.
- (−) Every data feature is slightly more expensive (migration + fixture + test).
- (−) The migration chain grows longer until merged at format 1.0.

## Rejected alternatives
- Version-less tolerant readers — data drifts silently, unsuitable for v3.
- A JSON Schema right now — too early while the format is still changing; deferred to format 1.0.
