// SimIDE — pure core entry (FND-A2 M3, ADR-0002): the ES modules in src/modules/*.mjs (MIT, docs/LICENSING.md) are bundled
// by esbuild like every other module. A legacy file publishes one module's SIMIDE_GLOBALS on window at its old load
// position with simideEsmPublish(name) — the same contract the former linker (src/00b_esm_modules.gen.js) offered.
import * as design_export from "./modules/design_export.mjs";
import * as firmware_pin_usage from "./modules/firmware_pin_usage.mjs";
import * as nets from "./modules/nets.mjs";
import * as scenario_runner from "./modules/scenario_runner.mjs";
import * as schematic_pages from "./modules/schematic_pages.mjs";
import * as schematic_tree from "./modules/schematic_tree.mjs";
import * as selection from "./modules/selection.mjs";
import * as sheets_viewports from "./modules/sheets_viewports.mjs";
import * as title_block_template from "./modules/title_block_template.mjs";
import * as trace_bus from "./modules/trace_bus.mjs";

export const SIMIDE_ESM_MODULES = Object.freeze({
  design_export,
  firmware_pin_usage,
  nets,
  scenario_runner,
  schematic_pages,
  schematic_tree,
  selection,
  sheets_viewports,
  title_block_template,
  trace_bus,
});

export function simideEsmPublish(name) {
  const g = SIMIDE_ESM_MODULES[name] && SIMIDE_ESM_MODULES[name].SIMIDE_GLOBALS;
  if (!g) throw new Error("simideEsmPublish: unknown module " + name);
  Object.assign(window, g);
}

Object.assign(window, { SIMIDE_ESM_MODULES, simideEsmPublish });
