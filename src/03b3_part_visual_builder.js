import "./03b2_board_svgs_and_iec_symbols.js";
import { isInternalSubRoleConnected, simState } from "./02_boards_and_subassembly_presets.js";
import { getEffectivePartLayout } from "./02d_schematic_pages_and_part_specs.js";
import { getIecDesignatorForPart, isRoleConnected, simideA } from "./03_canvas_svg_and_wiring.js";
import { ESP32_C3_SUPERMINI_PURE_SVG, buildWokwiDirectInteractiveVisual, renderAjSr04mPureSvg, renderLm2596BuckPureSvg, renderLogicLevelShifterPureSvg, renderLr7843MosfetPureSvg, renderTtlToRs485PureSvg, renderWokwiElementPure1To1, resolveWokwiElementTag } from "./03b_canvas_part_renderers.js";
import { renderAuthenticArduinoMega2560Svg, renderIecSchematicSymbolSvg, renderOfflineBuzzerSvg, renderOfflineGenericCatalogPartInner, renderOfflineLedSvg, renderOfflinePushbuttonSvg, renderOfflineResistorSvg, renderOfflineSlideSwitchSvg } from "./03b2_board_svgs_and_iec_symbols.js";
import { isSchematicSymbolMode } from "./03e_canvas_erc_crossprobe.js";
import { isWokwiDirectPart } from "./02c_wokwi_pin_catalog_and_layout.js";
import { simideGenericPanelHtml } from "./04e_live_circuit_fx.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_PART_KEY_RULES, simidePartKeys;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_PART_KEY_RULES":
      SIMIDE_PART_KEY_RULES = value;
      break;
    case "simidePartKeys":
      simidePartKeys = value;
      break;
  }
  return value;
}
Object.assign(window, { simidePartRuleMatches, simidePartKeyIndexGet, simidePartRenderers, simidePartCandidates, buildPartVisualInner });
Object.defineProperties(window, {
  simidePartKeyIndex: { configurable: true, get: () => simidePartKeyIndex, set: (v) => { simidePartKeyIndex = v; } },
  simidePartKeyIndexRules: { configurable: true, get: () => simidePartKeyIndexRules, set: (v) => { simidePartKeyIndexRules = v; } },
  simidePartRenderersSorted: { configurable: true, get: () => simidePartRenderersSorted, set: (v) => { simidePartRenderersSorted = v; } },
  simidePartRenderersSortedLen: { configurable: true, get: () => simidePartRenderersSortedLen, set: (v) => { simidePartRenderersSortedLen = v; } },
});
// SimIDE Studio v3.0 — Module 03b3: buildPartVisualInner = dispatcher over the part renderer table SIMIDE_PART_RENDERERS
// (P144 MOD-5). View entries (Schematic symbol view, Wokwi-direct view) live here; part families in src/03b5 and src/03b6.
// Part renderer table (P144 MOD-5): each entry was one `if (...) { ... }` branch of buildPartVisualInner; the branch body is
// unchanged. Entries run in `order` (the original branch order); a render that returns undefined falls through like before.
    (window.SIMIDE_PART_RENDERERS = window.SIMIDE_PART_RENDERERS || []).push(
      // ======================================================================
      // SYNCHRONIZED IEC 60617 / EPLAN SCHEMATIC SYMBOL VIEW
      // Shares 100% of netlist, pin coordinates, and simulation state with
      // Physical Wiring View! Pure line-only style (no black background).
      // ======================================================================
      { order: 1, key: "schematic-symbol-view", family: "view",
        match: (part, plotStyleOverride, isMega2, activeNode, maxTank) => (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode()),
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const eff = getEffectivePartLayout(part);
        const w0 = eff.w0 || eff.w || 180;
        const h0 = eff.h0 || eff.h || 110;
        const desig = getIecDesignatorForPart(part);
        return `
          <div class="wokwi-pure-stage iec-schematic-symbol-stage relative select-none" data-iec-symbol-part="${simideA(part.id)}" data-iec-designator="${simideA(desig.code)}" style="width:${w0}px; height:${h0}px; overflow:visible;">
            <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
              ${renderIecSchematicSymbolSvg(part, activeNode, maxTank, plotStyleOverride)}
            </div>
            <div title="${simideA(`${desig.code} ${desig.title} (${part.id})`)} — Click to cross-probe / configure" style="position:absolute;inset:0;cursor:pointer;"></div>
          </div>
        `;
      } } },

      // ======================================================================
      // VELXIO / WOKWI NATIVE 1:1 MODE (`isWokwiDirectPart(part) === true`)
      // Renders ONLY the pure `<wokwi-*>` Web Component at (0,0) with 1:1
      // natural dimensions so `element.pinInfo` coordinates match 100%!
      // ======================================================================
      { order: 2, key: "wokwi-direct-view", family: "view",
        match: (part, plotStyleOverride, isMega2, activeNode, maxTank) => (typeof isWokwiDirectPart === "function" && isWokwiDirectPart(part)),
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const eff = getEffectivePartLayout(part);
        const tag = eff.wokwiTag || resolveWokwiElementTag(part);
        const w0 = eff.w0 || eff.w;
        const h0 = eff.h0 || eff.h;
        const isRunning = !!simState.running;

        if (tag === "wokwi-arduino-mega" || tag === "wokwi-arduino-uno" || tag === "wokwi-arduino-nano" || tag === "wokwi-pi-pico") {
          const ledPwrAttr = isRunning ? 'ledPower="true"' : "";
          const led13Attr = isRunning ? 'led13="true"' : "";
          const ledTxRxAttr = (isRunning && activeNode?.uart_connected) ? 'ledTX="true" ledRX="true"' : "";
          const pwrLed = isRunning ? "#80ff80" : "#475569";
          const txRxLed = (isRunning && activeNode?.uart_connected) ? "#facc15" : "#475569";
          const lLed = isRunning ? "#ff8080" : "#475569";
          // only the Mega has its own state-aware drawing; Uno / Nano / Pico use their real offline drawings (P49)
          const fallbackSvg = tag === "wokwi-arduino-mega" ? renderAuthenticArduinoMega2560Svg(w0, h0, pwrLed, lLed, txRxLed) : "";
          return renderWokwiElementPure1To1(tag, `${ledPwrAttr} ${led13Attr} ${ledTxRxAttr}`.trim(), w0, h0, fallbackSvg);
        }

        if (tag === "simide-aj-sr04m") {
          const isUs1 = (part.id === "us1");
          const isUs2 = (part.id === "us2");
          const lvl = Number((isUs1 ? activeNode.us1_level_cm : (isUs2 ? activeNode.us2_level_cm : parseFloat(part.attrs?.waterLevelCm || 150))) ?? 150) || 0;
          const dist = Math.max(0, maxTank - lvl);
          const usWireOk = isUs1
            ? (isRoleConnected("us1_vcc") && isRoleConnected("us1_gnd") && isRoleConnected("us1_trig") && isRoleConnected("us1_echo"))
            : (isUs2
              ? (isRoleConnected("us2_vcc") && isRoleConnected("us2_gnd") && isRoleConnected("us2_trig") && isRoleConnected("us2_echo"))
              : true);
          const manualFault = isUs1 ? !!activeNode.manual_fault_us1 : (isUs2 ? !!activeNode.manual_fault_us2 : (part.attrs?.fault === "1"));
          if (isUs1 && usWireOk && !manualFault) {
            activeNode.error_sensor1 = 0;
            activeNode.us1_fail_streak = 0;
          } else if (isUs1 && !usWireOk) {
            activeNode.error_sensor1 = 1;
          }
          if (isUs2 && usWireOk && !manualFault) {
            activeNode.error_sensor2 = 0;
            activeNode.us2_fail_streak = 0;
          } else if (isUs2 && !usWireOk) {
            activeNode.error_sensor2 = 1;
          }
          const isErr = !usWireOk || manualFault || (isUs1 ? !!activeNode.error_sensor1 : (isUs2 ? !!activeNode.error_sensor2 : false));
          const isActiveSensor = !isErr && ((isUs1 && activeNode.sensor_active === 1) || (isUs2 && activeNode.sensor_active === 2));
          return `
            <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="simide-aj-sr04m" style="width:${w0}px; height:${h0}px; overflow:visible;">
              <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
                ${renderAjSr04mPureSvg(part.id || "US1", isErr, isActiveSensor, lvl, dist)}
              </div>
              <div title="${simideA((part.id || 'US').toUpperCase())} (AJ-SR04M Waterproof Ultrasonic) — Level: ${lvl.toFixed(1)} cm | Dist: ${dist.toFixed(1)} cm (Click to configure)" style="position:absolute;inset:0;cursor:pointer;"></div>
            </div>
          `;
        }

        if (tag === "wokwi-hc-sr04") {
          const isUs1 = (part.id === "us1");
          const isUs2 = (part.id === "us2");
          const lvl = Number((isUs1 ? activeNode.us1_level_cm : (isUs2 ? activeNode.us2_level_cm : parseFloat(part.attrs?.waterLevelCm || 150))) ?? 150) || 0;
          const dist = Math.max(0, maxTank - lvl);
          const fallbackHcSvg = `
            <svg viewBox="0 0 172.8 108" width="${w0}" height="${h0}" style="width:${w0}px;height:${h0}px;display:block;">
              <rect x="0" y="0" width="172.8" height="77.8" rx="2" fill="#2c618c"/>
              <circle cx="35.5" cy="38.9" r="31" fill="#d9d9d9"/><circle cx="35.5" cy="38.9" r="22" fill="#52525b"/>
              <circle cx="137.3" cy="38.9" r="31" fill="#d9d9d9"/><circle cx="137.3" cy="38.9" r="22" fill="#52525b"/>
              <rect x="70.8" y="72.5" width="38.4" height="9.6" rx="1" fill="#18181b"/>
              <line x1="75.6" y1="78" x2="75.6" y2="104" stroke="#d4d4d8" stroke-width="2.6" stroke-linecap="round"/>
              <line x1="85.2" y1="78" x2="85.2" y2="104" stroke="#d4d4d8" stroke-width="2.6" stroke-linecap="round"/>
              <line x1="94.8" y1="78" x2="94.8" y2="104" stroke="#d4d4d8" stroke-width="2.6" stroke-linecap="round"/>
              <line x1="104.4" y1="78" x2="104.4" y2="104" stroke="#d4d4d8" stroke-width="2.6" stroke-linecap="round"/>
            </svg>
          `;
          return renderWokwiElementPure1To1("wokwi-hc-sr04", "", w0, h0, fallbackHcSvg, `<div title="${simideA(part.id.toUpperCase())} (HC-SR04) — Level: ${lvl.toFixed(1)} cm | Dist: ${dist.toFixed(1)} cm (Click to trim)" style="position:absolute;inset:0;cursor:pointer;"></div>`);
        }

        if (tag === "wokwi-esp32-c3-supermini") {
          return `
            <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="wokwi-esp32-c3-supermini" style="width:${w0}px; height:${h0}px; overflow:visible;">
              <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
                ${ESP32_C3_SUPERMINI_PURE_SVG || ESP32_C3_SUPERMINI_PURE_SVG}
              </div>
            </div>
          `;
        }

        if (tag === "simide-lm2596-buck") {
          const is3v3 = (part.id === "buck_3v3");
          const vinOk = is3v3
            ? (isRoleConnected("buck_3v3_vin") && isRoleConnected("buck_3v3_vin_gnd"))
            : (isRoleConnected("pwr_adapter_vcc") && isRoleConnected("pwr_adapter_gnd"));
          const voutAttr = part.attrs?.vout || (is3v3 ? "3.3V" : "5.0V");
          return `
            <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="simide-lm2596-buck" style="width:${w0}px; height:${h0}px; overflow:visible;">
              <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
                ${renderLm2596BuckPureSvg(vinOk, voutAttr)}
              </div>
            </div>
          `;
        }

        if (tag === "simide-lr7843-mosfet") {
          const activeNode = isMega2 ? simState.mega2 : simState.mega1;
          const mosfetOn = (part.id === "mosfet_fan")
            ? !!(activeNode.esp32_fan_on && isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in"))
            : (part.attrs?.active === "1");
          return `
            <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="simide-lr7843-mosfet" style="width:${w0}px; height:${h0}px; overflow:visible;">
              <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
                ${renderLr7843MosfetPureSvg(mosfetOn)}
              </div>
            </div>
          `;
        }

        if (tag === "simide-logic-level-shifter-4ch") {
          return `
            <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="simide-logic-level-shifter-4ch" style="width:${w0}px; height:${h0}px; overflow:visible;">
              <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
                ${renderLogicLevelShifterPureSvg()}
              </div>
            </div>
          `;
        }

        if (tag === "simide-ttl-to-rs485") {
          const rsPwrOk = isRoleConnected("rs485_vcc") && isRoleConnected("rs485_gnd");
          const rsBusOk = rsPwrOk && isRoleConnected("rs485_di") && isRoleConnected("rs485_ro") && isRoleConnected("rs485_bus_a") && isRoleConnected("rs485_bus_b");
          return `
            <div class="wokwi-pure-stage relative select-none" data-wokwi-pure-tag="simide-ttl-to-rs485" style="width:${w0}px; height:${h0}px; overflow:visible;">
              <div style="position:absolute; left:0; top:0; width:${w0}px; height:${h0}px; pointer-events:none;">
                ${renderTtlToRs485PureSvg(rsBusOk)}
              </div>
            </div>
          `;
        }

        if (tag === "wokwi-esp32-devkit-v1") {
          const espPwrOk = isRoleConnected("esp_vcc") && isRoleConnected("esp_gnd");
          const ledAttr = espPwrOk ? 'ledPower="true"' : "";
          const fallbackEspSvg = `
            <svg viewBox="0 0 ${w0} ${h0}" width="${w0}" height="${h0}" style="width:${w0}px;height:${h0}px;display:block;">
              <rect x="2" y="14" width="${w0 - 4}" height="${h0 - 18}" rx="4" fill="#18181b" stroke="#3f3f46" stroke-width="1.5"/>
              <text x="${Math.round(w0 / 2)}" y="${Math.round(h0 / 2)}" text-anchor="middle" fill="#e4e4e7" font-size="12" font-family="monospace" font-weight="bold">ESP32</text>
            </svg>
          `;
          return renderWokwiElementPure1To1("wokwi-esp32-devkit-v1", ledAttr, w0, h0, fallbackEspSvg);
        }

        if (tag === "wokwi-ssd1306") {
          const fallbackOledSvg = `
            <svg viewBox="0 0 ${w0} ${h0}" width="${w0}" height="${h0}" style="width:${w0}px;height:${h0}px;display:block;">
              <rect x="2" y="4" width="${w0 - 4}" height="${h0 - 8}" rx="4" fill="#054a91" stroke="#38bdf8" stroke-width="1.2"/>
              <circle cx="10" cy="12" r="3.5" fill="#090d16" stroke="#eab308" stroke-width="1"/>
              <circle cx="${w0 - 10}" cy="12" r="3.5" fill="#090d16" stroke="#eab308" stroke-width="1"/>
              <circle cx="10" cy="${h0 - 12}" r="3.5" fill="#090d16" stroke="#eab308" stroke-width="1"/>
              <circle cx="${w0 - 10}" cy="${h0 - 12}" r="3.5" fill="#090d16" stroke="#eab308" stroke-width="1"/>
              <text x="34.5" y="22" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="6.2">SDA</text>
              <text x="44.1" y="22" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="6.2">SCL</text>
              <text x="63.3" y="22" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="6.2">GND</text>
              <text x="72.9" y="22" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="6.2">VIN</text>
              <rect x="16" y="27" width="103" height="58" rx="2" fill="#020617" stroke="#475569" stroke-width="1"/>
              <text x="${w0 / 2}" y="${h0 - 9}" text-anchor="middle" fill="#bae6fd" font-family="monospace" font-weight="bold" font-size="6.5">SSD1306 128x64 OLED</text>
            </svg>
          `;
          const oledCanvasOverlay = `
            <canvas id="oledCanvas" data-simide-oled="1" width="128" height="64" style="position:absolute; left:19px; top:30px; width:97px; height:52px; background:#020617; border-radius:2px; pointer-events:none;"></canvas>
          `;
          return renderWokwiElementPure1To1("wokwi-ssd1306", "", w0, h0, fallbackOledSvg, oledCanvasOverlay);
        }

        if (tag === "wokwi-ds1307") {
          const fallbackRtcSvg = `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 75.6 75.6" width="${w0}" height="${h0}" style="width:${w0}px;height:${h0}px;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
              <!-- Royal-Blue Rounded DS1307 RTC PCB (Exact 1:1 Wokwi Layout) -->
              <rect x="0.8" y="0.8" width="74.0" height="74.0" rx="6.5" fill="#02579b" stroke="#013a6b" stroke-width="0.8"/>
              <!-- 2 Plated Mounting Holes (Top-Right & Bottom-Left) -->
              <circle cx="66.2" cy="9.4" r="5.4" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6"/>
              <circle cx="66.2" cy="9.4" r="3.4" fill="#0f172a"/>
              <circle cx="9.4" cy="66.2" r="5.4" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6"/>
              <circle cx="9.4" cy="66.2" r="3.4" fill="#0f172a"/>
              <!-- White CR2032 Coin-Cell Holder Base on Right -->
              <path d="M 41 13 L 66 13 L 72 22 L 72 58 L 66 72 L 56 72 L 56 64 L 41 64 L 36 56 L 36 21 Z" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="0.6"/>
              <circle cx="53.5" cy="40.5" r="16.5" fill="#d4d4d8" stroke="#9ca3af" stroke-width="0.7"/>
              <!-- 2 Round Gold Contact Pads inside Battery Holder + Plus Sign -->
              <circle cx="51.5" cy="29.5" r="5.6" fill="#eab308"/>
              <circle cx="51.5" cy="51.5" r="5.6" fill="#eab308"/>
              <text x="41.5" y="43.5" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="7.5">+</text>
              <!-- 8-Pin SOIC DS1307 IC in Upper-Left-Center -->
              <g fill="#cbd5e1">
                <rect x="20.2" y="16.5" width="1.8" height="4.5"/><rect x="23.6" y="16.5" width="1.8" height="4.5"/>
                <rect x="27.0" y="16.5" width="1.8" height="4.5"/><rect x="30.4" y="16.5" width="1.8" height="4.5"/>
                <rect x="20.2" y="36.0" width="1.8" height="4.5"/><rect x="23.6" y="36.0" width="1.8" height="4.5"/>
                <rect x="27.0" y="36.0" width="1.8" height="4.5"/><rect x="30.4" y="36.0" width="1.8" height="4.5"/>
              </g>
              <rect x="19.0" y="20.5" width="14.4" height="16.0" rx="0.8" fill="#262626" stroke="#171717" stroke-width="0.5"/>
              <!-- 32.768kHz Cylindrical Crystal Oscillator Below IC -->
              <line x1="21.8" y1="42.5" x2="21.8" y2="46.8" stroke="#cbd5e1" stroke-width="1.3"/>
              <line x1="25.8" y1="42.5" x2="25.8" y2="46.8" stroke="#cbd5e1" stroke-width="1.3"/>
              <rect x="19.0" y="46.5" width="9.6" height="23.5" rx="1.6" fill="#18181b" stroke="#3f3f46" stroke-width="0.5"/>
              <!-- 5 Left Gold-Plated Through-Hole Pads (GND, 5V, SDA, SCL, SQW at x=7.5, y=25.5..63.9) -->
              ${[
                { n: "GND", y: 25.5 },
                { n: "5V",  y: 35.1 },
                { n: "SDA", y: 44.7 },
                { n: "SCL", y: 54.3 },
                { n: "SQW", y: 63.9 }
              ].map(p => `
                <circle cx="7.5" cy="${p.y}" r="3.1" fill="#090d16" stroke="#eab308" stroke-width="1.4"/>
                <g transform="translate(13.2, ${p.y}) rotate(90)">
                  <text x="0" y="1.6" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="4.5">${p.n}</text>
                </g>
              `).join("")}
              <!-- Bottom Silkscreen Labels RTC / DS1307 -->
              <text x="38" y="67.2" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="6.0">RTC</text>
              <text x="38" y="72.8" text-anchor="middle" fill="#e2e8f0" font-family="sans-serif" font-size="4.6">DS1307</text>
            </svg>
          `;
          return renderWokwiElementPure1To1("wokwi-ds1307", "", w0, h0, fallbackRtcSvg);
        }

        if (tag === "wokwi-slide-switch") {
          let isOn = false;
          if (part.id === "sw_flow_a") isOn = !!(isMega2 ? simState.mega2.flow_tr_lab_a : simState.mega1.flow_a);
          else if (part.id === "sw_flow_b") isOn = !!(isMega2 ? simState.mega2.flow_tr_lab_b : simState.mega1.flow_b);
          else if (part.id === "sw_flow_c") isOn = !!simState.mega1.flow_c;
          else if (part.id === "sw_toren_radar") isOn = !!simState.mega1.toren_kosong;
          else if (part.id === "sw_press") isOn = !!simState.mega2.pressure_switch;
          else isOn = part.attrs?.value === "1";
          return renderWokwiElementPure1To1("wokwi-slide-switch", `value="${isOn ? '1' : '0'}"`, w0, h0, renderOfflineSlideSwitchSvg(isOn));
        }

        if (tag === "wokwi-pushbutton" || tag === "wokwi-pushbutton-6mm") {
          const btnColor = part.attrs?.color || "green";
          const isPressed = part.attrs?.pressed === "1";
          return renderWokwiElementPure1To1(tag, `color="${btnColor}" ${isPressed ? 'pressed="true"' : ''}`, w0, h0, renderOfflinePushbuttonSvg(btnColor, isPressed, tag === "wokwi-pushbutton-6mm"));
        }

        if (tag === "wokwi-led") {
          const cName = part.attrs?.color || "green";
          const isLit = part.attrs?.lit === "1";
          return renderWokwiElementPure1To1("wokwi-led", `color="${cName}" ${isLit ? 'value="1"' : ''}`, w0, h0, renderOfflineLedSvg(cName, isLit));
        }

        if (tag === "wokwi-buzzer") {
          const bzWireOk = isInternalSubRoleConnected("btn_panel", ["sub_buzzer", "sub_buzzer_gnd"], ["bz_alarm"]);
          const bzOn = !!(activeNode.error_active && !activeNode.alarm_ack && activeNode.buzzer_enabled && bzWireOk);
          return renderWokwiElementPure1To1("wokwi-buzzer", `${bzOn ? 'hasSignal="true"' : ''}`, w0, h0, renderOfflineBuzzerSvg(bzOn));
        }

        if (tag === "wokwi-resistor") {
          const ohms = part.attrs?.value || "220";
          return renderWokwiElementPure1To1("wokwi-resistor", `value="${ohms}"`, w0, h0, renderOfflineResistorSvg(ohms));
        }

        return buildWokwiDirectInteractiveVisual(part, tag, w0, h0, activeNode, isMega2, maxTank);
      } } },
    );
    // P146 MOD-8: WHICH renderer draws a part is data, kept in this one table (renderer key -> rule). The renderer
    // entries only say HOW to draw. Rule fields (a part matches when an id field OR a type field matches, then every
    // guard holds):
    //   ids / idPrefix          legacy fixed ids from older projects (us1, oled1, buck_5v …)
    //   idUnlessTypeIncludes    the ids match only when the type does not contain this text
    //   types / typeIncludes    exact type names / text the type contains (board families: "esp32", "arduino" …)
    //   notIds, when(part)      guards
    // One part can match several keys; they are tried in renderer `order` and the first render that returns
    // something wins (the same fall-through as the old if-chain). Entries with their own `match` (the two view
    // modes, or add-ons) still work.
    /** @type {Record<string, SimidePartKeyRule>} */
    window.SIMIDE_PART_KEY_RULES = simideBind__("SIMIDE_PART_KEY_RULES", {
      "ultrasonic": { ids: ["us1", "us2"], types: ["simide-hc-sr04", "simide-aj-sr04m"] },
      "arduino-pico-board": { ids: ["mcu1"], idUnlessTypeIncludes: "esp32", typeIncludes: ["arduino", "pico", "nucleo", "stm32"] },
      "slide-switch": { types: ["simide-slide-switch"] },
      "relay-module": { types: ["simide-relay-module"] },
      "operator-panel-generated": { types: ["part-operator-panel-vertical"], notIds: ["btn_panel"],
        when: (part) => !!(part.attrs && part.attrs.ledCount !== undefined && typeof simideGenericPanelHtml === "function") },
      "operator-panel-vertical": { types: ["part-operator-panel-vertical"] },
      "operator-panel": { ids: ["btn_panel"], types: ["part-operator-panel"] },
      "rtc-ds1307": { ids: ["rtc1"], types: ["simide-ds1307", "wokwi-ds1307"] },
      "oled-ssd1306": { ids: ["oled1"], types: ["simide-ssd1306", "wokwi-ssd1306"] },
      "dc-power-adapter": { ids: ["pwr_adapter"], types: ["part-dc-power-adapter"] },
      "buck-converter": { idPrefix: "buck_", types: ["part-dcdc-stepdown", "part-dc-dc-stepdown", "simide-lm2596-buck"] },
      "lr7843-mosfet": { ids: ["mosfet_fan"], types: ["part-lr7843-mosfet", "simide-lr7843-mosfet"] },
      "dc-cooling-fan": { ids: ["fan_esp32"], types: ["part-dc-cooling-fan"] },
      "level-shifter": { ids: ["level_shifter"], types: ["part-logic-level-shifter"] },
      "rs485-transceiver": { ids: ["rs485_mod"], types: ["part-rs485-transceiver", "part-rs485-max485"] },
      "esp32-board": { ids: ["esp_bridge"], typeIncludes: ["esp32"] },
      "industrial-contactor": { types: ["part-industrial-contactor"] },
      "dc-dc-stepdown-catalog": { types: ["part-dc-dc-stepdown"] },
      "level-shifter-catalog": { types: ["part-logic-level-shifter"] },
      "mcc-load-panel": { types: ["part-mcc-load-panel"] },
      "terminal-block": { types: ["part-terminal-block"] },
      "pushbutton": { types: ["simide-pushbutton", "wokwi-pushbutton", "simide-pushbutton-6mm", "wokwi-pushbutton-6mm"] },
      "resistor": { types: ["simide-resistor", "wokwi-resistor"] },
      "led": { types: ["simide-led", "wokwi-led"] },
      "buzzer": { types: ["simide-buzzer", "wokwi-buzzer"] },
      "pump-motor": { types: ["simide-pump-motor"] },
    });
    /** @param {SimidePartKeyRule} rule @param {string} id @param {string} type @param {SimidePart} part @returns {boolean} */
    export function simidePartRuleMatches(rule, id, type, part) {
      const byId = (!!rule.ids && rule.ids.includes(id) && !(rule.idUnlessTypeIncludes && type.includes(rule.idUnlessTypeIncludes)))
        || (!!rule.idPrefix && id.startsWith(rule.idPrefix));
      const byType = (!!rule.types && rule.types.includes(type)) || (!!rule.typeIncludes && rule.typeIncludes.some((t) => type.includes(t)));
      if (!byId && !byType) return false;
      if (rule.notIds && rule.notIds.includes(id)) return false;
      return !rule.when || !!rule.when(part);
    }
    // Index: exact type and exact id go straight to their keys; only rules with a prefix / "contains" are scanned.
    export let simidePartKeyIndex = null, simidePartKeyIndexRules = null;
    export function simidePartKeyIndexGet() {
      const rules = SIMIDE_PART_KEY_RULES;
      if (simidePartKeyIndex && simidePartKeyIndexRules === rules && simidePartKeyIndex.n === Object.keys(rules).length) return simidePartKeyIndex;
      const byType = new Map(), byId = new Map(), scan = [];
      const add = (m, k, key) => { if (!m.has(k)) m.set(k, []); m.get(k).push(key); };
      for (const [key, r] of Object.entries(rules)) {
        (r.types || []).forEach((t) => add(byType, t, key));
        (r.ids || []).forEach((i) => add(byId, i, key));
        if (r.idPrefix || (r.typeIncludes && r.typeIncludes.length)) scan.push(key);
      }
      simidePartKeyIndexRules = rules;
      return (simidePartKeyIndex = { byType, byId, scan, n: Object.keys(rules).length });
    }
    // All renderer keys whose rule matches this part (unordered set; the dispatcher orders them).
    /** @param {SimidePart} part @returns {Set<string>} */
    window.simidePartKeys = simideBind__("simidePartKeys", function (part) {
      const id = String((part && part.id) || ""), type = String((part && part.type) || "");
      const ix = simidePartKeyIndexGet(), rules = SIMIDE_PART_KEY_RULES, out = new Set();
      for (const key of [...(ix.byType.get(type) || []), ...(ix.byId.get(id) || []), ...ix.scan]) {
        if (!out.has(key) && simidePartRuleMatches(rules[key], id, type, part)) out.add(key);
      }
      return out;
    });
    export let simidePartRenderersSorted = null, simidePartRenderersSortedLen = -1;
    /** @returns {SimidePartRenderer[]} */
    export function simidePartRenderers() {
      const all = window.SIMIDE_PART_RENDERERS;
      if (simidePartRenderersSortedLen !== all.length) {
        simidePartRenderersSorted = all.slice().sort((a, b) => a.order - b.order);
        simidePartRenderersSortedLen = all.length;
      }
      return simidePartRenderersSorted;
    }
    window.simidePartRenderers = simidePartRenderers;
    // Renderer entries to try for this part, in order: entries with their own match() (view modes, add-ons) plus
    // the entries whose key SIMIDE_PART_KEY_RULES gives for the part.
    /** @param {SimidePart} part @returns {SimidePartRenderer[]} */
    export function simidePartCandidates(part, plotStyleOverride, isMega2, activeNode, maxTank) {
      const keys = simidePartKeys(part);
      return simidePartRenderers().filter((r) => (r.match ? r.match(part, plotStyleOverride, isMega2, activeNode, maxTank) : keys.has(r.key)));
    }
    // Which table entry draws this part (null = generic catalog SVG). Same order and fall-through as buildPartVisualInner.
    window.simidePartRendererFor = function (part, plotStyleOverride = null) {
      const isMega2 = (simState.activePreset === "mega2");
      const activeNode = isMega2 ? simState.mega2 : simState.mega1;
      const maxTank = isMega2 ? 200 : 260;
      for (const r of simidePartCandidates(part, plotStyleOverride, isMega2, activeNode, maxTank)) {
        if (r.render(part, plotStyleOverride, isMega2, activeNode, maxTank) !== undefined) return r.key;
      }
      return null;
    };

    /** @param {SimidePart} part @returns {string} visual markup for the part body */
    export function buildPartVisualInner(part, plotStyleOverride = null) {
      const isMega2 = (simState.activePreset === "mega2");
      const activeNode = isMega2 ? simState.mega2 : simState.mega1;
      const maxTank = isMega2 ? 200 : 260;
      for (const r of simidePartCandidates(part, plotStyleOverride, isMega2, activeNode, maxTank)) {
        const out = r.render(part, plotStyleOverride, isMega2, activeNode, maxTank);
        if (out !== undefined) return out;
      }

      // Generic or Custom Sub-Assembly / Catalog Part (100% Offline SVG)
      return renderOfflineGenericCatalogPartInner(part);
    }
