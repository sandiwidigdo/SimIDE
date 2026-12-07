import "./03k_iec_annotations.js";
import { OLED_ERROR_REF, WOKWI_BOARDS, buildCustomSubAssemblySchematic, closeSubAssemblyView, createDefaultSchematic, currentSchematic, ensureSubAssembliesInitializedOnSchematic, getRootMainSchematic, getSubAssemblyMetaForPart, isInternalSubRoleConnected, isPartSubAssembly, openSubAssemblyView, simState, useElectricalStore, useSimulatorStore } from "./02_boards_and_subassembly_presets.js";
import { buildFullMcuPins } from "./02c_wokwi_pin_catalog_and_layout.js";
import { PART_CATALOG_SPECS } from "./02d_schematic_pages_and_part_specs.js";
import { parseAndCompileInoInBrowser } from "./02e_ino_parser_and_wire_roles.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, appendSerialLog, buildSchematicNetGraph, copyTextSafe, getIecDesignatorForPart, isMcuBoardPart, isRoleConnected, showToast } from "./03_canvas_svg_and_wiring.js";
import { resolveWokwiElementTag, sanitizeSimIdeType, syncLiveWokwiElementProps } from "./03b_canvas_part_renderers.js";
import { renderOfflineBoardSvg } from "./03b2_board_svgs_and_iec_symbols.js";
import { computeAllArrangedWirePolylines, getArrangeConfig } from "./03c_canvas_wire_router.js";
import { dragContext } from "./03d_canvas_component_popovers.js";
import { evaluateCircuitVerification } from "./03e_canvas_erc_crossprobe.js";
import { renderSchematicCanvas, simideRenderLiveCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { BOARD_FQBN_MAP, classifyInoRoleAndBoard, detectInoTargetBoard, getDynamicServerTargets, handleTreeNodeClick, loadNodeIntoWorkspace, saveTreeToLocalStorage } from "./05b_project_tree_sidebar.js";
import { simideMarkDiagramDirty } from "./03j_sheets_and_viewports.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideTwin, simideTwinApplyPartAttrs } from "./04e_live_circuit_fx.js";
import { syncPlayPauseButtonUi } from "./05_project_tree_and_node_bundle.js";
import { simideAfterSimStep } from "./04b_signal_trace_and_bus_timing.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SimIdeAvr8Engine, applyPinListToParentSubAssemblyPart, buildPreservedTerminalPinList, closeCreateSubAssemblyModal, createNewCustomSubAssembly, downloadSchematicJsonFile, esp32SignalRouter, jumpToCodeEditorLine, openCreateSubAssemblyModal, pinManager, saveAllNodeJsonFiles, signalRouterMap, simideApplyModelFirmwareDefaults, simideFirmwareDisplayProfile, simideModelFirmware, simideModelParams, simideModelPinActive, simideModelSignalPin, simidePostDiagramSave, simideShowSaveProblem, syncAllFirmwareGutters, syncCodeEditorGutter, syncCodeErrorOverlayScroll, syncFwTargetBoardUi, syncPartLibraryJsonEditor, syncTerminalBlockPinsToParentSubAssembly, toggleFirmwareWindowMaximize;
function simideBind__(name, value) {
  switch (name) {
    case "SimIdeAvr8Engine":
      SimIdeAvr8Engine = value;
      break;
    case "applyPinListToParentSubAssemblyPart":
      applyPinListToParentSubAssemblyPart = value;
      break;
    case "buildPreservedTerminalPinList":
      buildPreservedTerminalPinList = value;
      break;
    case "closeCreateSubAssemblyModal":
      closeCreateSubAssemblyModal = value;
      break;
    case "createNewCustomSubAssembly":
      createNewCustomSubAssembly = value;
      break;
    case "downloadSchematicJsonFile":
      downloadSchematicJsonFile = value;
      break;
    case "esp32SignalRouter":
      esp32SignalRouter = value;
      break;
    case "jumpToCodeEditorLine":
      jumpToCodeEditorLine = value;
      break;
    case "openCreateSubAssemblyModal":
      openCreateSubAssemblyModal = value;
      break;
    case "pinManager":
      pinManager = value;
      break;
    case "saveAllNodeJsonFiles":
      saveAllNodeJsonFiles = value;
      break;
    case "signalRouterMap":
      signalRouterMap = value;
      break;
    case "simideApplyModelFirmwareDefaults":
      simideApplyModelFirmwareDefaults = value;
      break;
    case "simideFirmwareDisplayProfile":
      simideFirmwareDisplayProfile = value;
      break;
    case "simideModelFirmware":
      simideModelFirmware = value;
      break;
    case "simideModelParams":
      simideModelParams = value;
      break;
    case "simideModelPinActive":
      simideModelPinActive = value;
      break;
    case "simideModelSignalPin":
      simideModelSignalPin = value;
      break;
    case "simidePostDiagramSave":
      simidePostDiagramSave = value;
      break;
    case "simideShowSaveProblem":
      simideShowSaveProblem = value;
      break;
    case "syncAllFirmwareGutters":
      syncAllFirmwareGutters = value;
      break;
    case "syncCodeEditorGutter":
      syncCodeEditorGutter = value;
      break;
    case "syncCodeErrorOverlayScroll":
      syncCodeErrorOverlayScroll = value;
      break;
    case "syncFwTargetBoardUi":
      syncFwTargetBoardUi = value;
      break;
    case "syncPartLibraryJsonEditor":
      syncPartLibraryJsonEditor = value;
      break;
    case "syncTerminalBlockPinsToParentSubAssembly":
      syncTerminalBlockPinsToParentSubAssembly = value;
      break;
    case "toggleFirmwareWindowMaximize":
      toggleFirmwareWindowMaximize = value;
      break;
  }
  return value;
}
Object.assign(window, { simideSerializeConnMeta, serializeCleanSchematicObject, refreshJsonSheetSelectDropdown, syncDiagramJsonTextFromSchematic, simidePostDiagramSaveNow, applyDiagramJsonStringToSchematic, ledcSignalForChannel, rmtSignalForChannel, signalNameFromId, checkPartPowerContinuity, findConnectedMcuPinsForPart, evaluateCanvasHardwarePeripherals, stepFirmwareSimulation, simideOledMcuPartId, simideOledPinStateText, drawGenericOledPages, drawOledScreen, initBoardsDropdown, renderWokwiBoardElement, renderMega2LampBanks, updateHardwareUI, simideSetUiText, simideSetUiShown, syncFirmwareDrivenStatusPanel, isNodeTargetOnlineInTree, renderClusterCards, updateCodeAndConfigEditors, updateDashLinkUi, pushTelemetryToLocalDashboard, executeSerialCommand, syncFaultCheckboxes });
Object.defineProperties(window, {
  simideDiagramSaveChains: { configurable: true, get: () => simideDiagramSaveChains, set: (v) => simideWindowValue("simideDiagramSaveChains", v) },
  pendingCreateSubNodeId: { configurable: true, get: () => pendingCreateSubNodeId, set: (v) => { pendingCreateSubNodeId = v; } },
  ESP32_SIGNAL_IDS: { configurable: true, get: () => ESP32_SIGNAL_IDS, set: (v) => simideWindowValue("ESP32_SIGNAL_IDS", v) },
  SimIdeSignalRouter: { configurable: true, get: () => SimIdeSignalRouter, set: (v) => simideWindowValue("SimIdeSignalRouter", v) },
  SimIdePinManager: { configurable: true, get: () => SimIdePinManager, set: (v) => simideWindowValue("SimIdePinManager", v) },
  PartSimulationRegistry: { configurable: true, get: () => PartSimulationRegistry, set: (v) => simideWindowValue("PartSimulationRegistry", v) },
  simideTorenSwitchMirror: { configurable: true, get: () => simideTorenSwitchMirror, set: (v) => simideWindowValue("simideTorenSwitchMirror", v) },
  FW_EDITOR_IDS: { configurable: true, get: () => FW_EDITOR_IDS, set: (v) => simideWindowValue("FW_EDITOR_IDS", v) },
  SIMIDE_SERIAL_COMMANDS: { configurable: true, get: () => SIMIDE_SERIAL_COMMANDS, set: (v) => simideWindowValue("SIMIDE_SERIAL_COMMANDS", v) },
});
// SimIDE Studio v3.0 — Module 04: 2-Way JSON Sync, Firmware Simulator, OLED & HIL Telemetry
    // ========================================================================
    // 8B. FIRMWARE PIN-USAGE EXTRACTOR, BOARD PIN CATALOGUE & FIRMWARE CHECK RUN
    // ------------------------------------------------------------------------
    // Universal: works for ANY Arduino-style sketch, not only the sample project.
    // simideExtractFirmwarePinUsage(code, boardId) strips comments/strings, skips
    // inactive #if/#ifdef blocks, resolves #define / const / simple global pin
    // constants, A0..A15 names and board bus pins, then records every pin used by
    // pinMode/digitalRead/digitalWrite/analogRead/analogWrite/ledc*/attachInterrupt/
    // tone/pulseIn/shiftIn/shiftOut/gpio_*/SerialN.begin/Wire/SPI and common pin
    // libraries. Results are cached by (code hash, boardId) and are READ-ONLY.
    // This block is pure (no DOM / simState): tests_js/ loads it via a vm sandbox
    // between the @@SIMIDE_FW_PIN_USAGE markers.
    // ========================================================================
    // @@SIMIDE_FW_PIN_USAGE_BEGIN
    window.simideEsmPublish("firmware_pin_usage"); // pure core: src/modules/firmware_pin_usage.mjs (P148 CLEAN-4b)
    // @@SIMIDE_FW_PIN_USAGE_END

    // ------------------------------------------------------------------------
    // 8C. Browser glue: firmware-driven behavioural model + firmware Check run rule
    // ------------------------------------------------------------------------
    // The behavioural model (m1/m2 state machines below) only reads or drives an MCU
    // pin when the firmware currently loaded for that MCU uses it. Model signals are
    // bound to firmware SYMBOLS; the pin number always comes from the firmware.
    // Literal fallback pins are used ONLY when no firmware source is available for
    // the MCU (empty project tree), which keeps the previous behaviour in that case.
    (function () {
      const SIMIDE_MODEL_SIGNAL_BINDINGS = {
        PUMP_A: ["PUMP_TRA", "PUMP_TR_A", "PUMP_TR_LAB_A"],
        PUMP_B: ["PUMP_TRB", "PUMP_TR_B", "PUMP_TR_LAB_B"],
        PUMP_SUB: ["PUMP_SUB"],
        RELAY_SERI: ["RELAY_SERI_TR", "RELAY_SERI"],
        RELAY_PAR_A: ["RELAY_PARALEL_A", "RELAY_PARALLEL_A"],
        RELAY_PAR_B: ["RELAY_PARALEL_B", "RELAY_PARALLEL_B"],
        PANEL_FAN: ["FAN_PIN", "FAN_RELAY"],
        HEARTBEAT_LED: ["LED_BUILTIN"],
        FLOW_A: ["FLOW_A", "FLOW_TR_LAB_A"],
        FLOW_B: ["FLOW_B", "FLOW_TR_LAB_B"],
        FLOW_C: ["FLOW_C"],
        TOREN_FLOAT: ["TOREN", "TOREN_FLOAT", "TOREN_FLOAT_PIN"],
        ESP_STATUS_LED: ["LED_PIN", "STATUS_LED_PIN", "STATUS_LED", "LED_BUILTIN"],
        ESP_FAN: ["FAN_RELAY_PIN", "FAN_PIN"],
        SOL_A: ["SOL_A", "SOL_TR_LAB_A"],
        SOL_B: ["SOL_B", "SOL_TR_LAB_B"],
        US1: ["ECHO1", "TRIG1"],
        US2: ["ECHO2", "TRIG2"],
        PRESSURE_SW: ["PRESSURE_SWITCH_PIN", "PRESSURE_SWITCH", "PRESS_SW"]
      };
      window.SIMIDE_MODEL_SIGNAL_BINDINGS = SIMIDE_MODEL_SIGNAL_BINDINGS;

      function projectNodes() {
        try {
          return (simState.projectTree && Array.isArray(simState.projectTree.nodes)) ? simState.projectTree.nodes : [];
        } catch (e) {
          return [];
        }
      }
      function activeProjectNode() {
        const nodes = projectNodes();
        const id = (typeof simState !== "undefined" && simState.projectTree) ? simState.projectTree.active_node_id : null;
        return nodes.find(n => n && n.id === id) || null;
      }
      function nodeForTarget(targetKey) {
        const nodes = projectNodes();
        return nodes.find(n => n && n.target_key === targetKey)
          || nodes.find(n => n && n.id === "node_" + targetKey)
          || ((typeof simState !== "undefined" && simState.activePreset === targetKey) ? activeProjectNode() : null);
      }

      const modelMemo = Object.create(null);
      // Firmware currently loaded for the model target ("mega1"/"mega2") and role ("mcu"/"bridge").
      function modelFirmware(targetKey, role) {
        const node = nodeForTarget(targetKey);
        if (!node) return null;
        const isBridge = role === "bridge";
        const files = Array.isArray(node.ino_files) ? node.ino_files : [];
        const item = files.find(x => x && x.active && x.role === (isBridge ? "bridge" : "mcu") && x.content) || null;
        const code = (isBridge ? node.companion_ino_content : node.ino_content) || (item && item.content) || "";
        if (!code) return null;
        const filename = String((isBridge ? node.companion_ino_file : node.ino_file) || (item && item.filename) || "").split(/[\\/]/).pop();
        const memoKey = targetKey + "#" + (isBridge ? "bridge" : "mcu");
        const memo = modelMemo[memoKey];
        if (memo && memo.code === code && memo.filename === filename && memo.nodeBoard === node.board_id) return memo;
        let boardId = isBridge ? ((item && item.board_id) || "") : (node.board_id || (typeof simState !== "undefined" ? simState.activeBoardId : "") || "");
        if (isBridge && !boardId && typeof classifyInoRoleAndBoard === "function") {
          try { boardId = (classifyInoRoleAndBoard(filename, code, node.board_id) || {}).board_id || ""; } catch (e) { boardId = ""; }
        }
        const usage = window.simideExtractFirmwarePinUsage(code, boardId);
        const rec = { code, filename, boardId, nodeBoard: node.board_id, usage };
        modelMemo[memoKey] = rec;
        return rec;
      }
      function modelFirmwareUsage(targetKey, role) {
        const fw = modelFirmware(targetKey, role || "mcu");
        return fw ? fw.usage : null;
      }
      // Pin key the model must use for a signal, or null = do not read/drive it.
      function modelSignalPin(targetKey, role, signalKey, legacyPin) {
        const usage = modelFirmwareUsage(targetKey, role);
        if (!usage) return (legacyPin === undefined || legacyPin === null) ? null : String(legacyPin);
        return window.simideFirmwarePinForSymbols(usage, SIMIDE_MODEL_SIGNAL_BINDINGS[signalKey] || [signalKey]);
      }
      // true when the loaded firmware uses this literal pin (always true when no firmware source is known).
      function modelPinActive(targetKey, role, pin, access) {
        const usage = modelFirmwareUsage(targetKey, role);
        if (!usage) return true;
        const e = usage.pins[String(pin)];
        if (!e) return false;
        if (access === "read") return e.reads || e.modes.includes("INPUT") || e.modes.includes("INPUT_PULLUP") || e.modes.includes("ANALOG");
        if (access === "write") return e.writes || e.modes.includes("OUTPUT") || e.modes.includes("PWM");
        return true;
      }
      function modelFirmwareNumber(targetKey, role, names, fallback) {
        return window.simideFirmwareNumber(modelFirmwareUsage(targetKey, role), names, fallback);
      }

      // Per-target model parameters derived from the firmware (#define / const / global initialisers).
      // Literal fallbacks are the values of the sample firmware and apply only when the firmware does not define them.
      function modelParams(targetKey) {
        const mcu = modelFirmwareUsage(targetKey, "mcu");
        const brg = modelFirmwareUsage(targetKey, "bridge");
        const memoKey = targetKey + "#params";
        const memo = modelMemo[memoKey];
        if (memo && memo.mcu === mcu && memo.brg === brg) return memo.params;
        const num = window.simideFirmwareNumber;
        const params = {
          firmwareKnown: !!mcu,
          noFlowTimeoutS: num(mcu, ["NO_FLOW_TIMEOUT"], 20000) / 1000,
          radarStuckOffS: num(mcu, ["RADAR_STUCK_OFF_TRIGGER_MS", "RADAR_STUCK_OFF_TRIGGER_DEF"], 100000) / 1000,
          radarStuckOnS: num(mcu, ["RADAR_STUCK_ON_DELAY_MS"], 60000) / 1000,
          // failover / flow-retry timing (updateOverrideStateMachine, handleFlowErrorTransferA/B)
          verifyFlowDelayS: num(mcu, ["VERIFY_FLOW_DELAY_MS"], 10000) / 1000,
          retryCooldownS: num(mcu, ["RETRY_COOLDOWN_MS"], 20000) / 1000,
          flowCooldownS: num(mcu, ["PUMP_RETRY_COOLDOWN_MS", "FLOW_ERROR_COOLDOWN_DEF"], 30000) / 1000,
          pumpTestS: num(mcu, ["PUMP_TEST_DURATION_MS", "PUMP_TEST_DURATION_DEF"], 20000) / 1000,
          runningLostS: num(mcu, ["PUMP_RUNNING_LOST_MS"], 20000) / 1000,
          emergencyClearS: num(mcu, ["EMERGENCY_CLEAR_MS"], 30000) / 1000,
          failAlarmReturnS: num(mcu, ["FAIL_ALARM_RETURN_MS"], 60000) / 1000,
          fanHystC: num(mcu, ["FAN_HYSTERESIS_C", "FAN_HYSTERESIS"], 2),
          espFanHystC: num(brg, ["FAN_HYSTERESIS"], 3),
          tankHeightCm: num(mcu, ["TANK_HEIGHT_CM"], targetKey === "mega2" ? 200 : 260),
          // capabilities: which parts of the project model the firmware actually relies on
          legacyFloat: modelSignalPin(targetKey, "mcu", "TOREN_FLOAT", "5") !== null,
          parRelayA: modelSignalPin(targetKey, "mcu", "RELAY_PAR_A", "41") !== null,
          parRelayB: modelSignalPin(targetKey, "mcu", "RELAY_PAR_B", "42") !== null,
          pumpSub: modelSignalPin(targetKey, "mcu", "PUMP_SUB", "28") !== null,
          pumpAB: modelSignalPin(targetKey, "mcu", "PUMP_A", "26") !== null || modelSignalPin(targetKey, "mcu", "PUMP_B", "27") !== null,
          lt5Declared: !mcu || window.simideFirmwareDeclares(mcu, "toren_lt5_level")
        };
        modelMemo[memoKey] = { mcu, brg, params };
        return params;
      }

      // Apply firmware initial values to the model state when the firmware value changes
      // (first load or edited initialiser); serial SET commands keep working in between.
      const THRESHOLD_FIELDS = {
        mcu: [
          ["low_level", ["GL_LOW_THRESHOLD", "LT_LOW_THRESHOLD"]],
          ["high_level", ["GL_HIGH_THRESHOLD", "LT_HIGH_THRESHOLD"]],
          ["safe_level", ["GL_SAFE_THRESHOLD", "LT_SAFE_THRESHOLD"]],
          ["fan_threshold", ["FAN_THRESHOLD", "FAN_TEMP_THRESHOLD"]],
          ["toren_lt5_low", ["TOREN_LT5_LOW_THRESHOLD"]],
          ["toren_lt5_high", ["TOREN_LT5_HIGH_THRESHOLD"]],
          ["retry_max", ["PUMP_MAX_RETRY_COUNT", "MAX_FLOW_RETRY_DEF"]]
        ],
        bridge: [
          ["esp32_fan_threshold", ["DEFAULT_FAN_THRESHOLD"]],
          ["esp32_temp_alarm_th", ["DEFAULT_ALARM_THRESHOLD"]]
        ]
      };
      const appliedDefaults = Object.create(null);
      function applyModelFirmwareDefaults(targetKey, state) {
        if (!state) return false;
        let changed = false;
        ["mcu", "bridge"].forEach(role => {
          const usage = modelFirmwareUsage(targetKey, role);
          if (!usage) return;
          THRESHOLD_FIELDS[role].forEach(([field, names]) => {
            const v = window.simideFirmwareNumber(usage, names, null);
            if (v === null) return;
            const k = targetKey + "." + field;
            if (appliedDefaults[k] === v) return;
            appliedDefaults[k] = v;
            if (state[field] !== v) { state[field] = v; changed = true; }
          });
        });
        if (changed && typeof document !== "undefined") {
          const setTxt = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.textContent = v; };
          if (targetKey === "mega1") { setTxt("lblM1Low", state.low_level); setTxt("lblM1High", state.high_level); }
          if (targetKey === "mega2") { setTxt("lblM2High", state.high_level); setTxt("lblM2Safe", state.safe_level); }
        }
        return changed;
      }

      // Display profile: which status rows the OLED pages / status panel may show for a model target.
      //  "none"    no firmware source -> universal view ("no firmware")
      //  "generic" firmware does not declare the sample-model pump symbols -> universal I/O view
      //  "float"   firmware reads a float-switch symbol (v22.x TOREN pin)
      //  "lt5"     firmware declares toren_lt5_level and no float switch (v23.0: level from Mega 2)
      //  "pumps"   pump symbols only
      const DISPLAY_SIGNALS = ["PUMP_A", "PUMP_B", "PUMP_SUB", "FLOW_A", "FLOW_B", "FLOW_C", "SOL_A", "SOL_B", "US1", "US2",
        "RELAY_SERI", "RELAY_PAR_A", "RELAY_PAR_B", "TOREN_FLOAT", "PRESSURE_SW", "PANEL_FAN"];
      function firmwareDisplayProfile(targetKey) {
        const fw = modelFirmware(targetKey, "mcu");
        const usage = fw ? fw.usage : null;
        const memoKey = targetKey + "#display";
        const memo = modelMemo[memoKey];
        if (memo && memo.usage === usage) return memo.view;
        const pins = {};
        DISPLAY_SIGNALS.forEach(k => { pins[k] = usage ? window.simideFirmwarePinForSymbols(usage, SIMIDE_MODEL_SIGNAL_BINDINGS[k] || [k]) : null; });
        const decl = nm => !!usage && window.simideFirmwareDeclares(usage, nm);
        const sample = !!(pins.PUMP_A || pins.PUMP_B);
        const lt5 = decl("toren_lt5_level");
        const profile = !usage ? "none" : (!sample ? "generic" : (pins.TOREN_FLOAT ? "float" : (lt5 ? "lt5" : "pumps")));
        const busPin = bus => {
          if (!usage) return null;
          const k = Object.keys(usage.pins).find(pk => usage.pins[pk].buses.includes(bus));
          return k ? usage.pins[k].label : null;
        };
        const io = pred => (usage ? Object.keys(usage.pins).map(k => usage.pins[k]) : [])
          .filter(e => !e.implicit && !e.onboard && !e.buses.length && pred(e))
          .map(e => ({ pin: e.pin, label: e.label, symbol: e.symbols[0] || e.label, analog: e.modes.includes("ANALOG"), pwm: e.modes.includes("PWM") }));
        const view = {
          targetKey, profile, sample, lt5, firmwareKnown: !!usage, file: fw ? (fw.filename || "firmware.ino") : "",
          pins,
          groundLevel: decl("groundLevel") || decl("ground_level"),
          thresholds: !!usage && window.simideFirmwareNumber(usage, ["GL_LOW_THRESHOLD", "LT_LOW_THRESHOLD"], null) !== null,
          i2c: { sda: busPin("Wire SDA"), scl: busPin("Wire SCL") },
          outputs: io(e => e.writes || e.modes.includes("OUTPUT") || e.modes.includes("PWM")),
          inputs: io(e => !(e.writes || e.modes.includes("OUTPUT") || e.modes.includes("PWM")) && (e.reads || e.modes.length > 0))
        };
        modelMemo[memoKey] = { usage, view };
        return view;
      }
      window.simideFirmwareDisplayProfile = simideBind__("simideFirmwareDisplayProfile", firmwareDisplayProfile);

      window.simideModelFirmware = simideBind__("simideModelFirmware", modelFirmware);
      window.simideModelFirmwareUsage = modelFirmwareUsage;
      window.simideModelSignalPin = simideBind__("simideModelSignalPin", modelSignalPin);
      window.simideModelPinActive = simideBind__("simideModelPinActive", modelPinActive);
      window.simideModelFirmwareNumber = modelFirmwareNumber;
      window.simideModelParams = simideBind__("simideModelParams", modelParams);
      window.simideApplyModelFirmwareDefaults = simideBind__("simideApplyModelFirmwareDefaults", applyModelFirmwareDefaults);

      // Check run rule (registry consumed by computeLiveErcSummary in src/03).
      // ERC-FW-001 wired-but-undeclared, ERC-FW-002 declared-but-unwired, ERC-FW-003 invalid/flash pin.
      function simideFirmwarePinErcRule(ctx) {
        try {
          const c = ctx || {};
          const schem = c.schematic || ((typeof currentSchematic !== "undefined") ? currentSchematic : null);
          if (!schem || !Array.isArray(schem.parts)) return [];
          const an = c.activeNode;
          const node = (an && (an.ino_content !== undefined || an.ino_file || Array.isArray(an.ino_files))) ? an : activeProjectNode();
          if (!node) return [];
          const designator = p => {
            try {
              return (typeof getIecDesignatorForPart === "function") ? ((getIecDesignatorForPart(p) || {}).code || p.id) : p.id;
            } catch (e) {
              return p.id;
            }
          };
          return window.simideBuildFirmwarePinErcMessages(schem, {
            resolveFirmware: p => window.simideResolvePartFirmware(p, node, schem.parts),
            designator
          });
        } catch (err) {
          return [];
        }
      }
      simideFirmwarePinErcRule.ruleId = "simide-firmware-pin-usage";
      window.SIMIDE_ERC_RULES = window.SIMIDE_ERC_RULES || [];
      if (!window.SIMIDE_ERC_RULES.some(r => r && r.ruleId === simideFirmwarePinErcRule.ruleId)) {
        window.SIMIDE_ERC_RULES.push(simideFirmwarePinErcRule);
      }
    })();

    // ========================================================================
    // 9. 2-WAY DIAGRAM.JSON SYNC
    // ========================================================================
    // Conductor meta written to diagram.json. Request 53: manual routes (custom route + waypoints per view), the
    // route lock and the schematic display mode are kept — before, every manual route was lost on reload.
    export function simideSerializeConnMeta(m) {
      const meta = m || {};
      const out = { id: meta.id, label: meta.label, role: meta.role, cut: !!meta.cut };
      if (meta.schemDisplay) out.schemDisplay = meta.schemDisplay;
      if (meta.schemCustomRoute && Array.isArray(meta.schemWaypoints) && meta.schemWaypoints.length >= 2) {
        out.schemCustomRoute = true;
        out.schemWaypoints = meta.schemWaypoints.map(p => [Math.round(Number(p[0]) || 0), Math.round(Number(p[1]) || 0)]);
      }
      if (meta.customRoute) out.customRoute = true;
      if (meta.schemLocked === true) out.schemLocked = true;
      if (meta.locked === true) out.locked = true;
      return out;
    }
    window.simideSerializeConnMeta = simideSerializeConnMeta;

    /** @param {SimideSchematic} schem @param {boolean} [includeEmbeddedSub] @returns {SimideSchematic} */
    export function serializeCleanSchematicObject(schem, includeEmbeddedSub = true) {
      if (!schem) return { version: 1, editor: "simide", parts: [], connections: [] };
      const out = {
        version: 1,
        author: schem.author || "Sandi Widigdo - SimIDE — Microcontroller Studio",
        editor: "simide"
      };
      if (schem.sub_id) out.sub_id = schem.sub_id;
      if (schem.sub_file) out.sub_file = schem.sub_file;
      if (Array.isArray(schem.schemPages) && schem.schemPages.length > 0) {
        out.schemPages = JSON.parse(JSON.stringify(schem.schemPages));
        out.activeSchemPageId = schem.activeSchemPageId || schem.schemPages[0].id;
      }
      // schema v2 (Request 35): frame settings (was lost on reload before), named views, converted layouts, rev and
      // every root key this build does not know (an older/newer file never loses data by passing through here).
      if (includeEmbeddedSub) out.schema_version = window.SIMIDE_DIAGRAM_SCHEMA || 2;
      if (schem.pageFrame && typeof schem.pageFrame === "object") out.pageFrame = JSON.parse(JSON.stringify(schem.pageFrame));
      if (Array.isArray(schem.namedViews)) out.namedViews = JSON.parse(JSON.stringify(schem.namedViews));
      if (Array.isArray(schem.cables) && schem.cables.length) out.cables = JSON.parse(JSON.stringify(schem.cables)); // BENCH-6 (P97)
      if (schem.conductorStyle && typeof schem.conductorStyle === "object") out.conductorStyle = JSON.parse(JSON.stringify(schem.conductorStyle)); // Request 52
      if (schem.legacy_layouts && typeof schem.legacy_layouts === "object") out.legacy_layouts = JSON.parse(JSON.stringify(schem.legacy_layouts));
      if (Number.isFinite(Number(schem.rev)) && schem.rev !== undefined) out.rev = Number(schem.rev);
      if (schem.__extraRoot && typeof schem.__extraRoot === "object") Object.keys(schem.__extraRoot).forEach(k => { if (!(k in out)) out[k] = JSON.parse(JSON.stringify(schem.__extraRoot[k])); });
      if (includeEmbeddedSub) {
        const subParts = (schem.parts || []).filter(p => isPartSubAssembly(p));
        out.sub_assemblies = subParts.map(p => {
          const meta = getSubAssemblyMetaForPart(p);
          const fn = p.sub_file || (meta ? meta.filename : `sub_${p.id}.json`);
          return {
            id: p.id,
            sub_file: fn,
            title: p.label || (meta ? meta.title : p.id),
            pins: (p.pins || []).map(pin => pin.name),
            parts_count: p.sub_schematic?.parts?.length || 0,
            nets_count: p.sub_schematic?.connections?.length || 0
          };
        });
        // Paper Layouts are gone (converted into pages, schema v2): nothing to write here any more.
        const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
        if (actNode) {
          out.node_manifest = {
            master_bundle_file: "node_project.simide.json",
            node_id: actNode.id,
            node_name: actNode.name,
            folder: actNode.folder || actNode.name,
            target_key: actNode.target_key || "mega1",
            board_id: actNode.board_id || "simide-arduino-mega",
            ino_file: actNode.ino_file || "",
            companion_ino_file: actNode.companion_ino_file || "",
            diagram_file: actNode.diagram_file || "diagram.json",
            sub_assembly_files: out.sub_assemblies.map(s => s.sub_file),
            pio_file: actNode.pio_file || "platformio.ini",
            toml_file: actNode.toml_file || "simide.toml"
          };
        }
      }
      out.parts = (schem.parts || []).map(p => {
        const item = {
          type: p.type,
          id: p.id,
          label: p.label,
          top: p.top,
          left: p.left,
          w: p.w,
          h: p.h,
          schemPageId: p.schemPageId || p.attrs?.schemPageId || "page_1",
          attrs: p.attrs || {}
        };
        if (Array.isArray(p.pins) && p.pins.length > 0) {
          item.pins = p.pins;
        }
        if (includeEmbeddedSub && isPartSubAssembly(p) && p.sub_schematic) {
          const meta = getSubAssemblyMetaForPart(p);
          item.sub_file = p.sub_file || (meta ? meta.filename : `sub_${p.id}.json`);
          item.sub_schematic = serializeCleanSchematicObject(p.sub_schematic, false);
        }
        return item;
      });
      out.connections = (schem.connections || []).map(c => [
        c[0],
        c[1],
        c[2] || "#22d3ee",
        c[3] || [],
        simideSerializeConnMeta(c[4])
      ]);
      return out;
    }

    window.applyPinListToParentSubAssemblyPart = simideBind__("applyPinListToParentSubAssemblyPart", function(parentPart, pinNames) {
      if (!parentPart || !Array.isArray(pinNames) || pinNames.length === 0) return;
      const half = Math.ceil(pinNames.length / 2);
      const newH = Math.max(150, half * 36 + 44);
      parentPart.h = newH;
      parentPart.pins = pinNames.map((pName, idx) => {
        const isLeft = idx < half;
        const sideIdx = isLeft ? idx : (idx - half);
        return {
          name: pName,
          side: isLeft ? "left" : "right",
          offset: 34 + sideIdx * 34,
          desc: `Sub-Assembly Harness Terminal ${pName}`
        };
      });
      if (parentPart.sub_schematic && Array.isArray(parentPart.sub_schematic.parts)) {
        const tbPart = parentPart.sub_schematic.parts.find(x => x.type === "part-terminal-block");
        if (tbPart) {
          tbPart.h = Math.max(180, pinNames.length * 36 + 45);
          tbPart.attrs = tbPart.attrs || {};
          tbPart.attrs.poles = String(pinNames.length);
          tbPart.pins = pinNames.map((pName, idx) => ({
            name: pName,
            side: "right",
            offset: 34 + idx * 34,
            desc: `External Harness Pin ${pName} (Synced with Main Schematic)`
          }));
        }
      }
    });

    window.buildPreservedTerminalPinList = simideBind__("buildPreservedTerminalPinList", function(tbPart, targetCount, busMode = "split_5v_gnd", seedPinNames = null) {
      const n = Math.max(1, Math.min(48, parseInt(targetCount, 10) || 8));
      const existingNames = Array.isArray(seedPinNames) && seedPinNames.length > 0
        ? seedPinNames.slice()
        : ((tbPart?.pins || []).map(p => p.name));

      // Collect all pin names on tbPart that currently have active wire connections so they are NEVER lost!
      const connectedPinSet = new Set();
      if (tbPart && Array.isArray(currentSchematic?.connections)) {
        const prefix = `${tbPart.id}:`;
        currentSchematic.connections.forEach(c => {
          if (String(c[0]).startsWith(prefix)) connectedPinSet.add(String(c[0]).slice(prefix.length));
          if (String(c[1]).startsWith(prefix)) connectedPinSet.add(String(c[1]).slice(prefix.length));
        });
      }
      connectedPinSet.forEach(cp => {
        if (!existingNames.includes(cp)) existingNames.push(cp);
      });

      const pickUniqueName = (prefix, startIdx, usedSet) => {
        let idx = startIdx;
        while (usedSet.has(`${prefix}${idx}`)) idx++;
        const name = `${prefix}${idx}`;
        usedSet.add(name);
        return name;
      };

      const trimPreservingConnected = (arr, limit) => {
        if (arr.length <= limit) return arr.slice();
        const connItems = arr.filter(x => connectedPinSet.has(x));
        const unconnItems = arr.filter(x => !connectedPinSet.has(x));
        const kept = connItems.concat(unconnItems).slice(0, limit);
        const keptSet = new Set(kept);
        return arr.filter(x => keptSet.has(x));
      };

      if (busMode === "split_5v_gnd") {
        const v5List = [];
        const gndList = [];
        const halfExisting = Math.ceil(existingNames.length / 2);
        existingNames.forEach((nm, i) => {
          if (/^(V5|5V|VCC|\+5V)/i.test(nm)) v5List.push(nm);
          else if (/^(GND|0V)/i.test(nm)) gndList.push(nm);
          else if (i < halfExisting) v5List.push(nm);
          else gndList.push(nm);
        });

        const totalRows = Math.max(1, Math.ceil(n / 2));
        const v5Rows = Math.ceil(totalRows / 2);
        const targetV5 = (n >= 4) ? Math.min(n, v5Rows * 2) : Math.ceil(n / 2);
        const targetGnd = Math.max(0, n - targetV5);

        const used = new Set(existingNames);
        let outV5 = trimPreservingConnected(v5List, targetV5);
        while (outV5.length < targetV5) {
          outV5.push(pickUniqueName("V5_", outV5.length + 1, used));
        }

        let outGnd = trimPreservingConnected(gndList, targetGnd);
        while (outGnd.length < targetGnd) {
          outGnd.push(pickUniqueName("GND_", outGnd.length + 1, used));
        }

        return outV5.concat(outGnd);
      } else {
        const used = new Set(existingNames);
        let out = trimPreservingConnected(existingNames, n);
        while (out.length < n) {
          out.push(pickUniqueName("T", out.length + 1, used));
        }
        return out;
      }
    });

    window.syncTerminalBlockPinsToParentSubAssembly = simideBind__("syncTerminalBlockPinsToParentSubAssembly", function(tbPartId, pinNames, newStripName = null) {
      const tbPart = (currentSchematic.parts || []).find(p => p.id === tbPartId);
      if (!tbPart) return;
      if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Sync Terminal Pins");
      const oldPinNames = (tbPart.pins || []).map(p => p.name);
      tbPart.attrs = tbPart.attrs || {};
      if (newStripName) tbPart.attrs.strip = newStripName;
      tbPart.attrs.poles = String(pinNames.length);
      const busMode = tbPart.attrs.busMode || "split_5v_gnd";

      if (busMode === "split_5v_gnd") {
        const v5s = pinNames.filter(n => /^(V5|5V|VCC|\+5V)/i.test(n));
        const gnds = pinNames.filter(n => /^(GND|0V)/i.test(n));
        tbPart.attrs.busGroups = `${v5s.join(",")};${gnds.join(",")}`;
      } else if (busMode === "all_parallel") {
        tbPart.attrs.busGroups = pinNames.join(",");
      } else {
        tbPart.attrs.busGroups = "";
      }

      if (simState.activeSubAssemblyId) {
        tbPart.h = Math.max(180, pinNames.length * 36 + 45);
        tbPart.pins = pinNames.map((pName, idx) => ({
          name: pName,
          side: "right",
          offset: 34 + idx * 34,
          desc: `External Harness Pin ${pName}`
        }));
      } else {
        // Dual-Side Barrier Terminal Strip: Pair Left & Right pins row-by-row
        const numRows = Math.max(1, Math.ceil(pinNames.length / 2));
        const halfRow = Math.ceil(numRows / 2);
        const isSplitBus = busMode === "split_5v_gnd" && numRows >= 2;
        const unrotW = 186;
        const unrotH = Math.max(110, 48 + numRows * 26 + (isSplitBus ? 6 : 0));
        const rot = ((Number(tbPart.rotate ?? tbPart.attrs?.rotate) || 0) % 360 + 360) % 360;
        const isRot90 = (rot === 90 || rot === 270);
        tbPart.w = isRot90 ? unrotH : unrotW;
        tbPart.h = isRot90 ? unrotW : unrotH;

        tbPart.pins = pinNames.map((pName, idx) => {
          const rowIdx = Math.floor(idx / 2);
          const isRight = (idx % 2) === 1;
          const extraGap = (isSplitBus && rowIdx >= halfRow) ? 6 : 0;
          const yOff = 32 + rowIdx * 26 + extraGap;
          const origSide = isRight ? "right" : "left";
          let finalSide = origSide;
          let finalOffset = yOff;
          if (rot === 90) {
            finalSide = origSide === "left" ? "top" : "bottom";
            finalOffset = Math.round(unrotH - yOff);
          } else if (rot === 180) {
            finalSide = origSide === "left" ? "right" : "left";
            finalOffset = Math.round(unrotH - yOff);
          } else if (rot === 270) {
            finalSide = origSide === "left" ? "bottom" : "top";
            finalOffset = yOff;
          }
          return {
            name: pName,
            side: finalSide,
            offset: finalOffset,
            desc: `Row ${rowIdx + 1} ${isRight ? 'Right' : 'Left'} Screw Terminal (${pName})`
          };
        });
      }

      // Ensure 100% of existing connected wires on tbPart remain attached and re-snap to updated row offsets!
      const newPinSet = new Set(pinNames);
      const prefix = `${tbPart.id}:`;
      (currentSchematic.connections || []).forEach(conn => {
        let touchesTb = false;
        [0, 1].forEach(epIdx => {
          const ep = String(conn[epIdx] || "");
          if (!ep.startsWith(prefix)) return;
          touchesTb = true;
          const oldPin = ep.slice(prefix.length);
          if (!newPinSet.has(oldPin) && pinNames.length > 0) {
            const oldIdx = oldPinNames.indexOf(oldPin);
            let replacementPin = null;
            if (oldIdx >= 0 && oldIdx < pinNames.length) {
              replacementPin = pinNames[oldIdx];
            } else if (/^(GND|0V)/i.test(oldPin)) {
              replacementPin = pinNames.find(n => /^(GND|0V)/i.test(n)) || pinNames[pinNames.length - 1];
            } else if (/^(V5|5V|VCC|\+5V)/i.test(oldPin)) {
              replacementPin = pinNames.find(n => /^(V5|5V|VCC|\+5V)/i.test(n)) || pinNames[0];
            } else {
              replacementPin = pinNames[Math.min(Math.max(0, oldIdx), pinNames.length - 1)] || pinNames[0];
            }
            conn[epIdx] = `${tbPart.id}:${replacementPin}`;
          }
        });
        if (touchesTb && conn[4] && conn[4].customRoute) {
          delete conn[4].customRoute;
        }
      });

      // Re-compute wire polylines so all connected wires cleanly attach to the updated terminal rows!
      if (typeof computeAllArrangedWirePolylines === "function") {
        const routeRes = computeAllArrangedWirePolylines(currentSchematic, getArrangeConfig());
        const padX = typeof CANVAS_PAD_X === "number" ? CANVAS_PAD_X : 10000;
        const padY = typeof CANVAS_PAD_Y === "number" ? CANVAS_PAD_Y : 7500;
        (currentSchematic.connections || []).forEach((conn, idx) => {
          const pts = routeRes.polylines[idx] || [];
          conn[3] = pts.map(([x, y]) => [Math.round(x - padX), Math.round(y - padY)]);
        });
      }

      // If we are inside a Sub-Assembly, sync these terminal pins to the parent Sub-Assembly block on the Main Schematic!
      if (simState.activeSubAssemblyId) {
        const rootSchem = getRootMainSchematic();
        const parentPart = (rootSchem.parts || []).find(p => p.id === simState.activeSubAssemblyId);
        if (parentPart) {
          applyPinListToParentSubAssemblyPart(parentPart, pinNames);
          showToast(`Synced ${pinNames.length} terminal pins on '${tbPart.id}' ⇄ Parent '${parentPart.label || parentPart.id}' on Main Schematic!`, "success");
        }
      } else {
        showToast(`[OK] Updated ${pinNames.length} terminal pins on '${tbPart.label || tbPart.id}' (All connected wires preserved)`, "success");
      }
      syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
      evaluateCircuitVerification();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
    });

    export function refreshJsonSheetSelectDropdown() {
      const sel = document.getElementById("jsonSheetSelect");
      if (!sel) return;
      const rootSchem = getRootMainSchematic();
      ensureSubAssembliesInitializedOnSchematic(rootSchem, simState.activePreset === "mega2" ? "mega2" : "mega1");
      const subParts = (rootSchem?.parts || []).filter(p => isPartSubAssembly(p));
      const prevVal = sel.value;
      sel.innerHTML = `<option value="main">diagram.json (Main Schematic)</option>` + subParts.map(sp => {
        const m = getSubAssemblyMetaForPart(sp);
        return `<option value="${sp.id}">${m.icon} ${m.filename} (Sub: ${m.shortTitle})</option>`;
      }).join("");
      if (simState.activeSubAssemblyId && subParts.some(sp => sp.id === simState.activeSubAssemblyId)) {
        sel.value = simState.activeSubAssemblyId;
      } else if (prevVal && (prevVal === "main" || subParts.some(sp => sp.id === prevVal))) {
        sel.value = prevVal;
      } else {
        sel.value = "main";
      }
    }

    export function syncDiagramJsonTextFromSchematic() {
      const rootSchem = getRootMainSchematic();
      ensureSubAssembliesInitializedOnSchematic(rootSchem, simState.activePreset === "mega2" ? "mega2" : "mega1");

      // If currently editing a Sub-Assembly on the canvas, sync changes back into its parent part on rootSchem
      if (simState.activeSubAssemblyId && rootSchem) {
        const parentPart = (rootSchem.parts || []).find(p => p.id === simState.activeSubAssemblyId);
        if (parentPart) {
          parentPart.sub_schematic = currentSchematic;
        }
      }

      refreshJsonSheetSelectDropdown();

      // Determine which sheet to show in #diagramJsonArea (Firmware tab) vs #liveDiagramJsonInput (Canvas drawer)
      const sel = document.getElementById("jsonSheetSelect");
      const tabTarget = sel ? sel.value : (simState.activeSubAssemblyId || "main");
      let tabSchem = rootSchem;
      if (tabTarget && tabTarget !== "main") {
        const sp = (rootSchem.parts || []).find(p => p.id === tabTarget);
        if (sp && sp.sub_schematic) tabSchem = sp.sub_schematic;
      }

      const tabJsonStr = JSON.stringify(serializeCleanSchematicObject(tabSchem, tabTarget === "main"), null, 2);
      const liveJsonStr = JSON.stringify(serializeCleanSchematicObject(currentSchematic, !simState.activeSubAssemblyId), null, 2);

      const areaTab = document.getElementById("diagramJsonArea");
      const areaLive = document.getElementById("liveDiagramJsonInput");
      if (areaTab) { areaTab.value = tabJsonStr; if (typeof syncCodeEditorGutter === "function") syncCodeEditorGutter("diagramJsonArea"); }
      if (areaLive) areaLive.value = liveJsonStr;

      if (simState.projectTree && Array.isArray(simState.projectTree.nodes)) {
        const actNode = simState.projectTree.nodes.find(n => n.id === simState.projectTree.active_node_id);
        if (actNode && rootSchem && Array.isArray(rootSchem.parts)) {
          const cleanMainObj = serializeCleanSchematicObject(rootSchem, true);
          const fullStr = JSON.stringify(cleanMainObj, null, 2);
          if (rootSchem.parts.length > 0 || actNode.diagram_file) {
            actNode.diagram_file = actNode.diagram_file || "diagram.json";
            actNode.diagram_content = fullStr;
          }
          actNode.sub_assemblies = cleanMainObj.sub_assemblies || [];
          actNode.sub_files_content = actNode.sub_files_content || {};
          (rootSchem.parts || []).filter(p => isPartSubAssembly(p) && p.sub_schematic).forEach(sp => {
            const meta = getSubAssemblyMetaForPart(sp);
            const fn = sp.sub_file || (meta ? meta.filename : `sub_${sp.id}.json`);
            sp.sub_file = fn;
            actNode.sub_files_content[fn] = JSON.stringify(serializeCleanSchematicObject(sp.sub_schematic, false), null, 2);
          });
          if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
        }
      }
    }

    window.downloadSchematicJsonFile = simideBind__("downloadSchematicJsonFile", async function(nodeId = null, targetSheet = "current") {
      let targetNode = null;
      if (simState.projectTree && Array.isArray(simState.projectTree.nodes)) {
        const lookupId = nodeId || simState.projectTree.active_node_id;
        targetNode = simState.projectTree.nodes.find(n => n.id === lookupId);
      }

      let rootSchem = getRootMainSchematic();
      if (targetNode && targetNode.id !== simState.projectTree.active_node_id && targetNode.diagram_content) {
        try {
          rootSchem = ensureSubAssembliesInitializedOnSchematic(
            JSON.parse(targetNode.diagram_content),
            targetNode.target_key === "mega2" ? "mega2" : "mega1"
          );
        } catch (e) {}
      } else {
        syncDiagramJsonTextFromSchematic();
        rootSchem = getRootMainSchematic();
      }

      let resolvedTarget = targetSheet;
      if (targetSheet === "current") {
        resolvedTarget = simState.activeSubAssemblyId || "main";
      } else if (targetSheet === "selected_tab") {
        resolvedTarget = document.getElementById("jsonSheetSelect")?.value || "main";
      }

      let filename = (targetNode && targetNode.diagram_file) ? targetNode.diagram_file : "diagram.json";
      let jsonPayload = "";

      if (resolvedTarget && resolvedTarget !== "main") {
        const subPart = (rootSchem.parts || []).find(p => p.id === resolvedTarget);
        if (!subPart) {
          showToast(`Sub-Assembly '${resolvedTarget}' not found`, "error");
          return;
        }
        const meta = getSubAssemblyMetaForPart(subPart);
        filename = subPart.sub_file || (meta ? meta.filename : `sub_${resolvedTarget}.json`);
        if (targetSheet === "selected_tab" && document.getElementById("diagramJsonArea")) {
          jsonPayload = document.getElementById("diagramJsonArea").value;
        } else {
          jsonPayload = JSON.stringify(serializeCleanSchematicObject(subPart.sub_schematic, false), null, 2);
        }
      } else {
        if (targetSheet === "selected_tab" && document.getElementById("diagramJsonArea")) {
          jsonPayload = document.getElementById("diagramJsonArea").value;
        } else {
          jsonPayload = JSON.stringify(serializeCleanSchematicObject(rootSchem, true), null, 2);
        }
      }

      // Persist to backend if simide_bridge.py is running
      if (targetNode) {
        try {
          await fetch(`${simState.bridgeUrl}/sim/tree/select_file`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              node_id: targetNode.id,
              slot: (resolvedTarget && resolvedTarget !== "main") ? `sub_${resolvedTarget}` : "diagram",
              filename,
              content: jsonPayload
            })
          });
        } catch (e) {}
      }

      // Trigger browser file download
      const blob = new Blob([jsonPayload], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Save Saved & downloaded ${filename}`, "success");
    });

    // POST one diagram save with base_rev; resolves { status: ok|conflict|suspicious|newer_schema|invalid|offline }.
    // FND-3 (R22.5): saves of one node run one after another. Two saves in flight at once (auto-save after an
    // undo + a manual save) both sent the same base_rev, so the second one was refused as a false conflict.
    export const simideDiagramSaveChains = {};
    window.simidePostDiagramSave = simideBind__("simidePostDiagramSave", function(targetNode, rootSchem, mainJsonStr, force) {
      const key = String(targetNode && targetNode.id);
      const prev = simideDiagramSaveChains[key] || Promise.resolve();
      const run = prev.catch(() => null).then(() => simidePostDiagramSaveNow(targetNode, rootSchem, mainJsonStr, force));
      simideDiagramSaveChains[key] = run;
      return run;
    });
    export async function simidePostDiagramSaveNow(targetNode, rootSchem, mainJsonStr, force) {
      // base_rev lives in simState.diagramRevs (not in the schematic: undo snapshots would roll it back)
      simState.diagramRevs = simState.diagramRevs || {};
      let baseRev = simState.diagramRevs[targetNode.id];
      if (!Number.isFinite(Number(baseRev))) { try { baseRev = Number(JSON.parse(mainJsonStr).rev) || 0; } catch (e) { baseRev = 0; } }
      baseRev = Number(baseRev) || 0;
      let resp, data = {};
      try {
        resp = await fetch(`${simState.bridgeUrl}/sim/tree/save_state`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            node_id: targetNode.id, diagram_content: mainJsonStr, base_rev: baseRev, force: !!force,
            sub_assemblies: targetNode.sub_assemblies, sub_files_content: targetNode.sub_files_content
          })
        });
        try { data = await resp.json(); } catch (e) { data = {}; }
      } catch (e) {
        if (typeof simideMarkDiagramDirty === "function") simideMarkDiagramDirty(true, targetNode.id);
        return { status: "offline" };
      }
      if (resp.ok) {
        if (Number.isFinite(Number(data.saved_rev))) {
          simState.diagramRevs[targetNode.id] = Number(data.saved_rev);
          if (rootSchem) rootSchem.rev = Number(data.saved_rev);
          try { const d = JSON.parse(targetNode.diagram_content); d.rev = Number(data.saved_rev); targetNode.diagram_content = JSON.stringify(d, null, 2); } catch (e) { /* keep */ }
        }
        if (typeof simideMarkDiagramDirty === "function") simideMarkDiagramDirty(false, targetNode.id);
        return { status: "ok", rev: simState.diagramRevs[targetNode.id] };
      }
      const status = data.status || "error";
      if (typeof simideMarkDiagramDirty === "function") simideMarkDiagramDirty(true, targetNode.id);
      if (typeof simideShowSaveProblem === "function") simideShowSaveProblem(targetNode, rootSchem, mainJsonStr, data, resp.status);
      return Object.assign({ status }, data);
    }
    // Dialog for a refused save: conflict -> Reload / Overwrite / Save as copy; suspicious -> Save anyway / Cancel.
    window.simideShowSaveProblem = simideBind__("simideShowSaveProblem", function(targetNode, rootSchem, mainJsonStr, data, httpStatus) {
      document.getElementById("simideSaveProblem")?.remove();
      const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v));
      const status = data.status || "error";
      const btn = "padding:4px 10px;border-radius:5px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font:11px monospace;cursor:pointer";
      const primary = "padding:4px 10px;border-radius:5px;border:1px solid #f59e0b;background:#78350f;color:#fde68a;font:11px monospace;cursor:pointer";
      let msg, actions;
      if (status === "conflict") {
        msg = `diagram.json of '${H(targetNode.name)}' was changed on disk after you opened it (rev ${H(data.rev)} on disk, you started from rev ${H(data.base_rev)}). Another tab, computer or a Google Drive sync saved it.`;
        actions = `<button type="button" data-sp="reload" style="${primary}">Reload from disk</button><button type="button" data-sp="force" style="${btn}">Overwrite with mine</button><button type="button" data-sp="copy" style="${btn}">Save mine as a copy</button><button type="button" data-sp="close" style="${btn}">Cancel</button>`;
      } else if (status === "suspicious") {
        msg = `This save would drop the devices of '${H(targetNode.name)}' from ${H(data.parts_before)} to ${H(data.parts_after)}. That is usually a mistake (wrong file or an empty canvas).`;
        actions = `<button type="button" data-sp="close" style="${primary}">Cancel (keep the file)</button><button type="button" data-sp="force" style="${btn}">Save anyway</button>`;
      } else if (status === "newer_schema") {
        msg = `diagram.json of '${H(targetNode.name)}' was saved by a newer SimIDE (schema ${H(data.schema_version)}). This build cannot write it.`;
        actions = `<button type="button" data-sp="close" style="${primary}">OK</button>`;
      } else {
        msg = `The bridge refused the save (${H(httpStatus)} ${H(data.message || status)}). The file on disk was not changed.`;
        actions = `<button type="button" data-sp="close" style="${primary}">OK</button>`;
      }
      const div = document.createElement("div");
      div.id = "simideSaveProblem";
      div.setAttribute("style", "position:fixed;inset:0;z-index:99997;background:rgba(2,6,23,0.6);display:flex;align-items:center;justify-content:center;font:12px monospace");
      div.innerHTML = `<div style="width:min(560px,94vw);background:#0f172a;border:1px solid #f59e0b;border-radius:10px;padding:12px 14px;color:#e2e8f0">
        <div style="color:#fbbf24;font:bold 13px monospace;margin-bottom:6px">Save not done — ${H(status)}</div><div style="line-height:1.5">${msg}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;margin-top:12px">${actions}</div></div>`;
      document.body.appendChild(div);
      div.addEventListener("click", async e => {
        const b = e.target.closest && e.target.closest("[data-sp]");
        if (!b) return;
        const act = b.getAttribute("data-sp");
        div.remove();
        if (act === "force") { const r = await simidePostDiagramSave(targetNode, rootSchem, mainJsonStr, true); if (r.status === "ok") showToast(`Saved '${targetNode.name}' (rev ${r.rev}).`, "success"); }
        else if (act === "copy") {
          const rel = `projects/${targetNode.folder || targetNode.name}/diagram.conflict-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
          try {
            const r = await fetch(`${simState.bridgeUrl}/sim/save_disk_file`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rel_path: rel, content: mainJsonStr }) });
            showToast(r.ok ? `Your version was saved as ${rel}. diagram.json was not changed.` : "Could not save the copy.", r.ok ? "success" : "error");
          } catch (err) { showToast("Bridge not reachable.", "error"); }
        } else if (act === "reload") {
          try {
            const r = await fetch(`${simState.bridgeUrl}/sim/tree/state`);
            const tree = await r.json();
            const fresh = (tree.nodes || []).find(n => n.id === targetNode.id);
            if (fresh) { targetNode.diagram_content = fresh.diagram_content; targetNode.sub_files_content = fresh.sub_files_content || targetNode.sub_files_content; }
            loadNodeIntoWorkspace(targetNode.id, false);
            showToast(`Reloaded '${targetNode.name}' from disk.`, "info");
          } catch (err) { showToast("Bridge not reachable.", "error"); }
        }
      });
      return div;
    });

    window.saveAllNodeJsonFiles = simideBind__("saveAllNodeJsonFiles", async function(nodeId = null, downloadAll = false, silent = false) {
      syncDiagramJsonTextFromSchematic();
      const lookupId = nodeId || simState.projectTree?.active_node_id;
      const targetNode = (simState.projectTree?.nodes || []).find(n => n.id === lookupId);
      if (!targetNode) return;

      const rootSchem = (targetNode.id === simState.projectTree.active_node_id)
        ? getRootMainSchematic()
        : ensureSubAssembliesInitializedOnSchematic(JSON.parse(targetNode.diagram_content || '{"parts":[],"connections":[]}'), targetNode.target_key === "mega2" ? "mega2" : "mega1");

      const cleanMain = serializeCleanSchematicObject(rootSchem, true);
      const mainJsonStr = JSON.stringify(cleanMain, null, 2);
      targetNode.diagram_file = targetNode.diagram_file || "diagram.json";
      targetNode.diagram_content = mainJsonStr;
      targetNode.sub_assemblies = cleanMain.sub_assemblies || [];
      targetNode.sub_files_content = {};

      const subParts = (rootSchem.parts || []).filter(p => isPartSubAssembly(p) && p.sub_schematic);
      subParts.forEach(sp => {
        const meta = getSubAssemblyMetaForPart(sp);
        const fn = sp.sub_file || (meta ? meta.filename : `sub_${sp.id}.json`);
        sp.sub_file = fn;
        targetNode.sub_files_content[fn] = JSON.stringify(serializeCleanSchematicObject(sp.sub_schematic, false), null, 2);
      });

      if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();

      // Persist diagram.json + all child sub_*.json files to simide_bridge.py (projects/<node_folder>/).
      // Safe persistence (Request 35, A1): base_rev = rev this canvas was loaded with; the bridge answers 409 when the
      // file changed meanwhile (other tab / machine / Drive sync), when parts would drop by half, or for a newer schema.
      if (simState.readOnlyNodes && simState.readOnlyNodes[targetNode.id]) {
        showToast(`'${targetNode.name}' is open read-only (saved by a newer SimIDE). Nothing was written.`, "warning");
        return { status: "read_only" };
      }
      const saveResult = await simidePostDiagramSave(targetNode, rootSchem, mainJsonStr, false);
      if (saveResult && saveResult.status !== "ok") return saveResult;

      if (downloadAll) {
        await downloadSchematicJsonFile(targetNode.id, "main");
      }
      const childNames = Object.keys(targetNode.sub_files_content);
      if (!silent) {
        showToast(`Save Saved ${targetNode.diagram_file} + ${childNames.length} child Sub-Assembly JSON file(s) (${childNames.join(", ")}) for node '${targetNode.name}'!`, "success");
      }
    });

    export let pendingCreateSubNodeId = null;

    window.openCreateSubAssemblyModal = simideBind__("openCreateSubAssemblyModal", function(nodeId = null) {
      pendingCreateSubNodeId = nodeId || simState.projectTree?.active_node_id || "node_mega1";
      const targetNode = (simState.projectTree?.nodes || []).find(n => n.id === pendingCreateSubNodeId);
      const rootSchem = getRootMainSchematic();
      const existingSubs = (rootSchem?.parts || []).filter(p => isPartSubAssembly(p)).length;
      const idx = existingSubs + 1;

      const modal = document.getElementById("createSubAssemblyModal");
      const inpTitle = document.getElementById("inputNewSubTitle");
      const inpFile = document.getElementById("inputNewSubFilename");
      const inpPins = document.getElementById("inputNewSubPins");
      const lblFolder = document.getElementById("lblNewSubFolder");

      if (lblFolder && targetNode) {
        lblFolder.textContent = `projects/${targetNode.folder || targetNode.name}/`;
      }
      if (inpTitle) inpTitle.value = `Custom Control Sub-Assembly #${idx}`;
      if (inpFile) inpFile.value = `sub_custom_panel_${idx}.json`;
      if (inpPins) inpPins.value = "VCC_5V, GND_0V, IN_1, IN_2, OUT_1, OUT_2";

      if (modal) {
        modal.classList.remove("hidden");
        modal.classList.add("flex");
        setTimeout(() => inpTitle?.focus(), 40);
      }
    });

    window.closeCreateSubAssemblyModal = simideBind__("closeCreateSubAssemblyModal", function() {
      const modal = document.getElementById("createSubAssemblyModal");
      if (modal) {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
      }
    });

    window.createNewCustomSubAssembly = simideBind__("createNewCustomSubAssembly", function(opts = {}) {
      const targetNodeId = opts.nodeId || pendingCreateSubNodeId || simState.projectTree?.active_node_id;
      if (targetNodeId && simState.projectTree?.active_node_id !== targetNodeId) {
        if (typeof handleTreeNodeClick === "function") handleTreeNodeClick(targetNodeId);
      }
      // Always add new Sub-Assembly to the Root Main Schematic (diagram.json)
      if (simState.activeSubAssemblyId) {
        closeSubAssemblyView();
      }
      if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Create New Sub-Assembly");

      const rootSchem = getRootMainSchematic();
      const rawTitle = (opts.title || document.getElementById("inputNewSubTitle")?.value || "Custom Sub-Assembly Panel").trim();
      const slug = rawTitle.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || `panel_${Date.now()}`;
      let baseId = `sub_${slug}`;
      let counter = 1;
      while ((rootSchem.parts || []).some(p => p.id === baseId)) {
        counter++;
        baseId = `sub_${slug}_${counter}`;
      }

      let filename = (opts.filename || document.getElementById("inputNewSubFilename")?.value || `${baseId}.json`).trim();
      if (!filename.endsWith(".json")) filename += ".json";
      if (!filename.startsWith("sub_")) filename = "sub_" + filename;

      const rawPins = (opts.pinsCsv || document.getElementById("inputNewSubPins")?.value || "VCC_5V, GND_0V, IN_1, IN_2, OUT_1, OUT_2").trim();
      const pinNames = rawPins.split(",").map(s => s.trim()).filter(Boolean);
      if (pinNames.length === 0) pinNames.push("VCC_5V", "GND_0V", "IN_1", "OUT_1");

      const half = Math.ceil(pinNames.length / 2);
      const partW = 265;
      const partH = Math.max(155, half * 36 + 44);
      const parentPins = pinNames.map((pName, idx) => {
        const isLeft = idx < half;
        const sideIdx = isLeft ? idx : (idx - half);
        return {
          name: pName,
          side: isLeft ? "left" : "right",
          offset: 34 + sideIdx * 34,
          desc: `Sub-Assembly Harness Pin ${pName}`
        };
      });

      const subSchem = buildCustomSubAssemblySchematic(baseId, rawTitle, filename, pinNames);

      const newSubPart = {
        type: "part-sub-assembly",
        id: baseId,
        label: rawTitle,
        top: 160 + ((rootSchem.parts || []).length % 5) * 35,
        left: 360 + ((rootSchem.parts || []).length % 5) * 40,
        w: partW,
        h: partH,
        attrs: { subModule: "custom" },
        pins: parentPins,
        sub_file: filename,
        sub_schematic: subSchem
      };

      rootSchem.parts.push(newSubPart);
      closeCreateSubAssemblyModal();
      syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
      evaluateCircuitVerification();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();

      // Persist immediately to node & backend
      saveAllNodeJsonFiles(targetNodeId, false);

      const openNow = (opts.openImmediately !== undefined)
        ? Boolean(opts.openImmediately)
        : Boolean(document.getElementById("chkOpenNewSubImmediately")?.checked);
      if (openNow) {
        openSubAssemblyView(baseId);
      }
      showToast(`Created Sub-Assembly '${rawTitle}' (${filename}) with ${pinNames.length} synced harness terminals!`, "success");
      return newSubPart;
    });

    export function applyDiagramJsonStringToSchematic(rawJson) {
      try {
        let parsed = JSON.parse(rawJson);
        if (parsed && typeof window.simideMigrateDiagram === "function" && Array.isArray(parsed.parts)) parsed = window.simideMigrateDiagram(parsed).diagram;
        if (!parsed || !Array.isArray(parsed.parts) || !Array.isArray(parsed.connections)) {
          showToast("Invalid diagram.json: must contain 'parts' and 'connections' arrays", "error");
          return;
        }
        if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Apply diagram.json");

        rawJson = String(rawJson || "").replace(/"wokwi-([a-z0-9-]+)"/gi, '"simide-$1"');
        const existingPartsMap = {};
        currentSchematic.parts.forEach(p => { existingPartsMap[p.id] = p; });
        const templatePartsMap = {};
        const activeTemplate = createDefaultSchematic(simState.activePreset === "mega2" ? "mega2" : "mega1");
        const fallbackTemplate = createDefaultSchematic(simState.activePreset === "mega2" ? "mega1" : "mega2");
        fallbackTemplate.parts.forEach(p => { templatePartsMap[p.id] = p; });
        activeTemplate.parts.forEach(p => { templatePartsMap[p.id] = p; });

        if (Array.isArray(parsed.schemPages) && parsed.schemPages.length > 0) {
          currentSchematic.schemPages = JSON.parse(JSON.stringify(parsed.schemPages));
        }
        if (parsed.activeSchemPageId) {
          currentSchematic.activeSchemPageId = parsed.activeSchemPageId;
        }
        ["pageFrame", "namedViews", "legacy_layouts", "schema_version", "conductorStyle", "cables"].forEach(k => { if (parsed[k] !== undefined) currentSchematic[k] = JSON.parse(JSON.stringify(parsed[k])); });
        currentSchematic.parts = parsed.parts.map((p, idx) => {
          const prev = existingPartsMap[p.id] || templatePartsMap[p.id];
          const spec = PART_CATALOG_SPECS[p.type || ""];
          const resolvedW = (typeof p.w === "number") ? p.w : (prev ? prev.w : (spec ? spec.w : 195));
          const resolvedH = (typeof p.h === "number") ? p.h : (prev ? prev.h : (spec ? spec.h : 105));
          let resolvedPins = null;
          if (Array.isArray(p.pins) && p.pins.length > 0) {
            resolvedPins = p.pins;
          } else if (prev && Array.isArray(prev.pins) && prev.pins.length > 0) {
            resolvedPins = JSON.parse(JSON.stringify(prev.pins));
          } else if (spec && Array.isArray(spec.pins)) {
            resolvedPins = JSON.parse(JSON.stringify(spec.pins));
          } else if ((p.type || "").includes("arduino") || (p.type || "").includes("esp32") || (p.type || "").includes("pico") || (p.type || "").includes("stm32")) {
            resolvedPins = buildFullMcuPins(p.type, resolvedW, resolvedH);
          } else {
            resolvedPins = [
              { name: "VCC", side: "left", offset: 25, desc: "DC Supply (+VCC)" },
              { name: "GND", side: "left", offset: 65, desc: "Common Ground (0V)" },
              { name: "SIG", side: "right", offset: 45, desc: "Signal / I/O" }
            ];
          }
          const partOut = {
            type: p.type || "simide-led",
            id: p.id || `part_${idx}`,
            label: p.label || (prev ? prev.label : (p.attrs?.label || (spec ? `${spec.label} (${p.id})` : (p.id || p.type)))),
            top: typeof p.top === "number" ? p.top : 80 + idx * 40,
            left: typeof p.left === "number" ? p.left : 80 + idx * 40,
            w: resolvedW,
            h: resolvedH,
            schemPageId: p.schemPageId || p.attrs?.schemPageId || (prev ? prev.schemPageId : "page_1") || "page_1",
            attrs: p.attrs || (prev ? JSON.parse(JSON.stringify(prev.attrs || {})) : {}),
            pins: resolvedPins
          };
          if (p.sub_schematic && Array.isArray(p.sub_schematic.parts)) {
            partOut.sub_file = p.sub_file || `sub_${partOut.id}.json`;
            partOut.sub_schematic = p.sub_schematic;
          } else if (prev && prev.sub_schematic) {
            partOut.sub_file = prev.sub_file;
            partOut.sub_schematic = JSON.parse(JSON.stringify(prev.sub_schematic));
          }
          return partOut;
        });

        // Sync ultrasonic distance attributes if edited in JSON
        const isMega2 = (simState.activePreset === "mega2");
        const activeNode = isMega2 ? simState.mega2 : simState.mega1;
        const maxTank = (typeof simideModelParams === "function") ? simideModelParams(isMega2 ? "mega2" : "mega1").tankHeightCm : (isMega2 ? 200 : 260);
        currentSchematic.parts.forEach(p => {
          if (p.id === "us1" && p.attrs) {
            if (p.attrs.waterLevelCm !== undefined) activeNode.us1_level_cm = parseFloat(p.attrs.waterLevelCm) || activeNode.us1_level_cm;
            else if (p.attrs.distance !== undefined) activeNode.us1_level_cm = Math.max(0, maxTank - (parseFloat(p.attrs.distance) || 0));
          }
          if (p.id === "us2" && p.attrs) {
            if (p.attrs.waterLevelCm !== undefined) activeNode.us2_level_cm = parseFloat(p.attrs.waterLevelCm) || activeNode.us2_level_cm;
            else if (p.attrs.distance !== undefined) activeNode.us2_level_cm = Math.max(0, maxTank - (parseFloat(p.attrs.distance) || 0));
          }
        });

        const isEspC3SuperMini = currentSchematic.parts.some(p => p.id === "esp_bridge" && (String(p.type || "").includes("esp32-c3") || String(p.type || "").includes("supermini") || p.attrs?.boardModel === "ESP32-C3 SuperMini"));
        currentSchematic.connections = parsed.connections.map((c) => {
          let ep0 = c[0];
          let ep1 = c[1];
          if (isEspC3SuperMini) {
            if (ep0 === "esp_bridge:RX4" || ep0 === "esp_bridge:IO4" || ep0 === "esp_bridge:GPIO4") ep0 = "esp_bridge:4";
            if (ep0 === "esp_bridge:TX3" || ep0 === "esp_bridge:IO3" || ep0 === "esp_bridge:GPIO3") ep0 = "esp_bridge:3";
            if (ep1 === "esp_bridge:RX4" || ep1 === "esp_bridge:IO4" || ep1 === "esp_bridge:GPIO4") ep1 = "esp_bridge:4";
            if (ep1 === "esp_bridge:TX3" || ep1 === "esp_bridge:IO3" || ep1 === "esp_bridge:GPIO3") ep1 = "esp_bridge:3";
          }
          const meta = c[4] || { label: `${ep0} ⇄ ${ep1}`, role: "custom", cut: false };
          return [ep0, ep1, c[2] || "#22d3ee", c[3] || [], meta];
        });

        syncDiagramJsonTextFromSchematic();
        renderSchematicCanvas();
        evaluateCircuitVerification();
        stepFirmwareSimulation(0.2);
        showToast("[OK] Applied diagram.json to Schematic Canvas & verified netlist!", "success");
      } catch (err) {
        showToast(`[ERR] Failed to parse diagram.json: ${err.message}`, "error");
      }
    }

    // ========================================================================
    // 10. EMULASI LOGIKA FIRMWARE (.INO) DENGAN EFEK REAL-TIME CABUT KABEL
    // ========================================================================
    // ========================================================================
    // 9B. OFFLINE AVR8JS EMULATOR CORE (ATmega2560 / ATmega328P .hex Executor)
    // ========================================================================
    window.SimIdeAvr8Engine = simideBind__("SimIdeAvr8Engine", (function() {
      const FLASH_WORDS = 131072; // 256 KB Flash (ATmega2560)
      const DATA_BYTES  = 0x2200; // 32 Regs + 64 IO + 416 Ext IO + 8192 SRAM

      // ATmega2560 I/O Data Space Addresses
      // REG_PINA  = 0x20, REG_DDRA  = 0x21, REG_PORTA = 0x22 — Pins 22..29 (PA4=26, PA5=27, PA6=28)
      // REG_PINB  = 0x23, REG_DDRB  = 0x24, REG_PORTB = 0x25 — PB7 = Pin 13 LED
      // REG_PINC  = 0x26, REG_DDRC  = 0x27, REG_PORTC = 0x28 — Pins 30..37 (PC6=Pin 31 Series Relay)
      // REG_PIND  = 0x29, REG_DDRD  = 0x2A, REG_PORTD = 0x2B — PD0=SCL(21), PD1=SDA(20)
      // REG_PINE  = 0x2C, REG_DDRE  = 0x2D, REG_PORTE = 0x2E — PE3=Pin5(Float), PE4=Pin2(FlowA), PE5=Pin3(FlowB)
      // REG_PING  = 0x32, REG_DDRG  = 0x33, REG_PORTG = 0x34 — PG5=Pin4(FlowC), PG0=Pin41(ParA)
      const REG_SPL   = 0x5D, REG_SPH   = 0x5E, REG_SREG  = 0x5F;
      // REG_PINL  = 0x109, REG_DDRL = 0x10A, REG_PORTL = 0x10B — PL7=Pin42(ParB), PL6=Pin43

      // Arduino Mega 2560 digital pin -> (port, bit). PINx = base, DDRx = base + 1, PORTx = base + 2.
      const AVR_MEGA_PIN_PORTS = "E0 E1 E4 E5 G5 E3 H3 H4 H5 H6 B4 B5 B6 B7 J1 J0 H1 H0 D3 D2 D1 D0 A0 A1 A2 A3 A4 A5 A6 A7 C7 C6 C5 C4 C3 C2 C1 C0 D7 G2 G1 G0 L7 L6 L5 L4 L3 L2 L1 L0 B3 B2 B1 B0 F0 F1 F2 F3 F4 F5 F6 F7 K0 K1 K2 K3 K4 K5 K6 K7".split(" ");
      const AVR_PORT_BASE = { A: 0x20, B: 0x23, C: 0x26, D: 0x29, E: 0x2C, F: 0x2F, G: 0x32, H: 0x100, J: 0x103, K: 0x106, L: 0x109 };
      function avrPinRef(pinKey) {
        const n = parseInt(pinKey, 10);
        const pb = (Number.isInteger(n) && n >= 0) ? AVR_MEGA_PIN_PORTS[n] : null;
        if (!pb) return null;
        const base = AVR_PORT_BASE[pb[0]];
        return { pin: base, port: base + 2, bit: parseInt(pb[1], 10) };
      }
      // Model signals mirrored into the ATmega2560 registers. Pins come from the firmware loaded for
      // "mega1" (see SIMIDE_MODEL_SIGNAL_BINDINGS); the literal is used only when no firmware source exists.
      const AVR_INPUT_SIGNALS = [
        { key: "FLOW_A", legacy: "2", low: m1 => !!m1.flow_a },
        { key: "FLOW_B", legacy: "3", low: m1 => !!m1.flow_b },
        { key: "FLOW_C", legacy: "4", low: m1 => !!m1.flow_c },
        { key: "TOREN_FLOAT", legacy: "5", low: m1 => m1.toren_kosong === 0 } // float closed to GND when full
      ];
      const AVR_RELAY_SIGNALS = [ // active-LOW relay coils (0 = ON)
        { key: "PUMP_A", legacy: "26", on: (m1, w) => m1.pump_tr_a && w.wirePumpAOk },
        { key: "PUMP_B", legacy: "27", on: (m1, w) => m1.pump_tr_b && w.wirePumpBOk },
        { key: "PUMP_SUB", legacy: "28", on: (m1, w) => m1.pump_sub && w.wirePumpSubOk },
        { key: "RELAY_SERI", legacy: "31", on: (m1, w) => m1.relay_seri_open && w.wireRelSeriOk },
        { key: "RELAY_PAR_A", legacy: "41", on: (m1, w) => m1.relay_paralel_a_closed && w.wireRelParAOk },
        { key: "RELAY_PAR_B", legacy: "42", on: (m1, w) => m1.relay_paralel_b_closed && w.wireRelParBOk }
      ];
      function avrSignalPin(sig) {
        return (typeof simideModelSignalPin === "function") ? simideModelSignalPin("mega1", "mcu", sig.key, sig.legacy) : sig.legacy;
      }

      // SRAM Shared Telemetry Mailbox for AVR8 Firmware Routine
      const SRAM_GL_CM        = 0x0200;
      const SRAM_LOW_TH       = 0x0201;
      const SRAM_SAFE_TH      = 0x0202;
      const SRAM_HIGH_TH      = 0x0203;
      const SRAM_LT5_CM       = 0x0204;
      const SRAM_LT5_LOW_TH   = 0x0205;
      const SRAM_LT5_HIGH_TH  = 0x0206;
      const SRAM_FLAGS_IN     = 0x0207; // bit0=autoMode, bit1=bothFail, bit2=permA, bit3=permB, bit4=errFlowC, bit5=primaryB, bit6=seriOpen, bit7=torenFull
      // SRAM_OVERRIDE_CMD = 0x0208: // bit0=seriOpen, bit1=parAClosed, bit2=parBClosed

      const cpu = {
        progMem: new Uint16Array(FLASH_WORDS),
        progBytes: null,
        data: new Uint8Array(DATA_BYTES),
        pc: 0,
        cycles: 0,
        instructionsExecuted: 0,
        clockHz: 16000000,
        hexLoaded: false,
        hexSourceLabel: "Auto-Synthesized AVR8 (.hex)",
        hexRecordCount: 0,
        customHexLoaded: false
      };
      cpu.progBytes = new Uint8Array(cpu.progMem.buffer);

      function resetCpu() {
        cpu.data.fill(0);
        cpu.pc = 0;
        cpu.cycles = 0;
        cpu.instructionsExecuted = 0;
        cpu.data[REG_SPL] = 0xFF;
        cpu.data[REG_SPH] = 0x21; // Top of ATmega2560 8KB SRAM (0x21FF)
        cpu.data[REG_SREG] = 0x80; // Global Interrupt Enable (I-bit)
        // Active-LOW relay defaults (HIGH = relays OFF), only on relay pins the loaded firmware uses
        AVR_RELAY_SIGNALS.forEach(sig => {
          const ref = avrPinRef(avrSignalPin(sig));
          if (ref) cpu.data[ref.port] |= (1 << ref.bit);
        });
      }

      function formatIntelHexRecord(byteCount, addr16, recType, dataBytes) {
        let sum = (byteCount & 0xFF) + ((addr16 >> 8) & 0xFF) + (addr16 & 0xFF) + (recType & 0xFF);
        let hex = ":" +
          byteCount.toString(16).padStart(2, "0") +
          addr16.toString(16).padStart(4, "0") +
          recType.toString(16).padStart(2, "0");
        for (let i = 0; i < dataBytes.length; i++) {
          const b = dataBytes[i] & 0xFF;
          sum += b;
          hex += b.toString(16).padStart(2, "0");
        }
        const checksum = ((~sum + 1) & 0xFF);
        hex += checksum.toString(16).padStart(2, "0");
        return hex.toUpperCase();
      }

      // Assemble default ATmega2560 control firmware into progMem & Intel HEX format
      function buildSynthesizedAvr8Program() {
        const words = [
          // 0x0000: LDI R16, 0x70  (DDRA: PA4..PA6 outputs for Pin 26, 27, 28)
          0xE700,
          // 0x0001: OUT 0x01 (DDRA), R16
          0xB901,
          // 0x0002: LDI R16, 0x80  (DDRB: PB7 output for Pin 13 LED)
          0xE800,
          // 0x0003: OUT 0x04 (DDRB), R16
          0xB904,
          // 0x0004: LDI R16, 0x40  (DDRC: PC6 output for Pin 31 Series Interlock Relay)
          0xE400,
          // 0x0005: OUT 0x07 (DDRC), R16
          0xB907,
          // 0x0006: LDS R18, 0x0200 (Load Ground Tank Level gl cm into R18) + word2
          0x9120, SRAM_GL_CM,
          // 0x0008: LDS R19, 0x0201 (Load GL_LOW_THRESHOLD into R19) + word2
          0x9130, SRAM_LOW_TH,
          // 0x000A: LDS R20, 0x0202 (Load GL_SAFE_THRESHOLD into R20) + word2
          0x9140, SRAM_SAFE_TH,
          // 0x000C: LDS R21, 0x0203 (Load GL_HIGH_THRESHOLD into R21) + word2
          0x9150, SRAM_HIGH_TH,
          // 0x000E: LDS R22, 0x0207 (Load status flags into R22) + word2
          0x9160, SRAM_FLAGS_IN,
          // 0x0010: IN R23, 0x0C (Read PINE digital inputs: Float Pin5, FlowA Pin2, FlowB Pin3)
          0xB17C,
          // 0x0011: IN R24, 0x12 (Read PING digital inputs: FlowC Pin4)
          0xB182,
          // 0x0012: CP R18, R19 (Compare gl vs low_level)
          0x1723,
          // 0x0013: CP R18, R21 (Compare gl vs high_level)
          0x1725,
          // 0x0014: CP R18, R20 (Compare gl vs safe_level)
          0x1724,
          // 0x0015: INC R25 (Heartbeat tick counter in R25)
          0x9593,
          // 0x0016: RJMP -17 (Loop back to word 0x0006 main loop)
          0xCFEF
        ];
        cpu.progMem.fill(0xFFFF);
        for (let i = 0; i < words.length; i++) {
          cpu.progMem[i] = words[i];
        }
        const hexLines = [];
        const byteLen = words.length * 2;
        for (let addr = 0; addr < byteLen; addr += 16) {
          const chunk = [];
          const count = Math.min(16, byteLen - addr);
          for (let j = 0; j < count; j++) {
            chunk.push(cpu.progBytes[addr + j]);
          }
          hexLines.push(formatIntelHexRecord(count, addr, 0x00, chunk));
        }
        hexLines.push(":00000001FF");
        cpu.hexLoaded = true;
        cpu.customHexLoaded = false;
        cpu.hexRecordCount = hexLines.length;
        cpu.hexSourceLabel = "AVR8 Core (.ino Direct Synthesis)";
        return hexLines.join("\n");
      }

      function loadHexFirmware(hexText, filenameLabel = "firmware.hex", sourceTag = "Arduino CLI") {
        if (!hexText || typeof hexText !== "string") return false;
        const lines = hexText.split(/\r?\n/);
        let extAddr = 0;
        let records = 0;
        let bytesWritten = 0;
        cpu.progMem.fill(0xFFFF);

        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i].trim();
          if (!ln.startsWith(":") || ln.length < 11) continue;
          const byteCount = parseInt(ln.slice(1, 3), 16);
          const addr16 = parseInt(ln.slice(3, 7), 16);
          const recType = parseInt(ln.slice(7, 9), 16);
          if (isNaN(byteCount) || isNaN(addr16) || isNaN(recType)) continue;
          records++;

          if (recType === 0x00) {
            const baseAddr = extAddr + addr16;
            for (let b = 0; b < byteCount; b++) {
              const byteVal = parseInt(ln.slice(9 + b * 2, 11 + b * 2), 16);
              if (!isNaN(byteVal) && (baseAddr + b) < cpu.progBytes.length) {
                cpu.progBytes[baseAddr + b] = byteVal;
                bytesWritten++;
              }
            }
          } else if (recType === 0x02) {
            extAddr = parseInt(ln.slice(9, 13), 16) << 4;
          } else if (recType === 0x04) {
            extAddr = parseInt(ln.slice(9, 13), 16) << 16;
          } else if (recType === 0x01) {
            break;
          }
        }

        if (bytesWritten === 0) {
          buildSynthesizedAvr8Program();
          return false;
        }
        resetCpu();
        cpu.hexLoaded = true;
        cpu.customHexLoaded = true;
        cpu.hexRecordCount = records;
        cpu.hexSourceLabel = `${filenameLabel} (${sourceTag}, ${bytesWritten.toLocaleString()} B)`;
        updateAvr8TelemetryUi();
        return true;
      }

      // Single-step AVR8 instruction decoder (avr8js compatible core opcodes)
      function avrInstruction() {
        if (cpu.pc >= FLASH_WORDS || cpu.pc < 0) {
          cpu.pc = 0;
        }
        const opcode = cpu.progMem[cpu.pc];
        if (opcode === 0xFFFF || opcode === 0x0000) {
          // NOP or unprogrammed flash wrap-around
          cpu.pc = (opcode === 0xFFFF) ? 0 : (cpu.pc + 1);
          cpu.cycles += 1;
          cpu.instructionsExecuted += 1;
          return;
        }

        // LDI Rd, K (1110 KKKK dddd KKKK)
        if ((opcode & 0xF000) === 0xE000) {
          const d = 16 + ((opcode >> 4) & 0x0F);
          const K = ((opcode & 0x0F00) >> 4) | (opcode & 0x0F);
          cpu.data[d] = K;
          cpu.pc += 1;
          cpu.cycles += 1;
        }
        // OUT A, Rr (1011 1AAr rrrr AAAA)
        else if ((opcode & 0xF800) === 0xB800) {
          const r = (opcode >> 4) & 0x1F;
          const A = ((opcode & 0x0600) >> 5) | (opcode & 0x0F);
          cpu.data[0x20 + A] = cpu.data[r];
          cpu.pc += 1;
          cpu.cycles += 1;
        }
        // IN Rd, A (1011 0AAd dddd AAAA)
        else if ((opcode & 0xF800) === 0xB000) {
          const d = (opcode >> 4) & 0x1F;
          const A = ((opcode & 0x0600) >> 5) | (opcode & 0x0F);
          cpu.data[d] = cpu.data[0x20 + A];
          cpu.pc += 1;
          cpu.cycles += 1;
        }
        // LDS Rd, k (1001 000d dddd 0000 + 16-bit k)
        else if ((opcode & 0xFE0F) === 0x9000) {
          const d = (opcode >> 4) & 0x1F;
          const k = cpu.progMem[cpu.pc + 1] || 0;
          if (k < DATA_BYTES) cpu.data[d] = cpu.data[k];
          cpu.pc += 2;
          cpu.cycles += 2;
        }
        // STS k, Rr (1001 001r rrrr 0000 + 16-bit k)
        else if ((opcode & 0xFE0F) === 0x9200) {
          const r = (opcode >> 4) & 0x1F;
          const k = cpu.progMem[cpu.pc + 1] || 0;
          if (k < DATA_BYTES) cpu.data[k] = cpu.data[r];
          cpu.pc += 2;
          cpu.cycles += 2;
        }
        //SBI A, b (1001 1010 AAAA Abbb)
        else if ((opcode & 0xFF00) === 0x9A00) {
          const A = (opcode >> 3) & 0x1F;
          const b = opcode & 0x07;
          cpu.data[0x20 + A] |= (1 << b);
          cpu.pc += 1;
          cpu.cycles += 2;
        }
        // CBI A, b (1001 1000 AAAA Abbb)
        else if ((opcode & 0xFF00) === 0x9800) {
          const A = (opcode >> 3) & 0x1F;
          const b = opcode & 0x07;
          cpu.data[0x20 + A] &= ~(1 << b);
          cpu.pc += 1;
          cpu.cycles += 2;
        }
        // CP Rd, Rr (0001 01rd dddd rrrr)
        else if ((opcode & 0xFC00) === 0x1400) {
          const d = (opcode >> 4) & 0x1F;
          const r = ((opcode & 0x0200) >> 5) | (opcode & 0x0F);
          const res = (cpu.data[d] - cpu.data[r]) & 0xFF;
          if (res === 0) cpu.data[REG_SREG] |= 0x02; else cpu.data[REG_SREG] &= ~0x02;
          if (cpu.data[d] < cpu.data[r]) cpu.data[REG_SREG] |= 0x01; else cpu.data[REG_SREG] &= ~0x01;
          cpu.pc += 1;
          cpu.cycles += 1;
        }
        // CPI Rd, K (0011 KKKK dddd KKKK)
        else if ((opcode & 0xF000) === 0x3000) {
          const d = 16 + ((opcode >> 4) & 0x0F);
          const K = ((opcode & 0x0F00) >> 4) | (opcode & 0x0F);
          const res = (cpu.data[d] - K) & 0xFF;
          if (res === 0) cpu.data[REG_SREG] |= 0x02; else cpu.data[REG_SREG] &= ~0x02;
          if (cpu.data[d] < K) cpu.data[REG_SREG] |= 0x01; else cpu.data[REG_SREG] &= ~0x01;
          cpu.pc += 1;
          cpu.cycles += 1;
        }
        // INC Rd (1001 010d dddd 0011)
        else if ((opcode & 0xFE0F) === 0x9403) {
          const d = (opcode >> 4) & 0x1F;
          cpu.data[d] = (cpu.data[d] + 1) & 0xFF;
          cpu.pc += 1;
          cpu.cycles += 1;
        }
        // DEC Rd (1001 010d dddd 1010)
        else if ((opcode & 0xFE0F) === 0x940A) {
          const d = (opcode >> 4) & 0x1F;
          cpu.data[d] = (cpu.data[d] - 1) & 0xFF;
          cpu.pc += 1;
          cpu.cycles += 1;
        }
        // RJMP k (1100 kkkk kkkk kkkk)
        else if ((opcode & 0xF000) === 0xC000) {
          let k = opcode & 0x0FFF;
          if (k & 0x0800) k -= 0x1000;
          cpu.pc = (cpu.pc + 1 + k) & 0x1FFFF;
          cpu.cycles += 2;
        }
        // JMP k (32-bit instruction: 1001 010k kkkk 110k + k15..0)
        else if ((opcode & 0xFE0E) === 0x940C) {
          const kLow = cpu.progMem[cpu.pc + 1] || 0;
          const kHigh = ((opcode & 0x01F0) >> 3) | (opcode & 0x01);
          cpu.pc = ((kHigh << 16) | kLow) & 0x1FFFF;
          cpu.cycles += 3;
        }
        // RCALL k (1101 kkkk kkkk kkkk)
        else if ((opcode & 0xF000) === 0xD000) {
          let k = opcode & 0x0FFF;
          if (k & 0x0800) k -= 0x1000;
          cpu.pc = (cpu.pc + 1 + k) & 0x1FFFF;
          cpu.cycles += 3;
        }
        // BRBS / BRBC conditional branch (1111 0xxx xxxx xxxx)
        else if ((opcode & 0xF800) === 0xF000) {
          const isClear = (opcode & 0x0400) !== 0;
          const bit = opcode & 0x07;
          let k = (opcode >> 3) & 0x7F;
          if (k & 0x40) k -= 0x80;
          const bitSet = (cpu.data[REG_SREG] & (1 << bit)) !== 0;
          if ((isClear && !bitSet) || (!isClear && bitSet)) {
            cpu.pc = (cpu.pc + 1 + k) & 0x1FFFF;
            cpu.cycles += 2;
          } else {
            cpu.pc += 1;
            cpu.cycles += 1;
          }
        }
        else {
          cpu.pc = (cpu.pc + 1) & 0x1FFFF;
          cpu.cycles += 1;
        }
        cpu.instructionsExecuted += 1;
      }

      function stepAvr8CycleBatch(dtSec, m1, m2, isMega2, wireSignals) {
        if (!cpu.hexLoaded) {
          buildSynthesizedAvr8Program();
        }
        // Map physical input signals into ATmega2560 PINx input registers (INPUT_PULLUP, active-LOW).
        // Only pins the loaded firmware uses are touched (v23.0: no pin 5 float switch).
        AVR_INPUT_SIGNALS.forEach(sig => {
          const ref = avrPinRef(avrSignalPin(sig));
          if (!ref) return;
          if (sig.low(m1)) cpu.data[ref.pin] &= ~(1 << ref.bit);
          else cpu.data[ref.pin] |= (1 << ref.bit);
        });

        // Write current tank levels & thresholds into SRAM mailbox for AVR8 instructions
        cpu.data[SRAM_GL_CM]       = Math.max(0, Math.min(255, Math.round(m1.gl)));
        cpu.data[SRAM_LOW_TH]      = Math.max(0, Math.min(255, Math.round(m1.low_level)));
        cpu.data[SRAM_SAFE_TH]     = Math.max(0, Math.min(255, Math.round(m1.safe_level)));
        cpu.data[SRAM_HIGH_TH]     = Math.max(0, Math.min(255, Math.round(m1.high_level)));
        cpu.data[SRAM_LT5_CM]      = Math.max(0, Math.min(255, Math.round(m1.toren_lt5_level)));
        cpu.data[SRAM_LT5_LOW_TH]  = Math.max(0, Math.min(255, Math.round(m1.toren_lt5_low)));
        cpu.data[SRAM_LT5_HIGH_TH] = Math.max(0, Math.min(255, Math.round(m1.toren_lt5_high)));

        // Execute a real slice of AVR8 instructions proportional to dtSec (capped for smooth 60fps UI)
        const stepsToRun = Math.max(64, Math.min(4096, Math.round(dtSec * 1200)));
        for (let s = 0; s < stepsToRun; s++) {
          avrInstruction();
        }
        // Advance cycle counter to reflect 16 MHz real-time crystal progression
        cpu.cycles += Math.round(dtSec * cpu.clockHz);

        // Synchronize ATmega2560 PORTx output registers with the active-LOW relay model, only for relay
        // pins the loaded firmware drives (v23.0: no parallel relays on 41/42).
        AVR_RELAY_SIGNALS.forEach(sig => {
          const ref = avrPinRef(avrSignalPin(sig));
          if (!ref) return;
          if (sig.on(m1, wireSignals || {})) cpu.data[ref.port] &= ~(1 << ref.bit);
          else cpu.data[ref.port] |= (1 << ref.bit);
        });

        // Heartbeat LED (LED_BUILTIN) only when the firmware uses it
        const ledRef = avrPinRef(avrSignalPin({ key: "HEARTBEAT_LED", legacy: "13" }));
        if (ledRef) {
          if (m1.cnt % 2 === 0) cpu.data[ledRef.port] |= (1 << ledRef.bit);
          else cpu.data[ledRef.port] &= ~(1 << ledRef.bit);
        }

        updateAvr8TelemetryUi();
      }

      const esp32Qemu = {
        pc: 0x403801A0,
        cycles: 0,
        binLoaded: false,
        binLabel: "",
        machine: "esp32c3",
        arch: "RISC-V RV32IMC @ 160MHz"
      };

      function setEsp32QemuImageInfo(info) {
        if (!info) return;
        esp32Qemu.binLoaded = true;
        esp32Qemu.machine = info.machine || "esp32c3";
        esp32Qemu.arch = info.arch || "RISC-V RV32IMC";
        esp32Qemu.binLabel = `${info.bin_filename || "esp32.bin"} (${(info.bin_size || 0).toLocaleString()} B)`;
        cpu.hexSourceLabel = esp32Qemu.binLabel;
        updateAvr8TelemetryUi();
      }

      // P136: honest status — what really runs each MCU (firmware twin on this computer, or the real AVR binary in
      // avr8js, src/04e / 04f). The old synthesized-program read-outs (PC / SP / fake ESP32 QEMU counters) are gone.
      function updateAvr8TelemetryUi() {
        const isAvr8 = (simState.simEngine === "avr8js");
        const coreLbl = document.getElementById("lblSimEngineCoreName");
        const espCoreLbl = document.getElementById("lblEsp32QemuCoreName");
        const hexLbl = document.getElementById("lblAvr8HexStatus");
        const regRow = document.getElementById("avr8RegisterReadoutRow");
        const list = (simideTwin && typeof simideTwin.list === "function") ? simideTwin.list() : [];
        const label = t => !t ? null : (t.state !== "running" ? (t.state === "building" ? "building…" : (t.state === "failed" ? "not available — behavioural model" : t.state))
          : (t.engine === "avr8js" ? "avr8js — real AVR binary" + (t.mhz ? ` (${t.mhz} of 16 MHz)` : "") : "Firmware twin (built for this computer)"));
        const mcu = list.find(t => t.role === "mcu"), bridge = list.find(t => t.role === "bridge");
        if (coreLbl) {
          coreLbl.textContent = label(mcu) || (isAvr8 ? "AVR emulator (avr8js) on ▶ Start" : "Firmware twin on ▶ Start (AVR emulator as fallback)");
          coreLbl.className = (mcu && mcu.engine === "avr8js") || (!mcu && isAvr8) ? "text-amber-300 font-bold" : "text-cyan-300 font-bold";
        }
        if (espCoreLbl) {
          espCoreLbl.textContent = label(bridge) || "Firmware twin on ▶ Start";
          espCoreLbl.className = "text-emerald-300 font-bold";
        }
        if (hexLbl) hexLbl.textContent = mcu && mcu.engine === "avr8js" ? "Real .hex (arduino-cli)" : "Source .ino (compiled for this computer)";
        if (regRow) regRow.classList.add("hidden");
      }

      // Initialize default synthesized .hex image on startup
      resetCpu();
      buildSynthesizedAvr8Program();

      return {
        cpu,
        resetCpu,
        buildSynthesizedAvr8Program,
        loadHexFirmware,
        setEsp32QemuImageInfo,
        stepAvr8CycleBatch,
        updateAvr8TelemetryUi
      };
    })());


    // ========================================================================
    // 10A. ESP32 GPIO MATRIX (`SignalRouter`), UNIFIED `PinManager` FACADE,
    //      AND MODULAR `PartSimulationRegistry` (HYBRID BINARY + .INO PARSER)
    // ========================================================================
    export const ESP32_SIGNAL_IDS = Object.freeze({
      SIG_UART0_RXD: 14,
      SIG_UART0_TXD: 14,
      SIG_UART1_RXD: 17,
      SIG_UART1_TXD: 17,
      SIG_I2CEXT0_SCL: 29,
      SIG_I2CEXT0_SDA: 30,
      SIG_SPID_MOSI: 63,
      SIG_SPIQ_MISO: 64,
      SIG_SPICLK: 65,
      SIG_SPICS0: 66,
      SIG_LEDC_HS_CH0: 72,
      SIG_LEDC_HS_CH1: 73,
      SIG_LEDC_HS_CH2: 74,
      SIG_LEDC_HS_CH3: 75,
      SIG_LEDC_HS_CH4: 76,
      SIG_LEDC_HS_CH5: 77,
      SIG_LEDC_HS_CH6: 78,
      SIG_LEDC_HS_CH7: 79,
      SIG_LEDC_LS_CH0: 80,
      SIG_LEDC_LS_CH1: 81,
      SIG_LEDC_LS_CH2: 82,
      SIG_LEDC_LS_CH3: 83,
      SIG_LEDC_LS_CH4: 84,
      SIG_LEDC_LS_CH5: 85,
      SIG_LEDC_LS_CH6: 86,
      SIG_LEDC_LS_CH7: 87,
      SIG_RMT_OUT_CH0: 88,
      SIG_RMT_OUT_CH1: 89,
      SIG_RMT_OUT_CH2: 90,
      SIG_RMT_OUT_CH3: 91,
      SIG_I2CEXT1_SCL: 95,
      SIG_I2CEXT1_SDA: 96,
      SIG_UART2_TXD: 198,
      SIG_GPIO_OUT_IDX: 256
    });
    window.ESP32_SIGNAL_IDS = ESP32_SIGNAL_IDS;

    export function ledcSignalForChannel(channel) {
      const ch = Math.max(0, Math.min(15, parseInt(channel, 10) || 0));
      return ch < 8 ? (72 + ch) : (80 + (ch - 8));
    }
    window.ledcSignalForChannel = ledcSignalForChannel;

    export function rmtSignalForChannel(channel) {
      const ch = Math.max(0, Math.min(3, parseInt(channel, 10) || 0));
      return 88 + ch;
    }
    window.rmtSignalForChannel = rmtSignalForChannel;

    export function signalNameFromId(sigId) {
      const id = Number(sigId);
      if (id >= 72 && id <= 79) return `LEDC_HS_CH${id - 72} (${id})`;
      if (id >= 80 && id <= 87) return `LEDC_LS_CH${id - 80} (${id})`;
      if (id >= 88 && id <= 91) return `RMT_OUT_CH${id - 88} (${id})`;
      for (const [k, v] of Object.entries(ESP32_SIGNAL_IDS)) {
        if (v === id) return `${k.replace(/^SIG_/, "")} (${id})`;
      }
      return `SIG_${id}`;
    }
    window.signalNameFromId = signalNameFromId;

    export class SimIdeSignalRouter {
      constructor(boardId = "esp_bridge", gpioCount = 40) {
        this.boardId = boardId;
        this.gpioCount = gpioCount;
        // Mirrors hardware gpio_out_sel[40]: pinName/gpioNum -> signalId
        this.gpioOutSel = new Map();
        // Reverse index: signalId -> Set<pinName>
        this.signalToPins = new Map();
        // Per-channel LEDC duty cycle state (0..15 -> { dutyPct: 0..100, rawDuty: 0..8191, freqHz: 5000, bits: 13 })
        this.ledcChannels = new Map();
        for (let ch = 0; ch < 16; ch++) {
          this.ledcChannels.set(ch, { channel: ch, signalId: ledcSignalForChannel(ch), dutyPct: 0, rawDuty: 0, freqHz: 5000, bits: 13 });
        }
        this.lastParsedInoHash = "";
        this.resetDefaults();
      }

      _normalizePin(gpioPin) {
        const raw = String(gpioPin ?? "").trim();
        if (raw.includes(":")) return raw.split(":")[1];
        return raw.replace(/^GPIO/i, "").replace(/^IO/i, "");
      }

      resetDefaults() {
        this.gpioOutSel.clear();
        this.signalToPins.clear();
        if (this.boardId === "esp_bridge") {
          // Default ESP32-C3 SuperMini / ESP32 Bridge hardware matrix routes
          this.updateRouting("4", ESP32_SIGNAL_IDS.SIG_UART1_RXD, { source: "default", desc: "RS485 UART1 RX (GPIO4)" });
          this.updateRouting("3", ESP32_SIGNAL_IDS.SIG_UART1_TXD, { source: "default", desc: "RS485 UART1 TX (GPIO3)" });
          this.updateRouting("8", ESP32_SIGNAL_IDS.SIG_LEDC_HS_CH0, { source: "default", desc: "Onboard Status LED PWM (GPIO8)" });
          this.updateRouting("6", ESP32_SIGNAL_IDS.SIG_LEDC_HS_CH1, { source: "default", desc: "Cooling Fan PWM / Trigger (GPIO6 / FAN_RELAY_PIN)" });
        }
      }

      updateRouting(gpioPin, signalId, meta = {}) {
        const pin = this._normalizePin(gpioPin);
        if (!pin) return;
        const sig = Number(signalId);
        // Remove previous mapping for this pin if any
        if (this.gpioOutSel.has(pin)) {
          const prevSig = this.gpioOutSel.get(pin).signalId;
          const prevSet = this.signalToPins.get(prevSig);
          if (prevSet) {
            prevSet.delete(pin);
            if (prevSet.size === 0) this.signalToPins.delete(prevSig);
          }
        }
        this.gpioOutSel.set(pin, {
          pin,
          signalId: sig,
          signalName: signalNameFromId(sig),
          updatedAt: Date.now(),
          ...meta
        });
        if (!this.signalToPins.has(sig)) {
          this.signalToPins.set(sig, new Set());
        }
        this.signalToPins.get(sig).add(pin);
      }

      clearRouting(gpioPin) {
        const pin = this._normalizePin(gpioPin);
        if (!this.gpioOutSel.has(pin)) return false;
        const prevSig = this.gpioOutSel.get(pin).signalId;
        this.gpioOutSel.delete(pin);
        const prevSet = this.signalToPins.get(prevSig);
        if (prevSet) {
          prevSet.delete(pin);
          if (prevSet.size === 0) this.signalToPins.delete(prevSig);
        }
        return true;
      }

      pinsForSignal(signalId) {
        const set = this.signalToPins.get(Number(signalId));
        return set ? Array.from(set) : [];
      }

      signalForPin(gpioPin) {
        const pin = this._normalizePin(gpioPin);
        const entry = this.gpioOutSel.get(pin);
        return entry ? entry.signalId : null;
      }

      getActiveRoutes() {
        return Array.from(this.gpioOutSel.values());
      }

      /**
       * 1:1 with Velxio's SignalRouter.replace_snapshot(gpio_out_sel_array):
       * Compares a 40-entry gpio_out_sel array from QEMU / backend against current state,
       * updates routing, and returns { routed: [{gpio, signalId}], cleared: [gpio] } diff.
       */
      replaceSnapshot(outSelArray) {
        const routed = [];
        const cleared = [];
        if (!Array.isArray(outSelArray)) return { routed, cleared };
        for (let gpio = 0; gpio < outSelArray.length; gpio++) {
          const pin = String(gpio);
          const sig = Number(outSelArray[gpio]);
          const curSig = this.signalForPin(pin);
          if (!sig || sig === ESP32_SIGNAL_IDS.SIG_GPIO_OUT_IDX || sig <= 0) {
            if (curSig !== null) {
              this.clearRouting(pin);
              cleared.push(gpio);
            }
          } else if (curSig !== sig) {
            this.updateRouting(pin, sig, { source: "qemu_snapshot" });
            routed.push({ gpio, signalId: sig });
          }
        }
        return { routed, cleared };
      }

      /**
       * Hybrid .ino Parser: Pre-populates gpio_out_sel[40] in Behavioral / Fast-Parse mode
       * by scanning ledcSetup, ledcAttachPin, ledcAttach, ledcAttachChannel, analogWrite,
       * Serial1.begin, Wire.begin, FastLED.addLeds, and Adafruit_NeoPixel in the active .ino code!
       */
      syncFromInoSource(inoText) {
        const src = String(inoText || "");
        if (!src || src === this.lastParsedInoHash) return;
        this.lastParsedInoHash = src;

        // Resolve #define / const int pin constants first
        const constMap = {};
        const defRe = /#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+(\d+)/g;
        let m;
        while ((m = defRe.exec(src)) !== null) {
          constMap[m[1]] = m[2];
        }
        const varRe = /\b(?:const\s+)?(?:int|uint8_t|byte)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)\s*;/g;
        while ((m = varRe.exec(src)) !== null) {
          constMap[m[1]] = m[2];
        }
        const resolveTok = (tok) => {
          const t = String(tok || "").trim();
          if (/^\d+$/.test(t)) return t;
          return constMap[t] !== undefined ? String(constMap[t]) : null;
        };

        // 1. Arduino-ESP32 2.x: ledcAttachPin(pin, channel)
        const attach2Re = /\bledcAttachPin\s*\(\s*([^,)]+)\s*,\s*([^)]+)\)/g;
        while ((m = attach2Re.exec(src)) !== null) {
          const pin = resolveTok(m[1]);
          const ch = resolveTok(m[2]);
          if (pin !== null && ch !== null) {
            this.updateRouting(pin, ledcSignalForChannel(parseInt(ch, 10)), { source: "ino_ledcAttachPin" });
          }
        }

        // 2. Arduino-ESP32 3.x: ledcAttachChannel(pin, freq, bits, channel) & ledcAttach(pin, freq, bits)
        const attach3ChRe = /\bledcAttachChannel\s*\(\s*([^,)]+)\s*,\s*[^,)]+\s*,\s*[^,)]+\s*,\s*([^)]+)\)/g;
        while ((m = attach3ChRe.exec(src)) !== null) {
          const pin = resolveTok(m[1]);
          const ch = resolveTok(m[2]);
          if (pin !== null && ch !== null) {
            this.updateRouting(pin, ledcSignalForChannel(parseInt(ch, 10)), { source: "ino_ledcAttachChannel" });
          }
        }
        let autoCh = 2;
        const attach3Re = /\bledcAttach\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*,\s*([^)]+)\)/g;
        while ((m = attach3Re.exec(src)) !== null) {
          const pin = resolveTok(m[1]);
          if (pin !== null) {
            this.updateRouting(pin, ledcSignalForChannel(autoCh++ % 8), { source: "ino_ledcAttach" });
          }
        }

        // 3. Wire.begin(sda, scl)
        const wireRe = /\bWire\.begin\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g;
        while ((m = wireRe.exec(src)) !== null) {
          const sda = resolveTok(m[1]);
          const scl = resolveTok(m[2]);
          if (sda !== null) this.updateRouting(sda, ESP32_SIGNAL_IDS.SIG_I2CEXT0_SDA, { source: "ino_Wire.begin" });
          if (scl !== null) this.updateRouting(scl, ESP32_SIGNAL_IDS.SIG_I2CEXT0_SCL, { source: "ino_Wire.begin" });
        }

        // 4. Serial1.begin(baud, cfg, rxPin, txPin)
        const ser1Re = /\bSerial1\.begin\s*\(\s*[^,)]+\s*,\s*[^,)]+\s*,\s*([^,)]+)\s*,\s*([^)]+)\)/g;
        while ((m = ser1Re.exec(src)) !== null) {
          const rx = resolveTok(m[1]);
          const tx = resolveTok(m[2]);
          if (rx !== null) this.updateRouting(rx, ESP32_SIGNAL_IDS.SIG_UART1_RXD, { source: "ino_Serial1.begin" });
          if (tx !== null) this.updateRouting(tx, ESP32_SIGNAL_IDS.SIG_UART1_TXD, { source: "ino_Serial1.begin" });
        }

        // 5. FastLED / Adafruit_NeoPixel RMT channel routing
        const neoRe = /\bAdafruit_NeoPixel\s+\w+\s*\(\s*[^,)]+\s*,\s*([^,)]+)/g;
        while ((m = neoRe.exec(src)) !== null) {
          const pin = resolveTok(m[1]);
          if (pin !== null) this.updateRouting(pin, ESP32_SIGNAL_IDS.SIG_RMT_OUT_CH0, { source: "ino_NeoPixel" });
        }
      }
    }
    window.SimIdeSignalRouter = SimIdeSignalRouter;
    window.signalRouterMap = simideBind__("signalRouterMap", {
      esp_bridge: new SimIdeSignalRouter("esp_bridge", 40),
      mcu1: new SimIdeSignalRouter("mcu1", 70)
    });
    window.esp32SignalRouter = simideBind__("esp32SignalRouter", signalRouterMap.esp_bridge);

    export class SimIdePinManager {
      constructor() {
        this.pins = new Map();
        this.digitalListeners = new Map();
        this.pwmListeners = new Map();
        this.analogListeners = new Map();
        this.rmtListeners = new Map();
        this.globalListeners = new Set();
      }

      _normKey(boardOrKey, pinName = null) {
        if (pinName !== null && pinName !== undefined) {
          return `${boardOrKey}:${String(pinName).trim()}`;
        }
        const s = String(boardOrKey || "").trim();
        return s.includes(":") ? s : `mcu1:${s}`;
      }

      getPinState(boardOrKey, pinName = null) {
        const key = this._normKey(boardOrKey, pinName);
        if (!this.pins.has(key)) {
          this.pins.set(key, {
            key,
            digital: 0,
            analogMv: 0,
            adc10: 0,
            adc12: 0,
            pwmDuty: 0.0,
            pwmRaw: 0,
            mode: "INPUT",
            pullup: false,
            signalId: null,
            drivenBy: null,
            rmtPixels: null,
            updatedAt: 0
          });
        }
        return this.pins.get(key);
      }

      setPinMode(boardOrKey, pinName, mode = "INPUT") {
        const st = this.getPinState(boardOrKey, pinName);
        const up = String(mode || "INPUT").toUpperCase();
        st.mode = up;
        st.pullup = (up === "INPUT_PULLUP");
        if (st.pullup && !st.drivenBy) {
          const isEsp = st.key.startsWith("esp_bridge:");
          const vccMv = isEsp ? 3300 : 5000;
          st.digital = 1;
          st.analogMv = vccMv;
          st.adc10 = 1023;
          st.adc12 = 4095;
        }
        this._syncLegacyState(st);
        return st;
      }

      setPinState(boardOrKey, pinNameOrVal, maybeVal = undefined, meta = {}) {
        let key, digitalVal, extraMeta;
        if (typeof pinNameOrVal === "string" && maybeVal !== undefined) {
          key = this._normKey(boardOrKey, pinNameOrVal);
          digitalVal = maybeVal;
          extraMeta = meta || {};
        } else {
          key = this._normKey(boardOrKey, null);
          digitalVal = pinNameOrVal;
          extraMeta = maybeVal || {};
        }
        const st = this.getPinState(key);
        const prevDig = st.digital;
        const prevMv = st.analogMv;
        const prevPwm = st.pwmDuty;

        const isEsp = key.startsWith("esp_bridge:");
        const railMv = isEsp ? 3300 : 5000;
        const dig = digitalVal ? 1 : 0;
        const mv = extraMeta.analogMv !== undefined && extraMeta.analogMv !== null
          ? Math.max(0, Math.min(5000, Math.round(Number(extraMeta.analogMv))))
          : (dig ? railMv : 0);

        st.digital = dig;
        st.analogMv = mv;
        st.adc10 = extraMeta.adc10 !== undefined ? extraMeta.adc10 : Math.max(0, Math.min(1023, Math.round((mv / railMv) * 1023)));
        st.adc12 = extraMeta.adc12 !== undefined ? extraMeta.adc12 : Math.max(0, Math.min(4095, Math.round((mv / railMv) * 4095)));
        if (extraMeta.pwm !== undefined && extraMeta.pwm !== null) {
          st.pwmRaw = Math.max(0, Math.min(255, Math.round(Number(extraMeta.pwm))));
          st.pwmDuty = +(st.pwmRaw / 255).toFixed(4);
        } else if (extraMeta.pwmDuty !== undefined && extraMeta.pwmDuty !== null) {
          st.pwmDuty = Math.max(0, Math.min(1, Number(extraMeta.pwmDuty)));
          st.pwmRaw = Math.round(st.pwmDuty * 255);
        } else {
          st.pwmRaw = dig ? 255 : 0;
          st.pwmDuty = dig ? 1.0 : 0.0;
        }
        if (extraMeta.mode) st.mode = extraMeta.mode;
        if (extraMeta.role) st.role = extraMeta.role;
        if (extraMeta.drivenBy) st.drivenBy = extraMeta.drivenBy;
        if (extraMeta.signalId !== undefined) st.signalId = extraMeta.signalId;
        Object.assign(st, extraMeta);
        st.digital = dig;
        st.analogMv = mv;
        st.updatedAt = Date.now();

        this._syncLegacyState(st);

        if (prevDig !== st.digital) this._emit(this.digitalListeners, key, st.digital, st);
        if (Math.abs(prevPwm - st.pwmDuty) > 0.001) this._emit(this.pwmListeners, key, st.pwmDuty, st);
        if (Math.abs(prevMv - st.analogMv) >= 2) this._emit(this.analogListeners, key, st.analogMv, st);
        this.globalListeners.forEach(fn => { try { fn(key, st); } catch (e) {} });
        return st;
      }

      updatePwm(boardOrKey, pinNameOrDuty, maybeDuty = undefined, meta = {}) {
        let key, duty0to1, extraMeta;
        if (typeof pinNameOrDuty === "string" && maybeDuty !== undefined) {
          key = this._normKey(boardOrKey, pinNameOrDuty);
          duty0to1 = Number(maybeDuty);
          extraMeta = meta || {};
        } else {
          key = this._normKey(boardOrKey, null);
          duty0to1 = Number(pinNameOrDuty);
          extraMeta = maybeDuty || {};
        }
        const clamped = Math.max(0, Math.min(1, Number.isNaN(duty0to1) ? 0 : duty0to1));
        const isEsp = key.startsWith("esp_bridge:");
        const railMv = isEsp ? 3300 : 5000;
        return this.setPinState(key, clamped > 0.05 ? 1 : 0, {
          ...extraMeta,
          pwmDuty: clamped,
          pwm: Math.round(clamped * 255),
          analogMv: Math.round(clamped * railMv),
          mode: "PWM"
        });
      }

      /**
       * Routes an ESP32 LEDC channel duty cycle (0..100%) through SignalRouter (gpio_out_sel[40])
       * to all mapped physical pins with ZERO broadcast and full multi-pin fan-out support!
       */
      updateLedcDuty(boardId = "esp_bridge", channel = 0, dutyPct = 0, extra = {}) {
        const router = signalRouterMap?.[boardId] || esp32SignalRouter;
        if (!router) return [];
        const ch = Math.max(0, Math.min(15, parseInt(channel, 10) || 0));
        const pct = Math.max(0, Math.min(100, Number(dutyPct) || 0));
        const sigId = ledcSignalForChannel(ch);
        const chEntry = router.ledcChannels.get(ch) || { channel: ch, signalId: sigId, bits: 13, freqHz: 5000 };
        chEntry.dutyPct = pct;
        chEntry.rawDuty = Math.round((pct / 100) * ((1 << (chEntry.bits || 13)) - 1));
        router.ledcChannels.set(ch, chEntry);

        const targetPins = router.pinsForSignal(sigId);
        const updatedKeys = [];
        targetPins.forEach(pin => {
          const key = `${boardId}:${pin}`;
          this.updatePwm(key, pct / 100, {
            signalId: sigId,
            signalName: signalNameFromId(sigId),
            ledcChannel: ch,
            ledcDutyPct: pct,
            ...extra
          });
          updatedKeys.push(key);
        });
        return updatedKeys;
      }

      /**
       * Routes an ESP32 RMT WS2812 RGB pixel frame through SignalRouter to the mapped GPIO pin(s).
       */
      updateRmtWs2812Frame(boardId = "esp_bridge", channel = 0, pixels = []) {
        const router = signalRouterMap?.[boardId] || esp32SignalRouter;
        if (!router) return [];
        const sigId = rmtSignalForChannel(channel);
        const targetPins = router.pinsForSignal(sigId);
        const updatedKeys = [];
        targetPins.forEach(pin => {
          const key = `${boardId}:${pin}`;
          const st = this.getPinState(key);
          st.rmtPixels = Array.isArray(pixels) ? pixels : [];
          st.signalId = sigId;
          st.updatedAt = Date.now();
          this._syncLegacyState(st);
          this._emit(this.rmtListeners, key, st.rmtPixels, st);
          updatedKeys.push(key);
        });
        return updatedKeys;
      }

      /**
       * Updates an 8-bit AVR I/O port (e.g. PORTA, PORTB, PORTC) and dispatches individual pin changes.
       */
      updatePort(boardId, portName, newValue, oldValue, bitToPinMap) {
        if (!bitToPinMap) return;
        const nv = newValue & 0xFF;
        const ov = (oldValue ?? ~nv) & 0xFF;
        const diff = nv ^ ov;
        if (diff === 0) return;
        for (let bit = 0; bit < 8; bit++) {
          if ((diff & (1 << bit)) && bitToPinMap[bit] !== undefined) {
            const bitVal = (nv >> bit) & 1;
            this.setPinState(boardId, String(bitToPinMap[bit]), bitVal, {
              mode: "OUTPUT",
              avrPort: `${portName}${bit}`
            });
          }
        }
      }

      onPinChange(pinKey, callback) {
        return this._sub(this.digitalListeners, this._normKey(pinKey), callback);
      }

      onPwmChange(pinKey, callback) {
        return this._sub(this.pwmListeners, this._normKey(pinKey), callback);
      }

      onAnalogChange(pinKey, callback) {
        return this._sub(this.analogListeners, this._normKey(pinKey), callback);
      }

      onRmtFrame(pinKey, callback) {
        return this._sub(this.rmtListeners, this._normKey(pinKey), callback);
      }

      _sub(map, key, cb) {
        if (typeof cb !== "function") return () => {};
        if (!map.has(key)) map.set(key, new Set());
        map.get(key).add(cb);
        return () => {
          const s = map.get(key);
          if (s) s.delete(cb);
        };
      }

      _emit(map, key, val, stateObj) {
        const s = map.get(key);
        if (s) {
          s.forEach(fn => {
            try { fn(key, val, stateObj); } catch (e) {}
          });
        }
      }

      _syncLegacyState(st) {
        if (!simState.mcuPinStates) simState.mcuPinStates = {};
        simState.mcuPinStates[st.key] = st;
      }
    }
    window.SimIdePinManager = SimIdePinManager;
    window.pinManager = simideBind__("pinManager", new SimIdePinManager());

    // ========================================================================
    // 10A-2. PLUGIN-BASED `PartSimulationRegistry` (Velxio Architecture Pattern)
    //        100% of component simulation behaviors live in modular plugins.
    //        `evaluateCanvasHardwarePeripherals` dispatches solely through
    //        `PartSimulationRegistry` with zero component if/else chains!
    // ========================================================================
    export const PartSimulationRegistry = {
      handlers: new Map(),

      register(partTagOrTypes, handlerObj) {
        const list = Array.isArray(partTagOrTypes) ? partTagOrTypes : [partTagOrTypes];
        list.forEach(t => {
          if (t) this.handlers.set(String(t).toLowerCase(), handlerObj);
        });
      },

      getHandler(partOrTag, explicitTag = null) {
        if (!partOrTag) return null;
        if (typeof partOrTag === "string") {
          return this.handlers.get(partOrTag.toLowerCase()) || null;
        }
        const tag = explicitTag || ((typeof resolveWokwiElementTag === "function") ? resolveWokwiElementTag(partOrTag) : "");
        if (tag && this.handlers.has(String(tag).toLowerCase())) {
          return this.handlers.get(String(tag).toLowerCase());
        }
        const t = String(partOrTag.type || "").toLowerCase();
        if (this.handlers.has(t)) return this.handlers.get(t);
        const pid = String(partOrTag.id || "").toLowerCase();
        return this.handlers.get(pid) || null;
      },

      listRegisteredTypes() {
        return Array.from(this.handlers.keys());
      },

      attachDomEvents(part, domElement) {
        if (!part || !domElement || domElement._simideEventsAttached) return;
        const h = this.getHandler(part);
        if (h && typeof h.attachEvents === "function") {
          domElement._simideEventsAttached = true;
          h.attachEvents(domElement, part, pinManager);
        }
      }
    };
    window.PartSimulationRegistry = PartSimulationRegistry;

    // ------------------------------------------------------------------------
    // INPUT / SENSOR / SWITCH / ENCODER / KEYPAD / IR PLUGINS
    // ------------------------------------------------------------------------

    // 1. Ultrasonic Distance & Water Level Sensors (HC-SR04 / AJ-SR04M)
    PartSimulationRegistry.register(["wokwi-hc-sr04", "simide-hc-sr04", "simide-aj-sr04m"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { activeNode, maxTank, mcuMap, driveMcuPin, telem } = ctx;
        const isUs1 = (part.id === "us1");
        const isUs2 = (part.id === "us2");
        const lvl = isUs1 ? activeNode.us1_level_cm : (isUs2 ? activeNode.us2_level_cm : parseFloat(part.attrs.waterLevelCm ?? 150));
        const distCm = Math.max(2, Math.min(400, maxTank - lvl));
        const echoUs = Math.round(distCm * 58);
        part.attrs.distanceCm = String(distCm.toFixed(1));
        part.attrs.echoUs = String(echoUs);
        driveMcuPin("ECHO", 1, 5000, { echoUs, distCm, waterLevelCm: lvl });
        const echoPeers = mcuMap["ECHO"] || [];
        if (!isUs1 && !isUs2) {
          const fwT = ctx.isMega2 ? "mega2" : "mega1";
          if (echoPeers.includes("mcu1:23") && simideModelPinActive(fwT, "mcu", "23", "read")) activeNode.us1_level_cm = lvl;
          if (echoPeers.includes("mcu1:25") && simideModelPinActive(fwT, "mcu", "25", "read")) activeNode.us2_level_cm = lvl;
        }
        telem.summary = `Level: ${lvl.toFixed(1)} cm · Dist: ${distCm.toFixed(1)} cm (${echoUs} µs)`;
      }
    });

    // 2. DHT22 Digital Temperature & Humidity Sensor
    PartSimulationRegistry.register(["wokwi-dht22", "simide-dht22"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { activeNode, driveMcuPin, telem } = ctx;
        const tempC = parseFloat(part.attrs.temperature ?? activeNode.box_temp ?? 28.5);
        const humPct = parseFloat(part.attrs.humidity ?? 65.0);
        part.attrs.temperature = String(tempC.toFixed(1));
        part.attrs.humidity = String(humPct.toFixed(1));
        if (part.attrs.syncBoxTemp !== "0") {
          activeNode.box_temp = tempC;
          activeNode.fan_on = (tempC >= (activeNode.fan_threshold || 35.0)) ? 1 : 0;
        }
        driveMcuPin("SDA", 1, 5000, { protocol: "DHT22_1WIRE", temperature: tempC, humidity: humPct });
        telem.summary = `${tempC.toFixed(1)} °C · ${humPct.toFixed(1)} %RH`;
      }
    });

    // 3. NTC Thermistor Temperature Sensor
    PartSimulationRegistry.register(["wokwi-ntc-temperature-sensor", "simide-ntc-temperature-sensor"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { activeNode, driveMcuPin, telem } = ctx;
        const tempC = parseFloat(part.attrs.temperature ?? activeNode.box_temp ?? 26.0);
        const thrC = parseFloat(part.attrs.thresholdTemp ?? 35.0);
        const tK = tempC + 273.15;
        const rNtc = 10000 * Math.exp(3950 * ((1 / tK) - (1 / 298.15)));
        const vOutMv = Math.round(5000 * (rNtc / (10000 + rNtc)));
        const doHigh = tempC >= thrC ? 1 : 0;
        part.attrs.temperature = String(tempC.toFixed(1));
        if (part.attrs.syncBoxTemp === "1") {
          activeNode.box_temp = tempC;
          activeNode.fan_on = (tempC >= (activeNode.fan_threshold || 35.0)) ? 1 : 0;
        }
        driveMcuPin("OUT", doHigh, vOutMv, { temperature: tempC, rOhm: Math.round(rNtc) });
        driveMcuPin("AO", doHigh, vOutMv, { temperature: tempC });
        driveMcuPin("DO", doHigh, doHigh ? 5000 : 0, { temperature: tempC });
        telem.summary = `${tempC.toFixed(1)} °C · AO=${(vOutMv / 1000).toFixed(2)}V · DO=${doHigh}`;
      }
    });

    // 4. DS18B20 Waterproof 1-Wire Temperature Probe
    PartSimulationRegistry.register(["board-ds18b20", "wokwi-ds18b20", "simide-ds18b20", "wokwi-tmp102", "simide-tmp102", "wokwi-ds1307", "simide-ds1307", "board-ds1307"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { activeNode, driveMcuPin, telem } = ctx;
        const tempC = parseFloat(part.attrs.temperature ?? activeNode.esp32_temp ?? 32.0);
        part.attrs.temperature = String(tempC.toFixed(1));
        if (part.attrs.syncEspTemp !== "0") {
          activeNode.esp32_temp = tempC;
          activeNode.esp32_temp_ok = 1;
          if (activeNode.esp32_fan_mode === "AUTO") {
            activeNode.esp32_fan_on = (tempC >= (activeNode.esp32_fan_threshold || 55.0)) ? 1 : 0;
          }
          activeNode.esp32_temp_alarm = (tempC >= (activeNode.esp32_temp_alarm_th || 60.0)) ? 1 : 0;
        }
        driveMcuPin("DQ", 1, 5000, { protocol: "ONEWIRE_DS18B20", temperature: tempC });
        telem.summary = `1-Wire: ${tempC.toFixed(1)} °C (0x28 ROM)`;
      }
    });

    // 5. Environmental & Biometric Analog/Digital Threshold Sensors
    PartSimulationRegistry.register([
      "wokwi-photoresistor-sensor", "simide-photoresistor-sensor",
      "wokwi-flame-sensor", "simide-flame-sensor",
      "wokwi-gas-sensor", "simide-gas-sensor",
      "wokwi-big-sound-sensor", "simide-big-sound-sensor",
      "wokwi-small-sound-sensor", "simide-small-sound-sensor",
      "wokwi-heart-beat-sensor", "simide-heart-beat-sensor"
    ], {
      type: "input",
      evaluateInput(part, ctx) {
        const { tag, driveMcuPin, telem } = ctx;
        let levelPct = parseFloat(part.attrs.levelPct ?? 45);
        const thrPct = parseFloat(part.attrs.thresholdPct ?? 60);
        let unitLbl = "%";
        if (tag === "wokwi-photoresistor-sensor") {
          const lux = parseFloat(part.attrs.lux ?? 450);
          levelPct = Math.max(0, Math.min(100, (lux / 1000) * 100));
          unitLbl = `${Math.round(lux)} lux`;
        } else if (tag === "wokwi-gas-sensor") {
          const ppm = parseFloat(part.attrs.ppm ?? 180);
          levelPct = Math.max(0, Math.min(100, (ppm / 1000) * 100));
          unitLbl = `${Math.round(ppm)} ppm`;
        } else if (tag === "wokwi-flame-sensor") {
          const irMw = parseFloat(part.attrs.flamePct ?? levelPct);
          levelPct = Math.max(0, Math.min(100, irMw));
          unitLbl = `Flame ${Math.round(levelPct)}%`;
        } else if (tag === "wokwi-heart-beat-sensor") {
          const bpm = parseFloat(part.attrs.bpm ?? 72);
          const phase = (simState.uptimeSec * (bpm / 60)) % 1;
          const pulseWave = phase < 0.18 ? Math.sin((phase / 0.18) * Math.PI) : 0.15;
          levelPct = Math.round(35 + pulseWave * 60);
          unitLbl = `${Math.round(bpm)} BPM`;
        } else {
          const db = parseFloat(part.attrs.soundDb ?? 52);
          levelPct = Math.max(0, Math.min(100, db));
          unitLbl = `${Math.round(db)} dB`;
        }
        const mv = Math.round((levelPct / 100) * 5000);
        const doState = levelPct >= thrPct ? 1 : 0;
        driveMcuPin("AO", doState, mv, { levelPct });
        driveMcuPin("DO", doState, doState ? 5000 : 0, { levelPct, thresholdPct: thrPct });
        driveMcuPin("OUT", doState, mv, { levelPct });
        telem.summary = `${unitLbl} · AO=${(mv / 1000).toFixed(2)}V · DO=${doState ? "HIGH" : "LOW"}`;
      }
    });

    // 6. PIR Motion Detector
    PartSimulationRegistry.register(["wokwi-pir-motion-sensor", "simide-pir-motion-sensor"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { driveMcuPin, telem } = ctx;
        const motionActive = part.attrs.motion === "1";
        driveMcuPin("OUT", motionActive ? 1 : 0, motionActive ? 5000 : 0, { motion: motionActive });
        telem.summary = motionActive ? "🚨 MOTION DETECTED (OUT=HIGH)" : "Standby (OUT=LOW)";
      }
    });

    // 7. HX711 24-Bit Load Cell Amplifier
    PartSimulationRegistry.register(["wokwi-hx711", "simide-hx711"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { activeNode, driveMcuPin, telem } = ctx;
        const weightKg = parseFloat(part.attrs.weightKg ?? (activeNode.gl * 0.5).toFixed(1));
        const raw24 = Math.round(weightKg * 42000);
        part.attrs.raw24 = String(raw24);
        driveMcuPin("DT", 1, 5000, { weightKg, raw24 });
        telem.summary = `Load: ${weightKg.toFixed(2)} kg · Raw24: ${raw24}`;
      }
    });

    // 8. MPU6050 6-Axis I2C IMU
    PartSimulationRegistry.register(["wokwi-mpu6050", "simide-mpu6050"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { m1, driveMcuPin, telem } = ctx;
        const ax = parseFloat(part.attrs.ax ?? 0.02);
        const ay = parseFloat(part.attrs.ay ?? -0.01);
        const az = parseFloat(part.attrs.az ?? 0.98);
        const gx = parseFloat(part.attrs.gx ?? 0.0);
        const vib = (m1.pump_tr_a || m1.pump_tr_b || m1.pump_sub) ? 0.12 * Math.sin(simState.uptimeSec * 18) : 0;
        const effAz = +(az + vib).toFixed(2);
        driveMcuPin("SDA", 1, 5000, { i2cAddr: "0x68", ax, ay, az: effAz, gx });
        driveMcuPin("INT", Math.abs(ax) > 1.5 || Math.abs(ay) > 1.5 ? 1 : 0);
        telem.summary = `I2C 0x68 · Accel=(${ax}, ${ay}, ${effAz}g)`;
      }
    });

    // 9. Slide Switch & Tilt Switch
    export const simideTorenSwitchMirror = { last: undefined };
    PartSimulationRegistry.register(["wokwi-slide-switch", "wokwi-tilt-switch", "simide-slide-switch", "simide-tilt-switch"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { m1, m2, isMega2, driveMcuPin, telem } = ctx;
        let isOn = part.attrs.value === "1";
        if (part.id === "sw_flow_a") isOn = !!(isMega2 ? m2.flow_tr_lab_a : m1.flow_a);
        else if (part.id === "sw_flow_b") isOn = !!(isMega2 ? m2.flow_tr_lab_b : m1.flow_b);
        else if (part.id === "sw_flow_c") isOn = !!m1.flow_c;
        else if (part.id === "sw_toren_radar" && simideModelParams("mega1").legacyFloat) isOn = !!m1.toren_kosong;
        else if (part.id === "sw_press") isOn = !!m2.pressure_switch;
        if (part.id === "sw_toren_radar" && !simideModelParams("mega1").legacyFloat) {
          // Firmware no longer reads this contact (v23.0): it is a plain manual switch. Mirror its position into
          // toren_kosong so every view (part renderer, popover) shows the same state; a toggle from the popover wins.
          if (simideTorenSwitchMirror.last !== undefined && m1.toren_kosong !== simideTorenSwitchMirror.last) isOn = !!m1.toren_kosong;
          m1.toren_kosong = isOn ? 1 : 0;
          simideTorenSwitchMirror.last = m1.toren_kosong;
        }
        part.attrs.value = isOn ? "1" : "0";
        driveMcuPin("2", isOn ? 1 : 0);
        driveMcuPin("1", isOn ? 1 : 0);
        driveMcuPin("3", isOn ? 0 : 1);
        driveMcuPin("OUT", isOn ? 1 : 0);
        telem.summary = isOn ? "CLOSED (ON / ACTIVE)" : "OPEN (OFF)";
      },
      attachEvents(el, part) {
        el.addEventListener("input", () => {
          part.attrs = part.attrs || {};
          part.attrs.value = el.value ? "1" : "0";
          stepFirmwareSimulation(0.05);
        });
      }
    });

    // 10. Tactile Pushbuttons (6mm & 12mm)
    PartSimulationRegistry.register(["wokwi-pushbutton", "wokwi-pushbutton-6mm", "simide-pushbutton", "simide-pushbutton-6mm"], {
      type: "input",
      driveInput(part, pressed) {
        if (!part) return;
        part.attrs = part.attrs || {};
        part.attrs.pressed = pressed ? "1" : "0";
      },
      evaluateInput(part, ctx) {
        const { m1, isMega2, activeNode, mcuMap, driveMcuPin, telem } = ctx;
        const pressed = part.attrs.pressed === "1";
        const sigVal = pressed ? 0 : 1;
        ["1.l", "1.r", "2.l", "2.r", "1", "2"].forEach(pn => driveMcuPin(pn, sigVal));
        if (pressed) {
          const allPeers = Object.values(mcuMap).flat();
          const fwT = isMega2 ? "mega2" : "mega1";
          const btnOn = pin => allPeers.includes(`mcu1:${pin}`) && simideModelPinActive(fwT, "mcu", pin, "read");
          if (btnOn("31")) activeNode.mode = (activeNode.mode === "AUTO" ? "MANUAL" : "AUTO");
          if (btnOn("41") && !isMega2) m1.primary_pump = (m1.primary_pump === "A" ? "B" : "A");
          if (btnOn("42") && !isMega2) { m1.perm_a = 0; m1.retry_a = 0; m1.state_a = "NORM"; }
          if (btnOn("44") && !isMega2) { m1.perm_b = 0; m1.retry_b = 0; m1.state_b = "NORM"; }
        }
        telem.summary = pressed ? "● PRESSED (CONTACTS CLOSED)" : "○ RELEASED (OPEN)";
      },
      attachEvents(el, part) {
        el.addEventListener("button-press", () => {
          part.attrs = part.attrs || {};
          part.attrs.pressed = "1";
          stepFirmwareSimulation(0.05);
        });
        el.addEventListener("button-release", () => {
          part.attrs = part.attrs || {};
          part.attrs.pressed = "0";
          stepFirmwareSimulation(0.05);
        });
      }
    });

    // 11. 8-Position DIP Switch
    PartSimulationRegistry.register(["wokwi-dip-switch-8", "simide-dip-switch-8"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { driveMcuPin, telem } = ctx;
        const rawVals = String(part.attrs.values || "0,0,0,0,0,0,0,0").split(",").map(v => v.trim() === "1" ? 1 : 0);
        while (rawVals.length < 8) rawVals.push(0);
        for (let i = 0; i < 8; i++) {
          driveMcuPin(`${i + 1}a`, rawVals[i]);
          driveMcuPin(`${i + 1}b`, rawVals[i]);
        }
        const byteVal = rawVals.reduce((acc, bit, idx) => acc | (bit << idx), 0);
        telem.summary = `Bits: ${rawVals.join("")} (0x${byteVal.toString(16).toUpperCase().padStart(2, "0")})`;
      }
    });

    // 12. Rotary & Slide Potentiometers
    PartSimulationRegistry.register(["wokwi-potentiometer", "wokwi-slide-potentiometer", "simide-potentiometer", "simide-slide-potentiometer"], {
      type: "input",
      driveAdc(part, rawValue0to1023) {
        if (!part) return;
        part.attrs = part.attrs || {};
        part.attrs.value = String(Math.max(0, Math.min(1023, Math.round(rawValue0to1023))));
      },
      evaluateInput(part, ctx) {
        const { activeNode, maxTank, driveMcuPin, telem } = ctx;
        const adcVal = Math.max(0, Math.min(1023, parseInt(part.attrs.value ?? "512", 10) || 0));
        const mv = Math.round((adcVal / 1023) * 5000);
        part.attrs.value = String(adcVal);
        driveMcuPin("SIG", adcVal >= 512 ? 1 : 0, mv, { adc: adcVal });
        if (part.attrs.bindTankLevel === "1") {
          const newGl = Math.round((adcVal / 1023) * maxTank);
          activeNode.gl = newGl;
          activeNode.us1_level_cm = newGl;
          activeNode.us2_level_cm = newGl;
        }
        telem.summary = `ADC=${adcVal} (${(mv / 1000).toFixed(2)} V · ${Math.round((adcVal / 1023) * 100)}%)`;
      },
      attachEvents(el, part) {
        el.addEventListener("input", () => {
          const v = Number(el.value ?? 512);
          part.attrs = part.attrs || {};
          part.attrs.value = String(Math.round(v));
          stepFirmwareSimulation(0.05);
        });
      }
    });

    // 13. KY-040 Rotary Encoder
    PartSimulationRegistry.register(["wokwi-ky-040", "simide-ky-040"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { driveMcuPin, telem } = ctx;
        const cnt = parseInt(part.attrs.counter ?? "0", 10) || 0;
        const swPressed = part.attrs.swPressed === "1";
        const clkPhase = Math.abs(cnt) % 2;
        const dtPhase = (Math.abs(cnt) + 1) % 2;
        driveMcuPin("CLK", clkPhase, clkPhase ? 5000 : 0, { encoderCount: cnt });
        driveMcuPin("DT", dtPhase, dtPhase ? 5000 : 0, { encoderCount: cnt });
        driveMcuPin("SW", swPressed ? 0 : 1, swPressed ? 0 : 5000, { swPressed });
        telem.summary = `Count: ${cnt} · SW: ${swPressed ? "PRESSED" : "OPEN"}`;
      }
    });

    // 14. Analog 2-Axis Joystick
    PartSimulationRegistry.register(["wokwi-analog-joystick", "simide-analog-joystick"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { driveMcuPin, telem } = ctx;
        const horz = Math.max(0, Math.min(1023, parseInt(part.attrs.horz ?? "512", 10) || 512));
        const vert = Math.max(0, Math.min(1023, parseInt(part.attrs.vert ?? "512", 10) || 512));
        const sel = part.attrs.pressed === "1";
        driveMcuPin("HORZ", horz >= 512 ? 1 : 0, Math.round((horz / 1023) * 5000), { adc: horz });
        driveMcuPin("VERT", vert >= 512 ? 1 : 0, Math.round((vert / 1023) * 5000), { adc: vert });
        driveMcuPin("SEL", sel ? 0 : 1, sel ? 0 : 5000, { pressed: sel });
        telem.summary = `X=${horz} · Y=${vert} · SEL=${sel ? "DOWN" : "UP"}`;
      }
    });

    // 15. 4x4 Matrix Membrane Keypad & Rotary Dialer
    PartSimulationRegistry.register(["wokwi-membrane-keypad", "wokwi-rotary-dialer", "simide-membrane-keypad", "simide-rotary-dialer"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { tag, driveMcuPin, telem } = ctx;
        const lastKey = part.attrs.lastKey || "-";
        const isPressing = part.attrs.keyActive === "1";
        if (tag === "wokwi-membrane-keypad") {
          const keyMap = {
            "1":[0,0],"2":[0,1],"3":[0,2],"A":[0,3],
            "4":[1,0],"5":[1,1],"6":[1,2],"B":[1,3],
            "7":[2,0],"8":[2,1],"9":[2,2],"C":[2,3],
            "*":[3,0],"0":[3,1],"#":[3,2],"D":[3,3]
          };
          const rc = keyMap[lastKey];
          ["R1","R2","R3","R4","C1","C2","C3","C4"].forEach(pn => driveMcuPin(pn, 1));
          if (isPressing && rc) {
            driveMcuPin(`R${rc[0] + 1}`, 0, 0, { key: lastKey });
            driveMcuPin(`C${rc[1] + 1}`, 0, 0, { key: lastKey });
          }
        } else {
          driveMcuPin("DIAL", isPressing ? 1 : 0);
          driveMcuPin("PULSE", isPressing ? (Math.floor(simState.uptimeSec * 10) % 2) : 1);
        }
        telem.summary = `Last Key: '${lastKey}' ${isPressing ? "(ACTIVE)" : "(IDLE)"}`;
      }
    });

    // 16. NEC Infrared Remote Transmitter
    PartSimulationRegistry.register(["wokwi-ir-remote", "simide-ir-remote"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { telem } = ctx;
        const code = part.attrs.lastCode || simState.irBus.lastCode || "0x00FF629D";
        const keyName = part.attrs.lastKey || simState.irBus.lastKey || "OK";
        telem.summary = `NEC TX: ${keyName} (${code})`;
      }
    });

    // 17. 38 kHz NEC Infrared Receiver
    PartSimulationRegistry.register(["wokwi-ir-receiver", "simide-ir-receiver"], {
      type: "input",
      evaluateInput(part, ctx) {
        const { driveMcuPin, telem } = ctx;
        const irRecent = (Date.now() - (simState.irBus.lastTs || 0)) < 1500;
        const code = simState.irBus.lastCode || "0x00FF629D";
        const keyName = simState.irBus.lastKey || "NONE";
        part.attrs.lastCode = code;
        part.attrs.lastKey = keyName;
        driveMcuPin("DAT", irRecent ? 0 : 1, irRecent ? 0 : 5000, { irCode: code, irKey: keyName });
        telem.summary = irRecent ? `RX NEC: ${keyName} (${code})` : `Idle (Last: ${keyName} ${code})`;
      }
    });

    // ------------------------------------------------------------------------
    // OUTPUT / DISPLAY / ACTUATOR / LOGIC / RELAY PLUGINS
    // ------------------------------------------------------------------------

    // 18. Standard LED Indicator (Digital + PWM Brightness)
    PartSimulationRegistry.register(["wokwi-led", "simide-led"], {
      type: "output",
      onUnpowered(part) {
        part.attrs.lit = "0";
        part.attrs.value = "0";
        part.attrs.pwmBrightness = 0;
      },
      onPinStateChange(pinName, state, part) {
        if (!part) return;
        part.attrs = part.attrs || {};
        if (pinName === "A") part.attrs.lit = state.digital ? "1" : "0";
        else if (pinName === "C") part.attrs.lit = state.digital ? "0" : "1";
      },
      onPwmChange(pinName, duty, part) {
        if (!part) return;
        part.attrs = part.attrs || {};
        part.attrs.pwmBrightness = String(Math.max(0, Math.min(1, duty)).toFixed(2));
        part.attrs.lit = duty > 0.05 ? "1" : "0";
      },
      evaluateOutput(part, ctx) {
        const { m1, m2, isMega2, activeNode, mcuMap, mcuOut, telem } = ctx;
        let isLit = part.attrs.manualLit === "1";
        const aPeers = mcuMap["A"] || [];
        const cPeers = mcuMap["C"] || [];
        if (aPeers.length > 0 && part.attrs.manualLit === undefined) {
          isLit = aPeers.some(ep => mcuOut[ep]?.digital === 1);
          const pwmPeer = aPeers.find(ep => mcuOut[ep]?.pwmDuty !== undefined);
          if (pwmPeer) part.attrs.pwmBrightness = String((mcuOut[pwmPeer].pwmDuty ?? (isLit ? 1 : 0)).toFixed(2));
        } else if (cPeers.length > 0 && part.attrs.manualLit === undefined) {
          isLit = cPeers.some(ep => mcuOut[ep]?.digital === 0);
        } else if (part.attrs.ledRole) {
          const r = part.attrs.ledRole;
          if (r === "tra") isLit = !!(isMega2 ? m2.pump_tr_lab_a : m1.pump_tr_a);
          else if (r === "trb") isLit = !!(isMega2 ? m2.pump_tr_lab_b : m1.pump_tr_b);
          else if (r === "sub") isLit = !!m1.pump_sub;
          else if (r === "err") isLit = !!activeNode.error_active;
          else if (r === "ovr") isLit = isMega2 ? !!m2.pressure_switch : (m1.override_state !== "NORMAL");
        } else if (part.attrs.manualLit !== undefined) {
          isLit = part.attrs.manualLit === "1";
        } else {
          isLit = part.attrs.lit === "1";
        }
        part.attrs.lit = isLit ? "1" : "0";
        telem.summary = `LED (${part.attrs.color || "green"}): ${isLit ? "ON (ILLUMINATED)" : "OFF"}`;
      }
    });

    // 19. RGB LED
    PartSimulationRegistry.register(["wokwi-rgb-led", "simide-rgb-led"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { readSignalPin, telem } = ctx;
        const rVal = parseFloat(part.attrs.red ?? (readSignalPin("R", 1) ? 1 : 0));
        const gVal = parseFloat(part.attrs.green ?? (readSignalPin("G", 1) ? 1 : 0));
        const bVal = parseFloat(part.attrs.blue ?? (readSignalPin("B", 0) ? 1 : 0));
        part.attrs.red = String(rVal);
        part.attrs.green = String(gVal);
        part.attrs.blue = String(bVal);
        telem.summary = `RGB(${Math.round(rVal * 255)}, ${Math.round(gVal * 255)}, ${Math.round(bVal * 255)})`;
      }
    });

    // 20. WS2812B NeoPixel / NeoPixel Matrix / LED Ring
    PartSimulationRegistry.register(["wokwi-neopixel", "wokwi-neopixel-matrix", "wokwi-led-ring", "simide-neopixel", "simide-neopixel-matrix", "simide-led-ring"], {
      type: "output",
      onRmtFrame(pixels, part) {
        if (!part || !Array.isArray(pixels) || pixels.length === 0) return;
        const [r, g, b] = pixels[0];
        part.attrs = part.attrs || {};
        part.attrs.activeColor = `rgb(${r || 0}, ${g || 0}, ${b || 0})`;
      },
      evaluateOutput(part, ctx) {
        const { m1, activeNode, maxTank, mcuMap, mcuOut, telem } = ctx;
        const dinPeers = [...(mcuMap["DIN"] || []), ...(mcuMap["DI"] || [])];
        const rmtPeer = dinPeers.find(ep => Array.isArray(mcuOut[ep]?.rmtPixels) && mcuOut[ep].rmtPixels.length > 0);
        if (rmtPeer) {
          const [r, g, b] = mcuOut[rmtPeer].rmtPixels[0];
          part.attrs.activeColor = `rgb(${r || 0}, ${g || 0}, ${b || 0})`;
          telem.summary = `WS2812B (RMT Frame): ${mcuOut[rmtPeer].rmtPixels.length} px · ${part.attrs.activeColor}`;
          return;
        }
        const mode = part.attrs.pixelMode || "tank_status";
        let hexColor = part.attrs.pixelColor || "#22d3ee";
        if (mode === "tank_status") {
          if (activeNode.error_active) hexColor = "#f43f5e";
          else if (activeNode.gl <= activeNode.safe_level) hexColor = "#f59e0b";
          else if (m1.pump_tr_a || m1.pump_tr_b || m1.pump_sub) hexColor = "#10b981";
          else hexColor = "#38bdf8";
        } else if (mode === "rainbow") {
          const hue = Math.round((simState.uptimeSec * 60) % 360);
          hexColor = `hsl(${hue}, 90%, 55%)`;
        }
        part.attrs.activeColor = hexColor;
        const pct = Math.max(0, Math.min(100, Math.round((activeNode.gl / maxTank) * 100)));
        telem.summary = `WS2812B (${mode}): ${pct}% Level · Color=${hexColor}`;
      }
    });

    // 21. 10-Segment LED Bar Graph
    PartSimulationRegistry.register(["wokwi-led-bar-graph", "simide-led-bar-graph"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { activeNode, maxTank, telem } = ctx;
        const mode = part.attrs.barMode || "tank_level";
        let litCount = parseInt(part.attrs.litBars ?? "6", 10);
        if (mode === "tank_level") {
          litCount = Math.max(0, Math.min(10, Math.round((activeNode.gl / maxTank) * 10)));
          part.attrs.litBars = String(litCount);
        }
        const vals = Array.from({ length: 10 }, (_, i) => (i < litCount ? 1 : 0));
        part.attrs.values = vals.join(",");
        telem.summary = `Bar Graph: ${litCount}/10 segments (${Math.round((activeNode.gl / maxTank) * 100)}%)`;
      }
    });

    // 22. 7-Segment & TM1637 4-Digit 7-Segment Displays
    PartSimulationRegistry.register(["wokwi-7segment", "wokwi-tm1637-7segment", "simide-7segment", "simide-tm1637-7segment"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { tag, activeNode, telem } = ctx;
        const dispMode = part.attrs.displayMode || "tank_gl";
        let textStr = part.attrs.displayText || "";
        if (dispMode === "tank_gl") {
          textStr = String(Math.round(activeNode.gl)).padStart(tag === "wokwi-tm1637-7segment" ? 4 : 1, "0");
        } else if (dispMode === "temp") {
          textStr = `${(activeNode.box_temp || 28.5).toFixed(1)}`;
        } else if (!textStr) {
          textStr = tag === "wokwi-tm1637-7segment" ? "0165" : "8";
        }
        part.attrs.liveText = textStr;
        telem.summary = `Display (${dispMode}): "${textStr.trim()}"`;
      }
    });

    // 23. Character LCDs (1602 / 2004), ILI9341 TFT & MAX7219 Dot Matrix
    PartSimulationRegistry.register([
      "wokwi-lcd1602", "wokwi-lcd2004", "wokwi-ssd1306", "board-ssd1306", "wokwi-ili9341", "wokwi-max7219-matrix",
      "simide-lcd1602", "simide-lcd2004", "simide-ili9341", "simide-max7219-matrix"
    ], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { m1, m2, isMega2, activeNode, telem } = ctx;
        const pumpStr = isMega2
          ? `LA:${m2.pump_tr_lab_a ? "ON" : "OF"} LB:${m2.pump_tr_lab_b ? "ON" : "OF"}`
          : `PA:${m1.pump_tr_a ? "ON" : "OF"} PB:${m1.pump_tr_b ? "ON" : "OF"} S:${m1.pump_sub ? "ON" : "OF"}`;
        const line1 = part.attrs.customLine1 || `${isMega2 ? "TOREN LT5" : "GROUNDTANK"} ${activeNode.mode}`;
        const line2 = part.attrs.customLine2 || `GL:${activeNode.gl.toFixed(1)}cm ${pumpStr.slice(0, 8)}`;
        const line3 = part.attrs.customLine3 || pumpStr;
        const line4 = part.attrs.customLine4 || (activeNode.error_active ? `ERR:${activeNode.error_messages.slice(0, 15)}` : `SYS OK T:${(activeNode.box_temp || 28).toFixed(1)}C`);
        part.attrs.liveLine1 = line1;
        part.attrs.liveLine2 = line2;
        part.attrs.liveLine3 = line3;
        part.attrs.liveLine4 = line4;
        telem.summary = `${line1} | ${line2}`;
      }
    });

    // 24. PWM Servo Motor
    PartSimulationRegistry.register(["wokwi-servo", "simide-servo"], {
      type: "output",
      onPwmChange(pinName, duty, part) {
        if (!part) return;
        part.attrs = part.attrs || {};
        const angle = Math.round(Math.max(0, Math.min(1, duty)) * 180);
        part.attrs.angle = String(angle);
      },
      evaluateOutput(part, ctx) {
        const { m1, m2, isMega2, mcuMap, mcuOut, telem } = ctx;
        const pwmPeers = mcuMap["PWM"] || [];
        const routedPwmPeer = pwmPeers.find(ep => mcuOut[ep]?.mode === "PWM" && mcuOut[ep]?.pwmDuty !== undefined);
        const servoMode = part.attrs.servoMode || "auto_valve";
        let angle = parseFloat(part.attrs.angle ?? "90");
        if (routedPwmPeer && part.attrs.servoMode === "pwm_pin") {
          angle = Math.round(mcuOut[routedPwmPeer].pwmDuty * 180);
          part.attrs.angle = String(angle);
        } else if (servoMode === "auto_valve") {
          const anyPump = isMega2 ? (m2.pump_tr_lab_a || m2.pump_tr_lab_b) : (m1.pump_tr_a || m1.pump_tr_b || m1.pump_sub);
          angle = anyPump ? 180 : 0;
          part.attrs.angle = String(angle);
        }
        const pulseUs = Math.round(544 + (angle / 180) * (2400 - 544));
        telem.summary = `Horn Angle: ${Math.round(angle)}° (PWM: ${pulseUs} µs)`;
      }
    });

    // 25. Stepper Motor, Biaxial Stepper & A4988 Driver
    PartSimulationRegistry.register(["wokwi-stepper-motor", "wokwi-biaxial-stepper", "wokwi-a4988", "simide-stepper-motor", "simide-biaxial-stepper", "simide-a4988"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { dt, m1, m2, isMega2, telem } = ctx;
        const stepMode = part.attrs.stepMode || "auto_pump";
        let angle = parseFloat(part.attrs.angle ?? "0");
        const rpm = parseFloat(part.attrs.rpm ?? "60");
        const anyPump = isMega2 ? (m2.pump_tr_lab_a || m2.pump_tr_lab_b) : (m1.pump_tr_a || m1.pump_tr_b || m1.pump_sub);
        const running = (stepMode === "manual_run") || (stepMode === "auto_pump" && anyPump);
        if (running) {
          angle = (angle + (rpm * 6 * dt)) % 360;
          part.attrs.angle = String(Math.round(angle));
        }
        telem.summary = `${running ? "RUNNING" : "HOLD"} · Angle=${Math.round(angle)}° (${rpm} RPM)`;
      }
    });

    // 26. KS2E-M-DC5 Signal Relay
    PartSimulationRegistry.register(["wokwi-ks2e-m-dc5", "simide-ks2e-m-dc5", "relay", "contactor", "pump", "simide-relay-module", "simide-pump"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { mcuMap, mcuOut, telem } = ctx;
        const coilPeers = [...(mcuMap["COIL1"] || []), ...(mcuMap["COIL2"] || [])];
        let energized = part.attrs.coilEnergized === "1";
        if (coilPeers.length > 0 && part.attrs.manualCoil === undefined) {
          energized = coilPeers.some(ep => mcuOut[ep]?.digital === 1);
          part.attrs.coilEnergized = energized ? "1" : "0";
        }
        telem.summary = energized
          ? "⚡ COIL ENERGIZED (P1→S1 NO, P2→S2 NO)"
          : "○ COIL DE-ENERGIZED (P1→O1 NC, P2→O2 NC)";
      }
    });

    // 27. 74HC595 / 74HC165 Shift Registers
    PartSimulationRegistry.register(["wokwi-74hc595", "wokwi-74hc165", "simide-74hc595", "simide-74hc165"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { telem } = ctx;
        const regByte = parseInt(part.attrs.registerByte ?? "170", 10) & 0xFF;
        const binStr = regByte.toString(2).padStart(8, "0");
        telem.summary = `Shift Reg: 0x${regByte.toString(16).toUpperCase().padStart(2, "0")} (${binStr})`;
      }
    });

    // 28. SPI MicroSD Card Logger
    PartSimulationRegistry.register(["wokwi-microsd-card", "simide-microsd-card"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const { isMega2, activeNode, telem } = ctx;
        if (Math.floor(simState.uptimeSec) !== (part._lastSdLogSec || -1) && Math.floor(simState.uptimeSec) % 5 === 0) {
          part._lastSdLogSec = Math.floor(simState.uptimeSec);
          const row = `${activeNode.timestamp || "12:00:00"},${isMega2 ? "MEGA2" : "MEGA1"},GL=${activeNode.gl.toFixed(1)}cm,MODE=${activeNode.mode},ERR=${activeNode.error_active}`;
          simState.sdCardLogRows.push(row);
          if (simState.sdCardLogRows.length > 25) simState.sdCardLogRows.shift();
        }
        telem.summary = `FAT32 Mounted · ${simState.sdCardLogRows.length} log records`;
      }
    });

    // 29. Metal Film Resistor
    PartSimulationRegistry.register(["wokwi-resistor", "simide-resistor"], {
      type: "output",
      evaluateOutput(part, ctx) {
        const ohms = part.attrs.value || "220";
        ctx.telem.summary = `Resistance: ${ohms} Ω (±1% Metal Film)`;
      }
    });

    // 30. Piezo Alarm Buzzer
    // 31. LM2596 DC-DC Adjustable Buck Power Supply Module
    PartSimulationRegistry.register(["part-dcdc-stepdown", "part-dc-dc-stepdown", "simide-lm2596-buck", "part-lm2596-buck"], {
      type: "output",
      onUnpowered(part, { telem } = {}) {
        if (part && part.attrs) part.attrs.regOk = "0";
        if (telem) telem.summary = "NO VIN (0V)";
      },
      evaluateOutput(part, { telem }) {
        const is3v3 = part.id === "buck_3v3";
        const vinOk = (typeof isRoleConnected === "function")
          ? (is3v3 ? (isRoleConnected("buck_3v3_vin") && isRoleConnected("buck_3v3_vin_gnd")) : (isRoleConnected("pwr_adapter_vcc") && isRoleConnected("pwr_adapter_gnd")))
          : true;
        const voutOk = vinOk && ((typeof isRoleConnected === "function")
          ? (is3v3 ? (isRoleConnected("esp_vcc") && isRoleConnected("esp_gnd")) : (isRoleConnected("buck_5v_vcc") && isRoleConnected("buck_5v_gnd")))
          : true);
        part.attrs.regOk = voutOk ? "1" : "0";
        const defVo = is3v3 ? "3.3V" : "5.0V";
        if (telem) telem.summary = voutOk ? `LM2596S ${part.attrs.vin || '12.0V'} -> ${part.attrs.vout || defVo} OK` : (vinOk ? "VOUT OPEN" : "NO VIN");
      }
    });

    // 31B. HW-532 / LR7843 Opto-Isolated MOSFET Driver & 12VDC Cooling Fan
    PartSimulationRegistry.register(["part-lr7843-mosfet", "simide-lr7843-mosfet"], {
      type: "output",
      onUnpowered(part, { telem } = {}) {
        if (part && part.attrs) part.attrs.active = "0";
        if (telem) telem.summary = "OFF (0V PWM)";
      },
      evaluateOutput(part, { activeNode, telem }) {
        const pwmOk = (typeof isRoleConnected === "function") ? (isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in")) : true;
        const on = !!(activeNode && activeNode.esp32_fan_on && pwmOk);
        part.attrs.active = on ? "1" : "0";
        if (telem) telem.summary = on ? "EL817+LR7843 ON (GPIO6 HIGH)" : "STANDBY (GPIO6 LOW)";
      }
    });

    PartSimulationRegistry.register(["part-dc-cooling-fan"], {
      type: "output",
      onUnpowered(part, { telem } = {}) {
        if (part && part.attrs) part.attrs.running = "0";
        if (telem) telem.summary = "STOPPED (0V)";
      },
      evaluateOutput(part, { activeNode, telem }) {
        const fanOk = (typeof isRoleConnected === "function")
          ? (isRoleConnected("esp_fan_pwm") && isRoleConnected("esp_fan_gnd_in") && isRoleConnected("mosfet_vplus_12v") && isRoleConnected("mosfet_gnd_12v") && isRoleConnected("esp_fan_vcc") && isRoleConnected("esp_fan_load"))
          : true;
        const on = !!(activeNode && activeNode.esp32_fan_on && fanOk);
        part.attrs.running = on ? "1" : "0";
        if (telem) telem.summary = on ? "12VDC FAN RUNNING (3200 RPM)" : "IDLE (0 RPM)";
      }
    });

    // 32. 4-Channel I2C-Safe Bi-Directional Logic Level Shifter (BSS138 x4)
    PartSimulationRegistry.register(["part-logic-level-shifter", "simide-logic-level-shifter-4ch"], {
      type: "io",
      onUnpowered(part, { telem } = {}) {
        if (part && part.attrs) part.attrs.active = "0";
        if (telem) telem.summary = "REF OPEN (HV/LV/GND)";
      },
      evaluateOutput(part, { telem }) {
        const llsPwrOk = (typeof isRoleConnected === "function") ? (isRoleConnected("lls_hv") && isRoleConnected("lls_lv") && isRoleConnected("lls_gnd")) : true;
        const llsSigOk = llsPwrOk && ((typeof isRoleConnected === "function") ? (isRoleConnected("uart_tx") && isRoleConnected("uart_rx")) : true);
        part.attrs.active = llsSigOk ? "1" : "0";
        if (telem) telem.summary = llsSigOk ? "4-Ch BSS138 5.0V <-> 3.3V OK" : (llsPwrOk ? "SIGNAL OPEN" : "REF OPEN");
      }
    });

    // 33. UART TTL to RS485 Two-Way Converter Module (CD4069BM + MAX485ESA)
    PartSimulationRegistry.register(["part-rs485-transceiver", "part-rs485-max485", "simide-ttl-to-rs485"], {
      type: "io",
      onUnpowered(part, { telem } = {}) {
        if (part && part.attrs) part.attrs.busActive = "0";
        if (telem) telem.summary = "RS485 UNPOWERED";
      },
      evaluateOutput(part, { telem }) {
        const rsPwrOk = (typeof isRoleConnected === "function") ? (isRoleConnected("rs485_vcc") && isRoleConnected("rs485_gnd")) : true;
        const rsBusOk = rsPwrOk && ((typeof isRoleConnected === "function") ? (isRoleConnected("rs485_di") && isRoleConnected("rs485_ro") && isRoleConnected("rs485_bus_a") && isRoleConnected("rs485_bus_b")) : true);
        part.attrs.busActive = rsBusOk ? "1" : "0";
        if (telem) telem.summary = rsBusOk ? "MAX485 Auto-Dir A+/B- OK" : "RS485 BUS OPEN";
      }
    });

    PartSimulationRegistry.register(["wokwi-buzzer", "simide-buzzer"], {
      type: "output",
      onPinStateChange(pinName, state, part) {
        if (!part) return;
        part.attrs = part.attrs || {};
        part.attrs.hasSignal = state.digital ? "1" : "0";
      },
      evaluateOutput(part, ctx) {
        const { activeNode, telem } = ctx;
        const bzManual = part.attrs.manualBuzz === "1";
        const bzWireOk = isInternalSubRoleConnected("btn_panel", ["sub_buzzer", "sub_buzzer_gnd"], ["bz_alarm"]);
        const bzOn = bzManual || !!(activeNode.error_active && !activeNode.alarm_ack && activeNode.buzzer_enabled && bzWireOk);
        part.attrs.hasSignal = bzOn ? "1" : "0";
        telem.summary = bzOn ? "🔊 SOUNDING ALARM (2.4 kHz)" : "🔇 SILENT (STANDBY)";
      }
    });

    // ------------------------------------------------------------------------
    // 10B. UNIVERSAL HARDWARE-IN-THE-LOOP (HIL) DISPATCHER
    //      Dispatches Pass 1 (Inputs) & Pass 2 (Outputs) via PartSimulationRegistry
    // ------------------------------------------------------------------------
    export function checkPartPowerContinuity(part, netGraph, allConns) {
      if (!part) return { powered: false, vccOk: false, gndOk: false, cutFault: false, mode: "NONE" };
      const pid = part.id;
      const pins = Array.isArray(part.pins) ? part.pins : [];
      const pwrPinNames = ["VCC", "VDD", "5V", "3V3", "3.3V", "V+", "V_PLUS", "VIN", "VIN_PLUS", "VM", "AVCC", "VCC_1", "VDD_1", "5V_IN"];
      const gndPinNames = ["GND", "VSS", "GND_1", "GND_2", "GND.1", "GND.2", "GND_IN", "GND_OUT", "VIN_GND", "VOUT_GND", "LOAD_NEG", "GND_B", "GND_L", "0V"];

      const partPwrPins = pins.filter(p => pwrPinNames.includes(String(p.name).toUpperCase()));
      const partGndPins = pins.filter(p => gndPinNames.includes(String(p.name).toUpperCase()));

      let hasAnyWire = false;
      let hasCutPowerOrGndWire = false;
      let hasCutSignalWire = false;
      (allConns || []).forEach(c => {
        if (!Array.isArray(c) || c.length < 2) return;
        const ep0 = String(c[0] || "");
        const ep1 = String(c[1] || "");
        if (ep0.startsWith(pid + ":") || ep1.startsWith(pid + ":")) {
          hasAnyWire = true;
          if (c[4] && c[4].cut) {
            const myPin = ep0.startsWith(pid + ":") ? ep0.split(":")[1] : ep1.split(":")[1];
            const up = String(myPin || "").toUpperCase();
            if (pwrPinNames.includes(up) || gndPinNames.includes(up) || up === "C" || up === "COM") {
              hasCutPowerOrGndWire = true;
            } else {
              hasCutSignalWire = true;
            }
          }
        }
      });

      if (hasCutPowerOrGndWire) {
        return { powered: false, vccOk: false, gndOk: false, cutFault: true, hasCutSignalWire, mode: "CUT_FAULT" };
      }

      const vccSources = [
        "mcu1:5V", "mcu1:5V_B", "mcu1:3.3V", "mcu1:VIN_5V", "mcu1:VIN", "mcu1:IOREF",
        "esp_bridge:5V", "esp_bridge:3V3", "esp_bridge:3.3V",
        "psu1:5V_OUT", "psu1:5V", "psu1:24V_OUT", "psu1:12V_OUT", "pwr_adapter:V_PLUS", "buck_5v:VOUT_5V", "buck_3v3:VOUT_3V3", "mosfet_fan:V_PLUS",
        "tb_rail:5V_1", "tb_rail:5V_2", "tb_rail:5V_3", "tb_rail:5V_4"
      ];
      const gndSources = [
        "mcu1:GND", "mcu1:GND.1", "mcu1:GND.2", "mcu1:GND.3", "mcu1:GND2", "mcu1:GND_IN", "mcu1:GND_B", "mcu1:GND_L",
        "esp_bridge:GND", "esp_bridge:GND_1", "esp_bridge:GND_2",
        "psu1:GND_OUT", "psu1:GND", "pwr_adapter:GND_OUT", "buck_5v:VOUT_GND", "buck_3v3:VOUT_GND", "mosfet_fan:GND_OUT", "mosfet_fan:LOAD",
        "tb_rail:GND_1", "tb_rail:GND_2", "tb_rail:GND_3", "tb_rail:GND_4"
      ];

      let vccOk = partPwrPins.length === 0;
      let gndOk = partGndPins.length === 0;

      if (netGraph && typeof netGraph.isConnected === "function") {
        if (!vccOk) {
          vccOk = partPwrPins.some(p => vccSources.some(src => netGraph.isConnected(`${pid}:${p.name}`, src)));
        }
        if (!gndOk) {
          gndOk = partGndPins.some(p => gndSources.some(src => netGraph.isConnected(`${pid}:${p.name}`, src)));
        }
      }

      const benchPower = (!hasAnyWire && part.attrs?.benchPower !== "0") || (part.attrs?.benchPower === "1");
      const powered = (vccOk && gndOk) || benchPower;
      return {
        powered,
        vccOk: vccOk || benchPower,
        gndOk: gndOk || benchPower,
        cutFault: false,
        hasCutSignalWire,
        hasAnyWire,
        mode: (vccOk && gndOk) ? "NETLIST_WIRED" : (benchPower ? "BENCH_AUTO" : "UNPOWERED")
      };
    }
    window.checkPartPowerContinuity = checkPartPowerContinuity;

    export function findConnectedMcuPinsForPart(part, netGraph) {
      const result = {};
      if (!part || !netGraph || typeof netGraph.getConnectedPeers !== "function") return result;
      const pins = Array.isArray(part.pins) ? part.pins : [];
      pins.forEach(p => {
        const ep = `${part.id}:${p.name}`;
        const peers = netGraph.getConnectedPeers(ep) || [];
        const mcuPeers = peers.filter(pr => pr.startsWith("mcu1:") || pr.startsWith("esp_bridge:"));
        if (mcuPeers.length > 0) {
          result[p.name] = mcuPeers;
        }
      });
      return result;
    }
    window.findConnectedMcuPinsForPart = findConnectedMcuPinsForPart;

    export function evaluateCanvasHardwarePeripherals(dt, m1, m2, isMega2) {
      const activeNode = isMega2 ? m2 : m1;
      const fwTarget = isMega2 ? "mega2" : "mega1";
      const maxTank = simideModelParams(fwTarget).tankHeightCm;
      // Firmware-bound model pins (null = the loaded firmware does not use the signal -> never read/drive it)
      const sigPin = (role, key, legacy) => simideModelSignalPin(fwTarget, role, key, legacy);
      if (!simState.mcuPinStates) simState.mcuPinStates = {};
      if (!simState.peripheralTelemetry) simState.peripheralTelemetry = {};
      if (!simState.irBus) simState.irBus = { lastCode: "0x00FF629D", lastKey: "OK", lastTs: 0, activePulse: false };
      if (!simState.sdCardLogRows) simState.sdCardLogRows = [];

      const schem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return;
      const netGraph = (typeof buildSchematicNetGraph === "function") ? buildSchematicNetGraph(schem) : null;
      const allConns = schem.connections || [];

      // Sync ESP32 SignalRouter from active .ino source if present (Hybrid Mode)
      const actNodeObj = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
      if (actNodeObj && esp32SignalRouter) {
        const combinedIno = (actNodeObj.ino_content || "") + "\n" + (actNodeObj.companion_ino_content || "");
        if (combinedIno.trim()) esp32SignalRouter.syncFromInoSource(combinedIno);
      }
      // Drop the router's built-in default routes (GPIO4/3/8/6) that the loaded bridge firmware does not use.
      if (esp32SignalRouter) {
        const router = esp32SignalRouter;
        const brgFw = simideModelFirmware(fwTarget, "bridge");
        const gateKey = brgFw ? brgFw.usage.hash : "";
        if (router.__simideGateKey !== gateKey) {
          router.__simideGateKey = gateKey;
          router.resetDefaults();
          router.lastParsedInoHash = "";
          const reIno = actNodeObj ? ((actNodeObj.ino_content || "") + "\n" + (actNodeObj.companion_ino_content || "")) : "";
          if (reIno.trim()) router.syncFromInoSource(reIno);
          if (brgFw) {
            router.getActiveRoutes().forEach(r => {
              if (r.source === "default" && !brgFw.usage.pins[String(r.pin)]) router.clearRouting(r.pin);
            });
          }
        }
      }

      const mcuOut = simState.mcuPinStates;
      const pm = pinManager;
      const setMcuOut = (pin, dig, pwmVal = null, roleDesc = "") => {
        if (pm) {
          pm.setPinState(pin, dig ? 1 : 0, {
            pwm: pwmVal !== null ? pwmVal : (dig ? 255 : 0),
            mode: "OUTPUT",
            role: roleDesc
          });
        } else {
          mcuOut[pin] = Object.assign(mcuOut[pin] || {}, {
            digital: dig ? 1 : 0,
            analogMv: dig ? 5000 : 0,
            adc10: dig ? 1023 : 0,
            pwm: pwmVal !== null ? pwmVal : (dig ? 255 : 0),
            mode: "OUTPUT",
            role: roleDesc
          });
        }
      };

      // Output drives: pin numbers from the loaded firmware's symbols. The literal second argument is the
      // pre-firmware-gating legacy pin and is used only when no firmware source exists for this MCU.
      const driveModelOut = (key, legacyPin, dig, pwmVal, roleDesc) => {
        const pin = sigPin("mcu", key, legacyPin);
        if (pin !== null) setMcuOut(`mcu1:${pin}`, dig, pwmVal, roleDesc);
      };
      driveModelOut("PUMP_A", "26", isMega2 ? m2.pump_tr_lab_a : m1.pump_tr_a, null, "PUMP_A");
      driveModelOut("PUMP_B", "27", isMega2 ? m2.pump_tr_lab_b : m1.pump_tr_b, null, "PUMP_B");
      driveModelOut("PUMP_SUB", "28", isMega2 ? 0 : m1.pump_sub, null, "PUMP_SUB");
      driveModelOut("RELAY_SERI", "32", m1.relay_seri_open, null, "RELAY_SERI");
      driveModelOut("RELAY_PAR_A", "33", m1.relay_paralel_a_closed, null, "RELAY_PAR_A");
      driveModelOut("RELAY_PAR_B", "34", m1.relay_paralel_b_closed, null, "RELAY_PAR_B");
      driveModelOut("HEARTBEAT_LED", "13", (simState.uptimeSec % 2 < 1) ? 1 : 0, null, "HEARTBEAT_L");
      driveModelOut("PANEL_FAN", "46", activeNode.fan_on ? 1 : 0, activeNode.fan_on ? 255 : 0, "PANEL_FAN");

      if (pm && esp32SignalRouter) {
        const ch0Duty = (esp32SignalRouter.manualLedcCh0Pct !== undefined)
          ? esp32SignalRouter.manualLedcCh0Pct
          : ((simState.uptimeSec % 2 < 1) ? 0 : 100);
        const ch1Duty = (esp32SignalRouter.manualLedcCh1Pct !== undefined)
          ? esp32SignalRouter.manualLedcCh1Pct
          : (activeNode.esp32_fan_on ? 100 : 0);
        pm.updateLedcDuty("esp_bridge", 0, ch0Duty, { role: "ESP32C3_STATUS_LED" });
        pm.updateLedcDuty("esp_bridge", 1, ch1Duty, { role: "ESP32_FAN_PWM" });
      } else {
        const ledPin = sigPin("bridge", "ESP_STATUS_LED", "8");
        const fanPin = sigPin("bridge", "ESP_FAN", "6");
        if (ledPin !== null) setMcuOut(`esp_bridge:${ledPin}`, (simState.uptimeSec % 2 < 1) ? 0 : 1, null, "ESP32C3_STATUS_LED");
        if (fanPin !== null) setMcuOut(`esp_bridge:${fanPin}`, activeNode.esp32_fan_on ? 1 : 0, null, "ESP32_FAN_PWM");
      }

      // Model input pins (read by the behavioural model only if the loaded firmware uses them)
      const inFlowA = sigPin("mcu", "FLOW_A", "2");
      const inFlowB = sigPin("mcu", "FLOW_B", "3");
      const inFlowC = isMega2 ? null : sigPin("mcu", "FLOW_C", "4");
      const inTorenFloat = isMega2 ? null : sigPin("mcu", "TOREN_FLOAT", "5");

      // First Pass: Dispatch Input / Sensor / Switch / Keypad / Encoder / IR plugins via PartSimulationRegistry
      schem.parts.forEach(part => {
        if (!part || !part.id) return;
        if (!part.attrs) part.attrs = {};
        const tag = (typeof resolveWokwiElementTag === "function") ? resolveWokwiElementTag(part) : String(part.type || "");
        const pwr = checkPartPowerContinuity(part, netGraph, allConns);
        const mcuMap = findConnectedMcuPinsForPart(part, netGraph);
        const telem = {
          id: part.id,
          tag,
          powered: pwr.powered,
          powerMode: pwr.mode,
          cutFault: pwr.cutFault,
          hasCutSignalWire: pwr.hasCutSignalWire,
          mcuMap,
          summary: "READY",
          outputs: {}
        };

        const driveMcuPin = (partPinName, digVal, analogMvVal = null, extra = {}) => {
          const peers = mcuMap[partPinName] || [];
          const mv = analogMvVal !== null ? analogMvVal : (digVal ? 5000 : 0);
          const adc = Math.max(0, Math.min(1023, Math.round((mv / 5000) * 1023)));
          telem.outputs[partPinName] = { digital: digVal ? 1 : 0, mv: Math.round(mv), adc };
          peers.forEach(mcuEp => {
            if (pm) {
              pm.setPinState(mcuEp, digVal ? 1 : 0, {
                analogMv: Math.round(mv),
                adc10: adc,
                drivenBy: `${part.id}:${partPinName}`,
                ...extra
              });
            } else {
              mcuOut[mcuEp] = Object.assign(mcuOut[mcuEp] || {}, {
                digital: digVal ? 1 : 0,
                analogMv: Math.round(mv),
                adc10: adc,
                drivenBy: `${part.id}:${partPinName}`,
                ...extra
              });
            }
            const pinShort = mcuEp.split(":")[1];
            if (mcuEp.startsWith("mcu1:")) {
              if (pinShort === inFlowA && !simState.autoFlow) { if (isMega2) m2.flow_tr_lab_a = digVal ? 1 : 0; else m1.flow_a = digVal ? 1 : 0; }
              if (pinShort === inFlowB && !simState.autoFlow) { if (isMega2) m2.flow_tr_lab_b = digVal ? 1 : 0; else m1.flow_b = digVal ? 1 : 0; }
              if (pinShort === inFlowC && !simState.autoFlow) { m1.flow_c = digVal ? 1 : 0; }
              if (pinShort === inTorenFloat) { m1.toren_kosong = digVal ? 1 : 0; }
            }
          });
        };

        if (!pwr.powered) {
          telem.summary = pwr.cutFault ? "FAULT: POWER/GND WIRE CUT" : "OFF (UNPOWERED)";
          simState.peripheralTelemetry[part.id] = telem;
          return;
        }

        const handler = PartSimulationRegistry.getHandler(part, tag);
        if (handler && typeof handler.evaluateInput === "function") {
          handler.evaluateInput(part, {
            dt, m1, m2, isMega2, activeNode, maxTank, tag, pwr, mcuMap, telem, driveMcuPin, mcuOut, pm
          });
        }

        simState.peripheralTelemetry[part.id] = telem;
      });

      // Second Pass: Dispatch Output / Display / Actuator / Logic / Relay plugins via PartSimulationRegistry
      schem.parts.forEach(part => {
        if (!part || !part.id) return;
        if (!part.attrs) part.attrs = {};
        const tag = (typeof resolveWokwiElementTag === "function") ? resolveWokwiElementTag(part) : String(part.type || "");
        const pwr = checkPartPowerContinuity(part, netGraph, allConns);
        const mcuMap = findConnectedMcuPinsForPart(part, netGraph);
        const telem = simState.peripheralTelemetry[part.id] || {
          id: part.id,
          tag,
          powered: pwr.powered,
          powerMode: pwr.mode,
          cutFault: pwr.cutFault,
          hasCutSignalWire: pwr.hasCutSignalWire,
          mcuMap,
          summary: "READY",
          outputs: {}
        };

        const readSignalPin = (pinName, fallbackVal = 0) => {
          const peers = mcuMap[pinName] || [];
          for (const ep of peers) {
            if (mcuOut[ep] !== undefined) return mcuOut[ep].digital ? 1 : 0;
          }
          return fallbackVal;
        };

        const handler = PartSimulationRegistry.getHandler(part, tag);
        if (!pwr.powered) {
          if (handler && typeof handler.onUnpowered === "function") {
            handler.onUnpowered(part, { tag, pwr, telem });
          }
          simState.peripheralTelemetry[part.id] = telem;
          return;
        }

        if (handler && typeof handler.evaluateOutput === "function") {
          handler.evaluateOutput(part, {
            dt, m1, m2, isMega2, activeNode, maxTank, tag, pwr, mcuMap, telem, readSignalPin, mcuOut, pm
          });
        }

        simState.peripheralTelemetry[part.id] = telem;
      });

      // P133: while the firmware twin runs, its real GPIO outputs decide the part states (overrides the behavioural model)
      if (typeof simideTwinApplyPartAttrs === "function") simideTwinApplyPartAttrs(schem);
      if (typeof syncLiveWokwiElementProps === "function") {
        syncLiveWokwiElementProps();
      }
      if (useElectricalStore && typeof useElectricalStore.syncFromLegacy === "function") {
        useElectricalStore.syncFromLegacy();
      }
      if (useSimulatorStore && typeof useSimulatorStore.syncFromLegacy === "function") {
        useSimulatorStore.syncFromLegacy();
      }
    }
    window.evaluateCanvasHardwarePeripherals = evaluateCanvasHardwarePeripherals;

    export function stepFirmwareSimulation(dtSec) {
      if (simState.firmwareCompileError) {
        if (simState.running) {
          simState.running = false;
          if (typeof syncPlayPauseButtonUi === "function") syncPlayPauseButtonUi();
        }
        return;
      }
      const dt = dtSec * simState.speed;
      const m1 = simState.mega1;
      const m2 = simState.mega2;
      const isMega2 = (simState.activePreset === "mega2");

      m1.cnt++;
      m2.cnt++;

      // Firmware-driven model: parameters, thresholds and capabilities come from the firmware loaded for
      // each MCU (see section 8C). Without a firmware source the legacy literals below are used.
      const fwP1 = simideModelParams("mega1");
      const fwP2 = simideModelParams("mega2");
      simideApplyModelFirmwareDefaults("mega1", m1);
      simideApplyModelFirmwareDefaults("mega2", m2);

      // Evaluasi status seluruh kabel (Sinyal + VCC + GND) dari Schematic aktif
      if (!isMega2) {
        const us1WireOk = isRoleConnected("us1_vcc") && isRoleConnected("us1_gnd") && isRoleConnected("us1_trig") && isRoleConnected("us1_echo");
        const us2WireOk = isRoleConnected("us2_vcc") && isRoleConnected("us2_gnd") && isRoleConnected("us2_trig") && isRoleConnected("us2_echo");

        if (!us1WireOk) {
          m1.us1_fail_streak = Math.min(10, (m1.us1_fail_streak || 0) + 1);
          if (m1.us1_fail_streak >= 3 && !m1.error_sensor1) {
            m1.error_sensor1 = 1;
            appendSerialLog("MEGA_1", "[SENSOR] US1 failed 3 consecutive reads (TRIG/ECHO/PWR open) -> SENSOR1 ERR, automatic failover to US2!", "text-rose-400");
          }
        } else if (!m1.manual_fault_us1) {
          m1.error_sensor1 = 0;
          m1.us1_fail_streak = 0;
        } else {
          m1.error_sensor1 = 1;
        }

        if (!us2WireOk) {
          m1.us2_fail_streak = Math.min(10, (m1.us2_fail_streak || 0) + 1);
          if (m1.us2_fail_streak >= 3 && !m1.error_sensor2) {
            m1.error_sensor2 = 1;
            appendSerialLog("MEGA_1", "[SENSOR] US2 failed 3 consecutive reads (TRIG/ECHO/PWR open) -> SENSOR2 ERR!", "text-rose-400");
          }
        } else if (!m1.manual_fault_us2) {
          m1.error_sensor2 = 0;
          m1.us2_fail_streak = 0;
        } else {
          m1.error_sensor2 = 1;
        }

        // Rotasi sensor aktif tiap 60 detik seperti di mega_1_Groundtank_v22_8.ino
        m1.rotation_timer_s += dt;
        m1.both_fail = (m1.error_sensor1 && m1.error_sensor2) ? 1 : 0;
        if (m1.both_fail) {
          m1.sensor_active = 0;
        } else if (m1.error_sensor1) {
          m1.sensor_active = 2;
        } else if (m1.error_sensor2) {
          m1.sensor_active = 1;
        } else if (m1.rotation_timer_s >= 60) {
          m1.sensor_active = (m1.sensor_active === 1) ? 2 : 1;
          m1.rotation_timer_s = 0;
        }

        // Level gl mengikuti sensor yang sedang aktif (US1 atau US2)
        if (m1.sensor_active === 1) m1.gl = m1.us1_level_cm;
        else if (m1.sensor_active === 2) m1.gl = m1.us2_level_cm;

        // Cek kabel I2C terpisah untuk SH1106 OLED (oled_*) dan RTC DS3231 (rtc_*)
        const hasSeparatedOled = currentSchematic.connections.some(c => c[4]?.role === "oled_sda");
        const hasSeparatedRtc = currentSchematic.connections.some(c => c[4]?.role === "rtc_sda");
        m1.oled_connected = hasSeparatedOled
          ? (isRoleConnected("oled_vcc") && isRoleConnected("oled_gnd") && isRoleConnected("oled_sda") && isRoleConnected("oled_scl"))
          : (isRoleConnected("i2c_vcc") && isRoleConnected("i2c_gnd") && isRoleConnected("i2c_sda") && isRoleConnected("i2c_scl"));
        m1.rtc_connected = hasSeparatedRtc
          ? (isRoleConnected("rtc_vcc") && isRoleConnected("rtc_gnd") && isRoleConnected("rtc_sda") && isRoleConnected("rtc_scl"))
          : m1.oled_connected;
        // Evaluasi rantai Power Input (Adaptor >5V -> Step-Down Buck 5V -> Mega 2560)
        const hasPowerSupplyChain = currentSchematic.parts.some(p => p.id === "pwr_adapter") && currentSchematic.parts.some(p => p.id === "buck_5v");
        const mcuMainPowerOk = !hasPowerSupplyChain || (
          isRoleConnected("pwr_adapter_vcc") && isRoleConnected("pwr_adapter_gnd") &&
          isRoleConnected("buck_5v_vcc") && isRoleConnected("buck_5v_gnd")
        );
        m1.mcu_power_ok = mcuMainPowerOk;
        if (!mcuMainPowerOk) {
          m1.oled_connected = false;
          m1.rtc_connected = false;
        }

        // Evaluasi rantai komunikasi Mega 2560 (5V) <-> Logic Level Shifter (5V/3.3V) <-> RS485 Transceiver <-> ESP32-C3
        const hasRs485Chain = currentSchematic.parts.some(p => p.id === "level_shifter") && currentSchematic.parts.some(p => p.id === "rs485_mod");
        const llsAndRs485PowerOk = !hasRs485Chain || (
          isRoleConnected("lls_hv") && isRoleConnected("lls_lv") && isRoleConnected("lls_gnd") &&
          isRoleConnected("rs485_vcc") && isRoleConnected("rs485_gnd")
        );
        const txChainOk = !hasRs485Chain || (llsAndRs485PowerOk && isRoleConnected("rs485_di") && isRoleConnected("rs485_bus_a"));
        const rxChainOk = !hasRs485Chain || (llsAndRs485PowerOk && isRoleConnected("rs485_ro") && isRoleConnected("rs485_bus_b"));

        const hasBuck3v3Part = (getRootMainSchematic()?.parts || []).some(p => p.id === "buck_3v3");
        const buck3v3InputOk = !hasBuck3v3Part || (isRoleConnected("buck_3v3_vin") && isRoleConnected("buck_3v3_vin_gnd"));
        const espPowerOk = mcuMainPowerOk && buck3v3InputOk && isRoleConnected("esp_vcc") && isRoleConnected("esp_gnd");
        m1.uart_tx_connected = espPowerOk && isRoleConnected("uart_tx") && txChainOk;
        m1.uart_rx_connected = espPowerOk && isRoleConnected("uart_rx") && rxChainOk;
        m1.uart_connected = m1.uart_tx_connected && m1.uart_rx_connected;

        if (!m1.uart_connected) {
          // Kabel TX2 (Pin 16) atau RX2 (Pin 17) putus/dihapus: komunikasi UART Mega 1 <-> ESP32-C3 terputus
          m1.toren_lt5_valid = 0;
          const chkTv = document.getElementById("chkTorenValid");
          if (chkTv) chkTv.checked = false;
        } else {
          const chkTv = document.getElementById("chkTorenValid");
          if (!m1.manual_toren_invalid) {
            if (chkTv) chkTv.checked = true;
            m1.toren_lt5_valid = 1;
          } else {
            if (chkTv) chkTv.checked = false;
            m1.toren_lt5_valid = 0;
          }
        }

        if (!m1.uart_tx_connected) {
          // Kabel TX2 (Pin 16) putus/dihapus: ESP32-C3 tidak menerima JSON baru dari Mega 1 (Heartbeat mode)
          m1.mega_data_age_s = (m1.mega_data_age_s || 1) + Math.max(1, Math.round(dt));
          m1.data_src = "HEARTBEAT";
        } else {
          m1.mega_data_age_s = 1;
          m1.data_src = "MEGA";
        }

        // Cek kabel Radar Toren (float switch) atau GND-nya (INPUT_PULLUP: jika kabel sinyal atau GND dicabut, pin tertarik ke HIGH = Toren Kosong!)
        // Only for firmware that still reads the float switch (v22.x TOREN pin); v23.0 removed it.
        if (fwP1.legacyFloat && (!isRoleConnected("toren_radar") || !isRoleConnected("toren_radar_gnd"))) {
          m1.toren_kosong = 1;
        }
      } else {
        const us1WireOk = isRoleConnected("us1_vcc") && isRoleConnected("us1_gnd") && isRoleConnected("us1_trig") && isRoleConnected("us1_echo");
        const us2WireOk = isRoleConnected("us2_vcc") && isRoleConnected("us2_gnd") && isRoleConnected("us2_trig") && isRoleConnected("us2_echo");
        m2.error_sensor1 = (!us1WireOk || m2.manual_fault_us1) ? 1 : 0;
        m2.error_sensor2 = (!us2WireOk || m2.manual_fault_us2) ? 1 : 0;
        m2.both_fail = (m2.error_sensor1 && m2.error_sensor2) ? 1 : 0;
        m2.sensor_active = m2.both_fail ? 0 : (m2.error_sensor1 ? 2 : 1);
        if (m2.sensor_active === 1) m2.gl = m2.us1_level_cm;
        else if (m2.sensor_active === 2) m2.gl = m2.us2_level_cm;
        const hasSepOled2 = currentSchematic.connections.some(c => c[4]?.role === "oled_sda");
        const hasSepRtc2 = currentSchematic.connections.some(c => c[4]?.role === "rtc_sda");
        m2.oled_connected = hasSepOled2
          ? (isRoleConnected("oled_vcc") && isRoleConnected("oled_gnd") && isRoleConnected("oled_sda") && isRoleConnected("oled_scl"))
          : (isRoleConnected("i2c_vcc") && isRoleConnected("i2c_gnd") && isRoleConnected("i2c_sda") && isRoleConnected("i2c_scl"));
        m2.rtc_connected = hasSepRtc2
          ? (isRoleConnected("rtc_vcc") && isRoleConnected("rtc_gnd") && isRoleConnected("rtc_sda") && isRoleConnected("rtc_scl"))
          : m2.oled_connected;
        m2.uart_connected = isRoleConnected("esp_vcc") && isRoleConnected("esp_gnd") && isRoleConnected("uart_tx") && isRoleConnected("uart_rx");
      }

      m1.toren_lt5_level = m2.gl;
      m2.ground_level = m1.gl;

      // --- Panel Fan & ESP32 Chip Fan (Mega 1) ---
      if (!m1.fan_on && m1.box_temp >= m1.fan_threshold) m1.fan_on = 1;
      else if (m1.fan_on && m1.box_temp < m1.fan_threshold - fwP1.fanHystC) m1.fan_on = 0;

      if (m1.esp32_fan_mode === "ON") m1.esp32_fan_on = 1;
      else if (m1.esp32_fan_mode === "OFF") m1.esp32_fan_on = 0;
      else {
        if (!m1.esp32_fan_on && m1.esp32_temp >= m1.esp32_fan_threshold) m1.esp32_fan_on = 1;
        else if (m1.esp32_fan_on && m1.esp32_temp < m1.esp32_fan_threshold - fwP1.espFanHystC) m1.esp32_fan_on = 0;
      }
      m1.esp32_temp_alarm = (m1.esp32_temp >= m1.esp32_temp_alarm_th) ? 1 : 0;

      // --- Kontrol Pompa AUTO Mega 1 ---
      const relPumpsPwr = (isMega2 || m1.mcu_power_ok !== false) && isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
      const relFailPwr = isMega2 || (isRoleConnected("relay_failover_vcc") && isRoleConnected("relay_failover_gnd"));
      const wirePumpAOk = relPumpsPwr && isRoleConnected("pump_a");
      const wirePumpBOk = relPumpsPwr && isRoleConnected("pump_b");
      const wirePumpSubOk = isMega2 || (relPumpsPwr && isRoleConnected("pump_sub"));
      const wireFlowAOk = isRoleConnected("flow_a") && isRoleConnected("flow_a_gnd");
      const wireFlowBOk = isRoleConnected("flow_b") && isRoleConnected("flow_b_gnd");
      const wireFlowCOk = isMega2 || (isRoleConnected("flow_c") && isRoleConnected("flow_c_gnd"));
      const wireRelSeriOk = isMega2 || (relFailPwr && isRoleConnected("relay_seri"));
      // Parallel relays exist only if the firmware drives them (v22.x RELAY_PARALEL_A/B; removed in v23.0)
      const wireRelParAOk = fwP1.parRelayA && (isMega2 || (relFailPwr && isRoleConnected("relay_para")));
      const wireRelParBOk = fwP1.parRelayB && (isMega2 || (relFailPwr && isRoleConnected("relay_parb")));

      if (m1.mode === "AUTO") {
        if (m1.both_fail) {
          if (fwP1.pumpSub) m1.pump_sub = 0;
          if (fwP1.pumpAB) { m1.pump_tr_a = 0; m1.pump_tr_b = 0; }
        } else {
          if (!fwP1.pumpSub) {
            // firmware does not drive a submersible pump output -> model leaves pump_sub untouched
          } else if (!m1.error_flow_c) {
            if (m1.gl <= m1.low_level) m1.pump_sub = 1;
            else if (m1.gl >= m1.high_level) m1.pump_sub = 0;
          } else {
            m1.pump_sub = 0;
          }

          const effectiveSeriOpen = m1.relay_seri_open && wireRelSeriOk;
          const torenFull = (m1.toren_kosong === 0);
          if (!fwP1.pumpAB) {
            // firmware does not drive transfer pumps A/B -> no A/B control in the model
          } else if (!fwP1.legacyFloat) {
            // v23.0 controlPumps(): A/B triggered by the Roof Tank L5 level received from Mega 2 (toren_lt5_level);
            // ground level is only dry-run protection. Override active or data timeout -> A/B hold their state.
            if (fwP1.lt5Declared && m1.override_state === "NORMAL" && m1.toren_lt5_valid) {
              const needsWater = m1.toren_lt5_level < m1.toren_lt5_low;
              const lt5Full = m1.toren_lt5_level >= m1.toren_lt5_high;
              const groundHasWater = m1.gl > m1.safe_level;
              const primaryIsA = m1.primary_pump !== "B";
              const setAB = (isA, on) => { if (isA) m1.pump_tr_a = on ? 1 : 0; else m1.pump_tr_b = on ? 1 : 0; };
              const pErr = primaryIsA ? (m1.error_flow_a || m1.perm_a) : (m1.error_flow_b || m1.perm_b);
              const pPerm = primaryIsA ? m1.perm_a : m1.perm_b;
              const pState = primaryIsA ? m1.state_a : m1.state_b;
              const pOn = primaryIsA ? m1.pump_tr_a : m1.pump_tr_b;
              const sErr = primaryIsA ? (m1.error_flow_b || m1.perm_b) : (m1.error_flow_a || m1.perm_a);
              const sState = primaryIsA ? m1.state_b : m1.state_a;
              const sOn = primaryIsA ? m1.pump_tr_b : m1.pump_tr_a;
              if (pState !== "TEST") {
                if (pErr) { if (pOn) setAB(primaryIsA, false); }
                else if (needsWater && groundHasWater && !pOn) setAB(primaryIsA, true);
                else if ((lt5Full || !groundHasWater) && pOn) setAB(primaryIsA, false);
              }
              if (sState !== "TEST") {
                if (sErr) { if (sOn) setAB(!primaryIsA, false); }
                else if (pPerm && needsWater && groundHasWater && !sOn) setAB(!primaryIsA, true);
                else if ((lt5Full || !groundHasWater || !pPerm) && sOn) setAB(!primaryIsA, false);
              }
            }
          } else if (!torenFull && m1.gl > m1.safe_level && !effectiveSeriOpen) {
            if (m1.primary_pump === "A") {
              if (!m1.perm_a && m1.state_a !== "COOL") { m1.pump_tr_a = 1; m1.pump_tr_b = 0; }
              else if (!m1.perm_b && m1.state_b !== "COOL") { m1.pump_tr_a = 0; m1.pump_tr_b = 1; }
              else { m1.pump_tr_a = 0; m1.pump_tr_b = 0; }
            } else {
              if (!m1.perm_b && m1.state_b !== "COOL") { m1.pump_tr_b = 1; m1.pump_tr_a = 0; }
              else if (!m1.perm_a && m1.state_a !== "COOL") { m1.pump_tr_b = 0; m1.pump_tr_a = 1; }
              else { m1.pump_tr_a = 0; m1.pump_tr_b = 0; }
            }
          } else if (torenFull || m1.gl <= m1.safe_level || effectiveSeriOpen) {
            m1.pump_tr_a = 0;
            m1.pump_tr_b = 0;
          }
        }
      }

      // Jika kabel power/kontrol ke Pump Contactor Panel (VCC, GND, atau Pin 26/27/28) tercabut,
      // kontaktor pompa fisik TIDAK BISA menyala baik di mode AUTO maupun MANUAL!
      if (!wirePumpAOk) {
        m1.pump_tr_a = 0;
        if (isMega2) m2.pump_tr_lab_a = 0;
      }
      if (!wirePumpBOk) {
        m1.pump_tr_b = 0;
        if (isMega2) m2.pump_tr_lab_b = 0;
      }
      if (!wirePumpSubOk) {
        m1.pump_sub = 0;
      }
      if (!wireRelSeriOk) m1.relay_seri_open = 0;
      if (!wireRelParAOk) m1.relay_paralel_a_closed = 0;
      if (!wireRelParBOk) m1.relay_paralel_b_closed = 0;

      // Evaluasi Aliran Fisik & Dampak Kabel Flow / Kontaktor Putus
      const physicalPumpA = ((m1.pump_tr_a && wirePumpAOk) || (m1.relay_paralel_a_closed && wireRelParAOk)) && !m1.perm_a;
      const physicalPumpB = ((m1.pump_tr_b && wirePumpBOk) || (m1.relay_paralel_b_closed && wireRelParBOk)) && !m1.perm_b;
      const physicalPumpSub = (m1.pump_sub && wirePumpSubOk) && !m1.error_flow_c;

      if (simState.autoFlow) {
        m1.flow_a = (physicalPumpA && wireFlowAOk) ? 1 : 0;
        m1.flow_b = (physicalPumpB && wireFlowBOk) ? 1 : 0;
        m1.flow_c = (physicalPumpSub && wireFlowCOk) ? 1 : 0;
        document.getElementById("chkFlowA").checked = !!m1.flow_a;
        document.getElementById("chkFlowB").checked = !!m1.flow_b;
        document.getElementById("chkFlowC").checked = !!m1.flow_c;
      } else {
        if (!wireFlowAOk) m1.flow_a = 0;
        if (!wireFlowBOk) m1.flow_b = 0;
        if (!wireFlowCOk) m1.flow_c = 0;
      }

      // Flow-error state machine per transfer pump, mirroring handleFlowErrorTransferA/B() of the firmware.
      // States are the firmware's flowStateName() values NORM / COOL / TEST (never "FAIL"):
      //   pump ON without flow for NO_FLOW_TIMEOUT -> error_flow, pump OFF, COOL (retry >= 1)
      //   COOL for PUMP_RETRY_COOLDOWN_MS -> TEST (pump ON for PUMP_TEST_DURATION_MS)
      //   TEST end: flow -> NORM (error cleared, retry 0) | no flow -> retry++, COOL | retry >= max -> perm, NORM
      const stepFlowMachine = (k, label) => {
        const pumpKey = `pump_tr_${k}`, parKey = `relay_paralel_${k}_closed`, flowKey = `flow_${k}`;
        const stK = `state_${k}`, errK = `error_flow_${k}`, permK = `perm_${k}`, retryK = `retry_${k}`;
        const noFlowK = `no_flow_timer_${k}_s`, coolK = `cooldown_timer_${k}_s`, testK = `test_timer_${k}_s`;
        const pumpOn = m1[pumpKey] || m1[parKey];
        if (!m1[errK] && pumpOn && !m1[flowKey] && !m1[permK]) {
          m1[noFlowK] = (m1[noFlowK] || 0) + dt;
          if (m1[noFlowK] >= fwP1.noFlowTimeoutS) {
            m1[errK] = 1;
            m1[pumpKey] = 0;
            m1[noFlowK] = 0;
            m1[coolK] = 0;
            m1[stK] = "COOL";
            if (!m1[retryK]) m1[retryK] = 1;
            appendSerialLog("MEGA_1", `[FLOW] Pump ${label}: no flow for ${fwP1.noFlowTimeoutS}s -> FLOW_${label} ERR, pump OFF, state COOL (retry ${m1[retryK]}/${m1.retry_max})`, "text-amber-300");
          }
        } else if (m1[flowKey] && !m1[errK]) {
          m1[noFlowK] = 0;
        }
        if (m1.mode !== "AUTO") return;
        if (m1[permK]) { m1[pumpKey] = 0; return; }
        if (m1[stK] === "COOL") {
          m1[coolK] = (m1[coolK] || 0) + dt;
          if (m1[coolK] >= fwP1.flowCooldownS) {
            m1[stK] = "TEST";
            m1[testK] = 0;
            m1[pumpKey] = 1;
            appendSerialLog("MEGA_1", `[FLOW] Pump ${label}: cooldown ${fwP1.flowCooldownS}s done -> TEST (pump ON for ${fwP1.pumpTestS}s)`, "text-amber-300");
          }
        } else if (m1[stK] === "TEST") {
          m1[testK] = (m1[testK] || 0) + dt;
          if (m1[testK] >= fwP1.pumpTestS) {
            m1[pumpKey] = 0;
            if (m1[flowKey]) {
              m1[errK] = 0; m1[stK] = "NORM"; m1[retryK] = 0; m1[permK] = 0;
              appendSerialLog("MEGA_1", `[FLOW] Pump ${label}: flow confirmed in TEST -> NORM`, "text-emerald-300");
            } else {
              m1[retryK] = (m1[retryK] || 0) + 1;
              m1[coolK] = 0;
              m1[stK] = "COOL";
              if (m1[retryK] >= m1.retry_max) {
                m1[permK] = 1;
                m1[stK] = "NORM";
                appendSerialLog("MEGA_1", `[FAULT] Pump ${label}: no flow after ${m1[retryK]} tests -> TRANSFER_${label} PERMANENT FAIL (state NORM, perm)`, "text-rose-400");
              } else {
                appendSerialLog("MEGA_1", `[RETRY] Pump ${label}: still no flow -> retry ${m1[retryK]}/${m1.retry_max}, state COOL`, "text-amber-300");
              }
            }
          }
        } else if (m1[stK] === "NORM" && m1[errK] && m1[flowKey]) {
          m1[errK] = 0;
          m1[retryK] = 0;
        } else if (m1[stK] !== "NORM") {
          m1[stK] = "NORM"; // unknown legacy value
        }
      };
      stepFlowMachine("a", "A");
      stepFlowMachine("b", "B");

      if (m1.pump_sub && !m1.flow_c && !m1.error_flow_c) {
        m1.no_flow_timer_c_s += dt;
        if (m1.no_flow_timer_c_s >= fwP1.noFlowTimeoutS) {
          m1.error_flow_c = 1;
          m1.pump_sub = 0;
          m1.no_flow_timer_c_s = 0;
          appendSerialLog("MEGA_1", `[FAULT] Submersible Flow C not detected for ${fwP1.noFlowTimeoutS}s -> FLOW_C ERR (Submersible Pump tripped)!`, "text-rose-400");
        }
      } else if (m1.flow_c) {
        m1.no_flow_timer_c_s = 0;
      }

      // --- Override / failover state machine (updateOverrideStateMachine) ---
      // Runs only when the firmware declares the Roof Tank L5 telemetry it relies on (toren_lt5_level).
      // v22.x firmware (parallel relays RELAY_PARALEL_A/B present): backup pumps run through the parallel
      // relays and the series relay is opened. v23.0 (no parallel relays): failover drives the transfer pump
      // outputs directly, FAIL_PASSIVE holds A/B, EMERGENCY switches A/B off.
      if (fwP1.lt5Declared) {
        const viaParallel = fwP1.parRelayA || fwP1.parRelayB;
        const setBackup = (which, on) => {
          if (viaParallel) {
            if (which === "A") m1.relay_paralel_a_closed = on ? 1 : 0;
            else m1.relay_paralel_b_closed = on ? 1 : 0;
          } else if (which === "A") m1.pump_tr_a = on ? 1 : 0;
          else m1.pump_tr_b = on ? 1 : 0;
        };
        // NOTE: model fields that change on every tick without being drawn (timers such as override_timer_s)
        // must be listed in SIMIDE_RENDER_UNUSED_NODE_KEYS (src/03b), otherwise every tick rebuilds all part markup.
        // Mirrors updateOverrideStateMachine() of the firmware. State names are the firmware's
        // overrideStateName() values: NORMAL, TRY_A, A_RUN, TRY_B, B_RUN, FORCE_OFF, FAIL_PASS, EMERGENCY, FAIL_ALARM.
        const ov = m1.override_state || "NORMAL";
        const enter = (next, reason, cls) => {
          if (m1.override_state === next) return;
          appendSerialLog("MEGA_1", `[STATE] ${m1.override_state} -> ${next} | ${reason}`, cls || "text-amber-300");
          m1.override_state = next;
          m1.override_reason = reason;
          m1.override_timer_s = 0;
          m1.fo_verify_s = null;
          m1.fo_cooldown_s = null;
          m1.fo_seri_done = false;
          m1.flow_lost_s = 0;
          if (next === "NORMAL") {
            m1.radar_stuck_off_s = 0;
            m1.active_pump = "NONE";
          }
        };
        const backupOn = which => viaParallel ? (which === "A" ? m1.relay_paralel_a_closed : m1.relay_paralel_b_closed) : (which === "A" ? m1.pump_tr_a : m1.pump_tr_b);
        const allOff = () => { setBackup("A", false); setBackup("B", false); };
        m1.override_timer_s = (m1.override_timer_s || 0) + dt;
        const valid = !!m1.toren_lt5_valid;
        const lt5 = Number(m1.toren_lt5_level);
        if (m1.flow_a && m1.flow_b) {
          if (ov !== "EMERGENCY") {
            appendSerialLog("MEGA_1", "[EMERGENCY] Simultaneous Flow A & B detected (Pump Collision) -> Emergency Stop!", "text-rose-400");
            enter("EMERGENCY", "Flow A & B aktif bareng", "text-rose-400");
          }
          m1.relay_seri_open = 0;
          allOff();
          m1.flag_pump_collision = true;
          m1.emergency_clear_s = 0;
        } else if (["TRY_A", "A_RUN", "TRY_B", "B_RUN"].indexOf(ov) !== -1 && valid && lt5 >= m1.toren_lt5_high) {
          allOff();
          m1.relay_seri_open = 0;
          m1.force_off_cut_radar = false;
          enter("FORCE_OFF", "Toren penuh saat override");
        } else if (!valid && ov !== "FAIL_PASS" && ov !== "EMERGENCY" && ov !== "FAIL_ALARM") {
          enter("FAIL_PASS", "Data Toren Lt.5 timeout - tahan kondisi");
          if (viaParallel) { m1.relay_seri_open = 0; allOff(); }
        } else if (ov === "EMERGENCY") {
          m1.relay_seri_open = 0;
          allOff();
          m1.emergency_clear_s = (m1.emergency_clear_s || 0) + dt;
          if (m1.emergency_clear_s >= fwP1.emergencyClearS) {
            m1.emergency_clear_s = 0;
            enter("NORMAL", "Emergency selesai - kembali ke radar", "text-emerald-300"); // simide-allow-id
          }
        } else if (ov === "FAIL_ALARM") {
          m1.relay_seri_open = 0;
          allOff();
          if (m1.override_timer_s >= fwP1.failAlarmReturnS) enter("NORMAL", "Backup gagal - kembali ke radar", "text-emerald-300"); // simide-allow-id
        } else if (ov === "FAIL_PASS") {
          if (valid) enter("NORMAL", "Data kembali valid", "text-emerald-300");
        } else {
          const radarNeeded = valid && lt5 < m1.toren_lt5_low && lt5 < (m1.toren_lt5_high - 5);
          if (radarNeeded && !m1.flow_a && !m1.flow_b) {
            m1.radar_stuck_off_s = (m1.radar_stuck_off_s || 0) + dt;
            if (m1.radar_stuck_off_s >= fwP1.radarStuckOffS && ov === "NORMAL") {
              m1.retry_a = 0;
              m1.fo_retry_a = 0;
              m1.flag_radar_stuck_off = true;
              m1.radar_stuck_off_s = 0;
              enter("TRY_A", "Radar macet OFF -> coba A");
            }
          } else {
            m1.radar_stuck_off_s = 0;
          }
          const tryPump = (which, onSuccess, onExhausted) => {
            const other = which === "A" ? "B" : "A";
            if (m1.fo_cooldown_s !== null && m1.fo_cooldown_s !== undefined) {
              m1.fo_cooldown_s += dt;
              if (m1.fo_cooldown_s < fwP1.retryCooldownS) return;
              m1.fo_cooldown_s = null;
            }
            const otherFlow = other === "A" ? m1.flow_a : m1.flow_b;
            if (otherFlow || backupOn(other)) return; // isPumpInterlockSafe()
            if (m1.fo_verify_s === null || m1.fo_verify_s === undefined) {
              setBackup(which, true);
              m1.fo_verify_s = 0;
              return;
            }
            setBackup(which, true);
            m1.fo_verify_s += dt;
            if (m1.fo_verify_s < fwP1.verifyFlowDelayS) return;
            m1.fo_verify_s = null;
            const flowOk = which === "A" ? m1.flow_a : m1.flow_b;
            const rk = which === "A" ? "fo_retry_a" : "fo_retry_b";
            if (flowOk) {
              if (which === "A") { m1.perm_a = 0; m1.error_flow_a = 0; m1.retry_a = 0; } else { m1.perm_b = 0; m1.error_flow_b = 0; m1.retry_b = 0; }
              m1[rk] = 0;
              m1.active_pump = which;
              onSuccess();
            } else {
              setBackup(which, false);
              m1[rk] = (m1[rk] || 0) + 1;
              if (which === "A") m1.retry_a = m1[rk]; else m1.retry_b = m1[rk];
              if (m1[rk] >= m1.retry_max) {
                if (which === "A") { m1.perm_a = 1; m1.flag_pump_a_perm_fail = true; } else { m1.perm_b = 1; m1.flag_pump_b_perm_fail = true; m1.flag_both_pumps_fail = true; }
                m1.fo_cooldown_s = null;
                onExhausted();
              } else {
                m1.fo_cooldown_s = 0;
                appendSerialLog("MEGA_1", `[STATE] ${m1.override_state}: pump ${which} no flow after ${fwP1.verifyFlowDelayS}s -> retry ${m1[rk]}/${m1.retry_max} after ${fwP1.retryCooldownS}s cooldown`, "text-amber-300");
              }
            }
          };
          const runningLost = (which, onLost) => {
            const flowOk = which === "A" ? m1.flow_a : m1.flow_b;
            if (!flowOk) {
              m1.flow_lost_s = (m1.flow_lost_s || 0) + dt;
              if (m1.flow_lost_s >= fwP1.runningLostS) { m1.flow_lost_s = 0; setBackup(which, false); onLost(); }
            } else {
              m1.flow_lost_s = 0;
            }
          };
          if (ov === "NORMAL") {
            if (m1.toren_lt5_level >= m1.toren_lt5_high && (m1.flow_a || m1.flow_b)) {
              m1.radar_stuck_on_s = (m1.radar_stuck_on_s || 0) + dt;
              if (m1.radar_stuck_on_s >= fwP1.radarStuckOnS) {
                m1.radar_stuck_on_s = 0;
                m1.flag_radar_stuck_on = true;
                m1.force_off_cut_radar = true;
                m1.relay_seri_open = 1;
                allOff();
                m1.pump_tr_a = 0;
                m1.pump_tr_b = 0;
                enter("FORCE_OFF", "Radar macet ON - radar diputus", "text-rose-400");
              }
            } else {
              m1.radar_stuck_on_s = 0;
            }
          } else if (ov === "TRY_A") {
            // firmware: close the series relay (cut the radar) for one cycle before driving pump A
            if (!m1.fo_seri_done) { m1.relay_seri_open = 1; m1.fo_seri_done = true; }
            else tryPump("A", () => enter("A_RUN", "Pompa A sukses"), () => { m1.fo_retry_b = 0; m1.retry_b = 0; enter("TRY_B", "A gagal setelah max retry"); }); // simide-allow-id
          } else if (ov === "A_RUN") {
            runningLost("A", () => { m1.perm_a = 1; m1.flag_pump_a_perm_fail = true; m1.fo_retry_b = 0; m1.retry_b = 0; enter("TRY_B", "A mati saat running"); });
          } else if (ov === "TRY_B") {
            if (backupOn("A")) setBackup("A", false);
            else tryPump("B", () => enter("B_RUN", "Pompa B sukses"), () => enter("FAIL_ALARM", "Kedua pompa gagal", "text-rose-400")); // simide-allow-id
          } else if (ov === "B_RUN") {
            runningLost("B", () => { m1.perm_b = 1; m1.flag_pump_b_perm_fail = true; m1.flag_both_pumps_fail = true; enter("FAIL_ALARM", "B mati saat running", "text-rose-400"); });
          } else if (ov === "FORCE_OFF") {
            m1.relay_seri_open = m1.force_off_cut_radar ? 1 : 0;
            allOff();
            if (valid && lt5 < m1.toren_lt5_low) enter("NORMAL", "Toren turun - normal", "text-emerald-300");
          }
        }
      }

      // Susun Error Mega 1
      const errs1 = [];
      if (m1.error_sensor1 && m1.error_sensor2) errs1.push("SENSOR1&2 ERR");
      else if (m1.error_sensor1) errs1.push("SENSOR1 ERR");
      else if (m1.error_sensor2) errs1.push("SENSOR2 ERR");
      if (m1.error_flow_c) errs1.push("FLOW_C ERR");
      if (m1.perm_a) errs1.push("TRANSFER_A PERMANENT FAIL");
      if (m1.perm_b) errs1.push("TRANSFER_B PERMANENT FAIL");
      if (m1.both_fail) errs1.push("BOTH SENSOR FAIL");
      if (m1.flag_pump_collision) errs1.push("PUMP_COLLISION");
      if (m1.flag_radar_stuck_off) errs1.push("RADAR_STUCK_OFF");
      if (m1.flag_radar_stuck_on) errs1.push("RADAR_STUCK_ON");
      if (m1.perm_a && m1.perm_b && m1.override_state === "FAIL_ALARM") errs1.push("BOTH_PUMPS_FAIL");
      if (m1.flow_switch_a_suspect) errs1.push("FLOW_SWITCH_A_SUSPECT");
      if (!m1.rtc_connected) errs1.push("RTC ERROR");
      m1.error_list = errs1;
      m1.error_messages = errs1.join(" ");
      m1.error_active = errs1.length > 0 ? 1 : 0;
      if (!m1.error_active) m1.alarm_ack = false;

      // --- Mega 2 (Mega_2_Toren_Lantai5_v26.ino) ---
      m2.perm_tr_lab_a = m1.perm_a;
      m2.perm_tr_lab_b = m1.perm_b;

      const pressActive = m2.pressure_switch && (!isMega2 || isRoleConnected("pressure_sw"));
      if (m2.mode === "AUTO") {
        if (m2.both_fail || m2.gl <= m2.safe_level || !pressActive) {
          m2.pump_tr_lab_a = 0;
          m2.pump_tr_lab_b = 0;
        } else {
          if (!m2.perm_tr_lab_a) { m2.pump_tr_lab_a = 1; m2.pump_tr_lab_b = 0; }
          else if (!m2.perm_tr_lab_b) { m2.pump_tr_lab_a = 0; m2.pump_tr_lab_b = 1; }
          else { m2.pump_tr_lab_a = 0; m2.pump_tr_lab_b = 0; }
        }
      }
      if (simState.autoFlow) {
        m2.flow_tr_lab_a = (m2.pump_tr_lab_a && !m2.perm_tr_lab_a && (!isMega2 || isRoleConnected("flow_a"))) ? 1 : 0;
        m2.flow_tr_lab_b = (m2.pump_tr_lab_b && !m2.perm_tr_lab_b && (!isMega2 || isRoleConnected("flow_b"))) ? 1 : 0;
      }

      const errs2 = [];
      if (m2.error_sensor1 && m2.error_sensor2) errs2.push("SENSOR1&2 ERR");
      else if (m2.error_sensor1) errs2.push("SENSOR1 ERR");
      else if (m2.error_sensor2) errs2.push("SENSOR2 ERR");
      if (m2.perm_tr_lab_a) errs2.push("TR_LAB_A PERMANENT FAIL");
      if (m2.perm_tr_lab_b) errs2.push("TR_LAB_B PERMANENT FAIL");
      if (m2.both_fail) errs2.push("BOTH SENSOR FAIL");
      if (!m2.both_fail && m2.gl >= m2.high_level) errs2.push("OVERFILL");
      if (!m2.both_fail && m2.gl <= m2.safe_level) errs2.push("LEVEL KRITIS");
      m2.error_list = errs2;
      m2.error_messages = errs2.join(" ");
      m2.error_active = errs2.length > 0 ? 1 : 0;

      // --- Fisika Tangki Air ---
      if (simState.physics) {
        let dGnd = 0;
        if (m1.flow_c) dGnd += 0.4 * dt;
        if (m1.flow_a || m1.flow_b) dGnd -= 0.3 * dt;
        if (dGnd !== 0) {
          m1.gl = Math.max(0, Math.min(fwP1.tankHeightCm, +(m1.gl + dGnd).toFixed(1)));
          m1.us1_level_cm = m1.gl;
          m1.us2_level_cm = m1.gl;
        }

        let dLt5 = 0;
        if (m1.flow_a || m1.flow_b) dLt5 += 0.35 * dt;
        if (m2.flow_tr_lab_a || m2.flow_tr_lab_b) dLt5 -= 0.25 * dt;
        if (dLt5 !== 0) {
          m2.gl = Math.max(0, Math.min(fwP2.tankHeightCm, +(m2.gl + dLt5).toFixed(1)));
          m2.us1_level_cm = m2.gl;
          m2.us2_level_cm = m2.gl;
        }
        m2.water_level_cm = Math.round(m2.gl);
        m2.water_level_pct = Math.max(0, Math.min(100, Math.round((m2.gl / fwP2.tankHeightCm) * 100)));

        document.getElementById("sliderMega1Gl").value = m1.gl;
        document.getElementById("sliderMega2Gl").value = m2.gl;
      }

      evaluateCanvasHardwarePeripherals(dt, m1, m2, isMega2);

      const realFirmwareRuns = !!(simideTwin && typeof simideTwin.list === "function" && simideTwin.list().some(t => t.state === "running" || t.state === "building"));
      if (simState.simEngine === "avr8js" && SimIdeAvr8Engine && !realFirmwareRuns) { // P136: never next to the real firmware
        SimIdeAvr8Engine.stepAvr8CycleBatch(dt, m1, m2, isMega2, {
          wirePumpAOk,
          wirePumpBOk,
          wirePumpSubOk,
          wireRelSeriOk,
          wireRelParAOk,
          wireRelParBOk
        });
      }

      // Signal trace / scenario runner hook (src/04b, src/04c): samples pins, model fields and part attrs.
      if (typeof simideAfterSimStep === "function") {
        try { simideAfterSimStep(dt); } catch (e) { /* recording never breaks the simulation */ }
      }
      if (window.__simideScenarioContext && window.__simideScenarioContext.fast) return;

      syncFaultCheckboxes();
      updateHardwareUI();
      drawOledScreen();
      renderMega2LampBanks();
      if (!dragContext && !simState.isCanvasPointerDown) {
        // Revision-based: structural render only when the schematic structure changed, otherwise
        // only parts whose live markup changed are patched in place (src/03 simideRenderLiveCanvas).
        if (typeof simideRenderLiveCanvas === "function") simideRenderLiveCanvas("tick");
        else renderSchematicCanvas();
      }
    }

    // ========================================================================
    // 11. RENDER PIXEL-ACCURATE SH1106 128x64 OLED CANVAS
    // ========================================================================
    // OLED pages are firmware-driven (see window.simideFirmwareDisplayProfile): a row is drawn only when the
    // loaded firmware declares / uses the symbol behind it. Firmware without the sample-model symbols (or no
    // firmware at all) gets the universal view: declared outputs / inputs of the MCU and their live states.
    export function simideOledMcuPartId(view) {
      const root = (typeof getRootMainSchematic === "function") ? (getRootMainSchematic() || currentSchematic) : currentSchematic;
      const parts = (root && Array.isArray(root.parts)) ? root.parts : [];
      const node = (simState.projectTree?.nodes || []).find(n => n && (n.target_key === view.targetKey || n.id === simState.projectTree?.active_node_id));
      const isMcu = p => (typeof isMcuBoardPart === "function") ? isMcuBoardPart(p) : /arduino|esp32|pico|stm32|attiny/i.test(String(p && p.type));
      const hit = (node && parts.find(p => p && p.type === node.board_id)) || parts.find(p => p && isMcu(p) && !/esp32/i.test(String(p.type))) || parts.find(isMcu);
      return hit ? hit.id : "mcu1";
    }
    export function simideOledPinStateText(mcuId, io) {
      const pm = pinManager;
      const keys = [`${mcuId}:${io.label}`, `${mcuId}:${io.pin}`, `${mcuId}:D${io.pin}`, `${mcuId}:GPIO${io.pin}`];
      let st = null;
      if (pm && pm.pins) for (const k of keys) { if (pm.pins.has(k)) { st = pm.pins.get(k); break; } }
      if (!st) { const legacy = simState.mcuPinStates || {}; for (const k of keys) if (legacy[k]) { st = legacy[k]; break; } }
      if (!st) return "--";
      if (io.analog) return String(Math.round(st.adc10 || 0));
      const duty = (st.pwmDuty !== undefined) ? st.pwmDuty : (st.pwm !== undefined ? st.pwm / 255 : null);
      if (io.pwm && duty !== null && duty > 0 && duty < 1) return `${Math.round(duty * 100)}%`;
      return st.digital ? "HI" : "LO";
    }
    export function drawGenericOledPages(ctx, view, node, hb, setBadge) {
      ctx.font = "8px monospace";
      if (!view.firmwareKnown) {
        setBadge(0, 1);
        ctx.fillText("NO FIRMWARE LOADED", 10, 24);
        ctx.fillText("Assign an .ino to", 14, 38);
        ctx.fillText("this Device tag", 20, 50);
        return;
      }
      const pages = [];
      const chunk = (list, title) => { for (let i = 0; i < list.length; i += 4) pages.push({ title, items: list.slice(i, i + 4) }); };
      chunk(view.outputs, "OUTPUTS");
      chunk(view.inputs, "INPUTS");
      if (!pages.length) pages.push({ title: "I/O", items: [] });
      const idx = (node.oled_page || 0) % pages.length;
      const pg = pages[idx];
      setBadge(idx, pages.length);
      ctx.fillText(`${pg.title} (page-${idx + 1})`, 0, 9);
      ctx.fillText(hb, 118, 9);
      if (!pg.items.length) {
        ctx.fillText("No pins declared in", 0, 30);
        ctx.fillText(String(view.file).slice(0, 21), 0, 42);
        return;
      }
      const mcuId = simideOledMcuPartId(view);
      pg.items.forEach((io, r) => {
        const y = 21 + r * 12;
        ctx.fillText(String(io.label).slice(0, 4), 0, y);
        ctx.fillText(String(io.symbol).slice(0, 13), 24, y);
        const st = simideOledPinStateText(mcuId, io);
        ctx.fillText(st, 128 - st.length * 5, y);
      });
    }

    export function drawOledScreen() {
      const canvas = document.getElementById("oledCanvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.scale(2, 2);

      ctx.fillStyle = "#05080c";
      ctx.fillRect(0, 0, 128, 64);

      const isMega2 = (simState.activePreset === "mega2");
      const node = isMega2 ? simState.mega2 : simState.mega1;
      const view = simideFirmwareDisplayProfile(isMega2 ? "mega2" : "mega1");
      const pins = view.pins;
      const badgeEl = document.getElementById("oledPageBadge");
      const setBadge = (idx, count) => {
        const t = `Page ${idx + 1}/${count}`;
        if (badgeEl && badgeEl.textContent !== t) badgeEl.textContent = t;
      };

      if (!node.oled_connected) {
        ctx.fillStyle = "#475569";
        ctx.font = "8px monospace";
        ctx.fillText("I2C OLED DISCONNECTED", 10, 28);
        ctx.fillText((view.i2c.sda && view.i2c.scl) ? `(Check SDA ${view.i2c.sda} / SCL ${view.i2c.scl})` : "(Check I2C SDA / SCL)", 4, 42);
        ctx.restore();
        return;
      }

      const hbChars = ["|", "/", "-", "\\"];
      const hb = hbChars[simState.heartbeatIdx % 4];
      simState.heartbeatIdx++;

      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1;

      if (!view.sample) {
        drawGenericOledPages(ctx, view, node, hb, setBadge);
        ctx.restore();
        return;
      }

      if (node.error_active && !node.alarm_ack && node.error_list.length > 0) {
        const errCode = node.error_list[Math.floor(simState.uptimeSec / 2) % node.error_list.length];
        const ref = OLED_ERROR_REF[errCode] || { judul: errCode.slice(0, 16), saran: "Check sensor/wiring" };
        ctx.strokeRect(0.5, 0.5, 127, 63);
        ctx.font = "bold 13px monospace";
        ctx.fillText("ERROR", 38, 18);
        ctx.font = "bold 9px monospace";
        ctx.fillText(ref.judul, 8, 36);
        ctx.font = "8px monospace";
        ctx.fillText(ref.saran, 8, 50);
        if (node.error_list.length > 1) {
          ctx.font = "7px monospace";
          ctx.fillText(`1/${node.error_list.length}`, 102, 60);
        }
        ctx.restore();
        return;
      }

      // Firmware-backed status view (rows gated by the firmware's symbols)
      const loc = String(node.location || "NODE").replace(/[_\s]+/g, "").toUpperCase().slice(0, 12);
      const box = (x, y, on, failed) => {
        ctx.strokeRect(x, y, 8, 8);
        if (failed) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y + 8); ctx.moveTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.stroke(); }
        else if (on) ctx.fillRect(x, y, 8, 8);
      };
      const lt5Text = m => (m.toren_lt5_valid ? `${Number(m.toren_lt5_level).toFixed(1)}cm` : (m.override_state === "FAIL_PASS" && !pins.RELAY_PAR_A ? "TIMEOUT/HOLD" : "TIMEOUT"));
      ctx.font = "8px monospace";

      if (!isMega2) {
        const m1 = simState.mega1;
        const pages = ["status", "status2"];
        if (view.lt5) pages.push("override");
        const idx = m1.oled_page % pages.length;
        const page = pages[idx];
        setBadge(idx, pages.length);
        ctx.fillText(`${page === "override" ? "OVERRIDE" : loc} (page-${idx + 1})`, 0, 9);
        if (page !== "override") ctx.fillText(hb, 118, 9);

        if (page === "status") {
          ctx.fillText(`GL:${m1.gl.toFixed(1)}cm.`, 0, 21);
          ctx.fillText(m1.mode === "AUTO" ? "AUTOMATIC" : "MANUAL", 74, 21);
          if (pins.PUMP_A || pins.PUMP_B || pins.PUMP_SUB) {
            ctx.fillText("POMPA:", 0, 33);
            if (pins.PUMP_A) { ctx.fillText("A", 40, 33); box(49, 25, m1.pump_tr_a || (pins.RELAY_PAR_A && m1.relay_paralel_a_closed), m1.perm_a); }
            if (pins.PUMP_B) { ctx.fillText("B", 64, 33); box(73, 25, m1.pump_tr_b || (pins.RELAY_PAR_B && m1.relay_paralel_b_closed), m1.perm_b); }
            if (pins.PUMP_SUB) { ctx.fillText("C", 88, 33); box(97, 25, m1.pump_sub, false); }
          }
          if (pins.FLOW_A || pins.FLOW_B || pins.FLOW_C) {
            ctx.fillText("FLOW:", 0, 45);
            if (pins.FLOW_A) { ctx.fillText("A", 40, 45); box(49, 37, m1.flow_a, false); }
            if (pins.FLOW_B) { ctx.fillText("B", 64, 45); box(73, 37, m1.flow_b, false); }
            if (pins.FLOW_C) { ctx.fillText("C", 88, 45); box(97, 37, m1.flow_c, false); }
          }
          if (view.profile === "float") {
            ctx.fillText("TOREN LT5:", 0, 58);
            ctx.fillText(m1.toren_kosong ? "KOSONG" : "PENUH", 64, 58);
          } else if (view.profile === "lt5") {
            ctx.fillText("TOREN LT5:", 0, 58);
            ctx.fillText(lt5Text(m1), 64, 58);
          }
        } else if (page === "status2") {
          if (pins.PUMP_A) ctx.fillText(`A:${m1.perm_a ? "ERROR" : m1.state_a}${m1.error_flow_a && !m1.perm_a ? "!" : ""}`, 0, 22);
          if (pins.PUMP_B) ctx.fillText(`B:${m1.perm_b ? "ERROR" : m1.state_b}${m1.error_flow_b && !m1.perm_b ? "!" : ""}`, 72, 22);
          if (pins.PUMP_SUB) ctx.fillText(`C:${m1.error_flow_c ? "ERROR" : (m1.flow_c ? "NORM" : "OFF")}`, 0, 34);
          if (pins.SOL_A) ctx.fillText(`SA:${m1.sol_a ? "OPEN" : "CLOSE"}`, 0, 46);
          if (pins.SOL_B) ctx.fillText(`SB:${m1.sol_b ? "OPEN" : "CLOSE"}`, 64, 46);
          if (pins.US1) ctx.fillText(m1.error_sensor1 ? "S1:ERROR" : "S1:NORMAL", 0, 58);
          if (pins.US2) ctx.fillText(m1.error_sensor2 ? "S2:ERROR" : "S2:NORMAL", 68, 58);
        } else {
          ctx.fillText(`State: ${m1.override_state}`, 0, 23);
          ctx.fillText(`TorenLt5: ${lt5Text(m1)}`, 0, 36);
          if (pins.RELAY_SERI) ctx.fillText(`Relay: ${m1.relay_seri_open ? "S:OPEN" : "S:CLSD"}`, 0, 48);
          // v22.x: backup runs through the parallel relays; v23.0: through the transfer pump outputs
          const aOn = pins.RELAY_PAR_A ? m1.relay_paralel_a_closed : m1.pump_tr_a;
          const bOn = pins.RELAY_PAR_B ? m1.relay_paralel_b_closed : m1.pump_tr_b;
          if (pins.RELAY_PAR_A || pins.PUMP_A) ctx.fillText(`A:${aOn ? "ON" : "OFF"}`, 42, 59);
          if (pins.RELAY_PAR_B || pins.PUMP_B) ctx.fillText(`B:${bOn ? "ON" : "OFF"}`, 84, 59);
        }
      } else {
        const m2 = simState.mega2;
        const idx = m2.oled_page % 2;
        setBadge(idx, 2);
        ctx.fillText(`${loc} (page-${idx + 1})`, 0, 9);
        ctx.fillText(hb, 118, 9);

        if (idx === 0) {
          ctx.fillText(`LVL:${m2.gl.toFixed(1)}cm`, 0, 21);
          ctx.fillText(m2.mode === "AUTO" ? "AUTOMATIC" : "MANUAL", 70, 21);
          if (pins.PUMP_A || pins.PUMP_B) {
            ctx.fillText("POMPA:", 0, 33);
            if (pins.PUMP_A) { box(44, 25, m2.pump_tr_lab_a, m2.perm_tr_lab_a); ctx.fillText("A", 55, 33); }
            if (pins.PUMP_B) { box(76, 25, m2.pump_tr_lab_b, m2.perm_tr_lab_b); ctx.fillText("B", 87, 33); }
          }
          if (pins.FLOW_A || pins.FLOW_B) {
            ctx.fillText("FLOW:", 0, 45);
            if (pins.FLOW_A) { box(44, 37, m2.flow_tr_lab_a, false); ctx.fillText("A", 55, 45); }
            if (pins.FLOW_B) { box(76, 37, m2.flow_tr_lab_b, false); ctx.fillText("B", 87, 45); }
          }
          if (view.groundLevel) ctx.fillText(`GROUND TANK: ${m2.ground_level >= 0 ? m2.ground_level.toFixed(0) + "cm" : "--"}`, 0, 58);
        } else {
          if (pins.PUMP_A) ctx.fillText(`A:${m2.perm_tr_lab_a ? "ERROR" : m2.state_tr_lab_a}`, 0, 22);
          if (pins.PUMP_B) ctx.fillText(`B:${m2.perm_tr_lab_b ? "ERROR" : m2.state_tr_lab_b}`, 70, 22);
          if (view.thresholds) ctx.fillText(`L:${m2.low_level} C:${m2.safe_level} H:${m2.high_level}`, 0, 34);
          if (pins.SOL_A || pins.SOL_B) ctx.fillText(`SOL A:${m2.sol_tr_lab_a ? "OPEN" : "CLOSE"} B:${m2.sol_tr_lab_b ? "OPEN" : "CLOSE"}`, 0, 46);
          if (pins.US1 || pins.US2) ctx.fillText(`S1:${m2.error_sensor1 ? "ERROR" : "NORM"} S2:${m2.error_sensor2 ? "ERROR" : "NORM"}`, 0, 58);
        }
      }

      ctx.restore();
    }

    // ========================================================================
    // 12. SINKRONISASI ELEMEN UI, DROPDOWN & WOKWI WEB COMPONENTS
    // ========================================================================
    export function initBoardsDropdown() {
      const sel = document.getElementById("boardSelect");
      const fwBoardSel = document.getElementById("fwTargetBoardSelect");
      const fqbnMap = BOARD_FQBN_MAP || {
        "simide-arduino-mega": "arduino:avr:mega",
        "simide-arduino-uno": "arduino:avr:uno",
        "simide-arduino-nano": "arduino:avr:nano",
        "simide-attiny85": "attiny:avr:ATtinyX5:cpu=attiny85",
        "board-esp32-c3-devkitm-1": "esp32:esp32:esp32c3",
        "simide-esp32-devkit-v1": "esp32:esp32:esp32",
        "board-esp32-s3-devkitc-1": "esp32:esp32:esp32s3",
        "board-esp32-devkit-c-v4": "esp32:esp32:esp32",
        "board-esp32-c6-devkitc-1": "esp32:esp32:esp32c6",
        "board-esp32-s2-devkitm-1": "esp32:esp32:esp32s2",
        "board-esp32-h2-devkitm-1": "esp32:esp32:esp32h2"
      };
      const groups = {};
      WOKWI_BOARDS.forEach(b => {
        if (!groups[b.family]) groups[b.family] = [];
        groups[b.family].push(b);
      });
      if (sel) {
        sel.innerHTML = "";
        Object.keys(groups).forEach(fam => {
          const og = document.createElement("optgroup");
          og.label = fam;
          groups[fam].forEach(b => {
            const opt = document.createElement("option");
            opt.value = b.id;
            opt.textContent = `${b.name} [${b.pioBoard}]`;
            og.appendChild(opt);
          });
          sel.appendChild(og);
        });
        sel.value = simState.activeBoardId;
      }
      if (fwBoardSel) {
        fwBoardSel.innerHTML = "";
        Object.keys(groups).forEach(fam => {
          const og = document.createElement("optgroup");
          og.label = fam;
          groups[fam].forEach(b => {
            const opt = document.createElement("option");
            const fqbn = fqbnMap[b.id] || (b.family.includes("ESP32") ? "esp32:esp32:esp32" : "arduino:avr:mega");
            opt.value = b.id;
            opt.textContent = `${b.name} [${fqbn}]`;
            og.appendChild(opt);
          });
          fwBoardSel.appendChild(og);
        });
      }
    }

    window.syncFwTargetBoardUi = simideBind__("syncFwTargetBoardUi", function(detected, isManual = false) {
      if (!detected) return;
      const fwBoardSel = document.getElementById("fwTargetBoardSelect");
      const badge = document.getElementById("lblInoAutoDetectBadge");
      const reasonLbl = document.getElementById("lblInoAutoDetectReason");
      if (fwBoardSel && detected.board_id) {
        if (fwBoardSel.options.length <= 3) initBoardsDropdown();
        fwBoardSel.value = detected.board_id;
      }
      if (badge) {
        if (isManual) {
          badge.textContent = "MANUAL BOARD";
          badge.className = "px-1.5 py-0.5 rounded text-[9.5px] mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30";
        } else {
          badge.textContent = "AUTO-DETECTED";
          badge.className = "px-1.5 py-0.5 rounded text-[9.5px] mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";
        }
      }
      if (reasonLbl) {
        const ev = (detected.reasons && detected.reasons.length > 0) ? detected.reasons.join(", ") : "Default Node MCU";
        const txt = `FQBN: ${detected.fqbn || "arduino:avr:mega"} • ${isManual ? "Selected manually" : "Code evidence: " + ev}`;
        reasonLbl.textContent = txt;
        reasonLbl.title = txt;
      }
    });

    window.autoDetectAndApplyInoBoard = function(showToastMsg = false) {
      const fileKey = document.getElementById("codeFileSelect")?.value || "";
      const fwEntry = simState.firmwareFiles[fileKey];
      const codeText = document.getElementById("codeEditorArea")?.value || (fwEntry ? fwEntry.code : "");
      const fname = fwEntry ? fwEntry.filename : `${fileKey}.ino`;
      if (typeof detectInoTargetBoard !== "function") return null;
      const det = detectInoTargetBoard(fname, codeText, simState.activeBoardId);
      if (fwEntry) {
        fwEntry.board_id = det.board_id;
        fwEntry.chip_label = det.chip_label;
        fwEntry.role = det.role;
        fwEntry.board_locked = false;
      }
      syncFwTargetBoardUi(det, false);
      if (showToastMsg) {
        showToast(`🔍 Auto-Detected Board: ${det.board_name} (${det.fqbn}) via [${(det.reasons || []).join(", ")}]`, "success");
      }
      return det;
    };

    window.handleManualFwBoardSelect = function(newBoardId) {
      const fileKey = document.getElementById("codeFileSelect")?.value || "";
      const fwEntry = simState.firmwareFiles[fileKey];
      const boardObj = WOKWI_BOARDS.find(x => x.id === newBoardId) || WOKWI_BOARDS[0];
      const fqbnMap = BOARD_FQBN_MAP || {};
      const fqbn = fqbnMap[boardObj.id] || (boardObj.family.includes("ESP32") ? "esp32:esp32:esp32" : "arduino:avr:mega");
      if (fwEntry) {
        fwEntry.board_id = boardObj.id;
        fwEntry.board_locked = true;
      }
      syncFwTargetBoardUi({
        board_id: boardObj.id,
        board_name: boardObj.name,
        fqbn,
        reasons: ["Manual selection"]
      }, true);
      showToast(`Target Board for ${fwEntry ? fwEntry.filename : fileKey} set to ${boardObj.name} [${fqbn}]`, "info");
    };

    export function renderWokwiBoardElement(boardId) {
      const b = WOKWI_BOARDS.find(x => x.id === boardId) || WOKWI_BOARDS[0];
      const stage = document.getElementById("wokwiBoardStage");
      if (stage) {
        stage.innerHTML = renderOfflineBoardSvg(b.id, simState.activePreset === "mega2" ? simState.mega2 : simState.mega1);
      }
      const tagLbl = document.getElementById("mcuElementTag");
      if (tagLbl) tagLbl.textContent = `${sanitizeSimIdeType(b.id)} (${b.pioBoard})`;
      const mcuPart = currentSchematic.parts.find(p => p.id === "mcu1");
      if (mcuPart) {
        mcuPart.type = b.id;
        mcuPart.label = b.name;
      }
      syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
    }

    export function renderMega2LampBanks() {
      const gndThresholds = [50, 70, 90, 110, 130, 150, 170, 180];
      const torenThresholds = [60, 70, 80, 90, 100, 110, 120];
      const gndRow = document.getElementById("lampsGroundRow");
      const torenRow = document.getElementById("lampsTorenRow");
      if (!gndRow || !torenRow) return;

      const gndVal = simState.mega1.gl;
      const torenVal = simState.mega2.gl;

      gndRow.innerHTML = gndThresholds.map((thr, idx) => {
        const on = gndVal >= thr;
        return `<div class="flex flex-col items-center" title="Pin ${40 + idx}: Ground Tank >= ${thr} cm">
          <div class="lamp-dot ${on ? 'lamp-on-cyan' : 'lamp-off'}"></div>
          <span class="text-[9px] text-slate-400 mt-0.5">${thr}</span>
        </div>`;
      }).join("");

      const torenPins = [32, 33, 35, 36, 37, 38, 39];
      torenRow.innerHTML = torenThresholds.map((thr, idx) => {
        const on = torenVal >= thr;
        return `<div class="flex flex-col items-center" title="Pin ${torenPins[idx]}: Toren Lt.5 >= ${thr} cm">
          <div class="lamp-dot ${on ? 'lamp-on-green' : 'lamp-off'}"></div>
          <span class="text-[9px] text-slate-400 mt-0.5">${thr}</span>
        </div>`;
      }).join("");
    }

    export function updateHardwareUI() {
      const isMega2 = (simState.activePreset === "mega2");
      const m1 = simState.mega1;
      const m2 = simState.mega2;
      const activeNode = isMega2 ? m2 : m1;

      document.getElementById("valMega1Gl").textContent = m1.gl.toFixed(1);
      document.getElementById("valMega2Gl").textContent = m2.gl.toFixed(1);
      document.getElementById("lblUs1Val").textContent = `${activeNode.us1_level_cm.toFixed(1)} cm`;
      document.getElementById("lblUs2Val").textContent = `${activeNode.us2_level_cm.toFixed(1)} cm`;
      document.getElementById("valBoxTemp").textContent = activeNode.box_temp.toFixed(1);
      document.getElementById("valEspTemp").textContent = activeNode.esp32_temp.toFixed(1);
      document.getElementById("valRssi").textContent = activeNode.wifi_rssi;

      const ledA = document.getElementById("ledPumpA");
      const ledB = document.getElementById("ledPumpB");
      const ledSub = document.getElementById("ledPumpSub");
      const ledErr = document.getElementById("ledError");
      const ledOvr = document.getElementById("ledOverride");

      const rpPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
      const rfPwrOk = isRoleConnected("relay_fail_vcc") && isRoleConnected("relay_fail_gnd");
      const wPumpA = rpPwrOk && isRoleConnected("pump_a");
      const wPumpB = rpPwrOk && isRoleConnected("pump_b");
      const wPumpSub = rpPwrOk && isRoleConnected("pump_sub");
      const wRelParA = rfPwrOk && isRoleConnected("relay_para");
      const wRelParB = rfPwrOk && isRoleConnected("relay_parb");
      if (!isMega2) {
        if (ledA) ledA.value = !!((m1.pump_tr_a && wPumpA) || (m1.relay_paralel_a_closed && wRelParA));
        if (ledB) ledB.value = !!((m1.pump_tr_b && wPumpB) || (m1.relay_paralel_b_closed && wRelParB));
        if (ledSub) ledSub.value = !!(m1.pump_sub && wPumpSub);
        if (ledErr) ledErr.value = !!m1.error_active;
        if (ledOvr) ledOvr.value = (m1.override_state !== "NORMAL");
      } else {
        if (ledA) ledA.value = !!(m2.pump_tr_lab_a && wPumpA);
        if (ledB) ledB.value = !!(m2.pump_tr_lab_b && wPumpB);
        if (ledSub) ledSub.value = !m2.error_active;
        if (ledErr) ledErr.value = !!m2.error_active;
        if (ledOvr) ledOvr.value = !!m2.pressure_switch;
      }

      const bz = document.getElementById("wokwiBuzzer");
      const bzOn = !!(activeNode.error_active && !activeNode.alarm_ack && activeNode.buzzer_enabled);
      if (bz) bz.setAttribute("hasSignal", bzOn ? "true" : "false");
      const bzLbl = document.getElementById("lblBuzzerState");
      if (bzLbl) {
        bzLbl.textContent = bzOn ? "🔊 ALARM!" : "🔇 OFF";
        bzLbl.className = bzOn ? "font-bold text-rose-400 animate-pulse" : "text-slate-500";
      }
      const modePill = document.getElementById("activeModePill");
      if (modePill) {
        modePill.textContent = activeNode.mode;
        modePill.className = activeNode.mode === "AUTO"
          ? "px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[9px]"
          : "px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[9px]";
      }

      syncFirmwareDrivenStatusPanel(m1, isMega2);
    }

    // Status panel rows follow the loaded firmware (window.simideFirmwareDisplayProfile): rows whose symbols
    // the firmware does not declare are hidden; v23.0 shows the Roof Tank L5 level path instead of the
    // float switch / parallel relays. DOM is written only when a value changes (tick budget < 16 ms).
    export function simideSetUiText(el, text, cls) {
      if (!el) return;
      if (el.textContent !== text) el.textContent = text;
      if (cls !== undefined && el.className !== cls) el.className = cls;
    }
    export function simideSetUiShown(el, shown) {
      if (!el) return;
      const d = shown ? "" : "none";
      if (el.style.display !== d) el.style.display = d;
    }
    export function syncFirmwareDrivenStatusPanel(m1, isMega2) {
      const v1 = simideFirmwareDisplayProfile("mega1");
      const vAct = isMega2 ? simideFirmwareDisplayProfile("mega2") : v1;
      const v2 = simideFirmwareDisplayProfile("mega2");
      const tagOf = view => {
        try {
          const root = (typeof getRootMainSchematic === "function") ? (getRootMainSchematic() || currentSchematic) : currentSchematic;
          const part = (root?.parts || []).find(p => p && p.id === simideOledMcuPartId(view));
          return (part && typeof getIecDesignatorForPart === "function") ? (getIecDesignatorForPart(part).code || part.id) : (part ? part.id : "-U1");
        } catch (e) {
          return "-U1";
        }
      };

      const stEl = document.getElementById("lblOverrideState");
      if (stEl) {
        const card = stEl.parentElement ? stEl.parentElement.parentElement : null;
        const showCard = v1.sample && v1.lt5;
        simideSetUiShown(card, showCard);
        if (showCard) {
          const tag = tagOf(v1);
          simideSetUiText(stEl.previousElementSibling, `🛡️ Failover state machine — ${v1.file}`);
          simideSetUiText(stEl, m1.override_state, m1.override_state === "NORMAL"
            ? "mono font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px]"
            : "mono font-bold px-2 py-0.5 rounded bg-rose-500/25 text-rose-300 text-[11px] animate-pulse");

          const rSeri = document.getElementById("lblRelaySeri");
          if (rSeri) {
            simideSetUiShown(rSeri.parentElement, !!v1.pins.RELAY_SERI);
            if (v1.pins.RELAY_SERI) {
              simideSetUiText(rSeri.previousElementSibling, `Series interlock relay (${tag}:${v1.pins.RELAY_SERI}):`);
              const txt = v1.profile === "float"
                ? (m1.relay_seri_open ? "OPEN (Float Tripped!)" : "CLOSED (Float Active)")
                : (m1.relay_seri_open ? "OPEN (radar contact cut)" : "CLOSED (radar contact active)");
              simideSetUiText(rSeri, txt, m1.relay_seri_open ? "text-rose-400 font-bold" : "text-emerald-400");
            }
          }
          const rowFor = (id, parKey, which) => {
            const el = document.getElementById(id);
            if (!el) return;
            const closed = which === "A" ? m1.relay_paralel_a_closed : m1.relay_paralel_b_closed;
            if (v1.pins[parKey]) {
              simideSetUiText(el.previousElementSibling, `Parallel backup contactor ${which} (${tag}:${v1.pins[parKey]}):`);
              simideSetUiText(el, closed ? `CLOSED (Pump ${which} ON)` : "OPEN (OFF)", closed ? "text-cyan-300 font-bold" : "text-slate-400");
            } else if (which === "A") {
              // v23.0: Roof Tank L5 level received from Mega 2 (+ data timeout / hold state)
              simideSetUiText(el.previousElementSibling, "Roof Tank L5 level (toren_lt5_level):");
              const valid = !!m1.toren_lt5_valid;
              const txt = valid ? `${Number(m1.toren_lt5_level).toFixed(1)} cm` : (m1.override_state === "FAIL_PASS" ? "TIMEOUT – pumps A/B hold" : "TIMEOUT");
              simideSetUiText(el, txt, valid ? "text-cyan-300 font-bold" : "text-amber-300 font-bold");
            } else {
              const pa = v1.pins.PUMP_A, pb = v1.pins.PUMP_B;
              simideSetUiText(el.previousElementSibling, `Transfer pump outputs (${[pa, pb].filter(Boolean).map(p => `${tag}:${p}`).join(" / ")}):`);
              const on = !!(m1.pump_tr_a || m1.pump_tr_b);
              simideSetUiText(el, `A:${m1.pump_tr_a ? "ON" : "OFF"} B:${m1.pump_tr_b ? "ON" : "OFF"}`, on ? "text-cyan-300 font-bold" : "text-slate-400");
            }
          };
          rowFor("lblRelayParA", "RELAY_PAR_A", "A");
          rowFor("lblRelayParB", "RELAY_PAR_B", "B");
        }
      }

      // Manual input switches: only for signals the firmware reads; label carries the firmware pin.
      const chkLabel = (id, view, key, text) => {
        const chk = document.getElementById(id);
        const lbl = chk ? chk.closest("label") : null;
        if (!lbl) return;
        const pin = view.pins[key];
        simideSetUiShown(lbl, !!pin);
        if (pin) simideSetUiText(lbl.querySelector("span"), `${text} (P${pin})`);
      };
      chkLabel("chkTorenKosong", v1, "TOREN_FLOAT", "Float");
      chkLabel("chkPressureSw", v2, "PRESSURE_SW", "Press");
      chkLabel("chkFlowA", vAct, "FLOW_A", "Flow A");
      chkLabel("chkFlowB", vAct, "FLOW_B", "Flow B");
      chkLabel("chkFlowC", vAct, "FLOW_C", "Flow C");
      const tv = document.getElementById("chkTorenValid");
      simideSetUiShown(tv ? tv.closest("label") : null, v1.lt5);
    }

    // ========================================================================
    // 13. RENDER CLUSTER 7-NODE TAB & CODE EDITORS
    // ========================================================================
    export function isNodeTargetOnlineInTree(targetKey) {
      const nodes = simState.projectTree?.nodes || [];
      return nodes.some(n => n.target_key === targetKey && ((n.ino_file || "").trim() !== "" || (n.diagram_file || "").trim() !== ""));
    }

    export function renderClusterCards() {
      window.renderClusterCards = renderClusterCards;
      const grid = document.getElementById("clusterCardsGrid");
      if (!grid) return;
      const m1 = simState.mega1;
      const m2 = simState.mega2;
      const ex = simState.extraNodes;

      const builtInCardMap = {
        mega1: { key: "mega1", title: "GROUND TANK (Mega 1 + ESP32-C3)", loc: m1.location, level: `${m1.gl.toFixed(1)} / ${simideModelParams("mega1").tankHeightCm} cm`, sub: `Pumps: SUB=${m1.pump_sub ? "ON" : "OFF"} | TRA=${m1.pump_tr_a || m1.relay_paralel_a_closed ? "ON" : "OFF"} | TRB=${m1.pump_tr_b || m1.relay_paralel_b_closed ? "ON" : "OFF"}`, badge: m1.override_state, err: m1.error_messages },
        mega2: { key: "mega2", title: "TOREN LANTAI 5 (Mega 2 + DevKit V1)", loc: m2.location, level: `${m2.gl.toFixed(1)} / ${simideModelParams("mega2").tankHeightCm} cm`, sub: `Lab Pumps: A=${m2.pump_tr_lab_a ? "ON" : "OFF"} | B=${m2.pump_tr_lab_b ? "ON" : "OFF"} | PressSw=${m2.pressure_switch ? "ON" : "OFF"}`, badge: m2.mode, err: m2.error_messages },
        dk1: { key: "dk1", title: "TOREN TOILET LT.5 (ESP32 DevKit)", loc: ex.dk1.location, level: `${ex.dk1.gl.toFixed(1)} / 90 cm`, sub: `Flow Toilet A=${ex.dk1.flow3} L/m | B=${ex.dk1.flow4} L/m`, badge: "DEVKIT", err: "" },
        mega4: { key: "mega4", title: "TOREN SOFTENER + SUPPLY COATING", loc: ex.mega4.location, level: `Soft: ${ex.mega4.gl.toFixed(1)}cm | T2: ${ex.mega4.gl2.toFixed(1)}cm`, sub: `Supply Pumps A/B & Discharge C/D`, badge: "S3", err: "" },
        mega5: { key: "mega5", title: "TOREN RO (ESP32 DevKit)", loc: ex.mega5.location, level: `${ex.mega5.gl.toFixed(1)} / 120 cm`, sub: `Pumps A/B/C/D`, badge: "DEVKIT", err: "" },
        mega6: { key: "mega6", title: "TOREN DMIN (ESP32-S3)", loc: ex.mega6.location, level: `${ex.mega6.gl.toFixed(1)} / 120 cm`, sub: `Pumps A/B/C/D`, badge: "S3", err: "" },
        ext_flow: { key: "ext_flow", title: "OUTLET SOFTENER & RO (Ext Flow)", loc: ex.ext_flow.location, level: `Soft: ${ex.ext_flow.flowSoft} L/m | RO: ${ex.ext_flow.flowRo} L/m`, sub: `Totalizer Soft & RO`, badge: "FLOW", err: "" }
      };

      const dynTargets = (typeof getDynamicServerTargets === "function")
        ? getDynamicServerTargets()
        : null;

      if (Array.isArray(dynTargets) && dynTargets.length === 0) {
        grid.innerHTML = `<div class="col-span-full bg-slate-950 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400 mono">No Server Telemetry Targets Available — Add or import a Python server script (.py) with node definitions in the Server tab.</div>`;
        return;
      }

      const cards = Array.isArray(dynTargets)
        ? dynTargets.map((t, idx) => {
            const b = builtInCardMap[t.key];
            if (b) {
              return Object.assign({}, b, {
                title: `${idx + 1}. ${t.name || b.title}`,
                loc: t.label || b.loc
              });
            }
            return {
              key: t.key,
              title: `${idx + 1}. ${t.name || t.label}`,
              loc: t.label,
              level: `Active Telemetry Slot (${t.key})`,
              sub: `Server Target: ${t.label}`,
              badge: (t.type || "NODE").toUpperCase(),
              err: ""
            };
          })
        : Object.values(builtInCardMap).map((b, idx) => Object.assign({}, b, { title: `${idx + 1}. ${b.title}` }));

      grid.innerHTML = cards.map(c => {
        const isOnline = isNodeTargetOnlineInTree(c.key);
        return `
        <div class="bg-slate-950 border ${!isOnline ? 'border-slate-800/50 opacity-55' : (c.err ? 'border-rose-500/60' : 'border-emerald-500/40')} rounded-xl p-3.5 flex flex-col justify-between gap-2">
          <div>
            <div class="flex items-center justify-between gap-1 mb-1">
              <span class="text-xs font-bold ${isOnline ? 'text-white' : 'text-slate-400'}">${c.title}</span>
              <span class="text-[10px] mono px-2 py-0.5 rounded ${isOnline ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30' : 'bg-slate-900 text-slate-500 border border-slate-800'}">${isOnline ? c.badge : 'OFFLINE'}</span>
            </div>
            <div class="text-[10px] mono text-slate-500 mb-2">Location: ${c.loc}</div>
            <div class="text-base font-bold mono ${isOnline ? 'text-cyan-300' : 'text-slate-600'}">${isOnline ? c.level : '-- (Unassigned)'}</div>
            <div class="text-[11px] text-slate-400 mt-1">${isOnline ? c.sub : 'No firmware (.ino) or schematic (diagram.json) assigned to this node.'}</div>
          </div>
          <div class="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <span class="${!isOnline ? 'text-slate-500 font-semibold' : (c.err ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold')}">
              ${!isOnline ? '[OFF] OFFLINE (No Telemetry)' : (c.err ? '[WARN] ' + c.err : '[ON] ONLINE (Transmitting Telemetry)')}
            </span>
            <span class="mono text-slate-500">${isOnline ? 'POST /api/data' : 'IDLE'}</span>
          </div>
        </div>
      `}).join("");
    }

    export function updateCodeAndConfigEditors() {
      const fileKey = document.getElementById("codeFileSelect")?.value || "";
      const fwEntry = simState.firmwareFiles[fileKey];
      const effBoardId = (fwEntry && fwEntry.board_id) ? fwEntry.board_id : simState.activeBoardId;
      const board = WOKWI_BOARDS.find(x => x.id === effBoardId) || WOKWI_BOARDS[0];

      let codeText = "";
      if (fwEntry && fwEntry.code) {
        codeText = fwEntry.code;
      } else {
        codeText = `// Template Sketch for Board: ${board.name} (${board.id})
#include <Arduino.h>

#define LED_BUILTIN_PIN 2
float GL_LOW_THRESHOLD = 70.0;
float GL_HIGH_THRESHOLD = 200.0;

void setup() {
  Serial.begin(115200);
  pinMode(LED_BUILTIN_PIN, OUTPUT);
  Serial.println("SimIDE Ready: ${board.name}");
}

void loop() {
  digitalWrite(LED_BUILTIN_PIN, HIGH);
  delay(1000);
}`;
      }

      const editorEl = document.getElementById("codeEditorArea");
      if (editorEl) {
        editorEl.value = codeText;
      }
      const lineCount = codeText.split("\n").length;
      const badgeEl = document.getElementById("codeLineCountBadge");
      if (badgeEl) {
        badgeEl.textContent = `${lineCount.toLocaleString()} lines (${codeText.length.toLocaleString()} bytes)`;
      }

      // Auto-detect target board from .ino code unless manually locked by user
      const fname = fwEntry ? fwEntry.filename : `${fileKey}.ino`;
      if (typeof detectInoTargetBoard === "function") {
        const det = detectInoTargetBoard(fname, codeText, effBoardId);
        if (fwEntry && !fwEntry.board_locked) {
          fwEntry.board_id = det.board_id;
          fwEntry.chip_label = det.chip_label;
          fwEntry.role = det.role;
          syncFwTargetBoardUi(det, false);
        } else if (fwEntry && fwEntry.board_locked) {
          const fqbnMap = BOARD_FQBN_MAP || {};
          syncFwTargetBoardUi({
            board_id: fwEntry.board_id,
            fqbn: fqbnMap[fwEntry.board_id] || det.fqbn,
            reasons: ["Manual selection"]
          }, true);
        } else {
          syncFwTargetBoardUi(det, false);
        }
      }
      const bId = fwEntry ? fwEntry.board_id : board.id;
      const rep = parseAndCompileInoInBrowser(fname, bId, codeText);
      if (fileKey === "mega1_ino" || fileKey === "mega2_ino" || (fwEntry && fwEntry.role === "mcu" && fwEntry.active) || simState.ercMode === "dynamic") {
        simState.dynamicInoConnections = rep.dynamic_expected_connections || [];
      }
      const pinLbl = document.getElementById("lblExtractedPinCount");
      if (pinLbl) pinLbl.textContent = `${rep.extracted_pins.length} pin`;
      const flashLbl = document.getElementById("lblFlashUsage");
      if (flashLbl) flashLbl.textContent = `${rep.flash_pct}%`;
      const ramLbl = document.getElementById("lblRamUsage");
      if (ramLbl) ramLbl.textContent = `${rep.ram_pct}%`;

      syncDiagramJsonTextFromSchematic();

      document.getElementById("wokwiTomlArea").value = `[simide]
version = 1
firmware = '.pio/build/${board.pioBoard}/firmware${board.fwExt}'
elf = '.pio/build/${board.pioBoard}/firmware.elf'
rfc2217ServerPort = 4001

[[net.forward]]
from = "localhost:18081"
to = "target:80"`;

      document.getElementById("pioIniArea").value = `[env:${board.pioBoard}]
platform = ${board.pioPlatform}
board = ${board.pioBoard}
framework = arduino
monitor_speed = 115200`;

      if (typeof syncPartLibraryJsonEditor === "function") {
        syncPartLibraryJsonEditor();
      }
      if (typeof syncAllFirmwareGutters === "function") {
        syncAllFirmwareGutters();
      }
    }
    // ========================================================================
    // 13B. LINE NUMBERS GUTTER, ERROR LINE HIGHLIGHT & FLOATING MAXIMIZE ENGINE
    // ========================================================================
    export const FW_EDITOR_IDS = [
      "codeEditorArea",
      "diagramJsonArea",
      "wokwiTomlArea",
      "pioIniArea",
      "partLibraryJsonArea",
      "serverFileEditorArea"
    ];

    window.syncCodeEditorGutter = simideBind__("syncCodeEditorGutter", function(textareaId) {
      const ta = document.getElementById(textareaId);
      const gutter = document.getElementById(`gutter-${textareaId}`);
      if (!ta || !gutter) return;
      const val = ta.value || "";
      const lineCount = Math.max(1, val.split("\n").length);
      const errMap = (textareaId === "codeEditorArea" && simState.compileErrorLines instanceof Map)
        ? simState.compileErrorLines
        : null;

      // Optimize gutter rendering: only rebuild DOM if lineCount or error signature changed
      const errSig = errMap ? Array.from(errMap.entries()).map(([k, v]) => `${k}:${v}`).join("|") : "";
      const cacheKey = `${lineCount}__${errSig}`;
      if (gutter.getAttribute("data-gutter-sig") !== cacheKey) {
        gutter.setAttribute("data-gutter-sig", cacheKey);
        const rows = [];
        for (let i = 1; i <= lineCount; i++) {
          if (errMap && errMap.has(i)) {
            const msg = String(errMap.get(i) || "Compile Error").replace(/"/g, "&quot;");
            rows.push(`<div class="simide-gutter-row simide-gutter-row-error" onclick="window.jumpToCodeEditorLine(${i}, true)" title="[ERR] Line ${i}: ${msg}"><span class="simide-err-dot">●</span><span>${i}</span></div>`);
          } else {
            rows.push(`<div class="simide-gutter-row">${i}</div>`);
          }
        }
        gutter.innerHTML = rows.join("");
      }
      gutter.scrollTop = ta.scrollTop;

      if (textareaId === "codeEditorArea") {
        syncCodeErrorOverlayScroll();
      }
    });

    window.syncCodeErrorOverlayScroll = simideBind__("syncCodeErrorOverlayScroll", function() {
      const ta = document.getElementById("codeEditorArea");
      const overlay = document.getElementById("errorHighlightOverlay-codeEditorArea");
      if (!ta || !overlay) return;
      const errMap = (simState.compileErrorLines instanceof Map) ? simState.compileErrorLines : null;
      if (!errMap || errMap.size === 0) {
        overlay.innerHTML = "";
        return;
      }
      const lineHeight = 20; // Matches 20px (1.25rem) line-height on .simide-code-textarea
      const padTop = 8;      // Matches 8px top padding on .simide-code-textarea
      const scrollTop = ta.scrollTop || 0;
      const bars = [];
      errMap.forEach((msg, lineNum) => {
        const topPx = padTop + (lineNum - 1) * lineHeight - scrollTop;
        if (topPx >= -lineHeight && topPx <= ta.clientHeight + lineHeight) {
          const safeMsg = String(msg || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          bars.push(`<div class="simide-error-line-band" style="top:${topPx}px; height:${lineHeight}px;"><span class="simide-error-inline-msg">⚠ ${safeMsg}</span></div>`);
        }
      });
      overlay.innerHTML = bars.join("");
    });

    window.syncAllFirmwareGutters = simideBind__("syncAllFirmwareGutters", function() {
      FW_EDITOR_IDS.forEach(id => syncCodeEditorGutter(id));
    });

    window.jumpToCodeEditorLine = simideBind__("jumpToCodeEditorLine", function(lineNumber, focusEditor = true) {
      const ta = document.getElementById("codeEditorArea");
      if (!ta) return;
      const lines = (ta.value || "").split("\n");
      const targetLine = Math.max(1, Math.min(lines.length, parseInt(lineNumber, 10) || 1));
      let charStart = 0;
      for (let i = 0; i < targetLine - 1; i++) {
        charStart += lines[i].length + 1;
      }
      const charEnd = charStart + (lines[targetLine - 1] ? lines[targetLine - 1].length : 0);
      const lineHeight = 20;
      const targetScroll = Math.max(0, (targetLine - 1) * lineHeight - Math.floor(ta.clientHeight / 3));
      ta.scrollTop = targetScroll;
      if (focusEditor) {
        ta.focus();
        try { ta.setSelectionRange(charStart, charEnd); } catch (e) {}
      }
      syncCodeEditorGutter("codeEditorArea");
    });

    window.syncPartLibraryJsonEditor = simideBind__("syncPartLibraryJsonEditor", function() {
      const ta = document.getElementById("partLibraryJsonArea");
      if (!ta) return;
      const macros = Array.isArray(simState.customPartLibrary) ? simState.customPartLibrary : [];
      const payload = {
        version: "3.0",
        editor: "simide",
        total_macros: macros.length,
        macros: macros
      };
      ta.value = JSON.stringify(payload, null, 2);
      syncCodeEditorGutter("partLibraryJsonArea");
    });

    window.applyPartLibraryJsonFromEditor = function() {
      const ta = document.getElementById("partLibraryJsonArea");
      if (!ta) return;
      try {
        const parsed = JSON.parse(ta.value);
        const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.macros) ? parsed.macros : (parsed?.macro_id ? [parsed] : null));
        if (!arr) {
          showToast("[ERR] Invalid Part Library JSON: must contain a 'macros' array or part macro object", "error");
          return;
        }
        simState.customPartLibrary = arr;
        try {
          localStorage.setItem("simide_custom_parts_library_v3_0", JSON.stringify({
            version: "3.0",
            editor: "simide",
            updated_at: new Date().toISOString(),
            total_macros: arr.length,
            macros: arr
          }, null, 2));
        } catch (e) {}
        if (typeof window.renderSearchablePartLists === "function") {
          window.renderSearchablePartLists("", "both");
        }
        syncCodeEditorGutter("partLibraryJsonArea");
        showToast(`[OK] Applied ${arr.length} Custom Part Macro(s) from Part Library JSON editor!`, "success");
      } catch (err) {
        showToast(`[ERR] JSON Syntax Error in Part Library: ${err.message}`, "error");
      }
    };

    window.copyPartLibraryJsonFromEditor = function() {
      const ta = document.getElementById("partLibraryJsonArea");
      if (ta) copyTextSafe(ta.value, "custom_parts_library.json");
    };

    window.toggleFirmwareWindowMaximize = simideBind__("toggleFirmwareWindowMaximize", function(winKey) {
      const allKeys = ["ino", "json", "toml", "ini", "part"];
      const editorMap = {
        ino: "codeEditorArea",
        json: "diagramJsonArea",
        toml: "wokwiTomlArea",
        ini: "pioIniArea",
        part: "partLibraryJsonArea"
      };
      const currentMax = simState.maximizedFirmwareWindow || null;
      const nextMax = (!winKey || currentMax === winKey) ? null : winKey;
      simState.maximizedFirmwareWindow = nextMax;

      const colLeft = document.getElementById("fwColLeft");
      const colRight = document.getElementById("fwColRight");
      const tomlIniGrid = document.getElementById("fwTomlIniGrid");
      const serialCard = document.getElementById("fwSerialMonitorCard");

      const expandSvg = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V6a2 2 0 0 1 2-2h3"/><path d="M15 4h3a2 2 0 0 1 2 2v3"/><path d="M4 15v3a2 2 0 0 0 2 2h3"/><path d="M15 20h3a2 2 0 0 0 2-2v-3"/></svg>`;
      const collapseSvg = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v3a2 2 0 0 1-2 2H4"/><path d="M15 4v3a2 2 0 0 0 2 2h3"/><path d="M4 15h3a2 2 0 0 1 2 2v3"/><path d="M20 15h-3a2 2 0 0 0-2 2v3"/></svg>`;

      if (!nextMax) {
        // Restore normal multi-card single-page split layout
        colLeft?.classList.remove("hidden", "lg:col-span-12");
        colLeft?.classList.add("lg:col-span-7");
        colRight?.classList.remove("hidden", "lg:col-span-12");
        colRight?.classList.add("lg:col-span-5");
        serialCard?.classList.remove("hidden");
        tomlIniGrid?.classList.remove("hidden", "sm:grid-cols-1", "fw-grid-is-maximized");
        tomlIniGrid?.classList.add("sm:grid-cols-2");

        allKeys.forEach(k => {
          const el = document.getElementById(`fwWin-${k}`);
          if (el) {
            el.classList.remove("hidden", "fw-window-is-maximized");
          }
          const btn = document.querySelector(`[data-fw-max-btn="${k}"]`);
          if (btn) {
            btn.classList.remove("fw-floating-expand-btn-active");
            btn.innerHTML = expandSvg;
          }
        });
      } else {
        // Maximize target window to fill the entire Firmware tab (12 columns)
        if (nextMax === "ino") {
          colLeft?.classList.remove("hidden", "lg:col-span-7");
          colLeft?.classList.add("lg:col-span-12");
          colRight?.classList.add("hidden");
        } else {
          colLeft?.classList.add("hidden");
          colRight?.classList.remove("hidden", "lg:col-span-5");
          colRight?.classList.add("lg:col-span-12");
          serialCard?.classList.add("hidden");
          if (nextMax === "toml" || nextMax === "ini") {
            tomlIniGrid?.classList.remove("hidden", "sm:grid-cols-2");
            tomlIniGrid?.classList.add("sm:grid-cols-1", "fw-grid-is-maximized");
          } else {
            tomlIniGrid?.classList.add("hidden");
            tomlIniGrid?.classList.remove("fw-grid-is-maximized");
          }
        }

        allKeys.forEach(k => {
          const el = document.getElementById(`fwWin-${k}`);
          if (el) {
            if (k === nextMax) {
              el.classList.remove("hidden");
              el.classList.add("fw-window-is-maximized");
            } else {
              el.classList.add("hidden");
              el.classList.remove("fw-window-is-maximized");
            }
          }
          const btn = document.querySelector(`[data-fw-max-btn="${k}"]`);
          if (btn) {
            if (k === nextMax) {
              btn.classList.add("fw-floating-expand-btn-active");
              btn.innerHTML = collapseSvg;
            } else {
              btn.classList.remove("fw-floating-expand-btn-active");
              btn.innerHTML = expandSvg;
            }
          }
        });

        const targetTa = document.getElementById(editorMap[nextMax]);
        if (targetTa) {
          setTimeout(() => targetTa.focus(), 10);
        }
      }
      setTimeout(() => syncAllFirmwareGutters(), 20);
    });

    // Press Escape to restore normal multi-card view when any Firmware window is maximized
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && simState.maximizedFirmwareWindow) {
        const tabCode = document.getElementById("tab-code");
        if (tabCode && !tabCode.classList.contains("hidden")) {
          toggleFirmwareWindowMaximize(null);
        }
      }
    });

    // ========================================================================
    // 14. KOMUNIKASI KE DASHBOARD_V13_36.PY & LOCAL_WOKWI_BRIDGE.PY
    // ========================================================================
    export function updateDashLinkUi(urlStr) {
      if (!urlStr) return;
      const clean = urlStr.replace(/\/$/, "");
      const linkEl = document.getElementById("linkOpenSimDashboard");
      const portLbl = document.getElementById("lblActiveDashPort");
      if (linkEl) linkEl.href = clean + "/dashboard";
      const m = clean.match(/:(\d+)$/);
      if (portLbl) portLbl.textContent = m ? `Port ${m[1]}` : clean;
    }

    export async function pushTelemetryToLocalDashboard() {
      const m1 = Object.assign({}, simState.mega1, { _from_wokwi_sim: true });
      const m2 = Object.assign({}, simState.mega2, { _from_wokwi_sim: true });
      updateDashLinkUi(simState.dashboardUrl);

      try {
        const bridgeEndpoint = simState.bridgeUrl + '/sim/set';
        const resBridge = await fetch(bridgeEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sim_speed: simState.speed,
            physics_enabled: simState.physics,
            node: simState.activePreset === "mega2" ? "mega2" : "mega1",
            updates: simState.activePreset === "mega2" ? m2 : m1,
            push_now: true
          })
        });
        if (resBridge.ok) {
          const bData = await resBridge.json().catch(() => ({}));
          if (bData.dashboard_url) {
            simState.dashboardUrl = bData.dashboard_url;
            document.getElementById("inputDashboardUrl").value = bData.dashboard_url;
            updateDashLinkUi(bData.dashboard_url);
          }
          simState.bridgeConnected = true;
          document.getElementById("bridgeDot").className = "w-2 h-2 rounded-full bg-emerald-400";
          document.getElementById("bridgeStatusText").textContent = `HIL Active (${simState.dashboardUrl.replace("http://127.0.0.1:", "Port ")})`;
          return;
        }
      } catch (e) {
        simState.bridgeConnected = false;
      }

      try {
        const m1Online = isNodeTargetOnlineInTree("mega1");
        const m2Online = isNodeTargetOnlineInTree("mega2");
        let resp1 = { ok: true };
        if (m1Online) {
          resp1 = await fetch(simState.dashboardUrl + '/api/data', {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(m1)
          });
        }
        if (m2Online) {
          resp1 = await fetch(simState.dashboardUrl + '/api/data', {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(m2)
          });
        }
        if (resp1.ok) {
          document.getElementById("bridgeDot").className = "w-2 h-2 rounded-full bg-cyan-400";
          document.getElementById("bridgeStatusText").textContent = `Direct Flask (${simState.dashboardUrl.replace("http://127.0.0.1:", "Port ")})`;
        }
      } catch (e) {
        document.getElementById("bridgeDot").className = "w-2 h-2 rounded-full bg-amber-400";
        document.getElementById("bridgeStatusText").textContent = "Standalone Mode (In-Browser Simulator)";
      }
    }

    // ========================================================================
    // 15. SERIAL COMMAND PARSER
    // ========================================================================
    // One table drives both HELP and dispatch. `targets` limits a command to the console of the listed
    // presets; `arg` describes the numeric argument and its allowed range (bounds may depend on state).
    export const SIMIDE_SERIAL_COMMANDS = [
      {
        name: "SHOW", usage: "SHOW", desc: "status summary", match: up => up === "SHOW",
        run(c) {
          if (!c.isMega2) {
            const m1 = c.m1;
            appendSerialLog("MEGA_1", `GL=${m1.gl}cm (US1=${m1.us1_level_cm}cm, US2=${m1.us2_level_cm}cm, Active=US${m1.sensor_active}) | TorenLt5=${m1.toren_lt5_level}cm | Override=${m1.override_state} | Relay Seri=${m1.relay_seri_open ? "OPEN" : "CLOSED"}`, "text-emerald-300");
          } else {
            const m2 = c.m2;
            appendSerialLog("MEGA_2", `LVL TorenLt5=${m2.gl}cm (US1=${m2.us1_level_cm}cm, US2=${m2.us2_level_cm}cm) | GroundTank=${m2.ground_level}cm | LabA=${m2.pump_tr_lab_a} LabB=${m2.pump_tr_lab_b}`, "text-emerald-300");
          }
        }
      },
      {
        name: "HELP", usage: "HELP", desc: "list commands", match: up => up === "HELP",
        run(c) {
          const list = SIMIDE_SERIAL_COMMANDS.filter(e => !e.targets || e.targets.includes(c.target)).map(e => e.usage);
          appendSerialLog("HELP", "Commands: " + list.join(" | "), "text-cyan-300");
        }
      },
      {
        name: "RESET_FAILOVER", usage: "RESET_FAILOVER | RESET_ERROR", desc: "reset fault latches", match: up => up === "RESET_FAILOVER" || up === "RESET_ERROR",
        run(c) {
          const m1 = c.m1, m2 = c.m2;
          m1.manual_fault_us1 = false; m1.manual_fault_us2 = false;
          m1.us1_fail_streak = 0; m1.us2_fail_streak = 0;
          m1.error_sensor1 = 0; m1.error_sensor2 = 0; m1.perm_a = 0; m1.perm_b = 0; m1.error_flow_a = 0; m1.error_flow_b = 0; m1.error_flow_c = 0;
          m1.retry_a = 0; m1.retry_b = 0; m1.state_a = "NORM"; m1.state_b = "NORM";
          m1.no_flow_timer_a_s = 0; m1.no_flow_timer_b_s = 0; m1.no_flow_timer_c_s = 0;
          m1.flag_radar_stuck_off = false; m1.flag_radar_stuck_on = false; m1.flag_pump_collision = false;
          m1.flow_switch_a_suspect = 0;
          m1.override_state = "NORMAL"; m1.relay_seri_open = 0; m1.relay_paralel_a_closed = 0; m1.relay_paralel_b_closed = 0;
          m2.manual_fault_us1 = false; m2.manual_fault_us2 = false;
          m2.error_sensor1 = 0; m2.error_sensor2 = 0; m2.perm_tr_lab_a = 0; m2.perm_tr_lab_b = 0;
          syncFaultCheckboxes();
          appendSerialLog("RESET", "All fault latches and failover state machines reset to NORMAL.", "text-emerald-300");
        }
      },
      {
        name: "SET LOW", usage: "SET LOW <cm>", prefix: "SET LOW ",
        arg: { unit: "cm", min: () => 0, max: c => c.node.high_level, maxExclusive: true },
        run(c, v) {
          c.node.low_level = v;
          if (!c.isMega2) { const el = document.getElementById("lblM1Low"); if (el) el.textContent = v; }
          appendSerialLog("EEPROM", `OK LOW setpoint updated & stored: ${v} cm`, "text-emerald-300");
        }
      },
      {
        name: "SET HIGH", usage: "SET HIGH <cm>", prefix: "SET HIGH ",
        arg: { unit: "cm", min: c => c.node.low_level, minExclusive: true, max: c => c.tankHeightCm },
        run(c, v) {
          c.node.high_level = v;
          const el = document.getElementById(c.isMega2 ? "lblM2High" : "lblM1High"); if (el) el.textContent = v;
          appendSerialLog("EEPROM", `OK HIGH setpoint updated & stored: ${v} cm`, "text-emerald-300");
        }
      },
      {
        name: "SET SAFE", usage: "SET SAFE <cm>", prefix: "SET SAFE ",
        arg: { unit: "cm", min: () => 0, max: c => c.node.high_level, maxExclusive: true },
        run(c, v) {
          c.node.safe_level = v;
          if (c.isMega2) { const el = document.getElementById("lblM2Safe"); if (el) el.textContent = v; }
          appendSerialLog("EEPROM", `OK SAFE setpoint updated & stored: ${v} cm`, "text-emerald-300");
        }
      },
      {
        // Panel fan model: m1/m2.fan_on follows fan_threshold (see stepFirmwareSimulation).
        name: "SET FAN", usage: "SET FAN <C>", prefix: "SET FAN ",
        arg: { unit: "°C", min: () => 0, max: () => 100 },
        run(c, v) {
          c.node.fan_threshold = v;
          appendSerialLog("EEPROM", `OK FAN threshold updated & stored: ${v} °C`, "text-emerald-300");
        }
      },
      {
        name: "SET TORENLOW", usage: "SET TORENLOW <cm>", prefix: "SET TORENLOW ", targets: ["mega1"],
        arg: { unit: "cm", min: () => 0, minExclusive: true, max: c => c.m1.toren_lt5_high, maxExclusive: true },
        run(c, v) {
          c.m1.toren_lt5_low = v;
          appendSerialLog("EEPROM", `OK Roof Tank L5 LOW threshold updated & stored: ${v} cm`, "text-emerald-300");
        }
      },
      {
        // upper bound 500 cm mirrors the firmware's own range check for Roof Tank L5 values
        name: "SET TORENHIGH", usage: "SET TORENHIGH <cm>", prefix: "SET TORENHIGH ", targets: ["mega1"],
        arg: { unit: "cm", min: c => c.m1.toren_lt5_low, minExclusive: true, max: () => 500, maxExclusive: true },
        run(c, v) {
          c.m1.toren_lt5_high = v;
          appendSerialLog("EEPROM", `OK Roof Tank L5 HIGH threshold updated & stored: ${v} cm`, "text-emerald-300");
        }
      },
      {
        name: "TOREN_LT5", usage: "TOREN_LT5:<cm>", prefix: "TOREN_LT5:",
        arg: { unit: "cm", min: () => 0, max: () => 500 },
        run(c, v) {
          const m1 = c.m1, m2 = c.m2;
          m2.gl = v; m2.us1_level_cm = v; m2.us2_level_cm = v;
          m1.toren_lt5_level = v; m1.toren_lt5_valid = 1;
          const sl = document.getElementById("sliderMega2Gl"); if (sl) sl.value = v;
          appendSerialLog("BRIDGE", `Roof Tank L5 telemetry received by Mega 1: ${v} cm`, "text-cyan-300");
        }
      },
      {
        name: "MODE_AUTO", usage: "MODE_AUTO", match: up => up === "MODE_AUTO",
        run(c) { c.m1.mode = "AUTO"; c.m2.mode = "AUTO"; appendSerialLog("MODE", "Control mode switched to AUTO", "text-emerald-300"); }
      },
      {
        name: "MODE_MAN", usage: "MODE_MAN", match: up => up === "MODE_MAN",
        run(c) { c.m1.mode = "MANUAL"; c.m2.mode = "MANUAL"; appendSerialLog("MODE", "Control mode switched to MANUAL", "text-amber-300"); }
      }
    ];
    window.SIMIDE_SERIAL_COMMANDS = SIMIDE_SERIAL_COMMANDS;

    export function executeSerialCommand(rawCmd) {
      const cmd = String(rawCmd == null ? "" : rawCmd).trim();
      if (!cmd) return;
      const up = cmd.toUpperCase();
      const isMega2 = (simState.activePreset === "mega2");
      const target = isMega2 ? "mega2" : "mega1";
      const ctx = {
        cmd, up, isMega2, target,
        m1: simState.mega1, m2: simState.mega2,
        node: isMega2 ? simState.mega2 : simState.mega1,
        tankHeightCm: (typeof simideModelParams === "function") ? simideModelParams(target).tankHeightCm : (isMega2 ? 200 : 260)
      };

      appendSerialLog("USER_TX", cmd, "text-amber-300");

      const entry = SIMIDE_SERIAL_COMMANDS.find(e => (e.match ? e.match(up) : (e.prefix && (up.startsWith(e.prefix) || up === e.prefix.trim()))));
      if (!entry || (entry.targets && !entry.targets.includes(target))) {
        appendSerialLog("UART", `Command not supported by the simulator: ${cmd}`, "text-rose-300");
        return;
      }
      if (!entry.arg) {
        entry.run(ctx);
        return;
      }
      const rawArg = cmd.length > entry.prefix.length ? cmd.substring(entry.prefix.length).trim() : "";
      const v = /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(rawArg) ? parseFloat(rawArg) : NaN;
      if (!Number.isFinite(v)) {
        appendSerialLog("UART", `Message: ${entry.name} expects a number (${entry.usage}).`, "text-rose-300");
        return;
      }
      const lo = entry.arg.min ? Number(entry.arg.min(ctx)) : -Infinity;
      const hi = entry.arg.max ? Number(entry.arg.max(ctx)) : Infinity;
      const tooLow = entry.arg.minExclusive ? !(v > lo) : !(v >= lo);
      const tooHigh = entry.arg.maxExclusive ? !(v < hi) : !(v <= hi);
      if (tooLow || tooHigh) {
        const loTxt = `${entry.arg.minExclusive ? ">" : ">="} ${lo}`;
        const hiTxt = `${entry.arg.maxExclusive ? "<" : "<="} ${hi}`;
        appendSerialLog("UART", `Message: ${entry.name} ${v} rejected, value must be ${loTxt} and ${hiTxt} ${entry.arg.unit || ""}.`.replace(/\s+\.$/, "."), "text-rose-300");
        return;
      }
      entry.run(ctx, v);
    }

    export function syncFaultCheckboxes() {
      const m1 = simState.mega1;
      const c1 = document.getElementById("chkErrUs1"); if (c1) c1.checked = !!m1.manual_fault_us1;
      const c2 = document.getElementById("chkErrUs2"); if (c2) c2.checked = !!m1.manual_fault_us2;
      const cPa = document.getElementById("chkPermA"); if (cPa) cPa.checked = !!m1.perm_a;
      const cPb = document.getElementById("chkPermB"); if (cPb) cPb.checked = !!m1.perm_b;
      const cFc = document.getElementById("chkErrFlowC"); if (cFc) cFc.checked = !!m1.error_flow_c;
      const cSa = document.getElementById("chkSuspectA"); if (cSa) cSa.checked = !!m1.flow_switch_a_suspect;
    }

