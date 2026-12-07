import "./03b3_part_visual_builder.js";
import { isInternalSubRoleConnected, simState } from "./02_boards_and_subassembly_presets.js";
import { isActualPartPinMode, isRoleConnected, simideH } from "./03_canvas_svg_and_wiring.js";
import { ESP32_C3_SUPERMINI_PURE_SVG, getUnrotatedPartDimensions, renderOfflineAjSr04mSvg, renderOfflineUltrasonicSvg, renderWokwiElementScaled } from "./03b_canvas_part_renderers.js";
import { renderOfflineBoardSvg, renderOfflineBuzzerSvg, renderOfflineLedSvg, renderOfflinePushbuttonSvg, renderOfflineResistorSvg, renderOfflineSlideSwitchSvg } from "./03b2_board_svgs_and_iec_symbols.js";
import { SIMIDE_PART_RENDERERS } from "./03b3_part_visual_builder.js";
// SimIDE Studio v3.0 — Module 03b5: part renderers: MCU boards, sensors, inputs, display, outputs, passives
// Part renderer table (P144 MOD-5): each entry was one `if (...) { ... }` branch of buildPartVisualInner; the branch body is
// unchanged. Entries run in `order` (the original branch order); a render that returns undefined falls through like before.
    SIMIDE_PART_RENDERERS.push(

      { order: 3, key: "ultrasonic", family: "sensor",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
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

        const isAjModel = (part.type === "simide-aj-sr04m" || part.attrs?.sensorModel === "AJ-SR04M");
        const dims = getUnrotatedPartDimensions(part);
        const fallbackUsSvg = isAjModel ? renderOfflineAjSr04mSvg(isErr, isActiveSensor, lvl, dist, part.id) : renderOfflineUltrasonicSvg(isErr, isActiveSensor);
        return `
          <div class="flex flex-col items-center justify-between h-full p-2">
            <div class="w-full flex items-center justify-between text-[10px] mono mb-0.5">
              <span class="font-bold ${isErr ? 'text-rose-400' : 'text-cyan-300'}">${simideH(part.id.toUpperCase())} <span class="text-[8.5px] text-amber-300 font-normal">${isAjModel ? "(AJ-SR04M)" : "(HC-SR04)"}</span></span>
              <span class="px-1.5 py-0.2 rounded ${isErr ? 'bg-rose-500/20 text-rose-300' : (isActiveSensor ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400')}">
                ${isErr ? 'ERR (TIMEOUT)' : (isActiveSensor ? 'ACTIVE' : 'STANDBY')}
              </span>
            </div>
            <div class="my-auto flex items-center justify-center pointer-events-none">
              ${isAjModel ? fallbackUsSvg : renderWokwiElementScaled("wokwi-hc-sr04", "", Math.max(120, dims.w - 20), Math.max(58, dims.h - 48), { fitMode: "contain", fallbackSvg: fallbackUsSvg })}
            </div>
            <div class="mt-0.5 text-center leading-tight">
              <div class="text-[11px] font-bold mono ${isErr ? 'text-rose-400' : 'text-white'}">Level: ${lvl.toFixed(1)} cm</div>
              <div class="text-[8.5px] mono text-slate-400">Dist: ${dist.toFixed(1)} cm · Click to trim</div>
            </div>
          </div>
        `;
      } } },

      { order: 4, key: "arduino-pico-board", family: "mcu",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const wrapCls = isActualPartPinMode()
          ? "w-full h-full p-0 flex items-center justify-center overflow-visible select-none pointer-events-none"
          : "w-full h-full p-2.5 flex items-center justify-center bg-slate-950/90 rounded-xl overflow-hidden select-none pointer-events-none";
        return `
          <div class="${wrapCls}">
            ${renderOfflineBoardSvg(part.type, activeNode, part)}
          </div>
        `;
      } } },

      { order: 5, key: "slide-switch", family: "input",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        let isOn = false;
        if (part.id === "sw_flow_a") isOn = !!(isMega2 ? simState.mega2.flow_tr_lab_a : simState.mega1.flow_a);
        else if (part.id === "sw_flow_b") isOn = !!(isMega2 ? simState.mega2.flow_tr_lab_b : simState.mega1.flow_b);
        else if (part.id === "sw_flow_c") isOn = !!simState.mega1.flow_c;
        else if (part.id === "sw_toren_radar") isOn = !!simState.mega1.toren_kosong;
        else if (part.id === "sw_press") isOn = !!simState.mega2.pressure_switch;
        else isOn = part.attrs?.value === "1";

        return `
          <div class="flex items-center justify-between h-full px-2.5 py-1.5 gap-2">
            <div class="flex flex-col">
              <span class="text-[11px] font-bold text-white leading-tight">${simideH(part.label || part.id)}</span>
              <span class="text-[10px] mono ${isOn ? 'text-emerald-300 font-bold' : 'text-slate-400'}">
                ${part.id === "sw_toren_radar" ? (isOn ? "🔴 TANK LOW (Demand ON)" : "[ON] TANK FULL (Idle)") : (isOn ? "[ON] CLOSED (ACTIVE)" : "[OFF] OPEN (IDLE)")}
              </span>
              <span class="text-[9px] text-cyan-400">Click switch to toggle</span>
            </div>
            <div class="pointer-events-none shrink-0 flex items-center justify-center">
              ${renderWokwiElementScaled("wokwi-slide-switch", `value="${isOn ? '1' : '0'}"`, 54, 34, { fitMode: "contain", fallbackSvg: renderOfflineSlideSwitchSvg(isOn) })}
            </div>
          </div>
        `;
      } } },

      { order: 10, key: "rtc-ds1307", family: "sensor",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const rtcOk = (isRoleConnected("rtc_vcc") && isRoleConnected("rtc_gnd") && isRoleConnected("rtc_sda") && isRoleConnected("rtc_scl")) ||
                      (isRoleConnected("i2c_vcc") && isRoleConnected("i2c_gnd") && isRoleConnected("i2c_sda") && isRoleConnected("i2c_scl"));
        const dims = getUnrotatedPartDimensions(part);
        return `
          <div class="pt-3 px-2 pb-1.5 flex flex-col justify-between h-full text-[10px] mono bg-[#092247] border border-blue-700/60 rounded-xl shadow-inner">
            <div class="flex items-center justify-between border-b border-blue-800/70 pb-1">
              <span class="font-bold text-amber-300 truncate">RTC DS1307/DS3231</span>
              <span class="px-1.5 py-0.5 rounded text-[8.5px] font-bold ${rtcOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/25 text-rose-300'}">${rtcOk ? '0x68 OK' : 'FAULT'}</span>
            </div>
            <div class="my-auto flex items-center justify-center pointer-events-none">
              ${renderWokwiElementScaled("wokwi-ds1307", "", Math.max(90, dims.w - 20), Math.max(76, dims.h - 52), { fitMode: "contain" })}
            </div>
            <div class="bg-slate-950/90 border border-blue-900/60 rounded px-2 py-0.5 flex items-center justify-between text-[8.5px]">
              <span>Temp: <strong class="text-amber-300">${activeNode.box_temp.toFixed(1)}°C</strong></span>
              <span>Fan: <strong class="${activeNode.fan_on ? 'text-emerald-300' : 'text-slate-400'}">${activeNode.fan_on ? 'ON' : 'OFF'}</strong></span>
            </div>
          </div>
        `;
      } } },

      { order: 11, key: "oled-ssd1306", family: "display",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const oledOk = (isRoleConnected("oled_vcc") && isRoleConnected("oled_gnd") && isRoleConnected("oled_sda") && isRoleConnected("oled_scl")) ||
                       (isRoleConnected("i2c_vcc") && isRoleConnected("i2c_gnd") && isRoleConnected("i2c_sda") && isRoleConnected("i2c_scl"));
        const maxPages = isMega2 ? 2 : 3;
        const curPage = (activeNode.oled_page % maxPages) + 1;
        return `
          <div class="pt-3.5 px-2 pb-1.5 flex flex-col justify-between h-full text-[10px] mono bg-[#071936] border border-indigo-500/50 rounded-xl shadow-lg">
            <div class="flex items-center justify-between border-b border-indigo-900/80 pb-1">
              <div class="flex items-center gap-1">
                <span class="w-2 h-2 rounded-full ${oledOk ? 'bg-cyan-400 shadow-[0_0_6px_#22d3ee]' : 'bg-rose-500'}"></span>
                <span class="font-bold text-cyan-200">SSD1306 / SH1106 OLED (0x3C)</span>
              </div>
              <div class="flex items-center gap-1">
                <span id="oledPageBadge" data-simide-role="oledPageBadge" class="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold text-[9px]">Page ${curPage}/${maxPages}</span>
                <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('oled')" onclick="event.stopPropagation()" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 text-[9px] font-bold cursor-pointer" title="Cycle OLED Display Page (Pin A0)">⟳ Page</button>
              </div>
            </div>

            <!-- Official <wokwi-ssd1306> Web Component Frame + Live Interactive Telemetry Canvas Overlay -->
            <div class="my-auto flex flex-col items-center justify-center relative">
              <div class="opacity-35 pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                <wokwi-ssd1306></wokwi-ssd1306>
              </div>
              <div class="relative z-10 flex flex-col items-center justify-center bg-[#030712] border-2 border-slate-700 rounded-lg p-1.5 shadow-inner">
                <canvas id="oledCanvas" data-simide-oled="1" width="256" height="128" class="oled-screen rounded w-[248px] h-[124px] block"></canvas>
                <div class="w-24 h-2 bg-gradient-to-r from-amber-700 via-amber-500 to-amber-700 rounded-b opacity-80 mt-0.5"></div>
              </div>
            </div>

            <div class="flex items-center justify-between text-[9px] text-slate-400 pt-0.5">
              <span>I²C: <strong class="text-purple-300">SDA / SCL</strong></span>
              <span class="${oledOk ? 'text-emerald-300' : 'text-rose-400 font-bold'}">${oledOk ? '● I2C Bus Active' : '✕ I2C Disconnected'}</span>
            </div>
          </div>
        `;
      } } },

      { order: 18, key: "esp32-board", family: "mcu",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const isC3SuperMini = part.type.includes("esp32-c3") || part.type.includes("supermini") || (part.id === "esp_bridge" && !part.type.includes("devkit-v1"));
        const dims = getUnrotatedPartDimensions(part);
        const isDirect = isActualPartPinMode();
        const padPx = isDirect ? 0 : 20;
        const targetW = Math.max(80, dims.w - padPx);
        const targetH = Math.max(50, dims.h - padPx);
        const wrapCls = isDirect
          ? "w-full h-full p-0 flex items-center justify-center overflow-visible select-none pointer-events-none"
          : "w-full h-full p-2.5 flex items-center justify-center bg-slate-950/90 rounded-xl overflow-hidden select-none pointer-events-none";
        if (isC3SuperMini) {
          return `
            <div class="${wrapCls}">
              <div style="width:${targetW}px; height:${targetH}px; display:flex; align-items:center; justify-content:center;">
                ${ESP32_C3_SUPERMINI_PURE_SVG || ESP32_C3_SUPERMINI_PURE_SVG}
              </div>
            </div>
          `;
        }
        const espPwrOk = isRoleConnected("esp_vcc") && isRoleConnected("esp_gnd");
        const ledAttr = espPwrOk ? 'ledPower="true"' : "";
        const fallbackEspSvg = `
          <svg viewBox="0 0 ${targetW} ${targetH}" width="100%" height="100%" style="width:100%;height:100%;display:block;">
            <rect x="2" y="2" width="${targetW - 4}" height="${targetH - 4}" rx="4" fill="#18181b" stroke="#3f3f46" stroke-width="1.5"/>
            <text x="${Math.round(targetW / 2)}" y="${Math.round(targetH / 2 + 4)}" text-anchor="middle" fill="#e4e4e7" font-size="13" font-family="monospace" font-weight="bold">ESP32</text>
          </svg>
        `;
        return `
          <div class="${wrapCls}">
            ${renderWokwiElementScaled("wokwi-esp32-devkit-v1", ledAttr, targetW, targetH, { fitMode: "stretch", fallbackSvg: fallbackEspSvg })}
          </div>
        `;
      } } },

      { order: 24, key: "pushbutton", family: "input",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const act = part.attrs?.action || "";
        const btnColor = part.attrs?.color || "green";
        const tag = part.type.includes("6mm") ? "wokwi-pushbutton-6mm" : "wokwi-pushbutton";
        return `
          <div class="p-2 flex items-center justify-between h-full text-[10px] mono bg-slate-950 border border-slate-700 rounded-xl gap-2">
            <div class="min-w-0 flex-1">
              <div class="font-bold text-slate-100 truncate text-[10px]">${simideH(part.label || part.id)}</div>
              <div class="text-[9px] text-slate-400 mt-0.5">NO Momentary Contact</div>
              ${act ? `
                <button type="button" onmousedown="event.stopPropagation(); window.triggerCanvasPanelButton('${act}')" onclick="event.stopPropagation()" class="mt-1 px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 border border-cyan-500/40 text-[9px] font-bold cursor-pointer active:scale-95 transition">
                  Press Button (${part.attrs?.pin || act.toUpperCase()})
                </button>
              ` : ''}
            </div>
            <div class="shrink-0 flex items-center justify-center pointer-events-none">
              ${renderWokwiElementScaled(tag, `color="${btnColor}"`, 52, 42, { fitMode: "contain", fallbackSvg: renderOfflinePushbuttonSvg(btnColor, false, tag === "wokwi-pushbutton-6mm") })}
            </div>
          </div>
        `;
      } } },

      { order: 25, key: "resistor", family: "passive",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const ohms = part.attrs?.value || "220";
        return `
          <div class="p-2 flex flex-col justify-between h-full text-[10px] mono bg-slate-950 border border-slate-800 rounded-xl text-center">
            <div class="font-bold text-amber-300 text-[10px] truncate">${simideH(part.label || part.id)}</div>
            <div class="my-auto flex items-center justify-center pointer-events-none">
              ${renderWokwiElementScaled("wokwi-resistor", `value="${ohms}"`, 110, 32, { fitMode: "contain", fallbackSvg: renderOfflineResistorSvg(ohms) })}
            </div>
            <div class="text-[9px] text-slate-400">Metal Film <strong class="text-slate-200">${ohms} Ω</strong> ±1%</div>
          </div>
        `;
      } } },

      { order: 26, key: "led", family: "output",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const role = part.attrs?.ledRole || "";
        const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        const rfPwrOk = isRoleConnected("relay_fail_vcc") && isRoleConnected("relay_fail_gnd");
        const wPumpA = rpPwrOk && isRoleConnected("pump_a");
        const wPumpB = rpPwrOk && isRoleConnected("pump_b");
        const wPumpSub = rpPwrOk && isRoleConnected("pump_sub");
        const wRelParA = rfPwrOk && isRoleConnected("relay_para");
        const wRelParB = rfPwrOk && isRoleConnected("relay_parb");
        const pA = isMega2 ? (simState.mega2.pump_tr_lab_a && wPumpA) : ((simState.mega1.pump_tr_a && wPumpA) || (simState.mega1.relay_paralel_a_closed && wRelParA));
        const pB = isMega2 ? (simState.mega2.pump_tr_lab_b && wPumpB) : ((simState.mega1.pump_tr_b && wPumpB) || (simState.mega1.relay_paralel_b_closed && wRelParB));
        const pSub = isMega2 ? (!simState.mega2.error_active) : !!(simState.mega1.pump_sub && wPumpSub);
        const pErr = !!activeNode.error_active;
        const pOvr = isMega2 ? !!simState.mega2.pressure_switch : (simState.mega1.override_state !== "NORMAL");
        let isLit = part.attrs?.lit === "1";
        if (role === "tra") isLit = pA && isInternalSubRoleConnected("btn_panel", ["sub_led_tra", "sub_led_tra_a", "sub_led_gnd"], ["r_tra", "led_tra"]);
        else if (role === "trb") isLit = pB && isInternalSubRoleConnected("btn_panel", ["sub_led_trb", "sub_led_trb_a", "sub_led_gnd"], ["r_trb", "led_trb"]);
        else if (role === "sub") isLit = pSub && isInternalSubRoleConnected("btn_panel", ["sub_led_sub", "sub_led_sub_a", "sub_led_gnd"], ["r_sub", "led_sub"]);
        else if (role === "err") isLit = pErr && isInternalSubRoleConnected("btn_panel", ["sub_led_err", "sub_led_err_a", "sub_led_gnd"], ["r_err", "led_err"]);
        else if (role === "ovr") isLit = pOvr && isInternalSubRoleConnected("btn_panel", ["sub_led_ovr", "sub_led_ovr_a", "sub_led_gnd"], ["r_ovr", "led_ovr"]);

        const cName = part.attrs?.color || "green";
        return `
          <div class="p-2.5 flex items-center justify-between h-full text-[10px] mono bg-slate-950 border border-slate-800 rounded-xl gap-2">
            <div class="min-w-0">
              <div class="font-bold text-slate-100 truncate">${simideH(part.label || part.id)}</div>
              <div class="text-[9px] mt-1 ${isLit ? 'text-emerald-300 font-bold' : 'text-slate-500'}">State: ${isLit ? '● ILLUMINATED (ON)' : '○ DARK (OFF)'}</div>
            </div>
            <div class="shrink-0 flex items-center justify-center pointer-events-none">
              ${renderWokwiElementScaled("wokwi-led", `color="${cName}" ${isLit ? 'value="1"' : ''}`, 42, 48, { fitMode: "contain", fallbackSvg: renderOfflineLedSvg(cName, isLit) })}
            </div>
          </div>
        `;
      } } },

      { order: 27, key: "buzzer", family: "output",
        render(part, plotStyleOverride, isMega2, activeNode, maxTank) { {  // inner block keeps the original branch scope (a branch may redeclare activeNode etc.)
        const bzWireOk = isInternalSubRoleConnected("btn_panel", ["sub_buzzer", "sub_buzzer_gnd"], ["bz_alarm"]);
        const bzOn = !!(activeNode.error_active && !activeNode.alarm_ack && activeNode.buzzer_enabled && bzWireOk);
        return `
          <div class="p-2.5 flex items-center justify-between h-full text-[10px] mono bg-slate-950 border ${bzOn ? 'border-rose-500/70' : 'border-slate-800'} rounded-xl gap-2">
            <div>
              <div class="font-bold text-amber-300 truncate">${simideH(part.label || 'Piezo Alarm Buzzer')}</div>
              <div class="text-[9px] mt-1 ${bzOn ? 'text-rose-400 font-bold animate-pulse' : 'text-slate-400'}">${bzOn ? '🔊 SOUNDING ALARM (85 dB)' : '🔇 SILENT (STANDBY)'}</div>
            </div>
            <div class="shrink-0 flex items-center justify-center pointer-events-none">
              ${renderWokwiElementScaled("wokwi-buzzer", `${bzOn ? 'hasSignal="true"' : ''}`, 48, 56, { fitMode: "contain", fallbackSvg: renderOfflineBuzzerSvg(bzOn) })}
            </div>
          </div>
        `;
      } } },
    );
