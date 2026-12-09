import "./02e_ino_parser_and_wire_roles.js";
// P185 data module: in the load chain (tools/module_order.js follows bare imports)
import "./02b_wokwi_svg_data.js";
import { simideOfflineWokwiSvgs } from "./03b2_board_svgs_and_iec_symbols.js";
import { WOKWI_OFFLINE_SVG_LIB } from "./02b_wokwi_svg_data.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_WOKWI_OFFLINE_SVG, simideOfflinePartSvg;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_WOKWI_OFFLINE_SVG":
      SIMIDE_WOKWI_OFFLINE_SVG = value;
      break;
    case "simideOfflinePartSvg":
      simideOfflinePartSvg = value;
      break;
  }
  return value;
}
// SimIDE — offline part drawings (Request 49). Loaded after src/02, before the renderers (src/03b).
// Drawings marked src 'wokwi-elements@1.9.2' are static SVG captures of the open-source @wokwi/elements package:
//   MIT License, Copyright (c) 2020 Uri Shaked — https://github.com/wokwi/wokwi-elements (see assets/vendor/wokwi-elements/).
// Drawings marked 'simide-drawn' (Pi Pico, ATtiny85, MAX7219 matrix — not in that package) are SimIDE's own.
// Sizes and pin positions match WOKWI_DIRECT_NATURAL_SIZES / WOKWI_NATIVE_PIN_INFO (src/02) exactly; the Wokwi
// web-component library itself is never loaded (100% offline, P37). Public: window.SIMIDE_WOKWI_OFFLINE_SVG,
// window.simideOfflinePartSvg(tag) -> svg string or ''.
(function () {
  "use strict";
  const LIB = WOKWI_OFFLINE_SVG_LIB; // data: src/02b_wokwi_svg_data.js (P185)
  window.SIMIDE_WOKWI_OFFLINE_SVG = simideBind__("SIMIDE_WOKWI_OFFLINE_SVG", LIB);
  window.simideOfflinePartSvg = simideBind__("simideOfflinePartSvg", function (tag) {
    const e = LIB[String(tag || "")];
    if (e) return e.svg;
    const own = simideOfflineWokwiSvgs; // hand-made P37 drawings in src/03b (state-aware)
    if (own && tag === "wokwi-ks2e-m-dc5" && typeof own.ks2e === "function") return own.ks2e();
    return "";
  });
})();
