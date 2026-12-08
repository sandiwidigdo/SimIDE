import "./05_project_tree_and_node_bundle.js";
import { closeSubAssemblyView, createDefaultSchematic, currentSchematic, ensureSubAssembliesInitializedOnSchematic, getRootMainSchematic, getSubAssemblyMetaForPart, isPartSubAssembly, openSubAssemblyView, simState, simideSet__currentSchematic, updateSubAssemblyBreadcrumbBar, upgradeSchematicWithPowerAndRs485Chain } from "./02_boards_and_subassembly_presets.js";
import { sanitizeTreeDataRemovingWokwi } from "./03b_canvas_part_renderers.js";
import { evaluateCircuitVerification, isSchematicSymbolMode } from "./03e_canvas_erc_crossprobe.js";
import { SimIdeAvr8Engine, renderClusterCards, serializeCleanSchematicObject, syncDiagramJsonTextFromSchematic, updateCodeAndConfigEditors, updateHardwareUI } from "./04_json_sync_and_firmware_sim.js";
import { createNewSchematicPage, getActiveSchemPageId, getPartSchemPageId, getSchemPageObjById, getSchematicPages, getWiringDerivedPartsOnPage, renameSchematicPage, setActiveSchemPageId } from "./02d_schematic_pages_and_part_specs.js";
import { appendSerialLog, getIecDesignatorForPart, showToast } from "./03_canvas_svg_and_wiring.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simide05Shared } from "./05_project_tree_and_node_bundle.js";
import { applyNodeMasterBundleObjectToNode, centerViewportOnSchematic, renderActiveCadLayout } from "./06_cad_paper_layout_and_custom_parts.js";
import { simidePageCheckCounts } from "./03g_schematic_pages_eplan.js";
import { simideRenderSchematicTree } from "./03h_schematic_tree.js";
import { generateSchematicFromActiveIno } from "./03d_canvas_component_popovers.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let BOARD_FQBN_MAP, addOrUpdateNodeInoFile, classifyInoRoleAndBoard, detectInoTargetBoard, ensureNodeInoFiles, getDynamicServerTargets, getDynamicTargetLabelMap, handleRenameSchematicPageFromSidebar, handleSidebarTabClick, handleTreeDeleteIno, handleTreeNodeClick, handleTreeSelectFile, handleTreeSubAssemblyClick, loadNodeIntoWorkspace, renderProjectSchematicSubTab, renderProjectTreeSidebar, saveTreeToLocalStorage, setSimIdeDisplayTheme, setSimIdeSimulationEngine, simide05InitProjectTree, switchPagesSubTab, syncFirmwareSourceDropdownFromTree;
function simideBind__(name, value) {
  switch (name) {
    case "BOARD_FQBN_MAP":
      BOARD_FQBN_MAP = value;
      break;
    case "addOrUpdateNodeInoFile":
      addOrUpdateNodeInoFile = value;
      break;
    case "classifyInoRoleAndBoard":
      classifyInoRoleAndBoard = value;
      break;
    case "detectInoTargetBoard":
      detectInoTargetBoard = value;
      break;
    case "ensureNodeInoFiles":
      ensureNodeInoFiles = value;
      break;
    case "getDynamicServerTargets":
      getDynamicServerTargets = value;
      break;
    case "getDynamicTargetLabelMap":
      getDynamicTargetLabelMap = value;
      break;
    case "handleRenameSchematicPageFromSidebar":
      handleRenameSchematicPageFromSidebar = value;
      break;
    case "handleSidebarTabClick":
      handleSidebarTabClick = value;
      break;
    case "handleTreeDeleteIno":
      handleTreeDeleteIno = value;
      break;
    case "handleTreeNodeClick":
      handleTreeNodeClick = value;
      break;
    case "handleTreeSelectFile":
      handleTreeSelectFile = value;
      break;
    case "handleTreeSubAssemblyClick":
      handleTreeSubAssemblyClick = value;
      break;
    case "loadNodeIntoWorkspace":
      loadNodeIntoWorkspace = value;
      break;
    case "renderProjectSchematicSubTab":
      renderProjectSchematicSubTab = value;
      break;
    case "renderProjectTreeSidebar":
      renderProjectTreeSidebar = value;
      break;
    case "saveTreeToLocalStorage":
      saveTreeToLocalStorage = value;
      break;
    case "setSimIdeDisplayTheme":
      setSimIdeDisplayTheme = value;
      break;
    case "setSimIdeSimulationEngine":
      setSimIdeSimulationEngine = value;
      break;
    case "simide05InitProjectTree":
      simide05InitProjectTree = value;
      break;
    case "switchPagesSubTab":
      switchPagesSubTab = value;
      break;
    case "syncFirmwareSourceDropdownFromTree":
      syncFirmwareSourceDropdownFromTree = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 05b: project tree sidebar, persistent workspace, node loading
// Split from the src/05 DOMContentLoaded handler (P143, MOD-4); src/05 calls it at the original spot. Code is unchanged;
// locals shared with the other parts: simide05.uses(...) / simide05.provide(...) (P144 MOD-6, QA S5.18).
    window.simide05InitProjectTree = function () {
      const simide05 = simide05Shared;
      simide05.uses("05b", ["escH", "escA", "jsArgA", "startPythonDashboardNow", "getServerWs"]);
      const { escH, escA, jsArgA } = simide05;
      function startPythonDashboardNow(...a) { return simide05.startPythonDashboardNow(...a); }
      function getServerWs(...a) { return simide05.getServerWs(...a); }
      // ======================================================================
      // COLLAPSIBLE PROJECT TREE SIDEBAR & PERSISTENT WORKSPACE ENGINE
      // ======================================================================
      const LOCAL_STORAGE_TREE_KEY = "simide_persistent_workspace_tree_v4_3";
      window.LOCAL_STORAGE_TREE_KEY = LOCAL_STORAGE_TREE_KEY;
      window.applySidebarVisibility = applySidebarVisibility;
      window.loadNodeIntoWorkspace = simideBind__("loadNodeIntoWorkspace", loadNodeIntoWorkspace);
      window.renderProjectTreeSidebar = simideBind__("renderProjectTreeSidebar", renderProjectTreeSidebar);
      window.syncPresetSelectDropdownFromTree = syncPresetSelectDropdownFromTree;

      // Universal rule: no built-in preset .ino is ever copied into a node. A node shows only the firmware
      // files it really has (from the bridge / projects/ folder or imported by the user).

      function extractServerTargetsFromPyCode(pyCode) {
        if (!pyCode || typeof pyCode !== "string") return [];
        const tplIdx = pyCode.search(/\b(?:LOGIN_TEMPLATE|OVERVIEW_TEMPLATE|DASHBOARD_TEMPLATE|SETTINGS_TEMPLATE)\s*=\s*'''/);
        const logicCode = tplIdx !== -1 ? pyCode.slice(0, tplIdx) : pyCode;

        const targets = [];
        const seenKeys = new Set();
        const addTarget = (key, label, name = "", type = "") => {
          const k = String(key || "").trim();
          const lbl = String(label || "").trim();
          if (!k || !lbl || seenKeys.has(k)) return;
          if (k === "system" || k.startsWith("_")) return;
          seenKeys.add(k);
          targets.push({
            key: k,
            label: lbl,
            name: String(name || lbl).trim(),
            type: String(type || "").trim()
          });
        };

        // 1. Primary: Parse NODES_CONFIG / NODES / NODE_MAP / TARGET_NODES dictionary blocks in Python server code
        const blockRegex = /((?:@[A-Za-z0-9_.]+[^\n]*\n\s*)+)def\s+([A-Za-z0-9_]+)\s*\([^)]*\)\s*:([\s\S]*?)(?=\n@[A-Za-z0-9_.]|\ndef\s+[A-Za-z0-9_]+\s*\(|\nif\s+__name__|$)/g;
        let blockMatch;
        while ((blockMatch = blockRegex.exec(logicCode)) !== null) {
          const blockBody = blockMatch[1];
          const entryRegex = /['"]([a-zA-Z0-9_\-]+)['"]\s*:\s*\{([^{}]*)\}/g;
          let em;
          while ((em = entryRegex.exec(blockBody)) !== null) {
            const nodeKey = em[1];
            const props = em[2];
            const locM = props.match(/['"](?:location|target|id|code)['"]\s*:\s*['"]([^'"]+)['"]/);
            const nameM = props.match(/['"](?:name|title|label)['"]\s*:\s*['"]([^'"]+)['"]/);
            const typeM = props.match(/['"]type['"]\s*:\s*['"]([^'"]+)['"]/);
            const label = locM ? locM[1] : (nameM ? nameM[1] : nodeKey.toUpperCase());
            const fullName = nameM ? nameM[1] : label;
            addTarget(nodeKey, label, fullName, typeM ? typeM[1] : "");
          }
        }

        // 2. Secondary: Any top-level dict entry with 'location': '...'
        if (targets.length === 0) {
          const anyLocEntryRegex = /['"]([a-zA-Z0-9_\-]+)['"]\s*:\s*\{([^{}]*['"]location['"]\s*:\s*['"][^'"]+['"][^{}]*)\}/g;
          let em;
          while ((em = anyLocEntryRegex.exec(logicCode)) !== null) {
            const nodeKey = em[1];
            const props = em[2];
            if (props.includes("'kat'") || props.includes('"kat"')) continue;
            const locM = props.match(/['"]location['"]\s*:\s*['"]([^'"]+)['"]/);
            const nameM = props.match(/['"](?:name|title|label)['"]\s*:\s*['"]([^'"]+)['"]/);
            const typeM = props.match(/['"]type['"]\s*:\s*['"]([^'"]+)['"]/);
            if (locM) {
              addTarget(nodeKey, locM[1], nameM ? nameM[1] : locM[1], typeM ? typeM[1] : "");
            }
          }
        }

        // 3. Tertiary: Check _ESP_HOSTNAMES if custom script defines hostnames without NODES_CONFIG
        if (targets.length === 0) {
          const hostBlock = logicCode.match(/\b_ESP_HOSTNAMES\s*=\s*\{([\s\S]*?)\n\}/);
          if (hostBlock) {
            const kvRegex = /['"]([a-zA-Z0-9_\-]+)['"]\s*:\s*['"]([^'"]+)['"]/g;
            let hm;
            while ((hm = kvRegex.exec(hostBlock[1])) !== null) {
              addTarget(hm[1], hm[1].toUpperCase(), `${hm[1]} (${hm[2]})`);
            }
          }
        }

        return targets;
      }

      function getDynamicServerTargets() {
        const sw = (typeof getServerWs === "function")
          ? getServerWs()
          : (simState.projectTree && simState.projectTree.server_workspace ? simState.projectTree.server_workspace : null);
        if (!sw || !Array.isArray(sw.files)) return [];
        const pyFiles = sw.files.filter(f => String(f.path || f.name || "").toLowerCase().endsWith(".py"));
        if (pyFiles.length === 0) return [];

        const editorArea = document.getElementById("serverFileEditorArea");
        const orderedPy = [];
        const normMain = String(sw.main_py || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
        const mainPyObj = normMain ? pyFiles.find(f => String(f.path || f.name || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "") === normMain) : null;
        if (mainPyObj) orderedPy.push(mainPyObj);
        pyFiles.forEach(f => {
          if (!orderedPy.includes(f)) orderedPy.push(f);
        });

        for (const pf of orderedPy) {
          let content = pf.content || "";
          const normPf = String(pf.path || pf.name || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
          const normEdit = String(sw.editing_file || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
          if (editorArea && normEdit && normEdit === normPf && document.activeElement === editorArea && editorArea.value) {
            content = editorArea.value;
          }
          const extracted = extractServerTargetsFromPyCode(content);
          if (extracted.length > 0) return extracted;
        }
        return [];
      }
      window.getDynamicServerTargets = simideBind__("getDynamicServerTargets", getDynamicServerTargets);

      function getDynamicTargetLabelMap() {
        const map = {};
        getDynamicServerTargets().forEach(t => {
          map[t.key] = t.label;
        });
        return map;
      }
      window.getDynamicTargetLabelMap = simideBind__("getDynamicTargetLabelMap", getDynamicTargetLabelMap);

      const NODE_TARGET_LABELS = new Proxy({}, {
        get(_target, prop) {
          if (typeof prop !== "string") return undefined;
          const dynMap = getDynamicTargetLabelMap();
          return dynMap[prop];
        }
      });

      const BOARD_FQBN_MAP = {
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
        "board-esp32-h2-devkitm-1": "esp32:esp32:esp32h2",
        "board-xiao-esp32-c3": "esp32:esp32:XIAO_ESP32C3",
        "board-xiao-esp32-s3": "esp32:esp32:XIAO_ESP32S3",
        "simide-pi-pico": "rp2040:rp2040:rpipico",
        "board-pi-pico-w": "rp2040:rp2040:rpipicow",
        "board-stm32-nucleo-c031c6": "STMicroelectronics:stm32:Nucleo_64"
      };
      window.BOARD_FQBN_MAP = simideBind__("BOARD_FQBN_MAP", BOARD_FQBN_MAP);

      function detectInoTargetBoard(filename, code = "", defaultBoardId = "simide-arduino-mega") {
        const lowFn = String(filename || "").toLowerCase();
        const fullCode = String(code || "");
        const noComments = fullCode.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
        const reasons = [];

        // 1. Check ESP32 Family signatures (#include headers, WiFi/WebServer/Preferences/ESPmDNS, esp_ APIs)
        const espHeaders = [];
        const espHeaderRe = /#\s*include\s*[<"](WiFi|esp_wifi|WebServer|HTTPClient|NetworkClientSecure|ESPmDNS|Preferences|esp_now|esp_system|driver\/twai|SPIFFS|LittleFS)\.h[>"]/g;
        let m;
        while ((m = espHeaderRe.exec(noComments)) !== null) {
          if (!espHeaders.includes(`<${m[1]}.h>`)) espHeaders.push(`<${m[1]}.h>`);
        }

        const hasEspKeywords = espHeaders.length > 0 ||
          lowFn.includes("esp32") || lowFn.includes("devkit") ||
          /\b(WiFi\.mode|WiFi\.begin|WebServer\s+|Preferences\s+|ESP\.restart|esp_timer_|temperatureRead\s*\()/i.test(noComments);

        if (hasEspKeywords) {
          if (espHeaders.length > 0) reasons.push(espHeaders.slice(0, 3).join(", "));
          // Distinguish between ESP32-C3, ESP32-S3, ESP32-C6, and Classic ESP32 DevKit V1
          const isC3 = lowFn.includes("c3") ||
            /ESP32[\-_\s]*C3|ESP32C3|CONFIG_IDF_TARGET_ESP32C3|XIAO_ESP32C3/i.test(fullCode) ||
            (/#define\s+MEGA_RX_PIN\s+4\b/.test(noComments) && /#define\s+MEGA_TX_PIN\s+3\b/.test(noComments));
          const isS3 = lowFn.includes("s3") || /ESP32[\-_\s]*S3|ESP32S3|CONFIG_IDF_TARGET_ESP32S3/i.test(fullCode);
          const isC6 = lowFn.includes("c6") || /ESP32[\-_\s]*C6|ESP32C6/i.test(fullCode);

          if (isC3) {
            if (/ESP32[\-_\s]*C3|ESP32C3/i.test(fullCode)) reasons.push("Tag ESP32-C3");
            if (/#define\s+MEGA_RX_PIN\s+4\b/.test(noComments)) reasons.push("UART1 Pins RX=4/TX=3");
            if (/temperatureRead\s*\(/.test(noComments)) reasons.push("temperatureRead()");
            return {
              role: "bridge",
              board_id: "board-esp32-c3-devkitm-1",
              board_name: "ESP32C3 Dev Module (ESP32-C3)",
              chip_label: "ESP32-C3",
              fqbn: BOARD_FQBN_MAP["board-esp32-c3-devkitm-1"],
              confidence: "HIGH",
              reasons
            };
          }
          if (isS3) {
            reasons.push("Tag ESP32-S3");
            return {
              role: "bridge",
              board_id: "board-esp32-s3-devkitc-1",
              board_name: "ESP32S3 Dev Module (ESP32-S3)",
              chip_label: "ESP32-S3",
              fqbn: BOARD_FQBN_MAP["board-esp32-s3-devkitc-1"],
              confidence: "HIGH",
              reasons
            };
          }
          if (isC6) {
            reasons.push("Tag ESP32-C6");
            return {
              role: "bridge",
              board_id: "board-esp32-c6-devkitc-1",
              board_name: "ESP32C6 Dev Module (ESP32-C6)",
              chip_label: "ESP32-C6",
              fqbn: BOARD_FQBN_MAP["board-esp32-c6-devkitc-1"],
              confidence: "HIGH",
              reasons
            };
          }
          if (/Serial2\./.test(noComments)) reasons.push("Hardware Serial2");
          if (lowFn.includes("devkit") || /DevKit/i.test(fullCode)) reasons.push("Tag ESP32 DevKit V1");
          return {
            role: "bridge",
            board_id: "simide-esp32-devkit-v1",
            board_name: "ESP32 Dev Module (DevKit V1)",
            chip_label: "ESP32 DevKit",
            fqbn: BOARD_FQBN_MAP["simide-esp32-devkit-v1"],
            confidence: "HIGH",
            reasons
          };
        }

        // 2. Check AVR / Mega 2560 vs Uno R3 vs Nano vs RP2040 signatures
        if (/#\s*include\s*<avr\/wdt\.h>/.test(noComments)) reasons.push("<avr/wdt.h>");
        const hasMultiUart = /\b(Serial1|Serial2|Serial3)\./.test(noComments);
        if (hasMultiUart) {
          const uarts = [];
          if (/\bSerial1\./.test(noComments)) uarts.push("Serial1");
          if (/\bSerial2\./.test(noComments)) uarts.push("Serial2");
          if (/\bSerial3\./.test(noComments)) uarts.push("Serial3");
          reasons.push(uarts.join("/"));
        }

        // Scan #define PIN_... <number> for Mega-exclusive digital pins (22..53) or analog A8..A15
        const megaPins = [];
        const pinDefRe = /#define\s+([A-Za-z0-9_]*PIN[A-Za-z0-9_]*|PIN_[A-Za-z0-9_]+)\s+(\d+|A\d+)\b/gi;
        while ((m = pinDefRe.exec(noComments)) !== null) {
          const pStr = m[2];
          if (/^\d+$/.test(pStr)) {
            const pNum = parseInt(pStr, 10);
            if (pNum >= 22 && pNum <= 53) megaPins.push(`Pin ${pNum}`);
          } else if (/^A(\d+)$/i.test(pStr)) {
            const aNum = parseInt(pStr.slice(1), 10);
            if (aNum >= 8 && aNum <= 15) megaPins.push(pStr.toUpperCase());
          }
        }
        const hasMegaRegisters = /\b(PORTA|PORTC|PORTG|PORTH|PORTJ|PORTK|PORTL|DDRA|DDRC|DDRL)\b/.test(noComments);
        if (megaPins.length > 0) reasons.push(`Mega Pins (${megaPins.slice(0, 4).join(", ")})`);
        if (hasMegaRegisters) reasons.push("AVR Mega Ports (PORTA..PORTL)");

        if (hasMultiUart || megaPins.length > 0 || hasMegaRegisters || lowFn.includes("mega") || /Mega\s*2560|ATmega2560/i.test(fullCode)) {
          if (reasons.length === 0) reasons.push("Tag Mega 2560");
          return {
            role: "mcu",
            board_id: "simide-arduino-mega",
            board_name: "Arduino Mega 2560 (ATmega2560)",
            chip_label: "Mega 2560",
            fqbn: BOARD_FQBN_MAP["simide-arduino-mega"],
            confidence: "HIGH",
            reasons
          };
        }

        if (lowFn.includes("nano") || /\b(A6|A7)\b/.test(noComments)) {
          reasons.push("Nano Analog A6/A7 / Tag Nano");
          return {
            role: "mcu",
            board_id: "simide-arduino-nano",
            board_name: "Arduino Nano (ATmega328P)",
            chip_label: "Nano",
            fqbn: BOARD_FQBN_MAP["simide-arduino-nano"],
            confidence: "MEDIUM",
            reasons
          };
        }

        if (lowFn.includes("uno") || /Arduino\s+Uno|ATmega328P/i.test(fullCode)) {
          reasons.push("Pins 0..13 / Tag Uno R3");
          return {
            role: "mcu",
            board_id: "simide-arduino-uno",
            board_name: "Arduino Uno R3 (ATmega328P)",
            chip_label: "Uno R3",
            fqbn: BOARD_FQBN_MAP["simide-arduino-uno"],
            confidence: "MEDIUM",
            reasons
          };
        }

        const bId = (defaultBoardId && !defaultBoardId.includes("esp32")) ? defaultBoardId : "simide-arduino-mega";
        const chipLabel = bId.includes("uno") ? "Uno R3" : (bId.includes("nano") ? "Nano" : (bId.includes("pico") ? "Pi Pico" : "Mega 2560"));
        reasons.push("Default Node MCU");
        return {
          role: "mcu",
          board_id: bId,
          board_name: chipLabel === "Mega 2560" ? "Arduino Mega 2560 (ATmega2560)" : chipLabel,
          chip_label: chipLabel,
          fqbn: BOARD_FQBN_MAP[bId] || "arduino:avr:mega",
          confidence: "DEFAULT",
          reasons
        };
      }
      window.detectInoTargetBoard = simideBind__("detectInoTargetBoard", detectInoTargetBoard);

      // P118: ESP32 firmware is a companion ("bridge") only when the node also has a real non-ESP main firmware or the
      // file name says "bridge"; a stand-alone ESP32 project (e.g. ESP32 + BLE dashboard) is the node's main MCU.
      function simideNodeHasRealAvrMain(node, exceptFn) {
        if (!node) return true; // no node context: keep the previous behaviour
        if (node.main_ino_user && node.main_ino_user !== exceptFn) return true; // P119: the user picked another main
        const items = [{ filename: node.ino_file, content: node.ino_content }].concat(Array.isArray(node.ino_files) ? node.ino_files : []);
        return items.some(x => {
          if (!x || !x.filename || x.filename === exceptFn) return false;
          const body = String(x.content || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/\s+/g, "");
          return body.length > 120 && detectInoTargetBoard(x.filename, x.content || "").role !== "bridge";
        });
      }
      function classifyInoRoleAndBoard(filename, code = "", defaultBoardId = "simide-arduino-mega", node = null) {
        const meta = detectInoTargetBoard(filename, code, defaultBoardId);
        if (node && node.main_ino_user && node.main_ino_user === filename) return Object.assign({}, meta, { role: "mcu", reasons: (meta.reasons || []).concat(["🎯 Main (user)"]) });
        if (meta.role === "bridge" && node && !/bridge/i.test(String(filename || "")) && !simideNodeHasRealAvrMain(node, filename)) {
          return Object.assign({}, meta, { role: "mcu", reasons: (meta.reasons || []).concat(["stand-alone ESP32 (no other main MCU firmware)"]) });
        }
        return meta;
      }
      window.classifyInoRoleAndBoard = simideBind__("classifyInoRoleAndBoard", classifyInoRoleAndBoard);

      function getNodeInoFwKey(nodeId, filename) {
        return `nodeino__${nodeId}__${String(filename || "").replace(/[^a-zA-Z0-9_.\-]/g, "_")}`;
      }
      window.getNodeInoFwKey = getNodeInoFwKey;

      function ensureNodeInoFiles(node) {
        if (!node || typeof node !== "object") return [];
        node.deleted_ino_files = Array.isArray(node.deleted_ino_files) ? node.deleted_ino_files : [];
        const deletedSet = new Set(node.deleted_ino_files);

        // No companion / preset firmware is invented here: files loaded from the bridge (node.ino_files,
        // node.ino_file, node.companion_ino_file and their contents) are the only source.

        const map = new Map();
        const upsertItem = (fname, content, preferredRole = "") => {
          const cleanFn = String(fname || "").trim().split(/[\\/]/).pop();
          if (!cleanFn || deletedSet.has(cleanFn)) return;
          const prev = map.get(cleanFn) || {};
          const effContent = content || prev.content || "";
          const meta = classifyInoRoleAndBoard(cleanFn, effContent, node.board_id || "simide-arduino-mega", node);
          // P119: once the user picked a main firmware (🎯 Main) the classifier decides the other roles, not old saved ones
          const role = (node.main_ino_user && cleanFn === node.main_ino_user) ? "mcu" : (preferredRole || (node.main_ino_user ? meta.role : (prev.role || meta.role)));
          map.set(cleanFn, {
            filename: cleanFn,
            role: role,
            board_id: role === "bridge" ? meta.board_id : (prev.board_id || meta.board_id),
            chip_label: role === "bridge" ? meta.chip_label : (prev.chip_label || meta.chip_label),
            content: effContent,
            active: false
          });
        };

        // 1. Existing node.ino_files array
        if (Array.isArray(node.ino_files)) {
          node.ino_files.forEach(item => {
            if (item && item.filename) {
              upsertItem(item.filename, item.content || "", item.role || "");
            }
          });
        }

        // 2. Active Primary MCU ino_file & Companion ESP32 Bridge companion_ino_file
        if (node.ino_file) {
          upsertItem(node.ino_file, node.ino_content || "", "mcu");
        }
        if (node.companion_ino_file) {
          upsertItem(node.companion_ino_file, node.companion_ino_content || "", "bridge");
        }

        const actMcu = String(node.ino_file || "").trim().split(/[\\/]/).pop();
        const actBrg = String(node.companion_ino_file || "").trim().split(/[\\/]/).pop();

        const list = Array.from(map.values()).map(item => {
          item.active = Boolean((actMcu && item.filename === actMcu) || (actBrg && item.filename === actBrg));
          if (item.filename === actMcu && item.content && !node.ino_content) {
            node.ino_content = item.content;
          }
          if (item.filename === actBrg && item.content && !node.companion_ino_content) {
            node.companion_ino_content = item.content;
          }
          return item;
        });

        list.sort((a, b) => {
          if (a.active !== b.active) return a.active ? -1 : 1;
          if (a.role !== b.role) return a.role === "mcu" ? -1 : 1;
          return a.filename.localeCompare(b.filename);
        });

        node.ino_files = list;
        return list;
      }
      window.ensureNodeInoFiles = simideBind__("ensureNodeInoFiles", ensureNodeInoFiles);

      function syncFirmwareSourceDropdownFromTree(preferredFwKey = null) {
        const sel = document.getElementById("codeFileSelect");
        if (!sel) return;
        const prevVal = preferredFwKey || sel.value;
        const nodes = simState.projectTree?.nodes || [];

        // Remove stale nodeino__ and tree_ keys from simState.firmwareFiles before rebuilding
        Object.keys(simState.firmwareFiles || {}).forEach(k => {
          if (k.startsWith("nodeino__") || k.startsWith("tree_")) {
            delete simState.firmwareFiles[k];
          }
        });

        const optgroupsHtml = [];
        const validKeys = [];

        nodes.forEach(n => {
          const inoList = ensureNodeInoFiles(n);
          const tLabel = NODE_TARGET_LABELS[n.target_key] || "";
          const isOnline = ((n.ino_file || "").trim() !== "" || (n.companion_ino_file || "").trim() !== "" || (n.diagram_file || "").trim() !== "");
          const groupLabel = `${isOnline ? "🟢" : "⚪"} Node: ${n.name}${tLabel ? ` (${tLabel})` : ""}`;

          if (inoList.length > 0) {
            const opts = inoList.map(item => {
              const fwKey = getNodeInoFwKey(n.id, item.filename);
              validKeys.push(fwKey);
              const codeStr = item.content || "";
              const lc = codeStr ? codeStr.split("\n").length : 1;
              simState.firmwareFiles[fwKey] = {
                filename: item.filename,
                board_id: item.board_id,
                code: codeStr,
                node_id: n.id,
                role: item.role,
                active: item.active,
                chip_label: item.chip_label
              };
              // Keep internal simulation aliases synchronized with active files
              if (item.active) {
                if ((n.id === "node_mega1" || n.target_key === "mega1") && item.role === "mcu") {
                  simState.firmwareFiles.mega1_ino = { filename: item.filename, board_id: item.board_id, code: codeStr, node_id: n.id, role: "mcu", active: true };
                } else if ((n.id === "node_mega1" || n.target_key === "mega1") && item.role === "bridge") {
                  simState.firmwareFiles.esp32c3_ino = { filename: item.filename, board_id: item.board_id, code: codeStr, node_id: n.id, role: "bridge", active: true };
                } else if ((n.id === "node_mega2" || n.target_key === "mega2") && item.role === "mcu") {
                  simState.firmwareFiles.mega2_ino = { filename: item.filename, board_id: item.board_id, code: codeStr, node_id: n.id, role: "mcu", active: true };
                } else if ((n.id === "node_mega2" || n.target_key === "mega2") && item.role === "bridge") {
                  simState.firmwareFiles.esp32dk_ino = { filename: item.filename, board_id: item.board_id, code: codeStr, node_id: n.id, role: "bridge", active: true };
                }
              }
              const statusTag = item.active ? "🟢 [ACTIVE" : "⚪ [INACTIVE";
              return `<option value="${escA(fwKey)}">${statusTag} • ${escH(item.chip_label)}] ${escH(item.filename)} (${lc.toLocaleString()} lines)</option>`;
            }).join("");
            optgroupsHtml.push(`<optgroup label="${escA(groupLabel)}">${opts}</optgroup>`);
          }
        });

        optgroupsHtml.push(`
          <optgroup label="🛠️ Standalone / Custom Sketch">
            <option value="custom_ino">✨ New Custom Sketch (.ino)</option>
          </optgroup>
        `);
        validKeys.push("custom_ino");

        sel.innerHTML = optgroupsHtml.join("");

        let targetVal = prevVal;
        if (!targetVal || !validKeys.includes(targetVal)) {
          const activeNode = nodes.find(n => n.id === simState.projectTree?.active_node_id) || nodes[0];
          if (activeNode) {
            const inoList = ensureNodeInoFiles(activeNode);
            const primaryIno = inoList.find(x => x.active && x.role === "mcu") || inoList.find(x => x.active) || inoList[0];
            if (primaryIno) {
              targetVal = getNodeInoFwKey(activeNode.id, primaryIno.filename);
            }
          }
        }
        if (targetVal && validKeys.includes(targetVal)) {
          sel.value = targetVal;
        } else if (validKeys.length > 0) {
          sel.value = validKeys[0];
        }
      }
      window.syncFirmwareSourceDropdownFromTree = simideBind__("syncFirmwareSourceDropdownFromTree", syncFirmwareSourceDropdownFromTree);

      function getDefaultProjectTreeState() {
        const m1DefaultLayouts = [
          {
            id: "layout_1",
            name: "Layout 1 (Main A3)",
            paperSize: "A3",
            orientation: "landscape",
            plotStyle: "blueprint",
            showTitleBlock: true,
            drawingTitle: "MEGA 1 GROUND TANK — MAIN CONTROLLER SCHEMATIC",
            viewports: [
              { id: "vp_main_1", title: "VP-1: Main Assembly Schematic (diagram.json)", sourceKey: "active:main", x: 18, y: 18, w: 1330, h: 810, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true }
            ]
          },
          {
            id: "layout_2",
            name: "Layout 2 (All Sheets A2)",
            paperSize: "A2",
            orientation: "landscape",
            plotStyle: "blueprint",
            showTitleBlock: true,
            drawingTitle: "MEGA 1 COMPLETE HIERARCHY (MAIN + SUB-ASSEMBLIES)",
            viewports: [
              { id: "vp_q1", title: "VP-1: Main Assembly (diagram.json)", sourceKey: "active:main", x: 18, y: 18, w: 800, h: 545, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true },
              { id: "vp_q2", title: "VP-2: Operator Station (sub_operator_panel.json)", sourceKey: "active:sub:btn_panel", x: 834, y: 18, w: 795, h: 545, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true },
              { id: "vp_q3", title: "VP-3: MCC Pump Contactors (sub_relay_pumps.json)", sourceKey: "active:sub:relay_pumps", x: 18, y: 578, w: 800, h: 550, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true },
              { id: "vp_q4", title: "VP-4: 3x Failover Matrix (sub_relay_failover.json)", sourceKey: "active:sub:relay_failover", x: 834, y: 578, w: 795, h: 415, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true }
            ]
          },
          {
            id: "layout_3",
            name: "Layout 3 (White Print A3)",
            paperSize: "A3",
            orientation: "landscape",
            plotStyle: "white",
            showTitleBlock: true,
            drawingTitle: "MEGA 1 ISO CLEAN PRINT SCHEMATIC SHEET",
            viewports: [
              { id: "vp_w1", title: "VP-1: Main Schematic Print View", sourceKey: "active:main", x: 18, y: 18, w: 660, h: 810, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: false },
              { id: "vp_w2", title: "VP-2: Operator Station Internal Wiring", sourceKey: "active:sub:btn_panel", x: 692, y: 18, w: 655, h: 810, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: false }
            ]
          }
        ];
        const m2DefaultLayouts = [
          {
            id: "layout_m2_1",
            name: "Layout 1 (Mega2 Main A3)",
            paperSize: "A3",
            orientation: "landscape",
            plotStyle: "blueprint",
            showTitleBlock: true,
            drawingTitle: "MEGA 2 ROOF TANK L5 — MAIN CONTROLLER SCHEMATIC",
            viewports: [
              { id: "vp_m2_main", title: "VP-1: Mega 2 Main Assembly (diagram.json)", sourceKey: "active:main", x: 18, y: 18, w: 1330, h: 810, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true }
            ]
          },
          {
            id: "layout_m2_2",
            name: "Layout 2 (Mega2 All Sheets A2)",
            paperSize: "A2",
            orientation: "landscape",
            plotStyle: "blueprint",
            showTitleBlock: true,
            drawingTitle: "MEGA 2 COMPLETE HIERARCHY (MAIN + ANNUNCIATOR + SUBS)",
            viewports: [
              { id: "vp_m2_q1", title: "VP-1: Mega 2 Main Assembly", sourceKey: "active:main", x: 18, y: 18, w: 800, h: 545, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true },
              { id: "vp_m2_q2", title: "VP-2: Operator Station", sourceKey: "active:sub:btn_panel", x: 834, y: 18, w: 795, h: 545, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true },
              { id: "vp_m2_q3", title: "VP-3: ULN2003 15-Lamp Annunciator Bank", sourceKey: "active:sub:uln_bank", x: 18, y: 578, w: 800, h: 550, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true },
              { id: "vp_m2_q4", title: "VP-4: UART Logic Level Shifter", sourceKey: "active:sub:lvl1", x: 834, y: 578, w: 795, h: 415, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: true }
            ]
          }
        ];
        const m1Raw = createDefaultSchematic("mega1");
        m1Raw.layouts = m1DefaultLayouts;
        m1Raw.active_layout_id = "layout_1";
        const m2Raw = createDefaultSchematic("mega2");
        m2Raw.layouts = m2DefaultLayouts;
        m2Raw.active_layout_id = "layout_m2_1";
        const m1Obj = serializeCleanSchematicObject(m1Raw, true);
        const m2Obj = serializeCleanSchematicObject(m2Raw, true);
        const m1Diag = JSON.stringify(m1Obj, null, 2);
        const m2Diag = JSON.stringify(m2Obj, null, 2);
        const m1SubFiles = {};
        (m1Obj.parts || []).filter(p => p.sub_file && p.sub_schematic).forEach(p => {
          m1SubFiles[p.sub_file] = JSON.stringify(p.sub_schematic, null, 2);
        });
        const m2SubFiles = {};
        (m2Obj.parts || []).filter(p => p.sub_file && p.sub_schematic).forEach(p => {
          m2SubFiles[p.sub_file] = JSON.stringify(p.sub_schematic, null, 2);
        });
        const m1Pio = `[env:megaatmega2560]\nplatform = atmelavr\nboard = megaatmega2560\nframework = arduino\nmonitor_speed = 115200\nlib_deps =\n  olikraus/U8g2@^2.35.9\n  adafruit/RTClib@^2.1.3`;
        const m1Toml = `[simide]\nversion = 1\nfirmware = '.pio/build/megaatmega2560/firmware.hex'\nelf = '.pio/build/megaatmega2560/firmware.elf'\nrfc2217ServerPort = 4001\n\n[[net.forward]]\nfrom = "localhost:18081"\nto = "target:80"`;
        const m2Toml = `[simide]\nversion = 1\nfirmware = '.pio/build/megaatmega2560/firmware.hex'\nelf = '.pio/build/megaatmega2560/firmware.elf'\nrfc2217ServerPort = 4002\n\n[[net.forward]]\nfrom = "localhost:18082"\nto = "target:80"`;
        return {
          sidebar_open: true,
          active_node_id: "node_mega1",
          dashboard_py_name: "",
          config_json_name: "",
          nodes: [
            {
              id: "node_mega1",
              name: "mega1_groundtank_v22_8",
              folder: "mega1_groundtank_v22_8",
              target_key: "mega1",
              board_id: "simide-arduino-mega",
              expanded: true,
              ino_file: "",
              companion_ino_file: "",
              diagram_file: "diagram.json",
              pio_file: "platformio.ini",
              toml_file: "simide.toml",
              ino_content: "",
              companion_ino_content: "",
              diagram_content: m1Diag,
              sub_assemblies: m1Obj.sub_assemblies || [],
              sub_files_content: m1SubFiles,
              layouts_file: "layouts.json",
              master_bundle_file: "node_project.simide.json",
              active_layout_id: "layout_1",
              layouts: m1DefaultLayouts,
              pio_content: m1Pio,
              toml_content: m1Toml
            },
            {
              id: "node_mega2",
              name: "mega2_toren_lantai5_v26",
              folder: "mega2_toren_lantai5_v26",
              target_key: "mega2",
              board_id: "simide-arduino-mega",
              expanded: true,
              ino_file: "",
              companion_ino_file: "",
              diagram_file: "diagram.json",
              pio_file: "platformio.ini",
              toml_file: "simide.toml",
              ino_content: "",
              companion_ino_content: "",
              diagram_content: m2Diag,
              sub_assemblies: m2Obj.sub_assemblies || [],
              sub_files_content: m2SubFiles,
              layouts_file: "layouts.json",
              master_bundle_file: "node_project.simide.json",
              active_layout_id: "layout_m2_1",
              layouts: m2DefaultLayouts,
              pio_content: m1Pio,
              toml_content: m2Toml
            }
          ]
        };
      }

      simState.projectTree = getDefaultProjectTreeState();

      function saveTreeToLocalStorage() {
        try {
          localStorage.setItem(LOCAL_STORAGE_TREE_KEY, JSON.stringify(simState.projectTree));
        } catch (e) {}
      }
      window.saveTreeToLocalStorage = simideBind__("saveTreeToLocalStorage", saveTreeToLocalStorage);

      async function persistNodeStateToBackend(nodeObj, extraFields = {}) {
        saveTreeToLocalStorage();
        try {
          const body = Object.assign({
            sidebar_open: simState.projectTree.sidebar_open,
            active_node_id: simState.projectTree.active_node_id
          }, extraFields);
          if (nodeObj) {
            body.node_id = nodeObj.id;
            body.expanded = nodeObj.expanded;
            body.board_id = nodeObj.board_id;
            body.target_key = nodeObj.target_key;
          }
          await fetch(`${simState.bridgeUrl}/sim/tree/save_state`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });
        } catch (e) {}
      }

      simState.activeSidebarTab = simState.projectTree.active_sidebar_tab || "project";

      function applySidebarVisibility() {
      window.applySidebarVisibility = applySidebarVisibility;
        const panelBody = document.getElementById("sidebarPanelBody");
        const railArrow = document.getElementById("lblSidebarRailArrow");
        const activeTab = simState.activeSidebarTab || "project";
        const isOpen = (simState.projectTree.sidebar_open !== false);

        if (panelBody) {
          if (isOpen) {
            panelBody.classList.remove("hidden");
            panelBody.classList.add("flex");
          } else {
            panelBody.classList.add("hidden");
            panelBody.classList.remove("flex");
          }
        }
        if (railArrow) {
          railArrow.textContent = isOpen ? "«" : "»";
        }

        // Toggle active tab contents inside #sidebarPanelBody
        ["project", "pages", "draw", "layout", "verify", "adjust"].forEach(tabKey => {
          const contentEl = document.getElementById(`sideTabContent-${tabKey}`);
          if (contentEl) {
            if (tabKey === activeTab) {
              contentEl.classList.remove("hidden");
              contentEl.classList.add("flex");
            } else {
              contentEl.classList.add("hidden");
              contentEl.classList.remove("flex");
            }
          }
        });

        // Update top horizontal buttons inside #sidebarPanelBody (Single-Row Segmented Bar)
        const topTabLabels = { project: "Project", pages: "Pages", draw: "Draw", layout: "Layout", verify: "Verify", adjust: "Adjust" };
        document.querySelectorAll("[data-sidetab-top]").forEach(btn => {
          const t = btn.getAttribute("data-sidetab-top");
          if (topTabLabels[t] && btn.textContent.trim() !== topTabLabels[t]) {
            btn.textContent = topTabLabels[t];
          }
          btn.style.whiteSpace = "nowrap";
          const parentRow = btn.parentElement;
          if (parentRow && parentRow.parentElement && parentRow.classList.contains("flex-wrap")) {
            const outerBar = parentRow.parentElement;
            const collapseBtn = document.getElementById("btnCollapseSidebarInner");
            parentRow.style.display = "grid";
            parentRow.style.gridTemplateColumns = "repeat(5, minmax(0, 1fr))";
            parentRow.style.gap = "3px";
            parentRow.style.flex = "1";
            parentRow.classList.remove("flex-wrap");
            if (outerBar) {
              outerBar.style.display = "flex";
              outerBar.style.alignItems = "center";
              outerBar.style.gap = "4px";
            }
            if (collapseBtn) collapseBtn.style.flexShrink = "0";
          }
          if (t === activeTab) {
            btn.className = "px-1.5 py-1 rounded text-[10px] font-bold transition text-center truncate bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 cursor-pointer";
          } else {
            btn.className = "px-1.5 py-1 rounded text-[10px] font-bold transition text-center truncate text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent cursor-pointer";
          }
        });

        // Update docked vertical side-tabs (always visible even when sidebar is collapsed!)
        document.querySelectorAll("[data-sidetab-v]").forEach(btn => {
          const t = btn.getAttribute("data-sidetab-v");
          if (isOpen && t === activeTab) {
            btn.className = "sidebar-vtab sidebar-vtab-active";
          } else {
            btn.className = "sidebar-vtab sidebar-vtab-inactive";
          }
        });
      }

      window.handleSidebarTabClick = simideBind__("handleSidebarTabClick", function(tabName, fromVerticalRail = false) {
        const wasOpen = (simState.projectTree.sidebar_open !== false);
        const currentTab = simState.activeSidebarTab || "project";
        if (!wasOpen) {
          // Sidebar sedang collapsed -> klik tab vertikal langsung membuka kembali sidebar pada tab tersebut!
          simState.projectTree.sidebar_open = true;
          simState.activeSidebarTab = tabName;
        } else if (fromVerticalRail && currentTab === tabName) {
          // Klik pada tab vertikal yang sedang aktif -> collapse panel namun tetap tampilkan tab vertikal!
          simState.projectTree.sidebar_open = false;
        } else {
          simState.activeSidebarTab = tabName;
        }
        simState.projectTree.active_sidebar_tab = simState.activeSidebarTab;
        applySidebarVisibility();
        if (simState.activeSidebarTab === "layout" && typeof renderActiveCadLayout === "function") {
          renderActiveCadLayout();
        }
        if (simState.activeSidebarTab === "pages" && typeof renderProjectSchematicSubTab === "function") {
          renderProjectSchematicSubTab();
        }
        persistNodeStateToBackend(null, { active_sidebar_tab: simState.activeSidebarTab });
      });

      window.toggleSidebarCollapse = function() {
        simState.projectTree.sidebar_open = !(simState.projectTree.sidebar_open !== false);
        applySidebarVisibility();
        persistNodeStateToBackend(null);
      };

      // Canvas Breadcrumb Node Dropdown Change Handler
      window.handleCrumbNodeSelectChange = function(nodeId) {
        if (!nodeId) return;
        if (simState.activeSubAssemblyId && typeof closeSubAssemblyView === "function") {
          closeSubAssemblyView();
        }
        loadNodeIntoWorkspace(nodeId, true);
        const node = (simState.projectTree?.nodes || []).find(n => n.id === nodeId);
        if (node) {
          showToast(`📐 Switched Canvas to Node: ${node.name}`, "info");
        }
      };

      // Display Theme Engine ("multicolor" | "dark" | "light") with Persistent Storage
      const DISPLAY_THEME_STORAGE_KEY = "simide_display_theme_v1";
      const THEME_LABELS = {
        multicolor: "Classic CAD",
        dark: "Dark (CAD Pro)",
        light: "Light (CAD Pro)"
      };

      window.setSimIdeDisplayTheme = simideBind__("setSimIdeDisplayTheme", function(themeKey, persist = true) {
        const normTheme = (themeKey === "dark" || themeKey === "light") ? themeKey : "multicolor";
        simState.displayTheme = normTheme;
        if (simState.projectTree) {
          simState.projectTree.display_theme = normTheme;
        }
        document.documentElement.setAttribute("data-theme", normTheme);

        const badge = document.getElementById("lblActiveDisplayThemeBadge");
        if (badge) {
          badge.textContent = THEME_LABELS[normTheme] || "Classic CAD";
        }

        const btnMap = {
          multicolor: document.getElementById("btnThemeMultiColor"),
          dark: document.getElementById("btnThemeDark"),
          light: document.getElementById("btnThemeLight")
        };
        Object.entries(btnMap).forEach(([k, btn]) => {
          if (!btn) return;
          if (k === normTheme) {
            btn.className = "px-2 py-1.5 rounded-lg text-[10px] font-bold border transition flex flex-col items-center gap-0.5 cursor-pointer bg-cyan-500/20 text-cyan-300 border-cyan-500/60 shadow-sm";
          } else {
            btn.className = "px-2 py-1.5 rounded-lg text-[10px] font-bold border transition flex flex-col items-center gap-0.5 cursor-pointer bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700";
          }
        });

        try {
          localStorage.setItem(DISPLAY_THEME_STORAGE_KEY, normTheme);
        } catch (e) {}

        if (persist) {
          saveTreeToLocalStorage();
          persistNodeStateToBackend(null, { display_theme: normTheme });
          showToast(`🖥️ Display Theme set to "${THEME_LABELS[normTheme]}"`, "success");
        }
      });

      // Sync initial theme button states from documentElement attribute or localStorage
      (function initDisplayThemeControls() {
        let initialTheme = document.documentElement.getAttribute("data-theme") || "";
        try {
          if (!initialTheme) initialTheme = localStorage.getItem(DISPLAY_THEME_STORAGE_KEY) || "multicolor";
        } catch (e) {}
        setSimIdeDisplayTheme(initialTheme, false);
      })();

      // Simulation Engine Selector ("behavioral_js" | "avr8js") with Persistent Storage
      const SIM_ENGINE_STORAGE_KEY = "simide_sim_engine_v1";
      const SIM_ENGINE_LABELS = { // P136: keys kept for saved projects; meaning = how AVR firmware runs on ▶ Start
        behavioral_js: "Firmware twin",
        avr8js: "AVR emulator"
      };

      window.setSimIdeSimulationEngine = simideBind__("setSimIdeSimulationEngine", function(engineKey, persist = true) {
        const normEngine = (engineKey === "avr8js") ? "avr8js" : "behavioral_js";
        simState.simEngine = normEngine;
        if (simState.projectTree) {
          simState.projectTree.sim_engine = normEngine;
        }
        document.documentElement.setAttribute("data-sim-engine", normEngine);

        const badge = document.getElementById("lblActiveSimEngineBadge");
        if (badge) {
          badge.textContent = SIM_ENGINE_LABELS[normEngine] || "Behavioral JS";
        }

        const btnMap = {
          behavioral_js: document.getElementById("btnSimEngineBehavioral"),
          avr8js: document.getElementById("btnSimEngineAvr8js")
        };
        Object.entries(btnMap).forEach(([k, btn]) => {
          if (!btn) return;
          if (k === normEngine) {
            btn.className = "px-2 py-1.5 rounded-lg text-[10px] font-bold border transition flex flex-col items-center gap-0.5 cursor-pointer bg-cyan-500/20 text-cyan-300 border-cyan-500/60 shadow-sm";
          } else {
            btn.className = "px-2 py-1.5 rounded-lg text-[10px] font-bold border transition flex flex-col items-center gap-0.5 cursor-pointer bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700";
          }
        });

        if (SimIdeAvr8Engine && typeof SimIdeAvr8Engine.updateAvr8TelemetryUi === "function") {
          SimIdeAvr8Engine.updateAvr8TelemetryUi();
        }

        try {
          localStorage.setItem(SIM_ENGINE_STORAGE_KEY, normEngine);
        } catch (e) {}

        if (persist) {
          saveTreeToLocalStorage();
          persistNodeStateToBackend(null, { sim_engine: normEngine });
          appendSerialLog(
            "SIM_ENGINE",
            normEngine === "avr8js"
              ? "Switched MCU Execution Core -> Emulator avr8js (Cycle-Accurate 8-bit AVR CPU & GPIO Port Registers)"
              : "Switched MCU Execution Core -> Behavioral C++ Parser in JavaScript",
            normEngine === "avr8js" ? "text-amber-300" : "text-cyan-300"
          );
          showToast(`⚙️ Simulation Engine set to "${SIM_ENGINE_LABELS[normEngine]}"`, "success");
        }
      });

      window.compileAndLoadAvr8Hex = async function() {
        showToast("⏳ Compiling active .ino to Intel .hex via Arduino CLI...", "info");
        const rep = await window.verifyActiveInoCode({ silentSuccessToast: true });
        if (rep && rep.status === "success") {
          if (rep.hex_content && SimIdeAvr8Engine) {
            showToast(`✅ Loaded ${rep.hex_filename || "firmware.hex"} (${rep.hex_records_count || 0} records) into avr8js!`, "success");
          } else if (SimIdeAvr8Engine) {
            SimIdeAvr8Engine.buildSynthesizedAvr8Program();
            SimIdeAvr8Engine.updateAvr8TelemetryUi();
            showToast("✅ AVR8 synthesized .hex image ready in avr8js Flash!", "success");
          }
        }
      };

      document.getElementById("inputLoadAvrHexFile")?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const hexText = await f.text();
        if (SimIdeAvr8Engine && SimIdeAvr8Engine.loadHexFirmware(hexText, f.name, "Manual Upload")) {
          setSimIdeSimulationEngine("avr8js", true);
          appendSerialLog("AVR8JS", `Loaded external Intel HEX file '${f.name}' into ATmega2560 Flash.`, "text-emerald-300");
          showToast(`✅ Loaded ${f.name} into Emulator avr8js!`, "success");
        } else {
          showToast(`File ${f.name} is not a valid Intel HEX (.hex) image.`, "error");
        }
        e.target.value = "";
      });

      (function initSimEngineControls() {
        let initialEngine = "";
        try {
          initialEngine = localStorage.getItem(SIM_ENGINE_STORAGE_KEY) || "";
        } catch (e) {}
        if (!initialEngine && simState.projectTree && simState.projectTree.sim_engine) {
          initialEngine = simState.projectTree.sim_engine;
        }
        setSimIdeSimulationEngine(initialEngine || "behavioral_js", false);
      })();

      function syncPresetSelectDropdownFromTree() {
      window.syncPresetSelectDropdownFromTree = syncPresetSelectDropdownFromTree;
        const sel = document.getElementById("presetSelect");
        if (!sel) return;
        const nodes = simState.projectTree.nodes || [];
        sel.innerHTML = nodes.map(n => {
          const isOnline = ((n.ino_file || "").trim() !== "" || (n.diagram_file || "").trim() !== "");
          const tLbl = NODE_TARGET_LABELS[n.target_key] || "";
          return `<option value="${escA(n.id)}">${isOnline ? '🟢' : '⚪'} ${escH(n.name)}${tLbl ? ` (${escH(tLbl)})` : ''}</option>`;
        }).join("") + `<option value="cluster">🏭 View 7-Node Cluster (Node Preview)</option>`;
        if (simState.projectTree.active_node_id && nodes.some(n => n.id === simState.projectTree.active_node_id)) {
          sel.value = simState.projectTree.active_node_id;
        }
        if (typeof updateSubAssemblyBreadcrumbBar === "function") updateSubAssemblyBreadcrumbBar();
      }

      function loadNodeIntoWorkspace(nodeId, saveSelection = true) {
      window.loadNodeIntoWorkspace = simideBind__("loadNodeIntoWorkspace", loadNodeIntoWorkspace);
        const nodes = simState.projectTree.nodes || [];
        const node = nodes.find(n => n.id === nodeId) || nodes[0];
        if (!node) {
          simideSet__currentSchematic(createDefaultSchematic("blank"));
          renderSchematicCanvas();
          evaluateCircuitVerification();
          return;
        }

        simState.projectTree.active_node_id = node.id;
        simState.activePreset = node.target_key === "mega2" ? "mega2" : "mega1";
        simState.activeBoardId = node.board_id || "simide-arduino-mega";
        simState.activeSubAssemblyId = null;

        const bSel = document.getElementById("boardSelect");
        if (bSel) bSel.value = simState.activeBoardId;

        // 1. Load diagram.json into Canvas (or Blank Canvas if node has no diagram_file!)
        if ((node.diagram_file || "").trim() !== "" && (node.diagram_content || "").trim() !== "") {
          try {
            let parsed = JSON.parse(String(node.diagram_content).replace(/"wokwi-([a-z0-9-]+)"/gi, '"simide-$1"'));
            if (parsed && Array.isArray(parsed.parts)) {
              if (node.id === "node_mega1" && simState.activePreset === "mega1" && typeof upgradeSchematicWithPowerAndRs485Chain === "function") {
                parsed = upgradeSchematicWithPowerAndRs485Chain(parsed, "mega1");
                node.diagram_content = JSON.stringify(parsed, null, 2);
              }
              if (node.sub_files_content && typeof node.sub_files_content === "object") {
                parsed.parts.forEach(p => {
                  const meta = getSubAssemblyMetaForPart(p);
                  const fn = p.sub_file || (meta ? meta.filename : null);
                  if (fn && node.sub_files_content[fn]) {
                    try {
                      const childParsed = JSON.parse(node.sub_files_content[fn]);
                      if (childParsed && Array.isArray(childParsed.parts)) {
                        p.sub_file = fn;
                        p.sub_schematic = childParsed;
                      }
                    } catch (e) {}
                  }
                });
              }
              // diagram.json schema v2 (Request 35): pages are sheets; Paper Layouts are converted into pages once.
              // Layouts kept only in the browser (never saved into diagram.json) are converted too.
              if (typeof window.simideMigrateDiagram === "function") {
                if (!(Number(parsed.schema_version) >= 2) && !Array.isArray(parsed.layouts) && Array.isArray(node.layouts) && node.layouts.length) {
                  parsed.layouts = JSON.parse(JSON.stringify(node.layouts));
                }
                const mig = window.simideMigrateDiagram(parsed);
                simState.readOnlyNodes = simState.readOnlyNodes || {};
                if (mig.readOnly) {
                  simState.readOnlyNodes[node.id] = mig.from;
                  showToast(`'${node.name}' was saved by a newer SimIDE (diagram schema ${mig.from}). It is open READ-ONLY: changes will not be saved.`, "warning");
                } else delete simState.readOnlyNodes[node.id];
                if (mig.changed) {
                  parsed = mig.diagram;
                  node.diagram_content = JSON.stringify(parsed, null, 2);
                  if (mig.notes.length) showToast(`Converted ${mig.notes.length} Paper Layout(s) of '${node.name}' into pages (sheets with viewports).`, "info");
                }
              }
              const KNOWN_ROOT = ["version", "author", "editor", "sub_id", "sub_file", "schemPages", "activeSchemPageId", "layouts", "active_layout_id",
                "layouts_file", "node_manifest", "sub_assemblies", "parts", "connections", "schema_version", "rev", "pageFrame", "namedViews", "legacy_layouts", "nets"];
              const extraRoot = {};
              Object.keys(parsed).forEach(k => { if (KNOWN_ROOT.indexOf(k) === -1 && k.indexOf("__") !== 0) extraRoot[k] = parsed[k]; });
              // rev of the file on disk, kept OUTSIDE the schematic so undo / redo snapshots can never roll it back
              simState.diagramRevs = simState.diagramRevs || {};
              simState.diagramRevs[node.id] = Number(parsed.rev) || 0;
              node.layouts = [];
              node.active_layout_id = null;
              simState.projectTree.layouts = node.layouts;
              simState.projectTree.active_layout_id = null;
              simideSet__currentSchematic(ensureSubAssembliesInitializedOnSchematic(parsed, simState.activePreset));
              Object.defineProperty(currentSchematic, "__extraRoot", { value: extraRoot, enumerable: false, configurable: true, writable: true });
              delete currentSchematic.layouts;
              simState.mainSchematicRef = currentSchematic;
              simState.snapshotBaseline = JSON.parse(JSON.stringify(currentSchematic));
            } else {
              simideSet__currentSchematic(createDefaultSchematic("blank"));
              simState.mainSchematicRef = currentSchematic;
            }
          } catch (e) {
            simideSet__currentSchematic(createDefaultSchematic("blank"));
            simState.mainSchematicRef = currentSchematic;
          }
        } else {
          simideSet__currentSchematic(createDefaultSchematic("blank"));
          simState.mainSchematicRef = currentSchematic;
          simState.snapshotBaseline = createDefaultSchematic("blank");
        }

        // 2. Synchronize all node .ino files (Mega + ESP32 Bridge + Inactive) & update Node-Grouped Firmware Source Dropdown
        const nodeInoList = ensureNodeInoFiles(node);
        const primaryIno = nodeInoList.find(x => x.active && x.role === "mcu") || nodeInoList.find(x => x.active) || nodeInoList[0];
        const preferredFwKey = primaryIno ? getNodeInoFwKey(node.id, primaryIno.filename) : null;
        syncFirmwareSourceDropdownFromTree(preferredFwKey);

        const stageTitle = document.getElementById("stageTitle");
        if (stageTitle) {
          const hasFiles = (node.ino_file || node.diagram_file);
          stageTitle.textContent = hasFiles
            ? `Node: ${node.name} (${node.ino_file || 'No .ino'} • ${node.diagram_file || 'No diagram.json'})`
            : `Node: ${node.name} (Blank Canvas — Assign Files in Project Explorer)`;
        }

        updateCodeAndConfigEditors();
        if (node.pio_content && document.getElementById("pioIniArea")) {
          document.getElementById("pioIniArea").value = node.pio_content;
        }
        if (node.toml_content && document.getElementById("wokwiTomlArea")) {
          document.getElementById("wokwiTomlArea").value = node.toml_content;
        }

        syncDiagramJsonTextFromSchematic();
        evaluateCircuitVerification();
        renderSchematicCanvas();
        if (typeof centerViewportOnSchematic === "function") {
          setTimeout(() => centerViewportOnSchematic(false), 20);
        }
        updateHardwareUI();
        renderClusterCards();
        if (typeof renderBottomFloatingLayoutTabs === "function") renderBottomFloatingLayoutTabs();
        if (simState.canvasSpaceMode === "paper" && typeof renderActiveCadLayout === "function") {
          renderActiveCadLayout();
        }
        renderProjectTreeSidebar();
        syncPresetSelectDropdownFromTree();

        if (saveSelection) {
          persistNodeStateToBackend(node);
        }
      }

      window.switchPagesSubTab = simideBind__("switchPagesSubTab", function(subTab = "tree") {
        const nextTab = (subTab === "navigator") ? "navigator" : "tree";
        simState.activePagesSubTab = nextTab;
        const paneTree = document.getElementById("pagesSubTabPane-tree");
        const paneNav = document.getElementById("pagesSubTabPane-navigator");
        const btnTree = document.getElementById("btnPagesSubTabTree");
        const btnNav = document.getElementById("btnPagesSubTabNavigator");
        if (paneTree && paneNav) {
          if (nextTab === "navigator") {
            paneTree.classList.add("hidden");
            paneTree.classList.remove("flex");
            paneNav.classList.remove("hidden");
            paneNav.classList.add("flex");
          } else {
            paneNav.classList.add("hidden");
            paneNav.classList.remove("flex");
            paneTree.classList.remove("hidden");
            paneTree.classList.add("flex");
          }
        }
        if (btnTree && btnNav) {
          btnTree.className = nextTab === "tree"
            ? "px-2 py-1 rounded-md bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 font-bold cursor-pointer transition flex items-center justify-center gap-1"
            : "px-2 py-1 rounded-md bg-transparent hover:bg-slate-900 text-slate-300 border border-transparent font-semibold cursor-pointer transition flex items-center justify-center gap-1";
          btnNav.className = nextTab === "navigator"
            ? "px-2 py-1 rounded-md bg-amber-500/25 text-amber-200 border border-amber-400/60 font-bold cursor-pointer transition flex items-center justify-center gap-1"
            : "px-2 py-1 rounded-md bg-transparent hover:bg-slate-900 text-slate-300 border border-transparent font-semibold cursor-pointer transition flex items-center justify-center gap-1";
        }
        if (typeof renderProjectSchematicSubTab === "function") {
          renderProjectSchematicSubTab();
        }
        return nextTab;
      });

      window.switchProjectSubTab = function(subTab = "nodes") {
        // Backward-compatible wrapper: "schematic"/"pages" now opens the dedicated Pages sidebar tab.
        const nextTab = (subTab === "schematic" || subTab === "pages") ? "schematic" : "nodes";
        simState.activeProjectSubTab = nextTab;
        if (nextTab === "schematic") {
          if (typeof handleSidebarTabClick === "function") handleSidebarTabClick("pages", false);
          if (typeof switchPagesSubTab === "function") switchPagesSubTab(simState.activePagesSubTab || "tree");
        } else {
          if (typeof handleSidebarTabClick === "function") handleSidebarTabClick("project", false);
        }
        if (typeof renderProjectSchematicSubTab === "function") {
          renderProjectSchematicSubTab();
        }
        return nextTab;
      };

      window.handleAddSchematicPageFromSidebar = function() {
        const pages = (typeof getSchematicPages === "function") ? getSchematicPages(currentSchematic) : [];
        const nextNum = pages.length + 1;
        const inp = document.getElementById("inpSidebarNewSchemPageTitle");
        let titleVal = inp && inp.value.trim() ? inp.value.trim() : `Page ${nextNum} — Sub-Circuit`;
        const created = createNewSchematicPage(titleVal, currentSchematic);
        setActiveSchemPageId(created.id, currentSchematic, true);
        if (typeof showToast === "function") {
          showToast(`📄 Added "${created.title}" (P.${created.num})`, "success");
        }
        return created;
      };

      window.handleRenameSchematicPageFromSidebar = simideBind__("handleRenameSchematicPageFromSidebar", function(pageId) {
        const pg = (typeof getSchemPageObjById === "function") ? getSchemPageObjById(pageId, currentSchematic) : null;
        if (!pg) return;
        let nextTitle = pg.title;
        if (typeof window.prompt === "function") {
          try {
            const pVal = window.prompt(`Rename page P.${pg.num}:`, pg.title);
            if (pVal !== null && String(pVal).trim()) nextTitle = String(pVal).trim();
          } catch (e) {}
        }
        renameSchematicPage(pageId, nextTitle, currentSchematic);
      });

      window.renderProjectSchematicSubTab = simideBind__("renderProjectSchematicSubTab", function() {
        const badge = document.getElementById("badgeProjSubTabSchemCount");
        const pages = (typeof getSchematicPages === "function") ? getSchematicPages(currentSchematic) : [{ id: "page_1", num: 1, title: "Page 1 — Main Circuit" }];
        if (badge) badge.textContent = `${pages.length}P`;
        const pane = document.getElementById("projSubTabPane-schematic");
        if (!pane) return;
        const actPageId = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(currentSchematic) : "page_1";
        const isSchemNow = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
        const parts = currentSchematic?.parts || [];
        const conns = currentSchematic?.connections || [];
        const nextNum = pages.length + 1;
        // Page navigator extras (src/03g): Check run messages per page, page frame toggle
        const checkCounts = (typeof simidePageCheckCounts === "function") ? simidePageCheckCounts(currentSchematic) : {};
        const navBtn = "px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[9px] cursor-pointer";

        pane.innerHTML = `
          <div class="bg-slate-950/95 border border-amber-500/40 rounded-lg p-2.5 space-y-2 text-[10px] mono">
            <div class="flex items-center justify-between gap-1.5">
              <div>
                <div class="font-bold text-amber-300 text-[11px]">⚡ Multi-Page Schematic (IEC) — current canvas</div>
                <div class="text-[9px] text-slate-400">100% Synced with Physical Wiring View</div>
              </div>
              <span class="px-1.5 py-0.5 rounded text-[9px] font-bold ${isSchemNow ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'}">${isSchemNow ? 'ACTIVE' : 'WIRING MODE'}</span>
            </div>
            <div class="flex items-center gap-1 pt-1 border-t border-slate-800/80">
              <input id="inpSidebarNewSchemPageTitle" type="text" value="Page ${nextNum} — Sub-Circuit" placeholder="New page name..." class="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[9.5px] text-white focus:outline-none focus:border-emerald-400">
              <button type="button" onclick="window.handleAddSchematicPageFromSidebar()" class="px-2 py-1 rounded bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 border border-emerald-400/60 font-bold text-[9.5px] cursor-pointer shrink-0 whitespace-nowrap">+ Add Page</button>
            </div>
            <div class="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-800/80" id="pageNavigatorTools">
              <button type="button" data-page-tool="page-settings" onclick="window.simideOpenSettings && window.simideOpenSettings('pages')" class="${navBtn}" title="Frame, paper look, default sheet, background and title block (Settings dialog)">⚙ Page settings…</button>
              <button type="button" data-page-tool="print-all" onclick="window.simidePrintPages && window.simidePrintPages([])" class="${navBtn}" title="Print every page as its own sheet">Print all</button>
              <button type="button" data-page-tool="add-viewport" onclick="window.simideAddViewport && window.simideAddViewport()" class="${navBtn}" title="Add a viewport to the active page: drag a rectangle, then choose Wiring / Schematic, devices or a named view">+ Viewport</button>
              <button type="button" data-page-tool="named-views" onclick="window.simideOpenNamedViewsPanel && window.simideOpenNamedViewsPanel()" class="${navBtn}" title="Named views (save the visible area or a device, use them in viewports)">Views</button>
              <span class="text-[9px] text-slate-500">PgUp / PgDn · double-click an interruption point = go to counterpart · drag a page to reorder</span>
            </div>
          </div>

          <div class="space-y-1.5">
            ${pages.map(pg => {
              const isActPg = (pg.id === actPageId);
              const pgParts = parts.filter(p => getPartSchemPageId(p, currentSchematic) === pg.id);
              const crossConns = conns.filter(c => {
                const [fRef, tRef] = c;
                const [fId] = String(fRef || "").split(":");
                const [tId] = String(tRef || "").split(":");
                const pA = parts.find(x => x.id === fId);
                const pB = parts.find(x => x.id === tId);
                if (!pA || !pB) return false;
                const pgA = getPartSchemPageId(pA, currentSchematic);
                const pgB = getPartSchemPageId(pB, currentSchematic);
                return (pgA === pg.id && pgB !== pg.id) || (pgB === pg.id && pgA !== pg.id);
              });
              const desigList = pgParts.map(p => {
                const d = (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(p).code : p.id;
                return `${d} (${p.id})`;
              });
              return `
                <div draggable="${pg.kind ? "false" : "true"}" data-page-card="${escA(pg.id)}" ${pg.kind ? 'title="Report page — fixed place in the IEC document order"' : ""} onclick="window.setActiveSchemPageId(${jsArgA(pg.id)}, null, true)" class="rounded-lg border p-2 transition cursor-pointer mono text-[10px] space-y-1.5 ${isActPg && isSchemNow ? 'bg-amber-500/15 border-amber-400/70 shadow-md' : 'bg-slate-950/90 hover:bg-slate-900 border-slate-800'}">
                  <div class="flex items-center justify-between gap-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 border border-amber-400/50 font-bold text-[9px] shrink-0">P.${escH(pg.num)}</span>
                      <span class="font-bold text-white truncate" title="${escA(pg.title)}">${escH(pg.title)}</span>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" data-page-action="up" ${pg.kind ? 'style="display:none"' : ""} onclick="event.stopPropagation(); window.simideMovePage(${jsArgA(pg.id)}, -1)" class="${navBtn}" title="Move page up"${pg.num <= 1 ? " disabled" : ""}>▲</button>
                      <button type="button" data-page-action="down" ${pg.kind ? 'style="display:none"' : ""} onclick="event.stopPropagation(); window.simideMovePage(${jsArgA(pg.id)}, 1)" class="${navBtn}" title="Move page down"${pg.num >= pages.length ? " disabled" : ""}>▼</button>
                      <button type="button" data-page-action="duplicate" onclick="event.stopPropagation(); window.simideDuplicatePage(${jsArgA(pg.id)})" class="${navBtn}" title="Duplicate page (devices get new automatic device tags)">⧉</button>
                      <button type="button" data-page-action="desc" onclick="event.stopPropagation(); window.simideEditPageDescription(${jsArgA(pg.id)})" class="${navBtn}" title="Page description">≡</button>
                      <button type="button" onclick="event.stopPropagation(); window.handleRenameSchematicPageFromSidebar(${jsArgA(pg.id)})" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[9px] cursor-pointer" title="Rename Page">✏️</button>
                      ${pages.length > 1 ? (() => {
                        const wiringCnt = (typeof getWiringDerivedPartsOnPage === "function") ? getWiringDerivedPartsOnPage(pg.id, currentSchematic).length : pgParts.length;
                        const blocked = wiringCnt > 0;
                        return `<button type="button"${blocked ? " disabled" : ""} onclick="event.stopPropagation(); window.deleteSchematicPage(${jsArgA(pg.id)})" class="px-1.5 py-0.5 rounded bg-slate-800 ${blocked ? "text-slate-500 opacity-45 cursor-not-allowed" : "hover:bg-rose-900/60 text-rose-300 cursor-pointer"} text-[9px]" title="${blocked ? `Page cannot be deleted: contains ${wiringCnt} components from Wiring. Move or remove them first.` : "Delete Page (empty or Viewport only)"}">🗑️</button>`;
                      })() : ''}
                    </div>
                  </div>
                  ${pg.desc ? `<div class="text-[9px] text-slate-300 truncate" title="${escA(pg.desc)}">${escH(pg.desc)}</div>` : ""}
                  <div class="flex items-center gap-1 text-[9px]" data-page-sheet-row="1">
                    <span class="text-slate-500">Sheet:</span>
                    <button type="button" data-page-action="pdf" onclick="event.stopPropagation(); window.simideExportPagePdf(${jsArgA(pg.id)})" class="${navBtn}" title="Export PDF — This Page only (frame + title block, fixed scale)">PDF</button>
                    <button type="button" data-page-action="print" onclick="event.stopPropagation(); window.simidePrintPages([${jsArgA(pg.id)}])" class="${navBtn}" title="Print this page as its own sheet">Print</button>
                    ${(() => {
                      const own = (currentSchematic.schemPages || []).find(x => x && x.id === pg.id);
                      const cur = own && own.sheet ? window.simideNormalizeSheetFormat(own.sheet) : null;
                      const opts = [["default", "Default"]].concat(["A4", "A3", "A2", "A1", "A0"].flatMap(sz => [[sz + "|landscape", sz], [sz + "|portrait", sz + " ⟂"]])).concat([["custom", "Custom…"]]);
                      const val = !cur ? "default" : (cur.size === "custom" ? "custom" : cur.size + "|" + cur.orientation);
                      const nvp = own && Array.isArray(own.viewports) ? own.viewports.length : 0;
                      return `<select data-page-sheet="${escA(pg.id)}" onclick="event.stopPropagation()" onchange="event.stopPropagation(); window.simideOnPageSheetSelect(${jsArgA(pg.id)}, this.value)" class="bg-slate-900 border border-slate-700 rounded px-1 py-0 text-[9px] text-slate-200" title="Paper size of this page (⟂ = portrait)">${opts.map(([v, l]) => `<option value="${v}"${v === val ? " selected" : ""}>${l}${v === "custom" && cur && cur.size === "custom" ? " " + Math.round(cur.w_mm) + "x" + Math.round(cur.h_mm) : ""}</option>`).join("")}</select>${nvp ? `<span class="text-slate-500" title="Viewports on this page">${nvp} VP</span>` : ""}`;
                    })()}
                  </div>
                  <div class="flex items-center justify-between text-[9px] text-slate-400">
                    <span>📦 <strong class="text-cyan-300">${pgParts.length}</strong> Komponen</span>
                    <span>🏷️ <strong class="text-amber-300">${crossConns.length}</strong> Cross-Page Links</span>
                    ${(() => { const c = checkCounts[pg.id]; if (!c || !(c.errors || c.warnings)) return ""; return `<span data-page-check="${escA(pg.id)}" class="${c.errors ? "text-rose-300" : "text-amber-300"}" title="Check run messages on this page">${c.errors ? c.errors + " E" : ""}${c.errors && c.warnings ? " · " : ""}${c.warnings ? c.warnings + " W" : ""}</span>`; })()}
                  </div>
                  ${desigList.length > 0 ? `
                    <div class="flex flex-wrap gap-1 pt-0.5">
                      ${desigList.map(dl => `<span class="px-1.5 py-0.2 rounded bg-slate-900 border border-slate-800 text-[8.5px] text-slate-300">${escH(dl)}</span>`).join("")}
                    </div>
                  ` : `<div class="text-[8.5px] italic text-slate-500">(Empty page. Add parts via Move to Page.)</div>`}
                </div>
              `;
            }).join("")}
          </div>

          <div class="bg-slate-950/90 border border-slate-800 rounded-lg p-2 space-y-1.5 mono text-[9.5px]">
            <div class="font-bold text-cyan-300 uppercase tracking-wider text-[9px]">Quick Component Page Assignment</div>
            <div class="space-y-1 max-h-56 overflow-y-auto pr-0.5">
              ${parts.map(p => {
                const curPg = getPartSchemPageId(p, currentSchematic);
                const d = (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(p).code : p.id;
                return `
                  <div class="flex items-center justify-between gap-1.5 bg-slate-900/90 border border-slate-800/80 rounded px-1.5 py-1">
                    <span class="truncate text-slate-200 font-semibold" title="${escA(p.label || p.id)}"><strong class="text-amber-300">${escH(d)}</strong> ${escH(p.id)}</span>
                    <select onchange="window.movePartToSchematicPage(${jsArgA(p.id)}, this.value, '', { followToPage: false, keepPopoverOpen: false })" class="bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-[9px] text-cyan-300 font-bold cursor-pointer shrink-0">
                      ${pages.map(pg => `<option value="${escA(pg.id)}" ${pg.id === curPg ? 'selected' : ''}>P.${escH(pg.num)} — ${escH(String(pg.title || '').slice(0, 16))}</option>`).join("")}
                      <option value="__new__">+ New Page...</option>
                    </select>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        `;
        if (typeof simideRenderSchematicTree === "function") simideRenderSchematicTree("schematicTreeHost");
      });

      function renderProjectTreeSidebar() {
      window.renderProjectTreeSidebar = simideBind__("renderProjectTreeSidebar", renderProjectTreeSidebar);
        if (typeof renderProjectSchematicSubTab === "function") {
          renderProjectSchematicSubTab();
        }
        const container = document.getElementById("projectTreeNodesList");
        if (!container) return;

        // Ensure Project Explorer top header cards & buttons stay single-line without wrapping, and remove redundant Node Hierarchy header
        const addNodeBtn = document.getElementById("btnAddNodeTree");
        if (addNodeBtn) {
          addNodeBtn.style.whiteSpace = "nowrap";
          addNodeBtn.style.flexShrink = "0";
          const hdrCard = addNodeBtn.parentElement;
          const subP = hdrCard ? hdrCard.querySelector("p") : null;
          if (subP) subP.remove();
        }
        const mountBtn = document.getElementById("btnMountLocalDiskFolder");
        if (mountBtn) {
          mountBtn.style.whiteSpace = "nowrap";
          mountBtn.style.flexShrink = "0";
          if (!mountBtn.dataset.normDone) {
            mountBtn.dataset.normDone = "1";
            if (mountBtn.textContent.includes("Mount Disk Folder")) {
              mountBtn.textContent = "🔗 Mount Folder";
            }
            const syncHdr = mountBtn.parentElement;
            const syncTitle = syncHdr ? syncHdr.firstElementChild : null;
            if (syncTitle && syncTitle !== mountBtn) {
              syncTitle.style.whiteSpace = "nowrap";
              syncTitle.classList.add("truncate");
              if (syncTitle.textContent.includes("Node Master & Direct Disk Sync")) {
                syncTitle.textContent = "📦 Workspace & Disk Sync";
              }
            }
            const syncCard = syncHdr ? syncHdr.parentElement : null;
            const btnGrid = syncCard ? syncCard.querySelector(".grid-cols-3") : null;
            if (btnGrid) {
              btnGrid.style.display = "grid";
              btnGrid.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
              btnGrid.style.gap = "4px";
              const btns = btnGrid.querySelectorAll("button");
              if (btns[0]) { btns[0].style.whiteSpace = "nowrap"; btns[0].textContent = "📂 Load File"; }
              if (btns[1]) { btns[1].style.whiteSpace = "nowrap"; btns[1].textContent = "📁 Load Dir"; }
              if (btns[2]) { btns[2].style.whiteSpace = "nowrap"; btns[2].textContent = "💾 Save Bundle"; }
            }
          }
        }
        const listWrap = container.parentElement;
        const listHdr = listWrap ? listWrap.firstElementChild : null;
        if (listHdr && listHdr !== container) {
          listHdr.remove();
        }
        const nodes = simState.projectTree.nodes || [];
        const activeId = simState.projectTree.active_node_id;

        const onlineCount = nodes.filter(n => (n.ino_file || "").trim() !== "" || (n.diagram_file || "").trim() !== "").length;
        const badgeOnline = document.getElementById("badgeOnlineNodesCount");
        if (badgeOnline) {
          badgeOnline.textContent = `${onlineCount} Online`;
          badgeOnline.className = onlineCount > 0
            ? "ml-1 px-1.5 py-0.2 rounded bg-slate-950/90 text-emerald-300 mono text-[10px]"
            : "ml-1 px-1.5 py-0.2 rounded bg-slate-950/90 text-slate-400 mono text-[10px]";
        }

        const lblPy = document.getElementById("treeLblDashPy");
        if (lblPy && simState.projectTree.dashboard_py_name) {
          lblPy.textContent = `📄 ${simState.projectTree.dashboard_py_name}`;
        }
        const lblCfg = document.getElementById("treeLblConfigJson");
        if (lblCfg && simState.projectTree.config_json_name) {
          lblCfg.textContent = `⚙️ ${simState.projectTree.config_json_name}`;
        }

        if (nodes.length === 0) {
          container.innerHTML = `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-3 text-center text-[11px] text-slate-400">
              No nodes in project.<br>Click <strong class="text-emerald-300">+ Add Node</strong> above to create a new microcontroller node.
            </div>
          `;
          return;
        }

        container.innerHTML = nodes.map((n, nodeIdx) => {
          const isAct = (n.id === activeId);
          const isOnline = ((n.ino_file || "").trim() !== "" || (n.diagram_file || "").trim() !== "");
          const exp = n.expanded !== false;
          const fwOpen = n.sec_fw_open !== false;
          const schemOpen = n.sec_schem_open !== false;
          const cfgOpen = n.sec_cfg_open !== false;
          const folderRel = `projects/${n.folder || n.name}/`;
          const bundleName = n.master_bundle_file || "node_project.simide.json";

          return `
            <div class="tree-node-card ${isAct ? "tree-node-active" : "tree-node-inactive"} rounded-lg overflow-hidden transition">
              <!-- Node Header Bar -->
              <div class="tree-node-header px-2.5 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer select-none" onclick="window.handleTreeNodeClick(${jsArgA(n.id)})">
                <div class="flex items-center gap-1.5 min-w-0 flex-1">
                  <button type="button" onclick="event.stopPropagation(); window.handleTreeToggleExpand(${jsArgA(n.id)})" class="tree-exp-btn text-xs font-bold w-4 text-center shrink-0">${exp ? "▾" : "▸"}</button>
                  <span class="w-2 h-2 rounded-full shrink-0 ${isOnline ? "bg-emerald-400 shadow-[0_0_5px_#34d399]" : "bg-slate-500"}" title="${isOnline ? "Node ONLINE (Transmitting Telemetry)" : "Node OFFLINE (No Assigned Files)"}"></span>
                  <span class="tree-node-title font-bold mono text-[11px] truncate" title="Node #${nodeIdx + 1}: ${escH(n.name)}">${escH(n.name)}</span>
                  ${isAct ? `<span class="tree-active-pill px-1.5 py-0.2 rounded text-[8px] font-bold mono shrink-0">ACTIVE</span>` : ""}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="event.stopPropagation(); window.handleTreeRenameNode(${jsArgA(n.id)})" class="tree-action-btn px-1.5 py-0.5 rounded text-[9.5px] cursor-pointer" title="Rename Node &amp; Folder in projects/">✏️</button>
                  <button type="button" onclick="event.stopPropagation(); window.handleTreeClearOrDeleteNode(${jsArgA(n.id)})" class="tree-action-btn tree-trash-btn px-1.5 py-0.5 rounded text-[9.5px] cursor-pointer" title="Delete Node &amp; Folder">🗑️</button>
                </div>
              </div>

              ${exp ? `
              <div class="tree-node-body px-2.5 py-1.5 mono text-[10px]">
                <!-- Section 1: Compact Bundle Toolbar & 2-Row Metadata Grid -->
                <div class="tree-section-row pb-1.5 space-y-1">
                  <div class="flex items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1 min-w-0 flex-1" title="Master Node Bundle: ${escH(bundleName)}">
                      <span class="text-[10px] shrink-0">📦</span>
                      <span class="tree-file-primary text-[9.5px] font-semibold truncate">${escH(bundleName)}</span>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" onclick="event.stopPropagation(); window.triggerLoadNodeBundleFile(${jsArgA(n.id)})" class="tree-action-btn px-1.5 py-0.5 rounded font-semibold text-[8.5px] whitespace-nowrap cursor-pointer" title="Load node_project.simide.json or diagram.json">📂 Load</button>
                      <button type="button" onclick="event.stopPropagation(); window.triggerLoadNodeFolder(${jsArgA(n.id)})" class="tree-action-btn px-1.5 py-0.5 rounded font-semibold text-[8.5px] whitespace-nowrap cursor-pointer" title="Select Node Folder from disk">📁 Dir</button>
                      <button type="button" onclick="event.stopPropagation(); window.downloadNodeMasterBundle(${jsArgA(n.id)})" class="tree-action-btn px-1.5 py-0.5 rounded font-semibold text-[8.5px] whitespace-nowrap cursor-pointer" title="Save &amp; Download ${escH(bundleName)}">💾</button>
                    </div>
                  </div>

                  <div style="display:grid; grid-template-columns:46px minmax(0,1fr); align-items:center; gap:4px 6px;" class="text-[9px] pt-0.5">
                    <span class="tree-muted-text">Folder</span>
                    <span class="tree-file-primary font-semibold truncate" title="${escH(folderRel)}">${escH(folderRel)}</span>
                    <span class="tree-muted-text">Target</span>
                    ${(() => {
                      const serverTargets = getDynamicServerTargets();
                      if (serverTargets.length === 0) {
                        return `<select onchange="window.handleTreeTargetChange(${jsArgA(n.id)}, this.value)" onclick="event.stopPropagation()" class="tree-inline-select w-full min-w-0 rounded px-1.5 py-0.5 text-[9px] opacity-60 truncate" title="No active server targets found in Server workspace (.py)">
                          <option value="" selected>None (No Server)</option>
                        </select>`;
                      }
                      const hasMatch = serverTargets.some(t => t.key === n.target_key);
                      const optsHtml = [
                        `<option value="" ${!hasMatch ? "selected" : ""}>None</option>`,
                        ...serverTargets.map(t => `<option value="${escA(t.key)}" ${n.target_key === t.key ? "selected" : ""}>${escH(t.label)}</option>`)
                      ].join("");
                      return `<select onchange="window.handleTreeTargetChange(${jsArgA(n.id)}, this.value)" onclick="event.stopPropagation()" class="tree-inline-select w-full min-w-0 rounded px-1.5 py-0.5 text-[9px] font-semibold truncate" title="Telemetry Target parsed dynamically from Server (.py)">
                        ${optsHtml}
                      </select>`;
                    })()}
                  </div>
                </div>

                <!-- Section 2: Collapsible FIRMWARE (.ino) Section -->
                ${(() => {
                  const inoList = ensureNodeInoFiles(n);
                  const curSelKey = document.getElementById("codeFileSelect")?.value || "";
                  return `
                    <div class="tree-section-row py-1.5">
                      <div class="flex items-center justify-between gap-1">
                        <button type="button" onclick="event.stopPropagation(); window.handleTreeToggleSection(${jsArgA(n.id)}, 'sec_fw_open')" class="flex items-center gap-1 text-left min-w-0 cursor-pointer select-none">
                          <span class="tree-muted-text text-[9px] w-3 text-center shrink-0">${fwOpen ? "▾" : "▸"}</span>
                          <span class="tree-section-label text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">Firmware</span>
                          <span class="tree-muted-text text-[8.5px] whitespace-nowrap">(${inoList.length})</span>
                        </button>
                        <button type="button" onclick="event.stopPropagation(); window.handleTreeSelectFile(${jsArgA(n.id)}, 'ino', '.ino,.cpp,.h')" class="tree-action-btn shrink-0 px-1.5 py-0.5 rounded font-semibold text-[8.5px] whitespace-nowrap cursor-pointer" title="Add or Import .ino firmware file into ${escH(n.name)}">
                          + .ino
                        </button>
                      </div>
                      ${fwOpen ? `
                      <div class="tree-branch-guide ml-1.5 pl-2 mt-1 space-y-0.5">
                        ${inoList.length === 0 ? `
                          <div class="text-[9px] tree-muted-text italic py-0.5">(No .ino files — click + .ino)</div>
                        ` : inoList.map((inoItem) => {
                          const fwKey = getNodeInoFwKey(n.id, inoItem.filename);
                          const isSelectedInEditor = (curSelKey === fwKey);
                          return `
                            <div class="tree-item-row py-1 px-1.5 flex items-center justify-between gap-1.5 transition cursor-pointer ${isSelectedInEditor ? "tree-item-row-selected" : ""} ${!inoItem.active ? "opacity-75 hover:opacity-100" : ""}" onclick="event.stopPropagation(); window.handleTreeOpenIno(${jsArgA(n.id)}, ${jsArgA(inoItem.filename)})" title="Click to open ${escH(inoItem.filename)} (${escH(inoItem.chip_label)}) in Firmware Code Editor">
                              <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                <span class="w-1.5 h-1.5 rounded-full shrink-0 ${inoItem.active ? "bg-emerald-400 shadow-[0_0_4px_#34d399]" : "bg-slate-500"}" title="${inoItem.active ? "ACTIVE Firmware" : "INACTIVE Firmware"}"></span>
                                <span class="truncate text-[9.5px] ${inoItem.active ? "tree-file-primary font-semibold" : "tree-muted-text line-through"}">${escH(inoItem.filename)}</span>
                              </div>
                              <div class="flex items-center gap-1 shrink-0">
                                <span class="tree-chip-tag px-1 py-0.2 rounded text-[7.5px] font-bold whitespace-nowrap">${escH(inoItem.chip_label)}</span>
                                ${n.ino_file === inoItem.filename ? `<span data-ino-main="1" class="px-1 py-0.2 rounded text-[7.5px] font-bold whitespace-nowrap bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" title="Main firmware of this node (simulation, build configs, auto-generate)">MAIN</span>`
                                  : (n.companion_ino_file === inoItem.filename ? `<span class="px-1 py-0.2 rounded text-[7.5px] font-bold whitespace-nowrap bg-sky-500/15 text-sky-300 border border-sky-500/30" title="Companion firmware (e.g. ESP32 bridge next to the main MCU)">COMP</span>` : "")}
                                ${n.ino_file !== inoItem.filename ? `<button type="button" data-ino-set-main="${escH(inoItem.filename)}" onclick="event.stopPropagation(); window.handleTreeSetMainIno(${jsArgA(n.id)}, ${jsArgA(inoItem.filename)})" class="tree-action-btn px-1 py-0.2 rounded text-[8px] font-bold cursor-pointer" title="🎯 Set as the main firmware of this node">🎯</button>` : ""}
                                ${!inoItem.active ? `
                                  <button type="button" onclick="event.stopPropagation(); window.handleTreeSetActiveIno(${jsArgA(n.id)}, ${jsArgA(inoItem.filename)})" class="tree-action-btn px-1 py-0.2 rounded text-[8px] font-bold cursor-pointer" title="Activate ${escH(inoItem.filename)}">✓</button>
                                ` : ""}
                                <button type="button" onclick="event.stopPropagation(); window.handleTreeDeleteIno(${jsArgA(n.id)}, ${jsArgA(inoItem.filename)})" class="tree-action-btn tree-trash-btn px-1 py-0.2 rounded text-[8.5px] cursor-pointer" title="Delete ${escH(inoItem.filename)}">🗑️</button>
                              </div>
                            </div>
                          `;
                        }).join("")}
                      </div>
                      ` : ""}
                    </div>
                  `;
                })()}

                <!-- Section 3: Collapsible SCHEMATIC & SUB-ASSEMBLIES Section -->
                ${(() => {
                  let nodeSchem = null;
                  if (isAct) {
                    nodeSchem = getRootMainSchematic();
                  } else if (n.diagram_content) {
                    try { nodeSchem = JSON.parse(n.diagram_content); } catch (e) {}
                  }
                  const subParts = (nodeSchem?.parts || []).filter(p => isPartSubAssembly(p));
                  const isMainSheetAct = Boolean(isAct && !simState.activeSubAssemblyId);

                  return `
                    <div class="tree-section-row py-1.5">
                      <div class="flex items-center justify-between gap-1">
                        <button type="button" onclick="event.stopPropagation(); window.handleTreeToggleSection(${jsArgA(n.id)}, 'sec_schem_open')" class="flex items-center gap-1 text-left min-w-0 cursor-pointer select-none">
                          <span class="tree-muted-text text-[9px] w-3 text-center shrink-0">${schemOpen ? "▾" : "▸"}</span>
                          <span class="tree-section-label text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">Schematic</span>
                          <span class="tree-muted-text text-[8.5px] whitespace-nowrap">(${1 + subParts.length})</span>
                        </button>
                        <div class="flex items-center gap-1 shrink-0">
                          <div class="inline-flex items-center">
                            <button type="button" onclick="event.stopPropagation(); window.generateSchematicFromNodeIno(${jsArgA(n.id)})" class="tree-action-btn px-1.5 py-0.5 rounded-l font-bold text-[8.5px] whitespace-nowrap cursor-pointer text-cyan-300 border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/30" title="Auto-Generate parts &amp; wiring from active .ino file">⚡ Auto-Gen</button>
                            <button type="button" onclick="event.stopPropagation(); window.toggleInoAutoGenPopover(event, undefined, ${jsArgA(n.id)})" class="tree-action-btn px-1 py-0.5 rounded-r font-bold text-[8.5px] cursor-pointer text-cyan-300 border border-l-0 border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/30" title="Configure Auto-Generate Schematic Options">⋮</button>
                          </div>
                          <button type="button" onclick="event.stopPropagation(); window.openCreateSubAssemblyModal(${jsArgA(n.id)})" class="tree-action-btn px-1.5 py-0.5 rounded font-bold text-[8.5px] whitespace-nowrap cursor-pointer" title="Create New Child Sub-Assembly Sheet">+ Sub</button>
                        </div>
                      </div>

                      ${schemOpen ? `
                      <div class="tree-branch-guide ml-1.5 pl-2 mt-1 space-y-0.5">
                        <!-- Main Schematic Row -->
                        <div class="tree-item-row py-1 px-1.5 flex items-center justify-between gap-1.5 transition cursor-pointer ${isMainSheetAct ? "tree-item-row-selected" : ""}" onclick="event.stopPropagation(); window.handleTreeMainSchematicClick(${jsArgA(n.id)})" title="Click to open Main Schematic (${escH(n.diagram_file || "diagram.json")}) on Canvas">
                          <div class="flex items-center gap-1.5 min-w-0 flex-1">
                            <span class="text-[9.5px] shrink-0">📐</span>
                            <span class="truncate text-[9.5px] ${n.diagram_file ? "tree-file-primary font-semibold" : "tree-muted-text italic"}">${escH(n.diagram_file || "diagram.json (blank)")}</span>
                          </div>
                          <div class="flex items-center gap-1 shrink-0">
                            <span class="tree-chip-tag px-1 py-0.2 rounded text-[7.5px] font-bold">MAIN</span>
                            <button type="button" onclick="event.stopPropagation(); window.handleTreeSelectFile(${jsArgA(n.id)}, 'diagram', '.json')" class="tree-action-btn px-1 py-0.2 rounded text-[8.5px] cursor-pointer" title="Import diagram.json">📂</button>
                            ${n.diagram_file ? `
                            <button type="button" onclick="event.stopPropagation(); window.downloadSchematicJsonFile(${jsArgA(n.id)}, 'main')" class="tree-action-btn px-1 py-0.2 rounded text-[8.5px] cursor-pointer" title="Save / Download ${escH(n.diagram_file)}">💾</button>` : ""}
                          </div>
                        </div>

                        <!-- Child Sub-Assembly Rows -->
                        ${subParts.length > 0 ? `
                        <div class="tree-branch-guide ml-2 pl-2 space-y-0.5 pt-0.5">
                          ${subParts.map((sp) => {
                            const m = getSubAssemblyMetaForPart(sp);
                            const isSubAct = Boolean(isAct && simState.activeSubAssemblyId === sp.id);
                            const subFn = sp.sub_file || m.filename;
                            return `
                              <div class="tree-item-row py-1 px-1.5 flex items-center justify-between gap-1.5 transition cursor-pointer ${isSubAct ? "tree-item-row-selected" : ""}" onclick="event.stopPropagation(); window.handleTreeSubAssemblyClick(${jsArgA(n.id)}, ${jsArgA(sp.id)})" title="Click to open Sub-Assembly: ${escH(m.shortTitle)} (${escH(subFn)})">
                                <div class="min-w-0 flex-1">
                                  <div class="flex items-center gap-1 min-w-0">
                                    <span class="text-[9px] shrink-0">${escH(m.icon)}</span>
                                    <span class="truncate font-semibold tree-file-primary text-[9.5px]">${escH(m.shortTitle)}</span>
                                  </div>
                                  <div class="truncate text-[8px] tree-muted-text pl-3.5" title="${escH(subFn)}">${escH(subFn)}</div>
                                </div>
                                <div class="flex items-center gap-1 shrink-0">
                                  <button type="button" onclick="event.stopPropagation(); window.handleTreeSelectFile(${jsArgA(n.id)}, ${jsArgA("sub_diagram:" + sp.id)}, '.json')" class="tree-action-btn px-1 py-0.2 rounded text-[8.5px] cursor-pointer" title="Import JSON into ${escH(m.shortTitle)}">📂</button>
                                  <button type="button" onclick="event.stopPropagation(); window.downloadSchematicJsonFile(${jsArgA(n.id)}, ${jsArgA(sp.id)})" class="tree-action-btn px-1 py-0.2 rounded text-[8.5px] cursor-pointer" title="Save / Download ${escH(subFn)}">💾</button>
                                </div>
                              </div>
                            `;
                          }).join("")}
                        </div>
                        ` : ""}
                      </div>
                      ` : ""}
                    </div>
                  `;
                })()}

                <!-- Section 4: Collapsible CONFIG FILES Section (platformio.ini & simide.toml) -->
                <div class="pt-1.5 pb-0.5">
                  <div class="flex items-center justify-between gap-1">
                    <button type="button" onclick="event.stopPropagation(); window.handleTreeToggleSection(${jsArgA(n.id)}, 'sec_cfg_open')" class="flex items-center gap-1 text-left min-w-0 cursor-pointer select-none">
                      <span class="tree-muted-text text-[9px] w-3 text-center shrink-0">${cfgOpen ? "▾" : "▸"}</span>
                      <span class="tree-section-label text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">Config Files</span>
                    </button>
                  </div>
                  ${cfgOpen ? `
                  <div class="tree-branch-guide ml-1.5 pl-2 mt-1 space-y-0.5">
                    <div class="tree-item-row py-1 px-1.5 flex items-center justify-between gap-1.5 transition cursor-pointer" onclick="event.stopPropagation(); window.handleTreeSelectFile(${jsArgA(n.id)}, 'pio', '.ini,.txt')" title="Click to assign or replace platformio.ini">
                      <div class="flex items-center gap-1.5 min-w-0 flex-1">
                        <span class="text-[9px] shrink-0">⚙️</span>
                        <span class="truncate text-[9.5px] ${n.pio_file ? "tree-file-primary font-semibold" : "tree-muted-text italic"}">${escH(n.pio_file || "platformio.ini (none)")}</span>
                      </div>
                      <button type="button" onclick="event.stopPropagation(); window.handleTreeSelectFile(${jsArgA(n.id)}, 'pio', '.ini,.txt')" class="tree-action-btn shrink-0 px-1.5 py-0.2 rounded text-[8px] font-semibold cursor-pointer" title="Browse platformio.ini">📂</button>
                    </div>
                    <div class="tree-item-row py-1 px-1.5 flex items-center justify-between gap-1.5 transition cursor-pointer" onclick="event.stopPropagation(); window.handleTreeSelectFile(${jsArgA(n.id)}, 'toml', '.toml,.txt')" title="Click to assign or replace simide.toml">
                      <div class="flex items-center gap-1.5 min-w-0 flex-1">
                        <span class="text-[9px] shrink-0">🔧</span>
                        <span class="truncate text-[9.5px] ${n.toml_file ? "tree-file-primary font-semibold" : "tree-muted-text italic"}">${escH(n.toml_file || "simide.toml (none)")}</span>
                      </div>
                      <button type="button" onclick="event.stopPropagation(); window.handleTreeSelectFile(${jsArgA(n.id)}, 'toml', '.toml,.txt')" class="tree-action-btn shrink-0 px-1.5 py-0.2 rounded text-[8px] font-semibold cursor-pointer" title="Browse simide.toml">📂</button>
                    </div>
                  </div>
                  ` : ""}
                </div>
              </div>
              ` : ""}
            </div>
          `;
        }).join("");
      }

      window.handleTreeToggleSection = function(nodeId, secKey) {
        const n = (simState.projectTree?.nodes || []).find(x => x.id === nodeId);
        if (!n || !secKey) return;
        n[secKey] = (n[secKey] === false);
        renderProjectTreeSidebar();
        saveTreeToLocalStorage();
      };

      window.addOrUpdateNodeInoFile = simideBind__("addOrUpdateNodeInoFile", async function(nodeId, filename, content, setActive = true) {
        const node = (simState.projectTree?.nodes || []).find(n => n.id === nodeId);
        if (!node) return null;
        const cleanFn = String(filename || "").trim().split(/[\\/]/).pop();
        if (!cleanFn) return null;

        node.deleted_ino_files = (node.deleted_ino_files || []).filter(x => x !== cleanFn);
        ensureNodeInoFiles(node);
        const meta = classifyInoRoleAndBoard(cleanFn, content, node.board_id || "simide-arduino-mega", node);

        let existing = (node.ino_files || []).find(x => x.filename === cleanFn);
        if (existing) {
          existing.content = content;
          existing.role = meta.role;
          existing.board_id = meta.board_id;
          existing.chip_label = meta.chip_label;
        } else {
          existing = {
            filename: cleanFn,
            role: meta.role,
            board_id: meta.board_id,
            chip_label: meta.chip_label,
            content: content,
            active: Boolean(setActive)
          };
          node.ino_files.push(existing);
        }

        if (setActive) {
          if (meta.role === "bridge") {
            node.companion_ino_file = cleanFn;
            node.companion_ino_content = content;
          } else {
            node.ino_file = cleanFn;
            node.ino_content = content;
          }
        }

        ensureNodeInoFiles(node);
        const fwKey = getNodeInoFwKey(node.id, cleanFn);
        syncFirmwareSourceDropdownFromTree(fwKey);

        // Auto-generate schematic parts & connections if the node canvas is currently blank!
        const isCanvasBlank = !node.diagram_file || (simState.projectTree?.active_node_id === node.id && (!currentSchematic?.parts || currentSchematic.parts.length === 0));
        if (isCanvasBlank && meta.role === "mcu" && typeof generateSchematicFromActiveIno === "function") {
          if (simState.projectTree.active_node_id !== node.id) {
            loadNodeIntoWorkspace(node.id, false);
          }
          generateSchematicFromActiveIno({ inoCode: content, inoFilename: cleanFn });
        }

        saveTreeToLocalStorage();
        renderProjectTreeSidebar();
        updateCodeAndConfigEditors();

        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/tree/select_file`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              node_id: node.id,
              slot: meta.role === "bridge" ? "companion_ino" : "ino",
              filename: cleanFn,
              content: content
            })
          });
          if (resp.ok) {
            const updatedTree = await resp.json();
            if (updatedTree && Array.isArray(updatedTree.nodes)) {
              simState.projectTree = sanitizeTreeDataRemovingWokwi(updatedTree);
              saveTreeToLocalStorage();
              syncFirmwareSourceDropdownFromTree(fwKey);
              renderProjectTreeSidebar();
            }
          }
        } catch (e) {}

        showToast(`📂 Added '${cleanFn}' (${meta.chip_label}) to node '${node.name}'!`, "success");
        return fwKey;
      });

      window.handleTreeOpenIno = function(nodeId, filename) {
        const node = (simState.projectTree?.nodes || []).find(n => n.id === nodeId);
        if (!node) return;
        if (simState.projectTree.active_node_id !== nodeId) {
          loadNodeIntoWorkspace(nodeId, true);
        }
        const fwKey = getNodeInoFwKey(nodeId, filename);
        syncFirmwareSourceDropdownFromTree(fwKey);
        updateCodeAndConfigEditors();
        document.querySelector('[data-tab="code"]')?.click();
        renderProjectTreeSidebar();
      };

      window.handleTreeSetActiveIno = async function(nodeId, filename) {
        const node = (simState.projectTree?.nodes || []).find(n => n.id === nodeId);
        if (!node) return;
        const inoList = ensureNodeInoFiles(node);
        const target = inoList.find(x => x.filename === filename);
        if (!target) return;

        if (target.role === "bridge") {
          node.companion_ino_file = target.filename;
          node.companion_ino_content = target.content || "";
        } else {
          node.ino_file = target.filename;
          node.ino_content = target.content || "";
        }
        ensureNodeInoFiles(node);
        const fwKey = getNodeInoFwKey(nodeId, filename);
        syncFirmwareSourceDropdownFromTree(fwKey);
        saveTreeToLocalStorage();
        renderProjectTreeSidebar();
        updateCodeAndConfigEditors();

        try {
          await fetch(`${simState.bridgeUrl}/sim/tree/set_active_ino`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ node_id: nodeId, filename: filename, role: target.role })
          });
        } catch (e) {}

        showToast(`🟢 Activated '${filename}' (${target.chip_label}) on node '${node.name}'`, "success");
      };

      // P119: the user chooses which firmware is the node's main MCU (simulation, platformio.ini / simide.toml,
      // auto-generate); an ESP32 sketch next to it becomes a companion. Saved as node.main_ino_user (bridge too).
      window.handleTreeSetMainIno = async function(nodeId, filename) {
        const node = (simState.projectTree?.nodes || []).find(n => n.id === nodeId);
        if (!node) return false;
        const target = ensureNodeInoFiles(node).find(x => x.filename === filename);
        if (!target) return false;
        node.main_ino_user = filename;
        node.ino_file = filename;
        node.ino_content = target.content || "";
        if (node.companion_ino_file === filename) { node.companion_ino_file = ""; node.companion_ino_content = ""; }
        node.ino_files = (node.ino_files || []).map(x => (x && x.filename === filename) ? Object.assign({}, x, { role: "mcu", active: true }) : x);
        ensureNodeInoFiles(node);
        syncFirmwareSourceDropdownFromTree(getNodeInoFwKey(nodeId, filename));
        saveTreeToLocalStorage();
        renderProjectTreeSidebar();
        updateCodeAndConfigEditors();
        let note = "";
        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/tree/set_active_ino`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ node_id: nodeId, filename, main: true }) });
          if (resp.ok) {
            const t = await resp.json();
            const bn = t && Array.isArray(t.nodes) ? t.nodes.find(x => x && x.id === nodeId) : null;
            if (bn && bn.build_configs) note = " · " + Object.entries(bn.build_configs).map(([k, v]) => `${k}: ${v}`).join(", ");
          }
        } catch (e) { /* offline: kept locally */ }
        showToast(`🎯 '${filename}' is now the main firmware of '${node.name}'${note}`, "success");
        return true;
      };

      window.handleTreeDeleteIno = simideBind__("handleTreeDeleteIno", async function(nodeId, filename) {
        const node = (simState.projectTree?.nodes || []).find(n => n.id === nodeId);
        if (!node) return;
        const cleanFn = String(filename || "").trim().split(/[\\/]/).pop();
        if (!cleanFn) return;

        const ok = window.confirm(`Delete firmware file '${cleanFn}' from node '${node.name}'?`);
        if (!ok) return;

        node.deleted_ino_files = Array.isArray(node.deleted_ino_files) ? node.deleted_ino_files : [];
        if (!node.deleted_ino_files.includes(cleanFn)) {
          node.deleted_ino_files.push(cleanFn);
        }
        node.ino_files = (node.ino_files || []).filter(x => x && x.filename !== cleanFn);

        const delKey = getNodeInoFwKey(nodeId, cleanFn);
        delete simState.firmwareFiles[delKey];

        // If deleted file was the active MCU or Bridge .ino, promote the next available .ino of that role (or clear)
        if (node.ino_file === cleanFn) {
          const nextMcu = (node.ino_files || []).find(x => x.role === "mcu");
          node.ino_file = nextMcu ? nextMcu.filename : "";
          node.ino_content = nextMcu ? (nextMcu.content || "") : "";
        }
        if (node.companion_ino_file === cleanFn) {
          const nextBrg = (node.ino_files || []).find(x => x.role === "bridge");
          node.companion_ino_file = nextBrg ? nextBrg.filename : "";
          node.companion_ino_content = nextBrg ? (nextBrg.content || "") : "";
        }

        ensureNodeInoFiles(node);
        syncFirmwareSourceDropdownFromTree();
        saveTreeToLocalStorage();
        renderProjectTreeSidebar();
        syncPresetSelectDropdownFromTree();
        updateCodeAndConfigEditors();

        try {
          await fetch(`${simState.bridgeUrl}/sim/tree/delete_ino`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ node_id: nodeId, filename: cleanFn })
          });
        } catch (e) {}

        showToast(`🗑️ Deleted '${cleanFn}' from node '${node.name}'`, "info");
      });

      window.handleDeleteSelectedDropdownIno = async function() {
        const sel = document.getElementById("codeFileSelect");
        if (!sel) return;
        const key = sel.value;
        const fw = simState.firmwareFiles[key];
        if (fw && fw.node_id && fw.filename) {
          await handleTreeDeleteIno(fw.node_id, fw.filename);
        } else {
          showToast("Select a node-assigned .ino file to delete.", "info");
        }
      };

      // Global handlers for Project Tree actions
      window.handleTreeNodeClick = simideBind__("handleTreeNodeClick", function(nodeId) {
        loadNodeIntoWorkspace(nodeId, true);
      });

      window.handleTreeMainSchematicClick = function(nodeId) {
        if (simState.projectTree.active_node_id !== nodeId) {
          loadNodeIntoWorkspace(nodeId, true);
        } else if (simState.activeSubAssemblyId) {
          closeSubAssemblyView();
        }
        document.querySelector('[data-tab="circuit"]')?.click();
      };

      window.handleTreeSubAssemblyClick = simideBind__("handleTreeSubAssemblyClick", function(nodeId, subPartId) {
        if (simState.projectTree.active_node_id !== nodeId) {
          loadNodeIntoWorkspace(nodeId, true);
        }
        document.querySelector('[data-tab="circuit"]')?.click();
        openSubAssemblyView(subPartId);
      });

      window.handleTreeToggleExpand = function(nodeId) {
        const n = (simState.projectTree.nodes || []).find(x => x.id === nodeId);
        if (!n) return;
        n.expanded = (n.expanded === false);
        renderProjectTreeSidebar();
        persistNodeStateToBackend(n);
      };

      window.handleTreeTargetChange = function(nodeId, newTargetKey) {
        const n = (simState.projectTree.nodes || []).find(x => x.id === nodeId);
        if (!n) return;
        n.target_key = newTargetKey || "";
        renderProjectTreeSidebar();
        syncPresetSelectDropdownFromTree();
        if (typeof renderClusterCards === "function") renderClusterCards();
        persistNodeStateToBackend(n);
        const tLbl = NODE_TARGET_LABELS[n.target_key] || (n.target_key ? n.target_key.toUpperCase() : "NONE");
        showToast(`🎯 Node '${n.name}' telemetry target set to ${tLbl}`, "info");
      };

      window.handleTreeRenameNode = async function(nodeId) {
        const n = (simState.projectTree.nodes || []).find(x => x.id === nodeId);
        if (!n) return;
        const newName = window.prompt("Enter new name for this Node (its folder inside SimIDE/projects/ will also be updated):", n.name);
        if (!newName || !newName.trim() || newName.trim() === n.name) return;
        const cleanName = newName.trim();
        n.name = cleanName;
        n.folder = cleanName.replace(/[^a-zA-Z0-9_\-]/g, "_");
        saveTreeToLocalStorage();
        renderProjectTreeSidebar();
        syncPresetSelectDropdownFromTree();
        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/tree/rename_node`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ node_id: nodeId, new_name: cleanName })
          });
          if (resp.ok) {
            const treeData = await resp.json();
            if (treeData.nodes) simState.projectTree = sanitizeTreeDataRemovingWokwi(treeData);
            saveTreeToLocalStorage();
          }
        } catch (e) {}
        loadNodeIntoWorkspace(nodeId, false);
        showToast(`✏️ Renamed node to '${cleanName}'`, "success");
      };

      window.handleTreeClearOrDeleteNode = async function(nodeId) {
        const nodes = simState.projectTree.nodes || [];
        const n = nodes.find(x => x.id === nodeId);
        if (!n) return;
        const folderName = n.folder || n.name.replace(/[^a-zA-Z0-9_\-]/g, "_");
        const okDel = window.confirm(`Delete node '${n.name}' and permanently delete its project folder 'projects/${folderName}/' from disk?`);
        if (!okDel) return;
        simState.projectTree.nodes = nodes.filter(x => x.id !== nodeId);
        if (simState.projectTree.active_node_id === nodeId) {
          simState.projectTree.active_node_id = simState.projectTree.nodes[0]?.id || "";
        }
        saveTreeToLocalStorage();
        if (simState.mountedDirHandle && typeof simState.mountedDirHandle.getDirectoryHandle === "function") {
          try {
            const projHandle = await simState.mountedDirHandle.getDirectoryHandle("projects", { create: false });
            if (projHandle && typeof projHandle.removeEntry === "function") {
              await projHandle.removeEntry(folderName, { recursive: true });
            }
          } catch (e) {}
        }
        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/tree/delete_node`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ node_id: nodeId, clear_only: false, delete_folder: true, folder: folderName })
          });
          if (resp.ok) {
            const treeData = await resp.json();
            if (treeData && Array.isArray(treeData.nodes)) {
              simState.projectTree = sanitizeTreeDataRemovingWokwi(treeData);
              saveTreeToLocalStorage();
            }
          }
        } catch (e) {}
        loadNodeIntoWorkspace(simState.projectTree.active_node_id, false);
        showToast(`Deleted node '${n.name}' and removed folder 'projects/${folderName}/'`, "info");
      };

      let pendingTreeFileTarget = null; // { nodeId, slot }
      const treeFileInput = document.getElementById("treeHiddenFileInput");

      window.handleTreeSelectFile = simideBind__("handleTreeSelectFile", function(nodeId, slot, acceptExt) {
        if (!treeFileInput) return;
        pendingTreeFileTarget = { nodeId, slot };
        treeFileInput.value = "";
        treeFileInput.setAttribute("accept", acceptExt || "*.*");
        treeFileInput.click();
      });

      if (treeFileInput) {
        treeFileInput.addEventListener("change", async (ev) => {
          const f = ev.target.files?.[0];
          if (!f || !pendingTreeFileTarget) return;
          const { nodeId, slot } = pendingTreeFileTarget;
          pendingTreeFileTarget = null;
          const content = await f.text();

          if (slot === "dashboard_py" || slot === "config_json") {
            if (slot === "dashboard_py") {
              simState.pendingDashPy = { name: f.name, content };
              simState.projectTree.dashboard_py_name = f.name;
            } else {
              try {
                JSON.parse(content);
              } catch (err) {
                showToast(`❌ ${f.name} is not valid JSON!`, "error");
                return;
              }
              simState.pendingConfigJson = { name: f.name, content };
              simState.projectTree.config_json_name = f.name;
            }
            saveTreeToLocalStorage();
            renderProjectTreeSidebar();
            try {
              await fetch(`${simState.bridgeUrl}/sim/tree/select_file`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: "", slot, filename: f.name, content })
              });
            } catch (e) {}
            showToast(`✅ Saved '${f.name}' to SimIDE/projects/!`, "success");
            return;
          }

          const node = (simState.projectTree.nodes || []).find(x => x.id === nodeId);
          if (!node) return;

          if (slot === "ino" || slot === "companion_ino") {
            await addOrUpdateNodeInoFile(node.id, f.name, content, true);
            return;
          } else if (slot && slot.startsWith("sub_diagram:")) {
            const subId = slot.split(":")[1];
            let parsedSub = null;
            try {
              parsedSub = JSON.parse(String(content).replace(/"wokwi-([a-z0-9-]+)"/gi, '"simide-$1"'));
              if (!parsedSub || !Array.isArray(parsedSub.parts)) {
                showToast("❌ Sub-assembly JSON must contain a 'parts' array!", "error");
                return;
              }
            } catch (err) {
              showToast(`❌ ${f.name} is not valid JSON: ${err.message}`, "error");
              return;
            }
            if (simState.projectTree.active_node_id !== nodeId) {
              loadNodeIntoWorkspace(nodeId, false);
            }
            const rootSchem = getRootMainSchematic();
            const parentPart = (rootSchem.parts || []).find(p => p.id === subId);
            if (parentPart) {
              parentPart.sub_file = f.name;
              parentPart.sub_schematic = parsedSub;
              if (simState.activeSubAssemblyId === subId) {
                simideSet__currentSchematic(parentPart.sub_schematic);
              }
              syncDiagramJsonTextFromSchematic();
              renderSchematicCanvas();
              evaluateCircuitVerification();
              renderProjectTreeSidebar();
              showToast(`📦 Imported '${f.name}' into Sub-Assembly '${parentPart.label || subId}'!`, "success");
            }
            return;
          } else if (slot === "layouts") {
            try {
              const parsedLay = JSON.parse(content);
              const arr = Array.isArray(parsedLay) ? parsedLay : (Array.isArray(parsedLay?.layouts) ? parsedLay.layouts : null);
              if (!arr || arr.length === 0) {
                showToast("❌ layouts.json must contain a 'layouts' array!", "error");
                return;
              }
              node.layouts_file = f.name;
              node.layouts = arr;
              node.active_layout_id = parsedLay.active_layout_id || arr[0].id;
              node.layouts_content = content;
              if (simState.projectTree.active_node_id === node.id) {
                simState.projectTree.layouts = node.layouts;
                simState.projectTree.active_layout_id = node.active_layout_id;
                renderActiveCadLayout();
              }
              saveTreeToLocalStorage();
              renderProjectTreeSidebar();
              showToast(`📐 Imported ${arr.length} CAD Paper Layouts from '${f.name}' into node '${node.name}'!`, "success");
              return;
            } catch (err) {
              showToast(`❌ ${f.name} is not valid JSON: ${err.message}`, "error");
              return;
            }
          } else if (slot === "diagram") {
            let parsed = null;
            try {
              parsed = JSON.parse(content);
              if (parsed && parsed.simide_bundle_version && parsed.files) {
                applyNodeMasterBundleObjectToNode(node.id, parsed, f.name);
                return;
              }
              if (!parsed || !Array.isArray(parsed.parts)) {
                showToast("❌ diagram.json must contain a 'parts' array!", "error");
                return;
              }
            } catch (err) {
              showToast(`❌ ${f.name} is not valid JSON: ${err.message}`, "error");
              return;
            }
            node.diagram_file = f.name;
            node.diagram_content = content;
            if (Array.isArray(parsed.layouts) && parsed.layouts.length > 0) {
              node.layouts = parsed.layouts;
              node.active_layout_id = parsed.active_layout_id || parsed.layouts[0].id;
            }
          } else if (slot === "pio") {
            node.pio_file = f.name;
            node.pio_content = content;
          } else if (slot === "toml") {
            node.toml_file = f.name;
            node.toml_content = content;
          }

          saveTreeToLocalStorage();

          try {
            const resp = await fetch(`${simState.bridgeUrl}/sim/tree/select_file`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                node_id: nodeId,
                slot,
                filename: f.name,
                content
              })
            });
            if (resp.ok) {
              const updatedTree = await resp.json();
              if (updatedTree.nodes) {
                simState.projectTree = updatedTree;
                saveTreeToLocalStorage();
              }
            }
          } catch (e) {}

          loadNodeIntoWorkspace(nodeId, false);
          showToast(`📂 Saved '${f.name}' to projects/${node.folder || node.name}/ & loaded into workspace!`, "success");
        });
      }

      document.getElementById("btnToggleProjectTree")?.addEventListener("click", () => {
        simState.projectTree.sidebar_open = !simState.projectTree.sidebar_open;
        applySidebarVisibility();
        persistNodeStateToBackend(null);
      });

      document.getElementById("btnCollapseSidebarInner")?.addEventListener("click", () => {
        simState.projectTree.sidebar_open = false;
        applySidebarVisibility();
        persistNodeStateToBackend(null);
      });

      document.getElementById("btnTabOpenFullLoader")?.addEventListener("click", () => {
        simState.projectTree.sidebar_open = true;
        applySidebarVisibility();
        persistNodeStateToBackend(null);
      });

      document.getElementById("btnAddNodeTree")?.addEventListener("click", async () => {
        const defaultName = `node_mega_${(simState.projectTree.nodes?.length || 0) + 1}`;
        const rawName = window.prompt("Enter new Node name (a dedicated folder will be created inside SimIDE/projects/):", defaultName);
        if (!rawName || !rawName.trim()) return;
        const cleanName = rawName.trim();
        const safeFolder = cleanName.replace(/[^a-zA-Z0-9_\-]/g, "_");

        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/tree/add_node`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: cleanName, board_id: "simide-arduino-mega" })
          });
          if (resp.ok) {
            const treeData = await resp.json();
            if (treeData.nodes) {
              simState.projectTree = sanitizeTreeDataRemovingWokwi(treeData);
              saveTreeToLocalStorage();
              loadNodeIntoWorkspace(treeData.active_node_id, false);
              showToast(`➕ Created node '${cleanName}' in projects/${safeFolder}/ (Blank canvas ready)`, "success");
              return;
            }
          }
        } catch (e) {}

        // Offline/Browser fallback
        const dynTargets = getDynamicServerTargets();
        const usedKeys = new Set((simState.projectTree.nodes || []).map(n => n.target_key));
        const freeTarget = dynTargets.find(t => !usedKeys.has(t.key));
        const defaultTargetKey = freeTarget ? freeTarget.key : (dynTargets[0] ? dynTargets[0].key : "");
        const newNode = {
          id: `node_${Date.now()}`,
          name: cleanName,
          folder: safeFolder,
          target_key: defaultTargetKey,
          board_id: "simide-arduino-mega",
          expanded: true,
          ino_file: "",
          diagram_file: "",
          pio_file: "",
          toml_file: "",
          ino_content: "",
          diagram_content: "",
          pio_content: "",
          toml_content: ""
        };
        simState.projectTree.nodes.push(newNode);
        simState.projectTree.active_node_id = newNode.id;
        saveTreeToLocalStorage();
        loadNodeIntoWorkspace(newNode.id, false);
        showToast(`➕ Added node '${cleanName}' to Project Explorer!`, "success");
      });

      document.getElementById("btnTreeSelectDashPy")?.addEventListener("click", () => {
        handleTreeSelectFile("", "dashboard_py", ".py");
      });
      document.getElementById("btnTreeSelectConfigJson")?.addEventListener("click", () => {
        handleTreeSelectFile("", "config_json", ".json");
      });
      document.getElementById("btnTreeStartDashboard")?.addEventListener("click", () => {
        startPythonDashboardNow(true);
      });


      simide05.provide("05b", { applySidebarVisibility, loadNodeIntoWorkspace, renderProjectTreeSidebar, saveTreeToLocalStorage, syncPresetSelectDropdownFromTree });
    };
