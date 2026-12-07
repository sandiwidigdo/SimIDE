import "./03_canvas_svg_and_wiring.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { getEffectivePartLayout } from "./02d_schematic_pages_and_part_specs.js";
import { simideA } from "./03_canvas_svg_and_wiring.js";
import { renderSchematicCanvas, simideLiveCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { WOKWI_DIRECT_NATURAL_SIZES, WOKWI_NATIVE_PIN_INFO, _liveWokwiSpecCache } from "./02c_wokwi_pin_catalog_and_layout.js";
import { SIMIDE_WOKWI_OFFLINE_SVG, simideOfflinePartSvg } from "./02b_wokwi_offline_svgs.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let _reRenderingFromSpecSync;
function simideBind__(name, value) {
  switch (name) {
    case "_reRenderingFromSpecSync":
      _reRenderingFromSpecSync = value;
      break;
  }
  return value;
}
Object.assign(window, { sanitizeSimIdeType, sanitizeTreeDataRemovingWokwi, renderOfflineUltrasonicSvg, renderAjSr04mPureSvg, renderOfflineAjSr04mSvg, renderLm2596BuckPureSvg, renderLr7843MosfetPureSvg, renderDcCoolingFanPureSvg, renderLogicLevelShifterPureSvg, renderTtlToRs485PureSvg, resolveWokwiElementTag, getUnrotatedPartDimensions, renderWokwiElementScaled, renderWokwiElementPure1To1, syncLiveWokwiElementScales, encodeSevenSegValues, syncLiveWokwiElementProps, buildWokwiDirectInteractiveVisual });
Object.defineProperties(window, {
  WOKWI_ELEMENT_NATURAL_SIZES: { configurable: true, get: () => WOKWI_ELEMENT_NATURAL_SIZES, set: (v) => simideWindowValue("WOKWI_ELEMENT_NATURAL_SIZES", v) },
  ESP32_C3_SUPERMINI_PURE_SVG: { configurable: true, get: () => ESP32_C3_SUPERMINI_PURE_SVG, set: (v) => simideWindowValue("ESP32_C3_SUPERMINI_PURE_SVG", v) },
  LM2596_BUCK_PURE_SVG_TEMPLATE: { configurable: true, get: () => LM2596_BUCK_PURE_SVG_TEMPLATE, set: (v) => simideWindowValue("LM2596_BUCK_PURE_SVG_TEMPLATE", v) },
  LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG: { configurable: true, get: () => LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG, set: (v) => simideWindowValue("LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG", v) },
  TTL_TO_RS485_PURE_SVG_TEMPLATE: { configurable: true, get: () => TTL_TO_RS485_PURE_SVG_TEMPLATE, set: (v) => simideWindowValue("TTL_TO_RS485_PURE_SVG_TEMPLATE", v) },
  LR7843_MOSFET_PURE_SVG_TEMPLATE: { configurable: true, get: () => LR7843_MOSFET_PURE_SVG_TEMPLATE, set: (v) => simideWindowValue("LR7843_MOSFET_PURE_SVG_TEMPLATE", v) },
  SEVEN_SEG_DIGIT_MAP: { configurable: true, get: () => SEVEN_SEG_DIGIT_MAP, set: (v) => simideWindowValue("SEVEN_SEG_DIGIT_MAP", v) },
});
// SimIDE Studio v3.0 — Module 03b: part renderers + Model canvas render (structural and live)
// ------------------------------------------------------------------------------------------
// Continued in src/03b2 (board SVGs + IEC symbols), 03b3 (buildPartVisualInner), 03b4 (render API + live canvas) — P142 MOD-3.
// Purpose: 100% offline SVG part library, Wokwi element bridge (pins only from WOKWI_NATIVE_PIN_INFO), IEC 60617
//   schematic symbols, buildPartVisualInner, the ONE part renderer shared by Model canvas / Paper / PDF
//   (simideRenderPartElementHtml, simideVectorizePartVisual, simideRenderSnapshot), renderSchematicCanvas
//   (structural render) and simideRenderLiveCanvas (simulation tick: patches only parts whose markup changed).
// Main globals: renderSchematicCanvas, window.simideRenderLiveCanvas, window.simideSchematicRevision,
//   window.simideCanvasRenderStats, window.simideRenderSnapshot, simideRenderPartElementHtml, buildPartVisualInner,
//   renderIecSchematicSymbolSvg, resolveWokwiElementTag, syncLiveWokwiElementScales / Props.
// Depends on: src/00, src/02, src/03 core (caches, geometry, connectivity); at runtime 03c (renderSchematicWires),
//   03d (attachSchematicPartEvents), 03e (toolbar / ERC), 04 (drawOledScreen, simulator state).
    export function sanitizeSimIdeType(t) {
      return String(t || "").replace(/^wokwi-/i, "simide-");
    }


    export function sanitizeTreeDataRemovingWokwi(treeObj) {
      if (!treeObj || typeof treeObj !== "object") return treeObj;
      if (Array.isArray(treeObj.nodes)) {
        treeObj.nodes.forEach(n => {
          if (n.board_id) n.board_id = sanitizeSimIdeType(n.board_id);
          if (n.toml_file) n.toml_file = String(n.toml_file).replace(/wokwi\.toml/gi, "simide.toml");
          if (n.toml_content) n.toml_content = String(n.toml_content).replace(/\[wokwi\]/gi, "[simide]");
          if (n.diagram_content) {
            n.diagram_content = String(n.diagram_content)
              .replace(/"wokwi-([a-z0-9-]+)"/gi, '"simide-$1"')
              .replace(/"editor"\s*:\s*"wokwi"/gi, '"editor": "simide"');
          }
        });
      }
      return treeObj;
    }


    // ========================================================================
    // 5B. 100% FULL OFFLINE SVG HARDWARE COMPONENT RENDERER (ZERO CDN / ZERO EXTERNAL SCRIPTS)
    // ========================================================================
    export function renderOfflineUltrasonicSvg(isErr, isActiveSensor) {
      const ringColor = isErr ? "#f43f5e" : (isActiveSensor ? "#22d3ee" : "#cbd5e1");
      const waveColor = isErr ? "#f43f5e" : "#22d3ee";
      return `
        <svg viewBox="0 0 184 78" width="162" height="66" style="width:162px;height:66px;display:block;flex-shrink:0;" class="w-[162px] h-[66px] select-none pointer-events-none" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
          <defs>
            <pattern id="wokwiHcMesh" width="3.2" height="3.2" patternUnits="userSpaceOnUse">
              <circle cx="1.6" cy="1.6" r="0.95" fill="#0f172a"/>
            </pattern>
            <radialGradient id="wokwiCanBezel" cx="38%" cy="32%" r="65%">
              <stop offset="0%" stop-color="#f8fafc"/>
              <stop offset="55%" stop-color="#cbd5e1"/>
              <stop offset="100%" stop-color="#64748b"/>
            </radialGradient>
          </defs>
          <!-- Authentic Wokwi HC-SR04 Blue Solder-Mask PCB & Silkscreen Frame -->
          <rect x="6" y="4" width="172" height="62" rx="3.5" fill="#02568c" stroke="#38bdf8" stroke-width="1.2"/>
          <rect x="8.5" y="6.5" width="167" height="57" rx="2" fill="none" stroke="#e0f2fe" stroke-width="0.45" stroke-opacity="0.65"/>
          <!-- 4 Plated Mounting Holes with Fiducial Rings -->
          <g fill="#09111e" stroke="#eab308" stroke-width="1.2">
            <circle cx="14" cy="12" r="3.4"/><circle cx="170" cy="12" r="3.4"/>
            <circle cx="14" cy="58" r="3.4"/><circle cx="170" cy="58" r="3.4"/>
          </g>
          <!-- HC-49S 4.000MHz Quartz Crystal Cylinder (Top Center) -->
          <rect x="74" y="8.5" width="36" height="12" rx="6" fill="url(#wokwiCanBezel)" stroke="#475569" stroke-width="0.9"/>
          <rect x="77" y="10.2" width="30" height="8.6" rx="4.3" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.5"/>
          <text x="92" y="16.3" text-anchor="middle" fill="#0f172a" font-size="5.3" font-family="monospace" font-weight="bold">4.000MHz</text>

          <!-- Left Ultrasonic Transducer Can (T - Transmitter) -->
          <g transform="translate(46, 35)">
            <circle cx="0" cy="0" r="22.5" fill="url(#wokwiCanBezel)" stroke="${ringColor}" stroke-width="1.6"/>
            <circle cx="0" cy="0" r="18.2" fill="#334155" stroke="#1e293b" stroke-width="0.9"/>
            <circle cx="0" cy="0" r="16.8" fill="url(#wokwiHcMesh)"/>
            <circle cx="0" cy="0" r="6.2" fill="#94a3b8" stroke="#475569" stroke-width="0.7"/>
            <circle cx="0" cy="0" r="2.2" fill="#1e293b"/>
            ${isActiveSensor && !isErr ? `<circle cx="0" cy="0" r="24.5" fill="none" stroke="${waveColor}" stroke-width="0.8" stroke-dasharray="2.5,2"/>` : ""}
          </g>
          <text x="19" y="59" fill="#f8fafc" font-size="6.5" font-family="monospace" font-weight="bold">T</text>

          <!-- Right Ultrasonic Transducer Can (R - Receiver) -->
          <g transform="translate(138, 35)">
            <circle cx="0" cy="0" r="22.5" fill="url(#wokwiCanBezel)" stroke="${ringColor}" stroke-width="1.6"/>
            <circle cx="0" cy="0" r="18.2" fill="#334155" stroke="#1e293b" stroke-width="0.9"/>
            <circle cx="0" cy="0" r="16.8" fill="url(#wokwiHcMesh)"/>
            <circle cx="0" cy="0" r="6.2" fill="#94a3b8" stroke="#475569" stroke-width="0.7"/>
            <circle cx="0" cy="0" r="2.2" fill="#1e293b"/>
            ${isActiveSensor && !isErr ? `<circle cx="0" cy="0" r="24.5" fill="none" stroke="${waveColor}" stroke-width="0.8" stroke-dasharray="2.5,2"/>` : ""}
          </g>
          <text x="160" y="59" fill="#f8fafc" font-size="6.5" font-family="monospace" font-weight="bold">R</text>

          <!-- Center Silkscreen & 4-Pin 2.54mm Header (VCC, Trig, Echo, Gnd) -->
          <text x="92" y="33" text-anchor="middle" fill="#ffffff" font-size="7" font-family="monospace" font-weight="bold">HC-SR04</text>
          <text x="76" y="55" text-anchor="middle" fill="#e0f2fe" font-size="4.6" font-family="monospace">VCC</text>
          <text x="87" y="55" text-anchor="middle" fill="#e0f2fe" font-size="4.6" font-family="monospace">Trig</text>
          <text x="98" y="55" text-anchor="middle" fill="#e0f2fe" font-size="4.6" font-family="monospace">Echo</text>
          <text x="109" y="55" text-anchor="middle" fill="#e0f2fe" font-size="4.6" font-family="monospace">Gnd</text>
          <g fill="#eab308" stroke="#92400e" stroke-width="0.4">
            <rect x="74" y="57.5" width="4" height="4" rx="0.6"/>
            <rect x="85" y="57.5" width="4" height="4" rx="0.6"/>
            <rect x="96" y="57.5" width="4" height="4" rx="0.6"/>
            <rect x="107" y="57.5" width="4" height="4" rx="0.6"/>
          </g>
          <g fill="#cbd5e1" stroke="#64748b" stroke-width="0.35">
            <rect x="75" y="61.5" width="2" height="14" rx="0.4"/>
            <rect x="86" y="61.5" width="2" height="14" rx="0.4"/>
            <rect x="97" y="61.5" width="2" height="14" rx="0.4"/>
            <rect x="108" y="61.5" width="2" height="14" rx="0.4"/>
          </g>
        </svg>
      `;
    }

    export function renderAjSr04mPureSvg(partId = "US1", isErr = false, isActiveSensor = true, lvl = 165.0, dist = 95.0) {
      const ringColor = isErr ? "#f43f5e" : (isActiveSensor ? "#22d3ee" : "#94a3b8");
      const waveColor = isErr ? "#f43f5e" : "#22d3ee";
      const ledColor = isErr ? "#ef4444" : (isActiveSensor ? "#22c55e" : "#eab308");
      const ledGlow = isErr ? "#fca5a5" : (isActiveSensor ? "#86efac" : "#fef08a");
      const statusText = isErr ? "ERR" : (isActiveSensor ? "ACT" : "STBY");
      const statusStroke = isErr ? "#f43f5e" : (isActiveSensor ? "#10b981" : "#475569");
      const uid = String(partId || "US1").toUpperCase();
      const lvlStr = Number.isFinite(Number(lvl)) ? Number(lvl).toFixed(1) : "165.0";

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 205 132" width="100%" height="100%" style="width:100%;height:100%;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <defs>
    <linearGradient id="aj-pcb-blue" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#054a91"/>
      <stop offset="55%" stop-color="#033974"/>
      <stop offset="100%" stop-color="#022859"/>
    </linearGradient>
    <linearGradient id="aj-can-silver" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="45%" stop-color="#cbd5e1"/>
      <stop offset="85%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <radialGradient id="aj-cap-alu" cx="38%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="50%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#64748b"/>
    </radialGradient>
    <linearGradient id="aj-xtal-steel" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="30%" stop-color="#f1f5f9"/>
      <stop offset="65%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <radialGradient id="aj-probe-bezel" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="55%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#334155"/>
    </radialGradient>
    <!-- Reusable 0805 Horizontal SMD Resistor -->
    <g id="aj-smd-r-h">
      <rect x="-0.8" y="-0.6" width="10.6" height="5.4" fill="none" stroke="#f8fafc" stroke-width="0.55" opacity="0.85"/>
      <rect x="0" y="0" width="9" height="4.2" rx="0.4" fill="#cbd5e1" stroke="#64748b" stroke-width="0.3"/>
      <rect x="1.8" y="0.3" width="5.4" height="3.6" fill="#18181b"/>
    </g>
    <!-- Reusable 0805 Horizontal SMD MLCC Capacitor (Tan) -->
    <g id="aj-smd-c-h">
      <rect x="-0.8" y="-0.6" width="10.6" height="5.4" fill="none" stroke="#f8fafc" stroke-width="0.55" opacity="0.85"/>
      <rect x="0" y="0" width="9" height="4.2" rx="0.4" fill="#cbd5e1" stroke="#64748b" stroke-width="0.3"/>
      <rect x="1.8" y="0.3" width="5.4" height="3.6" fill="#b4835b"/>
    </g>
    <!-- Reusable 0805 Vertical SMD Resistor -->
    <g id="aj-smd-r-v">
      <rect x="-0.6" y="-0.8" width="5.4" height="10.6" fill="none" stroke="#f8fafc" stroke-width="0.55" opacity="0.85"/>
      <rect x="0" y="0" width="4.2" height="9" rx="0.4" fill="#cbd5e1" stroke="#64748b" stroke-width="0.3"/>
      <rect x="0.3" y="1.8" width="3.6" height="5.4" fill="#18181b"/>
    </g>
    <!-- Reusable 0805 Vertical SMD MLCC Capacitor -->
    <g id="aj-smd-c-v">
      <rect x="-0.6" y="-0.8" width="5.4" height="10.6" fill="none" stroke="#f8fafc" stroke-width="0.55" opacity="0.85"/>
      <rect x="0" y="0" width="4.2" height="9" rx="0.4" fill="#cbd5e1" stroke="#64748b" stroke-width="0.3"/>
      <rect x="0.3" y="1.8" width="3.6" height="5.4" fill="#b4835b"/>
    </g>
    <!-- Reusable SOT-23-3 Transistor -->
    <g id="aj-sot23">
      <rect x="4" y="0" width="2.2" height="2.8" fill="#cbd5e1"/>
      <rect x="1" y="7.2" width="2.2" height="2.8" fill="#cbd5e1"/>
      <rect x="7" y="7.2" width="2.2" height="2.8" fill="#cbd5e1"/>
      <rect x="0" y="2.4" width="10.2" height="5.2" rx="0.6" fill="#18181b" stroke="#3f3f46" stroke-width="0.45"/>
    </g>
  </defs>

  <!-- ====================================================================== -->
  <!-- 1. MAIN AJ-SR04M ROYAL-BLUE PCB (1:1 TOP VIEW REDRAW, x=2..146, y=3..105) -->
  <!-- ====================================================================== -->
  <rect x="2" y="3" width="144" height="102" rx="2.2" fill="url(#aj-pcb-blue)" stroke="#021e45" stroke-width="1.2"/>

  <!-- Subtle Copper Pour Zones & Traces under Royal-Blue Solder Mask -->
  <g stroke="#085ec2" stroke-width="1.4" fill="none" opacity="0.45">
    <path d="M 18 52 L 45 52 L 58 60 L 68 60"/>
    <path d="M 88 26 L 104 26 L 104 54"/>
    <path d="M 88 80 L 106 80 L 112 75"/>
    <path d="M 56 85 L 68 85 M 56 96 L 92 96"/>
    <path d="M 118 22 L 138 22 L 138 52"/>
  </g>

  <!-- 4 Corner Plated Mounting Holes (Top-Left, Top-Right, Bottom-Left, Bottom-Right) -->
  <g>
    <circle cx="11.5" cy="11.5" r="5.6" fill="#032b61" stroke="#94a3b8" stroke-width="0.8"/><circle cx="11.5" cy="11.5" r="4.2" fill="#090d16"/>
    <circle cx="136.5" cy="11.5" r="5.6" fill="#032b61" stroke="#94a3b8" stroke-width="0.8"/><circle cx="136.5" cy="11.5" r="4.2" fill="#090d16"/>
    <circle cx="11.5" cy="95.5" r="5.6" fill="#032b61" stroke="#94a3b8" stroke-width="0.8"/><circle cx="11.5" cy="95.5" r="4.2" fill="#090d16"/>
    <circle cx="136.5" cy="95.5" r="5.6" fill="#032b61" stroke="#94a3b8" stroke-width="0.8"/><circle cx="136.5" cy="95.5" r="4.2" fill="#090d16"/>
  </g>

  <!-- TOP-LEFT: Square Shielded Adjustable Tuning Inductor / Transformer Can (L1) -->
  <g transform="translate(4.5, 19.5)">
    <!-- Brushed Metal Square Shield Can -->
    <rect x="0" y="0" width="31" height="31" rx="3.2" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.85"/>
    <rect x="1.2" y="1.2" width="28.6" height="28.6" rx="2.4" fill="none" stroke="#f8fafc" stroke-width="0.5" opacity="0.7"/>
    <!-- Dark Circular Ferrite Slotted Core -->
    <circle cx="15.5" cy="15.5" r="12.6" fill="#18181b" stroke="#09090b" stroke-width="0.8"/>
    <circle cx="15.5" cy="15.5" r="11.4" fill="#27272a" stroke="#3f3f46" stroke-width="0.4"/>
    <!-- Angled Tuning Slot & Mold Dimple exactly like AJ-SR04M-top view.jpg -->
    <g transform="rotate(-28 15.5 15.5)">
      <rect x="13.3" y="6.8" width="4.4" height="17.4" rx="0.8" fill="#141417" stroke="#3f3f46" stroke-width="0.5"/>
    </g>
    <circle cx="19.8" cy="14.5" r="1.1" fill="#09090b"/>
  </g>

  <!-- UPPER-LEFT SMD COLUMNS (Next to Inductor Can, x=39..61, y=8..50) -->
  <g fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="3.1" text-anchor="middle">
    <!-- Column 1 (x=40): MLCC, 102, 229, 124, 103 -->
    <use href="#aj-smd-c-h" x="40" y="8"/>
    <use href="#aj-smd-r-h" x="40" y="16"/><text x="44.5" y="19.1">102</text>
    <use href="#aj-smd-r-h" x="40" y="24"/><text x="44.5" y="27.1">229</text>
    <use href="#aj-smd-r-h" x="40" y="32"/><text x="44.5" y="35.1">124</text>
    <use href="#aj-smd-r-h" x="40" y="40"/><text x="44.5" y="43.1">103</text>
    <!-- Column 2 (x=53): vertical 753, vertical MLCC, horizontal MLCC, horizontal 100 -->
    <use href="#aj-smd-r-v" x="54" y="10"/><text x="56.1" y="15.5" font-size="2.7">753</text>
    <use href="#aj-smd-c-v" x="54" y="22"/>
    <use href="#aj-smd-c-h" x="52" y="36"/>
    <use href="#aj-smd-r-h" x="52" y="43.5"/><text x="56.5" y="46.6">100</text>
  </g>

  <!-- MIDDLE-LEFT: 3x SOT-23 Transistors (A09T, A7, 2TY) + 0805 Resistors (201, 101, 124, 102) -->
  <g fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="2.9" text-anchor="middle">
    <use href="#aj-sot23" x="6.5" y="54"/><text x="11.6" y="60.2">A09T</text>
    <use href="#aj-smd-r-v" x="19" y="55"/><text x="21.1" y="60.5" fill="#f8fafc" font-size="2.6">201</text>
    <use href="#aj-sot23" x="27" y="52.5"/><text x="32.1" y="58.7">A7</text>
    <use href="#aj-sot23" x="40" y="52.5"/><text x="45.1" y="58.7">2TY</text>
    <!-- Row of 3 Horizontal Resistors below SOT-23s -->
    <use href="#aj-smd-r-h" x="28" y="66"/><text x="32.5" y="69.1" fill="#f8fafc" font-size="3.0">101</text>
    <use href="#aj-smd-r-h" x="40" y="66"/><text x="44.5" y="69.1" fill="#f8fafc" font-size="3.0">124</text>
    <use href="#aj-smd-r-h" x="52" y="66"/><text x="56.5" y="69.1" fill="#f8fafc" font-size="3.0">102</text>
    <use href="#aj-smd-c-h" x="42" y="73"/>
  </g>

  <!-- BOTTOM-LEFT: 2x Radial Electrolytic Capacitors (Top-Down View) + R19 Mode Jumper Pads -->
  <g>
    <!-- Large Electrolytic Capacitor (cx=17.5, cy=77.5, r=12) -->
    <circle cx="17.5" cy="77.5" r="12.2" fill="#0f172a" stroke="#334155" stroke-width="0.7"/>
    <!-- White/Silver Polarity Band on Right Side -->
    <path d="M 23.5 67 A 12 12 0 0 1 28.5 82.5 L 25 81 A 9 9 0 0 0 21 69.5 Z" fill="#e2e8f0"/>
    <circle cx="17.5" cy="77.5" r="9.0" fill="url(#aj-cap-alu)" stroke="#475569" stroke-width="0.5"/>
    <!-- K-Vent Cross Score Lines -->
    <line x1="11" y1="77.5" x2="24" y2="77.5" stroke="#64748b" stroke-width="0.75"/>
    <line x1="17.5" y1="71" x2="17.5" y2="84" stroke="#64748b" stroke-width="0.75"/>

    <!-- Smaller Electrolytic Capacitor (cx=38.5, cy=84, r=7.6) -->
    <circle cx="38.5" cy="84" r="7.6" fill="#0f172a" stroke="#334155" stroke-width="0.6"/>
    <path d="M 42.5 77.5 A 7.5 7.5 0 0 1 45.5 87 L 43.2 86 A 5.5 5.5 0 0 0 40.8 79 Z" fill="#e2e8f0"/>
    <circle cx="38.5" cy="84" r="5.5" fill="url(#aj-cap-alu)" stroke="#475569" stroke-width="0.45"/>
    <line x1="34.5" y1="84" x2="42.5" y2="84" stroke="#64748b" stroke-width="0.6"/>
    <line x1="38.5" y1="80" x2="38.5" y2="88" stroke="#64748b" stroke-width="0.6"/>

    <!-- R19 Silkscreen & Mode Selection Jumper Pads (Bottom-Left) -->
    <text x="27" y="99.5" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.4">R19</text>
    <rect x="33.5" y="93.2" width="16.5" height="8.2" fill="none" stroke="#f8fafc" stroke-width="0.85"/>
    <rect x="35.2" y="95" width="5.2" height="4.6" rx="0.5" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.35"/>
    <rect x="43.0" y="95" width="5.2" height="4.6" rx="0.5" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.35"/>
  </g>

  <!-- TOP-CENTER: SOIC-14 Analog Ultrasonic Conditioning IC (RCWL-9324 / 20240922) -->
  <g transform="translate(65, 8)">
    <!-- 7 Left + 7 Right Gull-Wing Pins -->
    <g fill="#e2e8f0" stroke="#64748b" stroke-width="0.3">
      <rect x="0" y="2.0" width="5.5" height="2.2" rx="0.3"/><rect x="20.5" y="2.0" width="5.5" height="2.2" rx="0.3"/>
      <rect x="0" y="6.8" width="5.5" height="2.2" rx="0.3"/><rect x="20.5" y="6.8" width="5.5" height="2.2" rx="0.3"/>
      <rect x="0" y="11.6" width="5.5" height="2.2" rx="0.3"/><rect x="20.5" y="11.6" width="5.5" height="2.2" rx="0.3"/>
      <rect x="0" y="16.4" width="5.5" height="2.2" rx="0.3"/><rect x="20.5" y="16.4" width="5.5" height="2.2" rx="0.3"/>
      <rect x="0" y="21.2" width="5.5" height="2.2" rx="0.3"/><rect x="20.5" y="21.2" width="5.5" height="2.2" rx="0.3"/>
      <rect x="0" y="26.0" width="5.5" height="2.2" rx="0.3"/><rect x="20.5" y="26.0" width="5.5" height="2.2" rx="0.3"/>
      <rect x="0" y="30.8" width="5.5" height="2.2" rx="0.3"/><rect x="20.5" y="30.8" width="5.5" height="2.2" rx="0.3"/>
    </g>
    <!-- SOIC-14 Molded Body -->
    <rect x="4.8" y="0" width="16.4" height="35" rx="1" fill="#1f2023" stroke="#09090b" stroke-width="0.8"/>
    <circle cx="13" cy="26.5" r="3.4" fill="none" stroke="#52525b" stroke-width="0.5"/>
    <g transform="translate(13, 14) rotate(-90)">
      <text x="0" y="-1.0" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="3.4">RCWL-9324</text>
      <text x="0" y="2.8" text-anchor="middle" fill="#71717a" font-family="monospace" font-weight="bold" font-size="3.1">20240922</text>
    </g>
  </g>

  <!-- CENTER: E01 (103) Resistor + Through-Hole Solder Joints of Back-Side JST-XH Socket -->
  <g>
    <use href="#aj-smd-r-h" x="77.5" y="46.5"/>
    <text x="82" y="49.6" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="2.9">E01</text>
    <use href="#aj-smd-r-h" x="90" y="45"/>
    <text x="94.5" y="48.1" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="2.9">103</text>
    <!-- Two Round Mounting Holes & Two Tinned Solder Pads for Back-Side JST-XH Connector -->
    <circle cx="59.5" cy="55.5" r="2.6" fill="#090d16" stroke="#cbd5e1" stroke-width="0.8"/>
    <rect x="66.5" y="53.2" width="5.5" height="4.4" rx="1" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.4"/>
    <circle cx="80.5" cy="55.5" r="2.2" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.4"/>
    <circle cx="92.5" cy="55.5" r="2.6" fill="#090d16" stroke="#cbd5e1" stroke-width="0.8"/>
  </g>

  <!-- BOTTOM-CENTER: SOIC-16 Ultrasonic Timing / MCU IC (8 Pins Left + 8 Pins Right) -->
  <g transform="translate(64.5, 65)">
    <g fill="#e2e8f0" stroke="#64748b" stroke-width="0.3">
      <rect x="0" y="1.5" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="1.5" width="5.5" height="1.8" rx="0.25"/>
      <rect x="0" y="4.9" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="4.9" width="5.5" height="1.8" rx="0.25"/>
      <rect x="0" y="8.3" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="8.3" width="5.5" height="1.8" rx="0.25"/>
      <rect x="0" y="11.7" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="11.7" width="5.5" height="1.8" rx="0.25"/>
      <rect x="0" y="15.1" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="15.1" width="5.5" height="1.8" rx="0.25"/>
      <rect x="0" y="18.5" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="18.5" width="5.5" height="1.8" rx="0.25"/>
      <rect x="0" y="21.9" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="21.9" width="5.5" height="1.8" rx="0.25"/>
      <rect x="0" y="25.3" width="5.5" height="1.8" rx="0.25"/><rect x="21.5" y="25.3" width="5.5" height="1.8" rx="0.25"/>
    </g>
    <rect x="4.8" y="0" width="17.4" height="28.5" rx="1" fill="#18181b" stroke="#09090b" stroke-width="0.8"/>
    <circle cx="7.5" cy="25.2" r="1.1" fill="#3f3f46"/>
  </g>

  <!-- RIGHT SIDE: SMD Resistor/Capacitor Network + SOT-23 (1F) + HC-49S Metal Crystal Oscillator -->
  <g fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="2.7" text-anchor="middle">
    <!-- Upper-Right Vertical SMD Columns (x=96..114) -->
    <use href="#aj-smd-c-v" x="95.5" y="18"/>
    <use href="#aj-smd-r-v" x="102.5" y="8"/><text x="104.6" y="13.5">204</text>
    <use href="#aj-smd-r-v" x="102.5" y="20"/><text x="104.6" y="25.5">222</text>
    <use href="#aj-smd-r-v" x="102.5" y="32"/><text x="104.6" y="37.5">103</text>
    <use href="#aj-smd-r-v" x="110" y="8"/><text x="112.1" y="13.5">103</text>
    <use href="#aj-smd-c-v" x="110" y="20"/>
    <use href="#aj-smd-r-v" x="110" y="32"/><text x="112.1" y="37.5">124</text>

    <!-- Upper-Right Horizontal SMD Column (x=117) -->
    <use href="#aj-smd-r-h" x="117" y="9"/><text x="121.5" y="12.1">222</text>
    <use href="#aj-smd-c-h" x="117" y="16.5"/>
    <use href="#aj-smd-r-h" x="117" y="24"/><text x="121.5" y="27.1">124</text>
    <use href="#aj-smd-c-h" x="117" y="31.5"/>
    <use href="#aj-smd-r-h" x="117" y="39"/><text x="121.5" y="42.1">205</text>

    <!-- Far-Right Horizontal SMD Stack (x=129, y=21..45) + SOT-23 (1F) -->
    <use href="#aj-smd-r-h" x="129" y="21"/><text x="133.5" y="24.1">222</text>
    <use href="#aj-smd-c-h" x="129" y="28"/>
    <use href="#aj-smd-c-h" x="129" y="35"/>
    <use href="#aj-smd-r-h" x="129" y="42"/><text x="133.5" y="45.1">392</text>
    <use href="#aj-sot23" x="128.5" y="49"/><text x="133.6" y="55.2" fill="#a1a1aa">1F</text>

    <!-- Mid-Right Horizontal Capacitor & Lower-Center Vertical Passives (474, E01) -->
    <use href="#aj-smd-c-h" x="103" y="51"/>
    <use href="#aj-smd-c-v" x="95" y="67"/>
    <use href="#aj-smd-c-v" x="101" y="67"/>
    <use href="#aj-smd-c-v" x="107" y="65"/>
    <use href="#aj-smd-c-v" x="107" y="77"/>
    <use href="#aj-smd-r-v" x="95" y="88"/><text x="97.1" y="93.5">474</text>
    <use href="#aj-smd-c-v" x="101" y="88"/>
    <use href="#aj-smd-r-v" x="107" y="88"/><text x="109.1" y="93.5">E01</text>

    <!-- Oblong Brushed-Steel HC-49S Quartz Crystal Oscillator (x=114..128, y=56..94) -->
    <g transform="translate(114, 56)">
      <rect x="0" y="0" width="14" height="38" rx="7" fill="#cbd5e1" stroke="#475569" stroke-width="0.8"/>
      <rect x="1.6" y="1.8" width="10.8" height="34.4" rx="5.4" fill="url(#aj-xtal-steel)" stroke="#64748b" stroke-width="0.5"/>
      <g transform="translate(7, 19) rotate(-90)">
        <text x="0" y="1.2" text-anchor="middle" fill="#334155" font-family="monospace" font-weight="bold" font-size="3.6">8.000M</text>
      </g>
    </g>

    <!-- Far-Right Stack next to Crystal (103, 103, Status LED, MLCC Cap) -->
    <use href="#aj-smd-r-h" x="130" y="60"/><text x="134.5" y="63.1">103</text>
    <use href="#aj-smd-r-h" x="130" y="67.5"/><text x="134.5" y="70.6">103</text>
    <!-- SMD Status LED -->
    <rect x="129.2" y="74.4" width="10.6" height="5.4" fill="none" stroke="#f8fafc" stroke-width="0.55"/>
    <rect x="130" y="75" width="9" height="4.2" rx="0.4" fill="#e2e8f0"/>
    <rect x="132" y="75.3" width="5" height="3.6" rx="0.6" fill="${ledColor}"/>
    <circle cx="134.5" cy="77.1" r="2.2" fill="${ledGlow}" opacity="0.8"/>
    <use href="#aj-smd-c-h" x="130" y="82.5"/>
  </g>

  <!-- ====================================================================== -->
  <!-- 2. BOTTOM 4-PIN RIGHT-ANGLE HEADER J1 (5V/VCC, Trig/RX, Echo/TX, GND)  -->
  <!--    Exact Pin Coordinates: x = 56, 68, 80, 92, y = 127.0                -->
  <!-- ====================================================================== -->
  <g>
    <text x="48" y="99" text-anchor="end" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="4.8">J1</text>
    <!-- Silkscreen Pin Labels from AJ-SR04M-bottom view.jpg (RX / TX & 5V / Trig / Echo / GND) -->
    <g font-family="sans-serif" font-weight="800" text-anchor="middle">
      <text x="68" y="89.5" fill="#bae6fd" font-size="4.0">RX</text>
      <text x="80" y="89.5" fill="#bae6fd" font-size="4.0">TX</text>
      <text x="56" y="94.2" fill="#ffffff" font-size="4.5">5V</text>
      <text x="68" y="94.2" fill="#ffffff" font-size="4.5">Trig</text>
      <text x="80" y="94.2" fill="#ffffff" font-size="4.5">Echo</text>
      <text x="92" y="94.2" fill="#ffffff" font-size="4.5">GND</text>
    </g>
    <!-- Black 4-Pin Plastic Shroud along Bottom Edge -->
    <rect x="50" y="95.5" width="48" height="9.5" rx="1.2" fill="#18181b" stroke="#3f3f46" stroke-width="0.7"/>
    <rect x="51.2" y="96.2" width="10" height="8" rx="0.6" fill="#27272a"/>
    <rect x="63.2" y="96.2" width="10" height="8" rx="0.6" fill="#27272a"/>
    <rect x="75.2" y="96.2" width="10" height="8" rx="0.6" fill="#27272a"/>
    <rect x="87.2" y="96.2" width="10" height="8" rx="0.6" fill="#27272a"/>
    <!-- 4 Bent Metallic Male Header Pins Extending to y=127.0 -->
    <g>
      <!-- Pin 1: VCC (5V) at x=56 -->
      <rect x="54.6" y="99" width="2.8" height="29" rx="0.8" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.4"/>
      <circle cx="56" cy="127" r="2.2" fill="#eab308" stroke="#713f12" stroke-width="0.5"/>
      <!-- Pin 2: TRIG (RX) at x=68 -->
      <rect x="66.6" y="99" width="2.8" height="29" rx="0.8" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.4"/>
      <circle cx="68" cy="127" r="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.5"/>
      <!-- Pin 3: ECHO (TX) at x=80 -->
      <rect x="78.6" y="99" width="2.8" height="29" rx="0.8" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.4"/>
      <circle cx="80" cy="127" r="2.2" fill="#34d399" stroke="#047857" stroke-width="0.5"/>
      <!-- Pin 4: GND at x=92 -->
      <rect x="90.6" y="99" width="2.8" height="29" rx="0.8" fill="url(#aj-can-silver)" stroke="#475569" stroke-width="0.4"/>
      <circle cx="92" cy="127" r="2.2" fill="#94a3b8" stroke="#334155" stroke-width="0.5"/>
    </g>
  </g>

  <!-- ====================================================================== -->
  <!-- 3. RIGHT SIDE: BACK-SIDE AJ-SR04M SILKSCREEN + WHITE 2-PIN JST-XH      -->
  <!--    SOCKET + COAXIAL WATERPROOF TRANSDUCER PROBE & TELEMETRY (x=149..203)-->
  <!-- ====================================================================== -->
  <g transform="translate(149, 3)">
    <!-- Mini Back-View Inset Header & JST-XH 2.54mm White Socket -->
    <rect x="0" y="0" width="54" height="102" rx="3" fill="#062042" stroke="#1e3a8a" stroke-width="1"/>
    <text x="27" y="10.5" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="800" font-size="7.2" letter-spacing="0.4">AJ-SR04M</text>

    <!-- White 2-Pin JST-XH Shrouded Connector (from AJ-SR04M-bottom view.jpg) -->
    <g transform="translate(11, 14)">
      <circle cx="-2.5" cy="9" r="2.0" fill="#090d16" stroke="#cbd5e1" stroke-width="0.7"/>
      <circle cx="34.5" cy="9" r="2.0" fill="#090d16" stroke="#cbd5e1" stroke-width="0.7"/>
      <rect x="0" y="0" width="32" height="18" rx="1.5" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.8"/>
      <rect x="3" y="3.5" width="26" height="11.5" rx="0.8" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>
      <rect x="4" y="0" width="6" height="2.5" fill="#e2e8f0"/>
      <rect x="22" y="0" width="6" height="2.5" fill="#e2e8f0"/>
      <!-- 2 Square Metal Contact Pins inside JST-XH -->
      <rect x="9.5" y="7.5" width="2.8" height="2.8" fill="#334155" stroke="#f8fafc" stroke-width="0.4"/>
      <rect x="19.5" y="7.5" width="2.8" height="2.8" fill="#334155" stroke="#f8fafc" stroke-width="0.4"/>
    </g>

    <!-- Coaxial Cable Linking JST-XH Socket to Waterproof Ultrasonic Probe -->
    <path d="M 27 32 L 27 42" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M 27 32 L 27 42" stroke="#475569" stroke-width="1.3" stroke-linecap="round"/>

    <!-- Waterproof Cylindrical Transducer Probe Head -->
    <g transform="translate(27, 60)">
      <polygon points="-18,-9 -9,-18 9,-18 18,-9 18,9 9,18 -9,18 -18,9" fill="#1e293b" stroke="#64748b" stroke-width="0.9"/>
      <circle cx="0" cy="0" r="15.5" fill="url(#aj-probe-bezel)" stroke="${ringColor}" stroke-width="1.5"/>
      <circle cx="0" cy="0" r="11.2" fill="#0f172a" stroke="#334155" stroke-width="0.9"/>
      <circle cx="0" cy="0" r="7.2" fill="#1e293b" stroke="#475569" stroke-width="0.6"/>
      <circle cx="0" cy="0" r="2.8" fill="${ringColor}"/>
      ${!isErr && isActiveSensor ? `<circle cx="0" cy="0" r="18.2" fill="none" stroke="${waveColor}" stroke-width="0.85" stroke-dasharray="2.2,1.8"/>` : ""}
    </g>

    <!-- Live Sensor ID, Status & Water Level Readout Badge -->
    <rect x="3" y="81" width="48" height="18" rx="2" fill="#020617" stroke="${statusStroke}" stroke-width="0.8"/>
    <text x="27" y="88.5" text-anchor="middle" fill="${ringColor}" font-family="monospace" font-weight="bold" font-size="5.6">${uid} · ${statusText}</text>
    <text x="27" y="96.2" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="5.8">${lvlStr}cm</text>
  </g>
</svg>`;
    }

    export function renderOfflineAjSr04mSvg(isErr, isActiveSensor, lvl = 165.0, dist = 95.0, partId = "US1") {
      return renderAjSr04mPureSvg(partId, isErr, isActiveSensor, lvl, dist);
    }
    window.renderAjSr04mPureSvg = renderAjSr04mPureSvg;
    window.renderOfflineAjSr04mSvg = renderOfflineAjSr04mSvg;

    // ========================================================================
    // OFFICIAL @wokwi/elements (https://github.com/wokwi/wokwi-elements) ENGINE
    // ========================================================================
    export const WOKWI_ELEMENT_NATURAL_SIZES = {
      "wokwi-arduino-mega":            { w: 392.6, h: 201.6, portrait: false },
      "wokwi-arduino-uno":             { w: 274.3, h: 201.6, portrait: false },
      "wokwi-arduino-nano":            { w: 172.0, h: 69.2,  portrait: false },
      "wokwi-esp32-devkit-v1":         { w: 111.5, h: 213.9, portrait: true  },
      "wokwi-pi-pico":                 { w: 79.4,  h: 192.8, portrait: true  },
      "wokwi-attiny85":                { w: 38.0,  h: 36.0,  portrait: false },
      "wokwi-franzininho":             { w: 120.0, h: 210.0, portrait: true  },
      "wokwi-nano-rp2040-connect":     { w: 170.0, h: 68.0,  portrait: false },
      "wokwi-hc-sr04":                 { w: 172.0, h: 100.0, portrait: false },
      "wokwi-ssd1306":                 { w: 135.3, h: 105.1, portrait: false },
      "wokwi-lcd1602":                 { w: 302.4, h: 136.1, portrait: false },
      "wokwi-lcd2004":                 { w: 370.4, h: 226.8, portrait: false },
      "wokwi-ds1307":                  { w: 75.6,  h: 75.6,  portrait: false },
      "wokwi-slide-switch":            { w: 43.8,  h: 34.0,  portrait: false },
      "wokwi-pushbutton":              { w: 68.0,  h: 46.0,  portrait: false },
      "wokwi-pushbutton-6mm":          { w: 34.0,  h: 34.0,  portrait: false },
      "wokwi-led":                     { w: 38.0,  h: 50.0,  portrait: false },
      "wokwi-rgb-led":                 { w: 40.0,  h: 56.0,  portrait: false },
      "wokwi-neopixel":                { w: 28.0,  h: 28.0,  portrait: false },
      "wokwi-led-ring":                { w: 140.0, h: 140.0, portrait: false },
      "wokwi-led-bar-graph":           { w: 96.0,  h: 38.0,  portrait: false },
      "wokwi-7segment":                { w: 50.0,  h: 72.0,  portrait: false },
      "wokwi-buzzer":                  { w: 68.0,  h: 88.0,  portrait: false },
      "wokwi-ks2e-m-dc5":              { w: 78.0,  h: 40.0,  portrait: false },
      "wokwi-relay-module":            { w: 162.0, h: 102.0, portrait: false },
      "wokwi-microsd-card":            { w: 110.0, h: 95.0,  portrait: false },
      "wokwi-resistor":                { w: 60.0,  h: 20.0,  portrait: false },
      "wokwi-dht22":                   { w: 58.0,  h: 110.0, portrait: false },
      "wokwi-ntc-temperature-sensor":  { w: 120.0, h: 56.0,  portrait: false },
      "wokwi-potentiometer":           { w: 76.0,  h: 76.0,  portrait: false },
      "wokwi-slide-potentiometer":     { w: 168.0, h: 52.0,  portrait: false },
      "wokwi-servo":                   { w: 125.0, h: 95.0,  portrait: false },
      "wokwi-stepper-motor":           { w: 160.0, h: 160.0, portrait: false },
      "wokwi-biaxial-stepper":         { w: 140.0, h: 140.0, portrait: false },
      "wokwi-membrane-keypad":         { w: 260.0, h: 300.0, portrait: false },
      "wokwi-ky-040":                  { w: 100.0, h: 76.0,  portrait: false },
      "wokwi-dip-switch-8":            { w: 84.0,  h: 40.0,  portrait: false },
      "wokwi-pir-motion-sensor":       { w: 120.0, h: 120.0, portrait: false },
      "wokwi-photoresistor-sensor":    { w: 130.0, h: 56.0,  portrait: false },
      "wokwi-flame-sensor":            { w: 135.0, h: 56.0,  portrait: false },
      "wokwi-gas-sensor":              { w: 120.0, h: 90.0,  portrait: false },
      "wokwi-heart-beat-sensor":       { w: 90.0,  h: 60.0,  portrait: false },
      "wokwi-big-sound-sensor":        { w: 140.0, h: 64.0,  portrait: false },
      "wokwi-small-sound-sensor":      { w: 130.0, h: 56.0,  portrait: false },
      "wokwi-mpu6050":                 { w: 80.0,  h: 60.0,  portrait: false },
      "wokwi-hx711":                   { w: 130.0, h: 80.0,  portrait: false },
      "wokwi-ir-receiver":             { w: 60.0,  h: 80.0,  portrait: false },
      "wokwi-ir-remote":               { w: 170.0, h: 360.0, portrait: false },
      "wokwi-analog-joystick":         { w: 100.0, h: 130.0, portrait: false },
      "wokwi-tilt-switch":             { w: 120.0, h: 52.0,  portrait: false }
    };

    export const ESP32_C3_SUPERMINI_PURE_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 253.332 331\" width=\"100%\" height=\"100%\" style=\"width:100%;height:100%;display:block;overflow:visible;\"><defs><radialGradient xmlns=\"http://www.w3.org/2000/svg\" id=\"authored-a-pad-face\" gradientUnits=\"objectBoundingBox\" cx=\"0.42\" cy=\"0.38\" r=\"0.72\"><stop offset=\"0\" stop-color=\"#f0e6c2\" /><stop offset=\"1\" stop-color=\"#a18a52\" /></radialGradient><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-antenna-ceramic-block\"><g id=\"authored-a-antenna-ceramic-block\" transform=\"translate(5911.08 56.296)\"><rect x=\"0.704\" y=\"0.704\" width=\"90.777\" height=\"30.259\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"91.481\" height=\"30.963\" rx=\"1.689\" fill=\"#e8d5cf\" /><rect x=\"0\" y=\"0\" width=\"8.726\" height=\"30.963\" fill=\"#999999\" /><rect x=\"82.755\" y=\"0\" width=\"8.726\" height=\"30.963\" fill=\"#999999\" /><rect x=\"13.37\" y=\"13.23\" width=\"64.74\" height=\"4.504\" fill=\"#d8bdb5\" /><rect x=\"8.726\" y=\"0.844\" width=\"74.029\" height=\"1.267\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-button-tactile-3730\"><g id=\"authored-a-button-tactile-3730\" transform=\"translate(50638.252 56.296)\"><rect x=\"-5.63\" y=\"11.189\" width=\"9.852\" height=\"19.844\" fill=\"#e2e3e5\" /><rect x=\"47.852\" y=\"11.189\" width=\"9.852\" height=\"19.844\" fill=\"#e2e3e5\" /><rect x=\"0.704\" y=\"0.704\" width=\"52.074\" height=\"42.222\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"52.074\" height=\"42.222\" rx=\"3.518\" fill=\"#8f9296\" /><circle cx=\"26.037\" cy=\"21.111\" r=\"14.778\" fill=\"#1a1a1a\" /><circle cx=\"26.037\" cy=\"21.111\" r=\"12.667\" fill=\"#4a4d55\" /><rect x=\"5.63\" y=\"1.689\" width=\"40.815\" height=\"0.985\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-chip-0201-diode\"><g id=\"authored-a-chip-0201-diode\" transform=\"translate(24826.536 56.296)\"><rect x=\"-2.815\" y=\"-1.056\" width=\"5.137\" height=\"6.333\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"6.122\" y=\"-1.056\" width=\"5.137\" height=\"6.333\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"0.704\" y=\"0.704\" width=\"8.444\" height=\"4.222\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"8.444\" height=\"4.222\" rx=\"0.422\" fill=\"#202024\" /><rect x=\"0\" y=\"0\" width=\"2.027\" height=\"4.222\" rx=\"0.422\" fill=\"#b3b3b3\" /><rect x=\"6.418\" y=\"0\" width=\"2.027\" height=\"4.222\" rx=\"0.422\" fill=\"#b3b3b3\" /><rect x=\"2.59\" y=\"0.704\" width=\"3.265\" height=\"0.591\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-chip-0201-mlcc\"><g id=\"authored-a-chip-0201-mlcc\" transform=\"translate(24038.392 56.296)\"><rect x=\"-2.815\" y=\"-1.056\" width=\"5.137\" height=\"6.333\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"6.122\" y=\"-1.056\" width=\"5.137\" height=\"6.333\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"0.704\" y=\"0.704\" width=\"8.444\" height=\"4.222\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"8.444\" height=\"4.222\" rx=\"0.422\" fill=\"#cfcabf\" /><rect x=\"0\" y=\"0\" width=\"2.027\" height=\"4.222\" rx=\"0.422\" fill=\"#b3b3b3\" /><rect x=\"6.418\" y=\"0\" width=\"2.027\" height=\"4.222\" rx=\"0.422\" fill=\"#b3b3b3\" /><rect x=\"2.59\" y=\"0.704\" width=\"3.265\" height=\"0.591\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-chip-0201-res-black\"><g id=\"authored-a-chip-0201-res-black\" transform=\"translate(24432.464 56.296)\"><rect x=\"-2.815\" y=\"-1.056\" width=\"5.137\" height=\"6.333\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"6.122\" y=\"-1.056\" width=\"5.137\" height=\"6.333\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"0.704\" y=\"0.704\" width=\"8.444\" height=\"4.222\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"8.444\" height=\"4.222\" rx=\"0.422\" fill=\"#35353a\" /><rect x=\"0\" y=\"0\" width=\"2.027\" height=\"4.222\" rx=\"0.422\" fill=\"#b3b3b3\" /><rect x=\"6.418\" y=\"0\" width=\"2.027\" height=\"4.222\" rx=\"0.422\" fill=\"#b3b3b3\" /><rect x=\"2.59\" y=\"0.704\" width=\"3.265\" height=\"0.591\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-chip-0402-mlcc\"><g id=\"authored-a-chip-0402-mlcc\" transform=\"translate(25614.68 56.296)\"><rect x=\"-3.518\" y=\"-1.056\" width=\"7.389\" height=\"9.148\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"10.204\" y=\"-1.056\" width=\"7.389\" height=\"9.148\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"0.704\" y=\"0.704\" width=\"14.074\" height=\"7.037\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"14.074\" height=\"7.037\" rx=\"0.704\" fill=\"#cfcabf\" /><rect x=\"0\" y=\"0\" width=\"3.378\" height=\"7.037\" rx=\"0.704\" fill=\"#b3b3b3\" /><rect x=\"10.696\" y=\"0\" width=\"3.378\" height=\"7.037\" rx=\"0.704\" fill=\"#b3b3b3\" /><rect x=\"3.941\" y=\"0.704\" width=\"6.193\" height=\"0.985\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-chip-0603-res-black\"><g id=\"authored-a-chip-0603-res-black\" transform=\"translate(27585.04 56.296)\"><rect x=\"-4.222\" y=\"-1.056\" width=\"10.415\" height=\"13.37\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"16.326\" y=\"-1.056\" width=\"10.415\" height=\"13.37\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"0.704\" y=\"0.704\" width=\"22.518\" height=\"11.259\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"22.518\" height=\"11.259\" rx=\"1.126\" fill=\"#35353a\" /><rect x=\"0\" y=\"0\" width=\"5.404\" height=\"11.259\" rx=\"1.126\" fill=\"#b3b3b3\" /><rect x=\"17.114\" y=\"0\" width=\"5.404\" height=\"11.259\" rx=\"1.126\" fill=\"#b3b3b3\" /><rect x=\"5.967\" y=\"0.704\" width=\"10.584\" height=\"1.576\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-connector-usb-c\"><g id=\"authored-a-connector-usb-c\" transform=\"translate(2167.396 56.296)\"><g transform=\"translate(1.407 1.407) scale(0.98630 0.98881)\" opacity=\"0.45\"><path d=\"M 4.504 0 L 14.074 0 L 14.074 2.815 L 21.111 2.815 L 21.111 0 L 95.703 0 Q 102.74 0 102.74 7.037 L 102.74 118.785 Q 102.74 125.822 95.703 125.822 L 21.111 125.822 L 21.111 123.007 L 14.074 123.007 L 14.074 125.822 L 4.504 125.822 Q 2.393 125.822 2.393 123.71 L 2.393 2.111 Q 2.393 0 4.504 0 Z\" fill=\"#4d4d4d\" /></g><rect x=\"0\" y=\"57.281\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"64.318\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"50.244\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"71.355\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"43.207\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"78.392\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"36.17\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"85.429\" width=\"5.63\" height=\"4.222\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"24.207\" width=\"5.63\" height=\"8.444\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"93.17\" width=\"5.63\" height=\"8.444\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"12.948\" width=\"5.63\" height=\"8.444\" fill=\"#c0c0c0\" /><rect x=\"0\" y=\"104.429\" width=\"5.63\" height=\"8.444\" fill=\"#c0c0c0\" /><path d=\"M 4.504 0 L 14.074 0 L 14.074 2.815 L 21.111 2.815 L 21.111 0 L 95.703 0 Q 102.74 0 102.74 7.037 L 102.74 118.785 Q 102.74 125.822 95.703 125.822 L 21.111 125.822 L 21.111 123.007 L 14.074 123.007 L 14.074 125.822 L 4.504 125.822 Q 2.393 125.822 2.393 123.71 L 2.393 2.111 Q 2.393 0 4.504 0 Z\" fill=\"#cccccc\" /><rect x=\"2.393\" y=\"2.111\" width=\"5.911\" height=\"121.599\" fill=\"#a9a9a9\" /><rect x=\"8.304\" y=\"4.222\" width=\"0.704\" height=\"117.377\" fill=\"#b0b0b0\" /><rect x=\"3.237\" y=\"22.589\" width=\"4.222\" height=\"21.815\" fill=\"#333333\" /><rect x=\"3.237\" y=\"81.418\" width=\"4.222\" height=\"21.815\" fill=\"#333333\" /><rect x=\"19.704\" y=\"57.563\" width=\"1.407\" height=\"10.696\" fill=\"#333333\" /><rect x=\"19.704\" y=\"57.563\" width=\"5.63\" height=\"1.407\" fill=\"#333333\" /><rect x=\"19.704\" y=\"66.852\" width=\"5.63\" height=\"1.407\" fill=\"#333333\" /><rect x=\"14.074\" y=\"2.815\" width=\"7.037\" height=\"1.126\" fill=\"#949494\" /><rect x=\"14.074\" y=\"121.881\" width=\"7.037\" height=\"1.126\" fill=\"#949494\" /><rect x=\"100.77\" y=\"4.222\" width=\"1.126\" height=\"117.377\" fill=\"#b0b0b0\" /><rect x=\"9.852\" y=\"1.407\" width=\"84.444\" height=\"1.267\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-crystal-3225\"><g id=\"authored-a-crystal-3225\" transform=\"translate(6305.152 56.296)\"><rect x=\"0.704\" y=\"0.704\" width=\"44.333\" height=\"34.481\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"45.037\" height=\"35.185\" rx=\"5.911\" fill=\"#b3b3b3\" /><rect x=\"3.659\" y=\"3.659\" width=\"37.718\" height=\"27.867\" rx=\"4.222\" fill=\"#999999\" /><rect x=\"0\" y=\"0\" width=\"9.852\" height=\"8.726\" fill=\"#666666\" /><rect x=\"0\" y=\"26.459\" width=\"9.852\" height=\"8.726\" fill=\"#666666\" /><rect x=\"35.185\" y=\"0\" width=\"9.852\" height=\"8.726\" fill=\"#666666\" /><rect x=\"35.185\" y=\"26.459\" width=\"9.852\" height=\"8.726\" fill=\"#666666\" /><rect x=\"5.63\" y=\"2.533\" width=\"33.778\" height=\"1.407\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-header-pad-keyhole-short\"><g id=\"authored-a-header-pad-keyhole-short\" transform=\"translate(4531.828 56.296)\"><rect x=\"-10.837\" y=\"14.074\" width=\"21.674\" height=\"5.348\" fill=\"#000000\" opacity=\"0\" /><path d=\"M -10.837 -19.422 L -7.037 -19.422 A 7.037 7.037 0 0 0 7.037 -19.422 L 10.837 -19.422 L 10.837 3.237 A 10.837 10.837 0 0 1 -10.837 3.237 Z\" fill=\"url(#authored-a-pad-face)\" /><circle cx=\"0\" cy=\"0\" r=\"6.615\" fill=\"#1a1a1a\" /><path d=\"M -6.615 0 A 6.615 6.615 0 0 0 6.615 0\" fill=\"none\" stroke=\"#a4a39b\" stroke-width=\"1.267\" /><rect x=\"-10.837\" y=\"-17.733\" width=\"1.267\" height=\"20.97\" fill=\"#ffffff\" opacity=\"0.16\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-ic-qfn32-5mm\"><g id=\"authored-a-ic-qfn32-5mm\" transform=\"translate(788.144 56.296)\"><rect x=\"-3.941\" y=\"8.726\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"8.726\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"8.726\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"8.726\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"-3.941\" y=\"15.763\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"15.763\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"15.763\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"15.763\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"-3.941\" y=\"22.8\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"22.8\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"22.8\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"22.8\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"-3.941\" y=\"29.837\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"29.837\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"29.837\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"29.837\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"-3.941\" y=\"36.874\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"36.874\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"36.874\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"36.874\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"-3.941\" y=\"43.911\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"43.911\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"43.911\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"43.911\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"-3.941\" y=\"50.948\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"50.948\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"50.948\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"50.948\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"-3.941\" y=\"57.985\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"67.555\" y=\"57.985\" width=\"6.756\" height=\"3.659\" fill=\"#b3b3b3\" /><rect x=\"57.985\" y=\"-3.941\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"57.985\" y=\"67.555\" width=\"3.659\" height=\"6.756\" fill=\"#b3b3b3\" /><rect x=\"0.704\" y=\"0.704\" width=\"70.37\" height=\"70.37\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"70.37\" height=\"70.37\" rx=\"1.689\" fill=\"#333333\" /><rect x=\"3.096\" y=\"3.096\" width=\"64.177\" height=\"64.177\" rx=\"1.126\" fill=\"#1a1a1a\" /><rect x=\"3.096\" y=\"3.096\" width=\"64.177\" height=\"0.985\" fill=\"#ffffff\" opacity=\"0.2\" /><circle cx=\"8.796\" cy=\"8.796\" r=\"2.674\" fill=\"#666666\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-led-0402\"><g id=\"authored-a-led-0402\" transform=\"translate(49850.108 56.296)\"><rect x=\"-4.222\" y=\"-1.056\" width=\"8.093\" height=\"9.148\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"10.204\" y=\"-1.056\" width=\"8.093\" height=\"9.148\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"0.844\" y=\"0.844\" width=\"14.074\" height=\"7.037\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"14.074\" height=\"7.037\" rx=\"0.844\" fill=\"#e8332a\" /><rect x=\"0\" y=\"0\" width=\"2.815\" height=\"7.037\" rx=\"0.844\" fill=\"#b3b3b3\" /><rect x=\"0.957\" y=\"1.126\" width=\"0.45\" height=\"4.785\" fill=\"#ffffff\" opacity=\"0.5\" /><rect x=\"11.259\" y=\"0\" width=\"2.815\" height=\"7.037\" rx=\"0.844\" fill=\"#b3b3b3\" /><rect x=\"12.216\" y=\"1.126\" width=\"0.45\" height=\"4.785\" fill=\"#ffffff\" opacity=\"0.5\" /><rect x=\"9.993\" y=\"0\" width=\"0.844\" height=\"7.037\" fill=\"#1a1a1a\" opacity=\"0.55\" /><rect x=\"3.378\" y=\"0.563\" width=\"7.318\" height=\"1.126\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><g xmlns=\"http://www.w3.org/2000/svg\" id=\"part-sot23-5\"><g id=\"authored-a-ic-sot23-5\" transform=\"translate(11231.052 56.296)\"><rect x=\"4.222\" y=\"-8.444\" width=\"5.63\" height=\"11.259\" fill=\"#b3b3b3\" /><rect x=\"17.593\" y=\"-8.444\" width=\"5.63\" height=\"11.259\" fill=\"#b3b3b3\" /><rect x=\"30.963\" y=\"-8.444\" width=\"5.63\" height=\"11.259\" fill=\"#b3b3b3\" /><rect x=\"4.222\" y=\"19.704\" width=\"5.63\" height=\"11.259\" fill=\"#b3b3b3\" /><rect x=\"30.963\" y=\"19.704\" width=\"5.63\" height=\"11.259\" fill=\"#b3b3b3\" /><rect x=\"0.704\" y=\"0.704\" width=\"40.815\" height=\"22.518\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"40.815\" height=\"22.518\" rx=\"1.689\" fill=\"#333333\" /><rect x=\"2.111\" y=\"1.407\" width=\"36.592\" height=\"1.126\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g></defs><g transform=\"translate(0 14.054)\"><g xmlns=\"http://www.w3.org/2000/svg\" transform=\"translate(0 316.946) rotate(-90)\"><path d=\"M 11.259 0 L 37.155 0 A 7.037 7.037 0 0 0 51.229 0 L 72.903 0 A 7.037 7.037 0 0 0 86.977 0 L 108.651 0 A 7.037 7.037 0 0 0 122.725 0 L 144.399 0 A 7.037 7.037 0 0 0 158.473 0 L 180.147 0 A 7.037 7.037 0 0 0 194.221 0 L 215.895 0 A 7.037 7.037 0 0 0 229.969 0 L 251.643 0 A 7.037 7.037 0 0 0 265.717 0 L 287.391 0 A 7.037 7.037 0 0 0 301.465 0 L 305.687 0 A 11.259 11.259 0 0 1 316.946 11.259 L 316.946 242.073 A 11.259 11.259 0 0 1 305.687 253.332 L 301.465 253.332 A 7.037 7.037 0 0 0 287.391 253.332 L 265.717 253.332 A 7.037 7.037 0 0 0 251.643 253.332 L 229.969 253.332 A 7.037 7.037 0 0 0 215.895 253.332 L 194.221 253.332 A 7.037 7.037 0 0 0 180.147 253.332 L 158.473 253.332 A 7.037 7.037 0 0 0 144.399 253.332 L 122.725 253.332 A 7.037 7.037 0 0 0 108.651 253.332 L 86.977 253.332 A 7.037 7.037 0 0 0 72.903 253.332 L 51.229 253.332 A 7.037 7.037 0 0 0 37.155 253.332 L 11.259 253.332 A 11.259 11.259 0 0 1 0 242.073 L 0 11.259 A 11.259 11.259 0 0 1 11.259 0 Z\" fill=\"#1a1a1a\" stroke=\"#000000\" stroke-width=\"1\" /><g class=\"bpad warn\" data-slot=\"L1\" data-gpio=\"5\" data-caps=\"adc spi pwm\" data-labels=\"IO5 A5 MISO\" data-note=\"GPIO, ADC pin, SPI Master In Slave Out, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4237.4001 -36.8739)\" /><circle class=\"ring\" cx=\"294.428\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad pwr\" data-slot=\"R1\" data-gpio=\"\" data-caps=\"\" data-labels=\"5V\" data-note=\"5V power input for the board\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4237.4001 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"294.428\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad warn\" data-slot=\"L2\" data-gpio=\"6\" data-caps=\"spi pwm\" data-labels=\"IO6 MOSI\" data-note=\"GPIO, SPI Master Out Slave In, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4273.1481 -36.8739)\" /><circle class=\"ring\" cx=\"258.68\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad pwr\" data-slot=\"R2\" data-gpio=\"\" data-caps=\"\" data-labels=\"GND\" data-note=\"Ground connection\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4273.1481 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"258.68\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad warn\" data-slot=\"L3\" data-gpio=\"7\" data-caps=\"spi pwm\" data-labels=\"IO7 SS\" data-note=\"GPIO, SPI Slave Select, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4308.896 -36.8739)\" /><circle class=\"ring\" cx=\"222.932\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad pwr\" data-slot=\"R3\" data-gpio=\"\" data-caps=\"\" data-labels=\"3V3 3.3V\" data-note=\"3.3V power output\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4308.896 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"222.932\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad warn\" data-slot=\"L4\" data-gpio=\"8\" data-caps=\"i2c pwm\" data-labels=\"IO8 SDA\" data-note=\"GPIO, I2C Data line, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4344.644 -36.8739)\" /><circle class=\"ring\" cx=\"187.184\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad warn\" data-slot=\"R4\" data-gpio=\"4\" data-caps=\"adc spi pwm\" data-labels=\"IO4 A4 SCK\" data-note=\"ADC1_CH4; SPI SCK; PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4344.644 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"187.184\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad warn\" data-slot=\"L5\" data-gpio=\"9\" data-caps=\"i2c pwm\" data-labels=\"IO9 SCL\" data-note=\"GPIO, I2C Clock line, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4380.392 -36.8739)\" /><circle class=\"ring\" cx=\"151.436\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad safe\" data-slot=\"R5\" data-gpio=\"3\" data-caps=\"adc pwm\" data-labels=\"IO3 A3\" data-note=\"GPIO, ADC pin, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4380.392 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"151.436\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad safe\" data-slot=\"L6\" data-gpio=\"10\" data-caps=\"pwm\" data-labels=\"IO10\" data-note=\"General-purpose GPIO\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4416.1399 -36.8739)\" /><circle class=\"ring\" cx=\"115.688\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad warn\" data-slot=\"R6\" data-gpio=\"2\" data-caps=\"adc pwm\" data-labels=\"IO2 A2\" data-note=\"GPIO, ADC pin, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4416.1399 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"115.688\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad sys\" data-slot=\"L7\" data-gpio=\"20\" data-caps=\"uart\" data-labels=\"IO20 RX\" data-note=\"GPIO, UART Receive (secondary)\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4451.8879 -36.8739)\" /><circle class=\"ring\" cx=\"79.94\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad safe\" data-slot=\"R7\" data-gpio=\"1\" data-caps=\"adc pwm\" data-labels=\"IO1 A1\" data-note=\"GPIO, ADC pin, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4451.8879 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"79.94\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad sys\" data-slot=\"L8\" data-gpio=\"21\" data-caps=\"uart\" data-labels=\"IO21 TX\" data-note=\"GPIO, UART Transmit\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4487.6358 -36.8739)\" /><circle class=\"ring\" cx=\"44.192\" cy=\"19.422\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><g class=\"bpad safe\" data-slot=\"R8\" data-gpio=\"0\" data-caps=\"adc pwm\" data-labels=\"IO0 A0\" data-note=\"GPIO, ADC pin, PWM\" tabindex=\"0\"><use href=\"#part-header-pad-keyhole-short\" transform=\"translate(-4487.6358 177.6139) rotate(180 4531.8282 56.296)\" /><circle class=\"ring\" cx=\"44.192\" cy=\"233.91\" r=\"24.277\" fill=\"none\" stroke=\"none\" style=\"stroke-width:4.273\" /></g><use href=\"#part-connector-usb-c\" transform=\"translate(-1939.2564 7.459)\" /><use href=\"#part-button-tactile-3730\" transform=\"translate(-50471.7597 13.722) rotate(90 50664.292 77.759)\" /><use href=\"#part-button-tactile-3730\" transform=\"translate(-50471.7597 84.092) rotate(90 50664.292 77.759)\" /><use href=\"#part-ic-qfn32-5mm\" transform=\"translate(-717.0703 39.4072) rotate(45 823.329 91.481)\" /><use href=\"#part-crystal-3225\" transform=\"translate(-6260.6782 -8.4444) rotate(90 6327.6704 73.8885)\" /><use href=\"#part-antenna-ceramic-block\" transform=\"translate(-5938.5244 54.8885) rotate(90 5956.8206 71.7775)\" /><use href=\"#part-sot23-5\" transform=\"translate(-11115.9972 -10.5558) rotate(90 11251.8113 67.5555)\" /><g transform=\"translate(-49696.4211 116.5332) rotate(90 49857.1462 59.814)\"><g transform=\"translate(49850.108 56.296)\"><rect x=\"-4.222\" y=\"-1.056\" width=\"8.093\" height=\"9.148\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"10.204\" y=\"-1.056\" width=\"8.093\" height=\"9.148\" rx=\"0.704\" fill=\"#e2e3e5\" /><rect x=\"0.844\" y=\"0.844\" width=\"14.074\" height=\"7.037\" fill=\"#4d4d4d\" /><rect x=\"0\" y=\"0\" width=\"14.074\" height=\"7.037\" rx=\"0.844\" fill=\"#3a7bd5\" /><rect x=\"0\" y=\"0\" width=\"2.815\" height=\"7.037\" rx=\"0.844\" fill=\"#b3b3b3\" /><rect x=\"0.957\" y=\"1.126\" width=\"0.45\" height=\"4.785\" fill=\"#ffffff\" opacity=\"0.5\" /><rect x=\"11.259\" y=\"0\" width=\"2.815\" height=\"7.037\" rx=\"0.844\" fill=\"#b3b3b3\" /><rect x=\"12.216\" y=\"1.126\" width=\"0.45\" height=\"4.785\" fill=\"#ffffff\" opacity=\"0.5\" /><rect x=\"9.993\" y=\"0\" width=\"0.844\" height=\"7.037\" fill=\"#1a1a1a\" opacity=\"0.55\" /><rect x=\"3.378\" y=\"0.563\" width=\"7.318\" height=\"1.126\" fill=\"#ffffff\" opacity=\"0.2\" /></g></g><use href=\"#part-chip-0402-mlcc\" transform=\"translate(-25455.6444 -12.6661) rotate(90 25621.7176 59.814)\" /><use href=\"#part-chip-0402-mlcc\" transform=\"translate(-25314.2007 -14.9179) rotate(90 25621.7176 59.814)\" /><use href=\"#part-chip-0603-res-black\" transform=\"translate(-27306.3735 -17.0289)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24670.0326 36.3115)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24670.0326 45.1781)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24670.0326 93.7334)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24670.0326 102.0371)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24773.758 51.3707)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24777.1358 89.089) rotate(135 24830.7577 58.4065)\" /><use href=\"#part-chip-0201-res-black\" transform=\"translate(-24369.6952 119.7703)\" /><use href=\"#part-chip-0201-mlcc\" transform=\"translate(-23975.6229 129.4814)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24709.0176 148.0591)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24670.0326 134.1258)\" /><use href=\"#part-led-0402\" transform=\"translate(-49613.666 -14.9179)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24568.9813 -13.5104) rotate(90 24830.7577 58.4065)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24549.8407 142.8517) rotate(90 24830.7577 58.4065)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24557.5814 142.8517) rotate(90 24830.7577 58.4065)\" /><use href=\"#part-chip-0402-mlcc\" transform=\"translate(-25515.4589 -10.555) rotate(90 25621.7176 59.814)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24735.0545 -9.1475) rotate(90 24830.7577 58.4065)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24724.499 147.6369)\" /><use href=\"#part-chip-0201-diode\" transform=\"translate(-24709.0176 140.0369)\" /><use href=\"#part-chip-0402-mlcc\" transform=\"translate(-25554.7254 138.9109)\" /><text x=\"294.4281\" y=\"201.5397\" transform=\"rotate(90 294.4281 201.5397)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"14.074\" fill=\"#b3b3b3\">5V</text><text x=\"258.6801\" y=\"201.5397\" transform=\"rotate(90 258.6801 201.5397)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"14.074\" fill=\"#b3b3b3\">G</text><text x=\"222.9322\" y=\"201.5397\" transform=\"rotate(90 222.9322 201.5397)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"14.074\" fill=\"#b3b3b3\">3.3</text><text x=\"223.0729\" y=\"46.4442\" transform=\"rotate(90 223.0729 46.4442)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"12.6666\" fill=\"#b3b3b3\">PW</text><text x=\"191.4064\" y=\"45.0368\" transform=\"rotate(0 191.4064 45.0368)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"12.6666\" fill=\"#b3b3b3\">BOOT</text><text x=\"185.0731\" y=\"204.9174\" transform=\"rotate(360 185.0731 204.9174)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"12.6666\" fill=\"#b3b3b3\">RST</text><text x=\"148.4807\" y=\"175.925\" transform=\"rotate(90 148.4807 175.925)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"12.6666\" fill=\"#b3b3b3\">8</text><text x=\"18.9999\" y=\"233.9099\" transform=\"rotate(90 18.9999 233.9099)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"18.2962\" fill=\"#b3b3b3\">0</text><text x=\"19.7036\" y=\"19.4221\" transform=\"rotate(90 19.7036 19.4221)\" text-anchor=\"middle\" dominant-baseline=\"central\" font-family=\"sans-serif\" font-weight=\"700\" font-size=\"18.2962\" fill=\"#b3b3b3\">21</text></g></g></svg>";
    window.ESP32_C3_SUPERMINI_PURE_SVG = ESP32_C3_SUPERMINI_PURE_SVG;

    export const LM2596_BUCK_PURE_SVG_TEMPLATE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 102" width="100%" height="100%" style="width:100%;height:100%;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">\n  <defs>\n    <linearGradient id="lm2596-pcb-bg" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="#0652ad"/>\n      <stop offset="55%" stop-color="#044391"/>\n      <stop offset="100%" stop-color="#033475"/>\n    </linearGradient>\n    <radialGradient id="lm2596-cap-can" cx="38%" cy="35%" r="68%">\n      <stop offset="0%" stop-color="#ffffff"/>\n      <stop offset="45%" stop-color="#e2e8f0"/>\n      <stop offset="82%" stop-color="#94a3b8"/>\n      <stop offset="100%" stop-color="#64748b"/>\n    </radialGradient>\n    <linearGradient id="lm2596-pad-silver" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="#f1f5f9"/>\n      <stop offset="50%" stop-color="#cbd5e1"/>\n      <stop offset="100%" stop-color="#94a3b8"/>\n    </linearGradient>\n    <linearGradient id="lm2596-trim-blue" x1="0%" y1="0%" x2="0%" y2="100%">\n      <stop offset="0%" stop-color="#38bdf8"/>\n      <stop offset="18%" stop-color="#0284c7"/>\n      <stop offset="85%" stop-color="#0369a1"/>\n      <stop offset="100%" stop-color="#075985"/>\n    </linearGradient>\n    <radialGradient id="lm2596-brass-screw" cx="40%" cy="35%" r="65%">\n      <stop offset="0%" stop-color="#fef08a"/>\n      <stop offset="55%" stop-color="#eab308"/>\n      <stop offset="100%" stop-color="#a16207"/>\n    </radialGradient>\n  </defs>\n\n  <!-- Royal Blue PCB Base -->\n  <rect x="0.8" y="0.8" width="208.4" height="100.4" rx="2.5" fill="url(#lm2596-pcb-bg)" stroke="#022658" stroke-width="1.2"/>\n\n  <!-- Subtle Copper Pour Traces under Solder Mask -->\n  <path d="M 20 8 L 46 8 L 46 60 L 20 60 Z" fill="#085ec2" opacity="0.35"/>\n  <path d="M 48 64 L 100 64 L 100 98 L 48 98 Z" fill="#085ec2" opacity="0.32"/>\n  <path d="M 102 35 L 166 35 L 166 98 L 102 98 Z" fill="#085ec2" opacity="0.35"/>\n  <path d="M 164 6 L 205 6 L 205 42 L 164 42 Z" fill="#085ec2" opacity="0.35"/>\n\n  <!-- 4 Corner Square Solder Pads (IN+, IN-, OUT+, OUT-) -->\n  <!-- IN+ (Top-Left: center 11, 11) -->\n  <rect x="2" y="2" width="18" height="18" rx="1.5" fill="url(#lm2596-pad-silver)" stroke="#64748b" stroke-width="0.7"/>\n  <circle cx="11" cy="11" r="3.4" fill="#0f172a" stroke="#94a3b8" stroke-width="1"/>\n  <!-- IN- (Bottom-Left: center 11, 91) -->\n  <rect x="2" y="82" width="18" height="18" rx="1.5" fill="url(#lm2596-pad-silver)" stroke="#64748b" stroke-width="0.7"/>\n  <circle cx="11" cy="91" r="3.4" fill="#0f172a" stroke="#94a3b8" stroke-width="1"/>\n  <!-- OUT+ (Top-Right: center 199, 11) -->\n  <rect x="190" y="2" width="18" height="18" rx="1.5" fill="url(#lm2596-pad-silver)" stroke="#64748b" stroke-width="0.7"/>\n  <circle cx="199" cy="11" r="3.4" fill="#0f172a" stroke="#94a3b8" stroke-width="1"/>\n  <!-- OUT- (Bottom-Right: center 199, 91) -->\n  <rect x="190" y="82" width="18" height="18" rx="1.5" fill="url(#lm2596-pad-silver)" stroke="#64748b" stroke-width="0.7"/>\n  <circle cx="199" cy="91" r="3.4" fill="#0f172a" stroke="#94a3b8" stroke-width="1"/>\n\n  <!-- Corner Silkscreen Labels -->\n  <text x="3.5" y="29" fill="#f8fafc" font-family="serif" font-weight="bold" font-size="8.2" letter-spacing="0.3">IN+</text>\n  <text x="3.5" y="79" fill="#f8fafc" font-family="serif" font-weight="bold" font-size="8.2" letter-spacing="0.3">IN-</text>\n  <text x="175" y="31" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="8">+</text>\n  <text x="184" y="29" fill="#f8fafc" font-family="serif" font-weight="bold" font-size="8.0" text-anchor="middle">OUT+</text>\n  <text x="184" y="79" fill="#f8fafc" font-family="serif" font-weight="bold" font-size="8.0" text-anchor="middle">OUT-</text>\n\n  <!-- 2 Diagonal Mounting Holes with White Silkscreen Rings -->\n  <g>\n    <circle cx="35" cy="14" r="9.2" fill="#02326e" stroke="#f8fafc" stroke-width="1.3"/>\n    <circle cx="35" cy="14" r="6.8" fill="#090d16" stroke="#cbd5e1" stroke-width="0.8"/>\n    <circle cx="173" cy="88" r="9.2" fill="#02326e" stroke="#f8fafc" stroke-width="1.3"/>\n    <circle cx="173" cy="88" r="6.8" fill="#090d16" stroke="#cbd5e1" stroke-width="0.8"/>\n  </g>\n\n  <!-- Left Input SMD Electrolytic Capacitor (100 50V RVT) -->\n  <g transform="translate(5, 31)">\n    <!-- SMD Plastic Base Plate -->\n    <polygon points="6,1 32,1 37,6 37,32 32,37 6,37 1,32 1,6" fill="#475569" stroke="#e2e8f0" stroke-width="0.9"/>\n    <polygon points="1,24 1,32 8,37 14,37" fill="#0f172a"/>\n    <rect x="15" y="-2.5" width="8" height="4" rx="0.6" fill="url(#lm2596-pad-silver)"/>\n    <rect x="15" y="36.5" width="8" height="4" rx="0.6" fill="url(#lm2596-pad-silver)"/>\n    <!-- Aluminum Cylinder Can -->\n    <circle cx="19" cy="19" r="16.5" fill="url(#lm2596-cap-can)" stroke="#475569" stroke-width="0.8"/>\n    <!-- Black Polarity Crescent on Lower-Left -->\n    <path d="M 5.5 10 A 16.5 16.5 0 0 0 19 35.5 L 15 35.5 A 16.5 16.5 0 0 1 5.5 10 Z" fill="#18181b"/>\n    <path d="M 4.2 12.5 A 16.2 16.2 0 0 0 15.5 34.8 L 9.5 28.5 Z" fill="#18181b"/>\n    <!-- Capacitor Label Text (Rotated -90 deg like photo) -->\n    <g transform="translate(19, 19) rotate(-85)">\n      <text x="0" y="-4.5" text-anchor="middle" fill="#1e293b" font-family="sans-serif" font-weight="800" font-size="7.2">100</text>\n      <text x="0" y="2.8" text-anchor="middle" fill="#1e293b" font-family="sans-serif" font-weight="800" font-size="7.2">50V</text>\n      <text x="0" y="10.0" text-anchor="middle" fill="#1e293b" font-family="sans-serif" font-weight="800" font-size="6.8">RVT</text>\n    </g>\n  </g>\n\n  <!-- LM2596S-ADJ TO-263-5 (D2PAK-5) Buck Regulator IC -->\n  <g transform="translate(48, 4)">\n    <!-- White Silkscreen Outline -->\n    <rect x="-1" y="0" width="50" height="54" fill="none" stroke="#f8fafc" stroke-width="1"/>\n    <!-- Top Heatsink Metal Tab -->\n    <path d="M 1 1 L 47 1 L 48 6 L 48 13 L 0 13 L 0 6 Z" fill="url(#lm2596-pad-silver)" stroke="#64748b" stroke-width="0.8"/>\n    <rect x="3" y="2.5" width="42" height="4" fill="#ffffff" opacity="0.5"/>\n    <!-- Black Molded TO-263 Body -->\n    <rect x="0.5" y="12" width="47" height="39" rx="1.2" fill="#27272a" stroke="#18181b" stroke-width="1"/>\n    <rect x="2" y="13.5" width="44" height="36" fill="#1f2023"/>\n    <!-- IC Laser Markings -->\n    <text x="24" y="24.5" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="6.6" letter-spacing="0.3">~JM34RP</text>\n    <text x="24" y="33.5" text-anchor="middle" fill="#b4b4bd" font-family="monospace" font-weight="bold" font-size="7.0" letter-spacing="0.3">LM2596S</text>\n    <text x="24" y="42.5" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="6.6" letter-spacing="0.3">-ADJ P+</text>\n    <!-- 5 Gull-Wing Leads & Solder Pads -->\n    <g>\n      <rect x="3.5" y="54" width="5.2" height="15" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>\n      <rect x="4.1" y="50.5" width="4.0" height="15" fill="#e2e8f0"/>\n      <rect x="12.5" y="54" width="5.2" height="15" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>\n      <rect x="13.1" y="50.5" width="4.0" height="15" fill="#e2e8f0"/>\n      <rect x="21.5" y="54" width="5.2" height="15" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>\n      <rect x="22.1" y="50.5" width="4.0" height="15" fill="#e2e8f0"/>\n      <rect x="30.5" y="54" width="5.2" height="15" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>\n      <rect x="31.1" y="50.5" width="4.0" height="15" fill="#e2e8f0"/>\n      <rect x="39.5" y="54" width="5.2" height="15" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>\n      <rect x="40.1" y="50.5" width="4.0" height="15" fill="#e2e8f0"/>\n    </g>\n    <!-- Pin 1 Silkscreen Dot -->\n    <circle cx="-2.2" cy="61" r="1.5" fill="#f8fafc"/>\n  </g>\n\n  <!-- Bottom-Left Ceramic Cap + SS34 Schottky Diode -->\n  <g>\n    <!-- Small 0805 MLCC Cap -->\n    <rect x="31.5" y="72.5" width="5" height="9.5" fill="#e2e8f0" stroke="#64748b" stroke-width="0.4"/>\n    <rect x="32" y="74.8" width="4" height="5" fill="#b4835b"/>\n    <!-- SS34 Schottky Diode in Silkscreen Frame -->\n    <path d="M 44 82 L 75 82 L 75 98 L 44 98 L 44 94 L 41.5 94 L 41.5 86 L 44 86 Z" fill="none" stroke="#f8fafc" stroke-width="1.1"/>\n    <rect x="46.5" y="85" width="6" height="10" rx="0.8" fill="url(#lm2596-pad-silver)"/>\n    <rect x="66.5" y="85" width="6" height="10" rx="0.8" fill="url(#lm2596-pad-silver)"/>\n    <rect x="50" y="83.8" width="19" height="12.4" rx="1" fill="#18181b" stroke="#3f3f46" stroke-width="0.6"/>\n    <rect x="52" y="84.4" width="2.8" height="11.2" fill="#71717a"/>\n    <text x="61" y="92" text-anchor="middle" fill="#71717a" font-family="monospace" font-weight="bold" font-size="4.8">SS34</text>\n  </g>\n\n  <!-- Top-Center Feedback Resistor & Capacitor Column -->\n  <g transform="translate(103.5, 4)">\n    <rect x="0" y="0" width="8" height="13.5" fill="none" stroke="#f8fafc" stroke-width="0.9"/>\n    <rect x="1.5" y="1.5" width="5" height="10.5" fill="#e2e8f0"/>\n    <rect x="1.8" y="3.8" width="4.4" height="5.8" fill="#18181b"/>\n    <rect x="0" y="15.5" width="8" height="13.5" fill="none" stroke="#f8fafc" stroke-width="0.9"/>\n    <rect x="1.5" y="17" width="5" height="10.5" fill="#e2e8f0"/>\n    <rect x="1.8" y="19.3" width="4.4" height="5.8" fill="#a67c52"/>\n  </g>\n\n  <!-- Blue Multi-Turn Trimmer Potentiometer (W103 / 3296W) -->\n  <g transform="translate(115, 6)">\n    <rect x="-1" y="-1" width="50" height="27.5" fill="none" stroke="#f8fafc" stroke-width="0.9"/>\n    <rect x="0" y="0" width="49" height="26.5" rx="1.5" fill="url(#lm2596-trim-blue)" stroke="#0369a1" stroke-width="0.9"/>\n    <rect x="1.5" y="1.5" width="46" height="23.5" rx="1" fill="#0284c7" stroke="#38bdf8" stroke-width="0.5"/>\n    <!-- Brass Adjustment Screw on Top-Left -->\n    <circle cx="9.2" cy="8.5" r="5.5" fill="url(#lm2596-brass-screw)" stroke="#713f12" stroke-width="0.7"/>\n    <line x1="6.8" y1="4.2" x2="11.6" y2="12.8" stroke="#78350f" stroke-width="1.6" stroke-linecap="round"/>\n    <!-- Molded Text W103 -->\n    <text x="30" y="12.5" text-anchor="middle" fill="#0369a1" font-family="sans-serif" font-weight="bold" font-size="6.8" letter-spacing="0.4">W103</text>\n    <text x="29.5" y="12.1" text-anchor="middle" fill="#7dd3fc" font-family="sans-serif" font-weight="bold" font-size="6.8" letter-spacing="0.4" opacity="0.75">W103</text>\n    <text x="30" y="21" text-anchor="middle" fill="#0369a1" font-family="sans-serif" font-weight="bold" font-size="6.0">13</text>\n  </g>\n\n  <!-- Shielded Power Inductor (470 = 47uH) -->\n  <g transform="translate(104, 35.5)">\n    <!-- White Silkscreen Box -->\n    <path d="M 0 4 L 4 0 L 62 0 L 62 62 L 0 62 Z" fill="none" stroke="#f8fafc" stroke-width="1.1"/>\n    <!-- Outer Rounded Square Ferrite Shield -->\n    <rect x="2.5" y="2" width="57" height="57" rx="11" fill="#3f3f46" stroke="#18181b" stroke-width="1.2"/>\n    <rect x="4.5" y="4" width="53" height="53" rx="9.5" fill="#52525b" stroke="#27272a" stroke-width="0.8"/>\n    <!-- Inner Recessed Circular Core -->\n    <circle cx="31" cy="30.5" r="22.5" fill="#3f3f46" stroke="#27272a" stroke-width="1.2"/>\n    <circle cx="31" cy="30.5" r="21" fill="#4b4b53"/>\n    <!-- 470 Marking (Rotated -90 deg like photo) -->\n    <g transform="translate(31, 30.5) rotate(-90)">\n      <text x="0" y="5.5" text-anchor="middle" fill="#18181b" font-family="sans-serif" font-weight="800" font-size="16" letter-spacing="1">470</text>\n    </g>\n  </g>\n\n  <!-- Top-Right Resistor & Output Indicator LED -->\n  <g transform="translate(166.5, 6.5)">\n    <!-- 0805 Resistor -->\n    <rect x="0" y="0" width="8.2" height="15" rx="1" fill="none" stroke="#f8fafc" stroke-width="0.9"/>\n    <rect x="1.6" y="1.8" width="5" height="11.4" fill="#e2e8f0"/>\n    <rect x="1.9" y="4.5" width="4.4" height="6" fill="#18181b"/>\n    <text x="4.1" y="8.8" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="3.2">102</text>\n    <!-- 0805 Power LED -->\n    <rect x="10.2" y="0" width="8.2" height="15" rx="1" fill="none" stroke="#f8fafc" stroke-width="0.9"/>\n    <rect x="11.8" y="1.8" width="5" height="11.4" fill="#e2e8f0"/>\n    <rect x="12.1" y="4.5" width="4.4" height="6" rx="0.8" fill="__LED_COLOR__"/>\n    <circle cx="14.3" cy="7.5" r="2.2" fill="__LED_GLOW__" opacity="0.85"/>\n  </g>\n\n  <!-- Right Output SMD Electrolytic Capacitor (220 35V RVT) -->\n  <g transform="translate(167, 34)">\n    <!-- SMD Plastic Base Plate -->\n    <polygon points="6,1 32,1 37,6 37,32 32,37 6,37 1,32 1,6" fill="#475569" stroke="#e2e8f0" stroke-width="0.9"/>\n    <polygon points="1,24 1,32 8,37 14,37" fill="#0f172a"/>\n    <rect x="15" y="-2.5" width="8" height="4" rx="0.6" fill="url(#lm2596-pad-silver)"/>\n    <rect x="15" y="36.5" width="8" height="4" rx="0.6" fill="url(#lm2596-pad-silver)"/>\n    <!-- Aluminum Cylinder Can -->\n    <circle cx="19" cy="19" r="16.5" fill="url(#lm2596-cap-can)" stroke="#475569" stroke-width="0.8"/>\n    <!-- Black Polarity Crescent on Lower-Left -->\n    <path d="M 4.2 12.5 A 16.2 16.2 0 0 0 15.5 34.8 L 9.5 28.5 Z" fill="#18181b"/>\n    <!-- Capacitor Label Text (Rotated -90 deg like photo) -->\n    <g transform="translate(19, 19) rotate(-88)">\n      <text x="0" y="-4.5" text-anchor="middle" fill="#1e293b" font-family="sans-serif" font-weight="800" font-size="7.2">220</text>\n      <text x="0" y="2.8" text-anchor="middle" fill="#1e293b" font-family="sans-serif" font-weight="800" font-size="7.2">35V</text>\n      <text x="0" y="10.0" text-anchor="middle" fill="#1e293b" font-family="sans-serif" font-weight="800" font-size="6.8">RVT</text>\n    </g>\n  </g>\n</svg>';
    export const LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 144" width="100%" height="100%" style="width:100%;height:100%;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">\n  <defs>\n    <linearGradient id="lls-pcb-bg" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="#055a82"/>\n      <stop offset="50%" stop-color="#044b6c"/>\n      <stop offset="100%" stop-color="#033b56"/>\n    </linearGradient>\n    <radialGradient id="lls-pad-ring" cx="38%" cy="35%" r="65%">\n      <stop offset="0%" stop-color="#f8fafc"/>\n      <stop offset="55%" stop-color="#cbd5e1"/>\n      <stop offset="100%" stop-color="#94a3b8"/>\n    </radialGradient>\n    <g id="lls-sot23-j1">\n      <!-- Top Left & Top Right Pads + Leads -->\n      <rect x="3" y="0" width="7" height="7" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>\n      <rect x="4.5" y="2" width="4" height="6" fill="#e2e8f0"/>\n      <rect x="21" y="0" width="7" height="7" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>\n      <rect x="22.5" y="2" width="4" height="6" fill="#e2e8f0"/>\n      <!-- Bottom Center Pad + Lead -->\n      <rect x="12" y="18" width="7" height="7" rx="0.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>\n      <rect x="13.5" y="17" width="4" height="6" fill="#e2e8f0"/>\n      <!-- SOT-23 Molded Body -->\n      <rect x="0" y="6.5" width="31" height="12.5" rx="1.2" fill="#27272a" stroke="#18181b" stroke-width="0.9"/>\n      <rect x="1.2" y="7.5" width="28.6" height="10.5" fill="#323236"/>\n      <!-- Upside-down J1 laser marking matching photo -->\n      <g transform="translate(15.5, 12.8) rotate(180)">\n        <text x="0" y="2.2" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="6.8" letter-spacing="0.5">J1</text>\n      </g>\n    </g>\n    <g id="lls-res-103-up">\n      <rect x="0" y="0" width="31" height="12.5" rx="0.8" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>\n      <rect x="5.5" y="0.8" width="20" height="10.9" fill="#1f2023"/>\n      <text x="15.5" y="8.8" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="7.2" letter-spacing="0.4">103</text>\n    </g>\n    <g id="lls-res-103-down">\n      <rect x="0" y="0" width="31" height="12.5" rx="0.8" fill="#cbd5e1" stroke="#64748b" stroke-width="0.5"/>\n      <rect x="5.5" y="0.8" width="20" height="10.9" fill="#1f2023"/>\n      <g transform="translate(15.5, 6.25) rotate(180)">\n        <text x="0" y="2.5" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="7.2" letter-spacing="0.4">103</text>\n      </g>\n    </g>\n  </defs>\n\n  <!-- Teal-Blue PCB Base -->\n  <rect x="1" y="1" width="178" height="142" rx="2.5" fill="url(#lls-pcb-bg)" stroke="#022c40" stroke-width="1.2"/>\n\n  <!-- Authentic Visible PCB Copper Traces under Blue Solder Mask -->\n  <g stroke="#0e7aa6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.85">\n    <path d="M 18 12 L 18 40"/>\n    <path d="M 47 12 L 47 34 L 60 40"/>\n    <path d="M 76 12 L 76 34 L 90 48 L 90 65"/>\n    <path d="M 104 12 L 104 132"/>\n    <path d="M 133 12 L 133 34 L 120 40"/>\n    <path d="M 162 12 L 162 40"/>\n    <!-- Traces from SOT-23 to 103 Resistors & LV pins -->\n    <path d="M 38 56 L 52 70 L 38 78"/>\n    <path d="M 68 58 L 80 70 L 90 65"/>\n    <path d="M 112 58 L 100 70 L 90 65"/>\n    <path d="M 142 56 L 128 70 L 142 78"/>\n    <path d="M 18 102 L 18 132"/>\n    <path d="M 56 102 L 47 120 L 47 132"/>\n    <path d="M 90 65 L 88 80 L 76 120 L 76 132"/>\n    <path d="M 124 102 L 133 120 L 133 132"/>\n    <path d="M 162 102 L 162 132"/>\n  </g>\n\n  <!-- White Silkscreen Vertical Separator Ticks between Channels -->\n  <g stroke="#f8fafc" stroke-width="1.3" opacity="0.9">\n    <line x1="74" y1="34" x2="74" y2="41"/>\n    <line x1="112" y1="34" x2="112" y2="41"/>\n  </g>\n\n  <!-- Central Reference Via Hole -->\n  <circle cx="90" cy="65" r="4.2" fill="#a3a16a" stroke="#033b56" stroke-width="0.8"/>\n  <circle cx="90" cy="65" r="2.2" fill="#e2e8f0"/>\n\n  <!-- Top Row: 6 Plated Through-Holes (HV1, HV2, HV, GND, HV3, HV4) at y = 12.0 -->\n  <g>\n    <circle cx="18" cy="12" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="18" cy="12" r="5.5" fill="#0f172a"/>\n    <circle cx="47" cy="12" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="47" cy="12" r="5.5" fill="#0f172a"/>\n    <circle cx="76" cy="12" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="76" cy="12" r="5.5" fill="#0f172a"/>\n    <circle cx="104" cy="12" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="104" cy="12" r="5.5" fill="#0f172a"/>\n    <circle cx="133" cy="12" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="133" cy="12" r="5.5" fill="#0f172a"/>\n    <circle cx="162" cy="12" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="162" cy="12" r="5.5" fill="#0f172a"/>\n  </g>\n\n  <!-- Top Row Silkscreen Labels (HV1, HV2, HV, GND, HV3, HV4) -->\n  <g fill="#f8fafc" font-family="sans-serif" font-weight="800" font-size="9.5" text-anchor="middle">\n    <text x="18" y="31">HV1</text>\n    <text x="47" y="31">HV2</text>\n    <text x="76" y="31">HV</text>\n    <text x="104" y="31">GND</text>\n    <text x="133" y="31">HV3</text>\n    <text x="162" y="31">HV4</text>\n  </g>\n\n  <!-- 4x SOT-23 BSS138 MOSFETs (J1) -->\n  <use href="#lls-sot23-j1" x="10" y="37"/>\n  <use href="#lls-sot23-j1" x="52" y="37"/>\n  <use href="#lls-sot23-j1" x="94" y="37"/>\n  <use href="#lls-sot23-j1" x="137" y="37"/>\n\n  <!-- 8x SMD 0805 Pull-Up Resistors (103 = 10kOhm, matching exact orientation from photo) -->\n  <!-- Row 1 (y = 75) -->\n  <use href="#lls-res-103-up" x="10" y="75"/>\n  <use href="#lls-res-103-up" x="52" y="75"/>\n  <use href="#lls-res-103-down" x="94" y="75"/>\n  <use href="#lls-res-103-up" x="137" y="75"/>\n  <!-- Row 2 (y = 92) -->\n  <use href="#lls-res-103-down" x="10" y="92"/>\n  <use href="#lls-res-103-down" x="52" y="92"/>\n  <use href="#lls-res-103-up" x="94" y="92"/>\n  <use href="#lls-res-103-up" x="137" y="92"/>\n\n  <!-- Bottom Row Silkscreen Labels (LV1, LV2, LV, GND, LV3, LV4) -->\n  <g fill="#f8fafc" font-family="sans-serif" font-weight="800" font-size="9.5" text-anchor="middle">\n    <text x="18" y="118">LV1</text>\n    <text x="47" y="118">LV2</text>\n    <text x="76" y="118">LV</text>\n    <text x="104" y="118">GND</text>\n    <text x="133" y="118">LV3</text>\n    <text x="162" y="118">LV4</text>\n  </g>\n\n  <!-- Bottom Row: 6 Plated Through-Holes (LV1, LV2, LV, GND, LV3, LV4) at y = 132.0 -->\n  <g>\n    <circle cx="18" cy="132" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="18" cy="132" r="5.5" fill="#0f172a"/>\n    <circle cx="47" cy="132" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="47" cy="132" r="5.5" fill="#0f172a"/>\n    <circle cx="76" cy="132" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="76" cy="132" r="5.5" fill="#0f172a"/>\n    <circle cx="104" cy="132" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="104" cy="132" r="5.5" fill="#0f172a"/>\n    <circle cx="133" cy="132" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="133" cy="132" r="5.5" fill="#0f172a"/>\n    <circle cx="162" cy="132" r="9.2" fill="url(#lls-pad-ring)" stroke="#64748b" stroke-width="0.7"/><circle cx="162" cy="132" r="5.5" fill="#0f172a"/>\n  </g>\n</svg>';
    export const TTL_TO_RS485_PURE_SVG_TEMPLATE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 88" width="100%" height="100%" style="width:100%;height:100%;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">\n  <defs>\n    <linearGradient id="rs485-pcb-bg" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="#04558a"/>\n      <stop offset="55%" stop-color="#034470"/>\n      <stop offset="100%" stop-color="#023254"/>\n    </linearGradient>\n    <linearGradient id="rs485-silver" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="#f8fafc"/>\n      <stop offset="55%" stop-color="#cbd5e1"/>\n      <stop offset="100%" stop-color="#94a3b8"/>\n    </linearGradient>\n    <linearGradient id="rs485-melf-glass" x1="0%" y1="0%" x2="100%" y2="0%">\n      <stop offset="0%" stop-color="#dc2626"/>\n      <stop offset="45%" stop-color="#fb923c"/>\n      <stop offset="100%" stop-color="#991b1b"/>\n    </linearGradient>\n  </defs>\n\n  <!-- Blue Elongated PCB Base -->\n  <rect x="0.8" y="0.8" width="234.4" height="86.4" rx="2" fill="url(#rs485-pcb-bg)" stroke="#01223a" stroke-width="1.2"/>\n\n  <!-- Subtle Copper Pour Traces under Solder Mask -->\n  <g stroke="#0869a3" stroke-width="2" fill="none" opacity="0.55">\n    <path d="M 14 21 L 28 21 M 14 36 L 28 36 M 14 51 L 28 51 M 14 66 L 28 66"/>\n    <path d="M 55 36 L 68 36 M 75 44 L 90 44 M 118 44 L 135 44"/>\n    <path d="M 185 19 L 222 19 M 185 46 L 222 46 M 185 73 L 222 73"/>\n  </g>\n\n  <!-- Left TTL Header White Silkscreen Box & 4 Castellated Pads (VCC, TXD, RXD, GND) -->\n  <rect x="1.2" y="13.5" width="14.5" height="60" fill="none" stroke="#f8fafc" stroke-width="1.1"/>\n  <!-- 4 Left Castellated Pads at x=6.0, y=21, 36, 51, 66 -->\n  <g>\n    <path d="M 1 16 L 11 16 A 5 5 0 0 1 11 26 L 1 26 Z" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.6"/>\n    <circle cx="5.5" cy="21" r="2.3" fill="#0f172a"/>\n    <path d="M 1 31 L 11 31 A 5 5 0 0 1 11 41 L 1 41 Z" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.6"/>\n    <circle cx="5.5" cy="36" r="2.3" fill="#0f172a"/>\n    <path d="M 1 46 L 11 46 A 5 5 0 0 1 11 56 L 1 56 Z" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.6"/>\n    <circle cx="5.5" cy="51" r="2.3" fill="#0f172a"/>\n    <path d="M 1 61 L 11 61 A 5 5 0 0 1 11 71 L 1 71 Z" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.6"/>\n    <circle cx="5.5" cy="66" r="2.3" fill="#0f172a"/>\n  </g>\n  <!-- Vertical Silkscreen Labels VCC, TXD, RXD, GND -->\n  <g fill="#f8fafc" font-family="sans-serif" font-weight="800" font-size="6.4" text-anchor="middle">\n    <text x="20.5" y="21" transform="rotate(-90 20.5 21)">VCC</text>\n    <text x="20.5" y="36" transform="rotate(-90 20.5 36)">TXD</text>\n    <text x="20.5" y="51" transform="rotate(-90 20.5 51)">RXD</text>\n    <text x="20.5" y="66" transform="rotate(-90 20.5 66)">GND</text>\n  </g>\n\n  <!-- Top-Left SMD Resistors R4 & R3 -->\n  <g fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.2">\n    <text x="27" y="8.5">R4</text>\n    <rect x="25.5" y="10.5" width="11" height="5.5" fill="#cbd5e1"/><rect x="28" y="11" width="6" height="4.5" fill="#18181b"/>\n    <text x="49" y="8.5">R3</text>\n    <rect x="47.5" y="10.5" width="11" height="5.5" fill="#cbd5e1"/><rect x="50" y="11" width="6" height="4.5" fill="#18181b"/>\n  </g>\n\n  <!-- Left SOIC-14 Hex Inverter IC (CD4069BM / 2316AD4) -->\n  <g transform="translate(26, 21)">\n    <!-- 7 Left + 7 Right Gull-Wing Leads -->\n    <g fill="#cbd5e1" stroke="#64748b" stroke-width="0.35">\n      <rect x="0" y="2.5" width="6.5" height="3.2" rx="0.4"/><rect x="24.5" y="2.5" width="6.5" height="3.2" rx="0.4"/>\n      <rect x="0" y="9.5" width="6.5" height="3.2" rx="0.4"/><rect x="24.5" y="9.5" width="6.5" height="3.2" rx="0.4"/>\n      <rect x="0" y="16.5" width="6.5" height="3.2" rx="0.4"/><rect x="24.5" y="16.5" width="6.5" height="3.2" rx="0.4"/>\n      <rect x="0" y="23.5" width="6.5" height="3.2" rx="0.4"/><rect x="24.5" y="23.5" width="6.5" height="3.2" rx="0.4"/>\n      <rect x="0" y="30.5" width="6.5" height="3.2" rx="0.4"/><rect x="24.5" y="30.5" width="6.5" height="3.2" rx="0.4"/>\n      <rect x="0" y="37.5" width="6.5" height="3.2" rx="0.4"/><rect x="24.5" y="37.5" width="6.5" height="3.2" rx="0.4"/>\n      <rect x="0" y="44.5" width="6.5" height="3.2" rx="0.4"/><rect x="24.5" y="44.5" width="6.5" height="3.2" rx="0.4"/>\n    </g>\n    <!-- SOIC-14 Body -->\n    <rect x="5.5" y="0" width="20" height="51" rx="1.2" fill="#27272a" stroke="#18181b" stroke-width="0.9"/>\n    <circle cx="9.5" cy="4.2" r="1.4" fill="#52525b"/>\n    <g transform="translate(15.5, 27) rotate(90)">\n      <text x="0" y="-1.5" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="4.6">2316AD4</text>\n      <text x="0" y="4.2" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="4.6">CD4069BM</text>\n    </g>\n  </g>\n\n  <!-- Glass MELF Diode D1 -->\n  <g transform="translate(63.5, 27)">\n    <rect x="0" y="0" width="11.5" height="30" rx="1" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.6"/>\n    <rect x="2.2" y="2" width="7.1" height="5" rx="0.8" fill="url(#rs485-silver)"/>\n    <rect x="2.2" y="23" width="7.1" height="5" rx="0.8" fill="url(#rs485-silver)"/>\n    <rect x="2.8" y="6.5" width="5.9" height="17" fill="url(#rs485-melf-glass)"/>\n    <rect x="2.8" y="7.5" width="5.9" height="3.2" fill="#18181b"/>\n    <text x="5.8" y="39" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.4">D1</text>\n  </g>\n\n  <!-- Top SMD Resistor Bank R5, R8, R7 + TXD & RXD LEDs -->\n  <g>\n    <text x="72" y="11" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">R5</text>\n    <text x="84" y="11" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">R8</text>\n    <text x="96" y="11" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">R7</text>\n    <rect x="74" y="14" width="4.8" height="10" fill="#cbd5e1"/><rect x="74.4" y="16.5" width="4" height="5" fill="#18181b"/>\n    <rect x="86" y="14" width="4.8" height="10" fill="#cbd5e1"/><rect x="86.4" y="16.5" width="4" height="5" fill="#18181b"/>\n    <rect x="98" y="14" width="4.8" height="10" fill="#cbd5e1"/><rect x="98.4" y="16.5" width="4" height="5" fill="#18181b"/>\n\n    <!-- TXD & RXD SMD LEDs -->\n    <rect x="106" y="6.5" width="16.5" height="9" fill="none" stroke="#f8fafc" stroke-width="0.9"/>\n    <rect x="108" y="8" width="12.5" height="6" fill="#e2e8f0"/>\n    <rect x="111.5" y="8.4" width="5.5" height="5.2" fill="__TX_LED_COLOR__"/>\n    <text x="125" y="14.5" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="8.2">TXD</text>\n\n    <rect x="106" y="17.5" width="16.5" height="9" fill="none" stroke="#f8fafc" stroke-width="0.9"/>\n    <rect x="108" y="19" width="12.5" height="6" fill="#e2e8f0"/>\n    <rect x="111.5" y="19.4" width="5.5" height="5.2" fill="__RX_LED_COLOR__"/>\n    <text x="125" y="25.5" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="8.2">RXD</text>\n  </g>\n\n  <!-- Center SOIC-8 Transceiver IC (MAX485 ECA +2306) & C3, R12, C2, R11 -->\n  <g>\n    <text x="90" y="33" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">C3</text>\n    <rect x="99" y="27" width="10" height="5.2" fill="#cbd5e1"/><rect x="101.5" y="27.4" width="5" height="4.4" fill="#a67c52"/>\n    <rect x="117" y="28" width="10" height="5.2" fill="#cbd5e1"/><rect x="119.5" y="28.4" width="5" height="4.4" fill="#18181b"/>\n    <text x="129" y="33.5" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">R12</text>\n\n    <!-- MAX485 SOIC-8 IC -->\n    <g transform="translate(83, 35)">\n      <g fill="#cbd5e1" stroke="#64748b" stroke-width="0.35">\n        <rect x="0" y="2.5" width="8" height="3.2" rx="0.4"/><rect x="30" y="2.5" width="8" height="3.2" rx="0.4"/>\n        <rect x="0" y="9.0" width="8" height="3.2" rx="0.4"/><rect x="30" y="9.0" width="8" height="3.2" rx="0.4"/>\n        <rect x="0" y="15.5" width="8" height="3.2" rx="0.4"/><rect x="30" y="15.5" width="8" height="3.2" rx="0.4"/>\n        <rect x="0" y="22.0" width="8" height="3.2" rx="0.4"/><rect x="30" y="22.0" width="8" height="3.2" rx="0.4"/>\n      </g>\n      <rect x="7" y="0" width="24" height="28" rx="1.2" fill="#27272a" stroke="#18181b" stroke-width="0.9"/>\n      <circle cx="10.5" cy="4" r="1.2" fill="#52525b"/>\n      <g transform="translate(19, 14) rotate(90)">\n        <text x="0" y="-4" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="4.4">MAX485</text>\n        <text x="0" y="1" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="4.2">ECA</text>\n        <text x="0" y="6" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="4.0">+2306</text>\n      </g>\n    </g>\n\n    <!-- Bottom C2 & R11 -->\n    <rect x="76" y="67.5" width="11" height="5.5" fill="#cbd5e1"/><rect x="78.5" y="68" width="6" height="4.5" fill="#a67c52"/>\n    <text x="89" y="73" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.2">C2</text>\n    <rect x="99" y="67.5" width="11" height="5.5" fill="#cbd5e1"/><rect x="101.5" y="68" width="6" height="4.5" fill="#18181b"/>\n    <text x="112" y="73" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.2">R11</text>\n  </g>\n\n  <!-- Center-Right Vertical Black SMB Diode -->\n  <g transform="translate(128, 36.5)">\n    <rect x="0" y="0" width="14" height="36" rx="1" fill="none" stroke="#f8fafc" stroke-width="1"/>\n    <rect x="3" y="2" width="8" height="5.5" fill="url(#rs485-silver)"/>\n    <rect x="3" y="28.5" width="8" height="5.5" fill="url(#rs485-silver)"/>\n    <rect x="1.5" y="6.5" width="11" height="23" rx="1" fill="#18181b" stroke="#3f3f46" stroke-width="0.6"/>\n    <rect x="2.2" y="9" width="9.6" height="2.4" fill="#52525b"/>\n  </g>\n\n  <!-- Right Protection Stage: 2x \'010 / S\' Shunt/PTC Packages + 2x Black TVS Diodes + R14/R13 -->\n  <g transform="translate(145, 5)">\n    <!-- White Silkscreen Frame around 2x \'010 / S\' Packages -->\n    <rect x="0" y="0" width="40" height="46" fill="none" stroke="#f8fafc" stroke-width="1.1"/>\n    <line x1="0" y1="23" x2="40" y2="23" stroke="#f8fafc" stroke-width="1.1"/>\n    <!-- Top \'010 / S\' Package -->\n    <rect x="2.5" y="2.2" width="35" height="18.5" rx="1" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.6"/>\n    <rect x="11" y="2.8" width="18" height="17.3" fill="#3b2820"/>\n    <text x="20" y="10.2" text-anchor="middle" fill="#fde047" font-family="monospace" font-weight="bold" font-size="6.8">010</text>\n    <text x="20" y="17.8" text-anchor="middle" fill="#fde047" font-family="monospace" font-weight="bold" font-size="6.8">S</text>\n    <!-- Bottom \'010 / S\' Package -->\n    <rect x="2.5" y="25.2" width="35" height="18.5" rx="1" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.6"/>\n    <rect x="11" y="25.8" width="18" height="17.3" fill="#3b2820"/>\n    <text x="20" y="33.2" text-anchor="middle" fill="#fde047" font-family="monospace" font-weight="bold" font-size="6.8">010</text>\n    <text x="20" y="40.8" text-anchor="middle" fill="#fde047" font-family="monospace" font-weight="bold" font-size="6.8">S</text>\n\n    <!-- 2x Horizontal Black TVS Diodes below -->\n    <g transform="translate(2, 49)">\n      <rect x="0" y="0" width="7" height="11" rx="0.8" fill="url(#rs485-silver)"/>\n      <rect x="29" y="0" width="7" height="11" rx="0.8" fill="url(#rs485-silver)"/>\n      <rect x="5" y="0" width="26" height="11" rx="1" fill="#18181b" stroke="#3f3f46" stroke-width="0.6"/>\n      <rect x="8" y="0.6" width="2.5" height="9.8" fill="#52525b"/>\n    </g>\n    <g transform="translate(2, 63.5)">\n      <rect x="0" y="0" width="7" height="11" rx="0.8" fill="url(#rs485-silver)"/>\n      <rect x="29" y="0" width="7" height="11" rx="0.8" fill="url(#rs485-silver)"/>\n      <rect x="5" y="0" width="26" height="11" rx="1" fill="#18181b" stroke="#3f3f46" stroke-width="0.6"/>\n      <rect x="8" y="0.6" width="2.5" height="9.8" fill="#52525b"/>\n    </g>\n  </g>\n\n  <!-- R14 & R13 Vertical SMD Resistors -->\n  <g>\n    <rect x="191" y="13" width="5" height="11" fill="#cbd5e1"/><rect x="191.4" y="15.5" width="4.2" height="6" fill="#18181b"/>\n    <text x="193.5" y="32.5" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">R14</text>\n    <rect x="191" y="39" width="5" height="11" fill="#cbd5e1"/><rect x="191.4" y="41.5" width="4.2" height="6" fill="#18181b"/>\n    <text x="193.5" y="59" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">R13</text>\n  </g>\n\n  <!-- Right RS485 Bus Silkscreen Labels (A+, B-, 接地) & Vertical Separator Line -->\n  <line x1="216.5" y1="2" x2="216.5" y2="86" stroke="#f8fafc" stroke-width="1.2"/>\n  <g fill="#f8fafc" font-family="sans-serif" font-weight="800" font-size="10.5" text-anchor="middle">\n    <text x="208" y="19" transform="rotate(-90 208 19)">A+</text>\n    <text x="208" y="46" transform="rotate(-90 208 46)">B-</text>\n    <text x="209" y="73" font-size="6.8" transform="rotate(-90 209 73)">接地</text>\n  </g>\n\n  <!-- Right 3 Large U-Shaped Castellated RS485 Terminals (A+ at 228,19; B- at 228,46; GND at 228,73) -->\n  <g>\n    <!-- A+ Castellated Terminal -->\n    <path d="M 235.2 9.5 L 224.5 9.5 A 9.5 9.5 0 0 0 224.5 28.5 L 235.2 28.5 L 235.2 24.2 L 226.5 24.2 A 5.2 5.2 0 0 1 226.5 13.8 L 235.2 13.8 Z" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.7"/>\n    <circle cx="228" cy="19" r="4.5" fill="#0f172a"/>\n    <!-- B- Castellated Terminal -->\n    <path d="M 235.2 36.5 L 224.5 36.5 A 9.5 9.5 0 0 0 224.5 55.5 L 235.2 55.5 L 235.2 51.2 L 226.5 51.2 A 5.2 5.2 0 0 1 226.5 40.8 L 235.2 40.8 Z" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.7"/>\n    <circle cx="228" cy="46" r="4.5" fill="#0f172a"/>\n    <!-- GND (接地) Castellated Terminal -->\n    <path d="M 235.2 63.5 L 224.5 63.5 A 9.5 9.5 0 0 0 224.5 82.5 L 235.2 82.5 L 235.2 78.2 L 226.5 78.2 A 5.2 5.2 0 0 1 226.5 67.8 L 235.2 67.8 Z" fill="url(#rs485-silver)" stroke="#64748b" stroke-width="0.7"/>\n    <circle cx="228" cy="73" r="4.5" fill="#0f172a"/>\n  </g>\n</svg>';

    export const LR7843_MOSFET_PURE_SVG_TEMPLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 112" width="100%" height="100%" style="width:100%;height:100%;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <!-- Main Pure Jet-Black PCB Body -->
  <rect x="22" y="8" width="190" height="96" rx="2.5" fill="#050507" stroke="#27272a" stroke-width="1.1"/>

  <!-- Subtle Copper Trace Planes Under Black Solder Mask -->
  <path d="M 55 24 L 106 24 L 116 34 L 116 90" fill="none" stroke="#111216" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M 55 56 L 92 56" fill="none" stroke="#111216" stroke-width="3.5" stroke-linecap="round"/>
  <rect x="64" y="25" width="38" height="44" rx="2" fill="#0a0b0e" stroke="#16181d" stroke-width="0.8"/>

  <!-- Top-Left Silkscreen "HW-532." -->
  <text x="51" y="18.5" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="7.2" letter-spacing="0.2">HW-532.</text>

  <!-- Right Mounting Holes (Top-Right & Bottom-Right) -->
  <circle cx="199" cy="19.5" r="5.6" fill="#000000" stroke="#d4d4d8" stroke-width="1.2"/>
  <circle cx="199" cy="92.5" r="5.6" fill="#000000" stroke="#d4d4d8" stroke-width="1.2"/>
  <!-- Small solder via to the left of bottom-right mounting hole -->
  <circle cx="183" cy="94" r="2.8" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
  <circle cx="183" cy="94" r="1.1" fill="#18181b"/>

  <!-- 1. LEFT: SOLID BLUE 3-PIN SCREW TERMINAL BLOCK (+ / LOAD / -) -->
  <rect x="4" y="4" width="46" height="98" rx="2.5" fill="#2948e6" stroke="#1d35b8" stroke-width="1"/>
  <rect x="5" y="5" width="4" height="96" rx="1" fill="#4361ee"/>
  <rect x="39" y="4" width="11" height="98" rx="1" fill="#1e38c2"/>
  <rect x="7" y="101.5" width="15" height="3.5" rx="1" fill="#1e38c2" stroke="#172554" stroke-width="0.5"/>
  <!-- Two dark horizontal slot dividers between the 3 terminals -->
  <rect x="11" y="35.2" width="25" height="3.4" rx="0.8" fill="#050507" stroke="#172554" stroke-width="0.5"/>
  <rect x="11" y="67.4" width="25" height="3.4" rx="0.8" fill="#050507" stroke="#172554" stroke-width="0.5"/>

  <!-- Top Screw: V+ (+) -->
  <circle cx="24" cy="20.5" r="10.8" fill="#172554" stroke="#1e3a8a" stroke-width="0.8"/>
  <circle cx="24" cy="20.5" r="9.0" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/>
  <circle cx="24" cy="20.5" r="7.2" fill="#e2e8f0"/>
  <line x1="16.5" y1="18.5" x2="31.5" y2="22.5" stroke="#475569" stroke-width="1.9" stroke-linecap="round"/>
  <line x1="22.5" y1="14.5" x2="25.5" y2="26.5" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>

  <!-- Middle Screw: LOAD -->
  <circle cx="24" cy="52.5" r="10.8" fill="#172554" stroke="#1e3a8a" stroke-width="0.8"/>
  <circle cx="24" cy="52.5" r="9.0" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/>
  <circle cx="24" cy="52.5" r="7.2" fill="#e2e8f0"/>
  <line x1="16.5" y1="50.5" x2="31.5" y2="54.5" stroke="#475569" stroke-width="1.9" stroke-linecap="round"/>
  <line x1="22.5" y1="46.5" x2="25.5" y2="58.5" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>

  <!-- Bottom Screw: GND (-) -->
  <circle cx="24" cy="84.5" r="10.8" fill="#172554" stroke="#1e3a8a" stroke-width="0.8"/>
  <circle cx="24" cy="84.5" r="9.0" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/>
  <circle cx="24" cy="84.5" r="7.2" fill="#e2e8f0"/>
  <line x1="16.5" y1="82.5" x2="31.5" y2="86.5" stroke="#475569" stroke-width="1.9" stroke-linecap="round"/>
  <line x1="22.5" y1="78.5" x2="25.5" y2="90.5" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>

  <!-- 2. LEFT-CENTER: VERTICAL TO-252 / D2PAK POWER MOSFET (LR7843) -->
  <rect x="68" y="24" width="30" height="10" rx="1.2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.8"/>
  <rect x="70" y="25.5" width="26" height="4" rx="0.6" fill="#f8fafc"/>
  <rect x="65" y="70" width="9.5" height="16" rx="2.5" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/>
  <rect x="91.5" y="70" width="9.5" height="16" rx="2.5" fill="#cbd5e1" stroke="#64748b" stroke-width="0.7"/>
  <rect x="67.2" y="65" width="5" height="15" rx="0.8" fill="#f1f5f9" stroke="#64748b" stroke-width="0.6"/>
  <rect x="80.5" y="66" width="5" height="5.5" rx="0.6" fill="#e2e8f0" stroke="#64748b" stroke-width="0.6"/>
  <rect x="93.8" y="65" width="5" height="15" rx="0.8" fill="#f1f5f9" stroke="#64748b" stroke-width="0.6"/>
  <rect x="64" y="33" width="38" height="34" rx="1.8" fill="#24262b" stroke="#3f3f46" stroke-width="0.9"/>
  <text x="83" y="45" text-anchor="middle" fill="#b4b8c2" font-family="monospace" font-weight="bold" font-size="6.8">LR7843</text>
  <text x="83" y="54" text-anchor="middle" fill="#8e929c" font-family="monospace" font-size="5.6">D4184A</text>
  <text x="83" y="62" text-anchor="middle" fill="#8e929c" font-family="monospace" font-size="5.4">BA9U6D</text>

  <!-- 3. CENTER: 2 ROWS x 3 COLS VERTICAL SMD ARRAY + BOTTOM ZENER -->
  <g transform="translate(107, 33)">
    <rect x="0" y="0" width="6.5" height="14" rx="1" fill="#e2e8f0" stroke="#64748b" stroke-width="0.5"/>
    <rect x="0.8" y="3.5" width="4.9" height="7" rx="0.6" fill="__MOSFET_LED_BODY__" stroke="__MOSFET_LED_STROKE__" stroke-width="0.5"/>
    <circle cx="3.25" cy="7" r="2.0" fill="__MOSFET_LED_CORE__"/>
  </g>
  <g transform="translate(118, 33)">
    <rect x="0" y="0" width="6.5" height="14" rx="1" fill="#e2e8f0" stroke="#64748b" stroke-width="0.5"/>
    <rect x="0.6" y="3.2" width="5.3" height="7.6" fill="#18181b"/>
    <text x="3.25" y="8.2" text-anchor="middle" fill="#f4f4f5" font-family="monospace" font-size="3.2">472</text>
  </g>
  <g transform="translate(129, 33)">
    <rect x="0" y="0" width="6.5" height="14" rx="1" fill="#e2e8f0" stroke="#64748b" stroke-width="0.5"/>
    <rect x="0.6" y="3.2" width="5.3" height="7.6" fill="#18181b"/>
    <text x="3.25" y="8.2" text-anchor="middle" fill="#f4f4f5" font-family="monospace" font-size="3.2">101</text>
  </g>
  <g transform="translate(107, 53)">
    <rect x="0" y="0" width="6.5" height="14" rx="1" fill="#e2e8f0" stroke="#64748b" stroke-width="0.5"/>
    <rect x="0.6" y="3.2" width="5.3" height="7.6" fill="#18181b"/>
    <text x="3.25" y="8.2" text-anchor="middle" fill="#f4f4f5" font-family="monospace" font-size="3.2">472</text>
  </g>
  <g transform="translate(118, 53)">
    <rect x="0" y="0" width="6.5" height="14" rx="1" fill="#e2e8f0" stroke="#64748b" stroke-width="0.5"/>
    <rect x="0.6" y="3.2" width="5.3" height="7.6" fill="#18181b"/>
    <text x="3.25" y="8.2" text-anchor="middle" fill="#f4f4f5" font-family="monospace" font-size="3.2">472</text>
  </g>
  <g transform="translate(129, 53)">
    <rect x="0" y="0" width="6.5" height="14" rx="1" fill="#e2e8f0" stroke="#64748b" stroke-width="0.5"/>
    <rect x="0.6" y="3.2" width="5.3" height="7.6" fill="#18181b"/>
    <text x="3.25" y="8.2" text-anchor="middle" fill="#f4f4f5" font-family="monospace" font-size="3.2">102</text>
  </g>
  <g transform="translate(108, 76)">
    <rect x="0" y="0" width="5.5" height="8" rx="1" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
    <rect x="18.5" y="0" width="5.5" height="8" rx="1" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
    <rect x="4.5" y="0.8" width="15" height="6.4" rx="1.2" fill="#ea580c" stroke="#78350f" stroke-width="0.5"/>
    <rect x="14" y="1.1" width="4.5" height="5.8" fill="#18181b"/>
    <line x1="5.5" y1="2.5" x2="18" y2="2.5" stroke="#fed7aa" stroke-width="0.9"/>
  </g>

  <!-- 4. RIGHT-CENTER: VERTICAL 4-PIN OPTOCOUPLER (PC817 / EL817) -->
  <rect x="142" y="24" width="7.5" height="12" rx="2.2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
  <rect x="155" y="24" width="7.5" height="12" rx="2.2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
  <rect x="143.8" y="29" width="4" height="7.5" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.4"/>
  <rect x="156.8" y="29" width="4" height="7.5" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.4"/>
  <rect x="142" y="72" width="7.5" height="12" rx="2.2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
  <rect x="155" y="72" width="7.5" height="12" rx="2.2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
  <rect x="143.8" y="71.5" width="4" height="7.5" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.4"/>
  <rect x="156.8" y="71.5" width="4" height="7.5" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.4"/>
  <rect x="139" y="36" width="26" height="36" rx="1.8" fill="#24262b" stroke="#3f3f46" stroke-width="0.9"/>
  <circle cx="144.5" cy="66.5" r="2.2" fill="#09090b" stroke="#52525b" stroke-width="0.6"/>
  <g transform="translate(153, 53) rotate(-90)">
    <text x="0" y="-3" text-anchor="middle" fill="#b4b8c2" font-family="monospace" font-weight="bold" font-size="5.2">EL817</text>
    <text x="0" y="4" text-anchor="middle" fill="#8e929c" font-family="monospace" font-size="4.8">PC817</text>
  </g>

  <!-- 5. RIGHT: SILKSCREEN PWM / GND + SOLID GREEN 2-PIN TERMINAL BLOCK -->
  <text x="167" y="31.5" fill="#f8fafc" font-family="sans-serif" font-weight="900" font-size="9.2" letter-spacing="0.3">PWM</text>
  <text x="166" y="86.5" fill="#f8fafc" font-family="sans-serif" font-weight="900" font-size="9.2" letter-spacing="0.3">GND</text>
  <rect x="171" y="34" width="38" height="42" rx="2" fill="#48c774" stroke="#22863a" stroke-width="0.9"/>
  <rect x="200" y="34" width="9" height="42" rx="1" fill="#3abb67"/>
  <rect x="172" y="35" width="3" height="40" rx="0.8" fill="#6ee7b7" opacity="0.6"/>
  <!-- Top Screw (PWM) -->
  <circle cx="187.5" cy="45.5" r="7.5" fill="#1e6b3b" stroke="#14532d" stroke-width="0.7"/>
  <circle cx="187.5" cy="45.5" r="6.3" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
  <circle cx="187.5" cy="45.5" r="5.0" fill="#e2e8f0"/>
  <line x1="183.5" y1="49.5" x2="191.5" y2="41.5" stroke="#475569" stroke-width="1.7" stroke-linecap="round"/>
  <!-- Bottom Screw (GND) -->
  <circle cx="187.5" cy="64.5" r="7.5" fill="#1e6b3b" stroke="#14532d" stroke-width="0.7"/>
  <circle cx="187.5" cy="64.5" r="6.3" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
  <circle cx="187.5" cy="64.5" r="5.0" fill="#e2e8f0"/>
  <line x1="183.5" y1="68.5" x2="191.5" y2="60.5" stroke="#475569" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

    export function renderLm2596BuckPureSvg(isPowered = true, voutVal = null) {
      let svg = LM2596_BUCK_PURE_SVG_TEMPLATE
        .replace("__LED_COLOR__", isPowered ? "#ef4444" : "#451a1a")
        .replace("__LED_GLOW__", isPowered ? "#fca5a5" : "none");
      if (voutVal !== null && voutVal !== undefined && String(voutVal).trim() !== "") {
        const num = parseFloat(String(voutVal));
        const txt = Number.isFinite(num) ? `${num.toFixed(1)}V` : String(voutVal);
        const badgeSvg = `<g transform="translate(46, 63)"><rect x="0" y="0" width="52" height="15" rx="2.5" fill="#090d16" stroke="#38bdf8" stroke-width="0.9"/><text x="26" y="10.5" text-anchor="middle" fill="${isPowered ? '#34d399' : '#64748b'}" font-family="monospace" font-weight="bold" font-size="8.2">OUT:${txt}</text></g></svg>`;
        svg = svg.replace("</svg>", badgeSvg);
      }
      return svg;
    }

    export function renderLr7843MosfetPureSvg(isActive = false) {
      return LR7843_MOSFET_PURE_SVG_TEMPLATE
        .replace("__MOSFET_LED_BODY__", isActive ? "#bbf7d0" : "#27272a")
        .replace("__MOSFET_LED_STROKE__", isActive ? "#22c55e" : "#52525b")
        .replace("__MOSFET_LED_CORE__", isActive ? "#16a34a" : "#3f3f46");
    }

    export function renderDcCoolingFanPureSvg(isRunning = false, subLabel = "ESP32-C3 FAN") {
      const ringCol = isRunning ? "#22d3ee" : "#475569";
      const bladeCol = isRunning ? "#0e7490" : "#1e293b";
      const badgeBg = isRunning ? "#065f46" : "#1e293b";
      const badgeTxt = isRunning ? "RUN 3200RPM" : "IDLE (0 RPM)";
      const badgeTxtCol = isRunning ? "#6ee7b7" : "#94a3b8";
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 116 116" width="100%" height="100%" style="width:100%;height:100%;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <!-- Outer Black Fiberglass/PBT Fan Frame -->
  <rect x="2" y="2" width="104" height="112" rx="8" fill="#090a0f" stroke="#334155" stroke-width="1.5"/>
  <!-- 4 Corner Mounting Holes -->
  <circle cx="11" cy="11" r="4.2" fill="#020617" stroke="#64748b" stroke-width="1"/>
  <circle cx="97" cy="11" r="4.2" fill="#020617" stroke="#64748b" stroke-width="1"/>
  <circle cx="11" cy="105" r="4.2" fill="#020617" stroke="#64748b" stroke-width="1"/>
  <circle cx="97" cy="105" r="4.2" fill="#020617" stroke="#64748b" stroke-width="1"/>
  <!-- Circular Venturi Shroud -->
  <circle cx="54" cy="58" r="44" fill="#030712" stroke="${ringCol}" stroke-width="1.4"/>
  <!-- 7 Axial Impeller Blades -->
  <g transform="translate(54, 58)">
    <path d="M 0 -16 C 14 -36, 32 -30, 36 -10 C 24 -8, 12 -8, 0 -16 Z" fill="${bladeCol}" stroke="#334155" stroke-width="0.7"/>
    <path d="M 0 -16 C 14 -36, 32 -30, 36 -10 C 24 -8, 12 -8, 0 -16 Z" fill="${bladeCol}" stroke="#334155" stroke-width="0.7" transform="rotate(51.4)"/>
    <path d="M 0 -16 C 14 -36, 32 -30, 36 -10 C 24 -8, 12 -8, 0 -16 Z" fill="${bladeCol}" stroke="#334155" stroke-width="0.7" transform="rotate(102.8)"/>
    <path d="M 0 -16 C 14 -36, 32 -30, 36 -10 C 24 -8, 12 -8, 0 -16 Z" fill="${bladeCol}" stroke="#334155" stroke-width="0.7" transform="rotate(154.3)"/>
    <path d="M 0 -16 C 14 -36, 32 -30, 36 -10 C 24 -8, 12 -8, 0 -16 Z" fill="${bladeCol}" stroke="#334155" stroke-width="0.7" transform="rotate(205.7)"/>
    <path d="M 0 -16 C 14 -36, 32 -30, 36 -10 C 24 -8, 12 -8, 0 -16 Z" fill="${bladeCol}" stroke="#334155" stroke-width="0.7" transform="rotate(257.1)"/>
    <path d="M 0 -16 C 14 -36, 32 -30, 36 -10 C 24 -8, 12 -8, 0 -16 Z" fill="${bladeCol}" stroke="#334155" stroke-width="0.7" transform="rotate(308.6)"/>
  </g>
  <!-- Center Brushless Hub Label -->
  <circle cx="54" cy="58" r="19" fill="#111827" stroke="#64748b" stroke-width="1.1"/>
  <circle cx="54" cy="58" r="16.5" fill="none" stroke="#f59e0b" stroke-width="0.7" stroke-dasharray="3,2"/>
  <text x="54" y="53" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="6.0">DC BRUSHLESS</text>
  <text x="54" y="61" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-weight="bold" font-size="6.8">12V 0.18A</text>
  <text x="54" y="68" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="4.8">${subLabel}</text>
  <!-- Bottom Status Pill -->
  <rect x="19" y="99" width="70" height="12" rx="3" fill="${badgeBg}" stroke="${ringCol}" stroke-width="0.8"/>
  <text x="54" y="107.2" text-anchor="middle" fill="${badgeTxtCol}" font-family="monospace" font-weight="bold" font-size="6.2">${badgeTxt}</text>
  <!-- Right-Side 2-Pin Wire Terminal Pads (V_PLUS at y=34, LOAD_NEG at y=82) -->
  <rect x="104" y="27" width="10" height="14" rx="2" fill="#dc2626" stroke="#fca5a5" stroke-width="0.8"/>
  <circle cx="109" cy="34" r="2.6" fill="#f8fafc"/>
  <text x="101" y="36.5" text-anchor="end" fill="#fca5a5" font-family="monospace" font-weight="bold" font-size="6.5">V+</text>
  <rect x="104" y="75" width="10" height="14" rx="2" fill="#2563eb" stroke="#93c5fd" stroke-width="0.8"/>
  <circle cx="109" cy="82" r="2.6" fill="#f8fafc"/>
  <text x="101" y="84.5" text-anchor="end" fill="#93c5fd" font-family="monospace" font-weight="bold" font-size="6.5">M-</text>
</svg>`;
    }
    window.LR7843_MOSFET_PURE_SVG_TEMPLATE = LR7843_MOSFET_PURE_SVG_TEMPLATE;
    window.renderLr7843MosfetPureSvg = renderLr7843MosfetPureSvg;
    window.renderDcCoolingFanPureSvg = renderDcCoolingFanPureSvg;
    export function renderLogicLevelShifterPureSvg() {
      return LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG;
    }
    export function renderTtlToRs485PureSvg(isActive = true) {
      return TTL_TO_RS485_PURE_SVG_TEMPLATE
        .replace("__TX_LED_COLOR__", isActive ? "#22d3ee" : "#1e293b")
        .replace("__RX_LED_COLOR__", isActive ? "#34d399" : "#1e293b");
    }
    window.LM2596_BUCK_PURE_SVG_TEMPLATE = LM2596_BUCK_PURE_SVG_TEMPLATE;
    window.LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG = LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG;
    window.TTL_TO_RS485_PURE_SVG_TEMPLATE = TTL_TO_RS485_PURE_SVG_TEMPLATE;
    window.renderLm2596BuckPureSvg = renderLm2596BuckPureSvg;
    window.renderLogicLevelShifterPureSvg = renderLogicLevelShifterPureSvg;
    window.renderTtlToRs485PureSvg = renderTtlToRs485PureSvg;


    export function resolveWokwiElementTag(partOrType) {
      const rawType = typeof partOrType === "string" ? partOrType : String(partOrType?.type || "");
      const pid = typeof partOrType === "object" && partOrType ? String(partOrType.id || "") : "";
      const t = rawType.toLowerCase();
      const sensorModel = typeof partOrType === "object" && partOrType ? partOrType.attrs?.sensorModel : "";
      if (t.includes("aj-sr04m") || sensorModel === "AJ-SR04M" || ((pid === "us1" || pid === "us2") && sensorModel !== "HC-SR04" && t !== "wokwi-hc-sr04")) return "simide-aj-sr04m";
      if (pid === "us1" || pid === "us2" || t.includes("hc-sr04")) return "wokwi-hc-sr04";
      if (pid === "rtc1" || t.includes("ds1307") || t.includes("ds3231")) return "wokwi-ds1307";
      if (pid === "oled1" || t.includes("ssd1306")) return "wokwi-ssd1306";
      if (pid === "buck_5v" || pid === "buck_3v3" || pid.startsWith("buck_") || t === "part-dcdc-stepdown" || t === "part-dc-dc-stepdown" || t === "simide-lm2596-buck" || t === "part-lm2596-buck") return "simide-lm2596-buck";
      if (pid === "mosfet_fan" || t === "part-lr7843-mosfet" || t === "simide-lr7843-mosfet") return "simide-lr7843-mosfet";
      if (pid === "level_shifter" || t === "part-logic-level-shifter" || t === "simide-logic-level-shifter-4ch") return "simide-logic-level-shifter-4ch";
      if (pid === "rs485_mod" || t === "part-rs485-transceiver" || t === "part-rs485-max485" || t === "simide-ttl-to-rs485") return "simide-ttl-to-rs485";
      if (t.includes("esp32-c3") || t.includes("supermini") || (pid === "esp_bridge" && !t.includes("devkit-v1"))) return "wokwi-esp32-c3-supermini";
      if (pid === "esp_bridge" || t.includes("esp32")) return "wokwi-esp32-devkit-v1";
      if (t.includes("arduino-mega") || (pid === "mcu1" && !t.includes("uno") && !t.includes("nano") && !t.includes("pico") && !t.includes("esp32"))) return "wokwi-arduino-mega";
      if (t.includes("arduino-uno") || t.includes("nucleo-c031") || t.includes("leonardo")) return "wokwi-arduino-uno";
      if (t.includes("arduino-nano") || t.includes("nucleo-l031") || t.includes("bluepill") || t.includes("stm32")) return "wokwi-arduino-nano";
      if (t.includes("pico")) return "wokwi-pi-pico";
      if (t.includes("attiny")) return "wokwi-attiny85";
      if (t.includes("franzininho")) return "wokwi-franzininho";
      if (t.includes("relay-module") || t.includes("ks2e-m-dc5")) return "wokwi-ks2e-m-dc5";
      if (t.includes("tm1637")) return "wokwi-tm1637-7segment";
      if (t.includes("7segment")) return "wokwi-7segment";
      if (t.includes("ili9341")) return "wokwi-ili9341";
      if (t.startsWith("simide-")) {
        const cand = "wokwi-" + t.slice(7);
        if (WOKWI_ELEMENT_NATURAL_SIZES[cand]) return cand;
      }
      if (t.startsWith("wokwi-")) return t;
      return "wokwi-ic";
    }
    window.resolveWokwiElementTag = resolveWokwiElementTag;

    export function getUnrotatedPartDimensions(part) {
      const eff = getEffectivePartLayout(part);
      const rot = ((Number(part?.rotate ?? part?.attrs?.rotate) || 0) % 360 + 360) % 360;
      const isRot90 = (rot === 90 || rot === 270);
      return {
        w: isRot90 ? eff.h : eff.w,
        h: isRot90 ? eff.w : eff.h,
        effW: eff.w,
        effH: eff.h,
        rot,
        isRot90
      };
    }
    window.getUnrotatedPartDimensions = getUnrotatedPartDimensions;

    export function renderWokwiElementScaled(wokwiTag, attrsStr = "", targetW = 180, targetH = 100, options = {}) {
      const lib = SIMIDE_WOKWI_OFFLINE_SVG && SIMIDE_WOKWI_OFFLINE_SVG[wokwiTag]; // Request 49
      const base = WOKWI_ELEMENT_NATURAL_SIZES[wokwiTag] || { w: 120, h: 80, portrait: false };
      const spec = lib ? { w: lib.w, h: lib.h, portrait: !!base.portrait } : base;
      const fitMode = options.fitMode || "contain";
      const fallbackSvg = options.fallbackSvg || ((typeof simideOfflinePartSvg === "function") ? simideOfflinePartSvg(wokwiTag) : "");
      const rotateToLandscape = Boolean(spec.portrait && targetW > targetH);
      let sx = 1, sy = 1, rotDeg = 0;

      if (rotateToLandscape) {
        rotDeg = -90;
        const rawSx = targetH / spec.w;
        const rawSy = targetW / spec.h;
        if (fitMode === "stretch") {
          sx = rawSx;
          sy = rawSy;
        } else {
          const s = Math.min(rawSx, rawSy);
          sx = s;
          sy = s;
        }
      } else {
        const rawSx = targetW / spec.w;
        const rawSy = targetH / spec.h;
        if (fitMode === "stretch") {
          sx = rawSx;
          sy = rawSy;
        } else {
          const s = Math.min(rawSx, rawSy);
          sx = s;
          sy = s;
        }
      }

      const transformCss = `translate(-50%, -50%)${rotDeg ? ` rotate(${rotDeg}deg)` : ""} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      return `
        <div class="wokwi-fit-stage select-none pointer-events-none" data-wokwi-tag="${wokwiTag}" data-target-w="${targetW}" data-target-h="${targetH}" data-fit-mode="${fitMode}" data-rot-deg="${rotDeg}" style="position:relative; width:${targetW}px; height:${targetH}px; display:flex; align-items:center; justify-content:center; overflow:visible;">
          <div class="wokwi-fit-scaler" style="position:absolute; left:50%; top:50%; width:${spec.w}px; height:${spec.h}px; transform:${transformCss}; transform-origin:center center; display:flex; align-items:center; justify-content:center;">
            <${wokwiTag} ${attrsStr} style="display:block;">${fallbackSvg}</${wokwiTag}>
          </div>
        </div>
      `;
    }
    window.renderWokwiElementScaled = renderWokwiElementScaled;

    // Render a pure 1:1 `<wokwi-*>` Web Component at (0,0) with zero scaling/stretching and zero card chrome
    // (Velxio / Wokwi Native `element.pinInfo` architecture: https://github.com/davidmonterocrespo24/velxio)
    export function renderWokwiElementPure1To1(wokwiTag, attrsStr = "", w0 = 172.8, h0 = 108.0, fallbackSvg = "", extraHtml = "") {
      // Request 49: every <wokwi-*> without its own drawing uses the offline library (src/02b) — never an empty element
      if (!(fallbackSvg && String(fallbackSvg).trim()) && typeof simideOfflinePartSvg === "function") fallbackSvg = simideOfflinePartSvg(wokwiTag);
      if (fallbackSvg && String(fallbackSvg).trim()) {
        return `
          <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="${wokwiTag}" data-pin-source="simide-svg" style="width:${w0}px; height:${h0}px; overflow:visible;">
            <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
              ${fallbackSvg}
            </div>
            ${extraHtml}
          </div>
        `;
      }
      return `
        <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="${wokwiTag}" style="width:${w0}px; height:${h0}px; overflow:visible;">
          <${wokwiTag} ${attrsStr} style="display:block; position:absolute; left:0; top:0; pointer-events:none;"></${wokwiTag}>
          ${extraHtml}
        </div>
      `;
    }
    window.renderWokwiElementPure1To1 = renderWokwiElementPure1To1;

    export function syncLiveWokwiElementScales() {
      if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") {
        // Probe any upgraded `<wokwi-*>` elements in `.wokwi-pure-stage` so `element.pinInfo` is cached live
        const pureStages = document.querySelectorAll(".wokwi-pure-stage");
        let specDimChanged = false;
        pureStages.forEach(stage => {
          const tag = stage.getAttribute("data-wokwi-pure-tag");
          if (!tag) return;
          // SSOT Guard: Never overwrite canonical SimIDE Pure-SVG or WOKWI_NATIVE_PIN_INFO coordinates
          if (stage.getAttribute("data-pin-source") === "simide-svg") return;
          if (WOKWI_NATIVE_PIN_INFO && WOKWI_NATIVE_PIN_INFO[tag]) return;
          const el = stage.querySelector(tag);
          if (!el || (el.style && el.style.display === "none")) return;
          if (el && Array.isArray(el.pinInfo) && el.pinInfo.length > 0 && _liveWokwiSpecCache) {
            let realW = 0, realH = 0;
            if (el.shadowRoot) {
              const svg = el.shadowRoot.querySelector("svg");
              if (svg) {
                const wAttr = svg.getAttribute("width") || "";
                const hAttr = svg.getAttribute("height") || "";
                if (wAttr.endsWith("mm")) realW = parseFloat(wAttr) * 3.7795275591;
                else if (wAttr && !wAttr.endsWith("%")) realW = parseFloat(wAttr);
                if (hAttr.endsWith("mm")) realH = parseFloat(hAttr) * 3.7795275591;
                else if (hAttr && !hAttr.endsWith("%")) realH = parseFloat(hAttr);
              }
            }
            const fallbackSz = (WOKWI_DIRECT_NATURAL_SIZES && WOKWI_DIRECT_NATURAL_SIZES[tag]) || { w: stage.clientWidth || 120, h: stage.clientHeight || 90 };
            const hasExactTable = Boolean(WOKWI_NATIVE_PIN_INFO && WOKWI_NATIVE_PIN_INFO[tag]);
            const w = +(hasExactTable ? fallbackSz.w : (realW > 5 ? realW : fallbackSz.w)).toFixed(1);
            const h = +(hasExactTable ? fallbackSz.h : (realH > 5 ? realH : fallbackSz.h)).toFixed(1);
            if (WOKWI_DIRECT_NATURAL_SIZES && realW > 5 && realH > 5) {
              WOKWI_DIRECT_NATURAL_SIZES[tag] = { w, h };
            }
            const prev = _liveWokwiSpecCache[tag];
            if (!prev || Math.abs(prev.w - w) > 0.5 || Math.abs(prev.h - h) > 0.5 || (realW > 5 && prev._noShadowSvg)) {
              _liveWokwiSpecCache[tag] = {
                w,
                h,
                _noShadowSvg: !(realW > 5 && realH > 5),
                pins: el.pinInfo.map(p => ({
                  name: String(p.name),
                  x: Number(p.x) || 0,
                  y: Number(p.y) || 0,
                  side: (Number(p.y) <= 16 ? "top" : (Number(p.y) >= h - 16 ? "bottom" : (Number(p.x) <= 16 ? "left" : "right"))),
                  desc: p.description || `Pin ${p.name}`
                }))
              };
              if (prev && (Math.abs(prev.w - w) > 0.5 || Math.abs(prev.h - h) > 0.5)) {
                specDimChanged = true;
              }
            }
          }
        });
        if (specDimChanged && !_reRenderingFromSpecSync) {
          window._reRenderingFromSpecSync = simideBind__("_reRenderingFromSpecSync", true);
          requestAnimationFrame(() => {
            window._reRenderingFromSpecSync = simideBind__("_reRenderingFromSpecSync", false);
            renderSchematicCanvas();
          });
        }
      }
      if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return;
      if (typeof syncLiveWokwiElementProps === "function") syncLiveWokwiElementProps();
      const stages = document.querySelectorAll(".wokwi-fit-stage");
      stages.forEach(stage => {
        const tag = stage.getAttribute("data-wokwi-tag");
        if (!tag) return;
        const el = stage.querySelector(tag);
        const scaler = stage.querySelector(".wokwi-fit-scaler");
        if (!el || !scaler || !el.shadowRoot) return;
        const svg = el.shadowRoot.querySelector("svg");
        if (!svg) return;
        const wAttr = svg.getAttribute("width") || "";
        const hAttr = svg.getAttribute("height") || "";
        let realW = 0, realH = 0;
        if (wAttr.endsWith("mm")) realW = parseFloat(wAttr) * 3.7795275591;
        else if (wAttr) realW = parseFloat(wAttr);
        if (hAttr.endsWith("mm")) realH = parseFloat(hAttr) * 3.7795275591;
        else if (hAttr) realH = parseFloat(hAttr);
        if (!(realW > 5 && realH > 5)) return;

        const targetW = parseFloat(stage.getAttribute("data-target-w")) || 180;
        const targetH = parseFloat(stage.getAttribute("data-target-h")) || 100;
        const fitMode = stage.getAttribute("data-fit-mode") || "contain";
        const isPortraitEl = realH > realW * 1.15;
        const rotateToLandscape = isPortraitEl && targetW > targetH;
        let sx = 1, sy = 1, rotDeg = 0;
        if (rotateToLandscape) {
          rotDeg = -90;
          const rawSx = targetH / realW;
          const rawSy = targetW / realH;
          if (fitMode === "stretch") { sx = rawSx; sy = rawSy; }
          else { const s = Math.min(rawSx, rawSy); sx = s; sy = s; }
        } else {
          const rawSx = targetW / realW;
          const rawSy = targetH / realH;
          if (fitMode === "stretch") { sx = rawSx; sy = rawSy; }
          else { const s = Math.min(rawSx, rawSy); sx = s; sy = s; }
        }
        scaler.style.width = `${realW.toFixed(2)}px`;
        scaler.style.height = `${realH.toFixed(2)}px`;
        scaler.style.transform = `translate(-50%, -50%)${rotDeg ? ` rotate(${rotDeg}deg)` : ""} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      });
    }
    window.syncLiveWokwiElementScales = syncLiveWokwiElementScales;

    export const SEVEN_SEG_DIGIT_MAP = {
      "0": [1,1,1,1,1,1,0,0],
      "1": [0,1,1,0,0,0,0,0],
      "2": [1,1,0,1,1,0,1,0],
      "3": [1,1,1,1,0,0,1,0],
      "4": [0,1,1,0,0,1,1,0],
      "5": [1,0,1,1,0,1,1,0],
      "6": [1,0,1,1,1,1,1,0],
      "7": [1,1,1,0,0,0,0,0],
      "8": [1,1,1,1,1,1,1,0],
      "9": [1,1,1,1,0,1,1,0],
      "A": [1,1,1,0,1,1,1,0],
      "B": [0,0,1,1,1,1,1,0],
      "C": [1,0,0,1,1,1,0,0],
      "D": [0,1,1,1,1,0,1,0],
      "E": [1,0,0,1,1,1,1,0],
      "F": [1,0,0,0,1,1,1,0],
      "-": [0,0,0,0,0,0,1,0],
      " ": [0,0,0,0,0,0,0,0]
    };

    export function encodeSevenSegValues(textStr, digitsCount = 1) {
      const clean = String(textStr || "0").toUpperCase().replace(/[^0-9A-F\- ]/g, "");
      const padded = clean.padStart(digitsCount, "0").slice(-digitsCount);
      const out = [];
      for (let i = 0; i < padded.length; i++) {
        const segs = SEVEN_SEG_DIGIT_MAP[padded[i]] || SEVEN_SEG_DIGIT_MAP["0"];
        out.push(...segs);
      }
      return out;
    }
    window.encodeSevenSegValues = encodeSevenSegValues;

    export function syncLiveWokwiElementProps() {
      if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return;
      const schem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return;

      // The live canvas keeps a Device tag -> element map of the Model canvas: avoid 20+ attribute
      // selector queries over the whole document on every simulation tick.
      const layerEl = document.getElementById("schematicPartsLayer");
      const liveMap = (simideLiveCanvas.valid && simideLiveCanvas.mode === "parts" && simideLiveCanvas.layerEl === layerEl) ? simideLiveCanvas.partEls : null;
      schem.parts.forEach(part => {
        if (!part || !part.id) return;
        const mapped = liveMap ? liveMap.get(String(part.id)) : null;
        const card = (mapped && mapped.parentNode === layerEl)
          ? mapped
          : document.querySelector(`#schematicPartsLayer .schem-part[data-part-id="${(window.CSS && CSS.escape) ? CSS.escape(String(part.id)) : part.id}"]`);
        if (!card) return;
        const tag = resolveWokwiElementTag(part);
        if (!tag) return;
        const el = card.querySelector(tag);
        if (!el) return;
        const attrs = part.attrs || {};

        try {
          if (tag === "wokwi-led") {
            const isLit = attrs.lit === "1";
            el.value = isLit;
            el.color = attrs.color || "green";
            el.brightness = isLit ? 1.0 : 0;
          } else if (tag === "wokwi-rgb-led") {
            el.red = parseFloat(attrs.red ?? "1");
            el.green = parseFloat(attrs.green ?? "0.5");
            el.blue = parseFloat(attrs.blue ?? "0");
          } else if (tag === "wokwi-servo") {
            el.angle = parseFloat(attrs.angle ?? "90");
          } else if (tag === "wokwi-stepper-motor" || tag === "wokwi-biaxial-stepper") {
            el.angle = parseFloat(attrs.angle ?? "0");
          } else if (tag === "wokwi-potentiometer" || tag === "wokwi-slide-potentiometer") {
            el.value = parseFloat(attrs.value ?? "512");
          } else if (tag === "wokwi-slide-switch") {
            el.value = attrs.value === "1" ? 1 : 0;
          } else if (tag === "wokwi-pushbutton" || tag === "wokwi-pushbutton-6mm") {
            el.pressed = attrs.pressed === "1";
            if (attrs.color) el.color = attrs.color;
          } else if (tag === "wokwi-dip-switch-8") {
            const bits = String(attrs.values || "0,0,0,0,0,0,0,0").split(",").map(v => v.trim() === "1" ? 1 : 0);
            while (bits.length < 8) bits.push(0);
            el.values = bits;
          } else if (tag === "wokwi-led-bar-graph") {
            const bits = String(attrs.values || "1,1,1,1,1,1,0,0,0,0").split(",").map(v => v.trim() === "1" ? 1 : 0);
            while (bits.length < 10) bits.push(0);
            el.values = bits;
          } else if (tag === "wokwi-7segment") {
            el.values = encodeSevenSegValues(attrs.liveText || attrs.displayText || String(Math.round((simState.mega1?.gl || 165) % 10)), 1);
            el.color = attrs.color || "red";
          } else if (tag === "wokwi-tm1637-7segment") {
            el.values = encodeSevenSegValues(attrs.liveText || attrs.displayText || String(Math.round(simState.mega1?.gl || 165)).padStart(4, "0"), 4);
            el.color = attrs.color || "red";
          } else if (tag === "wokwi-buzzer") {
            el.hasSignal = attrs.hasSignal === "1";
          } else if (tag === "wokwi-resistor") {
            el.value = String(attrs.value || "220");
          }
        } catch (err) {}
      });
    }
    window.syncLiveWokwiElementProps = syncLiveWokwiElementProps;

    export function buildWokwiDirectInteractiveVisual(part, tag, w0, h0, activeNode, isMega2, maxTank) {
      if (!part.attrs) part.attrs = {};
      const attrs = part.attrs;
      const telem = (simState.peripheralTelemetry && simState.peripheralTelemetry[part.id]) || {};
      const powered = telem.powered !== false;
      const tipText = `${part.label || part.id} (${tag.replace(/^wokwi-/, "").toUpperCase()}) — ${telem.summary || "Click to configure / simulate"}`;
      const hoverHitbox = `<div title="${simideA(tipText)}" style="position:absolute;inset:0;cursor:pointer;"></div>`;

      if (tag === "wokwi-rgb-led") {
        const r = parseFloat(attrs.red ?? "1");
        const g = parseFloat(attrs.green ?? "0.4");
        const b = parseFloat(attrs.blue ?? "0");
        return renderWokwiElementPure1To1(tag, `red="${r}" green="${g}" blue="${b}"`, w0, h0, "", hoverHitbox);
      }

      if (tag === "wokwi-neopixel" || tag === "wokwi-neopixel-matrix" || tag === "wokwi-led-ring") {
        const col = powered ? (attrs.activeColor || attrs.pixelColor || "#22d3ee") : "#1e293b";
        const glowOverlay = powered ? `
          <div style="position:absolute;inset:15%;border-radius:9999px;box-shadow:0 0 18px ${col};pointer-events:none;opacity:0.65;"></div>
        ` : "";
        return renderWokwiElementPure1To1(tag, "", w0, h0, "", glowOverlay + hoverHitbox);
      }

      if (tag === "wokwi-led-bar-graph") {
        const litBars = parseInt(attrs.litBars ?? String(Math.round((activeNode.gl / maxTank) * 10)), 10);
        const vals = Array.from({ length: 10 }, (_, i) => (powered && i < litBars ? 1 : 0)).join(",");
        return renderWokwiElementPure1To1(tag, `values="[${vals}]"`, w0, h0, "", hoverHitbox);
      }

      if (tag === "wokwi-7segment" || tag === "wokwi-tm1637-7segment") {
        const digits = tag === "wokwi-tm1637-7segment" ? 4 : 1;
        const txt = powered ? (attrs.liveText || attrs.displayText || String(Math.round(activeNode.gl)).padStart(digits, "0")) : "    ";
        const segArr = powered ? encodeSevenSegValues(txt, digits) : new Array(digits * 8).fill(0);
        const cName = attrs.color || "red";
        return renderWokwiElementPure1To1(tag, `color="${cName}" values="[${segArr.join(",")}]"`, w0, h0, "", hoverHitbox);
      }

      if (tag === "wokwi-lcd1602" || tag === "wokwi-lcd2004") {
        const is2004 = tag === "wokwi-lcd2004";
        const l1 = powered ? (attrs.liveLine1 || attrs.customLine1 || `${isMega2 ? "TOREN LT5" : "GROUNDTANK"} ${activeNode.mode}`) : "";
        const l2 = powered ? (attrs.liveLine2 || attrs.customLine2 || `GL:${activeNode.gl.toFixed(1)}cm OK`) : "";
        const l3 = powered ? (attrs.liveLine3 || attrs.customLine3 || `PA:${simState.mega1.pump_tr_a ? "ON" : "OF"} PB:${simState.mega1.pump_tr_b ? "ON" : "OF"}`) : "";
        const l4 = powered ? (attrs.liveLine4 || attrs.customLine4 || `T:${(activeNode.box_temp || 28.5).toFixed(1)}C I2C:0x27`) : "";
        const screenOverlay = `
          <div style="position:absolute; left:${is2004 ? 26 : 24}px; top:${is2004 ? 32 : 28}px; right:${is2004 ? 26 : 24}px; bottom:${is2004 ? 30 : 24}px; background:${powered ? "#65a30d" : "#1e293b"}; color:#052e16; font-family:'JetBrains Mono',monospace; font-weight:800; font-size:${is2004 ? "10px" : "10.5px"}; line-height:${is2004 ? "14px" : "15px"}; padding:3px 6px; border-radius:2px; overflow:hidden; pointer-events:none; box-shadow:inset 0 0 6px rgba(0,0,0,0.45);">
            <div class="truncate">${l1}</div>
            <div class="truncate">${l2}</div>
            ${is2004 ? `<div class="truncate">${l3}</div><div class="truncate">${l4}</div>` : ""}
          </div>
        `;
        return renderWokwiElementPure1To1(tag, "", w0, h0, "", screenOverlay + hoverHitbox);
      }

      if (tag === "wokwi-ili9341") {
        const pct = Math.max(0, Math.min(100, Math.round((activeNode.gl / maxTank) * 100)));
        const tftOverlay = `
          <div style="position:absolute; left:22px; top:38px; width:196px; height:242px; background:${powered ? "#020617" : "#090d16"}; border:1px solid #1e293b; border-radius:3px; padding:8px; font-family:'JetBrains Mono',monospace; color:#e2e8f0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between;">
            ${powered ? `
              <div style="border-bottom:1px solid #1e293b; padding-bottom:4px; display:flex; justify-content:space-between; font-size:9px;">
                <span style="color:#38bdf8;font-weight:bold;">ILI9341 SPI SCADA</span>
                <span style="color:#34d399;">${activeNode.mode}</span>
              </div>
              <div style="margin:6px 0; text-align:center;">
                <div style="font-size:20px; font-weight:800; color:#22d3ee;">${activeNode.gl.toFixed(1)} cm</div>
                <div style="font-size:9px; color:#94a3b8;">Tank Fill: ${pct}% of ${maxTank} cm</div>
                <div style="width:100%; height:10px; background:#0f172a; border:1px solid #334155; border-radius:5px; margin-top:4px; overflow:hidden;">
                  <div style="width:${pct}%; height:100%; background:linear-gradient(90deg,#0284c7,#22d3ee);"></div>
                </div>
              </div>
              <div style="font-size:8.5px; background:#0f172a; border:1px solid #1e293b; border-radius:4px; padding:5px; line-height:1.4;">
                <div>PUMP A: <b style="color:${simState.mega1.pump_tr_a ? '#34d399' : '#64748b'};">${simState.mega1.pump_tr_a ? 'RUNNING' : 'STANDBY'}</b></div>
                <div>PUMP B: <b style="color:${simState.mega1.pump_tr_b ? '#34d399' : '#64748b'};">${simState.mega1.pump_tr_b ? 'RUNNING' : 'STANDBY'}</b></div>
                <div>SUBMERSIBLE: <b style="color:${simState.mega1.pump_sub ? '#34d399' : '#64748b'};">${simState.mega1.pump_sub ? 'RUNNING' : 'STANDBY'}</b></div>
                <div>TEMP: <b style="color:#fbbf24;">${(activeNode.box_temp || 28.5).toFixed(1)} °C</b></div>
              </div>
              <div style="font-size:8px; color:${activeNode.error_active ? '#f43f5e' : '#10b981'}; text-align:center; font-weight:bold;">
                ${activeNode.error_active ? ('⚠ ' + activeNode.error_messages.slice(0, 22)) : '● ALL SYSTEMS NOMINAL'}
              </div>
            ` : `<div style="margin:auto;color:#475569;font-size:10px;text-align:center;">SPI TFT OFF<br>(Check VCC/GND)</div>`}
          </div>
        `;
        return renderWokwiElementPure1To1(tag, "", w0, h0, "", tftOverlay + hoverHitbox);
      }

      if (tag === "wokwi-servo") {
        const ang = parseFloat(attrs.angle ?? "90");
        return renderWokwiElementPure1To1(tag, `angle="${ang}"`, w0, h0, "", hoverHitbox);
      }

      if (tag === "wokwi-stepper-motor" || tag === "wokwi-biaxial-stepper") {
        const ang = parseFloat(attrs.angle ?? "0");
        return renderWokwiElementPure1To1(tag, `angle="${ang}"`, w0, h0, "", hoverHitbox);
      }

      if (tag === "wokwi-potentiometer" || tag === "wokwi-slide-potentiometer") {
        const val = parseInt(attrs.value ?? "512", 10);
        return renderWokwiElementPure1To1(tag, `value="${val}"`, w0, h0, "", hoverHitbox);
      }

      if (tag === "wokwi-dip-switch-8") {
        const rawVals = String(attrs.values || "0,0,0,0,0,0,0,0").split(",").map(v => v.trim() === "1" ? 1 : 0);
        while (rawVals.length < 8) rawVals.push(0);
        return renderWokwiElementPure1To1(tag, `values="[${rawVals.join(",")}]"`, w0, h0, "", hoverHitbox);
      }

      return renderWokwiElementPure1To1(tag, "", w0, h0, "", hoverHitbox);
    }
    window.buildWokwiDirectInteractiveVisual = buildWokwiDirectInteractiveVisual;


