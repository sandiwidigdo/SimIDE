import "./02f_example_schematics_data.js";
import { ensureSchematicPagesInitialized } from "./02d_schematic_pages_and_part_specs.js";
import { evaluateCircuitVerification } from "./03e_canvas_erc_crossprobe.js";
import { syncDiagramJsonTextFromSchematic } from "./04_json_sync_and_firmware_sim.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { showToast } from "./03_canvas_svg_and_wiring.js";
import { SIMIDE_EXAMPLE_SCHEMATICS } from "./02f_example_schematics_data.js";
import { getDynamicTargetLabelMap } from "./05b_project_tree_sidebar.js";
import { simideEscapeAttr, simideEscapeHtml } from "./00_simide_core_utils.js";
import { centerViewportOnSchematic } from "./06_cad_paper_layout_and_custom_parts.js";
import { autoArrangeSchematicParts } from "./03c_canvas_wire_router.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let closeSubAssemblyView, openSubAssemblyView, simideNameSubAssemblyPages, upgradeSchematicWithPowerAndRs485Chain;
function simideBind__(name, value) {
  switch (name) {
    case "closeSubAssemblyView":
      closeSubAssemblyView = value;
      break;
    case "openSubAssemblyView":
      openSubAssemblyView = value;
      break;
    case "simideNameSubAssemblyPages":
      simideNameSubAssemblyPages = value;
      break;
    case "upgradeSchematicWithPowerAndRs485Chain":
      upgradeSchematicWithPowerAndRs485Chain = value;
      break;
  }
  return value;
}
Object.assign(window, { isPartSubAssembly, getSubAssemblyMetaForPart, buildCustomSubAssemblySchematic, createDefaultSubAssemblySchematic, getRootMainSchematic, isInternalSubRoleConnected, updateSubAssemblyBreadcrumbBar, ensureSubAssembliesInitializedOnSchematic, createDefaultSchematic, createSimIdeStore });
Object.defineProperties(window, {
  WOKWI_BOARDS: { configurable: true, get: () => WOKWI_BOARDS, set: (v) => simideWindowValue("WOKWI_BOARDS", v) },
  OLED_ERROR_REF: { configurable: true, get: () => OLED_ERROR_REF, set: (v) => simideWindowValue("OLED_ERROR_REF", v) },
  simState: { configurable: true, get: () => simState, set: (v) => simideWindowValue("simState", v) },
  SUB_ASSEMBLY_CATALOG_META: { configurable: true, get: () => SUB_ASSEMBLY_CATALOG_META, set: (v) => simideWindowValue("SUB_ASSEMBLY_CATALOG_META", v) },
  _origCreateDefaultSchematic: { configurable: true, get: () => _origCreateDefaultSchematic, set: (v) => simideWindowValue("_origCreateDefaultSchematic", v) },
  currentSchematic: { configurable: true, get: () => currentSchematic, set: (v) => { currentSchematic = v; } },
  useEditorStore: { configurable: true, get: () => useEditorStore, set: (v) => simideWindowValue("useEditorStore", v) },
  useSimulatorStore: { configurable: true, get: () => useSimulatorStore, set: (v) => simideWindowValue("useSimulatorStore", v) },
  useProjectStore: { configurable: true, get: () => useProjectStore, set: (v) => simideWindowValue("useProjectStore", v) },
  useElectricalStore: { configurable: true, get: () => useElectricalStore, set: (v) => simideWindowValue("useElectricalStore", v) },
  useVfsStore: { configurable: true, get: () => useVfsStore, set: (v) => simideWindowValue("useVfsStore", v) },
  SimIdeStores: { configurable: true, get: () => SimIdeStores, set: (v) => simideWindowValue("SimIdeStores", v) },
});
// SimIDE Studio v3.0 — Module 02: MCU Boards, State, Sub-Assembly Presets & Pinout Specs
    // ========================================================================
    // 1. KATALOG LENGKAP 27 BOARD RESMI WOKWI
    // ========================================================================
    export const WOKWI_BOARDS = [
      { id: "simide-arduino-mega", name: "Arduino Mega 2560 (ATmega2560)", family: "AVR (avr8js)", element: "wokwi-arduino-mega", pioBoard: "megaatmega2560", pioPlatform: "atmelavr", fwExt: ".hex" },
      { id: "simide-arduino-uno", name: "Arduino Uno R3 (ATmega328P)", family: "AVR (avr8js)", element: "wokwi-arduino-uno", pioBoard: "uno", pioPlatform: "atmelavr", fwExt: ".hex" },
      { id: "simide-arduino-nano", name: "Arduino Nano (ATmega328P)", family: "AVR (avr8js)", element: "wokwi-arduino-nano", pioBoard: "nanoatmega328", pioPlatform: "atmelavr", fwExt: ".hex" },
      { id: "simide-attiny85", name: "ATtiny85 (8-pin AVR)", family: "AVR (avr8js)", element: "wokwi-attiny85", pioBoard: "attiny85", pioPlatform: "atmelavr", fwExt: ".hex" },
      { id: "board-esp32-c3-devkitm-1", name: "ESP32-C3-DevKitM-1 (Bridge Mega 1)", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-c3-devkitm-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "simide-esp32-devkit-v1", name: "ESP32 DevKit V1 (Bridge Mega 2 / DK1)", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32dev", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-s3-devkitc-1", name: "ESP32-S3-DevKitC-1 (Mega 4 / Mega 6)", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-s3-devkitc-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-devkit-c-v4", name: "ESP32-DevKitC V4 (Official)", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32dev", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-c3-rust-1", name: "ESP32-C3-DevKit-RUST-1", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-c3-devkitm-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-c5-devkitc-1", name: "ESP32-C5-DevKitC-1", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-c6-devkitc-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-c6-devkitc-1", name: "ESP32-C6-DevKitC-1", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-c6-devkitc-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-c61-devkitc-1", name: "ESP32-C61-DevKitC-1", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-c6-devkitc-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-h2-devkitm-1", name: "ESP32-H2-DevKitM-1", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-h2-devkitm-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-s2-devkitm-1", name: "ESP32-S2-DevKitM-1", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-s2-saola-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-franzininho-wifi", name: "Franzininho WiFi (ESP32-S2)", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "franzininho_wifi_esp32s2", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-s31-function-coreboard-1", name: "ESP32-S31 Coreboard", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-s3-devkitc-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp-mosaico", name: "ESP Mosaico (ESP32-S31)", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-s3-devkitc-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-esp32-p4-preview", name: "ESP32-P4 Function EV", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "esp32-s3-devkitc-1", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-xiao-esp32-c3", name: "Seeed Studio XIAO ESP32-C3", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "seeed_xiao_esp32c3", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-xiao-esp32-c6", name: "Seeed Studio XIAO ESP32-C6", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "seeed_xiao_esp32c6", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "board-xiao-esp32-s3", name: "Seeed Studio XIAO ESP32-S3", family: "ESP32 Family", element: "wokwi-esp32-devkit-v1", pioBoard: "seeed_xiao_esp32s3", pioPlatform: "espressif32", fwExt: ".bin" },
      { id: "simide-pi-pico", name: "Raspberry Pi Pico (RP2040)", family: "RP2040 / RP2350", element: "wokwi-pi-pico", pioBoard: "pico", pioPlatform: "raspberrypi", fwExt: ".uf2" },
      { id: "board-pi-pico-w", name: "Raspberry Pi Pico W (WiFi)", family: "RP2040 / RP2350", element: "wokwi-pi-pico", pioBoard: "rpipicow", pioPlatform: "raspberrypi", fwExt: ".uf2" },
      { id: "board-pi-pico-2", name: "Raspberry Pi Pico 2 (RP2350)", family: "RP2040 / RP2350", element: "wokwi-pi-pico", pioBoard: "rpipico2", pioPlatform: "raspberrypi", fwExt: ".uf2" },
      { id: "board-pi-pico-2w", name: "Raspberry Pi Pico 2 W", family: "RP2040 / RP2350", element: "wokwi-pi-pico", pioBoard: "rpipico2w", pioPlatform: "raspberrypi", fwExt: ".uf2" },
      { id: "board-st-nucleo-c031c6", name: "STM32 Nucleo-64 (STM32C031C6)", family: "STM32 ARM", element: "wokwi-arduino-uno", pioBoard: "nucleo_c031c6", pioPlatform: "ststm32", fwExt: ".bin" },
      { id: "board-st-nucleo-l031k6", name: "STM32 Nucleo-32 (STM32L031K6)", family: "STM32 ARM", element: "wokwi-arduino-nano", pioBoard: "nucleo_l031k6", pioPlatform: "ststm32", fwExt: ".bin" },
      { id: "board-stm32-bluepill", name: "STM32 Bluepill (STM32F103C8)", family: "STM32 ARM", element: "wokwi-arduino-nano", pioBoard: "bluepill_f103c8", pioPlatform: "ststm32", fwExt: ".bin" }
    ];

    export const OLED_ERROR_REF = {
      "SENSOR1 ERR": { judul: "SENSOR 1 RUSAK", saran: "Cek kabel sensor 1" },
      "SENSOR2 ERR": { judul: "SENSOR 2 RUSAK", saran: "Cek kabel sensor 2" },
      "SENSOR1&2 ERR": { judul: "SENSOR 1&2 RUSAK", saran: "Cek 2 sensor US" },
      "BOTH SENSOR FAIL": { judul: "SENSOR MATI", saran: "Cek 2 sensor US" },
      "FLOW_A ERR": { judul: "FLOW A GAGAL", saran: "Cek flow switch A" }, // simide-allow-id
      "FLOW_B ERR": { judul: "FLOW B GAGAL", saran: "Cek flow switch B" }, // simide-allow-id
      "FLOW_C ERR": { judul: "FLOW C GAGAL", saran: "Cek flow switch C" }, // simide-allow-id
      "TRANSFER_A PERMANENT FAIL": { judul: "POMPA A GAGAL", saran: "Cek pompa A & flow" }, // simide-allow-id
      "TRANSFER_B PERMANENT FAIL": { judul: "POMPA B GAGAL", saran: "Cek pompa B & flow" }, // simide-allow-id
      "TR_LAB_A PERMANENT FAIL": { judul: "POMPA A GAGAL", saran: "Cek pompa A & flow" }, // simide-allow-id
      "TR_LAB_B PERMANENT FAIL": { judul: "POMPA B GAGAL", saran: "Cek pompa B & flow" }, // simide-allow-id
      "RADAR_STUCK_OFF": { judul: "RADAR MACET OFF", saran: "Cek sensor radar" },
      "RADAR_STUCK_ON": { judul: "RADAR MACET ON", saran: "Cek sensor radar" },
      "PUMP_A_PERMANENT_FAIL": { judul: "POMPA A GAGAL PRM", saran: "Cek fisik pompa A" }, // simide-allow-id
      "PUMP_B_PERMANENT_FAIL": { judul: "POMPA B GAGAL PRM", saran: "Cek fisik pompa B" }, // simide-allow-id
      "BOTH_PUMPS_FAIL": { judul: "KEDUA POMPA GAGAL", saran: "Cek suplai & pompa" }, // simide-allow-id
      "FLOW_SWITCH_A_SUSPECT": { judul: "FLOW SW A CURIGA", saran: "Cek flow switch A" },
      "PUMP_COLLISION": { judul: "TABRAKAN POMPA", saran: "EMERGENCY STOP!" },
      "LEVEL KRITIS": { judul: "AIR KRITIS", saran: "Cek Ground Tank" },
      "OVERFILL": { judul: "TANDON PENUH", saran: "Matikan pompa inlet" },
      "RTC ERROR": { judul: "RTC I2C PUTUS", saran: "Cek pin SDA 20/SCL 21" }
    };

    // ========================================================================
    // 2. STATE ENGINE SIMULATOR & PER-SENSOR INDEPENDENT READINGS
    // ========================================================================
    export const simState = {
      running: true,
      speed: 1,
      physics: true,
      autoFlow: true,
      autoPushHttp: true,
      activePreset: "mega1",
      activeBoardId: "simide-arduino-mega",
      uptimeSec: 0,
      heartbeatIdx: 0,
      dashboardUrl: "http://127.0.0.1:5050",
      // Served by simide_bridge.py → talk to the same origin (any --control-port); file:// → default port.
      bridgeUrl: (typeof location !== "undefined" && /^https?:$/.test(location.protocol)) ? location.origin : "http://127.0.0.1:5055",
      bridgeConnected: false,
      zoom: 1.0,
      ercMode: "hybrid", // "snapshot" | "dynamic" | "hybrid"
      showAllBoardPins: false,
      isCanvasFullscreen: false,
      snapshotBaseline: null,
      dynamicInoConnections: [],
      // Neutral firmware slots (same keys/shape that consumers expect). Real sketches come from the
      // project tree the bridge loads from projects/ at runtime; the former built-in sample firmware now
      // lives in assets/examples/groundtank/firmware/ and is loaded only on explicit request
      // via window.simideLoadExampleAsset().
      firmwareFiles: {
        "mega1_ino": { "filename": "sketch_mega1.ino", "board_id": "simide-arduino-mega", "code": "void setup() {}\nvoid loop() {}\n" },
        "esp32c3_ino": { "filename": "sketch_esp32c3.ino", "board_id": "board-esp32-c3-devkitm-1", "code": "void setup() {}\nvoid loop() {}\n" },
        "mega2_ino": { "filename": "sketch_mega2.ino", "board_id": "simide-arduino-mega", "code": "void setup() {}\nvoid loop() {}\n" },
        "esp32dk_ino": { "filename": "sketch_esp32_devkit.ino", "board_id": "simide-esp32-devkit-v1", "code": "void setup() {}\nvoid loop() {}\n" }
      },
      selectedPartId: null,
      selectedWireIdx: null,
      wiringFromPin: null, // { partId, pin }

      mega1: {
        node_id: "ESP32_1",
        location: "GROUND_TANK",
        fw_version: "v22.8",
        gl: 165.0,
        us1_level_cm: 165.0,
        us2_level_cm: 165.0,
        us1_fail_streak: 0,
        us2_fail_streak: 0,
        us1_good_streak: 5,
        us2_good_streak: 5,
        rotation_timer_s: 0,
        sensor_active: 1,
        error_sensor1: 0,
        error_sensor2: 0,
        both_fail: 0,
        flow_a: 0,
        flow_b: 0,
        flow_c: 0,
        toren_kosong: 0,
        pump_sub: 0,
        pump_tr_a: 0,
        pump_tr_b: 0,
        sol_a: 0,
        sol_b: 0,
        error_flow_a: 0,
        error_flow_b: 0,
        error_flow_c: 0,
        state_a: "NORM",
        state_b: "NORM",
        no_flow_timer_a_s: 0,
        no_flow_timer_b_s: 0,
        no_flow_timer_c_s: 0,
        cooldown_timer_a_s: 0,
        cooldown_timer_b_s: 0,
        retry_a: 0,
        retry_b: 0,
        perm_a: 0,
        perm_b: 0,
        high_level: 200,
        low_level: 70,
        safe_level: 50,
        mode: "AUTO",
        cnt: 1,
        error_active: 0,
        alarm_ack: false,
        buzzer_enabled: 1,
        box_temp: 32.5,
        fan_on: 0,
        fan_threshold: 35.0,
        primary_pump: "A",
        error_messages: "",
        error_list: [],
        toren_lt5_level: 152.0,
        toren_lt5_valid: 1,
        toren_lt5_low: 145.0,
        toren_lt5_high: 160.0,
        override_state: "NORMAL",
        override_reason: "normal",
        active_pump: "NONE",
        relay_seri_open: 0,
        relay_paralel_a_closed: 0,
        relay_paralel_b_closed: 0,
        flow_switch_a_suspect: 0,
        flow_switch_b_suspect: 0,
        suspect_a_timer_s: 0,
        retry_max: 2,
        oled_page: 0,
        oled_connected: true,
        rtc_connected: true,
        uart_connected: true,
        uart_tx_connected: true,
        uart_rx_connected: true,
        mega_data_age_s: 1,
        data_src: "MEGA",
        radar_stuck_off_s: 0,
        radar_stuck_on_s: 0,
        flag_radar_stuck_off: false,
        flag_radar_stuck_on: false,
        flag_pump_collision: false,
        esp32_temp: 46.2,
        esp32_temp_ok: 1,
        esp32_fan_on: 0,
        esp32_fan_mode: "AUTO",
        esp32_fan_threshold: 55.0,
        esp32_temp_alarm: 0,
        esp32_temp_alarm_ack: 0,
        esp32_temp_alarm_th: 60.0,
        wifi_rssi: -61
      },

      mega2: {
        node_id: "ESP32_2",
        location: "TOREN_LANTAI_5",
        gl: 152.0,
        us1_level_cm: 152.0,
        us2_level_cm: 152.0,
        us1_fail_streak: 0,
        us2_fail_streak: 0,
        ground_level: 165.0,
        water_level_cm: 152,
        water_level_pct: 76,
        high_level: 175,
        low_level: 70,
        safe_level: 50,
        sensor_active: 1,
        error_sensor1: 0,
        error_sensor2: 0,
        both_fail: 0,
        pressure_switch: 0,
        flow_tr_lab_a: 0,
        flow_tr_lab_b: 0,
        pump_tr_lab_a: 0,
        pump_tr_lab_b: 0,
        sol_tr_lab_a: 0,
        sol_tr_lab_b: 0,
        error_flow_tr_lab_a: 0,
        error_flow_tr_lab_b: 0,
        state_tr_lab_a: "NORM",
        state_tr_lab_b: "NORM",
        no_flow_timer_a_s: 0,
        no_flow_timer_b_s: 0,
        retry_tr_lab_a: 0,
        retry_tr_lab_b: 0,
        perm_tr_lab_a: 0,
        perm_tr_lab_b: 0,
        primary_pump: "A",
        box_temp: 31.8,
        fan_on: 0,
        fan_threshold: 35.0,
        mode: "AUTO",
        cnt: 1,
        error_active: 0,
        alarm_ack: false,
        error_messages: "",
        error_list: [],
        oled_page: 0,
        oled_connected: true,
        rtc_connected: true,
        uart_connected: true,
        uart_tx_connected: true,
        uart_rx_connected: true,
        mega_data_age_s: 1,
        data_src: "MEGA",
        esp32_temp: 38.4,
        esp32_temp_ok: 1,
        esp32_fan_on: 0,
        esp32_fan_mode: "AUTO",
        esp32_fan_threshold: 45.0,
        esp32_temp_alarm: 0,
        esp32_temp_alarm_ack: 0,
        esp32_temp_alarm_th: 55.0,
        wifi_rssi: -64
      },

      extraNodes: {
        dk1: { name: "Toren Toilet Lt.5 (DK1)", location: "TOREN_TOILET_DK", board: "simide-esp32-devkit-v1", gl: 72.0, max: 90, pumpA: 0, pumpB: 0, flow3: 12.4, flow4: 8.6, temp: 44.5, rssi: -65, enabled: false },
        mega4: { name: "Toren Softener + Supply Coating", location: "TOREN_SOFTENER", board: "board-esp32-s3-devkitc-1", gl: 82.0, gl2: 78.0, max: 100, pumpA: 0, pumpB: 0, pumpC: 1, pumpD: 0, temp: 45.1, rssi: -62, enabled: false },
        mega5: { name: "Toren RO", location: "TOREN_RO", board: "simide-esp32-devkit-v1", gl: 94.0, max: 120, pumpA: 0, pumpB: 0, pumpC: 1, pumpD: 0, temp: 44.8, rssi: -63, enabled: false },
        mega6: { name: "Toren Dmin", location: "TOREN_DMIN", board: "board-esp32-s3-devkitc-1", gl: 98.0, max: 120, pumpA: 0, pumpB: 0, pumpC: 1, pumpD: 0, temp: 45.4, rssi: -61, enabled: false },
        ext_flow: { name: "Outlet Softener & RO (Ext Flow)", location: "SOFTENER_RO_OUTLET_EXT", board: "simide-esp32-devkit-v1", flowSoft: 14.5, flowRo: 6.2, volSoft: 1250.0, volRo: 340.0, temp: 43.0, rssi: -63, enabled: false }
      }
    };

    // ========================================================================
    // 3. DEFAULT INTERACTIVE SCHEMATICS (MEGA 1 & MEGA 2) + PIN DEFINITIONS
    // ========================================================================
    // ========================================================================
    // 3B. HIERARCHICAL SUB-ASSEMBLY SCHEMATICS GENERATOR (DETAILED INTERNAL WIRING)
    // ========================================================================
    export const SUB_ASSEMBLY_CATALOG_META = {
      btn_panel: {
        sub_id: "btn_panel",
        filename: "sub_operator_panel.json",
        title: "Operator Pushbutton & Pilot Station",
        shortTitle: "Operator Station",
        icon: "🎛️"
      },
      relay_pumps: {
        sub_id: "relay_pumps",
        filename: "sub_relay_pumps.json",
        title: "Pump Contactor & Motor Power Panel",
        shortTitle: "Pump Contactors",
        icon: ""
      },
      relay_failover: {
        sub_id: "relay_failover",
        filename: "sub_relay_failover.json",
        title: "3x Failover Interlock Relay Matrix",
        shortTitle: "Failover Relays",
        icon: ""
      },
      pwr1: {
        sub_id: "pwr1",
        filename: "sub_power_supply.json",
        title: "Industrial Multi-Rail DC Power Supply",
        shortTitle: "Power Supply",
        icon: "🔋"
      }
    };

    export function isPartSubAssembly(part) {
      if (!part) return false;
      if (part.sub_schematic && Array.isArray(part.sub_schematic.parts)) return true;
      if (SUB_ASSEMBLY_CATALOG_META[part.id]) return true;
      if (part.type === "part-operator-panel" || part.type === "part-power-supply" || part.type === "part-sub-assembly") return true;
      return false;
    }

    export function getSubAssemblyMetaForPart(part) {
      if (!part) return null;
      if (SUB_ASSEMBLY_CATALOG_META[part.id]) {
        const base = SUB_ASSEMBLY_CATALOG_META[part.id];
        return {
          sub_id: part.id,
          filename: part.sub_file || base.filename,
          title: part.label || base.title,
          shortTitle: base.shortTitle,
          icon: base.icon
        };
      }
      if (part.type === "part-operator-panel") {
        return { sub_id: part.id, filename: part.sub_file || `sub_${part.id}.json`, title: part.label || "Operator Pushbutton & Pilot Station", shortTitle: part.label ? part.label.slice(0, 18) : part.id, icon: "🎛️" };
      }
      if (part.type === "part-power-supply") {
        return { sub_id: part.id, filename: part.sub_file || `sub_${part.id}.json`, title: part.label || "Industrial Multi-Rail Power Supply", shortTitle: part.label ? part.label.slice(0, 18) : part.id, icon: "🔋" };
      }
      if (part.type === "part-sub-assembly" || part.sub_schematic) {
        const cleanTitle = (part.label || part.id).replace(/^\s*/, "");
        const shortT = cleanTitle.length > 18 ? cleanTitle.slice(0, 18) + "…" : cleanTitle;
        return {
          sub_id: part.id,
          filename: part.sub_file || `sub_${part.id.replace(/^sub_/, "")}.json`,
          title: cleanTitle,
          shortTitle: shortT,
          icon: ""
        };
      }
      return null;
    }

    export function buildCustomSubAssemblySchematic(subId, title, filename, pinNamesList) {
      const cleanPins = (Array.isArray(pinNamesList) && pinNamesList.length > 0)
        ? pinNamesList.map(x => String(x).trim()).filter(Boolean)
        : ["VCC_5V", "GND_0V", "IN_1", "IN_2", "OUT_1", "OUT_2"];
      const tbH = Math.max(180, cleanPins.length * 38 + 45);
      const tbPins = cleanPins.map((pName, idx) => ({
        name: pName,
        side: "right",
        offset: 36 + idx * 36,
        desc: `External Harness Pin ${pName} (Synced with Main Schematic)`
      }));
      return {
        version: 1,
        author: `Sandi Widigdo - SimIDE Sub-Assembly (${title})`,
        editor: "simide",
        sub_id: subId,
        sub_file: filename,
        parts: [
          {
            type: "part-terminal-block",
            id: "tb_ext",
            label: `TB_EXT (${title} Interface Strip)`,
            top: 45,
            left: 40,
            w: 215,
            h: tbH,
            attrs: { strip: "X-EXT", poles: String(cleanPins.length), isInterfaceStrip: "1" },
            pins: tbPins
          }
        ],
        connections: []
      };
    }

    export function createDefaultSubAssemblySchematic(subKey, preset = "mega1") {
      const isMega2 = (preset === "mega2");

      // 1. OPERATOR PUSHBUTTON & PILOT STATION SUB-ASSEMBLY (btn_panel)
      if (subKey === "btn_panel" || subKey.startsWith("operator_panel")) {
        return SIMIDE_EXAMPLE_SCHEMATICS["sub_operator_panel"]({ subKey, isMega2 });
      }

      // 2. PUMP CONTACTOR & MOTOR POWER PANEL SUB-ASSEMBLY (relay_pumps)
      if (subKey === "relay_pumps") {
        return SIMIDE_EXAMPLE_SCHEMATICS["sub_relay_pumps"]({ isMega2 });
      }

      // 3. 3x FAILOVER INTERLOCK RELAY MATRIX SUB-ASSEMBLY (relay_failover)
      if (subKey === "relay_failover") {
        return SIMIDE_EXAMPLE_SCHEMATICS["sub_relay_failover"]();
      }

      // 4. INDUSTRIAL MULTI-RAIL DC POWER SUPPLY SUB-ASSEMBLY (pwr1)
      return SIMIDE_EXAMPLE_SCHEMATICS["sub_power_supply"]({ subKey });
    }

    /** @returns {SimideSchematic} the node's main schematic (not a sub-assembly) */
    export function getRootMainSchematic() {
      if (simState.activeSubAssemblyId && simState.mainSchematicRef) {
        return simState.mainSchematicRef;
      }
      return currentSchematic;
    }

    export function isInternalSubRoleConnected(subPartId, subRolesList, requiredPartIds = []) {
      const rootSchem = getRootMainSchematic();
      if (!rootSchem || !Array.isArray(rootSchem.parts)) return true;
      const parentPart = rootSchem.parts.find(p => p.id === subPartId);
      if (!parentPart || !parentPart.sub_schematic) return true;
      const subSchem = parentPart.sub_schematic;
      for (const reqPid of requiredPartIds) {
        if (!subSchem.parts.some(p => p.id === reqPid)) return false;
      }
      for (const r of subRolesList) {
        const conn = (subSchem.connections || []).find(c => c[4] && c[4].role === r);
        if (!conn || conn[4].cut) return false;
      }
      return true;
    }

    export function updateSubAssemblyBreadcrumbBar() {
      const rootSchem = getRootMainSchematic();
      ensureSubAssembliesInitializedOnSchematic(rootSchem, simState.activePreset === "mega2" ? "mega2" : "mega1");
      const btnMain = document.getElementById("crumbMainSchematicBtn");
      const nodeSel = document.getElementById("crumbNodeSelect");
      const subSel = document.getElementById("crumbSubAssemblySelect");
      const sep = document.getElementById("crumbSubSeparator");
      const actName = document.getElementById("crumbActiveSubName");
      const quickBox = document.getElementById("crumbQuickSubLinks");

      const targetMap = (typeof getDynamicTargetLabelMap === "function")
        ? getDynamicTargetLabelMap()
        : {};
      const nodes = simState.projectTree?.nodes || [];
      const activeNode = nodes.find(n => n.id === simState.projectTree?.active_node_id) || nodes[0];
      const activeNodeName = activeNode ? activeNode.name : (simState.activePreset === "mega2" ? "mega2_toren_lantai5_v26" : "mega1_groundtank_v22_8");

      if (nodeSel && nodes.length > 0) {
        nodeSel.innerHTML = nodes.map(n => {
          const isOnline = ((n.ino_file || "").trim() !== "" || (n.companion_ino_file || "").trim() !== "" || (n.diagram_file || "").trim() !== "");
          const tLbl = targetMap[n.target_key] || "";
          return `<option value="${(simideEscapeAttr||String)(n.id)}">${isOnline ? "[ON]" : "[OFF]"} ${(simideEscapeHtml||String)(n.name)}${tLbl ? ` (${(simideEscapeHtml||String)(tLbl)})` : ""}</option>`;
        }).join("");
        if (activeNode) nodeSel.value = activeNode.id;
      }

      if (btnMain) {
        btnMain.textContent = "⬅ Main sheet";
        btnMain.title = `Back to the main sheet of ${activeNodeName} (${activeNode?.diagram_file || "diagram.json"})`;
      }

      const subParts = (rootSchem.parts || []).filter(p => isPartSubAssembly(p));
      if (subSel) {
        const mainDiagFile = activeNode?.diagram_file || "diagram.json";
        const opts = [`<option value="">Main sheet (${(simideEscapeHtml||String)(mainDiagFile)})</option>`];
        subParts.forEach(sp => {
          const m = getSubAssemblyMetaForPart(sp);
          opts.push(`<option value="${(simideEscapeAttr||String)(sp.id)}">${(simideEscapeHtml||String)(m.shortTitle)} (${(simideEscapeHtml||String)(m.filename)})</option>`);
        });
        subSel.innerHTML = opts.join("");
        subSel.value = simState.activeSubAssemblyId || "";
      }

      // UX-10 (P90): one way back = the "⬅ Main sheet" breadcrumb (visible only inside a sub-assembly) + the dropdown.
      btnMain?.classList.toggle("hidden", !simState.activeSubAssemblyId);
      sep?.classList.add("hidden");
      actName?.classList.add("hidden");
      if (quickBox) {
        quickBox.innerHTML = "";
        quickBox.classList.add("hidden");
      }
    }

    window.handleCrumbSubAssemblySelectChange = function(subPartId) {
      if (!subPartId || subPartId === "main") {
        if (simState.activeSubAssemblyId) {
          closeSubAssemblyView();
        }
      } else {
        openSubAssemblyView(subPartId);
      }
    };

    // Request 56: a sub-assembly page still carrying the generated title ("Page 1 — Main Circuit") is named after the
    // sub-assembly, so its title block / PDF bookmark say what the page shows.
    window.simideNameSubAssemblyPages = simideBind__("simideNameSubAssemblyPages", function (hostPart) {
      const sub = hostPart && hostPart.sub_schematic;
      if (!sub || !Array.isArray(sub.parts)) return;
      if (typeof ensureSchematicPagesInitialized === "function") ensureSchematicPagesInitialized(sub);
      (sub.schemPages || []).forEach((pg, i, all) => {
        if (pg && /^Page \d+( — Main Circuit)?$/.test(String(pg.title || "").trim())) pg.title = String(hostPart.label || hostPart.id) + (all.length > 1 ? ` (${i + 1})` : "");
      });
    });
    window.openSubAssemblyView = simideBind__("openSubAssemblyView", function(subPartId) {
      const rootSchem = getRootMainSchematic();
      ensureSubAssembliesInitializedOnSchematic(rootSchem, simState.activePreset === "mega2" ? "mega2" : "mega1");
      let targetPart = (rootSchem.parts || []).find(p => p.id === subPartId);
      if (!targetPart && subPartId === "relay_failover") {
        const unifiedRelay = (rootSchem.parts || []).find(p => p.id === "relay_pumps");
        if (unifiedRelay) {
          if (!unifiedRelay.failover_sub_schematic || !Array.isArray(unifiedRelay.failover_sub_schematic.parts)) {
            unifiedRelay.failover_sub_schematic = createDefaultSubAssemblySchematic("relay_failover", simState.activePreset === "mega2" ? "mega2" : "mega1");
          }
          simState.mainSchematicRef = rootSchem;
          simState.activeSubAssemblyId = "relay_failover";
          currentSchematic = unifiedRelay.failover_sub_schematic;
          simState.selectedPartId = null;
          simState.selectedWireIdx = null;
          document.getElementById("componentPopover")?.classList.add("hidden");
          document.getElementById("wirePopover")?.classList.add("hidden");
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          evaluateCircuitVerification();
          if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
          if (typeof centerViewportOnSchematic === "function") {
            setTimeout(() => centerViewportOnSchematic(false), 20);
          }
          showToast("Opened Sub-Assembly: 3x Failover Interlock Matrix (sub_relay_failover.json)", "info");
          return;
        }
      }
      if (!targetPart) {
        showToast(`Sub-assembly '${subPartId}' not found on main schematic`, "warn");
        return;
      }
      if (!targetPart.sub_schematic || !Array.isArray(targetPart.sub_schematic.parts)) {
        targetPart.sub_schematic = createDefaultSubAssemblySchematic(subPartId, simState.activePreset === "mega2" ? "mega2" : "mega1");
      }
      simState.mainSchematicRef = rootSchem;
      simState.activeSubAssemblyId = subPartId;
      currentSchematic = targetPart.sub_schematic;
      simideNameSubAssemblyPages(targetPart);
      simState.selectedPartId = null;
      simState.selectedWireIdx = null;
      document.getElementById("componentPopover")?.classList.add("hidden");
      document.getElementById("wirePopover")?.classList.add("hidden");

      const jsonSheetSel = document.getElementById("jsonSheetSelect");
      if (jsonSheetSel) jsonSheetSel.value = subPartId;

      syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
      evaluateCircuitVerification();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof centerViewportOnSchematic === "function") {
        setTimeout(() => centerViewportOnSchematic(false), 20);
      }
      const meta = getSubAssemblyMetaForPart(targetPart);
      showToast(`Opened Sub-Assembly: ${meta ? meta.title : subPartId}`, "info");
    });

    window.closeSubAssemblyView = simideBind__("closeSubAssemblyView", function() {
      if (!simState.activeSubAssemblyId) return;
      if (simState.mainSchematicRef) {
        currentSchematic = simState.mainSchematicRef;
      }
      simState.activeSubAssemblyId = null;
      simState.selectedPartId = null;
      simState.selectedWireIdx = null;
      document.getElementById("componentPopover")?.classList.add("hidden");
      document.getElementById("wirePopover")?.classList.add("hidden");

      const jsonSheetSel = document.getElementById("jsonSheetSelect");
      if (jsonSheetSel) jsonSheetSel.value = "main";

      syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
      evaluateCircuitVerification();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof centerViewportOnSchematic === "function") {
        setTimeout(() => centerViewportOnSchematic(false), 20);
      }
      showToast("Returned to Main sheet", "info");
    });

    export function ensureSubAssembliesInitializedOnSchematic(schemObj, preset = "mega1") {
      if (!schemObj || !Array.isArray(schemObj.parts)) return schemObj;
      schemObj.parts.forEach(p => {
        if (isPartSubAssembly(p)) {
          const meta = getSubAssemblyMetaForPart(p);
          if (meta) {
            p.sub_file = p.sub_file || meta.filename;
            if (!p.sub_schematic || !Array.isArray(p.sub_schematic.parts)) {
              p.sub_schematic = createDefaultSubAssemblySchematic(p.id, preset);
            }
          }
        }
      });
      return schemObj;
    }

    /** @param {string} preset @returns {SimideSchematic} */
    export function createDefaultSchematic(preset) {
      if (preset === "blank") {
        return {
          version: 1,
          author: "Sandi Widigdo - SimIDE Blank Canvas",
          editor: "simide",
          parts: [],
          connections: []
        };
      }
      if (preset === "mega2") {
        return SIMIDE_EXAMPLE_SCHEMATICS["mega2"]();
      }

      // Default: Mega 1 Ground Tank v22.8 + Power Supply Chain (Adaptor >5V -> Step-Down 5V) + Logic Level Shifter + RS485 -> ESP32-C3 Bridge
      return SIMIDE_EXAMPLE_SCHEMATICS["mega1"]();
    }

    // Automatic schematic upgrader so cached localStorage / old diagram.json files get the Power Supply + Step-Down + Level Shifter + RS485 chain
    window.upgradeSchematicWithPowerAndRs485Chain = simideBind__("upgradeSchematicWithPowerAndRs485Chain", function(schem, presetKey = "mega1") {
      if (!schem || !Array.isArray(schem.parts)) return schem;
      if (schem.strictInoParse || schem.parts.some(p => p.attrs && p.attrs.strictInoParse === "1")) {
        return schem;
      }
      if (presetKey !== "mega1") {
        const mcu2 = schem.parts.find(p => p.id === "mcu1");
        if (mcu2 && (mcu2.top || 0) < 260 && typeof autoArrangeSchematicParts === "function") {
          autoArrangeSchematicParts(schem);
        }
        return schem;
      }
      const espPart = schem.parts.find(p => p.id === "esp_bridge");
      if (espPart) {
        espPart.type = "board-esp32-c3-devkitm-1";
        espPart.label = "ESP32-C3 SuperMini Bridge V13 (WiFi + RS485 + Fan)";
        espPart.w = 108;
        espPart.h = 141;
        espPart.attrs = Object.assign({}, espPart.attrs || {}, { boardModel: "ESP32-C3 SuperMini" });
        espPart.pins = [
          { name: "5",   side: "left",  offset: 16,  desc: "GPIO5 / A5 / SPI MISO (Left Hole 1)" },
          { name: "6",   side: "left",  offset: 31,  desc: "GPIO6 / SPI MOSI (Left Hole 2)" },
          { name: "7",   side: "left",  offset: 46,  desc: "GPIO7 / SPI SS (Left Hole 3)" },
          { name: "8",   side: "left",  offset: 61,  desc: "GPIO8 / I2C SDA / Blue LED (Left Hole 4)" },
          { name: "9",   side: "left",  offset: 77,  desc: "GPIO9 / I2C SCL / BOOT (Left Hole 5)" },
          { name: "10",  side: "left",  offset: 92,  desc: "GPIO10 / General GPIO (Left Hole 6)" },
          { name: "20",  side: "left",  offset: 107, desc: "GPIO20 / UART0 RX (Left Hole 7)" },
          { name: "21",  side: "left",  offset: 122, desc: "GPIO21 / UART0 TX (Left Hole 8)" },
          { name: "5V",  side: "right", offset: 16,  desc: "5V Power Input (Right Hole 1)" },
          { name: "GND", side: "right", offset: 31,  desc: "Common Ground 0V (Right Hole 2)" },
          { name: "3V3", side: "right", offset: 46,  desc: "+3.3V Regulated Output -> Level Shifter LV_3V3 (Right Hole 3)" },
          { name: "4",   side: "right", offset: 61,  desc: "GPIO4 / A4 / SCK / UART1 RX <- RS485 Bus A+ (Right Hole 4)" },
          { name: "3",   side: "right", offset: 77,  desc: "GPIO3 / A3 / UART1 TX -> RS485 Bus B- (Right Hole 5)" },
          { name: "2",   side: "right", offset: 92,  desc: "GPIO2 / A2 / ADC1_CH2 (Right Hole 6)" },
          { name: "1",   side: "right", offset: 107, desc: "GPIO1 / A1 / ADC1_CH1 (Right Hole 7)" },
          { name: "0",   side: "right", offset: 122, desc: "GPIO0 / A0 / XTAL_32K_P (Right Hole 8)" }
        ];
        delete espPart.rotate;
        if (espPart.attrs) delete espPart.attrs.rotate;
      }
      const buckPart = schem.parts.find(p => p.id === "buck_5v");
      if (buckPart) {
        buckPart.w = 210; buckPart.h = 102;
        buckPart.pins = [
          { name: "VIN_PLUS", side: "left", offset: 14, desc: "DC Input >5V (+12V from Adaptor)" },
          { name: "VIN_GND", side: "left", offset: 91, desc: "DC Input Ground (0V)" },
          { name: "VOUT_5V", side: "right", offset: 14, desc: "Regulated +5.0V DC Output -> Terminal Strip +5V Bus" },
          { name: "VOUT_GND", side: "right", offset: 91, desc: "Regulated 0V Ground Output -> Terminal Strip GND Bus" }
        ];
      }
      const llsPart = schem.parts.find(p => p.id === "level_shifter");
      if (llsPart) {
        llsPart.w = 180; llsPart.h = 144;
        llsPart.pins = [
          { name: "HV_TX", side: "top", offset: 18, desc: "HV1 5V TX2 Input (from Mega Pin 16)" },
          { name: "HV_RX", side: "top", offset: 47, desc: "HV2 5V RX2 Output (to Mega Pin 17)" },
          { name: "HV_5V", side: "top", offset: 76, desc: "High Voltage Ref +5.0V (from Mega 5V)" },
          { name: "GND", side: "top", offset: 104, desc: "Common Ground Reference (0V)" },
          { name: "LV_DI", side: "bottom", offset: 18, desc: "LV1 3.3V TX Output -> RS485 DI" },
          { name: "LV_RO", side: "bottom", offset: 47, desc: "LV2 3.3V RX Input <- RS485 RO" },
          { name: "LV_3V3", side: "bottom", offset: 76, desc: "Low Voltage Ref +3.3V (from ESP32-C3 3V3)" }
        ];
      }
      const rs485Part = schem.parts.find(p => p.id === "rs485_mod");
      if (rs485Part) {
        rs485Part.w = 236; rs485Part.h = 88;
        rs485Part.pins = [
          { name: "VCC", side: "left", offset: 21, desc: "RS485 Transceiver VCC (+5V / +3.3V)" },
          { name: "DI_IN", side: "left", offset: 36, desc: "Driver Input (DI / TXD) <- Level Shifter LV_DI" },
          { name: "RO_OUT", side: "left", offset: 51, desc: "Receiver Output (RO / RXD) -> Level Shifter LV_RO" },
          { name: "BUS_A", side: "right", offset: 19, desc: "RS485 Bus A+ -> ESP32-C3 UART1 RX (GPIO4 / Pin 4)" },
          { name: "BUS_B", side: "right", offset: 46, desc: "RS485 Bus B- <- ESP32-C3 UART1 TX (GPIO3 / Pin 3)" },
          { name: "GND", side: "right", offset: 73, desc: "RS485 Ground Reference (0V)" }
        ];
      }
      if (Array.isArray(schem.connections)) {
        schem.connections.forEach(conn => {
          if (!Array.isArray(conn)) return;
          for (let ei = 0; ei < 2; ei++) {
            if (conn[ei] === "esp_bridge:RX4" || conn[ei] === "esp_bridge:IO4" || conn[ei] === "esp_bridge:GPIO4") conn[ei] = "esp_bridge:4";
            if (conn[ei] === "esp_bridge:TX3" || conn[ei] === "esp_bridge:IO3" || conn[ei] === "esp_bridge:GPIO3") conn[ei] = "esp_bridge:3";
          }
        });
      }
      const hasPwr = schem.parts.some(p => p.id === "pwr_adapter");
      const hasBuck = schem.parts.some(p => p.id === "buck_5v");
      const hasLls = schem.parts.some(p => p.id === "level_shifter");
      const hasRs485 = schem.parts.some(p => p.id === "rs485_mod");
      const hasTbDist = schem.parts.some(p => p.id === "tb_pwr_dist");
      const hasUnified8Ch = schem.parts.some(p => p.id === "relay_pumps" && p.attrs && p.attrs.unified8Ch === "1" && p.attrs.pinLayoutVer === "4") && !schem.parts.some(p => p.id === "relay_failover");
      const hasVertOpPanel = schem.parts.some(p => p.id === "btn_panel" && p.type === "part-operator-panel-vertical");
      const hasMccLoad = schem.parts.some(p => p.id === "mcc_load_panel");
      const hasDualSideTb = schem.parts.some(p => p.id === "tb_pwr_dist" && (p.pins || []).some(pin => pin.side === "right"));
      const hasBuck3v3 = schem.parts.some(p => p.id === "buck_3v3");
      const hasMosfetFan = schem.parts.some(p => p.id === "mosfet_fan");
      const hasFanEsp32 = schem.parts.some(p => p.id === "fan_esp32");
      const mcuPart = schem.parts.find(p => p.id === "mcu1");
      if (hasPwr && hasBuck && hasBuck3v3 && hasMosfetFan && hasFanEsp32 && hasLls && hasRs485 && hasTbDist && hasUnified8Ch && hasVertOpPanel && hasMccLoad && hasDualSideTb) {
        const rpPart = schem.parts.find(p => p.id === "relay_pumps");
        if ((mcuPart && (mcuPart.top || 0) < 280) || (rpPart && (rpPart.left || 0) < 1040)) {
          if (typeof autoArrangeSchematicParts === "function") {
            autoArrangeSchematicParts(schem);
          } else {
            const freshPos = createDefaultSchematic("mega1");
            const posMap = {};
            freshPos.parts.forEach(fp => { posMap[fp.id] = { left: fp.left, top: fp.top }; });
            schem.parts.forEach(p => {
              if (posMap[p.id]) { p.left = posMap[p.id].left; p.top = posMap[p.id].top; }
            });
          }
        }
        return schem;
      }

      const fresh = createDefaultSchematic("mega1");
      // Preserve sub_schematic objects on existing sub-assemblies if present
      const existingSubMap = {};
      schem.parts.forEach(p => {
        if (p.sub_schematic) existingSubMap[p.id] = p.sub_schematic;
      });
      fresh.parts.forEach(p => {
        if (existingSubMap[p.id]) p.sub_schematic = existingSubMap[p.id];
      });
      if (Array.isArray(schem.layouts) && schem.layouts.length > 0) {
        fresh.layouts = schem.layouts;
        fresh.active_layout_id = schem.active_layout_id;
      }
      return fresh;
    });
    export const _origCreateDefaultSchematic = createDefaultSchematic;
    // eslint-disable-next-line no-func-assign -- deliberate wrapper: every caller gets sub-assemblies initialised
    createDefaultSchematic = function(preset) {
      const s = _origCreateDefaultSchematic(preset);
      return ensureSubAssembliesInitializedOnSchematic(s, preset === "mega2" ? "mega2" : "mega1");
    };

    export let currentSchematic = createDefaultSchematic("mega1");
    simState.snapshotBaseline = JSON.parse(JSON.stringify(currentSchematic));

    // ========================================================================
    // 2B. ARSITEKTUR 5 STORE TERPISAH (ZUSTAND-STYLE VANILLA + JSDOC CHECKJS)
    //     Reference: https://github.com/davidmonterocrespo24/velxio/blob/master/docs/ARCHITECTURE.md
    //     1. useEditorStore     — Viewport, Zoom, Selection, Wiring, CAD Theme & Sub-Assembly
    //     2. useSimulatorStore  — Runtime Loop, Speed, Physics, Bridge & Node Telemetry (Mega1/Mega2)
    //     3. useProjectStore    — Active Schematic Parts, Connections, Sheets & Undo/Redo History
    //     4. useElectricalStore — Netlist Solver, MCU Pin States, GPIO Matrix & Peripheral Telemetry
    //     5. useVfsStore        — Virtual File System (.ino, diagram.json, Project Tree & Dirty Flags)
    // ========================================================================

    /**
     * Membuat store reaktif bergaya Zustand Vanilla tanpa langkah build (Zero-Build Offline).
     * Mendukung pemanggilan langsung `useStore(selector)` maupun `.getState()`, `.setState()`,
     * `.subscribe()`, `.subscribeSelector()`, `.getHistory()`, dan `.reset()`.
     *
     * @template {Record<string, any>} T
     * @param {string} storeName
     * @param {T} initialState
     * @param {(set: Function, get: () => T, api: any) => Record<string, any>} [actionsFactory]
     * @returns {import('./types').SimIdeStoreApi<T> & ((selector?: (s: T) => any) => any)}
     */
    export function createSimIdeStore(storeName, initialState, actionsFactory) {
      const listeners = new Set();
      const selectorListeners = new Set();
      const history = [];
      const MAX_HISTORY = 50;
      const baseInitial = Object.assign({}, initialState);
      let state = Object.assign({}, initialState);
      let isInternalSync = false;

      const getState = () => state;

      const setState = (partialOrUpdater, actionLabel = 'setState') => {
        const nextPartial = (typeof partialOrUpdater === 'function')
          ? partialOrUpdater(state)
          : partialOrUpdater;
        if (!nextPartial || typeof nextPartial !== 'object') return state;

        let changed = false;
        for (const k of Object.keys(nextPartial)) {
          if (!Object.is(state[k], nextPartial[k])) {
            changed = true;
            break;
          }
        }
        if (!changed) return state;

        const prevState = state;
        state = Object.assign({}, state, nextPartial);

        history.push({
          timestamp: Date.now(),
          action: String(actionLabel || 'setState'),
          patch: nextPartial
        });
        if (history.length > MAX_HISTORY) history.shift();

        if (!isInternalSync && typeof api._onExternalSet === 'function') {
          isInternalSync = true;
          try {
            api._onExternalSet(nextPartial, state, prevState);
          } finally {
            isInternalSync = false;
          }
        }

        listeners.forEach((fn) => {
          try { fn(state, prevState, actionLabel); } catch (err) { console.error(`[${storeName}] listener error:`, err); }
        });

        selectorListeners.forEach((entry) => {
          try {
            const nextSlice = entry.selector(state);
            if (!entry.equalityFn(nextSlice, entry.lastSlice)) {
              const prevSlice = entry.lastSlice;
              entry.lastSlice = nextSlice;
              entry.listener(nextSlice, prevSlice, state);
            }
          } catch (err) {
            console.error(`[${storeName}] selector listener error:`, err);
          }
        });

        return state;
      };

      const subscribe = (listener) => {
        if (typeof listener !== 'function') return () => {};
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      };

      const subscribeSelector = (selector, listener, equalityFn = Object.is) => {
        if (typeof selector !== 'function' || typeof listener !== 'function') return () => {};
        const entry = {
          selector,
          listener,
          equalityFn: typeof equalityFn === 'function' ? equalityFn : Object.is,
          lastSlice: selector(state)
        };
        selectorListeners.add(entry);
        return () => { selectorListeners.delete(entry); };
      };

      const getHistory = () => history.slice();

      const useStoreHook = function(selector) {
        return (typeof selector === 'function') ? selector(state) : state;
      };

      const api = Object.assign(useStoreHook, {
        storeName,
        getState,
        setState,
        subscribe,
        subscribeSelector,
        getHistory,
        _setSilent(patch, actionLabel = 'syncFromLegacy') {
          isInternalSync = true;
          try {
            return setState(patch, actionLabel);
          } finally {
            isInternalSync = false;
          }
        },
        _onExternalSet: null,
        syncFromLegacy: () => state,
        reset: () => {
          const actions = (typeof actionsFactory === 'function') ? actionsFactory(setState, getState, api) : {};
          state = Object.assign({}, baseInitial, actions);
          return state;
        }
      });

      try {
        Object.defineProperty(api, 'name', { value: storeName, configurable: true });
      } catch (_) {}

      if (typeof actionsFactory === 'function') {
        const actions = actionsFactory(setState, getState, api) || {};
        state = Object.assign({}, state, actions);
      }

      return api;
    }

    // ------------------------------------------------------------------------
    // 1. useEditorStore — Kanvas, Zoom, Seleksi, Routing Kabel & Tema CAD
    // ------------------------------------------------------------------------
    /** @type {import('./types').SimIdeStoreApi<import('./types').EditorStoreState>} */
    export const useEditorStore = createSimIdeStore('useEditorStore', {
      zoom: simState.zoom || 1.0,
      panX: 0,
      panY: 0,
      selectedPartId: simState.selectedPartId || null,
      selectedWireIdx: simState.selectedWireIdx !== undefined ? simState.selectedWireIdx : null,
      wiringFromPin: simState.wiringFromPin || null,
      activeSubAssemblyId: simState.activeSubAssemblyId || null,
      ercMode: simState.ercMode || 'hybrid',
      showAllBoardPins: Boolean(simState.showAllBoardPins),
      isCanvasFullscreen: Boolean(simState.isCanvasFullscreen),
      isCanvasPointerDown: Boolean(simState.isCanvasPointerDown),
      pinPlacementMode: (simState.pinPlacementMode && simState.pinPlacementMode !== 'authored') ? simState.pinPlacementMode : 'actual',
      canvasViewMode: simState.canvasViewMode || 'physical',
      showRatsnest: simState.showRatsnest !== false,
      crossProbedNetKey: simState.crossProbedNetKey || null,
      cadTheme: 'dark',
      paperMode: false,
      wireSpacingPx: 10,
      wireClearancePx: 14
    }, (set, get) => ({
      setZoom(zoom) {
        const z = Math.max(0.2, Math.min(4.0, Number(zoom) || 1.0));
        set({ zoom: z }, 'editor/setZoom');
      },
      selectPart(partId) {
        set({ selectedPartId: partId || null, selectedWireIdx: null }, 'editor/selectPart');
      },
      selectWire(wireIdx) {
        set({ selectedWireIdx: wireIdx !== null && wireIdx !== undefined ? Number(wireIdx) : null, selectedPartId: null }, 'editor/selectWire');
      },
      startWiring(pinRef) {
        set({ wiringFromPin: pinRef || null }, 'editor/startWiring');
      },
      cancelWiring() {
        set({ wiringFromPin: null }, 'editor/cancelWiring');
      },
      setErcMode(mode) {
        set({ ercMode: mode || 'hybrid' }, 'editor/setErcMode');
      },
      setShowAllBoardPins(show) {
        set({ showAllBoardPins: Boolean(show) }, 'editor/setShowAllBoardPins');
      },
      setCadTheme(theme) {
        set({ cadTheme: theme || 'dark' }, 'editor/setCadTheme');
      },
      setCanvasViewMode(mode) {
        const nextMode = (mode === 'schematic') ? 'schematic' : 'physical';
        set({ canvasViewMode: nextMode }, 'editor/setCanvasViewMode');
      },
      toggleCanvasViewMode() {
        const nextMode = (get().canvasViewMode === 'schematic') ? 'physical' : 'schematic';
        set({ canvasViewMode: nextMode }, 'editor/toggleCanvasViewMode');
      },
      setShowRatsnest(show) {
        set({ showRatsnest: Boolean(show) }, 'editor/setShowRatsnest');
      },
      setCrossProbedNetKey(netKey) {
        set({ crossProbedNetKey: netKey || null }, 'editor/setCrossProbedNetKey');
      },
      setWireRoutingParams(spacingPx, clearancePx) {
        set({
          wireSpacingPx: Number(spacingPx) || 10,
          wireClearancePx: Number(clearancePx) || 14
        }, 'editor/setWireRoutingParams');
      }
    }));

    useEditorStore._onExternalSet = (patch) => {
      const sharedKeys = ['zoom', 'selectedPartId', 'selectedWireIdx', 'wiringFromPin', 'activeSubAssemblyId', 'ercMode', 'showAllBoardPins', 'isCanvasFullscreen', 'isCanvasPointerDown', 'pinPlacementMode', 'canvasViewMode', 'showRatsnest', 'crossProbedNetKey'];
      sharedKeys.forEach((k) => {
        if (k in patch) simState[k] = patch[k];
      });
    };
    useEditorStore.syncFromLegacy = () => {
      return useEditorStore._setSilent({
        zoom: simState.zoom || 1.0,
        selectedPartId: simState.selectedPartId ?? null,
        selectedWireIdx: simState.selectedWireIdx ?? null,
        wiringFromPin: simState.wiringFromPin ?? null,
        activeSubAssemblyId: simState.activeSubAssemblyId ?? null,
        ercMode: simState.ercMode || 'hybrid',
        showAllBoardPins: Boolean(simState.showAllBoardPins),
        isCanvasFullscreen: Boolean(simState.isCanvasFullscreen),
        isCanvasPointerDown: Boolean(simState.isCanvasPointerDown),
        pinPlacementMode: (simState.pinPlacementMode && simState.pinPlacementMode !== 'authored') ? simState.pinPlacementMode : 'actual',
        canvasViewMode: simState.canvasViewMode || 'physical',
        showRatsnest: simState.showRatsnest !== false,
        crossProbedNetKey: simState.crossProbedNetKey ?? null
      }, 'editor/syncFromLegacy');
    };

    // ------------------------------------------------------------------------
    // 2. useSimulatorStore — Loop Simulasi, Kecepatan, Fisika & Telemetri MCU
    // ------------------------------------------------------------------------
    /** @type {import('./types').SimIdeStoreApi<import('./types').SimulatorStoreState>} */
    export const useSimulatorStore = createSimIdeStore('useSimulatorStore', {
      running: Boolean(simState.running),
      speed: Number(simState.speed || 1),
      physics: Boolean(simState.physics),
      autoFlow: Boolean(simState.autoFlow),
      autoPushHttp: Boolean(simState.autoPushHttp),
      activePreset: simState.activePreset || 'mega1',
      activeBoardId: simState.activeBoardId || 'simide-arduino-mega',
      uptimeSec: Number(simState.uptimeSec || 0),
      heartbeatIdx: Number(simState.heartbeatIdx || 0),
      dashboardUrl: simState.dashboardUrl || 'http://127.0.0.1:5050',
      bridgeUrl: simState.bridgeUrl || 'http://127.0.0.1:5055',
      bridgeConnected: Boolean(simState.bridgeConnected),
      mega1: simState.mega1,
      mega2: simState.mega2,
      extraNodes: simState.extraNodes
    }, (set, get) => ({
      setRunning(running) {
        set({ running: Boolean(running) }, 'simulator/setRunning');
      },
      toggleRunning() {
        const next = !get().running;
        set({ running: next }, 'simulator/toggleRunning');
        return next;
      },
      setSpeed(speed) {
        set({ speed: Math.max(0.1, Math.min(20, Number(speed) || 1)) }, 'simulator/setSpeed');
      },
      setPhysics(enabled) {
        set({ physics: Boolean(enabled) }, 'simulator/setPhysics');
      },
      setActivePreset(preset) {
        set({ activePreset: String(preset || 'mega1') }, 'simulator/setActivePreset');
      },
      setActiveBoardId(boardId) {
        set({ activeBoardId: String(boardId || 'simide-arduino-mega') }, 'simulator/setActiveBoardId');
      },
      updateMega1(patch) {
        if (!patch || typeof patch !== 'object') return;
        Object.assign(simState.mega1, patch);
        set({ mega1: Object.assign({}, simState.mega1) }, 'simulator/updateMega1');
      },
      updateMega2(patch) {
        if (!patch || typeof patch !== 'object') return;
        Object.assign(simState.mega2, patch);
        set({ mega2: Object.assign({}, simState.mega2) }, 'simulator/updateMega2');
      },
      setBridgeConnected(connected) {
        set({ bridgeConnected: Boolean(connected) }, 'simulator/setBridgeConnected');
      }
    }));

    useSimulatorStore._onExternalSet = (patch) => {
      const sharedKeys = ['running', 'speed', 'physics', 'autoFlow', 'autoPushHttp', 'activePreset', 'activeBoardId', 'uptimeSec', 'heartbeatIdx', 'dashboardUrl', 'bridgeUrl', 'bridgeConnected'];
      sharedKeys.forEach((k) => {
        if (k in patch) simState[k] = patch[k];
      });
    };
    useSimulatorStore.syncFromLegacy = () => {
      return useSimulatorStore._setSilent({
        running: Boolean(simState.running),
        speed: Number(simState.speed || 1),
        physics: Boolean(simState.physics),
        autoFlow: Boolean(simState.autoFlow),
        autoPushHttp: Boolean(simState.autoPushHttp),
        activePreset: simState.activePreset || 'mega1',
        activeBoardId: simState.activeBoardId || 'simide-arduino-mega',
        uptimeSec: Number(simState.uptimeSec || 0),
        heartbeatIdx: Number(simState.heartbeatIdx || 0),
        dashboardUrl: simState.dashboardUrl || 'http://127.0.0.1:5050',
        bridgeUrl: simState.bridgeUrl || 'http://127.0.0.1:5055',
        bridgeConnected: Boolean(simState.bridgeConnected),
        mega1: simState.mega1,
        mega2: simState.mega2,
        extraNodes: simState.extraNodes
      }, 'simulator/syncFromLegacy');
    };

    // ------------------------------------------------------------------------
    // 3. useProjectStore — Skematik Aktif, Parts, Connections, Sheets & History
    // ------------------------------------------------------------------------
    /** @type {import('./types').SimIdeStoreApi<import('./types').ProjectStoreState>} */
    export const useProjectStore = createSimIdeStore('useProjectStore', {
      projectName: 'mega1_groundtank_v22_8',
      activePreset: simState.activePreset || 'mega1',
      activeBoardId: simState.activeBoardId || 'simide-arduino-mega',
      parts: Array.isArray(currentSchematic?.parts) ? currentSchematic.parts : [],
      connections: Array.isArray(currentSchematic?.connections) ? currentSchematic.connections : [],
      sheets: Array.isArray(currentSchematic?.sheets) ? currentSchematic.sheets : [],
      activeSheetIdx: Number(currentSchematic?.activeSheetIdx || 0),
      dirty: false,
      undoDepth: 0,
      redoDepth: 0,
      lastModifiedAt: Date.now()
    }, (set, get) => ({
      setSchematic(schem, actionLabel = 'project/setSchematic') {
        if (!schem || typeof schem !== 'object') return;
        currentSchematic = schem;
        set({
          parts: Array.isArray(schem.parts) ? schem.parts : [],
          connections: Array.isArray(schem.connections) ? schem.connections : [],
          sheets: Array.isArray(schem.sheets) ? schem.sheets : [],
          activeSheetIdx: Number(schem.activeSheetIdx || 0),
          dirty: true,
          lastModifiedAt: Date.now()
        }, actionLabel);
        if (typeof renderSchematicCanvas === 'function') renderSchematicCanvas();
      },
      addPart(part) {
        if (!part || !part.id || !currentSchematic) return;
        if (!Array.isArray(currentSchematic.parts)) currentSchematic.parts = [];
        currentSchematic.parts.push(part);
        set({
          parts: currentSchematic.parts.slice(),
          dirty: true,
          lastModifiedAt: Date.now()
        }, 'project/addPart');
        if (typeof renderSchematicCanvas === 'function') renderSchematicCanvas();
      },
      updatePart(partId, patch) {
        if (!partId || !patch || !currentSchematic || !Array.isArray(currentSchematic.parts)) return;
        const target = currentSchematic.parts.find(p => p && p.id === partId);
        if (!target) return;
        if (patch.attrs && typeof patch.attrs === 'object') {
          target.attrs = Object.assign({}, target.attrs || {}, patch.attrs);
          const rest = Object.assign({}, patch);
          delete rest.attrs;
          Object.assign(target, rest);
        } else {
          Object.assign(target, patch);
        }
        set({
          parts: currentSchematic.parts.slice(),
          dirty: true,
          lastModifiedAt: Date.now()
        }, 'project/updatePart');
      },
      removePart(partId) {
        if (!partId || !currentSchematic || !Array.isArray(currentSchematic.parts)) return;
        currentSchematic.parts = currentSchematic.parts.filter(p => p && p.id !== partId);
        if (Array.isArray(currentSchematic.connections)) {
          currentSchematic.connections = currentSchematic.connections.filter(c =>
            Array.isArray(c) && !String(c[0] || '').startsWith(partId + ':') && !String(c[1] || '').startsWith(partId + ':')
          );
        }
        set({
          parts: currentSchematic.parts.slice(),
          connections: Array.isArray(currentSchematic.connections) ? currentSchematic.connections.slice() : [],
          dirty: true,
          lastModifiedAt: Date.now()
        }, 'project/removePart');
        if (typeof renderSchematicCanvas === 'function') renderSchematicCanvas();
      },
      addConnection(conn) {
        if (!Array.isArray(conn) || conn.length < 2 || !currentSchematic) return;
        if (!Array.isArray(currentSchematic.connections)) currentSchematic.connections = [];
        currentSchematic.connections.push(conn);
        set({
          connections: currentSchematic.connections.slice(),
          dirty: true,
          lastModifiedAt: Date.now()
        }, 'project/addConnection');
        if (typeof renderSchematicCanvas === 'function') renderSchematicCanvas();
      },
      removeConnection(wireIdx) {
        if (!currentSchematic || !Array.isArray(currentSchematic.connections)) return;
        if (wireIdx < 0 || wireIdx >= currentSchematic.connections.length) return;
        currentSchematic.connections.splice(wireIdx, 1);
        set({
          connections: currentSchematic.connections.slice(),
          dirty: true,
          lastModifiedAt: Date.now()
        }, 'project/removeConnection');
        if (typeof renderSchematicCanvas === 'function') renderSchematicCanvas();
      },
      markDirty(dirty = true) {
        set({ dirty: Boolean(dirty), lastModifiedAt: Date.now() }, 'project/markDirty');
      }
    }));

    useProjectStore.syncFromLegacy = () => {
      const activeNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
      const projName = activeNode?.name || (simState.activePreset === 'mega2' ? 'mega2_toren_lantai5_v26' : 'mega1_groundtank_v22_8');
      return useProjectStore._setSilent({
        projectName: projName,
        activePreset: simState.activePreset || 'mega1',
        activeBoardId: simState.activeBoardId || 'simide-arduino-mega',
        parts: Array.isArray(currentSchematic?.parts) ? currentSchematic.parts : [],
        connections: Array.isArray(currentSchematic?.connections) ? currentSchematic.connections : [],
        sheets: Array.isArray(currentSchematic?.sheets) ? currentSchematic.sheets : [],
        activeSheetIdx: Number(currentSchematic?.activeSheetIdx || 0),
        undoDepth: Array.isArray(window._schemUndoStack) ? window._schemUndoStack.length : 0,
        redoDepth: Array.isArray(window._schemRedoStack) ? window._schemRedoStack.length : 0
      }, 'project/syncFromLegacy');
    };

    // ------------------------------------------------------------------------
    // 4. useElectricalStore — Netlist Solver, Pin States, GPIO Matrix & LEDC
    // ------------------------------------------------------------------------
    /** @type {import('./types').SimIdeStoreApi<import('./types').ElectricalStoreState>} */
    export const useElectricalStore = createSimIdeStore('useElectricalStore', {
      netValues: {},
      analogNetValues: {},
      pinToNet: {},
      peripheralState: {},
      gpioMatrixRoutes: {},
      ledcChannels: [],
      shortCircuitDetected: false,
      unpoweredPartIds: [],
      lastEvaluatedAt: 0
    }, (set, get) => ({
      publishSolverSnapshot(snapshot) {
        if (!snapshot || typeof snapshot !== 'object') return;
        set({
          netValues: snapshot.netValues || get().netValues,
          analogNetValues: snapshot.analogNetValues || get().analogNetValues,
          pinToNet: snapshot.pinToNet || get().pinToNet,
          peripheralState: snapshot.peripheralState || get().peripheralState,
          gpioMatrixRoutes: snapshot.gpioMatrixRoutes || get().gpioMatrixRoutes,
          ledcChannels: snapshot.ledcChannels || get().ledcChannels,
          shortCircuitDetected: Boolean(snapshot.shortCircuitDetected),
          unpoweredPartIds: Array.isArray(snapshot.unpoweredPartIds) ? snapshot.unpoweredPartIds : get().unpoweredPartIds,
          lastEvaluatedAt: Date.now()
        }, 'electrical/publishSolverSnapshot');
      }
    }));

    useElectricalStore.syncFromLegacy = () => {
      const periph = simState.peripheralTelemetry || {};
      const unpowered = Object.keys(periph).filter(id => periph[id] && !periph[id].powered);
      const routerSnap = (window.signalRouter && typeof window.signalRouter.getSnapshot === 'function')
        ? window.signalRouter.getSnapshot()
        : {};
      return useElectricalStore._setSilent({
        netValues: simState.mcuPinStates || {},
        peripheralState: periph,
        gpioMatrixRoutes: routerSnap.activeRoutes || {},
        ledcChannels: routerSnap.ledcChannels || [],
        unpoweredPartIds: unpowered,
        lastEvaluatedAt: Date.now()
      }, 'electrical/syncFromLegacy');
    };

    // ------------------------------------------------------------------------
    // 5. useVfsStore — Virtual File System (.ino, diagram.json & Project Tree)
    // ------------------------------------------------------------------------
    /** @type {import('./types').SimIdeStoreApi<import('./types').VfsStoreState>} */
    export const useVfsStore = createSimIdeStore('useVfsStore', {
      firmwareFiles: simState.firmwareFiles || {},
      projectTree: simState.projectTree || null,
      activeFileKey: 'mega1_ino',
      activeNodeId: simState.projectTree?.active_node_id || 'mega1_groundtank_v22_8',
      dirtyFiles: {},
      treeCollapsed: false
    }, (set, get) => ({
      upsertFirmwareFile(key, fileObj) {
        if (!key || !fileObj) return;
        if (!simState.firmwareFiles) simState.firmwareFiles = {};
        simState.firmwareFiles[key] = fileObj;
        const dirty = Object.assign({}, get().dirtyFiles, { [key]: true });
        set({
          firmwareFiles: Object.assign({}, simState.firmwareFiles),
          dirtyFiles: dirty
        }, 'vfs/upsertFirmwareFile');
      },
      updateFileCode(key, code) {
        if (!key || !simState.firmwareFiles || !simState.firmwareFiles[key]) return;
        simState.firmwareFiles[key].code = String(code ?? '');
        const dirty = Object.assign({}, get().dirtyFiles, { [key]: true });
        set({
          firmwareFiles: Object.assign({}, simState.firmwareFiles),
          dirtyFiles: dirty
        }, 'vfs/updateFileCode');
      },
      setActiveFileKey(key) {
        set({ activeFileKey: String(key || 'mega1_ino') }, 'vfs/setActiveFileKey');
      },
      setProjectTree(tree) {
        simState.projectTree = tree;
        set({
          projectTree: tree,
          activeNodeId: tree?.active_node_id || get().activeNodeId
        }, 'vfs/setProjectTree');
      },
      setActiveNodeId(nodeId) {
        if (simState.projectTree) simState.projectTree.active_node_id = nodeId;
        set({ activeNodeId: String(nodeId || '') }, 'vfs/setActiveNodeId');
      },
      setTreeCollapsed(collapsed) {
        set({ treeCollapsed: Boolean(collapsed) }, 'vfs/setTreeCollapsed');
      }
    }));

    useVfsStore.syncFromLegacy = () => {
      return useVfsStore._setSilent({
        firmwareFiles: simState.firmwareFiles || {},
        projectTree: simState.projectTree || null,
        activeNodeId: simState.projectTree?.active_node_id || 'mega1_groundtank_v22_8'
      }, 'vfs/syncFromLegacy');
    };

    // ------------------------------------------------------------------------
    // Jembatan Reaktif Dua Arah (Two-Way Reactive Property Interceptors)
    // Setiap penulisan ke `simState.<prop>` otomatis menyinkronkan Store terkait!
    // ------------------------------------------------------------------------
    (function installSimStateStoreBridge() {
      const bindPropToStores = (propName, targetStores) => {
        let backingVal = simState[propName];
        Object.defineProperty(simState, propName, {
          configurable: true,
          enumerable: true,
          get() {
            return backingVal;
          },
          set(newVal) {
            if (Object.is(backingVal, newVal)) return;
            backingVal = newVal;
            targetStores.forEach((st) => {
              if (st && typeof st._setSilent === 'function') {
                st._setSilent({ [propName]: newVal }, `simState/${propName}`);
              }
            });
          }
        });
      };

      // Editor Store bound properties
      ['zoom', 'selectedPartId', 'selectedWireIdx', 'wiringFromPin', 'activeSubAssemblyId', 'ercMode', 'showAllBoardPins', 'isCanvasFullscreen', 'isCanvasPointerDown', 'pinPlacementMode'].forEach(p => {
        bindPropToStores(p, [useEditorStore]);
      });

      // Simulator & Project Store bound properties
      ['running', 'speed', 'physics', 'autoFlow', 'autoPushHttp', 'uptimeSec', 'heartbeatIdx', 'dashboardUrl', 'bridgeUrl', 'bridgeConnected'].forEach(p => {
        bindPropToStores(p, [useSimulatorStore]);
      });
      ['activePreset', 'activeBoardId'].forEach(p => {
        bindPropToStores(p, [useSimulatorStore, useProjectStore]);
      });

      // VFS Store bound properties
      ['projectTree', 'firmwareFiles'].forEach(p => {
        bindPropToStores(p, [useVfsStore]);
      });
    })();

    export const SimIdeStores = {
      createSimIdeStore,
      useEditorStore,
      useSimulatorStore,
      useProjectStore,
      useElectricalStore,
      useVfsStore,
      syncAllFromLegacy() {
        useEditorStore.syncFromLegacy();
        useSimulatorStore.syncFromLegacy();
        useProjectStore.syncFromLegacy();
        useElectricalStore.syncFromLegacy();
        useVfsStore.syncFromLegacy();
      },
      getSnapshotSummary() {
        return {
          editor: {
            zoom: useEditorStore.getState().zoom,
            selectedPartId: useEditorStore.getState().selectedPartId,
            selectedWireIdx: useEditorStore.getState().selectedWireIdx,
            ercMode: useEditorStore.getState().ercMode,
            activeSubAssemblyId: useEditorStore.getState().activeSubAssemblyId
          },
          simulator: {
            running: useSimulatorStore.getState().running,
            speed: useSimulatorStore.getState().speed,
            activePreset: useSimulatorStore.getState().activePreset,
            activeBoardId: useSimulatorStore.getState().activeBoardId,
            uptimeSec: useSimulatorStore.getState().uptimeSec,
            bridgeConnected: useSimulatorStore.getState().bridgeConnected
          },
          project: {
            projectName: useProjectStore.getState().projectName,
            partsCount: useProjectStore.getState().parts.length,
            connectionsCount: useProjectStore.getState().connections.length,
            sheetsCount: useProjectStore.getState().sheets.length,
            dirty: useProjectStore.getState().dirty
          },
          electrical: {
            trackedPinsCount: Object.keys(useElectricalStore.getState().netValues || {}).length,
            peripheralsCount: Object.keys(useElectricalStore.getState().peripheralState || {}).length,
            unpoweredCount: (useElectricalStore.getState().unpoweredPartIds || []).length,
            lastEvaluatedAt: useElectricalStore.getState().lastEvaluatedAt
          },
          vfs: {
            firmwareFilesCount: Object.keys(useVfsStore.getState().firmwareFiles || {}).length,
            activeFileKey: useVfsStore.getState().activeFileKey,
            activeNodeId: useVfsStore.getState().activeNodeId
          }
        };
      }
    };

    window.createSimIdeStore = createSimIdeStore;
    window.SimIdeStores = SimIdeStores;
    window.useEditorStore = useEditorStore;
    window.useSimulatorStore = useSimulatorStore;
    window.useProjectStore = useProjectStore;
    window.useElectricalStore = useElectricalStore;
    window.useVfsStore = useVfsStore;


    // ========================================================================
    // 3B. FULL PINOUT GENERATOR (70+ PIN ARDUINO MEGA, ESP32, UNO, PICO)
    //     & KATALOG LENGKAP KOMPONEN WOKWI + KOMPONEN PANEL INDUSTRI

export function simideSet__currentSchematic(v) {
  return (currentSchematic = v);
}
