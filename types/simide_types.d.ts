// SimIDE core data shapes (P147 CLEAN-2). Used from JSDoc in src/*.js (e.g. `@param {SimidePart} part`) and checked by
// `node tools/typecheck.js`. Not loaded by the app. Keep in step with docs/CODE_MAP.md "bentuk data".

/** One placed part (diagram.json "parts" entry, Wokwi-compatible plus SimIDE fields). */
interface SimidePart {
  id: string;
  type: string;
  top?: number;
  left?: number;
  rotate?: number;
  w?: number;
  h?: number;
  attrs?: { [key: string]: any };
  pins?: Array<{ name: string; side?: string; offset?: number; desc?: string; [key: string]: any }>;
  [key: string]: any;
}

/** diagram.json connection: [from "part:pin", to "part:pin", color, route hints]. */
type SimideConnection = [string, string, string?, any[]?, ...any[]];

/** The schematic held in memory (diagram.json plus pages, layouts, sub-assemblies). */
interface SimideSchematic {
  version?: number;
  author?: string;
  editor?: string;
  parts: SimidePart[];
  connections: SimideConnection[];
  [key: string]: any;
}

/** Arguments every part renderer receives (src/03b3 dispatcher). */
type SimidePartRenderArgs = [part: SimidePart, plotStyleOverride: any, isMega2: boolean, activeNode: any, maxTank: number];

/** Entry of window.SIMIDE_PART_RENDERERS. `match` only for view modes / add-ons; parts are mapped by SIMIDE_PART_KEY_RULES. */
interface SimidePartRenderer {
  order: number;
  key: string;
  family: "view" | "mcu" | "sensor" | "input" | "display" | "output" | "passive" | "actuator" | "power" | "interface" | "panel";
  match?: (...args: SimidePartRenderArgs) => boolean;
  render: (...args: SimidePartRenderArgs) => string | undefined;
}

/** Rule of window.SIMIDE_PART_KEY_RULES: which parts a renderer key draws. */
interface SimidePartKeyRule {
  ids?: string[];
  idPrefix?: string;
  idUnlessTypeIncludes?: string;
  types?: string[];
  typeIncludes?: string[];
  notIds?: string[];
  when?: (part: SimidePart) => boolean;
}
