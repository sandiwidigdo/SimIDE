import "./03d_canvas_component_popovers.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { appendSerialLog, buildSchematicNetGraph, isRoleConnected, showToast, simideA, simideH, simideNotifySchematicChanged, simideRafThrottle } from "./03_canvas_svg_and_wiring.js";
import { resolveWokwiElementTag } from "./03b_canvas_part_renderers.js";
import { openComponentPopover } from "./03d_canvas_component_popovers.js";
import { evaluateCircuitVerification, toggleWireCutState } from "./03e_canvas_erc_crossprobe.js";
import { applyPinListToParentSubAssemblyPart, buildPreservedTerminalPinList, checkPartPowerContinuity, esp32SignalRouter, evaluateCanvasHardwarePeripherals, findConnectedMcuPinsForPart, pinManager, simideFirmwareDisplayProfile, stepFirmwareSimulation, syncDiagramJsonTextFromSchematic, syncTerminalBlockPinsToParentSubAssembly, updateHardwareUI } from "./04_json_sync_and_firmware_sim.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { triggerCanvasPanelButton } from "./05_project_tree_and_node_bundle.js";
import { pushSchematicHistory } from "./06_cad_paper_layout_and_custom_parts.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_POPOVER_SECTIONS;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_POPOVER_SECTIONS":
      SIMIDE_POPOVER_SECTIONS = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 03d2: per-part sections of the component popover (openComponentPopover in src/03d)
// Moved out of one if/else-if chain without code changes (P147 CLEAN-3); each entry gets the same locals it read before.
    window.SIMIDE_POPOVER_SECTIONS = simideBind__("SIMIDE_POPOVER_SECTIONS", {
      ultrasonic({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const isPresetUs = (part.id === "us1" || part.id === "us2");
        const isUs1 = (part.id === "us1");
        const curLevel = isPresetUs
          ? (isUs1 ? activeNode.us1_level_cm : activeNode.us2_level_cm)
          : parseFloat(part.attrs?.waterLevelCm ?? 150);
        const curDist = Math.max(0, maxTank - curLevel);
        const isErr = isPresetUs ? (isUs1 ? !!activeNode.manual_fault_us1 : !!activeNode.manual_fault_us2) : (part.attrs?.fault === "1");
        const trigRole = isUs1 ? "us1_trig" : "us2_trig";
        const echoRole = isUs1 ? "us1_echo" : "us2_echo";
        const wiresOk = isPresetUs ? (isRoleConnected(trigRole) && isRoleConnected(echoRole)) : true;

        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
            <div class="flex justify-between items-center">
              <span class="text-slate-300 font-medium">Measured Water Level (${simideH(part.id.toUpperCase())}):</span>
              <span id="popUsLvlVal" class="mono font-bold text-cyan-300 text-sm">${curLevel.toFixed(1)} cm</span>
            </div>
            <input id="popUsLvlSlider" type="range" min="0" max="${maxTank}" step="1" value="${curLevel}" class="w-full accent-cyan-400 cursor-pointer">
            <div class="flex justify-between text-[10px] mono text-slate-400">
              <span>Acoustic Echo Distance: <strong id="popUsDistVal" class="text-emerald-300">${curDist.toFixed(1)} cm</strong></span>
              <span>Tank Span: ${maxTank} cm</span>
            </div>
          </div>

          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2 space-y-1.5">
            <label class="block text-[10px] text-slate-400">Ultrasonic Hardware Model:</label>
            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" id="popBtnModelHcSr04" class="py-1 px-2 rounded text-[10px] font-bold mono cursor-pointer transition ${(part.type !== 'simide-aj-sr04m' && part.attrs?.sensorModel !== 'AJ-SR04M') ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'}">
                HC-SR04 (Board)
              </button>
              <button type="button" id="popBtnModelAjSr04m" class="py-1 px-2 rounded text-[10px] font-bold mono cursor-pointer transition ${(part.type === 'simide-aj-sr04m' || part.attrs?.sensorModel === 'AJ-SR04M') ? 'bg-amber-500/25 text-amber-200 border border-amber-400/60' : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'}">
                AJ-SR04M (Mod+Probe)
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2">
            <span class="text-slate-300">Inject Transducer Fault / Echo Timeout (0 cm):</span>
            <input id="popUsFaultChk" type="checkbox" ${isErr ? 'checked' : ''} class="accent-rose-500 w-4 h-4 cursor-pointer">
          </div>

          ${isPresetUs ? `
          <div class="flex items-center justify-between gap-2 pt-1">
            <button id="popBtnToggleUsWire" type="button" class="flex-1 px-2.5 py-1.5 rounded-lg font-semibold text-[11px] transition cursor-pointer ${wiresOk ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}">
              ${wiresOk ? 'Cut Open TRIG Conductor (' + simideH(part.id.toUpperCase()) + ')' : 'Restore TRIG Conductor (' + simideH(part.id.toUpperCase()) + ')'}
            </button>
            <button id="popBtnSyncBothUs" type="button" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer">
              Sync US1=US2
            </button>
          </div>` : ''}
        `;

        document.getElementById("popBtnModelHcSr04")?.addEventListener("click", () => {
          part.type = "simide-hc-sr04";
          part.attrs = part.attrs || {};
          part.attrs.sensorModel = "HC-SR04";
          if (part.label && part.label.includes("AJ-SR04M")) part.label = part.label.replace(/AJ-SR04M/g, "HC-SR04");
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          openComponentPopover(part.id, null, true);
        });
        document.getElementById("popBtnModelAjSr04m")?.addEventListener("click", () => {
          part.type = "simide-aj-sr04m";
          part.attrs = part.attrs || {};
          part.attrs.sensorModel = "AJ-SR04M";
          if (part.label && part.label.includes("HC-SR04")) part.label = part.label.replace(/HC-SR04/g, "AJ-SR04M");
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          openComponentPopover(part.id, null, true);
        });

        const slider = document.getElementById("popUsLvlSlider");
        const lvlVal = document.getElementById("popUsLvlVal");
        const distVal = document.getElementById("popUsDistVal");
        // Model + labels update on every input event; diagram.json sync, canvas render and the
        // simulation step are coalesced into one per animation frame while dragging.
        const usLvlHeavy = simideRafThrottle(() => {
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          stepFirmwareSimulation(0.1);
        });
        slider.addEventListener("change", () => usLvlHeavy.flush());
        slider.addEventListener("input", (ev) => {
          const v = parseFloat(ev.target.value);
          if (isPresetUs) {
            if (isUs1) activeNode.us1_level_cm = v;
            else activeNode.us2_level_cm = v;
            if ((isUs1 && activeNode.sensor_active === 1) || (!isUs1 && activeNode.sensor_active === 2)) {
              activeNode.gl = v;
            }
            document.getElementById(isMega2 ? "sliderMega2Gl" : "sliderMega1Gl").value = activeNode.gl;
          }
          part.attrs = part.attrs || {};
          part.attrs.waterLevelCm = String(Math.round(v));
          part.attrs.distance = String(Math.round(maxTank - v));
          lvlVal.textContent = `${v.toFixed(1)} cm`;
          distVal.textContent = `${(maxTank - v).toFixed(1)} cm`;
          usLvlHeavy();
        });

        document.getElementById("popUsFaultChk").addEventListener("change", (ev) => {
          const fault = ev.target.checked ? 1 : 0;
          if (isPresetUs) {
            if (isUs1) {
              activeNode.manual_fault_us1 = !!fault;
              activeNode.error_sensor1 = fault;
              if (!fault) activeNode.us1_fail_streak = 0;
              document.getElementById("chkErrUs1").checked = !!fault;
            } else {
              activeNode.manual_fault_us2 = !!fault;
              activeNode.error_sensor2 = fault;
              if (!fault) activeNode.us2_fail_streak = 0;
              document.getElementById("chkErrUs2").checked = !!fault;
            }
          } else {
            part.attrs = part.attrs || {};
            part.attrs.fault = fault ? "1" : "0";
          }
          stepFirmwareSimulation(0.2);
          renderSchematicCanvas();
        });

        document.getElementById("popBtnToggleUsWire")?.addEventListener("click", () => {
          const idx = currentSchematic.connections.findIndex(c => c[4] && c[4].role === trigRole);
          if (idx >= 0) {
            toggleWireCutState(idx);
            openComponentPopover(partId, null, true);
          }
        });

        document.getElementById("popBtnSyncBothUs")?.addEventListener("click", () => {
          if (isUs1) activeNode.us2_level_cm = activeNode.us1_level_cm;
          else activeNode.us1_level_cm = activeNode.us2_level_cm;
          activeNode.gl = activeNode.us1_level_cm;
          showToast("Synchronized US1 and US2 level readings", "info");
          renderSchematicCanvas();
        });
      } },
      slideSwitch({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        let curState = false;
        let desc = "SPDT Process Contact Switch (Click below to toggle contact state between OPEN and CLOSED).";
        const fwPinView = (typeof simideFirmwareDisplayProfile === "function") ? simideFirmwareDisplayProfile(isMega2 ? "mega2" : "mega1") : null;
        // Connection-point text from the loaded firmware; legacy number only when no firmware is loaded.
        const fwPinText = (sig, legacy) => (fwPinView && fwPinView.firmwareKnown) ? (fwPinView.pins[sig] ? `Pin ${fwPinView.pins[sig]}` : "not used by the loaded firmware") : `Pin ${legacy}`;
        if (part.id === "sw_flow_a") {
          curState = !!(isMega2 ? simState.mega2.flow_tr_lab_a : simState.mega1.flow_a);
          desc = `Discharge line Flow Switch for Transfer Pump A (${fwPinText("FLOW_A", 2)}, INPUT_PULLUP, active LOW when water flows).`;
        } else if (part.id === "sw_flow_b") {
          curState = !!(isMega2 ? simState.mega2.flow_tr_lab_b : simState.mega1.flow_b);
          desc = `Discharge line Flow Switch for Transfer Pump B (${fwPinText("FLOW_B", 3)}, INPUT_PULLUP, active LOW when water flows).`;
        } else if (part.id === "sw_flow_c") {
          curState = !!simState.mega1.flow_c;
          desc = `Inlet line Flow Switch for Deep-Well Submersible Pump (${fwPinText("FLOW_C", 4)}, INPUT_PULLUP).`;
        } else if (part.id === "sw_toren_radar") {
          curState = !!simState.mega1.toren_kosong;
          desc = `Roof Tank L5 Float Level Switch (${fwPinText("TOREN_FLOAT", 5)}). HIGH = Tank Low (Demand ON), LOW = Tank Full.`;
        } else if (part.id === "sw_press") {
          curState = !!simState.mega2.pressure_switch;
          desc = `Lab Distribution Header Pressure Switch (${fwPinText("PRESSURE_SW", 5)}).`;
        } else {
          curState = (part.attrs?.value === "1");
        }

        bodyEl.innerHTML = `
          <p class="text-[11px] text-slate-300 leading-relaxed">${desc}</p>
          <button id="popBtnToggleSwitch" type="button" class="w-full py-2 rounded-lg font-bold text-xs transition cursor-pointer ${curState ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">
            ${curState ? '[ON] Contact State: ACTIVE / CLOSED (Click to Open)' : '[OFF] Contact State: IDLE / OPEN (Click to Close)'}
          </button>
        `;

        document.getElementById("popBtnToggleSwitch").addEventListener("click", () => {
          const next = !curState;
          if (part.id === "sw_flow_a") {
            simState.autoFlow = false; document.getElementById("chkAutoFlow").checked = false;
            if (isMega2) simState.mega2.flow_tr_lab_a = next ? 1 : 0;
            else simState.mega1.flow_a = next ? 1 : 0;
            document.getElementById("chkFlowA").checked = next;
          } else if (part.id === "sw_flow_b") {
            simState.autoFlow = false; document.getElementById("chkAutoFlow").checked = false;
            if (isMega2) simState.mega2.flow_tr_lab_b = next ? 1 : 0;
            else simState.mega1.flow_b = next ? 1 : 0;
            document.getElementById("chkFlowB").checked = next;
          } else if (part.id === "sw_flow_c") {
            simState.autoFlow = false; document.getElementById("chkAutoFlow").checked = false;
            simState.mega1.flow_c = next ? 1 : 0;
            document.getElementById("chkFlowC").checked = next;
          } else if (part.id === "sw_toren_radar") {
            simState.mega1.toren_kosong = next ? 1 : 0;
            document.getElementById("chkTorenKosong").checked = next;
          } else if (part.id === "sw_press") {
            simState.mega2.pressure_switch = next ? 1 : 0;
            document.getElementById("chkPressureSw").checked = next;
          }
          part.attrs = part.attrs || {};
          part.attrs.value = next ? "1" : "0";
          syncDiagramJsonTextFromSchematic();
          stepFirmwareSimulation(0.2);
          openComponentPopover(partId, null, true);
        });
      } },
      oled({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const maxP = isMega2 ? 2 : 3;
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
            <div class="flex justify-between items-center">
              <span class="text-slate-300">Active SH1106 Display Page:</span>
              <span class="mono font-bold text-cyan-300">Page ${(activeNode.oled_page % maxP) + 1} / ${maxP}</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5 pt-1">
              <button id="popBtnNextOledPage" type="button" class="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 font-bold text-xs cursor-pointer">
                ⟳ Cycle Display Page
              </button>
              <button id="popBtnToggleOledSda" type="button" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-semibold text-xs cursor-pointer">
                Cut Toggle I2C SDA
              </button>
            </div>
          </div>
        `;
        document.getElementById("popBtnNextOledPage")?.addEventListener("click", () => {
          triggerCanvasPanelButton("oled");
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnToggleOledSda")?.addEventListener("click", () => {
          const idx = currentSchematic.connections.findIndex(c => c[4] && (c[4].role === "oled_sda" || c[4].role === "i2c_sda"));
          if (idx >= 0) toggleWireCutState(idx);
          openComponentPopover(partId, null, true);
        });
      } },
      rtc({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
            <div class="flex justify-between">
              <span class="text-slate-300">Enclosure Temp (DS3231 RTD):</span>
              <span id="popRtcTempVal" class="mono font-bold text-amber-300">${activeNode.box_temp.toFixed(1)} °C</span>
            </div>
            <input id="popRtcTempSlider" type="range" min="20" max="60" step="0.5" value="${activeNode.box_temp}" class="w-full accent-amber-400 cursor-pointer">
            <div class="text-[10px] text-slate-400">Cooling Fan Setpoint (Pin 46/31): <strong class="text-white">${activeNode.fan_threshold} °C</strong></div>
          </div>
        `;
        document.getElementById("popRtcTempSlider").addEventListener("input", (ev) => {
          const v = parseFloat(ev.target.value);
          simState.mega1.box_temp = v;
          simState.mega2.box_temp = v;
          document.getElementById("sliderBoxTemp").value = v;
          document.getElementById("popRtcTempVal").textContent = `${v.toFixed(1)} °C`;
          stepFirmwareSimulation(0.1);
        });
      } },
      esp32Board({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const router = esp32SignalRouter;
        const activeRoutes = router ? router.getActiveRoutes() : [];
        const ch0Pins = router ? router.pinsForSignal(72) : ["8"];
        const ch0Duty = (router && router.manualLedcCh0Pct !== undefined) ? router.manualLedcCh0Pct : (router?.ledcChannels?.get(0)?.dutyPct ?? 50);
        const routesHtml = activeRoutes.map(r => `
          <div class="flex items-center justify-between text-[10px] mono bg-slate-900/90 px-2 py-0.5 rounded border border-slate-800">
            <span class="text-amber-300 font-bold">GPIO ${r.pin}</span>
            <span class="text-slate-400">←</span>
            <span class="text-cyan-300">${r.signalName}</span>
          </div>
        `).join("");

        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
            <div class="flex justify-between">
              <span class="text-slate-300">ESP32 Core / DS18B20 Temp:</span>
              <span id="popEspTempVal" class="mono font-bold text-rose-300">${activeNode.esp32_temp.toFixed(1)} °C</span>
            </div>
            <input id="popEspTempSlider" type="range" min="25" max="80" step="0.5" value="${activeNode.esp32_temp}" class="w-full accent-rose-400 cursor-pointer">
            <div class="flex justify-between pt-1">
              <span class="text-slate-300">Wi-Fi RSSI Signal Level:</span>
              <span id="popEspRssiVal" class="mono font-bold text-cyan-300">${activeNode.wifi_rssi} dBm</span>
            </div>
            <input id="popEspRssiSlider" type="range" min="-95" max="-40" step="1" value="${activeNode.wifi_rssi}" class="w-full accent-cyan-400 cursor-pointer">

            <div class="border-t border-slate-800 pt-2 mt-1 space-y-1.5">
              <div class="flex items-center justify-between text-[10px] font-bold text-emerald-300 mono">
                <span>GPIO Matrix (SignalRouter gpio_out_sel)</span>
                <span class="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">${activeRoutes.length} Routed</span>
              </div>
              <div id="popEspMatrixList" class="space-y-1 max-h-28 overflow-y-auto">${routesHtml}</div>
              <div class="flex items-center justify-between text-[10px] pt-1">
                <span class="text-slate-300">LEDC_HS_CH0 (Sig 72) Duty:</span>
                <span id="popEspLedcCh0Val" class="mono font-bold text-amber-300">${Math.round(ch0Duty)}% → GPIO [${ch0Pins.join(",")}]</span>
              </div>
              <input id="popEspLedcCh0Slider" type="range" min="0" max="100" step="5" value="${ch0Duty}" class="w-full accent-amber-400 cursor-pointer">
              <div class="flex items-center gap-1.5 pt-0.5 text-[10px]">
                <span class="text-slate-400 shrink-0">Route Ch0 → GPIO:</span>
                <select id="popEspRoutePinSelect" class="flex-1 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-cyan-200 mono text-[10px]">
                  ${["0","1","2","3","4","5","6","7","8","9","10","20","21"].map(p => `<option value="${p}" ${ch0Pins.includes(p) ? "selected" : ""}>GPIO ${p}</option>`).join("")}
                </select>
                <button id="popBtnEspAttachCh0" type="button" class="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 border border-cyan-500/40 font-bold mono cursor-pointer">Attach</button>
              </div>
            </div>
          </div>
        `;
        document.getElementById("popEspTempSlider").addEventListener("input", (ev) => {
          const v = parseFloat(ev.target.value);
          simState.mega1.esp32_temp = v;
          simState.mega2.esp32_temp = v;
          document.getElementById("sliderEspTemp").value = v;
          document.getElementById("popEspTempVal").textContent = `${v.toFixed(1)} °C`;
          stepFirmwareSimulation(0.1);
        });
        document.getElementById("popEspRssiSlider").addEventListener("input", (ev) => {
          const v = parseInt(ev.target.value, 10);
          simState.mega1.wifi_rssi = v;
          simState.mega2.wifi_rssi = v;
          document.getElementById("sliderRssi").value = v;
          document.getElementById("popEspRssiVal").textContent = `${v} dBm`;
          stepFirmwareSimulation(0.1);
        });
        document.getElementById("popEspLedcCh0Slider")?.addEventListener("input", (ev) => {
          const pct = parseFloat(ev.target.value);
          if (esp32SignalRouter) esp32SignalRouter.manualLedcCh0Pct = pct;
          if (pinManager) pinManager.updateLedcDuty("esp_bridge", 0, pct);
          const pinsNow = esp32SignalRouter ? esp32SignalRouter.pinsForSignal(72) : ["8"];
          const lbl = document.getElementById("popEspLedcCh0Val");
          if (lbl) lbl.textContent = `${Math.round(pct)}% → GPIO [${pinsNow.join(",")}]`;
          stepFirmwareSimulation(0.05);
        });
        document.getElementById("popBtnEspAttachCh0")?.addEventListener("click", () => {
          const pinSel = document.getElementById("popEspRoutePinSelect");
          if (pinSel && esp32SignalRouter && pinManager) {
            esp32SignalRouter.updateRouting(pinSel.value, 72, { source: "ui_popover" });
            const curPct = esp32SignalRouter.manualLedcCh0Pct ?? 75;
            pinManager.updateLedcDuty("esp_bridge", 0, curPct);
            stepFirmwareSimulation(0.05);
            openComponentPopover(partId, null, true);
          }
        });
      } },
      contactor({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const isOn = part.attrs?.energized === "1";
        const isTrip = part.attrs?.trip === "1";
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2 text-xs">
            <div class="flex justify-between items-center">
              <span class="text-slate-300">Contactor Coil (A1-A2):</span>
              <strong class="mono ${isOn ? 'text-emerald-300' : 'text-slate-400'}">${isOn ? 'ENERGIZED (Poles L1-T1 Closed)' : 'DE-ENERGIZED (Open)'}</strong>
            </div>
            <div class="flex gap-2">
              <button id="popBtnToggleContactor" type="button" class="flex-1 py-1.5 rounded-lg font-bold cursor-pointer ${isOn ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">
                ${isOn ? '[ON] Coil ON (Click to De-energize)' : '[OFF] Coil OFF (Click to Energize)'}
              </button>
              <button id="popBtnTripContactor" type="button" class="px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${isTrip ? 'bg-rose-500 text-white' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'}">
                ${isTrip ? '[WARN] Reset Overload' : '🔥 Trip Thermal OL'}
              </button>
            </div>
          </div>
        `;
        document.getElementById("popBtnToggleContactor").addEventListener("click", () => {
          part.attrs = part.attrs || {};
          part.attrs.energized = isOn ? "0" : "1";
          syncDiagramJsonTextFromSchematic();
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnTripContactor").addEventListener("click", () => {
          part.attrs = part.attrs || {};
          part.attrs.trip = isTrip ? "0" : "1";
          syncDiagramJsonTextFromSchematic();
          openComponentPopover(partId, null, true);
        });
      } },
      dcdcConverter({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const defaultVo = part.id === "buck_3v3" ? "3.3" : "5.0";
        const vin = parseFloat(String(part.attrs?.vin || "12.0").replace(/[^0-9.]/g, "")) || 12.0;
        const vout = parseFloat(String(part.attrs?.vout || defaultVo).replace(/[^0-9.]/g, "")) || parseFloat(defaultVo);
        // One undo entry per gesture (slider drag / typed value / preset); invalid input keeps the current value.
        let buckHistoryArmed = true;
        const pushBuckHistoryOnce = (label) => {
          if (!buckHistoryArmed) return;
          buckHistoryArmed = false;
          if (typeof pushSchematicHistory === "function") pushSchematicHistory(label);
        };
        const rearmBuckHistory = () => { buckHistoryArmed = true; };
        // diagram.json sync + structural canvas/Paper render + simulation step: once per animation frame
        // while dragging. The step runs last so its live canvas update only patches the parts the new
        // VOUT changed (one structural render per frame instead of two).
        const buckVoutHeavyRun = () => {
          syncDiagramJsonTextFromSchematic();
          simideNotifySchematicChanged("part-vout", { sync: true });
          stepFirmwareSimulation(0.05);
        };
        const buckVoutHeavy = simideRafThrottle(buckVoutHeavyRun);
        const buckVinHeavy = simideRafThrottle(() => {
          syncDiagramJsonTextFromSchematic();
          simideNotifySchematicChanged("part-vin", { sync: true });
        });
        const applyBuckVout = (rawVal, refreshPop = false) => {
          const curVo = parseFloat(String(part.attrs?.vout || defaultVo).replace(/[^0-9.]/g, ""));
          const parsedVo = parseFloat(rawVal);
          const baseVo = Number.isFinite(parsedVo) ? parsedVo : (Number.isFinite(curVo) ? curVo : parseFloat(defaultVo));
          const clamped = Math.max(1.25, Math.min(35.0, baseVo));
          if (`${clamped.toFixed(1)}V` !== String(part.attrs?.vout || "")) pushBuckHistoryOnce("Change VOUT");
          part.attrs = part.attrs || {};
          part.attrs.vout = `${clamped.toFixed(1)}V`;
          if (part.label && /->\s*[0-9.]+\s*V/i.test(part.label)) {
            part.label = part.label.replace(/->\s*[0-9.]+\s*V/i, `-> ${clamped.toFixed(1)}V`);
            if (titleEl) titleEl.textContent = part.label;
          }
          const valSpan = document.getElementById("popBuckVoutVal");
          if (valSpan) valSpan.textContent = `${clamped.toFixed(2)} V`;
          const numInp = document.getElementById("popBuckVoutNum");
          if (numInp && document.activeElement !== numInp) numInp.value = clamped.toFixed(2);
          const sldInp = document.getElementById("popBuckVoutSlider");
          if (sldInp && document.activeElement !== sldInp) sldInp.value = String(clamped);
          if (refreshPop) {
            buckVoutHeavy.cancel();
            buckVoutHeavyRun();
            openComponentPopover(partId, null, true);
          } else {
            buckVoutHeavy();
          }
        };
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2.5 text-xs">
            <div class="flex items-center justify-between border-b border-slate-800/80 pb-1.5">
              <span class="font-bold text-cyan-300">⚡ LM2596S-ADJ Output Voltage Setting</span>
              <span class="mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" id="popBuckVoutVal">${vout.toFixed(2)} V</span>
            </div>
            <div class="space-y-1">
              <div class="flex items-center justify-between gap-2">
                <label for="popBuckVoutNum" class="text-slate-300 text-[11px]">Regulated Output (VOUT+):</label>
                <div class="flex items-center gap-1">
                  <input id="popBuckVoutNum" type="number" min="1.25" max="35.0" step="0.1" value="${vout.toFixed(2)}" class="w-20 bg-slate-900 border border-emerald-500/50 rounded px-2 py-0.5 text-right mono font-bold text-emerald-300 text-xs">
                  <span class="mono text-slate-400 text-[11px]">VDC</span>
                </div>
              </div>
              <input id="popBuckVoutSlider" type="range" min="1.25" max="35.0" step="0.05" value="${vout}" class="w-full accent-emerald-400 cursor-pointer">
            </div>
            <div>
              <div class="text-[10px] text-slate-400 mb-1">Quick Output Voltage Presets:</div>
              <div class="grid grid-cols-4 gap-1.5">
                <button type="button" data-vpreset="3.3" class="buck-preset py-1 px-1.5 rounded mono text-[10.5px] font-bold cursor-pointer ${Math.abs(vout - 3.3) < 0.08 ? 'bg-cyan-500 text-slate-950 border border-cyan-200' : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700'}">3.3V (C3)</button>
                <button type="button" data-vpreset="5.0" class="buck-preset py-1 px-1.5 rounded mono text-[10.5px] font-bold cursor-pointer ${Math.abs(vout - 5.0) < 0.08 ? 'bg-emerald-500 text-slate-950 border border-emerald-200' : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700'}">5.0V (Mega)</button>
                <button type="button" data-vpreset="9.0" class="buck-preset py-1 px-1.5 rounded mono text-[10.5px] font-bold cursor-pointer ${Math.abs(vout - 9.0) < 0.08 ? 'bg-amber-500 text-slate-950 border border-amber-200' : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700'}">9.0V</button>
                <button type="button" data-vpreset="12.0" class="buck-preset py-1 px-1.5 rounded mono text-[10.5px] font-bold cursor-pointer ${Math.abs(vout - 12.0) < 0.08 ? 'bg-orange-500 text-slate-950 border border-orange-200' : 'bg-slate-800 hover:bg-slate-700 text-orange-300 border border-slate-700'}">12.0V</button>
              </div>
            </div>
            <div class="pt-1 border-t border-slate-800/80 space-y-1">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">Input Bus Voltage (VIN+):</span>
                <span id="popBuckVinVal" class="mono font-bold text-amber-300">${vin.toFixed(1)} V</span>
              </div>
              <input id="popBuckVinSlider" type="range" min="5" max="36" step="0.5" value="${vin}" class="w-full accent-amber-400 cursor-pointer">
            </div>
          </div>
        `;
        document.getElementById("popBuckVinSlider")?.addEventListener("input", (ev) => {
          const parsedVin = parseFloat(ev.target.value);
          const curVin = parseFloat(String(part.attrs?.vin || "12.0").replace(/[^0-9.]/g, ""));
          const v = Number.isFinite(parsedVin) ? parsedVin : (Number.isFinite(curVin) ? curVin : 12.0);
          if (`${v.toFixed(1)}V` !== String(part.attrs?.vin || "")) pushBuckHistoryOnce("Change VIN");
          part.attrs = part.attrs || {};
          part.attrs.vin = `${v.toFixed(1)}V`;
          const vinEl = document.getElementById("popBuckVinVal");
          if (vinEl) vinEl.textContent = `${v.toFixed(1)} V`;
          buckVinHeavy();
        });
        document.getElementById("popBuckVinSlider")?.addEventListener("change", () => { buckVinHeavy.flush(); rearmBuckHistory(); });
        document.getElementById("popBuckVoutSlider")?.addEventListener("input", (ev) => {
          applyBuckVout(ev.target.value, false);
        });
        document.getElementById("popBuckVoutSlider")?.addEventListener("change", () => { buckVoutHeavy.flush(); rearmBuckHistory(); });
        document.getElementById("popBuckVoutNum")?.addEventListener("change", (ev) => {
          applyBuckVout(ev.target.value, true);
          rearmBuckHistory();
        });
        document.getElementById("popBuckVoutNum")?.addEventListener("input", (ev) => {
          const v = parseFloat(ev.target.value);
          if (Number.isFinite(v) && v >= 1.25 && v <= 35.0) applyBuckVout(v, false);
        });
        bodyEl.querySelectorAll(".buck-preset").forEach(b => {
          b.addEventListener("click", () => {
            rearmBuckHistory();
            applyBuckVout(b.getAttribute("data-vpreset"), true);
          });
        });
      } },
      mosfetFan({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const pwmConnected = isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in");
        const pwrConnected = isRoleConnected("mosfet_vplus_12v") && isRoleConnected("mosfet_gnd_12v") && isRoleConnected("esp_fan_vcc") && isRoleConnected("esp_fan_load");
        const isFanActive = !!(activeNode.esp32_fan_on && pwmConnected && pwrConnected);
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="text-slate-300 font-semibold">ESP32-C3 Fan Control (GPIO6):</span>
              <span class="mono font-bold px-2 py-0.5 rounded ${isFanActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'}">${isFanActive ? 'ON (ACTIVE HIGH)' : 'OFF (IDLE)'}</span>
            </div>
            <div class="text-[11px] mono text-slate-400 space-y-0.5">
              <div>• Control Pin: <strong class="text-cyan-300">esp_bridge:6 (FAN_RELAY_PIN 6)</strong></div>
              <div>• MOSFET Stage: <strong class="text-emerald-300">EL817 Opto + LR7843 Low-Side Drain</strong></div>
              <div>• Enclosure Temp: <strong class="text-amber-300">${(activeNode.rtc_temp_c || 32.5).toFixed(1)} °C</strong> (Threshold: ${(activeNode.fan_threshold_c || 35.0).toFixed(1)} °C)</div>
            </div>
            <button id="popBtnToggleEspFan" type="button" class="w-full py-1.5 px-2.5 rounded-lg font-bold text-xs cursor-pointer transition ${activeNode.esp32_fan_on ? 'bg-emerald-500 text-slate-950' : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40'}">
              ${activeNode.esp32_fan_on ? '[ON] GPIO6 Trigger HIGH -> Click to Turn Fan OFF' : '[OFF] GPIO6 Trigger LOW -> Click to Force Fan ON'}
            </button>
          </div>
        `;
        document.getElementById("popBtnToggleEspFan")?.addEventListener("click", () => {
          activeNode.esp32_fan_on = activeNode.esp32_fan_on ? 0 : 1;
          activeNode.esp32_fan_mode = activeNode.esp32_fan_on ? "ON" : "OFF";
          activeNode.manual_esp32_fan_override = true;
          if (activeNode.esp32_fan_on && (activeNode.rtc_temp_c || 32.5) < (activeNode.fan_threshold_c || 35.0)) {
            activeNode.rtc_temp_c = 38.0;
          } else if (!activeNode.esp32_fan_on && (activeNode.rtc_temp_c || 32.5) >= (activeNode.fan_threshold_c || 35.0)) {
            activeNode.rtc_temp_c = 31.0;
          }
          stepFirmwareSimulation(0.1);
          renderSchematicCanvas();
          openComponentPopover(partId, null, true);
        });
      } },
      relayModule({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const m1 = simState.mega1;
        const pA = isMega2 ? simState.mega2.pump_tr_lab_a : simState.mega1.pump_tr_a;
        const pB = isMega2 ? simState.mega2.pump_tr_lab_b : simState.mega1.pump_tr_b;
        const pSub = simState.mega1.pump_sub;
        const curChannels = parseInt(part.attrs?.channels || (part.id === "relay_pumps" && !isMega2 ? "8" : "1"), 10) || 1;
        const curLabels = part.attrs?.channelLabels || (curChannels === 8 ? "TRA (26),TRB (27),SUB (28),SERI (31),PARA (41),PARB (42),FAN (46),AUX (30)" : Array.from({length: curChannels}, (_, i) => `CH${i+1}`).join(", "));
        const isClosed = part.attrs?.energized === "1";

        let liveControlsHtml = "";
        if (part.id === "relay_pumps" && !isMega2 && (part.attrs?.unified8Ch === "1" || curChannels >= 6)) {
          const fwRp = (typeof simideFirmwareDisplayProfile === "function") ? simideFirmwareDisplayProfile("mega1") : null;
          const fwRpKnown = !!(fwRp && fwRp.firmwareKnown);
          // Channel connection points come from the loaded firmware; legacy numbers only without firmware.
          const rpPin = (sig, legacy) => fwRpKnown ? (fwRp.pins[sig] || "—") : legacy;
          const rpShow = (sig) => !fwRpKnown || !!fwRp.pins[sig];
          liveControlsHtml = `
            <div class="border-t border-slate-800 pt-2 space-y-1.5">
              <div class="text-[10px] text-cyan-300 font-bold">Live 8-Relay Channel Actuation (Mode: ${activeNode.mode}):</div>
              <div class="grid grid-cols-2 gap-1">
                <button id="popBtnRelPumpA" type="button" class="px-2 py-1 rounded font-semibold text-[10px] cursor-pointer ${pA ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">CH1 TRA (${rpPin("PUMP_A", 26)}): ${pA ? 'ON' : 'OFF'}</button>
                <button id="popBtnRelPumpB" type="button" class="px-2 py-1 rounded font-semibold text-[10px] cursor-pointer ${pB ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">CH2 TRB (${rpPin("PUMP_B", 27)}): ${pB ? 'ON' : 'OFF'}</button>
                <button id="popBtnRelPumpSub" type="button" class="px-2 py-1 rounded font-semibold text-[10px] cursor-pointer ${pSub ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">CH3 SUB (${rpPin("PUMP_SUB", 28)}): ${pSub ? 'ON' : 'OFF'}</button>
                <button id="popBtnToggleRelSeri" type="button" class="px-2 py-1 rounded font-semibold text-[10px] cursor-pointer ${m1.relay_seri_open ? 'bg-rose-500/30 text-rose-200 border border-rose-500/50' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}">CH4 SERI (${rpPin("RELAY_SERI", 31)}): ${m1.relay_seri_open ? 'TRIP' : 'NC'}</button>
                ${rpShow("RELAY_PAR_A") ? `<button id="popBtnToggleRelParA" type="button" class="px-2 py-1 rounded font-semibold text-[10px] cursor-pointer ${m1.relay_paralel_a_closed ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/50' : 'bg-slate-800 text-slate-300 border border-slate-700'}">CH5 PARA (${rpPin("RELAY_PAR_A", 41)}): ${m1.relay_paralel_a_closed ? 'ON' : 'OFF'}</button>` : ""}
                ${rpShow("RELAY_PAR_B") ? `<button id="popBtnToggleRelParB" type="button" class="px-2 py-1 rounded font-semibold text-[10px] cursor-pointer ${m1.relay_paralel_b_closed ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/50' : 'bg-slate-800 text-slate-300 border border-slate-700'}">CH6 PARB (${rpPin("RELAY_PAR_B", 42)}): ${m1.relay_paralel_b_closed ? 'ON' : 'OFF'}</button>` : ""}
              </div>
            </div>
          `;
        } else if (part.id === "relay_failover") {
          const fwRel = (typeof simideFirmwareDisplayProfile === "function") ? simideFirmwareDisplayProfile("mega1") : null;
          const fwKnown = !!(fwRel && fwRel.firmwareKnown);
          const relPin = (sig, legacy) => fwKnown ? (fwRel.pins[sig] || null) : legacy;
          const pSeri = relPin("RELAY_SERI", 31), pParA = relPin("RELAY_PAR_A", 41), pParB = relPin("RELAY_PAR_B", 42);
          liveControlsHtml = `
            <div class="grid grid-cols-1 gap-1.5 border-t border-slate-800 pt-2">
              <button id="popBtnToggleRelSeri" type="button" class="px-2.5 py-1.5 rounded-lg font-semibold flex justify-between items-center cursor-pointer ${m1.relay_seri_open ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}">
                <span>${pSeri ? `Pin ${pSeri}` : "Not used by firmware"} (Series NC):</span><span class="mono font-bold">${m1.relay_seri_open ? 'OPEN (Tripped)' : 'CLOSED (Normal)'}</span>
              </button>
              ${pParA ? `<button id="popBtnToggleRelParA" type="button" class="px-2.5 py-1.5 rounded-lg font-semibold flex justify-between items-center cursor-pointer ${m1.relay_paralel_a_closed ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-slate-800 text-slate-300 border border-slate-700'}">
                <span>Pin ${pParA} (Parallel A):</span><span class="mono font-bold">${m1.relay_paralel_a_closed ? 'CLOSED (Force ON)' : 'OPEN (Idle)'}</span>
              </button>` : ""}
              ${pParB ? `<button id="popBtnToggleRelParB" type="button" class="px-2.5 py-1.5 rounded-lg font-semibold flex justify-between items-center cursor-pointer ${m1.relay_paralel_b_closed ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-slate-800 text-slate-300 border border-slate-700'}">
                <span>Pin ${pParB} (Parallel B):</span><span class="mono font-bold">${m1.relay_paralel_b_closed ? 'CLOSED (Force ON)' : 'OPEN (Idle)'}</span>
              </button>` : `<div class="text-[10px] text-slate-500 px-1">Parallel backup contactors not declared in the loaded firmware.</div>`}
            </div>
          `;
        } else if (part.id === "relay_pumps") {
          liveControlsHtml = `
            <div class="grid grid-cols-2 gap-1.5 border-t border-slate-800 pt-2">
              <button id="popBtnRelPumpA" type="button" class="px-2 py-1.5 rounded-lg font-semibold cursor-pointer ${pA ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">Pump A: ${pA ? 'ON' : 'OFF'}</button>
              <button id="popBtnRelPumpB" type="button" class="px-2 py-1.5 rounded-lg font-semibold cursor-pointer ${pB ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">Pump B: ${pB ? 'ON' : 'OFF'}</button>
            </div>
          `;
        } else {
          liveControlsHtml = `
            <div class="border-t border-slate-800 pt-2">
              <button id="popBtnToggleGenericRelay" type="button" class="w-full py-1.5 rounded-lg font-bold cursor-pointer ${isClosed ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'}">
                ${isClosed ? '[ON] Energized (Click to Release)' : '[OFF] De-energized (Click to Actuate)'}
              </button>
            </div>
          `;
        }

        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-blue-500/40 rounded-lg p-2.5 space-y-2 text-[11px]">
            <div class="flex items-center justify-between">
              <span class="font-bold text-sky-300">⚡ Customizable Relay Module (1–16 Ch)</span>
              <span class="mono text-[10px] px-1.5 py-0.5 rounded bg-blue-950 text-cyan-300 border border-blue-700/50">${curChannels} Relay${curChannels > 1 ? 's' : ''}</span>
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-1">Number of Relay Modules (Channels):</label>
              <div class="flex items-center gap-1 mb-1.5">
                ${[1, 2, 4, 6, 8, 12, 16].map(n => `
                  <button type="button" data-rly-ch="${n}" class="rly-ch-preset flex-1 py-1 rounded mono text-[10px] font-bold cursor-pointer ${curChannels === n ? 'bg-blue-600 text-white border border-sky-300' : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'}">${n}Ch</button>
                `).join("")}
                <input id="popRelayChCountInput" type="number" min="1" max="16" value="${curChannels}" class="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-center text-amber-300 mono text-[11px]" title="Custom Channel Count (1-16)">
              </div>
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">Channel Labels (Comma-Separated):</label>
              <input id="popRelayLabelsInput" type="text" value="${curLabels}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-emerald-300 mono text-[10px]">
            </div>
            <button id="popBtnApplyRelayCustom" type="button" class="w-full py-1.5 px-2 rounded-lg bg-blue-500/25 hover:bg-blue-500/40 text-sky-200 border border-blue-400/50 font-bold text-[11px] cursor-pointer transition">
              Apply Relay Module Channels &amp; Sync Pins
            </button>
            ${liveControlsHtml}
          </div>
        `;

        const applyRelayConfig = (targetChCount) => {
          const numCh = Math.max(1, Math.min(16, parseInt(targetChCount || document.getElementById("popRelayChCountInput")?.value || "8", 10) || 8));
          const rawLbls = (document.getElementById("popRelayLabelsInput")?.value || "").split(",").map(s => s.trim()).filter(Boolean);
          const finalLabels = [];
          for (let i = 0; i < numCh; i++) {
            finalLabels.push(rawLbls[i] || `IN${i + 1}`);
          }
          part.attrs = part.attrs || {};
          part.attrs.channels = String(numCh);
          part.attrs.channelLabels = finalLabels.join(",");
          part.label = `${numCh} Relay Module (5VDC Opto-Isolated)`;

          // Rebuild pins dynamically: Bottom side = [GND, IN1..INn, VCC], Top side = [NO1, COM1, NC1 .. NOn, COMn, NCn]
          const slotW = 72;
          const newW = Math.max(220, 28 + numCh * slotW);
          const newH = 236;
          part.w = newW;
          part.h = newH;
          part.attrs.pinLayoutVer = "3";

          const hdrStep = numCh >= 8 ? 34 : 38;
          const hdrSpan = (numCh + 1) * hdrStep;
          const hdrStart = Math.round((newW - hdrSpan) / 2);

          const builtPins = [
            { name: "GND", side: "bottom", offset: hdrStart, desc: "Relay Module 0V Ground (GND / DC-)" }
          ];
          for (let i = 0; i < numCh; i++) {
            let cleanPin = finalLabels[i].replace(/\s*\([^)]*\)/g, "").replace(/[^A-Za-z0-9_]/g, "").toUpperCase() || `IN${i + 1}`;
            if (cleanPin === "AUX") cleanPin = `IN${i + 1}`;
            builtPins.push({
              name: cleanPin,
              side: "bottom",
              offset: hdrStart + (i + 1) * hdrStep,
              desc: `IN${i + 1} Control Input (${finalLabels[i]})`
            });
          }
          builtPins.push({
            name: "VCC",
            side: "bottom",
            offset: hdrStart + (numCh + 1) * hdrStep,
            desc: "Relay Module +5V Supply (VCC / DC+)"
          });

          for (let i = 0; i < numCh; i++) {
            const sx = 14 + i * slotW;
            const ch = i + 1;
            builtPins.push({ name: `NO${ch}`, side: "top", offset: sx + 14, desc: `CH${ch} Normally Open Contact (NO${ch})` });
            builtPins.push({ name: `COM${ch}`, side: "top", offset: sx + 36, desc: `CH${ch} Common Terminal (COM${ch})` });
            builtPins.push({ name: `NC${ch}`, side: "top", offset: sx + 58, desc: `CH${ch} Normally Closed Contact (NC${ch})` });
          }
          part.pins = builtPins;

          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          openComponentPopover(partId, null, true);
          showToast(`⚡ Configured ${numCh}-Channel Relay Module (${builtPins.length} terminals)!`, "success");
        };

        bodyEl.querySelectorAll(".rly-ch-preset").forEach(btn => {
          btn.addEventListener("click", () => {
            const n = parseInt(btn.getAttribute("data-rly-ch"), 10);
            const inp = document.getElementById("popRelayChCountInput");
            if (inp) inp.value = String(n);
            applyRelayConfig(n);
          });
        });
        document.getElementById("popBtnApplyRelayCustom")?.addEventListener("click", () => applyRelayConfig());

        document.getElementById("popBtnToggleRelSeri")?.addEventListener("click", () => {
          m1.relay_seri_open = m1.relay_seri_open ? 0 : 1;
          updateHardwareUI();
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnToggleRelParA")?.addEventListener("click", () => {
          m1.relay_paralel_a_closed = m1.relay_paralel_a_closed ? 0 : 1;
          updateHardwareUI();
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnToggleRelParB")?.addEventListener("click", () => {
          m1.relay_paralel_b_closed = m1.relay_paralel_b_closed ? 0 : 1;
          updateHardwareUI();
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnRelPumpA")?.addEventListener("click", () => {
          simState.mega1.mode = "MANUAL"; simState.mega2.mode = "MANUAL";
          triggerCanvasPanelButton("pump_a");
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnRelPumpB")?.addEventListener("click", () => {
          simState.mega1.mode = "MANUAL"; simState.mega2.mode = "MANUAL";
          triggerCanvasPanelButton("pump_b");
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnRelPumpSub")?.addEventListener("click", () => {
          simState.mega1.mode = "MANUAL";
          triggerCanvasPanelButton("pump_sub");
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnToggleGenericRelay")?.addEventListener("click", () => {
          part.attrs = part.attrs || {};
          part.attrs.energized = isClosed ? "0" : "1";
          syncDiagramJsonTextFromSchematic();
          openComponentPopover(partId, null, true);
        });
      } },
      operatorPanel({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const isVert = part.type === "part-operator-panel-vertical";
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2 text-[11px]">
            <div class="flex justify-between items-center">
              <span class="text-slate-300 font-semibold">🎛️ Operator Pushbutton Controls:</span>
              <span class="mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">${activeNode.mode}</span>
            </div>
            <div class="flex items-center justify-between bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[10px]">
              <span class="text-slate-400">Panel Layout Style:</span>
              <button id="popBtnToggleOpLayout" type="button" class="px-2 py-0.5 rounded font-bold cursor-pointer ${isVert ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'}">
                ${isVert ? '↕ Vertical Door (Actual)' : '↔ Horizontal (v1)'} — Switch
              </button>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" data-op-btn="oled" class="px-2 py-1.5 rounded bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 font-semibold cursor-pointer">OLED Page / ACK (A0)</button>
              <button type="button" data-op-btn="mode" class="px-2 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-semibold cursor-pointer">AUTO / MANUAL (A1)</button>
              <button type="button" data-op-btn="pump_a" class="px-2 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-semibold cursor-pointer">▶️ Toggle Pump A</button>
              <button type="button" data-op-btn="pump_b" class="px-2 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-semibold cursor-pointer">▶️ Toggle Pump B</button>
              ${!isMega2 ? `<button type="button" data-op-btn="pump_sub" class="col-span-2 px-2 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 font-semibold cursor-pointer">Toggle Submersible Pump (A4)</button>` : ''}
            </div>
          </div>
        `;
        document.getElementById("popBtnToggleOpLayout")?.addEventListener("click", () => {
          if (isVert) {
            part.type = "part-operator-panel";
            part.w = 300;
            part.h = 245;
            part.label = "Operator Pushbutton & Pilot Station (Horizontal v1)";
            const offsets = [32, 80, 128, 176, 224, 270];
            (part.pins || []).forEach((p, idx) => { p.side = "top"; p.offset = offsets[idx] || (30 + idx * 44); });
          } else {
            part.type = "part-operator-panel-vertical";
            part.w = 235;
            part.h = 365;
            part.label = "Operator Pushbutton & Pilot Station (Vertical Door)";
            const offsets = [28, 66, 104, 142, 180, 212];
            (part.pins || []).forEach((p, idx) => { p.side = "top"; p.offset = offsets[idx] || (28 + idx * 36); });
          }
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          openComponentPopover(partId, null, true);
        });
        bodyEl.querySelectorAll("[data-op-btn]").forEach(b => {
          b.addEventListener("click", () => {
            triggerCanvasPanelButton(b.getAttribute("data-op-btn"));
            openComponentPopover(partId, null, true);
          });
        });
      } },
      mcuBoard({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2 text-[11px]">
            <div class="flex justify-between items-center">
              <span class="text-slate-300">MCU Pinout Mode:</span>
              <span class="mono font-bold text-amber-300">${simState.showAllBoardPins ? 'Full (70+ Pins)' : 'Compact (Active Nets)'}</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <button id="popBtnMcuTogglePins" type="button" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-semibold text-xs cursor-pointer">
                ${simState.showAllBoardPins ? 'Compact Pins' : 'Show All Pins'}
              </button>
              <button id="popBtnMcuReset" type="button" class="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 font-semibold text-xs cursor-pointer">
                ↻ Watchdog Reset
              </button>
            </div>
          </div>
        `;
        document.getElementById("popBtnMcuTogglePins")?.addEventListener("click", () => {
          document.getElementById("btnToggleFullPins")?.click();
          openComponentPopover(partId, null, true);
        });
        document.getElementById("popBtnMcuReset")?.addEventListener("click", () => {
          document.getElementById("btnResetMcu")?.click();
          openComponentPopover(partId, null, true);
        });
      } },
      terminalBlock({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const curPinsCsv = (part.pins || []).map(p => p.name).join(", ");
        const curStrip = part.attrs?.strip || "TB-5V/GND";
        const curPoles = parseInt(part.attrs?.poles || String((part.pins || []).length), 10) || (part.pins || []).length;
        const curBusMode = part.attrs?.busMode || "split_5v_gnd";
        const inSub = Boolean(simState.activeSubAssemblyId);
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-amber-500/40 rounded-lg p-2.5 space-y-2 text-[11px]">
            <div class="flex items-center justify-between">
              <span class="font-bold text-amber-300">🔩 Customizable Barrier Terminal Strip</span>
              <span class="mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300">${(part.pins || []).length} Pins (${curPoles}P)</span>
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-1">Number of Terminal Pins / Poles:</label>
              <div class="flex items-center gap-1 mb-1">
                ${[4, 6, 8, 10, 12, 16].map(n => `
                  <button type="button" data-tb-poles="${n}" class="tb-pole-preset flex-1 py-1 rounded mono text-[10px] font-bold cursor-pointer ${(part.pins || []).length === n ? 'bg-amber-500 text-slate-950 border border-amber-200' : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'}">${n}P</button>
                `).join("")}
                <input id="popTbPoleCountInput" type="number" min="1" max="24" value="${(part.pins || []).length}" class="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-center text-amber-300 mono text-[11px]" title="Custom Pin Count (1-24)">
              </div>
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">Internal Parallel Jumper / Bus Mode:</label>
              <select id="popTbBusModeSelect" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-cyan-300 mono text-[10px]">
                <option value="split_5v_gnd" ${curBusMode === "split_5v_gnd" ? "selected" : ""}>Split Parallel Bus (+5V Group &amp; 0V GND Group)</option>
                <option value="all_parallel" ${curBusMode === "all_parallel" ? "selected" : ""}>All Pins Bridged in Parallel (Single Common Bus)</option>
                <option value="independent" ${curBusMode === "independent" ? "selected" : ""}>Independent Feed-Through Poles (No Bridge)</option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">Terminal Strip Designation:</label>
              <input id="popTbStripInput" type="text" value="${curStrip}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white mono text-[11px]">
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">Terminal Pin List (Comma-Separated):</label>
              <input id="popTbPinsCsvInput" type="text" value="${curPinsCsv}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-emerald-300 mono text-[10px]">
            </div>
            <button id="popBtnSyncTbPins" type="button" class="w-full py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 border border-emerald-500/40 font-bold text-[11px] cursor-pointer transition">
              Apply &amp; Sync Terminal Pins ${inSub ? 'to Parent Main Schematic' : ''}
            </button>
          </div>
        `;

        bodyEl.querySelectorAll(".tb-pole-preset").forEach(btn => {
          btn.addEventListener("click", () => {
            const n = parseInt(btn.getAttribute("data-tb-poles"), 10);
            const poleInp = document.getElementById("popTbPoleCountInput");
            if (poleInp) poleInp.value = String(n);
            const mode = document.getElementById("popTbBusModeSelect")?.value || "split_5v_gnd";
            const curCsvNames = (document.getElementById("popTbPinsCsvInput")?.value || "")
              .split(",").map(s => s.trim()).filter(Boolean);
            const genNames = (typeof buildPreservedTerminalPinList === "function")
              ? buildPreservedTerminalPinList(part, n, mode, curCsvNames)
              : curCsvNames;
            const csvInp = document.getElementById("popTbPinsCsvInput");
            if (csvInp) csvInp.value = genNames.join(", ");
            document.getElementById("popBtnSyncTbPins")?.click();
          });
        });

        document.getElementById("popTbPoleCountInput")?.addEventListener("change", (ev) => {
          const n = parseInt(ev.target.value, 10);
          if (!Number.isFinite(n) || n < 1) return;
          const mode = document.getElementById("popTbBusModeSelect")?.value || "split_5v_gnd";
          const curCsvNames = (document.getElementById("popTbPinsCsvInput")?.value || "")
            .split(",").map(s => s.trim()).filter(Boolean);
          if (typeof buildPreservedTerminalPinList === "function") {
            const genNames = buildPreservedTerminalPinList(part, n, mode, curCsvNames);
            const csvInp = document.getElementById("popTbPinsCsvInput");
            if (csvInp) csvInp.value = genNames.join(", ");
          }
        });

        document.getElementById("popBtnSyncTbPins")?.addEventListener("click", () => {
          const newStrip = (document.getElementById("popTbStripInput")?.value || "TB-1").trim();
          const newBusMode = document.getElementById("popTbBusModeSelect")?.value || "split_5v_gnd";
          const rawCsv = (document.getElementById("popTbPinsCsvInput")?.value || "").trim();
          let pinNames = rawCsv.split(",").map(s => s.trim()).filter(Boolean);
          const reqCount = parseInt(document.getElementById("popTbPoleCountInput")?.value || String(pinNames.length), 10);
          if (Number.isFinite(reqCount) && reqCount > 0 && reqCount !== pinNames.length && typeof buildPreservedTerminalPinList === "function") {
            pinNames = buildPreservedTerminalPinList(part, reqCount, newBusMode, pinNames);
          }
          if (pinNames.length === 0) {
            showToast("[WARN] Please specify at least 1 terminal pin name", "warn");
            return;
          }
          part.attrs = part.attrs || {};
          part.attrs.strip = newStrip;
          part.attrs.poles = String(pinNames.length);
          part.attrs.busMode = newBusMode;
          if (newBusMode === "split_5v_gnd") {
            const v5s = pinNames.filter(n => /^(V5|5V|VCC|\+5V)/i.test(n));
            const gnds = pinNames.filter(n => /^(GND|0V)/i.test(n));
            part.attrs.busGroups = `${v5s.join(",")};${gnds.join(",")}`;
          } else if (newBusMode === "all_parallel") {
            part.attrs.busGroups = pinNames.join(",");
          } else {
            part.attrs.busGroups = "";
          }
          syncTerminalBlockPinsToParentSubAssembly(part.id, pinNames, newStrip);
          evaluateCircuitVerification();
          openComponentPopover(partId, null, true);
        });
      } },
      subAssembly({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        const curPinsCsv = (part.pins || []).map(p => p.name).join(", ");
        const curFile = part.sub_file || `sub_${part.id.replace(/^sub_/, "")}.json`;
        bodyEl.innerHTML = `
          <div class="bg-slate-950 border border-amber-500/40 rounded-lg p-2.5 space-y-2 text-[11px]">
            <div class="font-bold text-amber-300">Sub-Assembly Module Configuration</div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">Sub-Assembly Title:</label>
              <input id="popSubTitleInput" type="text" value="${simideA(part.label || part.id)}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white mono text-[11px]">
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">Child JSON Filename:</label>
              <input id="popSubFileInput" type="text" value="${curFile}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-amber-300 mono text-[11px]">
            </div>
            <div>
              <label class="block text-[10px] text-slate-400 mb-0.5">External Harness Pins (Synced with internal TB_EXT):</label>
              <input id="popSubPinsCsvInput" type="text" value="${curPinsCsv}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-emerald-300 mono text-[11px]">
            </div>
            <button id="popBtnApplySubMeta" type="button" class="w-full py-1.5 px-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 border border-cyan-500/40 font-bold text-[11px] cursor-pointer transition">
              Save Update Sub-Assembly &amp; Sync Internal TB_EXT
            </button>
          </div>
        `;
        document.getElementById("popBtnApplySubMeta")?.addEventListener("click", () => {
          const newTitle = (document.getElementById("popSubTitleInput")?.value || part.id).trim();
          let newFile = (document.getElementById("popSubFileInput")?.value || curFile).trim();
          if (!newFile.endsWith(".json")) newFile += ".json";
          const rawCsv = (document.getElementById("popSubPinsCsvInput")?.value || "").trim();
          const pinNames = rawCsv.split(",").map(s => s.trim()).filter(Boolean);
          if (pinNames.length === 0) {
            showToast("[WARN] Please specify at least 1 terminal pin", "warn");
            return;
          }
          part.label = newTitle;
          part.sub_file = newFile;
          if (part.sub_schematic) part.sub_schematic.sub_file = newFile;
          applyPinListToParentSubAssemblyPart(part, pinNames);
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
          openComponentPopover(partId, null, true);
          showToast(`[OK] Updated '${newTitle}' (${newFile}) & synced ${pinNames.length} pins!`, "success");
        });
      } },
      generic({ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }) { {
        if (!part.attrs) part.attrs = {};
        const tag = (typeof resolveWokwiElementTag === "function") ? resolveWokwiElementTag(part) : String(part.type || "");
        const schem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
        const netGraph = (typeof buildSchematicNetGraph === "function") ? buildSchematicNetGraph(schem) : null;
        const pwr = (typeof checkPartPowerContinuity === "function")
          ? checkPartPowerContinuity(part, netGraph, schem?.connections || [])
          : { powered: true, mode: "BENCH_AUTO", cutFault: false };
        const mcuMap = (typeof findConnectedMcuPinsForPart === "function")
          ? findConnectedMcuPinsForPart(part, netGraph)
          : {};
        const telem = (simState.peripheralTelemetry && simState.peripheralTelemetry[part.id]) || { summary: "Ready for simulation" };

        const refreshSimAndPopoverNow = (keepPopover = true) => {
          if (typeof evaluateCanvasHardwarePeripherals === "function") {
            evaluateCanvasHardwarePeripherals(0.05, simState.mega1, simState.mega2, isMega2);
          }
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          if (keepPopover) openComponentPopover(partId, null, true);
        };
        // Slider drags (keepPopover=false) are coalesced into one refresh per animation frame;
        // clicks (keepPopover=true) refresh immediately and drop any pending drag refresh.
        const refreshSimThrottled = simideRafThrottle(() => refreshSimAndPopoverNow(false));
        const refreshSimAndPopover = (keepPopover = true) => {
          if (keepPopover) {
            refreshSimThrottled.cancel();
            refreshSimAndPopoverNow(true);
          } else {
            refreshSimThrottled();
          }
        };

        // Build pin-to-MCU netlist table
        const pinBadgesHtml = (part.pins || []).map(p => {
          const peers = mcuMap[p.name] || [];
          const outInfo = telem.outputs?.[p.name];
          const peerTxt = peers.length > 0 ? peers.join(", ") : "Unconnected";
          const sigBadge = outInfo
            ? `<span class="text-emerald-300 font-bold">${outInfo.digital ? "HIGH" : "LOW"} (${(outInfo.mv / 1000).toFixed(2)}V)</span>`
            : `<span class="text-[10px] ${peers.length > 0 ? "text-slate-400" : "text-slate-500"}">${peers.length > 0 ? "Linked" : "Open"}</span>`;
          // P94: compact pin row — name | peers (full list in tooltip) | state
          return `
            <div class="grid items-center gap-2 text-[10.5px] px-1.5 py-[3px] border-b border-slate-800/70" style="grid-template-columns:64px minmax(0,1fr) auto">
              <span class="mono font-semibold text-amber-300 truncate" title="${simideA(p.name)}">${simideH(p.name)}</span>
              <span class="mono truncate ${peers.length ? 'text-cyan-300' : 'text-slate-500'}" title="${simideA(peerTxt)}">${simideH(peerTxt)}</span>
              ${sigBadge}
            </div>
          `;        }).join("");

        let controlsHtml = "";

        // Category A: Environmental Sensors (DHT22, NTC, DS18B20)
        if (tag === "wokwi-dht22" || tag === "wokwi-ntc-temperature-sensor" || part.type === "board-ds18b20") {
          const curTemp = parseFloat(part.attrs.temperature ?? activeNode.box_temp ?? 28.5);
          const curHum = parseFloat(part.attrs.humidity ?? 65.0);
          const curThr = parseFloat(part.attrs.thresholdTemp ?? 35.0);
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">Temperature Stimulus:</span>
                <strong id="popWokwiTempVal" class="mono text-cyan-300">${curTemp.toFixed(1)} °C</strong>
              </div>
              <input id="popWokwiTempSlider" type="range" min="-20" max="100" step="0.5" value="${curTemp}" class="w-full accent-cyan-400 cursor-pointer">
              ${tag === "wokwi-dht22" ? `
                <div class="flex justify-between text-[11px] pt-1 border-t border-slate-900">
                  <span class="text-slate-400">Relative Humidity (%RH):</span>
                  <strong id="popWokwiHumVal" class="mono text-emerald-300">${curHum.toFixed(1)} %RH</strong>
                </div>
                <input id="popWokwiHumSlider" type="range" min="0" max="100" step="1" value="${curHum}" class="w-full accent-emerald-400 cursor-pointer">
              ` : ""}
              ${tag === "wokwi-ntc-temperature-sensor" ? `
                <div class="flex justify-between text-[11px] pt-1 border-t border-slate-900">
                  <span class="text-slate-400">DO Comparator Threshold:</span>
                  <strong id="popWokwiThrVal" class="mono text-amber-300">${curThr.toFixed(1)} °C</strong>
                </div>
                <input id="popWokwiThrSlider" type="range" min="0" max="90" step="1" value="${curThr}" class="w-full accent-amber-400 cursor-pointer">
              ` : ""}
              <label class="flex items-center justify-between text-[10px] text-slate-300 pt-1 border-t border-slate-900 cursor-pointer">
                <span>Sync with Firmware Panel/ESP32 Temperature</span>
                <input id="popWokwiSyncTempChk" type="checkbox" ${part.attrs.syncBoxTemp !== "0" ? "checked" : ""} class="accent-cyan-400">
              </label>
            </div>
          `;
        }

        // Category B: Optical, Gas, Flame, Sound & Heartbeat Sensors
        else if (
          tag === "wokwi-photoresistor-sensor" ||
          tag === "wokwi-gas-sensor" ||
          tag === "wokwi-flame-sensor" ||
          tag === "wokwi-big-sound-sensor" ||
          tag === "wokwi-small-sound-sensor" ||
          tag === "wokwi-heart-beat-sensor"
        ) {
          const isLdr = tag === "wokwi-photoresistor-sensor";
          const isGas = tag === "wokwi-gas-sensor";
          const isFlame = tag === "wokwi-flame-sensor";
          const isHeart = tag === "wokwi-heart-beat-sensor";
          const propKey = isLdr ? "lux" : (isGas ? "ppm" : (isFlame ? "flamePct" : (isHeart ? "bpm" : "soundDb")));
          const minV = isHeart ? 40 : 0;
          const maxV = isLdr ? 1000 : (isGas ? 1000 : (isHeart ? 180 : 100));
          const defV = isLdr ? 450 : (isGas ? 180 : (isHeart ? 72 : 50));
          const unit = isLdr ? "lux" : (isGas ? "ppm" : (isHeart ? "BPM" : (isFlame ? "% IR" : "dB")));
          const curVal = parseFloat(part.attrs[propKey] ?? defV);
          const curThr = parseFloat(part.attrs.thresholdPct ?? 60);
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">Physical Stimulus (${unit}):</span>
                <strong id="popWokwiEnvVal" class="mono text-cyan-300">${Math.round(curVal)} ${unit}</strong>
              </div>
              <input id="popWokwiEnvSlider" data-prop="${propKey}" data-unit="${unit}" type="range" min="${minV}" max="${maxV}" step="1" value="${curVal}" class="w-full accent-cyan-400 cursor-pointer">
              <div class="flex justify-between text-[11px] pt-1 border-t border-slate-900">
                <span class="text-slate-400">Digital Threshold (DO Trigger):</span>
                <strong id="popWokwiEnvThrVal" class="mono text-amber-300">${Math.round(curThr)}%</strong>
              </div>
              <input id="popWokwiEnvThrSlider" type="range" min="5" max="95" step="1" value="${curThr}" class="w-full accent-amber-400 cursor-pointer">
            </div>
          `;
        }

        // Category C: PIR Motion Sensor
        else if (tag === "wokwi-pir-motion-sensor") {
          const isMotion = part.attrs.motion === "1";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex items-center justify-between text-[11px]">
                <span class="text-slate-400">PIR Motion State:</span>
                <strong class="mono ${isMotion ? 'text-rose-400' : 'text-emerald-300'}">${isMotion ? "🚨 MOTION TRIGGERED (OUT=1)" : "STANDBY (OUT=0)"}</strong>
              </div>
              <button id="popWokwiPirToggleBtn" type="button" class="w-full py-2 px-3 rounded-lg font-bold text-xs cursor-pointer transition border ${isMotion ? 'bg-rose-500/25 border-rose-500/50 text-rose-200' : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'}">
                ${isMotion ? "Clear Motion Stimulus (Return to LOW)" : "Simulate Human / Object Motion (Trigger HIGH)"}
              </button>
            </div>
          `;
        }

        // Category D: HX711 Load Cell & MPU6050 IMU
        else if (tag === "wokwi-hx711") {
          const curKg = parseFloat(part.attrs.weightKg ?? (activeNode.gl * 0.5).toFixed(1));
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">Applied Load Mass:</span>
                <strong id="popWokwiHxVal" class="mono text-cyan-300">${curKg.toFixed(2)} kg</strong>
              </div>
              <input id="popWokwiHxSlider" type="range" min="0" max="200" step="0.5" value="${curKg}" class="w-full accent-cyan-400 cursor-pointer">
              <div class="text-[10px] mono text-slate-400">24-Bit HX711 Raw Frame: <span class="text-amber-300">${Math.round(curKg * 42000)}</span></div>
            </div>
          `;
        }
        else if (tag === "wokwi-mpu6050") {
          const ax = parseFloat(part.attrs.ax ?? 0.02);
          const ay = parseFloat(part.attrs.ay ?? -0.01);
          const az = parseFloat(part.attrs.az ?? 0.98);
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="text-[10px] font-bold text-cyan-300">MPU6050 6-Axis I2C (0x68) Accelerometer</div>
              <div class="grid grid-cols-3 gap-1.5 text-[10px] mono">
                <div><label class="text-slate-400 block">Accel X (g)</label><input id="popMpuAx" type="number" step="0.1" min="-4" max="4" value="${ax}" class="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-cyan-300"></div>
                <div><label class="text-slate-400 block">Accel Y (g)</label><input id="popMpuAy" type="number" step="0.1" min="-4" max="4" value="${ay}" class="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-emerald-300"></div>
                <div><label class="text-slate-400 block">Accel Z (g)</label><input id="popMpuAz" type="number" step="0.1" min="-4" max="4" value="${az}" class="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-amber-300"></div>
              </div>
              <button id="popMpuApplyBtn" type="button" class="w-full py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 border border-cyan-500/40 font-bold text-[11px] cursor-pointer">Apply IMU Vector</button>
            </div>
          `;
        }

        // Category E: Pushbuttons, Slide Switches, Tilt Switch, DIP Switch 8
        else if (tag === "wokwi-pushbutton" || tag === "wokwi-pushbutton-6mm" || tag === "wokwi-tilt-switch" || tag === "wokwi-slide-switch") {
          const isBtn = tag.includes("pushbutton");
          const activeFlag = isBtn ? (part.attrs.pressed === "1") : (part.attrs.value === "1");
          const curColor = part.attrs.color || "green";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex items-center justify-between text-[11px]">
                <span class="text-slate-400">Contact State:</span>
                <strong class="mono ${activeFlag ? 'text-emerald-300' : 'text-slate-400'}">${activeFlag ? "● CLOSED (CONDUCTING)" : "○ OPEN (ISOLATED)"}</strong>
              </div>
              <button id="popWokwiSwToggleBtn" type="button" class="w-full py-2 px-3 rounded-lg font-bold text-xs cursor-pointer transition border ${activeFlag ? 'bg-amber-500/25 border-amber-500/50 text-amber-200' : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'}">
                ${activeFlag ? (isBtn ? "Release Pushbutton (Open Contacts)" : "Switch OFF (Open)") : (isBtn ? "Press & Hold Pushbutton (Close Contacts)" : "Switch ON (Close)")}
              </button>
              ${isBtn ? `
                <div class="flex items-center justify-between text-[10px] pt-1 border-t border-slate-900">
                  <span class="text-slate-400">Cap Color:</span>
                  <div class="flex gap-1.5">
                    ${["green","red","yellow","blue","black","white"].map(c => `<button type="button" data-btn-color="${c}" class="w-4 h-4 rounded-full border ${curColor === c ? 'border-white scale-110' : 'border-slate-600'} cursor-pointer" style="background:${c};"></button>`).join("")}
                  </div>
                </div>
              ` : ""}
            </div>
          `;
        }
        else if (tag === "wokwi-dip-switch-8") {
          const bits = String(part.attrs.values || "0,0,0,0,0,0,0,0").split(",").map(v => v.trim() === "1" ? 1 : 0);
          while (bits.length < 8) bits.push(0);
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="text-[10px] text-slate-400 font-bold">8-Channel DIP Switch Bank (Click to Toggle Bits 1..8):</div>
              <div class="grid grid-cols-8 gap-1">
                ${bits.map((b, idx) => `
                  <button type="button" data-dip-idx="${idx}" class="py-2 rounded font-bold mono text-[10px] cursor-pointer border ${b ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-400'}">
                    <div>#${idx + 1}</div>
                    <div class="mt-0.5">${b ? "ON" : "OF"}</div>
                  </button>
                `).join("")}
              </div>
            </div>
          `;
        }

        // Category F: Potentiometers, KY-040 Rotary Encoder, Analog Joystick
        else if (tag === "wokwi-potentiometer" || tag === "wokwi-slide-potentiometer") {
          const adcVal = parseInt(part.attrs.value ?? "512", 10);
          const volts = ((adcVal / 1023) * 5).toFixed(2);
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">Wiper Position (SIG):</span>
                <strong id="popWokwiPotVal" class="mono text-cyan-300">${volts} V (ADC ${adcVal})</strong>
              </div>
              <input id="popWokwiPotSlider" type="range" min="0" max="1023" step="1" value="${adcVal}" class="w-full accent-cyan-400 cursor-pointer">
              <label class="flex items-center justify-between text-[10px] text-slate-300 pt-1 border-t border-slate-900 cursor-pointer">
                <span>Link Wiper to Tank Water Level (0..${maxTank} cm)</span>
                <input id="popWokwiPotBindTank" type="checkbox" ${part.attrs.bindTankLevel === "1" ? "checked" : ""} class="accent-cyan-400">
              </label>
            </div>
          `;
        }
        else if (tag === "wokwi-ky-040") {
          const cnt = parseInt(part.attrs.counter ?? "0", 10) || 0;
          const sw = part.attrs.swPressed === "1";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between items-center text-[11px]">
                <span class="text-slate-400">Encoder Detent Counter:</span>
                <strong class="mono text-cyan-300 text-sm">${cnt}</strong>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                <button id="popKy040Ccw" type="button" class="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs cursor-pointer border border-slate-700">⟲ CCW (-1)</button>
                <button id="popKy040Sw" type="button" class="py-1.5 rounded ${sw ? 'bg-amber-500/30 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'} font-bold text-xs cursor-pointer border">SW: ${sw ? "DOWN" : "UP"}</button>
                <button id="popKy040Cw" type="button" class="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-xs cursor-pointer border border-slate-700">⟳ CW (+1)</button>
              </div>
            </div>
          `;
        }
        else if (tag === "wokwi-analog-joystick") {
          const hx = parseInt(part.attrs.horz ?? "512", 10);
          const vy = parseInt(part.attrs.vert ?? "512", 10);
          const sel = part.attrs.pressed === "1";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[11px]"><span class="text-slate-400">Horizontal (X-Axis):</span><strong id="popJoyXVal" class="mono text-cyan-300">${hx}</strong></div>
              <input id="popJoyXSlider" type="range" min="0" max="1023" value="${hx}" class="w-full accent-cyan-400 cursor-pointer">
              <div class="flex justify-between text-[11px]"><span class="text-slate-400">Vertical (Y-Axis):</span><strong id="popJoyYVal" class="mono text-emerald-300">${vy}</strong></div>
              <input id="popJoyYSlider" type="range" min="0" max="1023" value="${vy}" class="w-full accent-emerald-400 cursor-pointer">
              <div class="flex gap-1.5 pt-1">
                <button id="popJoyCenterBtn" type="button" class="flex-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer">Center (512, 512)</button>
                <button id="popJoySelBtn" type="button" class="flex-1 py-1.5 rounded border ${sel ? 'bg-amber-500/30 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'} text-[11px] font-bold cursor-pointer">SEL Button: ${sel ? "PRESSED" : "OPEN"}</button>
              </div>
            </div>
          `;
        }

        // Category G: Membrane 4x4 Keypad, Rotary Dialer & IR Remote
        else if (tag === "wokwi-membrane-keypad" || tag === "wokwi-rotary-dialer" || tag === "wokwi-ir-remote") {
          const isIr = tag === "wokwi-ir-remote";
          const keys = isIr
            ? ["PWR","VOL+","FUNC","◀◀","▶||","▶▶","0","VOL-","EQ","1","2","3","4","5","6","7","8","9"]
            : ["1","2","3","A","4","5","6","B","7","8","9","C","*","0","#","D"];
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[10px] mono">
                <span class="text-slate-400">${isIr ? "NEC IR Transmitter:" : "Matrix Keypad Stimulus:"}</span>
                <strong class="text-amber-300">Last: ${part.attrs.lastKey || "None"} ${part.attrs.lastCode ? `(${part.attrs.lastCode})` : ""}</strong>
              </div>
              <div class="grid ${isIr ? 'grid-cols-3' : 'grid-cols-4'} gap-1">
                ${keys.map(k => `
                  <button type="button" data-keypad-btn="${k}" class="py-1.5 rounded bg-slate-900 hover:bg-cyan-500/25 border border-slate-700 hover:border-cyan-400 text-slate-100 font-bold mono text-xs cursor-pointer transition">
                    ${k}
                  </button>
                `).join("")}
              </div>
            </div>
          `;
        }

        // Category H: LEDs, RGB LED, NeoPixels, Bar Graph, 7-Segment, LCD, ILI9341
        else if (tag === "wokwi-led" || part.type === "simide-led") {
          const isLit = part.attrs.lit === "1";
          const curColor = part.attrs.color || "green";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex items-center justify-between text-[11px]">
                <span class="text-slate-400">LED State:</span>
                <strong class="mono ${isLit ? 'text-emerald-300' : 'text-slate-400'}">${isLit ? "● ILLUMINATED (ON)" : "○ DARK (OFF)"}</strong>
              </div>
              <button id="popWokwiLedToggle" type="button" class="w-full py-1.5 rounded-lg font-bold text-xs cursor-pointer border ${isLit ? 'bg-amber-500/25 border-amber-500/50 text-amber-200' : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'}">
                ${isLit ? "Turn LED OFF (Manual Override)" : "Turn LED ON (Manual Override)"}
              </button>
              <div class="flex items-center justify-between text-[10px] pt-1 border-t border-slate-900">
                <span class="text-slate-400">Lens Color:</span>
                <div class="flex gap-1.5">
                  ${["green","red","yellow","blue","orange","white"].map(c => `<button type="button" data-led-color="${c}" class="w-4 h-4 rounded-full border ${curColor === c ? 'border-white scale-110' : 'border-slate-600'} cursor-pointer" style="background:${c};"></button>`).join("")}
                </div>
              </div>
            </div>
          `;
        }
        else if (tag === "wokwi-rgb-led") {
          const r = parseFloat(part.attrs.red ?? "1");
          const g = parseFloat(part.attrs.green ?? "0.5");
          const b = parseFloat(part.attrs.blue ?? "0");
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2 text-[10px] mono">
              <div><div class="flex justify-between"><span class="text-rose-400">Red Channel (R):</span><span>${Math.round(r * 255)}</span></div><input id="popRgbR" type="range" min="0" max="1" step="0.05" value="${r}" class="w-full accent-rose-500 cursor-pointer"></div>
              <div><div class="flex justify-between"><span class="text-emerald-400">Green Channel (G):</span><span>${Math.round(g * 255)}</span></div><input id="popRgbG" type="range" min="0" max="1" step="0.05" value="${g}" class="w-full accent-emerald-500 cursor-pointer"></div>
              <div><div class="flex justify-between"><span class="text-sky-400">Blue Channel (B):</span><span>${Math.round(b * 255)}</span></div><input id="popRgbB" type="range" min="0" max="1" step="0.05" value="${b}" class="w-full accent-sky-500 cursor-pointer"></div>
            </div>
          `;
        }
        else if (tag === "wokwi-lcd1602" || tag === "wokwi-lcd2004" || tag === "wokwi-ili9341" || tag === "wokwi-7segment" || tag === "wokwi-tm1637-7segment" || tag === "wokwi-led-bar-graph") {
          const curLine1 = part.attrs.customLine1 || part.attrs.displayText || "";
          const curLine2 = part.attrs.customLine2 || "";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="text-[10px] font-bold text-cyan-300">Live Display Content (Blank = Auto Firmware Telemetry)</div>
              <input id="popDispLine1" type="text" placeholder="Line 1 / Value (Auto Telemetry)" value="${curLine1.replace(/"/g, "&quot;")}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs mono text-emerald-300">
              ${(tag.includes("lcd") || tag.includes("ili9341")) ? `
                <input id="popDispLine2" type="text" placeholder="Line 2 (Auto GL & Pump State)" value="${curLine2.replace(/"/g, "&quot;")}" class="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs mono text-cyan-300">
              ` : ""}
              <div class="flex gap-1.5">
                <button id="popDispApplyBtn" type="button" class="flex-1 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 border border-cyan-500/40 font-bold text-[11px] cursor-pointer">Update Display</button>
                <button id="popDispAutoBtn" type="button" class="py-1.5 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold cursor-pointer">Auto SCADA</button>
              </div>
            </div>
          `;
        }

        // Category I: Servo, Stepper Motor, A4988, KS2E Relay, Buzzer, Resistor, MicroSD
        else if (tag === "wokwi-servo" || tag === "wokwi-stepper-motor" || tag === "wokwi-biaxial-stepper" || tag === "wokwi-a4988") {
          const isServo = tag === "wokwi-servo";
          const curAng = parseFloat(part.attrs.angle ?? (isServo ? "90" : "0"));
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">${isServo ? "Servo Horn Angle (0..180°):" : "Rotor Shaft Angle (0..360°):"}</span>
                <strong id="popMotorAngVal" class="mono text-cyan-300">${Math.round(curAng)}°</strong>
              </div>
              <input id="popMotorAngSlider" type="range" min="0" max="${isServo ? 180 : 360}" step="1" value="${curAng}" class="w-full accent-cyan-400 cursor-pointer">
              <div class="flex gap-1.5">
                <button id="popMotorModeAuto" type="button" class="flex-1 py-1.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold cursor-pointer">Link to Pump/Valve Flow</button>
                <button id="popMotorModeManual" type="button" class="flex-1 py-1.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold cursor-pointer">Manual Angle Lock</button>
              </div>
            </div>
          `;
        }
        else if (tag === "wokwi-ks2e-m-dc5") {
          const coilOn = part.attrs.coilEnergized === "1";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">DPDT Relay Coil (5V DC):</span>
                <strong class="mono ${coilOn ? 'text-emerald-300' : 'text-slate-400'}">${coilOn ? "ENERGIZED (NO CLOSED)" : "DE-ENERGIZED (NC CLOSED)"}</strong>
              </div>
              <button id="popRelayCoilToggle" type="button" class="w-full py-2 rounded-lg font-bold text-xs cursor-pointer border ${coilOn ? 'bg-amber-500/25 border-amber-500/50 text-amber-200' : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'}">
                ${coilOn ? "De-Energize Coil (Switch to O1/O2 NC)" : "Energize Coil (Switch to S1/S2 NO)"}
              </button>
            </div>
          `;
        }
        else if (tag === "wokwi-resistor") {
          const curOhms = part.attrs.value || "220";
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-2">
              <div class="flex justify-between items-center text-[11px]">
                <span class="text-slate-400">Resistance Value (Ω):</span>
                <select id="popResistorOhmsSelect" class="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs mono text-amber-300">
                  ${["100","220","330","470","1000","2200","4700","10000","47000","100000"].map(v => `<option value="${v}" ${curOhms === v ? "selected" : ""}>${Number(v) >= 1000 ? (Number(v)/1000 + " kΩ") : (v + " Ω")}</option>`).join("")}
                </select>
              </div>
            </div>
          `;
        }
        else if (tag === "wokwi-microsd-card") {
          const logs = (simState.sdCardLogRows || []).slice(-6);
          controlsHtml = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
              <div class="text-[10px] font-bold text-cyan-300">SPI FAT32 Data Logger (/logs/node.csv)</div>
              <pre class="text-[9px] mono bg-slate-900 p-2 rounded border border-slate-800 text-emerald-300 overflow-x-auto max-h-28">${logs.length ? logs.join("\n") : "Waiting for firmware log flush..."}</pre>
            </div>
          `;
        }

        // P94: status + summary in one compact block, pins as a dense list
        const pinCount = (part.pins || []).length;
        bodyEl.innerHTML = `
          <div class="space-y-1.5">
            <div class="rounded px-2 py-1.5 text-[10.5px]" style="background:#141a25;border:1px solid ${pwr.powered ? '#065f46' : '#9f1239'}">
              <div class="flex items-center justify-between gap-2">
                <span class="${pwr.powered ? 'text-emerald-300' : 'text-rose-300'} font-semibold truncate">${pwr.powered ? "⚡ Energized (5.0 V / GND OK)" : (pwr.cutFault ? "✂ De-energized (power/GND wire cut)" : "🔌 Unpowered (check VCC/GND)")}</span>
                <span class="text-[9.5px] text-slate-500 mono shrink-0" title="Power source mode">${simideH(pwr.mode)}</span>
              </div>
              <div class="mono text-cyan-200 truncate" title="${simideA(telem.summary || "")}">${simideH(telem.summary || "Interactive hardware peripheral")}</div>
            </div>
            ${controlsHtml}
            <div>
              <div class="flex items-center justify-between px-1 pb-0.5 text-[10px] text-slate-400"><span class="font-semibold">Pins &amp; connections</span><span>${pinCount}</span></div>
              <div class="max-h-44 overflow-y-auto rounded" style="background:#141a25;border:1px solid #334155">
                ${pinBadgesHtml || '<div class="text-[10px] text-slate-500 px-2 py-1">No pins defined</div>'}
              </div>
            </div>
          </div>
        `;

        // Wire up interactive listeners
        document.getElementById("popWokwiTempSlider")?.addEventListener("input", (e) => {
          part.attrs.temperature = e.target.value;
          const lbl = document.getElementById("popWokwiTempVal");
          if (lbl) lbl.textContent = `${parseFloat(e.target.value).toFixed(1)} °C`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popWokwiHumSlider")?.addEventListener("input", (e) => {
          part.attrs.humidity = e.target.value;
          const lbl = document.getElementById("popWokwiHumVal");
          if (lbl) lbl.textContent = `${parseFloat(e.target.value).toFixed(1)} %RH`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popWokwiThrSlider")?.addEventListener("input", (e) => {
          part.attrs.thresholdTemp = e.target.value;
          const lbl = document.getElementById("popWokwiThrVal");
          if (lbl) lbl.textContent = `${parseFloat(e.target.value).toFixed(1)} °C`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popWokwiSyncTempChk")?.addEventListener("change", (e) => {
          part.attrs.syncBoxTemp = e.target.checked ? "1" : "0";
          refreshSimAndPopover(true);
        });
        document.getElementById("popWokwiEnvSlider")?.addEventListener("input", (e) => {
          const pk = e.target.getAttribute("data-prop") || "levelPct";
          const unit = e.target.getAttribute("data-unit") || "%";
          part.attrs[pk] = e.target.value;
          const lbl = document.getElementById("popWokwiEnvVal");
          if (lbl) lbl.textContent = `${Math.round(parseFloat(e.target.value))} ${unit}`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popWokwiEnvThrSlider")?.addEventListener("input", (e) => {
          part.attrs.thresholdPct = e.target.value;
          const lbl = document.getElementById("popWokwiEnvThrVal");
          if (lbl) lbl.textContent = `${Math.round(parseFloat(e.target.value))}%`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popWokwiPirToggleBtn")?.addEventListener("click", () => {
          part.attrs.motion = part.attrs.motion === "1" ? "0" : "1";
          refreshSimAndPopover(true);
        });
        document.getElementById("popWokwiHxSlider")?.addEventListener("input", (e) => {
          part.attrs.weightKg = e.target.value;
          const lbl = document.getElementById("popWokwiHxVal");
          if (lbl) lbl.textContent = `${parseFloat(e.target.value).toFixed(2)} kg`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popMpuApplyBtn")?.addEventListener("click", () => {
          part.attrs.ax = document.getElementById("popMpuAx")?.value || "0.02";
          part.attrs.ay = document.getElementById("popMpuAy")?.value || "-0.01";
          part.attrs.az = document.getElementById("popMpuAz")?.value || "0.98";
          refreshSimAndPopover(true);
        });
        document.getElementById("popWokwiSwToggleBtn")?.addEventListener("click", () => {
          if (tag.includes("pushbutton")) {
            part.attrs.pressed = part.attrs.pressed === "1" ? "0" : "1";
          } else {
            part.attrs.value = part.attrs.value === "1" ? "0" : "1";
          }
          refreshSimAndPopover(true);
        });
        bodyEl.querySelectorAll("[data-btn-color]").forEach(btn => {
          btn.addEventListener("click", () => {
            part.attrs.color = btn.getAttribute("data-btn-color");
            refreshSimAndPopover(true);
          });
        });
        bodyEl.querySelectorAll("[data-dip-idx]").forEach(btn => {
          btn.addEventListener("click", () => {
            const idx = parseInt(btn.getAttribute("data-dip-idx"), 10);
            const bits = String(part.attrs.values || "0,0,0,0,0,0,0,0").split(",").map(v => v.trim() === "1" ? 1 : 0);
            while (bits.length < 8) bits.push(0);
            bits[idx] = bits[idx] ? 0 : 1;
            part.attrs.values = bits.join(",");
            refreshSimAndPopover(true);
          });
        });
        document.getElementById("popWokwiPotSlider")?.addEventListener("input", (e) => {
          part.attrs.value = e.target.value;
          const v = ((parseInt(e.target.value, 10) / 1023) * 5).toFixed(2);
          const lbl = document.getElementById("popWokwiPotVal");
          if (lbl) lbl.textContent = `${v} V (ADC ${e.target.value})`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popWokwiPotBindTank")?.addEventListener("change", (e) => {
          part.attrs.bindTankLevel = e.target.checked ? "1" : "0";
          refreshSimAndPopover(true);
        });
        document.getElementById("popKy040Ccw")?.addEventListener("click", () => {
          part.attrs.counter = String((parseInt(part.attrs.counter || "0", 10) || 0) - 1);
          refreshSimAndPopover(true);
        });
        document.getElementById("popKy040Cw")?.addEventListener("click", () => {
          part.attrs.counter = String((parseInt(part.attrs.counter || "0", 10) || 0) + 1);
          refreshSimAndPopover(true);
        });
        document.getElementById("popKy040Sw")?.addEventListener("click", () => {
          part.attrs.swPressed = part.attrs.swPressed === "1" ? "0" : "1";
          refreshSimAndPopover(true);
        });
        document.getElementById("popJoyXSlider")?.addEventListener("input", (e) => {
          part.attrs.horz = e.target.value;
          const lbl = document.getElementById("popJoyXVal");
          if (lbl) lbl.textContent = e.target.value;
          refreshSimAndPopover(false);
        });
        document.getElementById("popJoyYSlider")?.addEventListener("input", (e) => {
          part.attrs.vert = e.target.value;
          const lbl = document.getElementById("popJoyYVal");
          if (lbl) lbl.textContent = e.target.value;
          refreshSimAndPopover(false);
        });
        document.getElementById("popJoyCenterBtn")?.addEventListener("click", () => {
          part.attrs.horz = "512";
          part.attrs.vert = "512";
          refreshSimAndPopover(true);
        });
        document.getElementById("popJoySelBtn")?.addEventListener("click", () => {
          part.attrs.pressed = part.attrs.pressed === "1" ? "0" : "1";
          refreshSimAndPopover(true);
        });
        bodyEl.querySelectorAll("[data-keypad-btn]").forEach(btn => {
          btn.addEventListener("click", () => {
            const k = btn.getAttribute("data-keypad-btn");
            part.attrs.lastKey = k;
            part.attrs.keyActive = "1";
            if (tag === "wokwi-ir-remote") {
              const necMap = {
                "PWR":"0x00FFA25D","VOL+":"0x00FF629D","FUNC":"0x00FFE21D",
                "◀◀":"0x00FF22DD","▶||":"0x00FF02FD","▶▶":"0x00FFC23D",
                "0":"0x00FF6897","VOL-":"0x00FFA857","EQ":"0x00FF906F",
                "1":"0x00FF30CF","2":"0x00FF18E7","3":"0x00FF7A85",
                "4":"0x00FF10EF","5":"0x00FF38C7","6":"0x00FF5AA5",
                "7":"0x00FF42BD","8":"0x00FF4AB5","9":"0x00FF52AD"
              };
              const code = necMap[k] || "0x00FF629D";
              part.attrs.lastCode = code;
              if (!simState.irBus) simState.irBus = {};
              simState.irBus.lastKey = k;
              simState.irBus.lastCode = code;
              simState.irBus.lastTs = Date.now();
              if (typeof appendSerialLog === "function") {
                appendSerialLog("MEGA_1", `[IR NEC RX] Key='${k}' Code=${code}`, "text-cyan-300");
              }
            }
            refreshSimAndPopover(true);
          });
        });
        document.getElementById("popWokwiLedToggle")?.addEventListener("click", () => {
          const next = part.attrs.lit === "1" ? "0" : "1";
          part.attrs.lit = next;
          part.attrs.manualLit = next;
          refreshSimAndPopover(true);
        });
        bodyEl.querySelectorAll("[data-led-color]").forEach(btn => {
          btn.addEventListener("click", () => {
            part.attrs.color = btn.getAttribute("data-led-color");
            refreshSimAndPopover(true);
          });
        });
        ["popRgbR","popRgbG","popRgbB"].forEach(id => {
          document.getElementById(id)?.addEventListener("input", () => {
            part.attrs.red = document.getElementById("popRgbR")?.value || "1";
            part.attrs.green = document.getElementById("popRgbG")?.value || "0.5";
            part.attrs.blue = document.getElementById("popRgbB")?.value || "0";
            refreshSimAndPopover(false);
          });
        });
        document.getElementById("popDispApplyBtn")?.addEventListener("click", () => {
          const l1 = document.getElementById("popDispLine1")?.value || "";
          const l2 = document.getElementById("popDispLine2")?.value || "";
          part.attrs.customLine1 = l1;
          part.attrs.displayText = l1;
          part.attrs.displayMode = l1 ? "custom" : "tank_gl";
          if (l2 !== undefined) part.attrs.customLine2 = l2;
          refreshSimAndPopover(true);
        });
        document.getElementById("popDispAutoBtn")?.addEventListener("click", () => {
          delete part.attrs.customLine1;
          delete part.attrs.customLine2;
          delete part.attrs.displayText;
          part.attrs.displayMode = "tank_gl";
          refreshSimAndPopover(true);
        });
        document.getElementById("popMotorAngSlider")?.addEventListener("input", (e) => {
          part.attrs.angle = e.target.value;
          part.attrs.servoMode = "manual";
          part.attrs.stepMode = "manual";
          const lbl = document.getElementById("popMotorAngVal");
          if (lbl) lbl.textContent = `${Math.round(parseFloat(e.target.value))}°`;
          refreshSimAndPopover(false);
        });
        document.getElementById("popMotorModeAuto")?.addEventListener("click", () => {
          part.attrs.servoMode = "auto_valve";
          part.attrs.stepMode = "auto_pump";
          refreshSimAndPopover(true);
        });
        document.getElementById("popMotorModeManual")?.addEventListener("click", () => {
          part.attrs.servoMode = "manual";
          part.attrs.stepMode = "manual_run";
          refreshSimAndPopover(true);
        });
        document.getElementById("popRelayCoilToggle")?.addEventListener("click", () => {
          const next = part.attrs.coilEnergized === "1" ? "0" : "1";
          part.attrs.coilEnergized = next;
          part.attrs.manualCoil = next;
          refreshSimAndPopover(true);
        });
        document.getElementById("popResistorOhmsSelect")?.addEventListener("change", (e) => {
          part.attrs.value = e.target.value;
          refreshSimAndPopover(true);
        });
      } },
    });
