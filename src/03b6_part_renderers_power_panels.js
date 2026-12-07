import "./03b5_part_renderers_boards_io.js";
import { simState } from "./02_boards_and_subassembly_presets.js";
import { isRoleConnected, simideH, simideJsArg } from "./03_canvas_svg_and_wiring.js";
import { getUnrotatedPartDimensions, renderDcCoolingFanPureSvg, renderLm2596BuckPureSvg, renderLogicLevelShifterPureSvg, renderLr7843MosfetPureSvg, renderTtlToRs485PureSvg, renderWokwiElementScaled } from "./03b_canvas_part_renderers.js";
import { renderOfflineRelayKs2eSvg } from "./03b2_board_svgs_and_iec_symbols.js";
import { simideGenericPanelHtml } from "./04e_live_circuit_fx.js";
import { SIMIDE_PART_RENDERERS } from "./03b3_part_visual_builder.js";
// SimIDE Studio v3.0 — Module 03b6: part renderers: power, interface modules, actuators, operator / MCC panels
// Part renderer table (P144 MOD-5): each entry was one `if (...) { ... }` branch of buildPartVisualInner; the branch body is
// unchanged. Entries run in `order` (the original branch order); a render that returns undefined falls through like before.
    SIMIDE_PART_RENDERERS.push(

      { order: 6, key: "relay-module", family: "actuator",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const customChCount = parseInt(part.attrs?.channels || "0", 10);
        const isUnifiedMulti = part.attrs?.unified8Ch === "1" || customChCount >= 1 || (part.pins || []).some(p => /^NO\d+$/i.test(p.name));

        if (isUnifiedMulti) {
          const numCh = Math.max(1, Math.min(16, customChCount || 8));
          const rawLabels = (part.attrs?.channelLabels || "TRA (26),TRB (27),SUB (28),SERI (31),PARA (41),PARB (42),FAN (46),AUX (30)").split(",").map(s => s.trim());
          const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
          const m1 = simState.mega1;
          const m2 = simState.mega2;

          const getChannelState = (idx) => {
            if (part.attrs?.fwTwin === "1" && part.attrs["ch" + (idx + 1)] !== undefined) return part.attrs["ch" + (idx + 1)] === "1"; // P134: firmware twin
            if (part.id === "relay_pumps" && !isMega2) {
              if (!rpPwrOk) return false;
              if (idx === 0) return !!(m1.pump_tr_a && isRoleConnected("pump_a"));
              if (idx === 1) return !!(m1.pump_tr_b && isRoleConnected("pump_b"));
              if (idx === 2) return !!(m1.pump_sub && isRoleConnected("pump_sub"));
              if (idx === 3) return !!(m1.relay_seri_open && isRoleConnected("relay_seri"));
              if (idx === 4) return !!(m1.relay_paralel_a_closed && isRoleConnected("relay_para"));
              if (idx === 5) return !!(m1.relay_paralel_b_closed && isRoleConnected("relay_parb"));
              if (idx === 6) return !!(m1.fan_on && isRoleConnected("fan_mega"));
            } else if (part.id === "relay_pumps" && isMega2) {
              if (!rpPwrOk) return false;
              if (idx === 0) return !!(m2.pump_tr_lab_a && isRoleConnected("pump_a"));
              if (idx === 1) return !!(m2.pump_tr_lab_b && isRoleConnected("pump_b"));
              if (idx === 2) return !!(m2.fan_on);
            }
            const chKey = `ch${idx + 1}`;
            if (part.attrs && part.attrs[chKey] !== undefined) return part.attrs[chKey] === "1";
            return part.attrs?.energized === "1" && idx === 0;
          };

          const rot = ((Number(part.rotate ?? part.attrs?.rotate) || 0) % 360 + 360) % 360;
          const isRot90 = (rot === 90 || rot === 270);
          const svgW = isRot90 ? (part.h || Math.max(220, 28 + numCh * 72)) : (part.w || Math.max(220, 28 + numCh * 72));
          const svgH = isRot90 ? (part.w || 236) : (part.h || 236);
          const slotW = (svgW - 28) / numCh;
          const getUnrotPinX = (p) => (rot === 180 || rot === 270) ? Math.round(svgW - (p.offset || 0)) : Math.round(p.offset || 0);
          const topPins = (part.pins || []).filter(p => /^(NO|COM|NC)\d+$/i.test(p.name)).map(p => ({ ...p, offset: getUnrotPinX(p) }));
          const bottomPins = (part.pins || []).filter(p => !/^(NO|COM|NC)\d+$/i.test(p.name)).map(p => ({ ...p, offset: getUnrotPinX(p) }));

          const rTopNums = [5, 6, 7, 8, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
          const rBotNums = [1, 2, 3, 4, 9, 10, 11, 12, 25, 26, 27, 28, 29, 30, 31, 32];
          const channelsSvg = [];
          for (let i = 0; i < numCh; i++) {
            const isOn = getChannelState(i);
            const sx = Math.round(16 + i * slotW);
            const cubeW = Math.max(54, Math.round(slotW - 4));
            const cx = Math.round(sx + slotW / 2);
            const pNo = topPins[i * 3];
            const pCom = topPins[i * 3 + 1];
            const pNc = topPins[i * 3 + 2];
            const xNo = pNo ? pNo.offset : Math.round(sx + slotW * 0.2);
            const xCom = pCom ? pCom.offset : cx;
            const xNc = pNc ? pNc.offset : Math.round(sx + slotW * 0.8);

            const lbl = rawLabels[i] || `IN${i + 1}`;
            const shortLbl = lbl.replace(/\s*\([^)]*\)/g, "").trim() || `IN${i + 1}`;
            const isNcInterlock = /SERI/i.test(lbl);
            const stateTxt = isOn ? (isNcInterlock ? "TRIP" : "ON") : "OFF";
            const ledFill = isOn ? "#ff2a4b" : "#cbd5e1";
            const rTopDes = `R${rTopNums[i] || (i + 5)}`;
            const rBotDes = `R${rBotNums[i] || (i + 1)}`;

            channelsSvg.push(`
              <g>
                <!-- Top White Silkscreen Contact Symbols (NC / COM / NO) above Blue Terminal Block -->
                <g stroke="#f8fafc" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <!-- Left Screw Contact Symbol -->
                  <path d="M ${xNo - 3.5} 11.5 L ${xNo - 3.5} 6.5 L ${xNo + 2.5} 6.5"/>
                  <!-- Middle COM Switch Wiper Symbol -->
                  <path d="M ${xCom - 3} 5.5 L ${xCom + 1.5} 11.5"/>
                  <!-- Right Screw Contact Symbol -->
                  <path d="M ${xNc - 2.5} 6.5 L ${xNc + 3.5} 6.5 L ${xNc + 3.5} 11.5"/>
                </g>

                <!-- Top Blue 3-Pole Screw Terminal Block (KF301-3P) with 3D Bevel & Phillips Screws at cy=26 -->
                <rect x="${sx + 1.5}" y="12.5" width="${cubeW + 1}" height="29.5" rx="1.8" fill="url(#rlyTermBlueGrad)" stroke="#09386b" stroke-width="0.9"/>
                <rect x="${sx + 2.5}" y="13.2" width="${cubeW - 1}" height="4.2" rx="1" fill="#3b97f7" opacity="0.65"/>
                <rect x="${sx + 2.5}" y="37.5" width="${cubeW - 1}" height="3.8" rx="0.8" fill="#072c56" opacity="0.75"/>
                <line x1="${Math.round((xNo + xCom) / 2)}" y1="12.5" x2="${Math.round((xNo + xCom) / 2)}" y2="42" stroke="#082f5c" stroke-width="1.3"/>
                <line x1="${Math.round((xCom + xNc) / 2)}" y1="12.5" x2="${Math.round((xCom + xNc) / 2)}" y2="42" stroke="#082f5c" stroke-width="1.3"/>
                ${[xNo, xCom, xNc].map(tx => `
                  <circle cx="${tx}" cy="26" r="8.2" fill="#0c417a" stroke="#257cd6" stroke-width="0.6"/>
                  <rect x="${tx - 6.2}" y="19.8" width="12.4" height="12.4" rx="1.2" fill="#94a3b8" stroke="#475569" stroke-width="0.6"/>
                  <circle cx="${tx}" cy="26" r="6.0" fill="url(#rlyScrewGrad)" stroke="#475569" stroke-width="0.7"/>
                  <line x1="${tx - 4.2}" y1="26" x2="${tx + 4.2}" y2="26" stroke="#334155" stroke-width="1.4"/>
                  <line x1="${tx}" y1="21.8" x2="${tx}" y2="30.2" stroke="#334155" stroke-width="1.4"/>
                  <line x1="${tx - 2.2}" y1="23.8" x2="${tx + 2.2}" y2="28.2" stroke="#475569" stroke-width="0.8"/>
                  <line x1="${tx + 2.2}" y1="23.8" x2="${tx - 2.2}" y2="28.2" stroke="#475569" stroke-width="0.8"/>
                `).join("")}

                <!-- White PCB Silkscreen Outline around Relay Cube -->
                <rect x="${sx + 1}" y="44.5" width="${cubeW + 2}" height="92" fill="none" stroke="#e0f2fe" stroke-width="0.9" opacity="0.85"/>

                <!-- Sky-Blue SONGLE SRD-05VDC-SL-C Sugar-Cube Relay Body -->
                <rect x="${sx + 2}" y="45.5" width="${cubeW}" height="90" rx="2.8" fill="url(#rlyCubeBlueGrad)" stroke="${isOn ? '#34d399' : '#0c4a8a'}" stroke-width="${isOn ? '1.8' : '1.0'}"/>
                <rect x="${sx + 3.5}" y="47" width="${cubeW - 3}" height="87" rx="2" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="0.7"/>
                <!-- Circular Mold Ejector Ring in Center of Relay -->
                <circle cx="${cx + 1.5}" cy="90" r="3.6" fill="rgba(8,47,89,0.35)" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>

                <!-- Authentic Vertical-Rotated Relay Markings (rotate(90) reading top-to-bottom like actual SONGLE relay) -->
                <!-- Right Side of Cube: (CQC) Oval, TUV Triangle, Winged SONGLE Logo & Vertical ®SONGLE / cRUus -->
                <g transform="translate(${sx + cubeW - 12}, 57)">
                  <ellipse cx="0" cy="0" rx="4.5" ry="7.2" fill="none" stroke="#f0f9ff" stroke-width="1"/>
                  <text x="0" y="1.8" text-anchor="middle" fill="#f0f9ff" font-family="sans-serif" font-weight="900" font-size="4.4" transform="rotate(90)">CQC</text>
                </g>
                <g transform="translate(${sx + cubeW - 12}, 72)">
                  <polygon points="-4,-4 4,0 -4,4" fill="none" stroke="#f0f9ff" stroke-width="1"/>
                  <circle cx="-1.5" cy="0" r="0.8" fill="#f0f9ff"/>
                </g>
                <!-- Stylized Winged SONGLE Trapezoid Emblem -->
                <g transform="translate(${sx + cubeW - 12}, 87)">
                  <polygon points="4,-6 4,6 -4,3.5 -4,-3.5" fill="#f0f9ff" opacity="0.92"/>
                  <line x1="-2" y1="-4.5" x2="2" y2="4.5" stroke="#1d76c4" stroke-width="1.1"/>
                  <line x1="-2" y1="0" x2="2" y2="6" stroke="#1d76c4" stroke-width="1.1"/>
                </g>
                <g transform="translate(${sx + cubeW - 8.5}, 114) rotate(90)">
                  <text x="0" y="0" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="6.2" letter-spacing="0.3">® SONGLE</text>
                </g>
                <g transform="translate(${sx + cubeW - 19.5}, 113) rotate(90)">
                  <text x="0" y="0" text-anchor="middle" fill="#f0f9ff" font-family="sans-serif" font-weight="900" font-size="6.0">c ꟼL us</text>
                </g>

                <!-- Left Side of Cube: 3 Vertical Lines (10A 250VAC / 10A 30VDC / SRD-05VDC-SL-C) -->
                <g transform="translate(${sx + 27}, 90) rotate(90)">
                  <text x="0" y="0" text-anchor="middle" fill="#f0f9ff" font-family="sans-serif" font-weight="800" font-size="5.6" textLength="78" lengthAdjust="spacingAndGlyphs">10A 250VAC 10A 125VAC</text>
                </g>
                <g transform="translate(${sx + 19.5}, 90) rotate(90)">
                  <text x="0" y="0" text-anchor="middle" fill="#f0f9ff" font-family="sans-serif" font-weight="800" font-size="5.6" textLength="78" lengthAdjust="spacingAndGlyphs">10A 30VDC  10A 28VDC</text>
                </g>
                <g transform="translate(${sx + 10.5}, 90) rotate(90)">
                  <text x="0" y="0" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="7.2" textLength="78" lengthAdjust="spacingAndGlyphs">SRD-05VDC-SL-C</text>
                </g>

                <!-- Subtle Channel Role & State Indicator Pill at Bottom of Cube -->
                <rect x="${sx + 4}" y="123" width="${cubeW - 4}" height="10.5" rx="2" fill="rgba(4,24,48,0.82)" stroke="${isOn ? '#34d399' : 'rgba(148,163,184,0.4)'}" stroke-width="0.7"/>
                <text x="${cx}" y="130.2" text-anchor="middle" fill="${isOn ? (isNcInterlock ? '#fda4af' : '#6ee7b7') : '#fde047'}" font-size="5.8" font-family="monospace" font-weight="bold">K${i + 1}:${shortLbl} (${stateTxt})</text>

                <!-- Lower Driver Stage (y = 138..193): SOT-23 Q_i (J3Y) + Glass MELF Diode D_i + R_top/R_bot + DS_i LED + Vertical PC817C Optocoupler -->
                <!-- Row 1: SOT-23 Q_i on Left & Glass MELF Diode D_i in Center -->
                <g transform="translate(${sx + 3.5}, 140)">
                  <!-- SOT-23 Transistor Q_i (J3Y) -->
                  <rect x="1.5" y="0" width="2.8" height="3.2" fill="#cbd5e1"/>
                  <rect x="8.5" y="0" width="2.8" height="3.2" fill="#cbd5e1"/>
                  <rect x="5" y="8.8" width="2.8" height="3.2" fill="#cbd5e1"/>
                  <rect x="0" y="2.6" width="12.8" height="6.8" rx="0.8" fill="#18181b" stroke="#52525b" stroke-width="0.5"/>
                  <text x="6.4" y="7.4" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="3.8">J3Y</text>
                  <text x="14.5" y="9.5" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.6">Q${i + 1}</text>

                  <!-- Glass MELF Flyback Diode D_i -->
                  <rect x="23" y="-1" width="16" height="7.5" rx="0.8" fill="none" stroke="#f8fafc" stroke-width="0.8"/>
                  <rect x="24" y="0.2" width="3.2" height="5.1" rx="0.5" fill="#cbd5e1"/>
                  <rect x="34.8" y="0.2" width="3.2" height="5.1" rx="0.5" fill="#cbd5e1"/>
                  <rect x="27" y="0.5" width="8" height="4.5" fill="url(#rlyMelfDiodeGrad)"/>
                  <rect x="27.6" y="0.5" width="1.8" height="4.5" fill="#18181b"/>
                  <text x="41" y="5.5" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.6">D${i + 1}</text>
                </g>

                <!-- Left Stack: Top Resistor (R5..R16), Middle Resistor (R1..R12), Bottom Signal LED (DS1..DS8) -->
                <g transform="translate(${sx + 2}, 153)">
                  <!-- Top 0805 Resistor -->
                  <text x="0" y="6.8" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.4">${rTopDes}</text>
                  <rect x="13.5" y="0" width="17.5" height="8.5" rx="0.8" fill="none" stroke="#f8fafc" stroke-width="0.8"/>
                  <rect x="15" y="1.2" width="14.5" height="6.1" fill="#cbd5e1"/>
                  <rect x="17.8" y="1.6" width="8.9" height="5.3" fill="#18181b"/>
                  <text x="22.2" y="5.6" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-weight="bold" font-size="3.8">102</text>

                  <!-- Middle 0805 Resistor -->
                  <text x="0" y="18.3" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.4">${rBotDes}</text>
                  <rect x="13.5" y="11.5" width="17.5" height="8.5" rx="0.8" fill="none" stroke="#f8fafc" stroke-width="0.8"/>
                  <rect x="15" y="12.7" width="14.5" height="6.1" fill="#cbd5e1"/>
                  <rect x="17.8" y="13.1" width="8.9" height="5.3" fill="#18181b"/>
                  <text x="22.2" y="17.1" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-weight="bold" font-size="3.8">102</text>

                  <!-- Bottom Signal Indicator LED (DS1..DS8) -->
                  <text x="0" y="30" fill="#f8fafc" font-family="sans-serif" font-weight="bold" font-size="5.4">DS${i + 1}</text>
                  <rect x="13.5" y="23" width="17.5" height="8.5" rx="0.8" fill="none" stroke="#f8fafc" stroke-width="0.8"/>
                  <rect x="15" y="24.2" width="14.5" height="6.1" fill="#e2e8f0"/>
                  <rect x="18.5" y="24.6" width="7.5" height="5.3" rx="0.8" fill="${ledFill}"/>
                  ${isOn ? `<circle cx="22.2" cy="27.2" r="5.2" fill="rgba(255,42,75,0.45)"/>` : ""}
                </g>

                <!-- Right Side: Vertical 4-Pin Optocoupler IC (PC 817C F081) -->
                <g transform="translate(${sx + 38}, 148)">
                  <!-- Top 2 Gull-Wing Leads & Pads -->
                  <rect x="2.5" y="0" width="4.5" height="5.5" rx="0.5" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>
                  <rect x="14" y="0" width="4.5" height="5.5" rx="0.5" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>
                  <!-- Bottom 2 Gull-Wing Leads & Pads -->
                  <rect x="2.5" y="30.5" width="4.5" height="5.5" rx="0.5" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>
                  <rect x="14" y="30.5" width="4.5" height="5.5" rx="0.5" fill="#cbd5e1" stroke="#64748b" stroke-width="0.4"/>
                  <!-- Matte Black Vertical DIP-4 Optocoupler Body -->
                  <rect x="0" y="4.5" width="21" height="27" rx="1.4" fill="#1f2023" stroke="#090d16" stroke-width="0.9"/>
                  <rect x="1.2" y="5.7" width="18.6" height="24.6" fill="#27272a"/>
                  <!-- Pin 1 Recessed Dot at Bottom-Left -->
                  <circle cx="4.5" cy="26.5" r="1.6" fill="#18181b" stroke="#52525b" stroke-width="0.5"/>
                  <!-- Laser Markings: PC / 817C / F081 -->
                  <text x="10.5" y="12.5" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="4.8">PC</text>
                  <text x="10.5" y="18.2" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-weight="bold" font-size="5.0">817C</text>
                  <text x="10.5" y="23.8" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-weight="bold" font-size="4.6">F081</text>
                </g>
              </g>
            `);
          }

          // Bottom Control Pin Header shroud aligned 1:1 with actual bottomPins offsets!
          const effBotPins = bottomPins.length > 0 ? bottomPins : [
            { name: "GND", offset: Math.round(svgW * 0.28) },
            { name: "IN1", offset: Math.round(svgW * 0.50) },
            { name: "VCC", offset: Math.round(svgW * 0.72) }
          ];
          const minBotX = Math.min(...effBotPins.map(p => p.offset));
          const maxBotX = Math.max(...effBotPins.map(p => p.offset));
          const hdrLeft = minBotX - 11;
          const hdrWidth = (maxBotX - minBotX) + 22;

          const silkscreenHdrLabel = (pName, idx) => {
            const up = String(pName || "").toUpperCase();
            if (up === "GND") return "Gnd";
            if (up === "VCC") return "Vcc";
            return `In${idx}`;
          };

          const hdrPinsSvg = effBotPins.map((bPin, idx) => {
            const px = bPin.offset;
            const pName = bPin.name;
            const silkLbl = silkscreenHdrLabel(pName, idx);
            return `
              <g>
                <rect x="${px - 4.2}" y="${svgH - 26.5}" width="8.4" height="9" rx="1" fill="#18181b" stroke="#475569" stroke-width="0.6"/>
                <rect x="${px - 2.3}" y="${svgH - 24.3}" width="4.6" height="4.6" rx="0.6" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.6"/>
                <circle cx="${px}" cy="${svgH - 22}" r="1.2" fill="#f8fafc"/>
                <text x="${px}" y="${svgH - 7}" text-anchor="middle" fill="#f8fafc" font-size="6.4" font-family="sans-serif" font-weight="800">${silkLbl}</text>
              </g>
            `;
          }).join("");

          return `
            <div style="width:100%; height:100%; position:relative; user-select:none;">
              <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="display:block; overflow:visible;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
                <defs>
                  <linearGradient id="rlyPcbGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#0088b5"/>
                    <stop offset="50%" stop-color="#007399"/>
                    <stop offset="100%" stop-color="#005978"/>
                  </linearGradient>
                  <linearGradient id="rlyTermBlueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#227be0"/>
                    <stop offset="50%" stop-color="#1864bd"/>
                    <stop offset="100%" stop-color="#10498f"/>
                  </linearGradient>
                  <linearGradient id="rlyCubeBlueGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#3399eb"/>
                    <stop offset="55%" stop-color="#2282d6"/>
                    <stop offset="100%" stop-color="#1666b3"/>
                  </linearGradient>
                  <radialGradient id="rlyScrewGrad" cx="35%" cy="35%" r="65%">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="55%" stop-color="#cbd5e1"/>
                    <stop offset="100%" stop-color="#64748b"/>
                  </radialGradient>
                  <linearGradient id="rlyMelfDiodeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#fb923c"/>
                    <stop offset="50%" stop-color="#ea580c"/>
                    <stop offset="100%" stop-color="#9a3412"/>
                  </linearGradient>
                </defs>

                <!-- Main Cyan-Teal Blue FR4 PCB Board -->
                <rect x="1" y="1" width="${svgW - 2}" height="${svgH - 2}" rx="8" fill="url(#rlyPcbGrad)" stroke="#00445c" stroke-width="1.5"/>

                <!-- Subtle PCB Copper Traces along Bottom Control Bus -->
                <g stroke="#0099cc" stroke-width="1.5" fill="none" opacity="0.45">
                  <path d="M 24 194 L ${svgW - 24} 194"/>
                  <path d="M 24 198 L ${svgW - 24} 198"/>
                </g>

                <!-- 4 Corner White-Ringed PCB Mounting Holes -->
                ${[[11, 11], [svgW - 11, 11], [11, svgH - 11], [svgW - 11, svgH - 11]].map(([mx, my]) => `
                  <circle cx="${mx}" cy="${my}" r="6.5" fill="#005c7a" stroke="#f8fafc" stroke-width="1.5"/>
                  <circle cx="${mx}" cy="${my}" r="4.5" fill="#090d16"/>
                `).join("")}

                <!-- Left Vertical Silkscreen Title ('8 relay module') matching actual PCB -->
                <text x="9.5" y="92" text-anchor="middle" fill="#f8fafc" font-size="9.2" font-family="sans-serif" font-weight="800" letter-spacing="0.5" transform="rotate(90 9.5 92)">${numCh} relay module</text>

                <!-- Relay Channels 1..N -->
                ${channelsSvg.join("")}

                <!-- Bottom Male Control Pin Header Shroud (Gnd, In1..In8, Vcc) aligned 1:1 with bottom pins -->
                <rect x="${hdrLeft - 2}" y="${svgH - 28.5}" width="${hdrWidth + 4}" height="13" rx="2" fill="none" stroke="#f8fafc" stroke-width="1"/>
                <rect x="${hdrLeft}" y="${svgH - 27}" width="${hdrWidth}" height="10" rx="1.5" fill="#18181b" stroke="#475569" stroke-width="0.8"/>
                ${hdrPinsSvg}

                <!-- Bottom Right Power Select Jumper (Gnd | Vcc | JD-Vcc) with Yellow Shunt Cap -->
                ${svgW - (hdrLeft + hdrWidth) > 68 ? `
                  <g transform="translate(${svgW - 82}, ${svgH - 29})">
                    <rect x="0" y="0" width="44" height="13" rx="1.5" fill="none" stroke="#f8fafc" stroke-width="0.9"/>
                    <rect x="2" y="1.8" width="12" height="9.4" rx="1" fill="#18181b" stroke="#475569" stroke-width="0.7"/>
                    <rect x="5.8" y="4.3" width="4.4" height="4.4" rx="0.5" fill="#e2e8f0"/>
                    <!-- Yellow Jumper Cap bridging Vcc & JD-Vcc -->
                    <rect x="15" y="0.8" width="27.5" height="11.4" rx="1.8" fill="#facc15" stroke="#ca8a04" stroke-width="0.9"/>
                    <rect x="19" y="3.8" width="5.2" height="5.2" rx="0.6" fill="#713f12"/>
                    <rect x="33" y="3.8" width="5.2" height="5.2" rx="0.6" fill="#713f12"/>
                    <text x="22" y="22" text-anchor="middle" fill="#f8fafc" font-size="6.0" font-family="sans-serif" font-weight="800" letter-spacing="0.2">Gnd Vcc JD-Vcc</text>
                  </g>
                ` : ""}
              </svg>

              ${part.id === "relay_pumps" ? `
                <div style="position:absolute; right:16px; bottom:38px; display:flex; gap:4px; z-index:25;">
                  <button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView('relay_pumps')" onclick="event.stopPropagation()" style="background:rgba(245,158,11,0.22); color:#fcd34d; border:1px solid rgba(245,158,11,0.55); border-radius:4px; padding:1px 5px; font-size:7.5px; font-family:monospace; font-weight:bold; cursor:pointer;" title="Open Pump Contactor Sub-Sheet">MCC ↗</button>
                  ${!isMega2 ? `<button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView('relay_failover')" onclick="event.stopPropagation()" style="background:rgba(56,189,248,0.22); color:#7dd3fc; border:1px solid rgba(56,189,248,0.55); border-radius:4px; padding:1px 5px; font-size:7.5px; font-family:monospace; font-weight:bold; cursor:pointer;" title="Open 3x Failover Sub-Sheet">Failover ↗</button>` : ""}
                </div>
              ` : ""}
            </div>
          `;
        }

        if (part.id === "relay_failover") {
          const m1 = simState.mega1;
          const foPwrOk = isRoleConnected("relay_failover_vcc") && isRoleConnected("relay_failover_gnd");
          const seriOpen = !!(m1.relay_seri_open && foPwrOk && isRoleConnected("relay_seri"));
          const paraClosed = !!(m1.relay_paralel_a_closed && foPwrOk && isRoleConnected("relay_para"));
          const parbClosed = !!(m1.relay_paralel_b_closed && foPwrOk && isRoleConnected("relay_parb"));
          return `
            <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono">
              <div class="flex items-center justify-between border-b border-slate-800 pb-1">
                <span class="font-bold text-cyan-300 truncate">3x Failover Relays</span>
                <button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView('relay_failover')" onclick="event.stopPropagation()" class="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[8px] font-bold cursor-pointer shrink-0" title="Open Sub-Assembly Detailed Schematic">Sub-Sheet ↗</button>
              </div>
              <div class="space-y-1 my-1">
                <div class="flex justify-between"><span>Pin 31 (Series NC):</span><strong class="${seriOpen ? 'text-rose-400' : 'text-emerald-300'}">${seriOpen ? 'OPEN (Tripped)' : 'CLOSED'}</strong></div>
                <div class="flex justify-between"><span>Pin 41 (Parallel A):</span><strong class="${paraClosed ? 'text-cyan-300' : 'text-slate-400'}">${paraClosed ? 'CLOSED (ON)' : 'OPEN'}</strong></div>
                <div class="flex justify-between"><span>Pin 42 (Parallel B):</span><strong class="${parbClosed ? 'text-cyan-300' : 'text-slate-400'}">${parbClosed ? 'CLOSED (ON)' : 'OPEN'}</strong></div>
              </div>
              <div class="text-[8px] ${foPwrOk ? 'text-amber-300/90' : 'text-rose-400 font-bold'}">${foPwrOk ? 'Double-click or click Sub-Sheet for internal wiring' : '[WARN] MODULE POWER (VCC/GND) DISCONNECTED'}</div>
            </div>
          `;
        }
        if (part.id === "relay_pumps") {
          const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
          const foPwrOk = isMega2 || (isRoleConnected("relay_failover_vcc") && isRoleConnected("relay_failover_gnd"));
          const wPumpA = rpPwrOk && isRoleConnected("pump_a");
          const wPumpB = rpPwrOk && isRoleConnected("pump_b");
          const wPumpSub = rpPwrOk && isRoleConnected("pump_sub");
          const wParA = !isMega2 && foPwrOk && isRoleConnected("relay_para");
          const wParB = !isMega2 && foPwrOk && isRoleConnected("relay_parb");
          const pA = isMega2 ? (simState.mega2.pump_tr_lab_a && wPumpA) : ((simState.mega1.pump_tr_a && wPumpA) || (simState.mega1.relay_paralel_a_closed && wParA));
          const pB = isMega2 ? (simState.mega2.pump_tr_lab_b && wPumpB) : ((simState.mega1.pump_tr_b && wPumpB) || (simState.mega1.relay_paralel_b_closed && wParB));
          const pSub = !!(simState.mega1.pump_sub && wPumpSub);
          return `
            <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono">
              <div class="flex items-center justify-between border-b border-slate-800 pb-1">
                <span class="font-bold text-amber-300 truncate">Pump Contactor Panel</span>
                <button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView('relay_pumps')" onclick="event.stopPropagation()" class="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[8px] font-bold cursor-pointer shrink-0" title="Open Sub-Assembly Detailed Schematic">Sub-Sheet ↗</button>
              </div>
              <div class="space-y-1 my-1">
                <div class="flex justify-between"><span>Pump A (Pin 26):</span><strong class="${pA ? 'text-emerald-300' : 'text-slate-500'}">${pA ? '[ON] RUN (ON)' : '[OFF] OFF'}</strong></div>
                <div class="flex justify-between"><span>Pump B (Pin 27):</span><strong class="${pB ? 'text-emerald-300' : 'text-slate-500'}">${pB ? '[ON] RUN (ON)' : '[OFF] OFF'}</strong></div>
                ${!isMega2 ? `<div class="flex justify-between"><span>Submersible (28):</span><strong class="${pSub ? 'text-cyan-300' : 'text-slate-500'}">${pSub ? '[ON] RUN (ON)' : '[OFF] OFF'}</strong></div>` : ''}
              </div>
              <div class="text-[8px] text-amber-300/90">Double-click or click Sub-Sheet for internal wiring</div>
            </div>
          `;
        }
        // Individual Single-Channel Relay Module inside Sub-Assembly or custom placement
        const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        const foPwrOk = isMega2 || (isRoleConnected("relay_failover_vcc") && isRoleConnected("relay_failover_gnd"));
        let isEnergized = part.attrs?.energized === "1";
        if (part.id === "rly_drv_a") isEnergized = !!(rpPwrOk && isRoleConnected("pump_a") && (isMega2 ? simState.mega2.pump_tr_lab_a : simState.mega1.pump_tr_a));
        else if (part.id === "rly_drv_b") isEnergized = !!(rpPwrOk && isRoleConnected("pump_b") && (isMega2 ? simState.mega2.pump_tr_lab_b : simState.mega1.pump_tr_b));
        else if (part.id === "rly_drv_sub") isEnergized = !!(rpPwrOk && isRoleConnected("pump_sub") && simState.mega1.pump_sub);
        else if (part.id === "rly_seri_31") isEnergized = !!(foPwrOk && isRoleConnected("relay_seri") && simState.mega1.relay_seri_open);
        else if (part.id === "rly_para_41") isEnergized = !!(foPwrOk && isRoleConnected("relay_para") && simState.mega1.relay_paralel_a_closed);
        else if (part.id === "rly_parb_42") isEnergized = !!(foPwrOk && isRoleConnected("relay_parb") && simState.mega1.relay_paralel_b_closed);
        const dimsRly = getUnrotatedPartDimensions(part);
        return `
          <div class="p-2 flex flex-col justify-between h-full text-[10px] mono bg-[#0c1938] border border-blue-500/40 rounded-xl">
            <div class="flex items-center justify-between border-b border-blue-900/80 pb-1">
              <span class="font-bold text-cyan-300 truncate">${simideH(part.label || part.id)}</span>
              <span class="px-1.5 py-0.5 rounded text-[8px] font-bold ${isEnergized ? 'bg-emerald-500/25 text-emerald-300' : 'bg-slate-800 text-slate-400'}">${isEnergized ? 'COIL ON' : 'IDLE'}</span>
            </div>
            <div class="my-auto flex items-center justify-between gap-2 px-1">
              ${renderWokwiElementScaled("wokwi-ks2e-m-dc5", "", Math.min(96, Math.round(dimsRly.w * 0.48)), Math.max(40, dimsRly.h - 46), { fitMode: "contain", fallbackSvg: renderOfflineRelayKs2eSvg() })}
              <div class="bg-slate-950/90 border border-blue-900/60 rounded p-1.5 space-y-0.5 text-[8.5px] flex-1">
                <div class="flex justify-between"><span>Opto:</span><strong class="${isEnergized ? 'text-emerald-300' : 'text-slate-500'}">${isEnergized ? 'ON' : 'IDLE'}</strong></div>
                <div class="flex justify-between"><span>Contact:</span><strong class="${isEnergized ? 'text-amber-300' : 'text-slate-400'}">${part.attrs?.mode === 'SERIES_NC' ? (isEnergized ? 'OPEN' : 'CLOSED') : (isEnergized ? 'CLOSED' : 'OPEN')}</strong></div>
              </div>
            </div>
          </div>
        `;
      } } },

      // Vertical Operator Pushbutton & Pilot Station (Actual Red Door Panel Layout: LEDs on Top, 5 Pushbuttons on Bottom)
      // P133: an operator panel generated from the firmware (pins "SYM (Pin N)") shows its own LEDs / buttons,
      // driven by the firmware twin (src/04e) — the Groundtank door panel below is only for the legacy example.
      { order: 7, key: "operator-panel-generated", family: "panel",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        return `<div style="position:relative; width:100%; height:100%;">${simideGenericPanelHtml(part)}</div>`;
      } } },
      { order: 8, key: "operator-panel-vertical", family: "panel",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const btnGndOk = isRoleConnected("btn_gnd");
        const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        const foPwrOk = isMega2 || (isRoleConnected("relay_failover_vcc") && isRoleConnected("relay_failover_gnd"));
        const wPumpA = rpPwrOk && isRoleConnected("pump_a");
        const wPumpB = rpPwrOk && isRoleConnected("pump_b");
        const wPumpSub = rpPwrOk && isRoleConnected("pump_sub");
        const wParA = !isMega2 && foPwrOk && isRoleConnected("relay_para");
        const wParB = !isMega2 && foPwrOk && isRoleConnected("relay_parb");
        const pA = isMega2 ? (simState.mega2.pump_tr_lab_a && wPumpA) : ((simState.mega1.pump_tr_a && wPumpA) || (simState.mega1.relay_paralel_a_closed && wParA));
        const pB = isMega2 ? (simState.mega2.pump_tr_lab_b && wPumpB) : ((simState.mega1.pump_tr_b && wPumpB) || (simState.mega1.relay_paralel_b_closed && wParB));
        const pSub = isMega2 ? (!simState.mega2.error_active) : !!(simState.mega1.pump_sub && wPumpSub);
        const pErr = !!activeNode.error_active;
        const pOvr = isMega2 ? !!simState.mega2.pressure_switch : (simState.mega1.override_state !== "NORMAL");
        const bzOn = !!(activeNode.error_active && !activeNode.alarm_ack && activeNode.buzzer_enabled);

        const leds = [
          { lbl: "SYS / PWR", on: !pErr, color: "#fbbf24" },
          { lbl: "ERR (38)", on: pErr, color: "#f43f5e" },
          { lbl: "PUMP SUB", on: pSub, color: "#22d3ee" },
          { lbl: "OVR (48)", on: pOvr, color: "#f59e0b" },
          { lbl: "PUMP TR-A", on: pA, color: "#34d399" },
          { lbl: "PUMP TR-B", on: pB, color: "#34d399" }
        ];

        const btns = [
          { act: "pump_sub", lbl: "POMPA SUBMERSIBLE (A4)", ok: btnGndOk && isRoleConnected("btn_sub") },
          { act: "pump_a", lbl: "POMPA TRANSFER A (A2)", ok: btnGndOk && isRoleConnected("btn_tra") },
          { act: "pump_b", lbl: "POMPA TRANSFER B (A3)", ok: btnGndOk && isRoleConnected("btn_trb") },
          { act: "mode", lbl: "AUTOMATIC / MANUAL (A1)", ok: btnGndOk && isRoleConnected("btn_mode") },
          { act: "oled", lbl: "DISPLAY ON / LAYAR (A0)", ok: btnGndOk && isRoleConnected("btn_oled") }
        ];

        const vW = part.w || 235;
        const vH = part.h || 365;
        const vertDoorVectorSvg = `
          <svg viewBox="0 0 ${vW} ${vH}" width="${vW}" height="${vH}" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0;">
            <rect x="1" y="1" width="${vW - 2}" height="${vH - 2}" rx="12" fill="#450a0a" stroke="#f43f5e" stroke-width="2"/>
            <rect x="8" y="8" width="${vW - 16}" height="20" rx="4" fill="#280505" stroke="#fb7185" stroke-width="0.9"/>
            <text x="14" y="21" fill="#ffe4e6" font-family="monospace" font-weight="bold" font-size="8.5">DOOR PILOT &amp; PUSHBUTTON</text>
            <text x="${vW - 14}" y="21" text-anchor="end" fill="#6ee7b7" font-family="monospace" font-weight="bold" font-size="8">${activeNode.mode}</text>
            <rect x="8" y="34" width="${vW - 16}" height="96" rx="6" fill="#090d16" stroke="#881337" stroke-width="1"/>
            <text x="14" y="46" fill="#fecdd3" font-family="monospace" font-weight="bold" font-size="7">TOP: PILOT ANNUNCIATOR LEDS</text>
            <text x="${vW - 14}" y="46" text-anchor="end" fill="${bzOn ? '#fde047' : '#94a3b8'}" font-family="monospace" font-weight="bold" font-size="7">${bzOn ? 'ALARM HORN' : 'HORN READY'}</text>
            ${leds.map((l, idx) => {
              const col = idx % 2;
              const row = Math.floor(idx / 2);
              const bx = 14 + col * 104;
              const by = 52 + row * 24;
              return `
                <rect x="${bx}" y="${by}" width="98" height="20" rx="3" fill="#0f172a" stroke="#334155" stroke-width="0.9"/>
                <rect x="${bx + 4}" y="${by + 4}" width="58" height="12" rx="2" fill="#f8fafc"/>
                <text x="${bx + 33}" y="${by + 12.5}" text-anchor="middle" fill="#0f172a" font-family="monospace" font-weight="bold" font-size="6.3">${l.lbl}</text>
                <circle cx="${bx + 84}" cy="${by + 10}" r="5.5" fill="${l.on ? l.color : '#1e293b'}" stroke="${l.on ? '#ffffff' : '#475569'}" stroke-width="1.2"/>
              `;
            }).join("")}
            <rect x="8" y="136" width="${vW - 16}" height="${vH - 144}" rx="6" fill="#090d16" stroke="#881337" stroke-width="1"/>
            <text x="14" y="149" fill="#fecdd3" font-family="monospace" font-weight="bold" font-size="7">BOTTOM: VERTICAL PUSHBUTTONS (A0-A4)</text>
            ${btns.map((b, idx) => {
              const by = 156 + idx * 38;
              return `
                <rect x="14" y="${by}" width="${vW - 28}" height="32" rx="5" fill="#0f172a" stroke="${b.ok ? '#38bdf8' : '#f43f5e'}" stroke-width="1"/>
                <rect x="20" y="${by + 8}" width="8" height="16" rx="2" fill="#2563eb" stroke="#93c5fd" stroke-width="0.8"/>
                <rect x="34" y="${by + 8}" width="142" height="16" rx="2" fill="#ffffff"/>
                <text x="105" y="${by + 18.5}" text-anchor="middle" fill="#090d16" font-family="monospace" font-weight="bold" font-size="6.8">${b.lbl}</text>
                <circle cx="${vW - 30}" cy="${by + 16}" r="8" fill="#cbd5e1" stroke="#f8fafc" stroke-width="1.5"/>
                <circle cx="${vW - 30}" cy="${by + 16}" r="4.5" fill="#64748b"/>
              `;
            }).join("")}
          </svg>
        `;
        return `
          <div style="position:relative; width:100%; height:100%; padding:10px 8px 8px 8px; display:flex; flex-direction:column; justify-content:space-between; background:linear-gradient(180deg, #7f1d1d 0%, #450a0a 60%, #280505 100%); border:2px solid #f43f5e; border-radius:12px; font-family:monospace; box-sizing:border-box;">
            ${vertDoorVectorSvg}
            <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid rgba(251,113,133,0.4); padding-bottom:4px;">
              <span style="font-weight:bold; color:#ffe4e6; font-size:9.5px;">🎛️ Door Pilot &amp; Pushbutton</span>
              <div style="display:flex; gap:4px; align-items:center;">
                <button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView(${simideJsArg(part.id)})" onclick="event.stopPropagation()" style="background:rgba(245,158,11,0.25); color:#fde68a; border:1px solid rgba(251,191,36,0.5); border-radius:4px; padding:1px 4px; font-size:7.5px; font-weight:bold; cursor:pointer;">Sub ↗</button>
                <span style="padding:1px 5px; border-radius:4px; font-size:8px; font-weight:bold; background:rgba(16,185,129,0.25); color:#a7f3d0;">${activeNode.mode}</span>
              </div>
            </div>

            <!-- TOP: Pilot Annunciator LEDs -->
            <div style="background:rgba(9,13,22,0.72); border:1px solid rgba(244,63,94,0.35); border-radius:8px; padding:6px; margin:4px 0;">
              <div style="display:flex; justify-content:space-between; font-size:7.5px; color:#fecdd3; font-weight:bold; margin-bottom:4px;">
                <span>TOP: PILOT ANNUNCIATOR LEDS</span>
                <span style="color:${bzOn ? '#fde047' : '#94a3b8'};">${bzOn ? '🔊 ALARM' : '🔇 HORN'}</span>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:4px;">
                ${leds.map(l => `
                  <div style="display:flex; align-items:center; justify-content:space-between; background:#090d16; border:1px solid #334155; border-radius:4px; padding:2px 5px;">
                    <span style="background:#f8fafc; color:#0f172a; font-weight:900; font-size:6.5px; padding:0 3px; border-radius:2px;">${l.lbl}</span>
                    <span style="width:10px; height:10px; border-radius:999px; background:${l.on ? l.color : '#1e293b'}; border:1.5px solid ${l.on ? '#ffffff' : '#475569'}; box-shadow:${l.on ? '0 0 8px ' + l.color : 'none'};"></span>
                  </div>
                `).join("")}
              </div>
            </div>

            <!-- BOTTOM: 5 Vertical Stainless Pushbuttons -->
            <div style="flex:1; display:flex; flex-direction:column; justify-content:space-between; gap:4px; background:rgba(9,13,22,0.65); border:1px solid rgba(244,63,94,0.35); border-radius:8px; padding:6px;">
              <div style="font-size:7.5px; color:#fecdd3; font-weight:bold;">BOTTOM: VERTICAL PUSHBUTTONS</div>
              ${btns.map(b => `
                <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('${b.act}')" onclick="event.stopPropagation()" style="width:100%; display:flex; align-items:center; justify-content:space-between; background:#0f172a; border:1px solid ${b.ok ? '#38bdf8' : '#f43f5e'}; opacity:${b.ok ? '1' : '0.6'}; border-radius:5px; padding:3px 6px; cursor:pointer;">
                  <span style="width:7px; height:14px; border-radius:2px; background:#2563eb; border:1px solid #93c5fd;" title="Blue Contact Block"></span>
                  <span style="background:#ffffff; color:#090d16; font-weight:900; font-size:7px; padding:1px 5px; border-radius:2px;">${b.lbl}</span>
                  <span style="width:15px; height:15px; border-radius:999px; background:radial-gradient(circle at 35% 35%, #f8fafc, #94a3b8 65%, #334155); border:2px solid #e2e8f0;"></span>
                </button>
              `).join("")}
            </div>
          </div>
        `;
      } } },

      { order: 9, key: "operator-panel", family: "panel",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const btnGndOk = isRoleConnected("btn_gnd");
        const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        const foPwrOk = isMega2 || (isRoleConnected("relay_failover_vcc") && isRoleConnected("relay_failover_gnd"));
        const wPumpA = rpPwrOk && isRoleConnected("pump_a");
        const wPumpB = rpPwrOk && isRoleConnected("pump_b");
        const wPumpSub = rpPwrOk && isRoleConnected("pump_sub");
        const wParA = !isMega2 && foPwrOk && isRoleConnected("relay_para");
        const wParB = !isMega2 && foPwrOk && isRoleConnected("relay_parb");
        const pA = isMega2 ? (simState.mega2.pump_tr_lab_a && wPumpA) : ((simState.mega1.pump_tr_a && wPumpA) || (simState.mega1.relay_paralel_a_closed && wParA));
        const pB = isMega2 ? (simState.mega2.pump_tr_lab_b && wPumpB) : ((simState.mega1.pump_tr_b && wPumpB) || (simState.mega1.relay_paralel_b_closed && wParB));
        const pSub = isMega2 ? (!simState.mega2.error_active) : !!(simState.mega1.pump_sub && wPumpSub);
        const pErr = !!activeNode.error_active;
        const pOvr = isMega2 ? !!simState.mega2.pressure_switch : (simState.mega1.override_state !== "NORMAL");
        const bzOn = !!(activeNode.error_active && !activeNode.alarm_ack && activeNode.buzzer_enabled);

        const btnSvgW = part.w || 295;
        const btnSvgH = part.h || 162;
        const btnVectorBgSvg = `
          <svg viewBox="0 0 ${btnSvgW} ${btnSvgH}" width="${btnSvgW}" height="${btnSvgH}" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0;">
            <rect x="1" y="1" width="${btnSvgW - 2}" height="${btnSvgH - 2}" rx="10" fill="#090d16" stroke="#334155" stroke-width="1.5"/>
            <rect x="8" y="6" width="${btnSvgW - 16}" height="18" rx="3" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>
            <text x="14" y="18" fill="#67e8f9" font-family="monospace" font-weight="bold" font-size="8.5">OPERATOR STATION (A0-A4)</text>
            <text x="${btnSvgW - 14}" y="18" text-anchor="end" fill="#34d399" font-family="monospace" font-weight="bold" font-size="8">${activeNode.mode}</text>
            ${[
              { lbl: "OLED", pin: "A0", col: "#3b82f6" },
              { lbl: "MODE", pin: "A1", col: "#f59e0b" },
              { lbl: isMega2 ? "LAB A" : "PUMP A", pin: isMega2 ? "A3" : "A2", col: "#10b981" },
              { lbl: isMega2 ? "LAB B" : "PUMP B", pin: isMega2 ? "A2" : "A3", col: "#10b981" },
              { lbl: "SUB", pin: "A4", col: "#06b6d4" }
            ].map((b, i) => {
              const bx = 10 + i * 56;
              return `
                <rect x="${bx}" y="30" width="51" height="54" rx="5" fill="#0f172a" stroke="${b.col}" stroke-width="1"/>
                <circle cx="${bx + 25.5}" cy="44" r="7.5" fill="${b.col}" stroke="#e2e8f0" stroke-width="1.2"/>
                <text x="${bx + 25.5}" y="64" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-weight="bold" font-size="7.2">${b.lbl}</text>
                <text x="${bx + 25.5}" y="75" text-anchor="middle" fill="${b.col}" font-family="monospace" font-size="6.4">Pin ${b.pin}</text>
              `;
            }).join("")}
            <rect x="10" y="92" width="${btnSvgW - 20}" height="60" rx="5" fill="#050811" stroke="#1e293b" stroke-width="1"/>
            <text x="16" y="104" fill="#94a3b8" font-family="monospace" font-size="6.8">PILOT ANNUNCIATOR LEDS &amp; ALARM HORN (PIN 47)</text>
            ${[
              { lbl: isMega2 ? "LA(A9)" : "TRA(33)", on: pA, col: "#34d399" },
              { lbl: isMega2 ? "LB(A7)" : "TRB(34)", on: pB, col: "#34d399" },
              { lbl: isMega2 ? "OK(A4)" : "SUB(32)", on: pSub, col: "#22d3ee" },
              { lbl: isMega2 ? "ERR(A5)" : "ERR(38)", on: pErr, col: "#f43f5e" },
              { lbl: isMega2 ? "PRS(5)" : "OVR(48)", on: pOvr, col: "#c084fc" },
              { lbl: "BZR(47)", on: bzOn, col: "#f59e0b" }
            ].map((l, i) => {
              const lx = 15 + i * 44.5;
              return `
                <rect x="${lx}" y="110" width="40" height="36" rx="3" fill="#0f172a" stroke="#1e293b" stroke-width="0.8"/>
                <circle cx="${lx + 20}" cy="122" r="5.5" fill="${l.on ? l.col : '#1e293b'}" stroke="${l.on ? '#ffffff' : '#475569'}" stroke-width="1"/>
                <text x="${lx + 20}" y="139" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="6.0">${l.lbl}</text>
              `;
            }).join("")}
          </svg>
        `;
        return `
          <div class="relative pt-5 px-2.5 pb-2 flex flex-col justify-between h-full text-[10px] mono bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 rounded-xl">
            ${btnVectorBgSvg}
            <div class="flex items-center justify-between border-b border-slate-800 pb-1 gap-1">
              <span class="font-bold text-cyan-300 truncate">🎛️ Operator Station (A0–A4)</span>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onmousedown="event.stopPropagation(); window.openSubAssemblyView(${simideJsArg(part.id)})" onclick="event.stopPropagation()" class="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[8px] font-bold cursor-pointer" title="Open Sub-Assembly Detailed Internal Schematic">Sub-Sheet ↗</button>
                <span id="activeModePill" data-simide-role="activeModePill" class="px-1.5 py-0.5 rounded font-bold text-[9px] ${activeNode.mode === 'AUTO' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}">${activeNode.mode}</span>
              </div>
            </div>

            <!-- 5 Physical Tactile Pushbuttons Directly Inside Canvas -->
            <div class="grid grid-cols-5 gap-1 my-1 text-center">
              <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('oled')" onclick="event.stopPropagation()" class="bg-slate-900 hover:bg-slate-800 active:scale-95 border ${btnGndOk && isRoleConnected('btn_oled') ? 'border-blue-500/50' : 'border-rose-500/50 opacity-60'} rounded-lg py-1.5 px-0.5 flex flex-col items-center transition cursor-pointer" title="Click: Cycle OLED Page / Acknowledge Alarm (Pin A0)">
                <span class="w-4 h-4 rounded-full bg-gradient-to-b from-blue-400 to-blue-600 border-2 border-slate-300 shadow shadow-blue-500/50 mb-0.5"></span>
                <span class="text-[9px] font-bold text-slate-100">OLED</span>
                <span class="text-[8px] text-blue-300">Pin A0</span>
              </button>
              <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('mode')" onclick="event.stopPropagation()" class="bg-slate-900 hover:bg-slate-800 active:scale-95 border ${btnGndOk && isRoleConnected('btn_mode') ? 'border-amber-500/50' : 'border-rose-500/50 opacity-60'} rounded-lg py-1.5 px-0.5 flex flex-col items-center transition cursor-pointer" title="Click: Toggle AUTO / MANUAL Mode (Pin A1)">
                <span class="w-4 h-4 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-slate-300 shadow shadow-amber-400/50 mb-0.5"></span>
                <span class="text-[9px] font-bold text-slate-100">MODE</span>
                <span class="text-[8px] text-amber-300">Pin A1</span>
              </button>
              <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('pump_a')" onclick="event.stopPropagation()" class="bg-slate-900 hover:bg-slate-800 active:scale-95 border ${btnGndOk && isRoleConnected('btn_tra') ? 'border-emerald-500/50' : 'border-rose-500/50 opacity-60'} rounded-lg py-1.5 px-0.5 flex flex-col items-center transition cursor-pointer" title="Click: Manual Transfer Pump A Start/Stop">
                <span class="w-4 h-4 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-slate-300 shadow shadow-emerald-500/50 mb-0.5"></span>
                <span class="text-[9px] font-bold text-slate-100">${isMega2 ? 'LAB A' : 'PUMP A'}</span>
                <span class="text-[8px] text-emerald-300">${isMega2 ? 'Pin A3' : 'Pin A2'}</span>
              </button>
              <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('pump_b')" onclick="event.stopPropagation()" class="bg-slate-900 hover:bg-slate-800 active:scale-95 border ${btnGndOk && isRoleConnected('btn_trb') ? 'border-emerald-500/50' : 'border-rose-500/50 opacity-60'} rounded-lg py-1.5 px-0.5 flex flex-col items-center transition cursor-pointer" title="Click: Manual Transfer Pump B Start/Stop">
                <span class="w-4 h-4 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-slate-300 shadow shadow-emerald-500/50 mb-0.5"></span>
                <span class="text-[9px] font-bold text-slate-100">${isMega2 ? 'LAB B' : 'PUMP B'}</span>
                <span class="text-[8px] text-emerald-300">${isMega2 ? 'Pin A2' : 'Pin A3'}</span>
              </button>
              <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('pump_sub')" onclick="event.stopPropagation()" class="bg-slate-900 hover:bg-slate-800 active:scale-95 border ${btnGndOk && isRoleConnected('btn_sub') ? 'border-cyan-500/50' : 'border-rose-500/50 opacity-60'} rounded-lg py-1.5 px-0.5 flex flex-col items-center transition cursor-pointer" title="Click: Manual Submersible Pump Start/Stop (Pin A4)">
                <span class="w-4 h-4 rounded-full bg-gradient-to-b from-cyan-300 to-cyan-500 border-2 border-slate-300 shadow shadow-cyan-400/50 mb-0.5"></span>
                <span class="text-[9px] font-bold text-slate-100">SUB</span>
                <span class="text-[8px] text-cyan-300">Pin A4</span>
              </button>
            </div>

            <!-- Physical LED Indicators & Piezo Buzzer Bank Inside Canvas -->
            <div class="bg-slate-950/95 border border-slate-800 rounded-lg p-1.5">
              <div class="flex items-center justify-between text-[9px] text-slate-400 mb-1">
                <span>Pilot Annunciator LEDs &amp; Alarm Horn (Pin 47)</span>
                <span id="lblBuzzerState" data-simide-role="lblBuzzerState" class="font-bold ${bzOn ? 'text-rose-400 animate-pulse' : 'text-slate-500'}">${bzOn ? '🔊 ALARM!' : '🔇 OFF'}</span>
              </div>
              <div class="grid grid-cols-6 gap-1 text-center items-center">
                <div class="bg-slate-900 rounded py-1 flex flex-col items-center">
                  <span class="w-3.5 h-3.5 rounded-full border ${pA ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_10px_#34d399]' : 'bg-emerald-950 border-emerald-800/60'}"></span>
                  <span class="text-[8px] mt-0.5 text-slate-300">${isMega2 ? 'LA(A9)' : 'TRA(33)'}</span>
                </div>
                <div class="bg-slate-900 rounded py-1 flex flex-col items-center">
                  <span class="w-3.5 h-3.5 rounded-full border ${pB ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_10px_#34d399]' : 'bg-emerald-950 border-emerald-800/60'}"></span>
                  <span class="text-[8px] mt-0.5 text-slate-300">${isMega2 ? 'LB(A7)' : 'TRB(34)'}</span>
                </div>
                <div class="bg-slate-900 rounded py-1 flex flex-col items-center">
                  <span class="w-3.5 h-3.5 rounded-full border ${pSub ? 'bg-cyan-400 border-cyan-200 shadow-[0_0_10px_#22d3ee]' : 'bg-cyan-950 border-cyan-800/60'}"></span>
                  <span class="text-[8px] mt-0.5 text-slate-300">${isMega2 ? 'OK(A4)' : 'SUB(32)'}</span>
                </div>
                <div class="bg-slate-900 rounded py-1 flex flex-col items-center">
                  <span class="w-3.5 h-3.5 rounded-full border ${pErr ? 'bg-rose-500 border-rose-200 shadow-[0_0_12px_#f43f5e] animate-pulse' : 'bg-rose-950 border-rose-800/60'}"></span>
                  <span class="text-[8px] mt-0.5 text-slate-300">${isMega2 ? 'ERR(A5)' : 'ERR(38)'}</span>
                </div>
                <div class="bg-slate-900 rounded py-1 flex flex-col items-center">
                  <span class="w-3.5 h-3.5 rounded-full border ${pOvr ? 'bg-purple-400 border-purple-200 shadow-[0_0_10px_#c084fc]' : 'bg-purple-950 border-purple-800/60'}"></span>
                  <span class="text-[8px] mt-0.5 text-slate-300">${isMega2 ? 'PRS(5)' : 'OVR(48)'}</span>
                </div>
                <div class="bg-slate-900 rounded py-1 flex flex-col items-center">
                  <span class="w-3.5 h-3.5 rounded-full border-2 ${bzOn ? 'bg-amber-400 border-rose-400 shadow-[0_0_12px_#f59e0b] animate-bounce' : 'bg-slate-800 border-slate-600'} flex items-center justify-center text-[7px]">●</span>
                  <span class="text-[8px] mt-0.5 text-slate-300">BZR(47)</span>
                </div>
              </div>
            </div>
          </div>
        `;
      } } },

      { order: 12, key: "dc-power-adapter", family: "power",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const adapterOutOk = isRoleConnected("pwr_adapter_vcc") && isRoleConnected("pwr_adapter_gnd");
        const vOutStr = part.attrs?.dcOut || "12.0V";
        const pw = part.w || 205;
        const ph = part.h || 115;
        return `
          <div style="width:100%; height:100%; position:relative; user-select:none;">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}" width="${pw}" height="${ph}" style="width:100%;height:100%;display:block;overflow:hidden;border-radius:12px;" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
              <!-- Outer Industrial PSU Card Frame -->
              <rect x="1" y="1" width="${pw - 2}" height="${ph - 2}" rx="10" fill="#111827" stroke="#f59e0b" stroke-width="1.3"/>
              <!-- Header Bar & Status Pill -->
              <text x="10" y="17" fill="#fcd34d" font-family="monospace" font-weight="bold" font-size="8.6">DC Adaptor (&gt;5V Supply)</text>
              <rect x="${pw - 56}" y="6.5" width="46" height="14" rx="3" fill="${adapterOutOk ? '#064e3b' : '#4c0519'}" stroke="${adapterOutOk ? '#10b981' : '#f43f5e'}" stroke-width="0.7"/>
              <text x="${pw - 33}" y="15.8" text-anchor="middle" fill="${adapterOutOk ? '#6ee7b7' : '#fda4af'}" font-family="monospace" font-weight="bold" font-size="7.2">${adapterOutOk ? vOutStr + ' ON' : 'OPEN'}</text>
              <line x1="8" y1="24" x2="${pw - 8}" y2="24" stroke="#1e293b" stroke-width="1"/>

              <!-- Inner SMPS Diagram Box -->
              <rect x="8" y="28" width="${pw - 16}" height="64" rx="4" fill="#090d16" stroke="#1e293b" stroke-width="1"/>
              <!-- AC Input Terminal Block (Left) -->
              <rect x="14" y="35" width="30" height="50" rx="2.5" fill="#1e293b" stroke="#475569" stroke-width="1"/>
              <circle cx="23" cy="46" r="3.2" fill="#94a3b8"/><text x="33" y="48.2" fill="#cbd5e1" font-size="6.0" font-family="monospace" font-weight="bold">L</text>
              <circle cx="23" cy="60" r="3.2" fill="#94a3b8"/><text x="33" y="62.2" fill="#cbd5e1" font-size="6.0" font-family="monospace" font-weight="bold">N</text>
              <circle cx="23" cy="74" r="3.2" fill="#eab308"/><text x="32" y="76.2" fill="#fde047" font-size="5.6" font-family="monospace" font-weight="bold">PE</text>

              <!-- SMPS Transformer & Rectifier Block (Center) -->
              <rect x="52" y="34" width="96" height="52" rx="3.5" fill="#1e293b" stroke="#334155" stroke-width="1"/>
              <text x="100" y="48" text-anchor="middle" fill="#f8fafc" font-size="6.8" font-family="monospace" font-weight="bold">SMPS 220VAC-&gt;12VDC</text>
              <text x="100" y="62" text-anchor="middle" fill="#fbbf24" font-size="7.2" font-family="monospace" font-weight="bold">OUT: +12.0V 5.0A</text>
              <text x="100" y="76" text-anchor="middle" fill="#94a3b8" font-size="5.8" font-family="monospace">AC/DC Switching PSU</text>

              <!-- Output Status LED & DC Rails (Right) -->
              <circle cx="161" cy="51" r="4.5" fill="${adapterOutOk ? '#22c55e' : '#334155'}" stroke="#86efac" stroke-width="0.9"/>
              <text x="161" y="64" text-anchor="middle" fill="#cbd5e1" font-size="5.6" font-family="monospace">12V OK</text>
              <rect x="178" y="36" width="13" height="14" rx="2" fill="#f97316"/>
              <text x="184.5" y="45.5" text-anchor="middle" fill="#090d16" font-size="7.5" font-family="monospace" font-weight="bold">+</text>
              <rect x="178" y="68" width="13" height="14" rx="2" fill="#475569"/>
              <text x="184.5" y="77.5" text-anchor="middle" fill="#f8fafc" font-size="7.5" font-family="monospace" font-weight="bold">-</text>

              <!-- Footer Specs Line -->
              <text x="10" y="${ph - 7.5}" fill="#e2e8f0" font-family="monospace" font-weight="bold" font-size="7.6">In: 220VAC</text>
              <text x="${pw - 10}" y="${ph - 7.5}" text-anchor="end" fill="#fcd34d" font-family="monospace" font-weight="bold" font-size="7.6">Out: +12.0V DC (&gt;5V)</text>
            </svg>
          </div>
        `;
      } } },

      { order: 13, key: "buck-converter", family: "power",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const is3v3 = (part.id === "buck_3v3");
        const vinOk = is3v3
          ? (isRoleConnected("buck_3v3_vin") && isRoleConnected("buck_3v3_vin_gnd"))
          : (isRoleConnected("pwr_adapter_vcc") && isRoleConnected("pwr_adapter_gnd"));
        const voutAttr = part.attrs?.vout || (is3v3 ? "3.3V" : "5.0V");
        return `<div class="w-full h-full flex items-center justify-center overflow-visible select-none pointer-events-none">${renderLm2596BuckPureSvg(vinOk, voutAttr)}</div>`;
      } } },

      { order: 14, key: "lr7843-mosfet", family: "power",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const activeNode = isMega2 ? simState.mega2 : simState.mega1;
        const mosfetOn = (part.id === "mosfet_fan")
          ? !!(activeNode.esp32_fan_on && isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in"))
          : (part.attrs?.active === "1");
        return `<div class="w-full h-full flex items-center justify-center overflow-visible select-none pointer-events-none">${renderLr7843MosfetPureSvg(mosfetOn)}</div>`;
      } } },

      { order: 15, key: "dc-cooling-fan", family: "actuator",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const activeNode = isMega2 ? simState.mega2 : simState.mega1;
        const fanOn = (part.id === "fan_esp32")
          ? !!(activeNode.esp32_fan_on && isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in") && isRoleConnected("mosfet_vplus_12v") && isRoleConnected("mosfet_gnd_12v") && isRoleConnected("esp_fan_vcc") && isRoleConnected("esp_fan_load"))
          : (part.attrs?.running === "1");
        return `<div class="w-full h-full flex items-center justify-center overflow-visible select-none pointer-events-none">${renderDcCoolingFanPureSvg(fanOn, "ESP32-C3 FAN")}</div>`;
      } } },

      { order: 16, key: "level-shifter", family: "interface",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        return `<div class="w-full h-full flex items-center justify-center overflow-visible select-none pointer-events-none">${renderLogicLevelShifterPureSvg()}</div>`;
      } } },

      { order: 17, key: "rs485-transceiver", family: "interface",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const rsPwrOk = isRoleConnected("rs485_vcc") && isRoleConnected("rs485_gnd");
        const rsBusOk = rsPwrOk && isRoleConnected("rs485_di") && isRoleConnected("rs485_ro") && isRoleConnected("rs485_bus_a") && isRoleConnected("rs485_bus_b");
        return `<div class="w-full h-full flex items-center justify-center overflow-visible select-none pointer-events-none">${renderTtlToRs485PureSvg(rsBusOk)}</div>`;
      } } },

      { order: 19, key: "industrial-contactor", family: "actuator",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        const rfPwrOk = isRoleConnected("relay_fail_vcc") && isRoleConnected("relay_fail_gnd");
        let isOn = part.attrs?.energized === "1";
        if (part.id === "km_pump_a") {
          isOn = !!(isMega2 ? (simState.mega2.pump_tr_lab_a && rpPwrOk && isRoleConnected("pump_a")) : ((simState.mega1.pump_tr_a && rpPwrOk && isRoleConnected("pump_a")) || (simState.mega1.relay_paralel_a_closed && rfPwrOk && isRoleConnected("relay_para"))));
        } else if (part.id === "km_pump_b") {
          isOn = !!(isMega2 ? (simState.mega2.pump_tr_lab_b && rpPwrOk && isRoleConnected("pump_b")) : ((simState.mega1.pump_tr_b && rpPwrOk && isRoleConnected("pump_b")) || (simState.mega1.relay_paralel_b_closed && rfPwrOk && isRoleConnected("relay_parb"))));
        } else if (part.id === "km_pump_sub") {
          isOn = !!(simState.mega1.pump_sub && rpPwrOk && isRoleConnected("pump_sub"));
        }
        const isTrip = part.attrs?.trip === "1";
        return `
          <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono">
            <div class="flex items-center justify-between border-b border-slate-800 pb-1">
              <span class="font-bold text-amber-300">${simideH(part.label || '3-Phase AC Contactor')}</span>
              <span class="px-1.5 py-0.5 rounded font-bold ${isTrip ? 'bg-rose-500/25 text-rose-300' : (isOn ? 'bg-emerald-500/25 text-emerald-300' : 'bg-slate-800 text-slate-400')}">${isTrip ? 'TRIP OVERLOAD' : (isOn ? 'COIL ON (CLOSED)' : 'COIL OFF (OPEN)')}</span>
            </div>
            <div class="grid grid-cols-3 gap-1 text-center my-1 bg-slate-950/90 border border-slate-800 rounded p-1.5">
              <div><div class="text-[9px] text-slate-400">L1-T1</div><div class="${isOn && !isTrip ? 'text-emerald-300 font-bold' : 'text-slate-500'}">${isOn && !isTrip ? '┃ CLOSED' : '╱ OPEN'}</div></div>
              <div><div class="text-[9px] text-slate-400">L2-T2</div><div class="${isOn && !isTrip ? 'text-emerald-300 font-bold' : 'text-slate-500'}">${isOn && !isTrip ? '┃ CLOSED' : '╱ OPEN'}</div></div>
              <div><div class="text-[9px] text-slate-400">L3-T3</div><div class="${isOn && !isTrip ? 'text-emerald-300 font-bold' : 'text-slate-500'}">${isOn && !isTrip ? '┃ CLOSED' : '╱ OPEN'}</div></div>
            </div>
            <div class="flex justify-between text-[9px] text-slate-400">
              <span>Aux NO (13-14): <strong class="${isOn ? 'text-cyan-300' : 'text-slate-500'}">${isOn ? 'CLOSED' : 'OPEN'}</strong></span>
              <span>Aux NC (21-22): <strong class="${!isOn ? 'text-amber-300' : 'text-slate-500'}">${!isOn ? 'CLOSED' : 'OPEN'}</strong></span>
            </div>
          </div>
        `;
      } } },

      { order: 20, key: "dc-dc-stepdown-catalog", family: "power",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const vin = parseFloat(part.attrs?.vin || "24.0").toFixed(1);
        const vout = parseFloat(part.attrs?.vout || "5.0").toFixed(2);
        const en = part.attrs?.enabled !== "0";
        return `
          <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono">
            <div class="flex items-center justify-between border-b border-slate-800 pb-1">
              <span class="font-bold text-cyan-300">🔋 ${simideH(part.label || 'DC-DC Buck Step-Down')}</span>
              <span class="px-1 rounded ${en ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}">${en ? 'REGULATED' : 'DROP/FAULT'}</span>
            </div>
            <div class="flex items-center justify-around bg-slate-950 border border-slate-800 rounded-lg py-1.5 px-2 my-1">
              <div class="text-center"><div class="text-[9px] text-slate-400">VIN</div><div class="text-xs font-bold text-amber-300">${vin}V</div></div>
              <div class="text-slate-500 font-bold">➔</div>
              <div class="text-center bg-rose-950/60 border border-rose-500/40 rounded px-2 py-0.5"><div class="text-[8px] text-rose-300">7-SEG VOUT</div><div class="text-xs font-bold text-rose-400">${en ? vout : '0.00'}V</div></div>
            </div>
            <div class="text-[9px] text-cyan-400 text-center">Click to trim Vout (${vout}V)</div>
          </div>
        `;
      } } },

      { order: 21, key: "level-shifter-catalog", family: "interface",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const hv = part.attrs?.hv || "5.0";
        const lv = part.attrs?.lv || "3.3";
        return `
          <div class="p-2.5 flex flex-col justify-between h-full text-[10px] mono">
            <div class="flex items-center justify-between border-b border-slate-800 pb-1">
              <span class="font-bold text-purple-300">🔀 ${simideH(part.label || 'Logic Level Shifter 4-Ch')}</span>
              <span class="px-1 rounded bg-purple-500/20 text-purple-300">BSS138</span>
            </div>
            <div class="grid grid-cols-2 gap-1 bg-slate-950 border border-slate-800 rounded p-1.5 my-1 text-[9px]">
              <div class="text-amber-300">HV Side: <strong>${hv}V TTL</strong> (HV1..4)</div>
              <div class="text-cyan-300 text-right">LV Side: <strong>${lv}V CMOS</strong> (LV1..4)</div>
              <div class="col-span-2 text-center text-emerald-300">CH1..CH4 Bi-Directional Active ⇄</div>
            </div>
            <div class="text-[9px] text-slate-400 text-center">Bi-Directional 5V TTL ⇄ 3.3V CMOS Bus Isolation</div>
          </div>
        `;
      } } },

      { order: 22, key: "mcc-load-panel", family: "panel",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const rot = ((Number(part.rotate ?? part.attrs?.rotate) || 0) % 360 + 360) % 360;
        const isRot90 = (rot === 90 || rot === 270);
        const svgW = isRot90 ? (part.h || 604) : (part.w || 604);
        const svgH = isRot90 ? (part.w || 104) : (part.h || 104);
        const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        const m1 = simState.mega1;
        const k1On = !!(rpPwrOk && m1.pump_tr_a && isRoleConnected("pump_a"));
        const k2On = !!(rpPwrOk && m1.pump_tr_b && isRoleConnected("pump_b"));
        const k3On = !!(rpPwrOk && m1.pump_sub && isRoleConnected("pump_sub"));
        const k4Trip = !!(rpPwrOk && m1.relay_seri_open && isRoleConnected("relay_seri"));
        const k5On = !!(rpPwrOk && m1.relay_paralel_a_closed && isRoleConnected("relay_para"));
        const k6On = !!(rpPwrOk && m1.relay_paralel_b_closed && isRoleConnected("relay_parb"));
        const k7On = !!(rpPwrOk && m1.fan_on && isRoleConnected("fan_mega"));
        const radLoopOk = !k4Trip && isRoleConnected("contact_com4_rad") && isRoleConnected("contact_nc4_rad");
        const km1Run = k1On || k5On;
        const km2Run = k2On || k6On;

        const bays = [
          { ch: 1, title: "KM1:TRA", sub: "Contactor A", state: km1Run ? (k5On ? "BYP ON" : "RUN") : "OFF", col: km1Run ? "#34d399" : "#64748b", pA: 28, pB: 50, lblA: "NO1", lblB: "COM1" },
          { ch: 2, title: "KM2:TRB", sub: "Contactor B", state: km2Run ? (k6On ? "BYP ON" : "RUN") : "OFF", col: km2Run ? "#34d399" : "#64748b", pA: 100, pB: 122, lblA: "NO2", lblB: "COM2" },
          { ch: 3, title: "KM3:SUB", sub: "Satelite 2.2kW", state: k3On ? "RUN" : "OFF", col: k3On ? "#38bdf8" : "#64748b", pA: 172, pB: 194, lblA: "NO3", lblB: "COM3" },
          { ch: 4, title: "RADAR SERI", sub: "NC4 Interlock", state: radLoopOk ? "CLOSED" : "CUT OPEN", col: radLoopOk ? "#a855f7" : "#fb7185", pA: 266, pB: 288, lblA: "COM4", lblB: "NC4" },
          { ch: 5, title: "BYPASS A", sub: "NO5 // KM1", state: k5On ? "ACTIVE" : "STANDBY", col: k5On ? "#22d3ee" : "#64748b", pA: 316, pB: 338, lblA: "NO5", lblB: "COM5" },
          { ch: 6, title: "BYPASS B", sub: "NO6 // KM2", state: k6On ? "ACTIVE" : "STANDBY", col: k6On ? "#22d3ee" : "#64748b", pA: 388, pB: 410, lblA: "NO6", lblB: "COM6" },
          { ch: 7, title: "PANEL FAN", sub: `12VDC (${(m1.box_temp || 31).toFixed(1)}°C)`, state: k7On ? "FAN ON" : "OFF", col: k7On ? "#38bdf8" : "#64748b", pA: 460, pB: 482, lblA: "NO7", lblB: "COM7" },
          { ch: 8, title: "CH8:AUX", sub: "Spare Dry Contact", state: "OPEN", col: "#475569", pA: 532, pB: 554, lblA: "NO8", lblB: "COM8" }
        ];

        return `
          <div style="width:100%; height:100%; position:relative; user-select:none;">
            <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="display:block; border-radius:10px; overflow:hidden;">
              <rect x="1" y="1" width="${svgW - 2}" height="${svgH - 2}" rx="9" fill="#0b111e" stroke="#475569" stroke-width="2"/>
              <!-- Top Header Strip + Internal Parallel Bypass Bus Lines -->
              <rect x="8" y="6" width="${svgW - 16}" height="17" rx="3" fill="#1e293b" stroke="#334155" stroke-width="1"/>
              <text x="16" y="17.5" fill="#fde047" font-size="8.2" font-family="monospace" font-weight="bold">⚡ MCC CONTACTOR COILS, RADAR SERIES NC LOOP &amp; 12VDC PANEL COOLING FAN</text>
              <text x="${svgW - 16}" y="17.5" text-anchor="end" fill="#38bdf8" font-size="7.5" font-family="monospace" font-weight="bold">INO v22.8 LOAD BUS</text>

              <!-- Internal Parallel Jumper Bus Line connecting BYPASS A (Ch5) -> KM1 (Ch1) and BYPASS B (Ch6) -> KM2 (Ch2) -->
              <path d="M 28 28 L 28 25 L 316 25 L 316 28" fill="none" stroke="#22d3ee" stroke-width="1.2" stroke-dasharray="3 2" opacity="0.8"/>
              <path d="M 100 28 L 100 26.5 L 388 26.5 L 388 28" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="3 2" opacity="0.8"/>

              ${bays.map((b, i) => {
                const sx = 14 + i * 72;
                const active = b.state === "RUN" || b.state === "BYP ON" || b.state === "ACTIVE" || b.state === "FAN ON" || b.state === "CLOSED";
                return `
                  <g>
                    <rect x="${sx + 3}" y="28" width="66" height="54" rx="4" fill="#111827" stroke="${b.col}" stroke-width="${active ? '1.6' : '1'}"/>
                    <text x="${sx + 36}" y="40" text-anchor="middle" fill="#f8fafc" font-size="7.2" font-family="monospace" font-weight="bold">${b.title}</text>
                    <text x="${sx + 36}" y="50" text-anchor="middle" fill="#94a3b8" font-size="5.8" font-family="monospace">${b.sub}</text>
                    <rect x="${sx + 8}" y="55" width="56" height="14" rx="2.5" fill="rgba(2,6,23,0.85)" stroke="${b.col}" stroke-width="0.8"/>
                    <text x="${sx + 36}" y="64.5" text-anchor="middle" fill="${b.col}" font-size="6.8" font-family="monospace" font-weight="bold">${b.state}</text>
                    ${b.ch <= 7 ? `
                      <!-- Bottom Terminal Screws aligned 1:1 with bottom pins pA & pB -->
                      <line x1="${b.pA}" y1="69" x2="${b.pA}" y2="${svgH - 4}" stroke="${b.col}" stroke-width="1.4"/>
                      <line x1="${b.pB}" y1="69" x2="${b.pB}" y2="${svgH - 4}" stroke="#ef4444" stroke-width="1.4"/>
                      <circle cx="${b.pA}" cy="${svgH - 11}" r="4.2" fill="#cbd5e1" stroke="#334155" stroke-width="0.9"/>
                      <circle cx="${b.pB}" cy="${svgH - 11}" r="4.2" fill="#cbd5e1" stroke="#334155" stroke-width="0.9"/>
                    ` : ""}
                  </g>
                `;
              }).join("")}
            </svg>
          </div>
        `;
      } } },

      { order: 23, key: "terminal-block", family: "power",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const rot = ((Number(part.rotate ?? part.attrs?.rotate) || 0) % 360 + 360) % 360;
        const isRot90 = (rot === 90 || rot === 270);
        const svgW = isRot90 ? (part.h || 186) : (part.w || 186);
        const svgH = isRot90 ? (part.w || 196) : (part.h || 196);
        const pins = part.pins || [];
        const busMode = part.attrs?.busMode || "split_5v_gnd";

        // Map pins back to unrotated Left & Right rows by their unrotated Y offset
        const getUnrotY = (p) => (rot === 90 || rot === 180) ? Math.round(svgH - (p.offset || 0)) : Math.round(p.offset || 0);
        const isOrigLeft = (p) => {
          if (rot === 0) return p.side === "left";
          if (rot === 90) return p.side === "top";
          if (rot === 180) return p.side === "right";
          return p.side === "bottom";
        };

        const rowMap = new Map();
        pins.forEach(p => {
          const uy = getUnrotY(p);
          let key = uy;
          for (const k of rowMap.keys()) {
            if (Math.abs(k - uy) <= 3) { key = k; break; }
          }
          if (!rowMap.has(key)) rowMap.set(key, { y: key, left: null, right: null });
          const r = rowMap.get(key);
          if (isOrigLeft(p)) r.left = p;
          else r.right = p;
        });
        const rows = Array.from(rowMap.values()).sort((a, b) => a.y - b.y);
        const v5Rows = rows.filter(r => /^(V5|5V|VCC|\+5V)/i.test((r.left?.name || r.right?.name || "")));
        const gndRows = rows.filter(r => /^(GND|0V)/i.test((r.left?.name || r.right?.name || "")));

        const cx = Math.round(svgW / 2);
        return `
          <div style="width:100%; height:100%; position:relative; user-select:none;">
            <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" style="display:block; border-radius:10px; overflow:hidden;">
              <!-- Phenolic Black Barrier Terminal Housing (matches Terminal.jpg) -->
              <rect x="1" y="1" width="${svgW - 2}" height="${svgH - 2}" rx="8" fill="#0d1117" stroke="#64748b" stroke-width="2"/>
              <!-- Top & Bottom Mounting Flanges with Mounting Screws -->
              <rect x="10" y="4" width="${svgW - 20}" height="15" rx="3" fill="#161f2e" stroke="#334155" stroke-width="1"/>
              <circle cx="${cx}" cy="11.5" r="5" fill="#94a3b8" stroke="#334155" stroke-width="1"/>
              <line x1="${cx - 3}" y1="11.5" x2="${cx + 3}" y2="11.5" stroke="#0f172a" stroke-width="1.3"/>
              <line x1="${cx}" y1="8.5" x2="${cx}" y2="14.5" stroke="#0f172a" stroke-width="1.3"/>
              <text x="16" y="14" fill="#fde047" font-size="6.8" font-family="monospace" font-weight="bold">${part.attrs?.strip || 'TB-5V/GND'}</text>
              <text x="${svgW - 16}" y="14" text-anchor="end" fill="#67e8f9" font-size="6.8" font-family="monospace" font-weight="bold">${rows.length}x2P</text>

              <rect x="10" y="${svgH - 18}" width="${svgW - 20}" height="14" rx="3" fill="#161f2e" stroke="#334155" stroke-width="1"/>
              <circle cx="${cx}" cy="${svgH - 11}" r="4.5" fill="#94a3b8" stroke="#334155" stroke-width="1"/>
              <line x1="${cx - 2.8}" y1="${svgH - 11}" x2="${cx + 2.8}" y2="${svgH - 11}" stroke="#0f172a" stroke-width="1.2"/>
              <line x1="${cx}" y1="${svgH - 13.8}" x2="${cx}" y2="${svgH - 8.2}" stroke="#0f172a" stroke-width="1.2"/>
              <text x="16" y="${svgH - 8.5}" fill="#fda4af" font-size="6.2" font-family="monospace" font-weight="bold">+5V</text>
              <text x="${svgW - 16}" y="${svgH - 8.5}" text-anchor="end" fill="#7dd3fc" font-size="6.2" font-family="monospace" font-weight="bold">GND</text>

              <!-- Center Insulated Barrier Rib -->
              <rect x="${cx - 3}" y="20" width="6" height="${svgH - 39}" fill="#05070b" stroke="#334155" stroke-width="0.8"/>

              <!-- Horizontal Terminal Rows: Left Screw <=== Brass Strip ===> Right Screw -->
              ${rows.map((r) => {
                const ry = r.y;
                const pName = r.left?.name || r.right?.name || "";
                const is5V = /^(V5|5V|VCC|\+5V)/i.test(pName);
                const isGnd = /^(GND|0V)/i.test(pName);
                const barFill = is5V ? "rgba(244,63,94,0.22)" : (isGnd ? "rgba(56,189,248,0.22)" : "rgba(148,163,184,0.18)");
                const barStroke = is5V ? "#f43f5e" : (isGnd ? "#38bdf8" : "#94a3b8");
                return `
                  <g>
                    <!-- Raised Black Barrier Rib Above/Below Row -->
                    <rect x="8" y="${ry - 10.5}" width="${svgW - 16}" height="21" rx="2.5" fill="#111827" stroke="#334155" stroke-width="0.9"/>
                    <!-- Continuous Horizontal Brass Bus Bar Connecting Left Pin <-> Right Pin -->
                    <rect x="14" y="${ry - 6}" width="${svgW - 28}" height="12" rx="2" fill="${barFill}" stroke="${barStroke}" stroke-width="1.1"/>
                    <line x1="28" y1="${ry}" x2="${svgW - 28}" y2="${ry}" stroke="${barStroke}" stroke-width="2" opacity="0.85"/>
                    <!-- Left Screw Terminal Head (Aligned 1:1 with Left Pin) -->
                    <rect x="13" y="${ry - 7.5}" width="15" height="15" rx="2" fill="#cbd5e1" stroke="#334155" stroke-width="0.8"/>
                    <circle cx="20.5" cy="${ry}" r="5.6" fill="#e2e8f0" stroke="#475569" stroke-width="0.9"/>
                    <line x1="17" y1="${ry}" x2="24" y2="${ry}" stroke="#0f172a" stroke-width="1.3"/>
                    <line x1="20.5" y1="${ry - 3.5}" x2="20.5" y2="${ry + 3.5}" stroke="#0f172a" stroke-width="1.3"/>
                    <!-- Right Screw Terminal Head (Aligned 1:1 with Right Pin) -->
                    <rect x="${svgW - 28}" y="${ry - 7.5}" width="15" height="15" rx="2" fill="#cbd5e1" stroke="#334155" stroke-width="0.8"/>
                    <circle cx="${svgW - 20.5}" cy="${ry}" r="5.6" fill="#e2e8f0" stroke="#475569" stroke-width="0.9"/>
                    <line x1="${svgW - 24}" y1="${ry}" x2="${svgW - 17}" y2="${ry}" stroke="#0f172a" stroke-width="1.3"/>
                    <line x1="${svgW - 20.5}" y1="${ry - 3.5}" x2="${svgW - 20.5}" y2="${ry + 3.5}" stroke="#0f172a" stroke-width="1.3"/>
                  </g>
                `;
              }).join("")}

              <!-- Vertical Parallel Jumper Comb Bars (+5V Red Bus & GND Cyan Bus) -->
              ${busMode === "split_5v_gnd" && v5Rows.length >= 2 ? `
                <rect x="${cx - 16}" y="${v5Rows[0].y - 4}" width="32" height="${v5Rows[v5Rows.length - 1].y - v5Rows[0].y + 8}" rx="3" fill="rgba(159,18,57,0.85)" stroke="#fb7185" stroke-width="1.3"/>
                <text x="${cx}" y="${Math.round((v5Rows[0].y + v5Rows[v5Rows.length - 1].y) / 2) + 3}" text-anchor="middle" fill="#ffe4e6" font-size="7" font-family="monospace" font-weight="bold">+5V BUS</text>
              ` : ""}
              ${busMode === "split_5v_gnd" && gndRows.length >= 2 ? `
                <rect x="${cx - 16}" y="${gndRows[0].y - 4}" width="32" height="${gndRows[gndRows.length - 1].y - gndRows[0].y + 8}" rx="3" fill="rgba(12,74,110,0.88)" stroke="#38bdf8" stroke-width="1.3"/>
                <text x="${cx}" y="${Math.round((gndRows[0].y + gndRows[gndRows.length - 1].y) / 2) + 3}" text-anchor="middle" fill="#e0f2fe" font-size="7" font-family="monospace" font-weight="bold">GND BUS</text>
              ` : ""}
              ${busMode === "all_parallel" && rows.length >= 2 ? `
                <rect x="${cx - 16}" y="${rows[0].y - 4}" width="32" height="${rows[rows.length - 1].y - rows[0].y + 8}" rx="3" fill="rgba(180,83,9,0.85)" stroke="#fbbf24" stroke-width="1.3"/>
                <text x="${cx}" y="${Math.round((rows[0].y + rows[rows.length - 1].y) / 2) + 3}" text-anchor="middle" fill="#fef3c7" font-size="7" font-family="monospace" font-weight="bold">COMMON</text>
              ` : ""}
            </svg>
          </div>
        `;
      } } },

      { order: 28, key: "pump-motor", family: "actuator",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const pRole = part.attrs?.pumpRole || "A";
        const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        const rfPwrOk = isRoleConnected("relay_fail_vcc") && isRoleConnected("relay_fail_gnd");
        let isRun = part.attrs?.running === "1";
        if (pRole === "A") isRun = !!(isMega2 ? (simState.mega2.pump_tr_lab_a && rpPwrOk && isRoleConnected("pump_a")) : ((simState.mega1.pump_tr_a && rpPwrOk && isRoleConnected("pump_a")) || (simState.mega1.relay_paralel_a_closed && rfPwrOk && isRoleConnected("relay_para"))));
        else if (pRole === "B") isRun = !!(isMega2 ? (simState.mega2.pump_tr_lab_b && rpPwrOk && isRoleConnected("pump_b")) : ((simState.mega1.pump_tr_b && rpPwrOk && isRoleConnected("pump_b")) || (simState.mega1.relay_paralel_b_closed && rfPwrOk && isRoleConnected("relay_parb"))));
        else if (pRole === "SUB") isRun = !!(simState.mega1.pump_sub && rpPwrOk && isRoleConnected("pump_sub"));
        return `
          <div class="p-2.5 flex items-center justify-between h-full text-[10px] mono bg-slate-950 border ${isRun ? 'border-emerald-500/60' : 'border-slate-800'} rounded-xl gap-2">
            <div class="min-w-0">
              <div class="font-bold text-cyan-300 truncate">${simideH(part.label || part.id)}</div>
              <div class="text-[9px] mt-1 ${isRun ? 'text-emerald-300 font-bold' : 'text-slate-500'}">${isRun ? '[ON] RUNNING (2900 RPM)' : '[OFF] STOPPED (0 RPM)'}</div>
              <div class="text-[8px] text-slate-400">3-Phase Induction Pump</div>
            </div>
            <div class="w-11 h-11 rounded-full bg-slate-900 border-2 ${isRun ? 'border-emerald-400 shadow-[0_0_12px_#34d399]' : 'border-slate-700'} flex items-center justify-center font-bold text-xs ${isRun ? 'text-emerald-300 animate-spin' : 'text-slate-500'} shrink-0">
              M~
            </div>
          </div>
        `;
      } } },
    );
