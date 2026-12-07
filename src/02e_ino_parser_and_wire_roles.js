import "./02d_schematic_pages_and_part_specs.js";
import { simState } from "./02_boards_and_subassembly_presets.js";
import { simideSafeRelPath } from "./00_simide_core_utils.js";
Object.assign(window, { parseAndCompileInoInBrowser, _fastHashStr, extractLiveInoAndDashboardMeta, formatInoAndPyErrorBlock, buildRoleDynamicImpact, analyzeUniversalInoAndPyForWire });
Object.defineProperties(window, {
  BROWSER_MACRO_TO_ROLE: { configurable: true, get: () => BROWSER_MACRO_TO_ROLE, set: (v) => simideWindowValue("BROWSER_MACRO_TO_ROLE", v) },
  PIN_MACRO_TO_ROLE: { configurable: true, get: () => PIN_MACRO_TO_ROLE, set: (v) => simideWindowValue("PIN_MACRO_TO_ROLE", v) },
  STATIC_WIRE_ROLE_IMPACT_FALLBACK: { configurable: true, get: () => STATIC_WIRE_ROLE_IMPACT_FALLBACK, set: (v) => simideWindowValue("STATIC_WIRE_ROLE_IMPACT_FALLBACK", v) },
  _liveInoPyMetaCache: { configurable: true, get: () => _liveInoPyMetaCache, set: (v) => { _liveInoPyMetaCache = v; } },
  WIRE_ROLE_IMPACT: { configurable: true, get: () => WIRE_ROLE_IMPACT, set: (v) => simideWindowValue("WIRE_ROLE_IMPACT", v) },
});
// SimIDE Studio — Module 02e: browser .ino parser/compiler, live firmware meta, wire role impact.
// P140 MOD-2: split out of src/02 without changes; loads right after src/02 (classic script, shared global scope).
    // Browser-side .ino parser & compiler for instant Dynamic .ino Mode & offline compilation
    export const BROWSER_MACRO_TO_ROLE = {
      TRIG1: { role: "us1_trig", target: "us1:TRIG", color: "#22d3ee", label: "US1 TRIG" },
      ECHO1: { role: "us1_echo", target: "us1:ECHO", color: "#34d399", label: "US1 ECHO" },
      TRIG2: { role: "us2_trig", target: "us2:TRIG", color: "#22d3ee", label: "US2 TRIG" },
      ECHO2: { role: "us2_echo", target: "us2:ECHO", color: "#34d399", label: "US2 ECHO" },
      PUMP_TRA: { role: "pump_a", target: "relay_pumps:TRA", color: "#f59e0b", label: "PUMP_TRA Relay" },
      PUMP_TR_LAB_A: { role: "pump_a", target: "relay_pumps:IN_A", color: "#f59e0b", label: "PUMP_TR_LAB_A" },
      PUMP_TRB: { role: "pump_b", target: "relay_pumps:TRB", color: "#f59e0b", label: "PUMP_TRB Relay" },
      PUMP_TR_LAB_B: { role: "pump_b", target: "relay_pumps:IN_B", color: "#f59e0b", label: "PUMP_TR_LAB_B" },
      PUMP_SUB: { role: "pump_sub", target: "relay_pumps:SUB", color: "#f59e0b", label: "PUMP_SUB Relay" },
      FLOW_A: { role: "flow_a", target: "sw_flow_a:OUT", color: "#34d399", label: "FLOW_A Switch" },
      FLOW_TR_LAB_A: { role: "flow_a", target: "sw_flow_a:OUT", color: "#34d399", label: "FLOW_TR_LAB_A" },
      FLOW_B: { role: "flow_b", target: "sw_flow_b:OUT", color: "#34d399", label: "FLOW_B Switch" },
      FLOW_TR_LAB_B: { role: "flow_b", target: "sw_flow_b:OUT", color: "#34d399", label: "FLOW_TR_LAB_B" },
      FLOW_C: { role: "flow_c", target: "sw_flow_c:OUT", color: "#34d399", label: "FLOW_C Sub Switch" },
      TOREN: { role: "toren_radar", target: "sw_toren_radar:OUT", color: "#f59e0b", label: "TOREN Radar Input" },
      PRESSURE_SWITCH_PIN: { role: "pressure_sw", target: "sw_press:OUT", color: "#f59e0b", label: "PRESSURE_SWITCH" },
      RELAY_SERI_TR: { role: "relay_seri", target: "relay_pumps:SERI", color: "#ef4444", label: "RELAY_SERI_TR" },
      RELAY_PARALEL_A: { role: "relay_para", target: "relay_pumps:PARA", color: "#22d3ee", label: "RELAY_PARALEL_A" },
      RELAY_PARALEL_B: { role: "relay_parb", target: "relay_pumps:PARB", color: "#22d3ee", label: "RELAY_PARALEL_B" },
      BTN_OLED: { role: "btn_oled", target: "btn_panel:A0", color: "#60a5fa", label: "BTN_OLED" },
      BTN_MODE: { role: "btn_mode", target: "btn_panel:A1", color: "#fbbf24", label: "BTN_MODE" },
      BTN_TRA: { role: "btn_tra", target: "btn_panel:A2", color: "#34d399", label: "BTN_TRA" },
      BTN_TR_LAB_A: { role: "btn_tra", target: "btn_panel:A3", color: "#34d399", label: "BTN_TR_LAB_A" },
      BTN_TRB: { role: "btn_trb", target: "btn_panel:A3", color: "#34d399", label: "BTN_TRB" },
      BTN_TR_LAB_B: { role: "btn_trb", target: "btn_panel:A2", color: "#34d399", label: "BTN_TR_LAB_B" },
      BTN_SUB: { role: "btn_sub", target: "btn_panel:A4", color: "#22d3ee", label: "BTN_SUB" }
    };

    export const PIN_MACRO_TO_ROLE = {
  "TRIG1": { role: "us1_trig", target: "us1:TRIG", color: "#22d3ee", label: "US1 TRIG" },
  "ECHO1": { role: "us1_echo", target: "us1:ECHO", color: "#34d399", label: "US1 ECHO" },
  "TRIG2": { role: "us2_trig", target: "us2:TRIG", color: "#22d3ee", label: "US2 TRIG" },
  "ECHO2": { role: "us2_echo", target: "us2:ECHO", color: "#34d399", label: "US2 ECHO" },
  "PUMP_TRA": { role: "pump_a", target: "relay_pumps:TRA", color: "#f59e0b", label: "PUMP_TRA Relay" },
  "PUMP_TR_LAB_A": { role: "pump_a", target: "relay_pumps:IN_A", color: "#f59e0b", label: "PUMP_TR_LAB_A" },
  "PUMP_TRB": { role: "pump_b", target: "relay_pumps:TRB", color: "#f59e0b", label: "PUMP_TRB Relay" },
  "PUMP_TR_LAB_B": { role: "pump_b", target: "relay_pumps:IN_B", color: "#f59e0b", label: "PUMP_TR_LAB_B" },
  "PUMP_SUB": { role: "pump_sub", target: "relay_pumps:SUB", color: "#f59e0b", label: "PUMP_SUB Relay" },
  "FLOW_A": { role: "flow_a", target: "sw_flow_a:OUT", color: "#34d399", label: "FLOW_A Signal" },
  "FLOW_TR_LAB_A": { role: "flow_a", target: "sw_flow_a:OUT", color: "#34d399", label: "FLOW_TR_LAB_A Signal" },
  "FLOW_B": { role: "flow_b", target: "sw_flow_b:OUT", color: "#34d399", label: "FLOW_B Signal" },
  "FLOW_TR_LAB_B": { role: "flow_b", target: "sw_flow_b:OUT", color: "#34d399", label: "FLOW_TR_LAB_B Signal" },
  "FLOW_C": { role: "flow_c", target: "sw_flow_c:OUT", color: "#34d399", label: "FLOW_C Sub Signal" },
  "TOREN": { role: "toren_radar", target: "sw_toren_radar:OUT", color: "#f59e0b", label: "L5 Float Switch Signal" },
  "PRESSURE_SWITCH_PIN": { role: "pressure_sw", target: "sw_press:OUT", color: "#f59e0b", label: "PRESSURE_SWITCH Signal" },
  "RELAY_SERI_TR": { role: "relay_seri", target: "relay_pumps:SERI", color: "#ef4444", label: "RELAY_SERI_TR" },
  "RELAY_PARALEL_A": { role: "relay_para", target: "relay_pumps:PARA", color: "#22d3ee", label: "RELAY_PARALEL_A" },
  "RELAY_PARALEL_B": { role: "relay_parb", target: "relay_pumps:PARB", color: "#22d3ee", label: "RELAY_PARALEL_B" },
  "BTN_OLED": { role: "btn_oled", target: "btn_panel:A0", color: "#60a5fa", label: "BTN_OLED" },
  "BTN_MODE": { role: "btn_mode", target: "btn_panel:A1", color: "#fbbf24", label: "BTN_MODE" },
  "BTN_TRA": { role: "btn_tra", target: "btn_panel:A2", color: "#34d399", label: "BTN_TRA" },
  "BTN_TRB": { role: "btn_trb", target: "btn_panel:A3", color: "#34d399", label: "BTN_TRB" },
  "BTN_SUB": { role: "btn_sub", target: "btn_panel:A4", color: "#22d3ee", label: "BTN_SUB" }
};

export function parseAndCompileInoInBrowser(filename, boardId, code) {
  // Pure Pinout & Threshold Metadata Extractor for Schematic ERC (All C++ compilation is strictly delegated to Arduino CLI)
  const memLimits = {
    "wokwi-arduino-mega": { flash_max: 253952, ram_max: 8192, mcu: "ATmega2560", fqbn: "arduino:avr:mega" },
    "simide-arduino-mega": { flash_max: 253952, ram_max: 8192, mcu: "ATmega2560", fqbn: "arduino:avr:mega" },
    "wokwi-arduino-uno":  { flash_max: 32256,  ram_max: 2048, mcu: "ATmega328P", fqbn: "arduino:avr:uno" },
    "simide-arduino-uno":  { flash_max: 32256,  ram_max: 2048, mcu: "ATmega328P", fqbn: "arduino:avr:uno" },
    "wokwi-arduino-nano": { flash_max: 30720,  ram_max: 2048, mcu: "ATmega328P", fqbn: "arduino:avr:nano" },
    "simide-arduino-nano": { flash_max: 30720,  ram_max: 2048, mcu: "ATmega328P", fqbn: "arduino:avr:nano" },
    "wokwi-esp32-devkit-v1": { flash_max: 1310720, ram_max: 327680, mcu: "ESP32-WROOM-32", fqbn: "esp32:esp32:esp32" },
    "simide-esp32-devkit-v1": { flash_max: 1310720, ram_max: 327680, mcu: "ESP32-WROOM-32", fqbn: "esp32:esp32:esp32" },
    "board-esp32-c3-devkitm-1": { flash_max: 1310720, ram_max: 327680, mcu: "ESP32-C3", fqbn: "esp32:esp32:esp32c3" },
    "board-esp32-s3-devkitc-1": { flash_max: 1310720, ram_max: 327680, mcu: "ESP32-S3", fqbn: "esp32:esp32:esp32s3" }
  };
  const spec = memLimits[boardId] || memLimits["simide-arduino-mega"];
  const extracted_pins = [];
  const dynamic_expected_connections = [];
  const thresholds = {};
  const pinUsageMap = {};

  const noBlockComments = (code || "").replace(/\/\*[\s\S]*?\*\//g, m => "\n".repeat((m.match(/\n/g) || []).length));
  const rawLines = (code || "").split(/\r?\n/);
  const cleanLines = noBlockComments.split(/\r?\n/);

  for (let i = 0; i < cleanLines.length; i++) {
    const lineNo = i + 1;
    const stripped = cleanLines[i].replace(/\/\/.*$/, "").trim();
    if (!stripped) continue;

    if (stripped.startsWith("#")) {
      const mDef = stripped.match(/^#define\s+([A-Za-z0-9_]+)\s+([A-Za-z0-9_.+-]+)/);
      if (mDef) {
        const macro = mDef[1];
        const val = mDef[2];
        if (/^(A\d+|\d+)$/.test(val) && !macro.startsWith("EEPROM_") && !/(DELAY|TIMEOUT|INTERVAL|SAMPLES|OFFSET|HEIGHT|DISTANCE|THRESHOLD|RETRY|MAGIC|CLOCK|COUNT|MAX|VER|BAUD|PORT|LEN|SIZE|PAGE)/.test(macro)) {
          const roleInfo = PIN_MACRO_TO_ROLE[macro];
          const roleKey = roleInfo ? roleInfo.role : macro.toLowerCase();
          extracted_pins.push({
            macro,
            pin: val,
            line: lineNo,
            role: roleKey,
            target: roleInfo ? roleInfo.target : "",
            color: roleInfo ? roleInfo.color : "#22d3ee",
            label: roleInfo ? `${roleInfo.label} (Pin ${val})` : `${macro} (Pin ${val})`
          });
          pinUsageMap[val] = macro;
          if (roleInfo) {
            dynamic_expected_connections.push([
              `mcu1:${val}`,
              roleInfo.target,
              roleInfo.color,
              [],
              { id: `dyn_${roleKey}`, label: `${roleInfo.label} (Pin ${val})`, role: roleKey, cut: false }
            ]);
          }
        }
      }
      continue;
    }

    const mTh = stripped.match(/^(?:const\s+)?(?:float|int|double|uint8_t|uint16_t|uint32_t|unsigned\s+long)\s+([A-Za-z0-9_]+)\s*=\s*([0-9.]+)[fFulUL]*\s*;/);
    if (mTh) {
      const tName = mTh[1];
      const tVal = parseFloat(mTh[2]);
      const tMap = {
        "GL_LOW_THRESHOLD": "low_level",
        "GL_HIGH_THRESHOLD": "high_level",
        "GL_SAFE_THRESHOLD": "safe_level",
        "FAN_THRESHOLD": "fan_threshold",
        "TOREN_LT5_LOW_THRESHOLD": "toren_lt5_low",
        "TOREN_LT5_HIGH_THRESHOLD": "toren_lt5_high"
      };
      if (tMap[tName]) thresholds[tMap[tName]] = tVal;
    }
  }

  if (noBlockComments.includes("U8G2") || noBlockComments.includes("Wire.")) {
    dynamic_expected_connections.push(["mcu1:20", "oled1:SDA", "#c084fc", [], { id: "w_oled_sda", label: "SH1106 OLED I2C SDA (Pin 20)", role: "oled_sda", cut: false }]);
    dynamic_expected_connections.push(["mcu1:21", "oled1:SCL", "#c084fc", [], { id: "w_oled_scl", label: "SH1106 OLED I2C SCL (Pin 21)", role: "oled_scl", cut: false }]);
  }
  if (noBlockComments.includes("RTC_")) {
    dynamic_expected_connections.push(["mcu1:20", "rtc1:SDA", "#a855f7", [], { id: "w_rtc_sda", label: "RTC DS3231 I2C SDA (Pin 20)", role: "rtc_sda", cut: false }]);
    dynamic_expected_connections.push(["mcu1:21", "rtc1:SCL", "#a855f7", [], { id: "w_rtc_scl", label: "RTC DS3231 I2C SCL (Pin 21)", role: "rtc_scl", cut: false }]);
  }
  if (noBlockComments.includes("Serial2.")) {
    dynamic_expected_connections.push(["mcu1:16", "level_shifter:HV_TX", "#38bdf8", [], { id: "w_uart_tx", label: "Mega UART2 TX2 (5V Pin 16) -> Level Shifter HV1", role: "uart_tx", cut: false }]);
    dynamic_expected_connections.push(["mcu1:17", "level_shifter:HV_RX", "#38bdf8", [], { id: "w_uart_rx", label: "Mega UART2 RX2 (5V Pin 17) <- Level Shifter HV2", role: "uart_rx", cut: false }]);
  }

  const flash_used = Math.min(spec.flash_max, 4820 + Math.floor(noBlockComments.length * 0.42));
  const ram_used   = Math.min(spec.ram_max, 640 + extracted_pins.length * 14);
  const flash_pct  = Number(((flash_used / spec.flash_max) * 100).toFixed(1));
  const ram_pct    = Number(((ram_used / spec.ram_max) * 100).toFixed(1));

  return {
    status: "success",
    compiler_engine: "Arduino CLI Metadata Extractor",
    fqbn: spec.fqbn,
    filename,
    board_id: boardId,
    mcu: spec.mcu,
    lines_count: rawLines.length,
    errors: [],
    warnings: [],
    extracted_pins,
    dynamic_expected_connections,
    thresholds,
    flash_used,
    flash_max: spec.flash_max,
    flash_pct,
    ram_used,
    ram_max: spec.ram_max,
    ram_pct,
    compiler_output: `=== SimIDE Arduino CLI Ready (${filename}) ===\nTarget Board : ${boardId} (${spec.mcu} | FQBN: ${spec.fqbn})\nSource Size  : ${rawLines.length} lines (${(code || "").length} bytes)\nPins Detected : ${extracted_pins.length} hardware pin definitions\nClick "Verify / Compile" to run a full C++ compile via Arduino CLI.`
  };
}

    //Deskripsi dampak teknis setiap jalur kabel jika dicabut/putus
    export const STATIC_WIRE_ROLE_IMPACT_FALLBACK = {
      pwr_adapter_vcc: "If +12V DC output wire from Power Adaptor (>5V) to Step-Down Buck Converter is opened: Step-Down Converter loses input voltage -> 5.0V rail collapses to 0V -> Arduino Mega 2560 and all 5V sensors/relays de-energize.",
      pwr_adapter_gnd: "If 0V DC ground return between Power Adaptor and Step-Down Buck Converter is opened: input power loop is broken -> Step-Down Converter shuts down -> 5.0V rail drops to 0V.",
      buck_5v_vcc: "If Regulated +5.0V output wire from Step-Down Buck Converter to Arduino Mega 2560 (VIN_5V) is opened: Mega 2560 loses main 5V power supply -> MCU halts and all contactor outputs drop out.",
      buck_5v_gnd: "If 0V ground wire from Step-Down Buck Converter to Arduino Mega 2560 (GND_IN) is opened: Mega 2560 loses ground reference -> MCU power circuit opens.",
      tb_mcu_vcc: "If +5.0V parallel terminal feeder wire from Barrier Terminal Strip to Arduino Mega 2560 (VIN_5V) is opened: Mega 2560 loses +5V supply -> MCU halts and all outputs de-energize.",
      tb_mcu_gnd: "If 0V ground feeder wire from Barrier Terminal Strip to Arduino Mega 2560 (GND_IN) is opened: Mega 2560 loses ground reference -> MCU power circuit opens.",
      fan_mega: "If Mega Panel Cooling Fan control wire (Pin 46 -> 8-Relay Module IN7) is opened: Panel cooling fan relay cannot energize when DS3231 enclosure temperature exceeds fan_threshold (35°C).",
      lls_hv: "If +5V HV reference to Logic Level Shifter is opened: 5V high-side MOSFET gate reference is lost -> Mega 2560 TX2/RX2 signals cannot cross to the 3.3V side -> UART/RS485 link to ESP32-C3 fails.",
      lls_lv: "If +3.3V LV reference from ESP32-C3 to Logic Level Shifter is opened: 3.3V low-side pull-up reference is lost -> shifted signals to RS485 / ESP32-C3 drop out.",
      lls_gnd: "If Common GND on Logic Level Shifter is opened: level shifting reference floats -> communication link between Mega 2560 and ESP32-C3 fails.",
      rs485_di: "If 3.3V LV_DI wire from Logic Level Shifter to RS485 Driver Input (DI) is opened: Mega 2560 JSON telemetry cannot drive the RS485 bus -> ESP32-C3 enters HEARTBEAT timeout mode.",
      rs485_ro: "If 3.3V LV_RO wire from RS485 Receiver Output (RO) to Logic Level Shifter is opened: Roof Tank L5 data from ESP32-C3 cannot reach Mega 2560 RX2 -> triggers FAIL_PASS after timeout.",
      rs485_vcc: "If +5V supply to RS485 Transceiver Module is opened: MAX485 transceiver de-energizes -> differential bus A+/B- goes high-impedance -> communication between Mega 2560 and ESP32-C3 stops.",
      rs485_gnd: "If RS485 Transceiver GND wire is opened: transceiver loses common ground reference -> RS485 differential signaling fails.",
      rs485_bus_a: "If RS485 Differential Bus A+ wire to ESP32-C3 RX4 (GPIO4) is opened: differential line A+ is broken -> ESP32-C3 stops receiving Mega 2560 JSON packets (HEARTBEAT mode).",
      rs485_bus_b: "If RS485 Differential Bus B- wire from ESP32-C3 TX3 (GPIO3) is opened: differential return line B- is broken -> Mega 2560 stops receiving Roof Tank L5 telemetry (FAIL_PASS mode).",
      us1_vcc: "If US1 +5V DC supply conductor is opened: Primary Ultrasonic Transmitter US1 loses excitation power -> zero echo return -> triggers SENSOR1 ERR after 3 consecutive read cycles and automatically fails over to Standby Transmitter US2.",
      us1_gnd: "If US1 0V common ground conductor is opened: Primary Transmitter US1 loses ground reference (open-ground fault) -> pulse timeout (0 cm) -> triggers SENSOR1 ERR and automatic failover to US2.",
      us2_vcc: "If US2 +5V DC supply conductor is opened: Standby Ultrasonic Transmitter US2 de-energizes -> triggers SENSOR2 ERR after 3 read cycles.",
      us2_gnd: "If US2 0V common ground conductor is opened: Standby Transmitter US2 loses ground reference -> triggers SENSOR2 ERR.",
      flow_a_gnd: "If Flow Switch A 0V return conductor is opened: Reed contact cannot pull MCU Pin 2 LOW when Transfer Pump A runs -> triggers 20-second No-Flow timeout -> enters COOL/TEST recovery -> latches TRANSFER_A PERMANENT FAIL and fails over to Pump B!",
      flow_b_gnd: "If Flow Switch B 0V return conductor is opened: Contact cannot pull MCU Pin 3 LOW when Transfer Pump B runs -> triggers 20-second No-Flow timeout and latches TRANSFER_B PERMANENT FAIL!",
      flow_c_gnd: "If Flow Switch C 0V return conductor is opened: Submersible discharge flow is not detected on Pin 4 -> trips Submersible Pump after 20s (FLOW_C ERR dry-run protection)!",
      toren_radar_gnd: "If Roof Tank Float Switch 0V return conductor is opened: Float switch cannot pull Pin 5 LOW when tank is full -> MCU continuously sees HIGH (Demand ON) -> triggers RADAR_STUCK_ON after 60s and trips Series NC Interlock Relay (Pin 31)!",
      pressure_sw_gnd: "If Lab Distribution Pressure Switch 0V conductor is opened: Pin 5 on Mega 2 remains pulled HIGH -> Lab Transfer Pumps A & B de-energize.",
      relay_pumps_vcc: "If Pump Contactor Relay Module +5V DC supply is opened: All optocouplers and relay coils for Transfer Pump A (TRA), Transfer Pump B (TRB), and Submersible Pump (SUB) lose control voltage — none of the pumps can be energized physically!",
      relay_pumps_gnd: "If Pump Contactor Relay Module 0V ground reference is opened: Relay driver stage loses return path and cannot actuate pump contactors.",
      relay_failover_vcc: "If Failover Interlock Relay Module +5V DC supply is opened: Series NC Interlock Relay (Pin 31) and Parallel Backup Contactors A/B (Pins 41/42) cannot actuate during float switch failure.",
      relay_failover_gnd: "If Failover Interlock Relay Module 0V ground reference is opened: Failover relays lose return path.",
      rtc_vcc: "If DS3231 RTC +5V supply conductor is opened: DS3231 switches to CR2032 backup cell or loses I2C bus interface -> triggers RTC ERROR.",
      rtc_gnd: "If DS3231 RTC 0V ground conductor is opened: I2C communication to address 0x68 fails -> triggers RTC ERROR (while SH1106 OLED display remains operational).",
      rtc_sda: "If DS3231 I2C SDA data conductor is opened: Real-time clock and enclosure temperature telemetry fail (triggers RTC ERROR), while the separate SH1106 OLED remains active.",
      rtc_scl: "If DS3231 I2C SCL clock conductor is opened: I2C clock to DS3231 is interrupted -> triggers RTC ERROR.",
      oled_vcc: "If SH1106 OLED +5V supply conductor is opened: The 128x64 OLED panel on the schematic powers down (blank screen), while the DS3231 RTC continues operating normally.",
      oled_gnd: "If SH1106 OLED 0V ground conductor is opened: The 128x64 OLED panel loses ground reference and goes blank.",
      oled_sda: "If SH1106 OLED I2C SDA conductor is opened: Display stops receiving graphics frames (I2C OLED DISCONNECTED).",
      oled_scl: "If SH1106 OLED I2C SCL conductor is opened: I2C clock to SH1106 display is interrupted -> display freezes/blanks.",
      btn_oled: "If Pushbutton A0 (BTN_OLED) conductor is opened: Physical OLED Page / Alarm ACK pushbutton cannot pull Pin A0 LOW.",
      btn_mode: "If Pushbutton A1 (BTN_MODE) conductor is opened: Physical AUTO/MANUAL mode selector pushbutton is disconnected.",
      btn_tra: "If Pushbutton A2 (BTN_PUMP_A) conductor is opened: Manual Transfer Pump A pushbutton on the operator station is disconnected.",
      btn_trb: "If Pushbutton A3 (BTN_PUMP_B) conductor is opened: Manual Transfer Pump B pushbutton on the operator station is disconnected.",
      btn_sub: "If Pushbutton A4 (BTN_PUMP_SUB) conductor is opened: Manual Submersible Pump pushbutton on the operator station is disconnected.",
      btn_gnd: "If Operator Pushbutton Common 0V GND conductor is opened: None of the 5 panel pushbuttons (A0..A4) can pull the MCU INPUT_PULLUP pins LOW!",
      i2c_vcc: "If I2C Bus +5V supply is opened: Both SH1106 OLED and DS3231 RTC power down.",
      i2c_gnd: "If I2C Bus 0V ground is opened: I2C peripherals lose ground reference.",
      buck_3v3_vin: "If +12V DC input conductor to Step-Down #2 (12V->3.3V) is opened: 3.3V regulator loses input power -> ESP32-C3 powers down -> Wi-Fi HTTP & RS485 telemetry stop!",
      buck_3v3_vin_gnd: "If 0V ground input conductor to Step-Down #2 (12V->3.3V) is opened: 3.3V regulator loses ground reference -> ESP32-C3 de-energizes!",
      esp_vcc: "If Step-Down #2 Regulated +3.3V supply conductor to ESP32-C3 (3V3) is opened: ESP32-C3 SuperMini powers down -> UART/RS485 link and Wi-Fi HTTP telemetry stop -> Mega 1 enters FAIL_PASS mode!",
      esp_gnd: "If Step-Down #2 0V GND conductor to ESP32-C3 (GND) is opened: ESP32-C3 loses ground reference -> frame corruption/loss -> Mega 1 enters FAIL_PASS mode!",
      esp_fan_pwm: "If ESP32-C3 GPIO6 (FAN_RELAY_PIN 6) PWM trigger wire to HW-532 / LR7843 MOSFET is opened: optocoupler EL817 LED cannot energize -> ESP32-C3 cooling fan stays OFF when temperature exceeds threshold!",
      esp_fan_gnd_in: "If Control GND return wire between ESP32-C3 and HW-532 / LR7843 MOSFET is opened: optocoupler input circuit opens -> MOSFET cannot switch ON the cooling fan!",
      mosfet_vplus_12v: "If +12V DC power supply wire to HW-532 / LR7843 MOSFET V+ terminal is opened: 12V cooling fan loses positive supply rail -> fan stops spinning!",
      mosfet_gnd_12v: "If 0V power ground wire to HW-532 / LR7843 MOSFET GND (-) terminal is opened: LR7843 MOSFET source loses ground return -> fan cannot conduct current!",
      esp_fan_vcc: "If +12V red wire from HW-532 MOSFET V+ terminal to ESP32-C3 Cooling Fan is opened: fan motor loses +12V positive supply -> fan stops!",
      esp_fan_load: "If switched negative blue wire from HW-532 MOSFET LOAD terminal to ESP32-C3 Cooling Fan is opened: fan motor circuit is open -> fan stops!",
      us1_trig: "If US1 TRIG (Pin 22) conductor is opened: Ultrasonic burst trigger is lost -> pulseIn(ECHO1) times out -> triggers SENSOR1 ERR after 3 cycles and automatically fails over to Standby Sensor US2.",
      us1_echo: "If US1 ECHO (Pin 23) conductor is opened: Echo return pulse is blocked -> 0 cm reading -> triggers SENSOR1 ERR after 3 cycles and fails over to US2.",
      us2_trig: "If US2 TRIG (Pin 24) conductor is opened: Standby Sensor US2 loses trigger pulse -> triggers SENSOR2 ERR. If US1 is also faulted -> latches BOTH SENSOR FAIL and trips all pumps (fail-safe).",
      us2_echo: "If US2 ECHO (Pin 25) conductor is opened: Standby Sensor US2 echo pulse is lost -> triggers SENSOR2 ERR.",
      flow_a: "If FLOW_A (Pin 2 INPUT_PULLUP) signal conductor is opened: Pin floats HIGH (No Flow detected). When Pump A runs, the 20s watchdog expires -> COOL -> TEST -> latches TRANSFER_A PERMANENT FAIL and fails over to Pump B!",
      flow_b: "If FLOW_B (Pin 3 INPUT_PULLUP) signal conductor is opened: Pin floats HIGH (No Flow detected). When Pump B runs, the 20s watchdog expires and latches TRANSFER_B PERMANENT FAIL.",
      flow_c: "If FLOW_C (Pin 4 INPUT_PULLUP) signal conductor is opened: Submersible discharge flow is not detected for 20s -> triggers FLOW_C ERR and trips Submersible Pump for dry-run protection.",
      toren_radar: "If ROOF TANK FLOAT SWITCH (Pin 5 INPUT_PULLUP) conductor is opened: Internal pull-up holds Pin 5 HIGH (continuous water demand). When Roof Tank L5 reaches >= 160cm, triggers RADAR_STUCK_ON after 60s -> Pin 31 Series NC Relay trips the float circuit!",
      pressure_sw: "If LAB PRESSURE SWITCH (Pin 5 Mega 2) conductor is opened: Internal pull-up holds Pin 5 HIGH (line pressurized / no demand) -> Lab Transfer Pumps A & B stop.",
      pump_a: "If Transfer Pump A Contactor Coil drive (Pin 26) is opened: Contactor A1-A2 remains de-energized when commanded ON -> no discharge flow -> triggers flow timeout and failover to Pump B.",
      pump_b: "If Transfer Pump B Contactor Coil drive (Pin 27) is opened: Contactor B cannot energize during primary or backup operation.",
      pump_sub: "If Submersible Pump Contactor Coil drive (Pin 28) is opened: Deep-well submersible pump cannot start when Ground Tank drops below Low setpoint.",
      relay_seri: "If SERIES NC INTERLOCK RELAY (Pin 31) conductor is opened: Mega 1 cannot break the float switch circuit during a RADAR_STUCK_ON overfill condition.",
      relay_para: "If PARALLEL BACKUP CONTACTOR A (Pin 41) conductor is opened: During RADAR_STUCK_OFF failover, bypass relay A cannot energize Pump A -> system escalates to Backup Contactor B (Pin 42).",
      relay_parb: "If PARALLEL BACKUP CONTACTOR B (Pin 42) conductor is opened: Backup relay B cannot energize Pump B during failover.",
      i2c_sda: "If I2C SDA (Pin 20) bus conductor is opened: Serial data to SH1106 OLED (0x3C) and DS3231 RTC (0x68) is interrupted.",
      i2c_scl: "If I2C SCL (Pin 21) bus conductor is opened: I2C clock to SH1106 OLED and DS3231 RTC is interrupted.",
      uart_tx: "If MCU UART TX2 (Pin 16 -> ESP32 RX) conductor is opened: ESP32 stops receiving JSON telemetry frames from Mega -> SCADA dashboard marks node data stale.",
      uart_rx: "If MCU UART RX2 (Pin 17 <- ESP32 TX) conductor is opened: Mega 1 stops receiving remote Roof Tank L5 level frames -> enters FAIL_PASS mode after 30s timeout.",
      rs485_de: "If RS-485 DE/RE direction control (Pin 4) is opened: MAX485 transceiver cannot switch between differential Transmit and Receive modes."
    };



    // =========================================================================
    //  DYNAMIC WIRE FAULT-IMPACT & VERBATIM .INO / DASHBOARD.PY ERROR GENERATOR
    // =========================================================================
    export let _liveInoPyMetaCache = { key: "", data: null };

    export function _fastHashStr(s) {
      if (!s) return "0";
      let h = 2166136261 >>> 0;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return s.length + "_" + h.toString(36);
    }

    export function extractLiveInoAndDashboardMeta(presetOverride) {
      const st = simState; // imported from src/02, always defined (FND-A2 M2)
      const activePreset = presetOverride || st.activePreset || "mega1";
      const isMega2 = (activePreset === "mega2" || st.activeNodeId === "node_mega2");
      const nodeId = isMega2 ? "node_mega2" : "node_mega1";
      const fwKey = isMega2 ? "mega2_ino" : "mega1_ino";
      const espFwKey = isMega2 ? "esp32dk_ino" : "esp32c3_ino";

      let inoFilename = isMega2 ? "Mega_2_Toren_Lantai5_v26.ino" : "mega_1_Groundtank_v22_8.ino";
      let inoCode = "";
      let espFilename = isMega2 ? "Esp32_Devkit_V1_Toren_Lantai_5_V_5.ino" : "Esp32_C3_Groundtank_V12.ino";
      let espCode = "";

      const nodes = st.projectTree && Array.isArray(st.projectTree.nodes) ? st.projectTree.nodes : [];
      const nodeObj = nodes.find(n => n.id === nodeId || n.target_key === activePreset);
      if (nodeObj) {
        if (nodeObj.ino_file) inoFilename = String(nodeObj.ino_file).split(/[\\/]/).pop();
        if (nodeObj.ino_content && nodeObj.ino_content.length > 100) {
          inoCode = nodeObj.ino_content;
        } else if (Array.isArray(nodeObj.ino_files)) {
          const matchIno = nodeObj.ino_files.find(f => f.filename === inoFilename && f.content) || nodeObj.ino_files.find(f => f.role === "mcu" && f.content);
          if (matchIno) {
            inoFilename = matchIno.filename || inoFilename;
            inoCode = matchIno.content || "";
          }
        }
        if (nodeObj.companion_ino_file) espFilename = String(nodeObj.companion_ino_file).split(/[\\/]/).pop();
        if (nodeObj.companion_ino_content && nodeObj.companion_ino_content.length > 100) {
          espCode = nodeObj.companion_ino_content;
        }
      }
      if (!inoCode && st.firmwareFiles && st.firmwareFiles[fwKey] && st.firmwareFiles[fwKey].code) {
        inoCode = st.firmwareFiles[fwKey].code;
        inoFilename = st.firmwareFiles[fwKey].filename || inoFilename;
      }
      if (!espCode && st.firmwareFiles && st.firmwareFiles[espFwKey] && st.firmwareFiles[espFwKey].code) {
        espCode = st.firmwareFiles[espFwKey].code;
        espFilename = st.firmwareFiles[espFwKey].filename || espFilename;
      }

      // Universal: only the main Python file chosen with 🎯 Set Main is used (no project-specific fallback).
      let pyFilename = "";
      let pyCode = "";
      const sw = st.projectTree && st.projectTree.server_workspace;
      if (sw && Array.isArray(sw.files) && sw.main_py) {
        const mainPy = sw.main_py;
        const pyFile = sw.files.find(f => f.path === mainPy || f.name === mainPy);
        if (pyFile && pyFile.content) {
          pyFilename = pyFile.name || mainPy;
          pyCode = pyFile.content;
        }
      }

      const cacheKey = `${isMega2 ? "m2" : "m1"}|${_fastHashStr(inoCode)}|${_fastHashStr(espCode)}|${_fastHashStr(pyCode)}`;
      if (_liveInoPyMetaCache.key === cacheKey && _liveInoPyMetaCache.data) {
        return _liveInoPyMetaCache.data;
      }

      // 1. Parse #define & const from .ino
      const inoDefines = {};
      const inoPinModes = {};
      const inoErrorRef = {};
      const inoErrorStrings = new Set();

      const cleanIno = (inoCode || "").replace(/\/\*[\s\S]*?\*\//g, "");
      const inoLines = cleanIno.split(/\r?\n/);
      for (let i = 0; i < inoLines.length; i++) {
        const line = inoLines[i].replace(/\/\/.*$/, "").trim();
        if (!line) continue;
        const mDef = line.match(/^#define\s+([A-Za-z0-9_]+)\s+(.+)$/);
        if (mDef) {
          const k = mDef[1];
          let v = mDef[2].trim().replace(/^["']|["']$/g, "");
          inoDefines[k] = v;
          continue;
        }
        const mConst = line.match(/^(?:const\s+)?(?:float|int|double|uint8_t|uint16_t|uint32_t|unsigned\s+long)\s+([A-Za-z0-9_]+)\s*=\s*([^;]+);/);
        if (mConst) {
          const k = mConst[1];
          const v = mConst[2].trim();
          if (!(k in inoDefines)) {
            inoDefines[k] = inoDefines[v] !== undefined ? inoDefines[v] : v;
          }
        }
        const mPinMode = line.match(/pinMode\s*\(\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)\s*\)/);
        if (mPinMode) {
          inoPinModes[mPinMode[1]] = mPinMode[2];
        }
      }

      // Parse ErrorRef struct table in .ino: {"CODE", "JUDUL", "SARAN"}
      const errRefRe = /\{\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\}/g;
      let mEr;
      while ((mEr = errRefRe.exec(cleanIno)) !== null) {
        inoErrorRef[mEr[1]] = { code: mEr[1], judul: mEr[2], saran: mEr[3] };
        inoErrorStrings.add(mEr[1]);
      }

      // Parse error_messages += "..." and errorList[...] = "..." in .ino
      const errMsgRe = /(?:error_messages\s*\+=\s*"([^"]+)"|errorList\[[^\]]+\]\s*=\s*"([^"]+)")/g;
      let mEm;
      while ((mEm = errMsgRe.exec(cleanIno)) !== null) {
        const raw = (mEm[1] || mEm[2] || "").trim();
        if (raw) inoErrorStrings.add(raw);
      }

      // 2. Parse ERROR_REFERENCE, FAILOVER_SHORT, and OFFLINE_THRESHOLD_SECONDS from dashboard.py
      const pyErrorRefBackend = {};
      const pyErrorRefFrontend = {};
      const pyFailoverShort = {};
      let offlineThresholdSec = 30;
      let torenMaxDataAgeSec = 20;

      if (pyCode) {
        const mOff = pyCode.match(/OFFLINE_THRESHOLD_SECONDS\s*=\s*(\d+)/);
        if (mOff) offlineThresholdSec = parseInt(mOff[1], 10) || 30;
        const mTorAge = pyCode.match(/TOREN_LT5_MAX_DATA_AGE_S\s*=\s*(\d+)/);
        if (mTorAge) torenMaxDataAgeSec = parseInt(mTorAge[1], 10) || 20;

        const tplMarker = "DASHBOARD_TEMPLATE = '''";
        const tplIdx = pyCode.indexOf(tplMarker);
        const backendPart = tplIdx !== -1 ? pyCode.slice(0, tplIdx) : pyCode;
        const frontendPart = tplIdx !== -1 ? pyCode.slice(tplIdx) : "";

        const parsePyDictEntries = (segment, targetMap) => {
          const entryRe = /['"]([^'"]+)['"]\s*:\s*\{([^}]+)\}/g;
          let m;
          while ((m = entryRe.exec(segment)) !== null) {
            const key = m[1];
            const body = m[2];
            if (!body.includes("judul") || !body.includes("desc")) continue;
            const getField = (fName) => {
              const fm = body.match(new RegExp(fName + "['\"]?\\s*:\\s*['\"]([^'\"]*)['\"]"));
              return fm ? fm[1] : "";
            };
            targetMap[key] = {
              code: key,
              kat: getField("kat"),
              icon: getField("icon"),
              judul: getField("judul"),
              desc: getField("desc"),
              saran: getField("saran")
            };
          }
        };

        parsePyDictEntries(backendPart, pyErrorRefBackend);
        parsePyDictEntries(frontendPart, pyErrorRefFrontend);

        // Parse FAILOVER_SHORT in dashboard.py
        const mShortBlock = pyCode.match(/FAILOVER_SHORT\s*=\s*\{([^}]+)\}/);
        if (mShortBlock) {
          const shortBody = mShortBlock[1];
          const kvRe = /['"]([^'"]+)['"]\s*:\s*['"]([^'"]+)['"]/g;
          let ms;
          while ((ms = kvRe.exec(shortBody)) !== null) {
            pyFailoverShort[ms[1]] = ms[2];
          }
        }
      }

      // Combine pyErrorRef: DASHBOARD_TEMPLATE JS is what renders cards in browser, while backend has RTC/SD/WIFI ERROR
      const pyErrorRef = Object.assign({}, pyErrorRefBackend, pyErrorRefFrontend);

      const getNum = (macro, fallback) => {
        let raw = inoDefines[macro];
        if (raw === undefined) return fallback;
        if (inoDefines[raw] !== undefined) raw = inoDefines[raw];
        const cleaned = String(raw).replace(/[uUlLfF]+$/g, "").trim();
        const n = parseFloat(cleaned);
        return Number.isFinite(n) ? n : fallback;
      };

      const getSec = (macro, fallbackSec) => {
        const v = getNum(macro, fallbackSec * 1000);
        return v >= 100 ? Math.round(v / 1000) : v;
      };

      const getPin = (macro, fallbackPin) => {
        const raw = inoDefines[macro];
        return raw !== undefined ? String(raw).trim() : String(fallbackPin);
      };

      const parsed = {
        isMega2,
        inoFilename,
        espFilename,
        pyFilename: pyFilename || "(main .py not selected)",
        inoDefines,
        inoPinModes,
        inoErrorRef,
        inoErrorStrings,
        pyErrorRef,
        pyErrorRefBackend,
        pyErrorRefFrontend,
        pyFailoverShort,
        offlineThresholdSec,
        torenMaxDataAgeSec,
        getNum,
        getSec,
        getPin
      };

      _liveInoPyMetaCache = { key: cacheKey, data: parsed };
      return parsed;
    }
    window.extractLiveInoAndDashboardMeta = extractLiveInoAndDashboardMeta;

    export function formatInoAndPyErrorBlock(codes, meta, extraOpts) {
      const opts = extraOpts || {};
      const validCodes = (codes || []).filter(Boolean);
      const inoSegments = [];
      const pySegments = [];

      validCodes.forEach(code => {
        const inoRef = meta.inoErrorRef[code];
        if (inoRef) {
          inoSegments.push(`"${code}" (OLED: "${inoRef.judul}" — "${inoRef.saran}")`);
        } else if (meta.inoErrorStrings.has(code) || opts.forceInoCode) {
          inoSegments.push(`"${code}"`);
        }

        const pyRef = meta.pyErrorRef[code];
        const shortTxt = meta.pyFailoverShort[code];
        if (pyRef) {
          const shortPrefix = shortTxt ? `"${shortTxt}" → ` : "";
          pySegments.push(`${shortPrefix}${pyRef.icon ? pyRef.icon + " " : ""}${pyRef.judul} [${pyRef.kat}]: "${pyRef.desc}" (→ ${pyRef.saran})`);
        } else if (shortTxt) {
          pySegments.push(`"${code}" → "${shortTxt}"`);
        }
      });

      if (opts.customInoText) inoSegments.push(opts.customInoText);
      if (opts.customPyText) pySegments.push(opts.customPyText);

      const lines = [];
      if (inoSegments.length > 0) {
        lines.push(`• ino (${meta.inoFilename}): ${inoSegments.join(" -> ")}`);
      }
      if (pySegments.length > 0) {
        lines.push(`• ${meta.pyFilename}: ${pySegments.join(" | ")}`);
      }
      return lines.length > 0 ? "\n" + lines.join("\n") : "";
    }

    export function buildRoleDynamicImpact(role, meta, contextOpts) {
      const opts = contextOpts || {};
      const isM2 = meta.isMega2;
      const trig1Pin = meta.getPin("TRIG1", "22");
      const echo1Pin = meta.getPin("ECHO1", "23");
      const trig2Pin = meta.getPin("TRIG2", isM2 ? "19" : "24");
      const echo2Pin = meta.getPin("ECHO2", "25");
      const usErrThr = meta.getNum("SENSOR_ERROR_THRESHOLD", 3);

      const flowAPin = meta.getPin(isM2 ? "FLOW_TR_LAB_A" : "FLOW_A", "2");
      const flowBPin = meta.getPin(isM2 ? "FLOW_TR_LAB_B" : "FLOW_B", "3");
      const flowCPin = meta.getPin("FLOW_C", "4");
      const torenPin = meta.getPin("TOREN", "5");
      const pressPin = meta.getPin("PRESSURE_SWITCH_PIN", "5");

      const pumpAPin = meta.getPin(isM2 ? "PUMP_TR_LAB_A" : "PUMP_TRA", "26");
      const pumpBPin = meta.getPin(isM2 ? "PUMP_TR_LAB_B" : "PUMP_TRB", "27");
      const pumpSubPin = meta.getPin("PUMP_SUB", "28");

      const relaySeriPin = meta.getPin("RELAY_SERI_TR", "31");
      const relayParaPin = meta.getPin("RELAY_PARALEL_A", "41");
      const relayParbPin = meta.getPin("RELAY_PARALEL_B", "42");

      const noFlowSec = meta.getSec("NO_FLOW_TIMEOUT", 20);
      const maxFlowRetry = isM2
        ? meta.getNum("MAX_FLOW_RETRY_COUNT", 3)
        : meta.getNum("MAX_FLOW_RETRY_DEF", 2);
      const flowCooldownSec = isM2
        ? meta.getSec("FLOW_ERROR_COOLDOWN", 60)
        : meta.getSec("FLOW_ERROR_COOLDOWN_DEF", 30);
      const radarStuckOnSec = meta.getSec("RADAR_STUCK_ON_DELAY_MS", 60);
      const radarStuckOffSec = meta.getSec("RADAR_STUCK_OFF_TRIGGER_DEF", 100);
      const torenTimeoutSec = meta.getSec("TOREN_LT5_TIMEOUT_DEF", 30);
      const offlineSec = meta.offlineThresholdSec || 30;

      // Special multi-role handling when a single shared conductor (e.g. daisy-chained GND or VCC) cuts BOTH US1 and US2!
      if (opts.affectsBothUs1AndUs2) {
        const condType = (role && role.includes("vcc")) ? "+5V DC supply" : "0V common ground";
        const base = `If shared ${condType} conductor (${opts.endpointsLabel || "US1 + daisy-chained US2"}) is opened: Both Primary Transmitter US1 and Standby Transmitter US2 lose ${condType.includes("vcc") ? "excitation power" : "ground reference (open-ground fault)"} simultaneously -> pulseIn timeout (0 cm) on Pin ${echo1Pin} (ECHO1) & Pin ${echo2Pin} (ECHO2) for ${usErrThr} consecutive read cycles -> triggers SENSOR1&2 ERR / BOTH SENSOR FAIL and trips all pumps (fail-safe).`;
        return base + formatInoAndPyErrorBlock(["SENSOR1&2 ERR", "BOTH SENSOR FAIL"], meta);
      }

      const flowACodes = isM2 ? ["TR_LAB_A PERMANENT FAIL"] : ["FLOW_A ERR", "TRANSFER_A PERMANENT FAIL"];
      const flowBCodes = isM2 ? ["TR_LAB_B PERMANENT FAIL"] : ["FLOW_B ERR", "TRANSFER_B PERMANENT FAIL"];

      switch (role) {
        case "us1_vcc": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR1 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR1 ERR"];
          const base = `If US1 +5V DC supply conductor is opened: Primary Ultrasonic Transmitter US1 loses excitation power -> zero echo return on Pin ${echo1Pin} (ECHO1) -> triggers SENSOR1 ERR after ${usErrThr} consecutive read cycles and automatically fails over to Standby Transmitter US2.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "us1_gnd": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR1 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR1 ERR"];
          const viaNote = opts.isViaDaisyChain ? ` (${opts.endpointsLabel})` : "";
          const base = `If US1 0V common ground conductor${viaNote} is opened: Primary Transmitter US1 loses ground reference (open-ground fault) -> pulse timeout (0 cm) on Pin ${echo1Pin} (ECHO1) for ${usErrThr} consecutive read cycles -> triggers SENSOR1 ERR and automatic failover to US2.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "us1_trig": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR1 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR1 ERR"];
          const base = `If US1 TRIG (Pin ${trig1Pin}) conductor is opened: Ultrasonic burst trigger is lost -> pulseIn(ECHO1, Pin ${echo1Pin}) times out -> triggers SENSOR1 ERR after ${usErrThr} consecutive read cycles and automatically fails over to Standby Sensor US2.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "us1_echo": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR1 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR1 ERR"];
          const base = `If US1 ECHO (Pin ${echo1Pin}) conductor is opened: Echo return pulse is blocked -> 0 cm reading -> triggers SENSOR1 ERR after ${usErrThr} consecutive read cycles and fails over to US2.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "us2_vcc": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR2 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR2 ERR"];
          const base = `If US2 +5V DC supply conductor is opened: Standby Ultrasonic Transmitter US2 de-energizes -> zero echo return on Pin ${echo2Pin} (ECHO2) -> triggers SENSOR2 ERR after ${usErrThr} consecutive read cycles.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "us2_gnd": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR2 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR2 ERR"];
          const viaNote = opts.isViaDaisyChain ? ` (${opts.endpointsLabel})` : "";
          const base = `If US2 0V common ground conductor${viaNote} is opened: Standby Transmitter US2 loses ground reference (open-ground fault) -> pulse timeout (0 cm) on Pin ${echo2Pin} (ECHO2) for ${usErrThr} consecutive read cycles -> triggers SENSOR2 ERR.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "us2_trig": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR2 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR2 ERR"];
          const base = `If US2 TRIG (Pin ${trig2Pin}) conductor is opened: Standby Sensor US2 loses trigger pulse -> pulseIn(ECHO2, Pin ${echo2Pin}) times out -> triggers SENSOR2 ERR after ${usErrThr} cycles. If US1 is also faulted -> latches BOTH SENSOR FAIL and trips all pumps (fail-safe).`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "us2_echo": {
          const codes = opts.otherUsAlreadyFaulted ? ["SENSOR2 ERR", "SENSOR1&2 ERR", "BOTH SENSOR FAIL"] : ["SENSOR2 ERR"];
          const base = `If US2 ECHO (Pin ${echo2Pin}) conductor is opened: Standby Sensor US2 echo pulse is lost -> triggers SENSOR2 ERR after ${usErrThr} consecutive read cycles.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "flow_a":
        case "flow_a_gnd": {
          const macroName = isM2 ? "FLOW_TR_LAB_A" : "FLOW_A";
          const permName = isM2 ? "TR_LAB_A PERMANENT FAIL" : "TRANSFER_A PERMANENT FAIL";
          const whatOpened = role === "flow_a_gnd"
            ? `Flow Switch A 0V return conductor is opened: Reed contact cannot pull MCU Pin ${flowAPin} (${macroName}) LOW`
            : `${macroName} (Pin ${flowAPin} INPUT_PULLUP) signal conductor is opened: Pin ${flowAPin} floats HIGH (No Flow detected)`;
          const base = `If ${whatOpened} when Pump A runs -> ${noFlowSec}s No-Flow watchdog expires -> COOL (${flowCooldownSec}s) -> TEST (${noFlowSec}s) -> after ${maxFlowRetry} retries latches ${permName} and fails over to Pump B!`;
          return base + formatInoAndPyErrorBlock(flowACodes, meta);
        }
        case "flow_b":
        case "flow_b_gnd": {
          const macroName = isM2 ? "FLOW_TR_LAB_B" : "FLOW_B";
          const permName = isM2 ? "TR_LAB_B PERMANENT FAIL" : "TRANSFER_B PERMANENT FAIL";
          const whatOpened = role === "flow_b_gnd"
            ? `Flow Switch B 0V return conductor is opened: Reed contact cannot pull MCU Pin ${flowBPin} (${macroName}) LOW`
            : `${macroName} (Pin ${flowBPin} INPUT_PULLUP) signal conductor is opened: Pin ${flowBPin} floats HIGH (No Flow detected)`;
          const base = `If ${whatOpened} when Pump B runs -> ${noFlowSec}s No-Flow watchdog expires -> COOL (${flowCooldownSec}s) -> TEST (${noFlowSec}s) -> after ${maxFlowRetry} retries latches ${permName}!`;
          return base + formatInoAndPyErrorBlock(flowBCodes, meta);
        }
        case "flow_c":
        case "flow_c_gnd": {
          const whatOpened = role === "flow_c_gnd"
            ? `Flow Switch C 0V return conductor is opened: Submersible discharge flow is not detected on Pin ${flowCPin} (FLOW_C)`
            : `FLOW_C (Pin ${flowCPin} INPUT_PULLUP) signal conductor is opened: Submersible discharge flow is not detected for ${noFlowSec}s`;
          const base = `If ${whatOpened} -> triggers FLOW_C ERR after ${noFlowSec}s and trips Submersible Pump (Pin ${pumpSubPin}) for dry-run protection!`;
          return base + formatInoAndPyErrorBlock(["FLOW_C ERR"], meta);
        }
        case "toren_radar":
        case "toren_radar_gnd": {
          const whatOpened = role === "toren_radar_gnd"
            ? `Roof Tank Float Switch 0V return conductor is opened: Float switch cannot pull Pin ${torenPin} (TOREN) LOW when tank is full -> MCU continuously sees HIGH (Demand ON)`
            : `ROOF TANK FLOAT SWITCH (Pin ${torenPin} TOREN INPUT_PULLUP) conductor is opened: Internal pull-up holds Pin ${torenPin} HIGH (continuous water demand)`;
          const base = `If ${whatOpened} -> when Roof Tank L5 reaches Full threshold, triggers RADAR_STUCK_ON after ${radarStuckOnSec}s and trips Series NC Interlock Relay (Pin ${relaySeriPin})!`;
          return base + formatInoAndPyErrorBlock(["RADAR_STUCK_ON"], meta);
        }
        case "pressure_sw":
        case "pressure_sw_gnd": {
          const whatOpened = role === "pressure_sw_gnd"
            ? `Lab Distribution Pressure Switch 0V conductor is opened: Pin ${pressPin} (PRESSURE_SWITCH_PIN) on Mega 2 remains pulled HIGH`
            : `LAB PRESSURE SWITCH (Pin ${pressPin} PRESSURE_SWITCH_PIN INPUT_PULLUP) conductor is opened: Internal pull-up holds Pin ${pressPin} HIGH (line pressurized / no demand)`;
          return `If ${whatOpened} -> Lab Transfer Pumps A & B (Pins ${pumpAPin}/${pumpBPin}) de-energize in AUTO mode.
• ino (${meta.inoFilename}): digitalRead(PRESSURE_SWITCH_PIN) == HIGH -> pressure_demand = false (Pumps OFF)
• ${meta.pyFilename}: TR Lab A & TR Lab B status "⚪ OFF" (Standby / No Demand)`;
        }
        case "pump_a":
        case "contact_tra":
        case "contact_no1_tra":
        case "contact_com1_tra":
        case "sub_pump_a":
        case "sub_km_a":
        case "sub_motor_a": {
          const permName = isM2 ? "TR_LAB_A PERMANENT FAIL" : "TRANSFER_A PERMANENT FAIL";
          const codes = isM2 ? ["TR_LAB_A PERMANENT FAIL"] : ["FLOW_A ERR", "TRANSFER_A PERMANENT FAIL", "PUMP_A_PERMANENT_FAIL"];
          const base = `If Transfer Pump A Contactor / Motor drive (Pin ${pumpAPin}) is opened: Contactor A remains de-energized when commanded ON -> no discharge flow on Pin ${flowAPin} for ${noFlowSec}s -> after ${maxFlowRetry} retries latches ${permName} and fails over to Pump B.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "pump_b":
        case "contact_trb":
        case "contact_no2_trb":
        case "contact_com2_trb":
        case "sub_pump_b":
        case "sub_km_b":
        case "sub_motor_b": {
          const permName = isM2 ? "TR_LAB_B PERMANENT FAIL" : "TRANSFER_B PERMANENT FAIL";
          const codes = isM2 ? ["TR_LAB_B PERMANENT FAIL"] : ["FLOW_B ERR", "TRANSFER_B PERMANENT FAIL", "PUMP_B_PERMANENT_FAIL"];
          const base = `If Transfer Pump B Contactor / Motor drive (Pin ${pumpBPin}) is opened: Contactor B cannot energize during primary or backup operation -> no discharge flow on Pin ${flowBPin} for ${noFlowSec}s -> after ${maxFlowRetry} retries latches ${permName}.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "pump_sub":
        case "contact_sub":
        case "contact_no3_sub":
        case "contact_com3_sub":
        case "sub_pump_sub":
        case "sub_km_sub":
        case "sub_motor_sub": {
          const base = `If Submersible Pump Contactor / Motor drive (Pin ${pumpSubPin}) is opened: Deep-well submersible pump cannot produce flow on Pin ${flowCPin} (FLOW_C) when Ground Tank drops below Low setpoint -> triggers FLOW_C ERR after ${noFlowSec}s.`;
          return base + formatInoAndPyErrorBlock(["FLOW_C ERR", "LEVEL KRITIS"], meta);
        }
        case "relay_pumps_vcc":
        case "relay_pumps_gnd":
        case "sub_rp_vcc":
        case "sub_rp_gnd":
        case "sub_km_n": {
          const codes = isM2
            ? ["TR_LAB_A PERMANENT FAIL", "TR_LAB_B PERMANENT FAIL"]
            : ["FLOW_A ERR", "FLOW_B ERR", "FLOW_C ERR", "TRANSFER_A PERMANENT FAIL", "TRANSFER_B PERMANENT FAIL"];
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || `If Pump Contactor Relay Module power/return conductor is opened: All pump contactors lose drive -> no flow detected after ${noFlowSec}s.`;
          return base + formatInoAndPyErrorBlock(codes, meta);
        }
        case "relay_seri":
        case "sub_relay_seri":
        case "sub_seri_nc": {
          const base = `If SERIES NC INTERLOCK RELAY (Pin ${relaySeriPin} RELAY_SERI_TR) conductor is opened: Mega 1 cannot break the float switch circuit during a RADAR_STUCK_ON overfill condition (> ${radarStuckOnSec}s).`;
          return base + formatInoAndPyErrorBlock(["RADAR_STUCK_ON"], meta);
        }
        case "relay_para":
        case "sub_relay_para":
        case "sub_byp_a": {
          const base = `If PARALLEL BACKUP CONTACTOR A (Pin ${relayParaPin} RELAY_PARALEL_A) conductor is opened: During RADAR_STUCK_OFF failover (> ${radarStuckOffSec}s), bypass relay A cannot energize Pump A -> latches PUMP_A_PERMANENT_FAIL and escalates to Backup Contactor B (Pin ${relayParbPin}).`;
          return base + formatInoAndPyErrorBlock(["RADAR_STUCK_OFF", "PUMP_A_PERMANENT_FAIL"], meta);
        }
        case "relay_parb":
        case "sub_relay_parb":
        case "sub_byp_b": {
          const base = `If PARALLEL BACKUP CONTACTOR B (Pin ${relayParbPin} RELAY_PARALEL_B) conductor is opened: Backup relay B cannot energize Pump B during failover -> latches PUMP_B_PERMANENT_FAIL and BOTH_PUMPS_FAIL.`;
          return base + formatInoAndPyErrorBlock(["PUMP_B_PERMANENT_FAIL", "BOTH_PUMPS_FAIL"], meta);
        }
        case "relay_failover_vcc":
        case "relay_failover_gnd":
        case "sub_fo_vcc":
        case "sub_fo_gnd": {
          const base = `If Failover Interlock Relay Module supply/ground conductor is opened: Series NC Interlock Relay (Pin ${relaySeriPin}) and Parallel Backup Contactors A/B (Pins ${relayParaPin}/${relayParbPin}) cannot actuate during float switch failure -> triggers BOTH_PUMPS_FAIL during backup.`;
          return base + formatInoAndPyErrorBlock(["RADAR_STUCK_OFF", "RADAR_STUCK_ON", "BOTH_PUMPS_FAIL"], meta);
        }
        case "rtc_vcc":
        case "rtc_gnd":
        case "rtc_sda":
        case "rtc_scl": {
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || "If DS3231 RTC conductor is opened: I2C communication to address 0x68 fails -> triggers RTC ERROR.";
          return base + formatInoAndPyErrorBlock(["RTC ERROR"], meta, {
            customInoText: `getTimestamp() -> "RTC-ERROR" ("X RTC not found!")`
          });
        }
        case "oled_vcc":
        case "oled_gnd":
        case "oled_sda":
        case "oled_scl": {
          const i2cTimeout = meta.getNum("I2C_TIMEOUT_MS", 3000);
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || "If SH1106 OLED conductor is opened: The 128x64 OLED panel loses power/I2C bus and goes blank.";
          return base + `
• ino (${meta.inoFilename}): Wire.setWireTimeout(${i2cTimeout}, true) prevents MCU hang while SH1106 (0x3C) is disconnected
• ${meta.pyFilename}: SCADA HTTP telemetry remains ONLINE (local OLED panel blank)`;
        }
        case "i2c_vcc":
        case "i2c_gnd":
        case "i2c_sda":
        case "i2c_scl": {
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || "If I2C Bus (Pins 20/21) conductor is opened: Serial communication to SH1106 OLED (0x3C) and DS3231 RTC (0x68) is interrupted.";
          return base + formatInoAndPyErrorBlock(["RTC ERROR"], meta, {
            customInoText: `getTimestamp() -> "RTC-ERROR" & local SH1106 OLED blank`
          });
        }
        case "uart_rx":
        case "rs485_ro":
        case "rs485_bus_b": {
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || `If Roof Tank L5 receive path to Mega RX2 (Pin 17) is opened: Mega 1 stops receiving remote Roof Tank L5 level frames -> enters FAIL_PASS mode after ${torenTimeoutSec}s timeout.`;
          return base + formatInoAndPyErrorBlock(["TOREN_LT5_TIMEOUT"], meta, {
            customInoText: `enterState(OS_FAIL_PASSIVE, "Data Toren Lt.5 timeout") -> override_state: "FAIL_PASS"`,
            customPyText: `Toren Lt.5 (backup): "tidak ada data" | Backup radar: "FAIL_PASS" | Event: "WARNING: Backup radar nonaktif sementara - data level Toren Lt.5 tidak masuk ke Ground Tank (cek Mega 2 / jaringan)."` // simide-allow-id
          });
        }
        case "uart_tx":
        case "rs485_di":
        case "rs485_bus_a":
        case "lls_hv":
        case "lls_lv":
        case "lls_gnd":
        case "rs485_vcc":
        case "rs485_gnd":
        case "rs485_de":
        case "buck_3v3_vin":
        case "buck_3v3_vin_gnd":
        case "esp_vcc":
        case "esp_gnd": {
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || "If UART / RS485 / ESP32 Bridge conductor is opened: Telemetry link between Mega 2560 and ESP32 / Server stops.";
          const codes = (role === "esp_vcc" || role === "esp_gnd") ? ["WIFI ERROR", "TOREN_LT5_TIMEOUT"] : ["TOREN_LT5_TIMEOUT"];
          return base + formatInoAndPyErrorBlock(codes, meta, {
            customInoText: `ESP32 (${meta.espFilename}): {"status":"error","message":"Mega tidak merespon (timeout)"}`, // simide-allow-id
            customPyText: `Status badge: "OFFLINE" | Event: "WARNING: OFFLINE - tidak ada data masuk > ${offlineSec} detik"` // simide-allow-id
          });
        }
        case "pwr_adapter_vcc":
        case "pwr_adapter_gnd":
        case "buck_5v_vcc":
        case "buck_5v_gnd":
        case "sub_pwr_12v":
        case "sub_pwr_5v":
        case "sub_pwr_gnd": {
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || "If main power/ground supply conductor is opened: +5.0V rail collapses to 0V -> MCU and all peripherals de-energize.";
          return base + `
• ino (${meta.inoFilename}): MCU de-energized (0V supply) — all outputs drop to fail-safe state
• ${meta.pyFilename}: Card status "OFFLINE" | Event: "WARNING: OFFLINE - tidak ada data masuk > ${offlineSec} detik"`; // simide-allow-id
        }
        case "btn_oled":
        case "btn_mode":
        case "btn_tra":
        case "btn_trb":
        case "btn_sub":
        case "btn_gnd":
        case "sub_btn_oled":
        case "sub_btn_mode":
        case "sub_btn_tra":
        case "sub_btn_trb":
        case "sub_btn_sub":
        case "sub_btn_gnd": {
          const base = STATIC_WIRE_ROLE_IMPACT_FALLBACK[role] || "If Operator Station pushbutton conductor is opened: Physical panel pushbutton cannot pull MCU INPUT_PULLUP pin LOW.";
          return base + `
• ino (${meta.inoFilename}): INPUT_PULLUP pin remains HIGH (physical button press ignored; remote HTTP commands via ${meta.pyFilename} remain operational)`;
        }
        default: {
          if (STATIC_WIRE_ROLE_IMPACT_FALLBACK[role]) {
            return STATIC_WIRE_ROLE_IMPACT_FALLBACK[role];
          }
          return "";
        }
      }
    }
    window.buildRoleDynamicImpact = buildRoleDynamicImpact;
    // =========================================================================
    //  UNIVERSAL PROJECT-AGNOSTIC .INO + .PY + NETLIST CAUSAL TRACER
    //  Works for ANY arbitrary .ino sketch and ANY Python server/dashboard file
    // =========================================================================
    export function analyzeUniversalInoAndPyForWire(conn, schemObj, meta, graphIntact, graphCut) {
      if (!conn || !meta) return null;
      const st = simState; // imported from src/02, always defined (FND-A2 M2)
      const activePreset = st.activePreset || "mega1";
      const isMega2 = (activePreset === "mega2" || st.activeNodeId === "node_mega2");
      const nodeId = isMega2 ? "node_mega2" : "node_mega1";
      const fwKey = isMega2 ? "mega2_ino" : "mega1_ino";

      let inoCode = "";
      const nodes = st.projectTree && Array.isArray(st.projectTree.nodes) ? st.projectTree.nodes : [];
      const nodeObj = nodes.find(n => n.id === nodeId || n.target_key === activePreset);
      if (nodeObj && nodeObj.ino_content && nodeObj.ino_content.length > 50) {
        inoCode = nodeObj.ino_content;
      } else if (st.firmwareFiles && st.firmwareFiles[fwKey] && st.firmwareFiles[fwKey].code) {
        inoCode = st.firmwareFiles[fwKey].code;
      }

      let pyCode = "";
      const sw = st.projectTree && st.projectTree.server_workspace;
      if (sw && Array.isArray(sw.files) && sw.main_py) {
        const mainPy = sw.main_py;
        const pyFile = sw.files.find(f => f.path === mainPy || f.name === mainPy);
        if (pyFile && pyFile.content) pyCode = pyFile.content;
      }

      const cleanIno = (inoCode || "").replace(/\/\*[\s\S]*?\*\//g, "");
      const parts = (schemObj && Array.isArray(schemObj.parts)) ? schemObj.parts : [];
      const partMap = {};
      parts.forEach(p => { partMap[p.id] = p; });

      // 1. Identify endpoints, components, and MCU pins affected by cutting this wire
      const epA = String(conn[0] || "");
      const epB = String(conn[1] || "");
      const [partIdA, pinIdA] = epA.split(":");
      const [partIdB, pinIdB] = epB.split(":");
      const partA = partMap[partIdA];
      const partB = partMap[partIdB];

      // Build pin-to-macro map from .ino (#define MACRO PIN and const int MACRO = PIN)
      const pinToMacros = {};
      const macroToPin = {};
      const inoLines = cleanIno.split(/\r?\n/);
      inoLines.forEach(rawLine => {
        const line = rawLine.replace(/\/\/.*$/, "").trim();
        let m = line.match(/^#define\s+([A-Za-z0-9_]+)\s+([A-Za-z0-9_]+)$/);
        if (!m) {
          m = line.match(/^(?:const\s+)?(?:uint8_t|int|byte)\s+([A-Za-z0-9_]+)\s*=\s*([A-Za-z0-9_]+)\s*;/);
        }
        if (m) {
          const macro = m[1];
          const val = m[2];
          if (/^(A\d+|\d+|D\d+|GPIO\d+)$/.test(val) && !/(DELAY|TIMEOUT|INTERVAL|SAMPLES|OFFSET|HEIGHT|DISTANCE|THRESHOLD|RETRY|MAGIC|CLOCK|COUNT|MAX|VER|BAUD|PORT|LEN|SIZE|PAGE|ADDR)/.test(macro)) {
            const normPin = val.replace(/^D(\d+)$/, "$1").replace(/^GPIO(\d+)$/, "$1");
            if (!pinToMacros[normPin]) pinToMacros[normPin] = [];
            if (!pinToMacros[normPin].includes(macro)) pinToMacros[normPin].push(macro);
            macroToPin[macro] = normPin;
          }
        }
      });

      // Find which peripheral part(s) and MCU pin(s) are involved on this wire or lose power/ground when cut
      const affectedMcuPins = [];
      const affectedPeripherals = [];

      const inspectEndpointPair = (pA, pinA, pB, pinB) => {
        if (pA === "mcu1" || (partMap[pA] && /mega|uno|nano|esp32/i.test(partMap[pA].type || ""))) {
          if (/^(A\d+|\d+)$/.test(pinA)) affectedMcuPins.push({ mcuId: pA, pin: pinA, targetPartId: pB, targetPin: pinB });
        }
        if (pB === "mcu1" || (partMap[pB] && /mega|uno|nano|esp32/i.test(partMap[pB].type || ""))) {
          if (/^(A\d+|\d+)$/.test(pinB)) affectedMcuPins.push({ mcuId: pB, pin: pinB, targetPartId: pA, targetPin: pinA });
        }
        const nonMcuId = (pA !== "mcu1") ? pA : ((pB !== "mcu1") ? pB : null);
        if (nonMcuId && partMap[nonMcuId]) {
          affectedPeripherals.push({ part: partMap[nonMcuId], pin: (nonMcuId === pA ? pinA : pinB) });
        }
      };
      inspectEndpointPair(partIdA, pinIdA, partIdB, pinIdB);

      // If this wire is a GND or VCC wire, find all peripherals that lose GND or VCC when this wire is cut, and collect their signal pins to MCU!
      const isGndWire = /GND/i.test(pinIdA) || /GND/i.test(pinIdB);
      const isVccWire = /VCC|5V|3V3|3\.3V|12V|VIN|VOUT/i.test(pinIdA) || /VCC|5V|3V3|3\.3V|12V|VIN|VOUT/i.test(pinIdB);

      const deEnergizedParts = [];
      if ((isGndWire || isVccWire) && graphIntact && graphCut && schemObj && Array.isArray(schemObj.connections)) {
        const refPin = isGndWire ? "mcu1:GND" : "mcu1:5V";
        parts.forEach(p => {
          if (p.id === "mcu1") return;
          const pPin = isGndWire ? `${p.id}:GND` : `${p.id}:VCC`;
          if (graphIntact.isConnected(refPin, pPin) && !graphCut.isConnected(refPin, pPin)) {
            deEnergizedParts.push(p);
            // Find any signal wires from this peripheral to mcu1
            schemObj.connections.forEach(c => {
              if (c[4] && c[4].cut) return;
              const [cA, cPinA] = String(c[0]).split(":");
              const [cB, cPinB] = String(c[1]).split(":");
              if (cA === p.id && cB === "mcu1" && /^(A\d+|\d+)$/.test(cPinB)) {
                affectedMcuPins.push({ mcuId: "mcu1", pin: cPinB, targetPartId: p.id, targetPin: cPinA, viaSupplyCut: isGndWire ? "GND" : "VCC" });
              } else if (cB === p.id && cA === "mcu1" && /^(A\d+|\d+)$/.test(cPinA)) {
                affectedMcuPins.push({ mcuId: "mcu1", pin: cPinA, targetPartId: p.id, targetPin: cPinB, viaSupplyCut: isGndWire ? "GND" : "VCC" });
              }
            });
          }
        });
      }

      // 2. Collect all relevant .ino macros for the affected MCU pins
      const relevantMacros = [];
      affectedMcuPins.forEach(item => {
        const macros = pinToMacros[item.pin] || [];
        macros.forEach(m => {
          if (!relevantMacros.some(x => x.macro === m)) {
            relevantMacros.push({ macro: m, pin: item.pin, targetPartId: item.targetPartId, targetPin: item.targetPin, viaSupplyCut: item.viaSupplyCut });
          }
        });
      });

      if (relevantMacros.length === 0) return null;

      // 3. Trace how these macros are used in .ino:
      //    - pinMode (INPUT_PULLUP, INPUT, OUTPUT)
      //    - variables assigned from reading these macros (e.g. bool flow = !digitalRead(MACRO); or float d = readUltrasonic(TRIG, ECHO))
      //    - error strings / Serial / OLED / JSON keys triggered when the macro fails
      const tracedVars = new Set(relevantMacros.map(m => m.macro));
      inoLines.forEach(rawLine => {
        const line = rawLine.replace(/\/\/.*$/, "").trim();
        relevantMacros.forEach(({ macro }) => {
          if (line.includes(macro)) {
            const mAssign = line.match(/(?:bool|int|float|long|unsigned\s+long|uint8_t|double)?\s*([A-Za-z0-9_]+)\s*=\s*[^;]*\bnew_macro\b/.source.replace("new_macro", macro));
            if (mAssign && mAssign[1] && !["if", "while", "for", "return"].includes(mAssign[1])) {
              tracedVars.add(mAssign[1]);
            }
          }
        });
      });

      // Scan .ino blocks/lines around any traced macro or variable to extract:
      // - error codes / string literals
      // - timeout / threshold constants used with them
      // - actuators written in response
      const discoveredErrorCodes = [];
      const discoveredInoMessages = [];
      const discoveredTimeouts = [];
      const discoveredActuators = [];
      const discoveredJsonKeys = [];

      for (let i = 0; i < inoLines.length; i++) {
        const line = inoLines[i].replace(/\/\/.*$/, "").trim();
        if (!line) continue;
        let hit = false;
        for (const v of tracedVars) {
          if (new RegExp(`\\b${v}\\b`).test(line)) {
            hit = true;
            break;
          }
        }
        if (!hit) continue;

        // Inspect window of [i - 2 .. i + 18] lines in .ino
        const winStart = Math.max(0, i - 2);
        const winEnd = Math.min(inoLines.length - 1, i + 18);
        const windowText = inoLines.slice(winStart, winEnd + 1).map(l => l.replace(/\/\/.*$/, "").trim()).join("\n");

        // Extract timeouts/thresholds compared in this window
        const mTimeouts = windowText.matchAll(/(?:>=|>|==|<|<=)\s*([A-Z][A-Z0-9_]{3,})/g);
        for (const mt of mTimeouts) {
          const tName = mt[1];
          if (meta.inoDefines[tName] !== undefined && !discoveredTimeouts.includes(tName)) {
            discoveredTimeouts.push(tName);
          }
        }

        // Extract digitalWrite actuators in this window
        const mWrites = windowText.matchAll(/digitalWrite\s*\(\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)\s*\)/g);
        for (const mw of mWrites) {
          const actMacro = mw[1];
          const actState = mw[2];
          if (!tracedVars.has(actMacro)) {
            const entry = `${actMacro}=${actState}`;
            if (!discoveredActuators.includes(entry)) discoveredActuators.push(entry);
          }
        }

        // Extract error strings or Serial/OLED/LCD messages in this window
        const mStrs = windowText.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"/g);
        for (const ms of mStrs) {
          const sVal = ms[1].trim();
          if (!sVal || sVal.length < 3) continue;
          if (meta.inoErrorRef[sVal] || meta.pyErrorRef[sVal] || /(ERR|FAIL|ERROR|ALARM|TIMEOUT|FAULT|STUCK|CRITICAL|KRITIS|RUSAK|GAGAL|MATI|OVERHEAT|LOW|HIGH)/i.test(sVal)) { // simide-allow-id
            if (!discoveredErrorCodes.includes(sVal)) discoveredErrorCodes.push(sVal);
          } else if (/(Serial\.|oled\.|lcd\.|display\.)/.test(windowText) && sVal.length >= 4 && !sVal.startsWith("%") && !sVal.startsWith("{")) {
            if (!discoveredInoMessages.includes(sVal)) discoveredInoMessages.push(sVal);
          }
        }

        // Extract JSON keys formatted in snprintf / ArduinoJson (e.g. doc["key"] or \"key\":)
        const mJson = windowText.matchAll(/(?:doc\[\s*"([A-Za-z0-9_]+)"\s*\]|\\"([A-Za-z0-9_]+)\\"\s*:)/g);
        for (const mj of mJson) {
          const jk = mj[1] || mj[2];
          if (jk && !discoveredJsonKeys.includes(jk)) discoveredJsonKeys.push(jk);
        }
      }

      // 4. Scan Python server/dashboard code for any discoveredErrorCodes or discoveredJsonKeys!
      const discoveredPyMatches = [];
      if (pyCode) {
        // First check structured meta.pyErrorRef
        discoveredErrorCodes.forEach(code => {
          const cleanCode = code.trim();
          const ref = meta.pyErrorRef[cleanCode];
          if (ref) {
            const msg = `${ref.icon ? ref.icon + " " : ""}${ref.judul} [${ref.kat}]: "${ref.desc}" (→ ${ref.saran})`;
            if (!discoveredPyMatches.includes(msg)) discoveredPyMatches.push(msg);
          }
        });

        // Also scan raw .py lines for any custom dictionary entries, alarm checks, or UI strings referencing the error codes or JSON keys
        const pyLines = pyCode.split(/\r?\n/);
        const searchTerms = [...discoveredErrorCodes.map(c => c.trim()), ...discoveredJsonKeys].filter(t => t && t.length >= 3);
        for (const term of searchTerms) {
          if (discoveredPyMatches.length >= 4) break;
          for (let pi = 0; pi < pyLines.length; pi++) {
            const pl = pyLines[pi].trim();
            if (!pl || pl.startsWith("#")) continue;
            if (pl.includes(`'${term}'`) || pl.includes(`"${term}"`)) {
              // Look for string literals on this line or the next 3 lines that represent alarm/status/message output
              const pyWin = pyLines.slice(pi, Math.min(pyLines.length, pi + 4)).join(" ");
              const mPyStrs = pyWin.matchAll(/['"]([^'"]{6,120})['"]/g);
              for (const mps of mPyStrs) {
                const ps = mps[1].trim();
                if (ps === term) continue;
                if (/(ERR|FAIL|ALARM|WARN|RUSAK|GAGAL|MATI|CRITICAL|KRITIS|OFFLINE|TIMEOUT|FAULT|OVERHEAT|LOW|HIGH|NORMAL|STANDBY|Cek |Periksa )/i.test(ps)) { // simide-allow-id
                  const formatted = `"${term}" → "${ps}"`;
                  if (!discoveredPyMatches.some(x => x.includes(ps))) {
                    discoveredPyMatches.push(formatted);
                    if (discoveredPyMatches.length >= 4) break;
                  }
                }
              }
            }
          }
        }
      }

      // 5. Build Universal English Causal Chain + Verbatim .ino & .py Error Output
      const primaryMacroInfo = relevantMacros[0];
      const partObj = partMap[primaryMacroInfo.targetPartId] || (deEnergizedParts[0]) || partA || partB;
      const partName = partObj ? (partObj.label || (partObj.attrs && partObj.attrs.label) || partObj.id) : (primaryMacroInfo.targetPartId || "Component");
      const macrosDesc = relevantMacros.map(m => {
        const pm = meta.inoPinModes[m.macro] ? ` ${meta.inoPinModes[m.macro]}` : "";
        return `${m.macro} (Pin ${m.pin}${pm})`;
      }).join(", ");

      let electricalEffect = "";
      if (isGndWire) {
        electricalEffect = `${partName} loses 0V ground reference (open-ground fault) on ${macrosDesc}`;
      } else if (isVccWire) {
        electricalEffect = `${partName} loses supply voltage (open-power fault) on ${macrosDesc}`;
      } else {
        const pm = meta.inoPinModes[primaryMacroInfo.macro] || "";
        if (pm === "INPUT_PULLUP") {
          electricalEffect = `MCU ${macrosDesc} floats HIGH (open-circuit on INPUT_PULLUP line from ${partName})`;
        } else if (pm === "OUTPUT") {
          electricalEffect = `Actuator drive from MCU ${macrosDesc} to ${partName} is interrupted (open-circuit)`;
        } else {
          electricalEffect = `Signal path between ${partName} and MCU ${macrosDesc} is interrupted`;
        }
      }

      const timeoutDesc = discoveredTimeouts.slice(0, 2).map(t => {
        const val = meta.getNum(t, null);
        if (val !== null && val >= 1000) return `${t} (${Math.round(val / 1000)}s)`;
        if (val !== null) return `${t}=${val}`;
        return t;
      }).join(", ");

      const actuatorDesc = discoveredActuators.slice(0, 2).join(", ");
      const errCodesSummary = discoveredErrorCodes.slice(0, 3).map(c => c.trim()).join(" / ");

      let causalSentence = `If conductor (${epA} ⇄ ${epB}) is opened: ${electricalEffect}`;
      if (timeoutDesc) causalSentence += ` -> after ${timeoutDesc}`;
      if (errCodesSummary) causalSentence += ` -> triggers ${errCodesSummary}`;
      if (actuatorDesc) causalSentence += ` (${actuatorDesc})`;
      causalSentence += ".";

      const inoReportParts = [];
      discoveredErrorCodes.slice(0, 3).forEach(c => {
        const cleanC = c.trim();
        const ref = meta.inoErrorRef[cleanC];
        if (ref) {
          inoReportParts.push(`"${cleanC}" (OLED: "${ref.judul}" — "${ref.saran}")`);
        } else {
          inoReportParts.push(`"${cleanC}"`);
        }
      });
      if (discoveredInoMessages.length > 0) {
        const extraMsgs = discoveredInoMessages.slice(0, 2).map(m => `"${m}"`).join(", ");
        if (inoReportParts.length > 0) {
          inoReportParts.push(`(Display/Serial: ${extraMsgs})`);
        } else {
          inoReportParts.push(extraMsgs);
        }
      }
      if (inoReportParts.length === 0) {
        inoReportParts.push(`Pin ${ macrosDesc } fault state in ${meta.inoFilename}`);
      }

      const lines = [causalSentence];
      lines.push(`• ino (${meta.inoFilename}): ${inoReportParts.join(" -> ")}`);
      if (discoveredPyMatches.length > 0) {
        lines.push(`• ${meta.pyFilename}: ${discoveredPyMatches.join(" | ")}`);
      }
      return lines.join("\n");
    }
    window.analyzeUniversalInoAndPyForWire = analyzeUniversalInoAndPyForWire;


    export const WIRE_ROLE_IMPACT = new Proxy(STATIC_WIRE_ROLE_IMPACT_FALLBACK, {
      get(target, prop) {
        if (typeof prop === "string" && prop in target) {
          try {
            const meta = extractLiveInoAndDashboardMeta();
            const dyn = buildRoleDynamicImpact(prop, meta, {});
            if (dyn) return dyn;
          } catch (e) {}
          return target[prop];
        }
        return target[prop];
      }
    });
    window.WIRE_ROLE_IMPACT = WIRE_ROLE_IMPACT;

// Example assets (assets/examples/<name>/...) are plain files fetched on demand, never built-in defaults.
// window.simideLoadExampleAsset(relPath) -> Promise<string>
//   relPath is relative to assets/examples/ (e.g. "groundtank/firmware/sketch.ino"), unencoded.
//   Rejects on unsafe paths and on non-OK HTTP responses. Not called automatically; use it only
//   from explicit "load example" actions.
(function () {
  "use strict";
  window.simideLoadExampleAsset = function simideLoadExampleAsset(relPath) {
    return new Promise(function (resolve, reject) {
      var safe = (typeof simideSafeRelPath === "function") ? simideSafeRelPath(relPath) : "";
      if (!safe) {
        reject(new Error("simideLoadExampleAsset: unsafe or empty path"));
        return;
      }
      // Encode each segment so "%2e%2e", "?" or "#" cannot change the resolved location.
      var encoded = safe.split("/").map(encodeURIComponent).join("/");
      var url;
      try {
        url = new URL("assets/examples/" + encoded, document.baseURI || window.location.href).href;
      } catch (e) {
        reject(e);
        return;
      }
      fetch(url, { cache: "no-store" }).then(function (resp) {
        if (!resp.ok) throw new Error("simideLoadExampleAsset: HTTP " + resp.status + " for assets/examples/" + safe);
        return resp.text();
      }).then(resolve, reject);
    });
  };
})();


// Keep the Settings "Bridge URL" field in sync with the origin that actually serves SimIDE.
(function () {
  try {
    var ib = document.getElementById("inputBridgeUrl");
    if (ib && typeof simState !== "undefined" && simState.bridgeUrl) ib.value = simState.bridgeUrl;
  } catch (e) { /* settings field is optional */ }
})();
