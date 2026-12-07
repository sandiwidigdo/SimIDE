import "./03b_canvas_part_renderers.js";
import { currentSchematic, getSubAssemblyMetaForPart, simState } from "./02_boards_and_subassembly_presets.js";
import { SIMIDE_IEC_SYMBOL, getActiveSchemPageId, getEffectivePartLayout } from "./02d_schematic_pages_and_part_specs.js";
import { getIecDesignatorForPart, getPinPadInset, isActualPartPinMode, isRoleConnected, simideH, simideJsArg, simideSubAssemblyXrefText } from "./03_canvas_svg_and_wiring.js";
import { WOKWI_ELEMENT_NATURAL_SIZES, getUnrotatedPartDimensions, renderWokwiElementScaled, resolveWokwiElementTag, sanitizeSimIdeType } from "./03b_canvas_part_renderers.js";
import { WOKWI_NATIVE_PIN_INFO } from "./02c_wokwi_pin_catalog_and_layout.js";
import { simideIsPartSelected } from "./03d_canvas_component_popovers.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideOfflineWokwiSvgs;
function simideBind__(name, value) {
  switch (name) {
    case "simideOfflineWokwiSvgs":
      simideOfflineWokwiSvgs = value;
      break;
  }
  return value;
}
Object.assign(window, { renderAuthenticArduinoMega2560Svg, renderOfflineBoardSvg, renderOfflinePushbuttonSvg, renderOfflineLedSvg, renderOfflineBuzzerSvg, renderOfflineResistorSvg, renderOfflineRelayKs2eSvg, renderOfflineSlideSwitchSvg, renderOfflineGenericCatalogPartInner, simideMeasureSvgFragment, simideIecPinDisplayName, simideSymbolTextScale, renderIecSchematicSymbolSvg });
Object.defineProperties(window, {
  SIMIDE_OFFLINE_COLORS: { configurable: true, get: () => SIMIDE_OFFLINE_COLORS, set: (v) => simideWindowValue("SIMIDE_OFFLINE_COLORS", v) },
  offlineColor: { configurable: true, get: () => offlineColor, set: (v) => simideWindowValue("offlineColor", v) },
  offlineSvgOpen: { configurable: true, get: () => offlineSvgOpen, set: (v) => simideWindowValue("offlineSvgOpen", v) },
  simideSvgBBoxCache: { configurable: true, get: () => simideSvgBBoxCache, set: (v) => simideWindowValue("simideSvgBBoxCache", v) },
});
// SimIDE Studio v3.0 — Module 03b2: offline board SVGs (Mega 2560, catalog parts), SVG measuring, IEC 60617 symbol renderer
// Split from src/03b without code changes (P142, MOD-3); loaded right after src/03b, same global scope.

    export function renderAuthenticArduinoMega2560Svg(w0 = 392.6, h0 = 201.6, pwrLed = "#80ff80", lLed = "#ff8080", txRxLed = "#facc15") {
      // Single Source of Truth (SSOT): derive every socket hole directly from WOKWI_NATIVE_PIN_INFO["wokwi-arduino-mega"]
      const canonicalPins = (typeof window !== "undefined" && WOKWI_NATIVE_PIN_INFO && WOKWI_NATIVE_PIN_INFO["wokwi-arduino-mega"]) || [];
      const topSubMap = { "1": "TX-", "0": "RX-", "14": "TX3", "15": "RX3", "16": "TX2", "17": "RX2", "18": "TX1", "19": "RX1", "20": "SDA", "21": "SCL" };
      const topPins = canonicalPins.filter(p => p.side === "top").map(p => ({
        anchor: p.name,
        n: p.name.startsWith("GND") ? "GND" : p.name,
        x: p.x,
        y: p.y,
        sub: topSubMap[p.name] || ""
      }));
      const botPins = canonicalPins.filter(p => p.side === "bottom").map(p => ({
        anchor: p.name,
        n: p.name.startsWith("GND") ? "GND" : (p.name === "VIN" ? "Vin" : p.name),
        x: p.x,
        y: p.y
      }));
      const rightPins = canonicalPins.filter(p => p.side === "right");
      const rightByY = new Map();
      rightPins.forEach(p => {
        const yk = p.y.toFixed(1);
        if (!rightByY.has(yk)) rightByY.set(yk, { y: p.y, left: null, right: null });
        const row = rightByY.get(yk);
        if (p.x < 379) row.left = p; else row.right = p;
      });
      const rightRows = Array.from(rightByY.values()).sort((a, b) => a.y - b.y).map(row => ({
        y: row.y,
        left: row.left,
        right: row.right,
        lblL: row.left ? (row.left.name.startsWith("5V") ? "5V" : (row.left.name.startsWith("GND") ? "GND" : row.left.name)) : ""
      }));

      // QFP-100 ATmega2560 gull-wing leads (25 per side around x=150..186, y=82..118)
      let qfpLeads = "";
      for (let i = 0; i < 15; i++) {
        const off = 84.5 + i * 2.15;
        const offX = 152.5 + i * 2.15;
        qfpLeads += `<rect x="146.5" y="${off.toFixed(1)}" width="3.5" height="1.1" fill="#cbd5e1"/>`;
        qfpLeads += `<rect x="186.0" y="${off.toFixed(1)}" width="3.5" height="1.1" fill="#cbd5e1"/>`;
        qfpLeads += `<rect x="${offX.toFixed(1)}" y="78.5" width="1.1" height="3.5" fill="#cbd5e1"/>`;
        qfpLeads += `<rect x="${offX.toFixed(1)}" y="118.0" width="1.1" height="3.5" fill="#cbd5e1"/>`;
      }

      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 392.6 201.6" width="${w0}" height="${h0}" style="width:${w0}px;height:${h0}px;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
          <!-- Authentic Arduino Mega 2560 Teal-Blue PCB Contour -->
          <path d="M 18 1.5 L 382 1.5 L 391.5 11 L 391.5 190.6 L 382 200.1 L 18 200.1 Z" fill="#1d6896" stroke="#104466" stroke-width="1.4"/>
          <path d="M 20 3.5 L 380.5 3.5 L 389.5 12.5 L 389.5 189.1 L 380.5 198.1 L 20 198.1 Z" fill="none" stroke="#38bdf8" stroke-width="0.4" opacity="0.45"/>

          <!-- 6 Plated Mounting Holes with Dark Centers -->
          <g fill="#090d16" stroke="#cbd5e1" stroke-width="1.2">
            <circle cx="54" cy="13" r="4.5"/>
            <circle cx="54" cy="188.6" r="4.5"/>
            <circle cx="204" cy="72" r="4.5"/>
            <circle cx="218" cy="188.6" r="4.5"/>
            <circle cx="362" cy="13" r="4.5"/>
            <circle cx="362" cy="188.6" r="4.5"/>
          </g>

          <!-- USB-B Metallic Port (Left Top) -->
          <rect x="0" y="34" width="45" height="48" rx="2" fill="#a8a8a7" stroke="#64748b" stroke-width="1.1"/>
          <rect x="4" y="38" width="37" height="40" rx="1" fill="#b8b8b7" stroke="#71717a" stroke-width="0.7"/>
          <line x1="12" y1="38" x2="12" y2="78" stroke="#71717a" stroke-width="0.7"/>

          <!-- DC Barrel Power Jack (Left Bottom) -->
          <rect x="3" y="144" width="47" height="41" rx="2.5" fill="#111827" stroke="#020617" stroke-width="1.1"/>
          <rect x="12" y="148" width="36" height="33" rx="1.5" fill="#1e293b" stroke="#090d16" stroke-width="0.7"/>

          <!-- Surface-Mount Electrolytic Capacitors & Voltage Regulator near Barrel Jack -->
          <g transform="translate(66, 136)">
            <rect x="0" y="0" width="16" height="16" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
            <circle cx="8" cy="8" r="6.2" fill="#94a3b8" stroke="#475569" stroke-width="0.6"/>
            <rect x="0" y="22" width="16" height="16" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>
            <circle cx="8" cy="30" r="6.2" fill="#94a3b8" stroke="#475569" stroke-width="0.6"/>
          </g>
          <!-- DPAK 5V Regulator -->
          <rect x="48" y="114" width="16" height="20" rx="1.2" fill="#18181b" stroke="#475569" stroke-width="0.7"/>
          <rect x="45" y="117" width="4" height="14" fill="#cbd5e1"/>

          <!-- Top Black Female Header Plastic Strips (SCL..8, 7..0, 14..21) -->
          <rect x="79.5" y="4.2" width="96.4" height="10.6" rx="1" fill="#222226" stroke="#090d16" stroke-width="0.7"/>
          <rect x="181.3" y="4.2" width="77.2" height="10.6" rx="1" fill="#222226" stroke="#090d16" stroke-width="0.7"/>
          <rect x="263.8" y="4.2" width="77.2" height="10.6" rx="1" fill="#222226" stroke="#090d16" stroke-width="0.7"/>

          <!-- Bottom Black Female Header Plastic Strips (IOREF..Vin, A0..A7, A8..A15) -->
          <rect x="127.5" y="186.7" width="67.6" height="10.6" rx="1" fill="#222226" stroke="#090d16" stroke-width="0.7"/>
          <rect x="200.5" y="186.7" width="77.2" height="10.6" rx="1" fill="#222226" stroke="#090d16" stroke-width="0.7"/>
          <rect x="283.0" y="186.7" width="77.2" height="10.6" rx="1" fill="#222226" stroke="#090d16" stroke-width="0.7"/>

          <!-- Right 2x18 Black Female Header Plastic Strip -->
          <rect x="369.2" y="13.8" width="20.2" height="174.0" rx="1" fill="#222226" stroke="#090d16" stroke-width="0.7"/>

          <!-- Individual Square Socket Holes & Silkscreen Pin Labels on Top Header -->
          ${topPins.map(p => `
            <rect data-pin-anchor="${p.anchor}" x="${(p.x - 2.1).toFixed(1)}" y="${(p.y - 2.1).toFixed(1)}" width="4.2" height="4.2" rx="0.6" fill="#090d16" stroke="#52525b" stroke-width="0.4"/>
            <g transform="translate(${p.x.toFixed(1)}, 19.5) rotate(-90)">
              <text x="0" y="2.0" text-anchor="end" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="5.6">${p.n}</text>
              ${p.sub ? `<text x="-15" y="2.0" text-anchor="end" fill="#bae6fd" font-family="monospace" font-weight="bold" font-size="4.8">${p.sub}</text>` : ""}
            </g>
          `).join("")}

          <!-- Top Silkscreen Section Lines & Titles (PWM & COMMUNICATION) -->
          <line x1="122" y1="36" x2="235" y2="36" stroke="#f8fafc" stroke-width="0.9"/>
          <text x="178" y="43" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.4" letter-spacing="0.5">PWM</text>
          <line x1="268" y1="45" x2="336" y2="45" stroke="#f8fafc" stroke-width="0.9"/>
          <text x="302" y="52" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.0" letter-spacing="0.4">COMMUNICATION</text>

          <!-- Individual Square Socket Holes & Silkscreen Pin Labels on Bottom Header -->
          ${botPins.map(p => `
            <rect data-pin-anchor="${p.anchor}" x="${(p.x - 2.1).toFixed(1)}" y="${(p.y - 2.1).toFixed(1)}" width="4.2" height="4.2" rx="0.6" fill="#090d16" stroke="#52525b" stroke-width="0.4"/>
            <g transform="translate(${p.x.toFixed(1)}, 182.5) rotate(-90)">
              <text x="0" y="2.0" text-anchor="start" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="5.5">${p.n}</text>
            </g>
          `).join("")}

          <!-- Bottom Silkscreen Section Lines & Titles (POWER & ANALOG IN) -->
          <line x1="132" y1="154" x2="191" y2="154" stroke="#f8fafc" stroke-width="0.9"/>
          <text x="161.5" y="151" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.2" letter-spacing="0.4">POWER</text>
          <line x1="205" y1="164" x2="355" y2="164" stroke="#f8fafc" stroke-width="0.9"/>
          <text x="280" y="161" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.4" letter-spacing="0.5">ANALOG IN</text>

          <!-- Right 2x18 Header Socket Holes -->
          ${rightRows.map(r => `
            ${r.left ? `<rect data-pin-anchor="${r.left.name}" x="${(r.left.x - 2.1).toFixed(1)}" y="${(r.left.y - 2.1).toFixed(1)}" width="4.2" height="4.2" rx="0.6" fill="#090d16" stroke="#52525b" stroke-width="0.4"/>` : ""}
            ${r.right ? `<rect data-pin-anchor="${r.right.name}" x="${(r.right.x - 2.1).toFixed(1)}" y="${(r.right.y - 2.1).toFixed(1)}" width="4.2" height="4.2" rx="0.6" fill="#090d16" stroke="#52525b" stroke-width="0.4"/>` : ""}
            <text x="366.5" y="${(r.y + 1.8).toFixed(1)}" text-anchor="end" fill="#e2e8f0" font-family="monospace" font-weight="bold" font-size="4.6">${r.lblL}</text>
          `).join("")}

          <!-- Center ATmega2560-16AU QFP-100 Microcontroller IC -->
          ${qfpLeads}
          <rect x="150" y="82" width="36" height="36" rx="1.8" fill="#141418" stroke="#09090b" stroke-width="1"/>
          <circle cx="154.5" cy="86.5" r="1.4" fill="#52525b"/>
          <text x="168" y="98" text-anchor="middle" fill="#71717a" font-family="monospace" font-weight="bold" font-size="4.2">ATMEGA</text>
          <text x="168" y="104" text-anchor="middle" fill="#71717a" font-family="monospace" font-weight="bold" font-size="4.2">2560</text>

          <!-- Reset Pushbutton Switch (Tactile Switch with Red Button & 4 Corner Pads) -->
          <g transform="translate(226, 56)">
            <circle cx="0" cy="2" r="2.2" fill="#e2e8f0"/><circle cx="22" cy="2" r="2.2" fill="#e2e8f0"/>
            <circle cx="0" cy="20" r="2.2" fill="#e2e8f0"/><circle cx="22" cy="20" r="2.2" fill="#e2e8f0"/>
            <rect x="1" y="0" width="20" height="22" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="0.9"/>
            <circle cx="11" cy="11" r="5.5" fill="#b91c1c" stroke="#7f1d1d" stroke-width="0.8"/>
          </g>

          <!-- 2x3 ICSP Pin Header next to ATmega2560 -->
          <g transform="translate(218, 86)">
            <rect x="0" y="0" width="16" height="24" rx="1" fill="#27272a" stroke="#090d16" stroke-width="0.6"/>
            <circle cx="4.5" cy="4.5" r="1.8" fill="#cbd5e1"/><circle cx="11.5" cy="4.5" r="1.8" fill="#cbd5e1"/>
            <circle cx="4.5" cy="12.0" r="1.8" fill="#cbd5e1"/><circle cx="11.5" cy="12.0" r="1.8" fill="#cbd5e1"/>
            <circle cx="4.5" cy="19.5" r="1.8" fill="#cbd5e1"/><circle cx="11.5" cy="19.5" r="1.8" fill="#cbd5e1"/>
          </g>

          <!-- Status LEDs (L, TX, RX on Left & ON Power LED near Reset) -->
          <g>
            <!-- L LED (Pin 13) -->
            <text x="108" y="66" text-anchor="end" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.5">L</text>
            <rect x="112" y="60.5" width="8" height="5" rx="1" fill="#e2e8f0"/>
            <circle cx="116" cy="63" r="3.4" fill="${lLed}"/>
            <!-- TX LED -->
            <text x="108" y="85" text-anchor="end" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.2">TX</text>
            <rect x="112" y="80" width="8" height="5" rx="1" fill="#e2e8f0"/>
            <circle cx="116" cy="82.5" r="3.4" fill="${txRxLed}"/>
            <!-- RX LED -->
            <text x="108" y="95" text-anchor="end" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.2">RX</text>
            <rect x="112" y="90" width="8" height="5" rx="1" fill="#e2e8f0"/>
            <circle cx="116" cy="92.5" r="3.4" fill="${txRxLed}"/>
            <!-- ON Power LED -->
            <text x="260" y="61" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.0">ON</text>
            <rect x="256" y="64" width="8" height="5" rx="1" fill="#e2e8f0"/>
            <circle cx="260" cy="66.5" r="3.4" fill="${pwrLed}"/>
          </g>

          <!-- Bold Arduino MEGA Silkscreen Title -->
          <text x="232" y="138" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="800" font-size="13.5" letter-spacing="0.6">Arduino MEGA</text>
        </svg>
      `;
    }
    window.renderAuthenticArduinoMega2560Svg = renderAuthenticArduinoMega2560Svg;

    export function renderOfflineBoardSvg(boardType, activeNode, part) {
      const dims = part ? getUnrotatedPartDimensions(part) : { w: 456, h: 226 };
      const isDirect = isActualPartPinMode();
      const padPx = isDirect ? 0 : 20;
      const targetW = Math.max(80, dims.w - padPx);
      const targetH = Math.max(50, dims.h - padPx);
      const isRunning = !!simState.running;
      const ledPwrAttr = isRunning ? 'ledPower="true"' : "";
      const led13Attr = isRunning ? 'led13="true"' : "";
      const ledTxRxAttr = (isRunning && activeNode?.uart_connected) ? 'ledTX="true" ledRX="true"' : "";
      const wokwiTag = resolveWokwiElementTag(part || boardType);
      const pwrLed = isRunning ? "#80ff80" : "#475569";
      const txRxLed = (isRunning && activeNode?.uart_connected) ? "#facc15" : "#475569";
      const lLed = isRunning ? "#ff8080" : "#475569";

      const fallbackSvg = renderAuthenticArduinoMega2560Svg(392.6, 201.6, pwrLed, lLed, txRxLed);

      return renderWokwiElementScaled(
        wokwiTag,
        `${ledPwrAttr} ${led13Attr} ${ledTxRxAttr}`.trim(),
        targetW,
        targetH,
        { fitMode: "stretch", fallbackSvg }
      );
    }

    // ---- Offline drawings for Wokwi elements that are NOT loaded (SimIDE is 100% offline; Request 37).
    // Natural sizes = WOKWI_DIRECT_NATURAL_SIZES and every lead ends exactly on its WOKWI_NATIVE_PIN_INFO pin, so wires
    // keep landing on the pins. Before these existed the pushbutton / LED / buzzer / resistor rendered nothing in the
    // Wiring view (only their pins), and the relay module card had an empty relay.
    export const SIMIDE_OFFLINE_COLORS = { green: "#22c55e", red: "#ef4444", yellow: "#eab308", blue: "#3b82f6", white: "#f1f5f9", orange: "#f97316", black: "#1f2937", purple: "#a855f7" };
    export const offlineColor = (c, d) => SIMIDE_OFFLINE_COLORS[String(c || "").toLowerCase()] || (/^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? String(c) : d);
    export const offlineSvgOpen = (w, h, extra) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="width:${w}px;height:${h}px;display:block;overflow:visible;" class="select-none pointer-events-none" data-simide-offline="${extra || ""}">`;
    // wokwi-pushbutton 68 x 46: pins 1.l (2,13) 2.l (2,33) 1.r (66,13) 2.r (66,33)
    export function renderOfflinePushbuttonSvg(color, pressed, small) {
      const cap = offlineColor(color, "#22c55e");
      if (small) {
        return `${offlineSvgOpen(34, 34, "pushbutton-6mm")}
          <g stroke="#9ca3af" stroke-width="1.6" stroke-linecap="round"><line x1="2" y1="9" x2="9" y2="9"/><line x1="2" y1="25" x2="9" y2="25"/><line x1="25" y1="9" x2="32" y2="9"/><line x1="25" y1="25" x2="32" y2="25"/></g>
          <rect x="8" y="5" width="18" height="24" rx="2" fill="#1f2937" stroke="#4b5563" stroke-width="0.8"/>
          <circle cx="17" cy="17" r="${pressed ? 5.2 : 6}" fill="${cap}" stroke="rgba(0,0,0,.45)" stroke-width="0.8"/>
        </svg>`;
      }
      return `${offlineSvgOpen(68, 46, "pushbutton")}
        <g stroke="#9ca3af" stroke-width="2" stroke-linecap="round"><line x1="2" y1="13" x2="17" y2="13"/><line x1="2" y1="33" x2="17" y2="33"/><line x1="51" y1="13" x2="66" y2="13"/><line x1="51" y1="33" x2="66" y2="33"/></g>
        <rect x="16" y="4" width="36" height="38" rx="3" fill="#1f2937" stroke="#4b5563" stroke-width="1"/>
        <circle cx="20" cy="8" r="1.4" fill="#374151"/><circle cx="48" cy="8" r="1.4" fill="#374151"/><circle cx="20" cy="38" r="1.4" fill="#374151"/><circle cx="48" cy="38" r="1.4" fill="#374151"/>
        <circle cx="34" cy="23" r="${pressed ? 10 : 11.5}" fill="${cap}" stroke="rgba(0,0,0,.45)" stroke-width="1.2"/>
        <circle cx="31" cy="20" r="${pressed ? 3 : 4}" fill="rgba(255,255,255,${pressed ? 0.15 : 0.3})"/>
      </svg>`;
    }
    // wokwi-led 38 x 50: pins C (13,48) A (23,48)
    export function renderOfflineLedSvg(color, lit) {
      const c = offlineColor(color, "#22c55e");
      return `${offlineSvgOpen(38, 50, "led")}
        ${lit ? `<circle cx="18" cy="16" r="17" fill="${c}" opacity="0.28"/>` : ""}
        <g stroke="#9ca3af" stroke-width="1.6" stroke-linecap="round" fill="none"><line x1="13" y1="29" x2="13" y2="48"/><path d="M23 29 V36 L23 48"/></g>
        <rect x="6" y="25" width="24" height="5" rx="1" fill="${c}" opacity="${lit ? 0.95 : 0.55}" stroke="rgba(0,0,0,.35)" stroke-width="0.6"/>
        <path d="M8 26 V15 A10 10 0 0 1 28 15 V26 Z" fill="${c}" opacity="${lit ? 1 : 0.55}" stroke="rgba(0,0,0,.35)" stroke-width="0.8"/>
        <ellipse cx="14" cy="13" rx="2.6" ry="4" fill="rgba(255,255,255,${lit ? 0.6 : 0.3})"/>
        <text x="25" y="46" font-size="5" fill="#9ca3af" font-family="monospace">+</text>
      </svg>`;
    }
    // wokwi-buzzer 68 x 88: pins 1 (29,85) 2 (39,85)
    export function renderOfflineBuzzerSvg(on) {
      return `${offlineSvgOpen(68, 88, "buzzer")}
        <g stroke="#9ca3af" stroke-width="1.8" stroke-linecap="round"><line x1="29" y1="62" x2="29" y2="85"/><line x1="39" y1="62" x2="39" y2="85"/></g>
        <circle cx="34" cy="34" r="29" fill="#111827" stroke="#374151" stroke-width="1.2"/>
        <circle cx="34" cy="34" r="22" fill="none" stroke="#1f2937" stroke-width="1"/>
        <circle cx="34" cy="34" r="5" fill="#030712" stroke="#374151" stroke-width="0.8"/>
        <text x="47" y="14" font-size="9" fill="#f87171" font-family="monospace" font-weight="bold">+</text>
        ${on ? `<g fill="none" stroke="#f59e0b" stroke-width="1.6" stroke-linecap="round"><path d="M4 22 A30 30 0 0 0 4 46"/><path d="M64 22 A30 30 0 0 1 64 46"/></g>` : ""}
      </svg>`;
    }
    // wokwi-resistor 60 x 20: pins 1 (2,10) 2 (58,10); colour bands from the value (e.g. 220, 4.7k, 10K)
    export function renderOfflineResistorSvg(value) {
      const BAND = ["#000000", "#8b4513", "#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#8b5cf6", "#9ca3af", "#f8fafc"];
      let ohms = String(value == null ? "220" : value).trim().toLowerCase().replace(/ω|ohm/g, "");
      let mult = 1;
      if (/k$/.test(ohms)) { mult = 1e3; ohms = ohms.slice(0, -1); } else if (/m$/.test(ohms)) { mult = 1e6; ohms = ohms.slice(0, -1); }
      let n = Math.round((parseFloat(ohms) || 220) * mult);
      let exp = 0;
      while (n >= 100) { n = Math.round(n / 10); exp++; }
      if (n < 10) { n *= 10; exp--; }
      const d1 = Math.floor(n / 10), d2 = n % 10;
      const bands = [BAND[d1] || BAND[2], BAND[d2] || BAND[2], exp >= 0 ? (BAND[exp] || BAND[1]) : "#d4af37", "#d4af37"];
      return `${offlineSvgOpen(60, 20, "resistor")}
        <line x1="2" y1="10" x2="58" y2="10" stroke="#9ca3af" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="14" y="4" width="32" height="12" rx="5" fill="#d6c7a1" stroke="#a8956a" stroke-width="0.8"/>
        <rect x="19" y="4" width="3" height="12" fill="${bands[0]}"/><rect x="25" y="4" width="3" height="12" fill="${bands[1]}"/><rect x="31" y="4" width="3" height="12" fill="${bands[2]}"/><rect x="39" y="4" width="2.5" height="12" fill="${bands[3]}"/>
      </svg>`;
    }
    // wokwi-ks2e-m-dc5 78 x 40: pins on top (y 4) and bottom (y 36) at x 6, 25, 44, 63
    export function renderOfflineRelayKs2eSvg() {
      const xs = [6, 25, 44, 63];
      return `${offlineSvgOpen(78, 40, "ks2e")}
        <g stroke="#9ca3af" stroke-width="1.6" stroke-linecap="round">${xs.map(x => `<line x1="${x}" y1="2" x2="${x}" y2="8"/><line x1="${x}" y1="32" x2="${x}" y2="38"/>`).join("")}</g>
        <rect x="1" y="7" width="76" height="26" rx="2" fill="#1e3a8a" stroke="#1d4ed8" stroke-width="1"/>
        <text x="39" y="18" font-size="7" fill="#e0e7ff" font-family="monospace" text-anchor="middle" font-weight="bold">KS2E-M</text>
        <text x="39" y="27" font-size="6" fill="#c7d2fe" font-family="monospace" text-anchor="middle">DC5V</text>
      </svg>`;
    }
    window.simideOfflineWokwiSvgs = simideBind__("simideOfflineWokwiSvgs", { pushbutton: renderOfflinePushbuttonSvg, led: renderOfflineLedSvg, buzzer: renderOfflineBuzzerSvg, resistor: renderOfflineResistorSvg, ks2e: renderOfflineRelayKs2eSvg });

    export function renderOfflineSlideSwitchSvg(isOn) {
      const actX = isOn ? 23.6 : 14.6;
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 43.8 34.0" width="43.8" height="34.0" style="width:43.8px;height:34.0px;display:block;flex-shrink:0;overflow:visible;" class="select-none pointer-events-none" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
          <!-- 3 Vertical Silver Terminal Pins (1 at x=12.3, 2 at x=21.9, 3 at x=31.5, extending to y=32.5) -->
          <rect x="11.2" y="19.2" width="2.2" height="13.4" rx="0.6" fill="#a3a3a3" stroke="#737373" stroke-width="0.35"/>
          <rect x="20.8" y="19.2" width="2.2" height="13.4" rx="0.6" fill="#a3a3a3" stroke="#737373" stroke-width="0.35"/>
          <rect x="30.4" y="19.2" width="2.2" height="13.4" rx="0.6" fill="#a3a3a3" stroke="#737373" stroke-width="0.35"/>
          <!-- Black Toggle Actuator Lever Sticking Out Top -->
          <rect x="${actX}" y="0.6" width="5.6" height="6.8" rx="0.5" fill="#09090b" stroke="#27272a" stroke-width="0.4"/>
          <!-- Metallic Grey Switch Housing -->
          <rect x="5.4" y="6.8" width="33.0" height="13.2" fill="#bcbcbc" stroke="#737373" stroke-width="0.5"/>
          <!-- Black End Caps (Left & Right) -->
          <rect x="5.4" y="6.8" width="4.0" height="13.2" fill="#141414"/>
          <rect x="34.4" y="6.8" width="4.0" height="13.2" fill="#141414"/>
          <!-- Inner Recessed Track -->
          <rect x="11.4" y="9.2" width="21.0" height="8.4" rx="0.6" fill="#9e9e9e" stroke="#858585" stroke-width="0.4"/>
        </svg>
      `;
    }

    export function renderOfflineGenericCatalogPartInner(part) {
      const t = String(part.type || "");
      if (t === "part-sub-assembly") {
        const meta = getSubAssemblyMetaForPart(part) || { filename: `sub_${part.id}.json`, shortTitle: part.id };
        const pCount = part.sub_schematic?.parts?.length || 1;
        const nCount = part.sub_schematic?.connections?.length || 0;
        const pinCount = (part.pins || []).length;
        return `
          <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-amber-500/50 rounded-xl shadow-lg">
            <div class="flex items-center justify-between border-b border-slate-800 pb-1 gap-1">
              <span class="font-bold text-amber-300 truncate">${simideH(part.label || part.id)}</span>
              <button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView(${simideJsArg(part.id)})" onclick="event.stopPropagation()" class="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[8px] font-bold cursor-pointer shrink-0" title="Open Sub-Assembly Detailed Schematic">Sub-Sheet ↗</button>
            </div>
            <div class="my-auto bg-slate-950/90 border border-slate-800 rounded-lg p-2 space-y-1 text-[9px]">
              <div class="flex justify-between"><span class="text-slate-400">Child File:</span><strong class="text-cyan-300 truncate">${simideH(part.sub_file || meta.filename)}</strong></div>
              <div class="flex justify-between"><span class="text-slate-400">Internal Sheet:</span><strong class="text-emerald-300">${pCount} parts · ${nCount} nets</strong></div>
              <div class="flex justify-between"><span class="text-slate-400">Harness Pins:</span><strong class="text-amber-300">${pinCount} terminals</strong></div>
            </div>
            <div class="text-[8px] text-amber-300/90 text-center">Double-click or click Sub-Sheet for internal wiring</div>
          </div>
        `;
      }
      if (t === "part-power-supply") {
        return `
          <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono bg-slate-950 border border-emerald-500/40 rounded-xl">
            <div class="flex items-center justify-between border-b border-slate-800 pb-1 gap-1">
              <span class="font-bold text-emerald-300 truncate">🔋 ${simideH(part.label || 'Multi-Rail Power Supply')}</span>
              <button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView(${simideJsArg(part.id)})" onclick="event.stopPropagation()" class="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[8px] font-bold cursor-pointer shrink-0">Sub-Sheet ↗</button>
            </div>
            <div class="grid grid-cols-3 gap-1 my-auto bg-slate-900 border border-slate-800 rounded p-1.5 text-center text-[9px]">
              <div><div class="text-slate-400">24VDC</div><div class="font-bold text-amber-300">${simideH(part.attrs?.v24 || '24.0')}V</div></div>
              <div><div class="text-slate-400">12VDC</div><div class="font-bold text-cyan-300">${simideH(part.attrs?.v12 || '12.0')}V</div></div>
              <div><div class="text-slate-400">5VDC</div><div class="font-bold text-emerald-300">${simideH(part.attrs?.v5 || '5.0')}V</div></div>
            </div>
            <div class="text-[8px] text-slate-400 text-center">Industrial Switched-Mode PSU</div>
          </div>
        `;
      }
      if (t === "simide-solenoid-valve") {
        const isOpen = part.attrs?.open === "1";
        return `
          <div class="p-2.5 flex items-center justify-between h-full text-[10px] mono bg-slate-950 border border-cyan-500/40 rounded-xl gap-2">
            <div>
              <div class="font-bold text-cyan-300 truncate">${simideH(part.label || 'Solenoid Valve')}</div>
              <div class="text-[9px] mt-1 ${isOpen ? 'text-emerald-300 font-bold' : 'text-slate-400'}">${isOpen ? 'VALVE OPEN (FLOW)' : '🔒 VALVE CLOSED'}</div>
            </div>
            <svg viewBox="0 0 44 36" class="w-11 h-9 shrink-0">
              <rect x="14" y="2" width="16" height="10" rx="2" fill="${isOpen ? '#f59e0b' : '#475569'}" stroke="#cbd5e1"/>
              <line x1="22" y1="12" x2="22" y2="22" stroke="#cbd5e1" stroke-width="2"/>
              <polygon points="6,14 22,22 6,30" fill="${isOpen ? '#22d3ee' : '#334155'}" stroke="#94a3b8"/>
              <polygon points="38,14 22,22 38,30" fill="${isOpen ? '#22d3ee' : '#334155'}" stroke="#94a3b8"/>
            </svg>
          </div>
        `;
      }
      if (t === "part-rs485-max485") {
        return `
          <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono bg-[#172554] border border-blue-400/40 rounded-xl">
            <div class="flex justify-between border-b border-blue-900 pb-1">
              <span class="font-bold text-cyan-300 truncate">📡 ${simideH(part.label || 'MAX485 Transceiver')}</span>
              <span class="px-1 rounded bg-emerald-500/20 text-emerald-300 text-[8px]">RS485</span>
            </div>
            <div class="my-auto flex items-center justify-around bg-slate-950/90 border border-blue-900 rounded p-1.5 text-[9px]">
              <span class="text-amber-300">TTL (RO/RE/DE/DI)</span>
              <span class="text-cyan-400 font-bold">⇄</span>
              <span class="text-emerald-300">DIFF (A+ / B-)</span>
            </div>
            <div class="text-[8px] text-slate-400 text-center">Half-Duplex Industrial Differential Bus</div>
          </div>
        `;
      }
      if (t === "simide-lcd1602" || t === "simide-lcd2004" || t === "wokwi-lcd1602" || t === "wokwi-lcd2004") {
        const is2004 = t.includes("2004");
        const dims = getUnrotatedPartDimensions(part);
        const wokwiTag = is2004 ? "wokwi-lcd2004" : "wokwi-lcd1602";
        return `
          <div class="w-full h-full p-1.5 flex flex-col items-center justify-between text-[9px] mono bg-slate-950/90 rounded-xl overflow-hidden">
            <div class="w-full flex justify-between px-1 text-emerald-300 font-bold">
              <span class="truncate">${simideH(part.label || (is2004 ? 'LCD 20x4 I2C' : 'LCD 16x2 I2C'))}</span>
              <span>0x27</span>
            </div>
            <div class="my-auto flex items-center justify-center pointer-events-none">
              ${renderWokwiElementScaled(wokwiTag, 'text="SIMIDE STUDIO READY"', Math.max(80, dims.w - 14), Math.max(40, dims.h - 24), { fitMode: "contain" })}
            </div>
          </div>
        `;
      }
      const dims = getUnrotatedPartDimensions(part);
      const wokwiTag = resolveWokwiElementTag(part);
      if (wokwiTag && wokwiTag !== "wokwi-ic" && WOKWI_ELEMENT_NATURAL_SIZES[wokwiTag]) {
        return `
          <div class="p-1.5 flex flex-col justify-between h-full text-[9.5px] mono bg-slate-950/90 rounded-xl text-center overflow-hidden">
            <div class="font-bold text-cyan-300 truncate border-b border-slate-800/80 pb-0.5 px-1">${simideH(part.label || part.id)}</div>
            <div class="my-auto flex items-center justify-center pointer-events-none">
              ${renderWokwiElementScaled(wokwiTag, "", Math.max(60, dims.w - 14), Math.max(36, dims.h - 26), { fitMode: "contain" })}
            </div>
          </div>
        `;
      }
      // Generic hardware IC/Module visualization
      return `
        <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono bg-slate-950 border border-slate-700 rounded-xl text-center">
          <div class="font-bold text-cyan-300 truncate border-b border-slate-800 pb-1">${simideH(part.label || part.id)}</div>
          <div class="my-auto flex items-center justify-center">
            <svg viewBox="0 0 120 48" class="w-28 h-11">
              <rect x="18" y="6" width="84" height="36" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/>
              <circle cx="26" cy="14" r="2.5" fill="#34d399"/>
              <text x="60" y="23" text-anchor="middle" fill="#e2e8f0" font-size="7.5" font-family="monospace" font-weight="bold">${simideH(sanitizeSimIdeType(t).replace(/^simide-|^part-|^board-/, "").toUpperCase().slice(0, 14))}</text>
              <text x="60" y="34" text-anchor="middle" fill="#38bdf8" font-size="6" font-family="monospace">WOKWI HW MODULE</text>
            </svg>
          </div>
          <div class="text-[8px] text-slate-400">${(part.pins || []).length} Terminals</div>
        </div>
      `;
    }


    // Bounding box of an SVG fragment in its own units (hidden off-screen SVG, cached by markup). null without a DOM.
    export const simideSvgBBoxCache = new Map();
    export function simideMeasureSvgFragment(markup) {
      if (typeof document === "undefined" || !document.body || !markup) return null;
      if (simideSvgBBoxCache.has(markup)) return simideSvgBBoxCache.get(markup);
      let host = document.getElementById("simideSvgMeasureHost");
      if (!host) {
        host = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        host.setAttribute("id", "simideSvgMeasureHost");
        host.setAttribute("style", "position:absolute;left:-99999px;top:-99999px;width:10px;height:10px;overflow:hidden;visibility:hidden;pointer-events:none");
        document.body.appendChild(host);
      }
      host.innerHTML = `<g>${markup}</g>`;
      let bb = null;
      try { const r = host.firstChild.getBBox(); if (r && r.width > 0 && r.height > 0) bb = { x: r.x, y: r.y, w: r.width, h: r.height }; } catch (e) { bb = null; }
      host.innerHTML = "";
      if (simideSvgBBoxCache.size > 400) simideSvgBBoxCache.clear();
      simideSvgBBoxCache.set(markup, bb);
      return bb;
    }
    window.simideMeasureSvgFragment = simideMeasureSvgFragment;

    // IEC-SA4: IEC 60947-4-1 / 60445 terminal designations shown on IEC symbols ("14_NO" -> "14", "21_NC" -> "21").
    // Stored pin names are unchanged so existing conductors keep their end points.
    export function simideIecPinDisplayName(name) {
      const n = String(name === undefined || name === null ? "" : name);
      const m = n.match(/^(\d{2})_(NO|NC)$/i);
      return m ? m[1] : n;
    }
    window.simideIecPinDisplayName = simideIecPinDisplayName;

    // Annotative text scale of the shown page (Request 38: texts grow by the frame scale after drawing). The symbol
    // header lays out the device tag, the family text and the page reference with it so they never overlap (P68).
    export function simideSymbolTextScale() {
      try {
        if (typeof window.simidePageFrameOf !== "function" || simState.canvasSpaceMode === "paper") return 1;
        const s = currentSchematic; // the page shown (root or an open sub-assembly, P56) — same as canvasTextScale
        const f = window.simidePageFrameOf(s, typeof getActiveSchemPageId === "function" ? getActiveSchemPageId(s) : undefined);
        return (f && f.scale > 0) ? f.scale : 1;
      } catch (e) { return 1; }
    }
    window.simideSymbolTextScale = simideSymbolTextScale;

    export function renderIecSchematicSymbolSvg(part, activeNode, maxTank, plotStyleOverride = null) {
      activeNode = activeNode || {}; // Help / previews / PDF have no live node state (Request 49)
      const isMega2 = (simState.activePreset === "mega2");
      const eff = getEffectivePartLayout(part);
      const w0 = eff.w0 || eff.w || 210;
      const h0 = eff.h0 || eff.h || 110;
      const desig = getIecDesignatorForPart(part);
      const pid = String(part.id || "");
      const t = String(part.type || "").toLowerCase();
      const isSelected = (typeof simideIsPartSelected === "function" ? simideIsPartSelected(pid) : simState.selectedPartId === pid);

      const isLightSurface = (plotStyleOverride === "white" || plotStyleOverride === "monochrome") ||
        (!plotStyleOverride && typeof document !== "undefined" && document.body &&
         (document.body.classList.contains("theme-light") || document.body.classList.contains("theme-classic")));
      const isMono = (plotStyleOverride === "monochrome");

      const boxStroke = isMono ? "#0f172a" : (isLightSurface ? (isSelected ? "#0284c7" : "#0f172a") : (isSelected ? "#22d3ee" : "#38bdf8"));
      const desigCol  = isMono ? "#0f172a" : (isLightSurface ? "#b45309" : "#fbbf24");
      const familyCol = isLightSurface ? "#0f172a" : "#f8fafc";
      const mainTxt   = isLightSurface ? "#0f172a" : "#f8fafc";
      const subTxt    = isMono ? "#334155" : (isLightSurface ? "#0369a1" : "#38bdf8");
      const mutedTxt  = isLightSurface ? "#475569" : "#94a3b8";
      const symLine   = isMono ? "#0f172a" : (isLightSurface ? "#0f172a" : "#38bdf8");
      const okCol     = isMono ? "#0f172a" : (isLightSurface ? "#15803d" : "#22c55e");
      const errCol    = isMono ? "#0f172a" : (isLightSurface ? "#dc2626" : "#f43f5e");
      const warnCol   = isMono ? "#0f172a" : (isLightSurface ? "#b45309" : "#f59e0b");

      // Compute inner symbol box bounds leaving margin for pin leads (IEC geometry, Request 49)
      const IEC = SIMIDE_IEC_SYMBOL || { lead: 16, header: 56, textPin: 28, textTag: 39, textName: 28, textMin: 20, charW: 16.8 };
      const bx = IEC.lead;
      const by = IEC.lead;
      const bw = Math.max(40, w0 - 2 * IEC.lead);
      const bh = Math.max(36, h0 - 2 * IEC.lead);

      const pinsList = eff.pins || [];
      const hasLeftPins = pinsList.some(p => p.side === "left");
      const hasRightPins = pinsList.some(p => p.side === "right");
      const hasTopPins = pinsList.some(p => p.side === "top");
      const hasBottomPins = pinsList.some(p => p.side === "bottom");

      // Separate leader lines and internal pin name labels (all with fill="none" on terminal circles)
      let pinsLeaderLinesSvg = "";
      let pinsInternalLabelsSvg = "";
      pinsList.forEach(pin => {
        let px = pin.x;
        let py = pin.y;
        if (!Number.isFinite(px) || !Number.isFinite(py)) {
          const inset = getPinPadInset(part, pin);
          if (pin.side === "top") { px = pin.offset; py = inset; }
          else if (pin.side === "bottom") { px = pin.offset; py = h0 - inset; }
          else if (pin.side === "left") { px = inset; py = pin.offset; }
          else { px = w0 - inset; py = pin.offset; }
        }
        const tx = Math.max(bx, Math.min(bx + bw, px));
        const ty = Math.max(by, Math.min(by + bh, py));
        const isPwr = /^(VCC|5V|3\.3V|3V3|VIN|VOUT|VDD|HV|LV|V_PLUS|VIN_PLUS|VOUT_5V|HV_5V|LV_3V3|V5_)/i.test(pin.name);
        const isGnd = /^(GND|0V|VSS|IN-|OUT-|GND_HV|GND_LV|VIN_GND|VOUT_GND|EARTH_GND)/i.test(pin.name);
        const leadCol = isMono ? "#0f172a" : (isPwr ? (isLightSurface ? "#dc2626" : "#f87171") : (isGnd ? (isLightSurface ? "#475569" : "#94a3b8") : symLine));
        const txtCol  = isMono ? "#0f172a" : (isPwr ? (isLightSurface ? "#b91c1c" : "#fca5a5") : (isGnd ? (isLightSurface ? "#334155" : "#cbd5e1") : subTxt));

        pinsLeaderLinesSvg += `
          <line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${leadCol}" stroke-width="1.4" stroke-linecap="round"/>
          <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.4" fill="none" stroke="${leadCol}" stroke-width="1.2"/>
        `;

        const fsP = IEC.textPin, base = (fsP * 0.35).toFixed(1); // 2.5 mm pin designations, baseline centred on the pin
        if (pin.side === "left") {
          pinsInternalLabelsSvg += `<text x="${(bx + 6).toFixed(1)}" y="${(ty + +base).toFixed(1)}" text-anchor="start" fill="${txtCol}" font-family="monospace" font-size="${fsP}">${simideH(simideIecPinDisplayName(pin.name))}</text>`;
        } else if (pin.side === "right") {
          pinsInternalLabelsSvg += `<text x="${(bx + bw - 6).toFixed(1)}" y="${(ty + +base).toFixed(1)}" text-anchor="end" fill="${txtCol}" font-family="monospace" font-size="${fsP}">${simideH(simideIecPinDisplayName(pin.name))}</text>`;
        } else if (pin.side === "top") {
          const yy = by + IEC.header + 6;
          pinsInternalLabelsSvg += `<text x="${(tx + +base).toFixed(1)}" y="${yy.toFixed(1)}" text-anchor="end" transform="rotate(-90 ${(tx + +base).toFixed(1)} ${yy.toFixed(1)})" fill="${txtCol}" font-family="monospace" font-size="${fsP}">${simideH(simideIecPinDisplayName(pin.name))}</text>`;
        } else if (SIMIDE_IEC_SYMBOL) {
          const yy = by + bh - 6;
          pinsInternalLabelsSvg += `<text x="${(tx + +base).toFixed(1)}" y="${yy.toFixed(1)}" text-anchor="start" transform="rotate(-90 ${(tx + +base).toFixed(1)} ${yy.toFixed(1)})" fill="${txtCol}" font-family="monospace" font-size="${fsP}">${simideH(simideIecPinDisplayName(pin.name))}</text>`;
        } else {
          pinsInternalLabelsSvg += `<text x="${tx.toFixed(1)}" y="${(by + bh - 3.5).toFixed(1)}" text-anchor="middle" fill="${txtCol}" font-family="monospace" font-weight="bold" font-size="5.2">${simideH(pin.name.slice(0, 6))}</text>`;
        }
      });

      // Safe inner diagram box that never collides with left/right/top/bottom internal pin labels
      const lblW = side => pinsList.filter(p => p.side === side).reduce((m, p) => Math.max(m, String(p.name).length), 0) * IEC.charW + 10;
      const padL = hasLeftPins ? lblW("left") : 8;
      const padR = hasRightPins ? lblW("right") : 8;
      const padT = IEC.header + (hasTopPins ? lblW("top") : 6);
      const padB = hasBottomPins ? lblW("bottom") : 6;
      const gx = bx + padL;
      const gy = by + padT;
      const gw = Math.max(40, bw - padL - padR);
      const gh = Math.max(24, bh - padT - padB);

      let internalSymbolSvg = "";
      let isGenericBlock = false;

      if (t.includes("aj-sr04m") || t.includes("hc-sr04")) {
        const isUs1 = (pid === "us1");
        const isUs2 = (pid === "us2");
        const lvl = Number((isUs1 ? activeNode.us1_level_cm : (isUs2 ? activeNode.us2_level_cm : parseFloat(part.attrs?.waterLevelCm || 150))) ?? 150) || 0;
        const dist = Math.max(0, maxTank - lvl);
        const isErr = isUs1 ? !!activeNode.error_sensor1 : (isUs2 ? !!activeNode.error_sensor2 : false);
        const isAct = !isErr && ((isUs1 && activeNode.sensor_active === 1) || (isUs2 && activeNode.sensor_active === 2));
        const sigCol = isErr ? errCol : (isAct ? symLine : mutedTxt);
        internalSymbolSvg = `
          <!-- IEC 60617 Piezoelectric Ultrasonic Transducer Symbol (B1 / B2) — Pure Line Style -->
          <g transform="translate(${gx}, ${gy + 4})">
            <line x1="6" y1="8" x2="6" y2="36" stroke="${sigCol}" stroke-width="1.4"/>
            <rect x="10" y="6" width="9" height="32" fill="none" stroke="${sigCol}" stroke-width="1.3"/>
            <line x1="23" y1="8" x2="23" y2="36" stroke="${sigCol}" stroke-width="1.4"/>
            <path d="M 30 13 A 12 12 0 0 1 30 31" fill="none" stroke="${sigCol}" stroke-width="1.2"/>
            <path d="M 36 9 A 18 18 0 0 1 36 35" fill="none" stroke="${sigCol}" stroke-width="1.2"/>
            <polygon points="48,8 48,36 70,22" fill="none" stroke="${symLine}" stroke-width="1.2"/>
            <text x="56" y="24" text-anchor="middle" fill="${subTxt}" font-family="monospace" font-size="5.6" font-weight="bold">dt</text>
            <rect x="75" y="4" width="60" height="36" rx="2" fill="none" stroke="${sigCol}" stroke-width="1"/>
            <text x="105" y="14" text-anchor="middle" fill="${sigCol}" font-family="monospace" font-weight="bold" font-size="6.2">${isErr ? 'FAULT' : (isAct ? 'ACTIVE TX' : 'STANDBY')}</text>
            <text x="105" y="24" text-anchor="middle" fill="${mainTxt}" font-family="monospace" font-weight="bold" font-size="6.6">L:${lvl.toFixed(1)}cm</text>
            <text x="105" y="33" text-anchor="middle" fill="${mutedTxt}" font-family="monospace" font-size="5.6">D:${dist.toFixed(1)}cm</text>
          </g>
        `;
      } else if (t.includes("lm2596") || t.includes("stepdown")) {
        const is3v3 = /3[.,]?3/.test(String(part.attrs && part.attrs.vout || "")) || (part.pins || []).some(hp => hp && hp.name === "VOUT_3V3");
        const vinOk = is3v3
          ? (isRoleConnected("buck_3v3_vin") && isRoleConnected("buck_3v3_vin_gnd"))
          : (isRoleConnected("pwr_adapter_vcc") && isRoleConnected("pwr_adapter_gnd"));
        const rawVo = parseFloat(part.attrs?.vout || (is3v3 ? "3.3" : "5.0"));
        const voFormatted = Number.isFinite(rawVo) ? `${rawVo.toFixed(2)}V DC` : `${part.attrs?.vout || '5.0V'} DC`;
        const stCol = vinOk ? okCol : errCol;
        internalSymbolSvg = `
          <!-- IEC 60617 DC/DC Step-Down Converter Symbol (G2/G3) — Pure Line Style -->
          <g transform="translate(${gx + 4}, ${gy + 4})">
            <rect x="0" y="0" width="44" height="38" fill="none" stroke="${stCol}" stroke-width="1.3"/>
            <line x1="0" y1="38" x2="44" y2="0" stroke="${stCol}" stroke-width="1.1"/>
            <line x1="6" y1="9" x2="18" y2="9" stroke="${mainTxt}" stroke-width="1.3"/>
            <line x1="6" y1="13" x2="18" y2="13" stroke="${mainTxt}" stroke-width="1.3" stroke-dasharray="2.5,1.5"/>
            <line x1="24" y1="25" x2="36" y2="25" stroke="${stCol}" stroke-width="1.3"/>
            <line x1="24" y1="29" x2="36" y2="29" stroke="${stCol}" stroke-width="1.3" stroke-dasharray="2.5,1.5"/>
            <path d="M 50 14 Q 55 5 60 14 Q 65 5 70 14 Q 75 5 80 14 L 122 14" fill="none" stroke="${symLine}" stroke-width="1.3"/>
            <text x="65" y="6" text-anchor="middle" fill="${subTxt}" font-family="monospace" font-size="5.5">L1 47uH</text>
            <polygon points="61,32 69,32 65,21" fill="none" stroke="${warnCol}" stroke-width="1.1"/>
            <line x1="60" y1="21" x2="70" y2="21" stroke="${warnCol}" stroke-width="1.1"/>
            <text x="102" y="27" text-anchor="middle" fill="${stCol}" font-family="monospace" font-weight="bold" font-size="7.0">${vinOk ? voFormatted : '0.00V'}</text>
            <text x="102" y="36" text-anchor="middle" fill="${mutedTxt}" font-family="monospace" font-size="5.4">LM2596S-ADJ</text>
          </g>
        `;
      } else if (t.includes("lr7843") || t.includes("mosfet")) {
        const pwmOn = part.attrs?.fwTwin === "1" ? part.attrs.active === "1" : !!(activeNode.esp32_fan_on && isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in")); // P133: firmware twin
        const stCol = pwmOn ? okCol : symLine;
        internalSymbolSvg = `
          <!-- IEC 60617 Opto-Isolated N-Channel Power MOSFET Symbol (-Q2 EL817 + LR7843) -->
          <g transform="translate(${gx + 4}, ${gy + 4})">
            <rect x="0" y="0" width="${gw - 8}" height="${gh - 12}" rx="2" fill="none" stroke="${stCol}" stroke-width="1.1"/>
            <polygon points="12,14 22,20 12,26" fill="none" stroke="${pwmOn ? okCol : mainTxt}" stroke-width="1.2"/>
            <line x1="22" y1="14" x2="22" y2="26" stroke="${pwmOn ? okCol : mainTxt}" stroke-width="1.2"/>
            <line x1="26" y1="16" x2="34" y2="12" stroke="${warnCol}" stroke-width="1"/>
            <line x1="26" y1="22" x2="34" y2="18" stroke="${warnCol}" stroke-width="1"/>
            <line x1="42" y1="8" x2="42" y2="34" stroke="${stCol}" stroke-width="1.4"/>
            <line x1="47" y1="8" x2="47" y2="15" stroke="${stCol}" stroke-width="1.4"/>
            <line x1="47" y1="18" x2="47" y2="24" stroke="${stCol}" stroke-width="1.4"/>
            <line x1="47" y1="27" x2="47" y2="34" stroke="${stCol}" stroke-width="1.4"/>
            <line x1="47" y1="11" x2="64" y2="11" stroke="${stCol}" stroke-width="1.2"/>
            <line x1="47" y1="31" x2="64" y2="31" stroke="${stCol}" stroke-width="1.2"/>
            <text x="${Math.round((gw - 8) * 0.72)}" y="17" text-anchor="middle" fill="${mainTxt}" font-family="monospace" font-weight="bold" font-size="6.2">LR7843 N-MOS</text>
            <text x="${Math.round((gw - 8) * 0.72)}" y="27" text-anchor="middle" fill="${subTxt}" font-family="monospace" font-size="5.5">EL817 OPTO</text>
            <text x="${Math.round((gw - 8) * 0.72)}" y="37" text-anchor="middle" fill="${pwmOn ? okCol : mutedTxt}" font-family="monospace" font-weight="bold" font-size="6.0">${pwmOn ? 'ON (LOAD GND)' : 'OFF (OPEN)'}</text>
          </g>
        `;
      } else if (t === "part-dc-cooling-fan") {
        const fanRun = part.attrs?.fwTwin === "1" ? part.attrs.running === "1" : !!(activeNode.esp32_fan_on && isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in") && isRoleConnected("mosfet_vplus_12v") && isRoleConnected("mosfet_gnd_12v") && isRoleConnected("esp_fan_vcc") && isRoleConnected("esp_fan_load"));
        const stCol = fanRun ? okCol : symLine;
        internalSymbolSvg = `
          <!-- IEC 60617 DC Axial Cooling Fan Motor Symbol (-M4) -->
          <g transform="translate(${gx + 6}, ${gy + 4})">
            <circle cx="24" cy="22" r="18" fill="none" stroke="${stCol}" stroke-width="1.4"/>
            <text x="24" y="21" text-anchor="middle" fill="${stCol}" font-family="monospace" font-weight="bold" font-size="9.5">M</text>
            <line x1="17" y1="27" x2="31" y2="27" stroke="${stCol}" stroke-width="1.2"/>
            <line x1="17" y1="30" x2="31" y2="30" stroke="${stCol}" stroke-width="1.2" stroke-dasharray="2.5,1.5"/>
            <text x="78" y="18" text-anchor="middle" fill="${mainTxt}" font-family="monospace" font-weight="bold" font-size="6.4">12VDC FAN</text>
            <text x="78" y="28" text-anchor="middle" fill="${fanRun ? okCol : mutedTxt}" font-family="monospace" font-weight="bold" font-size="6.0">${fanRun ? 'RUN 3200RPM' : 'STOPPED'}</text>
          </g>
        `;
      } else if (t.includes("level-shifter")) {
        internalSymbolSvg = `
          <!-- IEC 60617 4-Channel Bidirectional MOSFET Level Translator (-U3) — Pure Line Style -->
          <g transform="translate(${gx}, ${gy + 4})">
            <rect x="0" y="0" width="${gw}" height="${gh - 8}" rx="2" fill="none" stroke="${symLine}" stroke-width="1"/>
            <line x1="${gw / 2}" y1="0" x2="${gw / 2}" y2="${gh - 8}" stroke="${mutedTxt}" stroke-width="1" stroke-dasharray="3,2"/>
            <text x="${gw * 0.25}" y="15" text-anchor="middle" fill="${warnCol}" font-family="monospace" font-weight="bold" font-size="6.4">HV (5.0V)</text>
            <text x="${gw * 0.75}" y="15" text-anchor="middle" fill="${subTxt}" font-family="monospace" font-weight="bold" font-size="6.4">LV (3.3V)</text>
            <path d="M 18 36 L ${gw - 18} 36" stroke="${okCol}" stroke-width="1.3"/>
            <polygon points="18,36 25,32 25,40" fill="none" stroke="${okCol}" stroke-width="1"/>
            <polygon points="${gw - 18},36 ${gw - 25},32 ${gw - 25},40" fill="none" stroke="${okCol}" stroke-width="1"/>
            <text x="${gw / 2}" y="30" text-anchor="middle" fill="${mainTxt}" font-family="monospace" font-size="5.8">4x BSS138 N-MOS</text>
            <text x="${gw / 2}" y="52" text-anchor="middle" fill="${mutedTxt}" font-family="monospace" font-size="5.6">BI-DIR LEVEL SHIFTER</text>
          </g>
        `;
      } else if (t.includes("rs485")) {
        const rsOk = isRoleConnected("rs485_vcc") && isRoleConnected("rs485_gnd");
        internalSymbolSvg = `
          <!-- IEC 60617 Differential Line Driver / Receiver Symbol (-U4 MAX485) — Pure Line Style -->
          <g transform="translate(${gx}, ${gy + 4})">
            <polygon points="8,6 8,24 28,15" fill="none" stroke="${symLine}" stroke-width="1.2"/>
            <text x="14" y="17" fill="${subTxt}" font-family="monospace" font-size="5.2">TX</text>
            <polygon points="28,28 28,46 8,37" fill="none" stroke="${okCol}" stroke-width="1.2"/>
            <text x="18" y="39" fill="${okCol}" font-family="monospace" font-size="5.2">RX</text>
            <line x1="28" y1="15" x2="66" y2="15" stroke="${warnCol}" stroke-width="1.2"/>
            <line x1="28" y1="37" x2="66" y2="37" stroke="${symLine}" stroke-width="1.2"/>
            <rect x="68" y="4" width="${Math.max(58, gw - 72)}" height="44" rx="2" fill="none" stroke="${rsOk ? okCol : errCol}" stroke-width="1"/>
            <text x="${68 + Math.max(58, gw - 72) / 2}" y="17" text-anchor="middle" fill="${mainTxt}" font-family="monospace" font-weight="bold" font-size="6.0">MAX485+CD4069</text>
            <text x="${68 + Math.max(58, gw - 72) / 2}" y="28" text-anchor="middle" fill="${warnCol}" font-family="monospace" font-size="5.5">TVS + PTC</text>
            <text x="${68 + Math.max(58, gw - 72) / 2}" y="39" text-anchor="middle" fill="${rsOk ? okCol : errCol}" font-family="monospace" font-weight="bold" font-size="5.6">${rsOk ? 'BUS READY' : 'OFFLINE'}</text>
          </g>
        `;
      } else if (t === "simide-relay-module") {
        // 8-Channel IEC 60617 Opto-Isolated Relay Coils (-K1.1 .. -K1.8) & SPDT Contacts (11/12/14) — Pure Line Style
        const chCount = 8;
        const slotW = (bw - 16) / chCount;
        const chStates = [
          !!(isMega2 ? activeNode.pump_tr_lab_a : activeNode.pump_tr_a),
          !!(isMega2 ? activeNode.pump_tr_lab_b : activeNode.pump_tr_b),
          !!(!isMega2 && activeNode.pump_sub),
          !!(isMega2 && activeNode.valve_seri),
          !!(isMega2 && activeNode.valve_par_a),
          !!(isMega2 && activeNode.valve_par_b),
          !!(activeNode.box_fan),
          false
        ];
        let chSvg = "";
        for (let c = 0; c < chCount; c++) {
          const x0 = bx + 8 + c * slotW;
          const midX = x0 + slotW / 2;
          const isOn = chStates[c];
          const cCol = isOn ? okCol : mutedTxt;
          chSvg += `
            <g>
              <rect x="${(x0 + 2).toFixed(1)}" y="${by + 28}" width="${(slotW - 4).toFixed(1)}" height="${bh - 42}" rx="2" fill="none" stroke="${isOn ? okCol : symLine}" stroke-width="0.9"/>
              <text x="${midX.toFixed(1)}" y="${by + 37}" text-anchor="middle" fill="${isOn ? okCol : mainTxt}" font-family="monospace" font-weight="bold" font-size="6.2">-K1.${c + 1}</text>
              <circle cx="${(midX - 10).toFixed(1)}" cy="${by + 48}" r="2" fill="none" stroke="${mutedTxt}" stroke-width="1"/>
              <circle cx="${midX.toFixed(1)}" cy="${by + 62}" r="2" fill="none" stroke="${cCol}" stroke-width="1"/>
              <circle cx="${(midX + 10).toFixed(1)}" cy="${by + 48}" r="2" fill="none" stroke="${okCol}" stroke-width="1"/>
              <line x1="${midX.toFixed(1)}" y1="${by + 62}" x2="${(isOn ? midX + 9 : midX - 9).toFixed(1)}" y2="${by + 49}" stroke="${cCol}" stroke-width="1.4" stroke-linecap="round"/>
              <line x1="${midX.toFixed(1)}" y1="${by + 65}" x2="${midX.toFixed(1)}" y2="${by + 88}" stroke="${cCol}" stroke-width="0.9" stroke-dasharray="2.5,2"/>
              <rect x="${(midX - 12).toFixed(1)}" y="${by + 88}" width="24" height="16" fill="none" stroke="${cCol}" stroke-width="1.1"/>
              <line x1="${(midX - 12).toFixed(1)}" y1="${by + 104}" x2="${(midX + 12).toFixed(1)}" y2="${by + 88}" stroke="${cCol}" stroke-width="1"/>
              <rect x="${(midX - 14).toFixed(1)}" y="${by + 108}" width="28" height="12" rx="1.5" fill="none" stroke="${mutedTxt}" stroke-width="0.7"/>
              <text x="${midX.toFixed(1)}" y="${by + 116}" text-anchor="middle" fill="${mainTxt}" font-family="monospace" font-size="5.0">PC817C</text>
              <text x="${midX.toFixed(1)}" y="${by + 128}" text-anchor="middle" fill="${cCol}" font-family="monospace" font-weight="bold" font-size="5.4">${isOn ? 'CLOSED' : 'OPEN'}</text>
            </g>
          `;
        }
        internalSymbolSvg = chSvg;
      } else if (t.includes("slide-switch")) {
        let isClosed = false;
        if (pid === "sw_flow_a") isClosed = !!(isMega2 ? activeNode.flow_tr_lab_a : activeNode.flow_a);
        else if (pid === "sw_flow_b") isClosed = !!(isMega2 ? activeNode.flow_tr_lab_b : activeNode.flow_b);
        else if (pid === "sw_flow_c") isClosed = !!activeNode.flow_c;
        else if (pid === "sw_toren_radar") isClosed = !!activeNode.toren_kosong;
        else if (pid === "sw_press") isClosed = !!activeNode.pressure_switch;
        else isClosed = part.attrs?.value === "1";
        const swCol = isClosed ? okCol : symLine;
        internalSymbolSvg = `
          <!-- IEC 60617 Actuated NO Contact Symbol (-S1..-S5) — Pure Line Style -->
          <g transform="translate(${gx + 4}, ${gy + 2})">
            <line x1="4" y1="14" x2="28" y2="14" stroke="${swCol}" stroke-width="1.5"/>
            <circle cx="28" cy="14" r="2.3" fill="none" stroke="${swCol}" stroke-width="1.2"/>
            <circle cx="62" cy="14" r="2.3" fill="none" stroke="${swCol}" stroke-width="1.2"/>
            <line x1="28" y1="14" x2="60" y2="${isClosed ? 14 : 4}" stroke="${swCol}" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="62" y1="14" x2="88" y2="14" stroke="${swCol}" stroke-width="1.5"/>
            <text x="46" y="27" text-anchor="middle" fill="${swCol}" font-family="monospace" font-weight="bold" font-size="6.0">${isClosed ? 'CLOSED (LOW)' : 'OPEN (HIGH)'}</text>
          </g>
        `;
      } else if (t.includes("contactor")) {
        // IEC-SA4: IEC 60617 contactor — operating coil (07-15-01) linked (dashed, 02-12-01) to three main make
        // contacts (1-2 / 3-4 / 5-6) and the auxiliary make 13-14 and break 21-22 contacts (IEC 60947-4-1 numbering).
        const on = String(part.attrs && part.attrs.energized) === "1";
        const mk = (x, lbl) => `<line x1="${x}" y1="6" x2="${x}" y2="22" stroke="${symLine}" stroke-width="1.4"/><line x1="${x}" y1="38" x2="${x}" y2="54" stroke="${symLine}" stroke-width="1.4"/>` +
          (on ? `<line x1="${x}" y1="38" x2="${x}" y2="22" stroke="${okCol}" stroke-width="1.6"/>` : `<line x1="${x}" y1="38" x2="${x - 9}" y2="23" stroke="${symLine}" stroke-width="1.4"/>`);
        const nc = x => `<line x1="${x}" y1="6" x2="${x}" y2="22" stroke="${symLine}" stroke-width="1.4"/><line x1="${x}" y1="22" x2="${x + 6}" y2="22" stroke="${symLine}" stroke-width="1.2"/><line x1="${x}" y1="38" x2="${x}" y2="54" stroke="${symLine}" stroke-width="1.4"/>` +
          (on ? `<line x1="${x}" y1="38" x2="${x - 9}" y2="24" stroke="${symLine}" stroke-width="1.4"/>` : `<line x1="${x}" y1="38" x2="${x + 7}" y2="21" stroke="${symLine}" stroke-width="1.4"/>`);
        internalSymbolSvg = `
          <g data-iec-contactor="1">
            <rect x="2" y="18" width="18" height="24" fill="none" stroke="${symLine}" stroke-width="1.4"/>
            <line x1="11" y1="6" x2="11" y2="18" stroke="${symLine}" stroke-width="1.4"/><line x1="11" y1="42" x2="11" y2="54" stroke="${symLine}" stroke-width="1.4"/>
            <line x1="20" y1="30" x2="126" y2="30" stroke="${mutedTxt}" stroke-width="0.9" stroke-dasharray="4 3"/>
            ${mk(44)}${mk(64)}${mk(84)}${mk(108)}${nc(124)}
          </g>
        `;
      } else {
        // EPLAN / IEC 60617 Function Block Controller / Sub-Assembly Symbol (-U1 MCU, -U2 ESP32, -X1, -Q1, -A1, -U5, -P1, -G1) — Pure Line Style
        const subTitle = desig.title.length > 34 ? desig.title.slice(0, 32) + ".." : desig.title;
        isGenericBlock = true; // already sized to the free centre area — not scaled (P49)
        internalSymbolSvg = `
          <g transform="translate(${gx}, ${gy})">
            <rect x="0" y="0" width="${gw}" height="${gh}" rx="2" fill="none" stroke="${mutedTxt}" stroke-width="0.9" stroke-dasharray="4,2"/>
            <text x="${gw / 2}" y="${gh / 2 + 7}" text-anchor="middle" fill="${mainTxt}" font-family="monospace" font-size="${IEC.textName}">${simideH(subTitle.length * IEC.charW > gw - 8 ? subTitle.slice(0, Math.max(4, Math.floor((gw - 8) / IEC.charW) - 1)) + "…" : subTitle)}</text>
          </g>
        `;
      }

      // IEC-SA3: page cross-reference in the header + dash-dot structure box around a sub-assembly (IEC 61082-1)
      const xrefTxt = (typeof simideSubAssemblyXrefText === "function") ? simideSubAssemblyXrefText(part) : "";
      const kTxt = Math.max(1, simideSymbolTextScale()); // texts grow with the page frame scale; a smaller scale only shrinks them (layout at 1 stays safe)
      const xrefW = xrefTxt ? (xrefTxt.length + 1) * IEC.textPin * 0.62 * kTxt : 0;
      const isStructureBox = !!(part.sub_schematic && Array.isArray(part.sub_schematic.parts) && part.sub_schematic.parts.length);
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w0} ${h0}" width="${w0}" height="${h0}" style="width:${w0}px;height:${h0}px;display:block;overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
          <!-- Terminal Leader Lines to Exact 1:1 Pin Coordinates -->
          ${pinsLeaderLinesSvg}
          ${isStructureBox ? `<rect data-iec-structure-box="1" x="${bx - 6}" y="${by - 6}" width="${bw + 12}" height="${bh + 12}" fill="none" stroke="${boxStroke}" stroke-width="0.9" stroke-dasharray="14 4 2 4"/>` : ""}
          <!-- Outer IEC 60617 / EPLAN Function Block Frame (Pure Line Style — No Black Background) -->
          <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2.5" fill="none" stroke="${boxStroke}" stroke-width="${isSelected ? '2.0' : '1.4'}"/>
          <!-- Header: device tag 3.5 mm + function text 2.5 mm (IEC 61082 / ISO 3098, Request 49) -->
          <title>${simideH(part.id)}</title>
          <line x1="${bx}" y1="${by + IEC.header}" x2="${bx + bw}" y2="${by + IEC.header}" stroke="${boxStroke}" stroke-width="0.9"/>
          <text x="${bx + 8}" y="${by + IEC.header / 2 + IEC.textTag * 0.35}" fill="${desigCol}" font-family="monospace" font-weight="bold" font-size="${IEC.textTag}">${simideH(desig.code)}</text>
          ${xrefTxt ? `<text data-iec-xref="1" x="${(bx + bw - 8).toFixed(1)}" y="${(by + IEC.header / 2 + IEC.textPin * 0.35).toFixed(1)}" text-anchor="end" fill="${desigCol}" font-family="monospace" font-size="${IEC.textPin}">${simideH(xrefTxt)}</text>` : ""}
          ${(() => { const x0 = bx + 8 + (String(desig.code).length + 1) * IEC.textTag * 0.62 * kTxt; const avail = bx + bw - 8 - x0 - xrefW; const fam = String(desig.family || "");
            // P87: the printed size and whether the text is shown must not depend on the frame scale — decide on the space at
            // scale 1, then shorten ("…") to what fits at the current scale (always at least one character + "…")
            const avail0 = bx + bw - 8 - (bx + 8 + (String(desig.code).length + 1) * IEC.textTag * 0.62) - xrefW / kTxt; // space at scale 1
            if (!fam || avail0 < IEC.textMin * 2) return "";
            const fsN = Math.max(IEC.textMin, Math.min(IEC.textName, avail0 / (fam.length * 0.6)));
            const room = Math.max(2, Math.floor(Math.max(0, avail) / (fsN * 0.6 * kTxt)));
            return `<text x="${x0.toFixed(1)}" y="${(by + IEC.header / 2 + fsN * 0.35).toFixed(1)}" fill="${familyCol}" font-family="monospace" font-size="${fsN.toFixed(1)}">${simideH(fam.length > room ? fam.slice(0, room - 1) + "…" : fam)}</text>`; })()}
          <!-- Internal IEC 60617 Symbol Graphics, scaled into the centre; its texts never below 1.8 mm -->
          ${(() => { const body = String(internalSymbolSvg).replace(/<text\b[\s\S]*?<\/text>/g, ""); // IEC: pictogram line art only — no status / type texts (P49)
            if (isGenericBlock) return `<g>${body}</g>`;
            // SYMBOL TEXT RULE (P49): the pictogram is MEASURED and fitted (centred) into the free area left by the header and
            // the pin-label columns / bands — text is never drawn over the part drawing; the box itself is sized for this in src/02.
            const bb = simideMeasureSvgFragment(body);
            if (!bb) { const sc = Math.max(1, Math.min(2.6, gw / 140, gh / 46)); return `<g transform="translate(${gx} ${gy}) scale(${sc.toFixed(3)}) translate(${-gx} ${-gy})">${body}</g>`; }
            const m = 6, sc = Math.max(0.25, Math.min(2.6, (gw - 2 * m) / bb.w, (gh - 2 * m) / bb.h));
            const tx = gx + (gw - bb.w * sc) / 2 - bb.x * sc, ty = gy + (gh - bb.h * sc) / 2 - bb.y * sc;
            return `<g data-iec-pictogram="1" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${sc.toFixed(4)})">${body}</g>`; })()}
          <!-- Internal Pin Name Labels -->
          ${pinsInternalLabelsSvg}
        </svg>
      `;
    }
    window.renderIecSchematicSymbolSvg = renderIecSchematicSymbolSvg;
