import "./00_simide_core_utils.js";
import "./00b_esm_modules.gen.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_EXAMPLE_SCHEMATICS;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_EXAMPLE_SCHEMATICS":
      SIMIDE_EXAMPLE_SCHEMATICS = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 02f: built-in example schematic data (Groundtank sample: Mega 1 / Mega 2 nodes and their sub-assemblies)
// Moved out of createDefaultSchematic (02_boards_and_subassembly_presets.js) without changes (P147 CLEAN-3); each entry returns a fresh object.
    window.SIMIDE_EXAMPLE_SCHEMATICS = simideBind__("SIMIDE_EXAMPLE_SCHEMATICS", SIMIDE_EXAMPLE_SCHEMATICS || {});
    SIMIDE_EXAMPLE_SCHEMATICS["mega2"] = () => ({
          version: 1,
          author: "Sandi Widigdo - SimIDE — Microcontroller Studio (Mega 2 Toren Lt.5 v26)",
          editor: "simide",
          parts: [
            {
              type: "simide-arduino-mega",
              id: "mcu1",
              label: "Arduino Mega 2560 (MEGA_2 v26)",
              top: 190,
              left: 345,
              w: 430,
              h: 270,
              attrs: { node: "MEGA_2" },
              pins: [
                { name: "5V", side: "top", offset: 35, desc: "+5V Supply Rail (Top)" },
                { name: "22", side: "top", offset: 95, desc: "TRIG1 (US1)" },
                { name: "23", side: "top", offset: 150, desc: "ECHO1 (US1)" },
                { name: "GND", side: "top", offset: 215, desc: "Ground Rail (Top)" },
                { name: "19", side: "top", offset: 285, desc: "TRIG2 (US2)" },
                { name: "25", side: "top", offset: 345, desc: "ECHO2 (US2)" },
                { name: "2", side: "left", offset: 50, desc: "FLOW_TR_LAB_A (Pin 2)" },
                { name: "3", side: "left", offset: 110, desc: "FLOW_TR_LAB_B (Pin 3)" },
                { name: "5", side: "left", offset: 170, desc: "PRESSURE_SWITCH (Pin 5)" },
                { name: "GND_L", side: "left", offset: 230, desc: "Switch Ground Return (GND)" },
                { name: "5V_R", side: "right", offset: 40, desc: "+5V Relay Supply" },
                { name: "26", side: "right", offset: 95, desc: "PUMP_TR_LAB_A (Pin 26)" },
                { name: "27", side: "right", offset: 145, desc: "PUMP_TR_LAB_B (Pin 27)" },
                { name: "4", side: "right", offset: 195, desc: "RS485_DE_RE (Pin 4)" },
                { name: "GND_R", side: "right", offset: 240, desc: "Relay Ground (GND)" },
                { name: "A0", side: "bottom", offset: 24, desc: "BTN_OLED (Pin A0)" },
                { name: "A1", side: "bottom", offset: 54, desc: "BTN_MODE (Pin A1)" },
                { name: "A3", side: "bottom", offset: 84, desc: "BTN_TR_LAB_A (Pin A3)" },
                { name: "A2", side: "bottom", offset: 114, desc: "BTN_TR_LAB_B (Pin A2)" },
                { name: "5V_B", side: "bottom", offset: 165, desc: "+5V Bus (RTC, OLED & ESP32)" },
                { name: "GND_B", side: "bottom", offset: 210, desc: "Common Ground (0V)" },
                { name: "20", side: "bottom", offset: 260, desc: "I2C SDA (Pin 20)" },
                { name: "21", side: "bottom", offset: 310, desc: "I2C SCL (Pin 21)" },
                { name: "16", side: "bottom", offset: 365, desc: "UART2 TX2 (Pin 16)" },
                { name: "17", side: "bottom", offset: 405, desc: "UART2 RX2 (Pin 17)" }
              ]
            },
            {
              type: "simide-aj-sr04m",
              id: "us1",
              label: "AJ-SR04M #1 (US1 Toren)",
              top: 15,
              left: 315,
              w: 205,
              h: 132,
              attrs: { distance: "48", waterLevelCm: "152", tankHeightCm: "200", sensorModel: "AJ-SR04M" },
              pins: [
                { name: "VCC", side: "bottom", offset: 28, desc: "VCC +5V" },
                { name: "TRIG", side: "bottom", offset: 78, desc: "TRIG1 (Pin 22)" },
                { name: "ECHO", side: "bottom", offset: 128, desc: "ECHO1 (Pin 23)" },
                { name: "GND", side: "bottom", offset: 178, desc: "GND" }
              ]
            },
            {
              type: "simide-aj-sr04m",
              id: "us2",
              label: "AJ-SR04M #2 (US2 Backup)",
              top: 15,
              left: 565,
              w: 205,
              h: 132,
              attrs: { distance: "48", waterLevelCm: "152", tankHeightCm: "200", sensorModel: "AJ-SR04M" },
              pins: [
                { name: "VCC", side: "bottom", offset: 28, desc: "VCC +5V" },
                { name: "TRIG", side: "bottom", offset: 78, desc: "TRIG2 (Pin 19)" },
                { name: "ECHO", side: "bottom", offset: 128, desc: "ECHO2 (Pin 25)" },
                { name: "GND", side: "bottom", offset: 178, desc: "GND" }
              ]
            },
            {
              type: "simide-slide-switch",
              id: "sw_flow_a",
            rotate: 270,
              label: "Flow Switch Lab A (Pin 2)",
              top: 170,
              left: 20,
              w: 200,
              h: 72,
              attrs: { value: "0", pin: "2" },
              pins: [
                { name: "OUT", side: "right", offset: 22, desc: "Flow Lab A Signal (Pin 2)" },
                { name: "GND", side: "right", offset: 52, desc: "Switch Ground Return" }
              ]
            },
            {
              type: "simide-slide-switch",
              id: "sw_flow_b",
            rotate: 270,
              label: "Flow Switch Lab B (Pin 3)",
              top: 260,
              left: 20,
              w: 200,
              h: 72,
              attrs: { value: "0", pin: "3" },
              pins: [
                { name: "OUT", side: "right", offset: 22, desc: "Flow Lab B Signal (Pin 3)" },
                { name: "GND", side: "right", offset: 52, desc: "Switch Ground Return" }
              ]
            },
            {
              type: "simide-slide-switch",
              id: "sw_press",
            rotate: 270,
              label: "Pressure Switch Lab (Pin 5)",
              top: 350,
              left: 20,
              w: 200,
              h: 72,
              attrs: { value: "0", pin: "5" },
              pins: [
                { name: "OUT", side: "right", offset: 22, desc: "Pressure Demand Signal (Pin 5)" },
                { name: "GND", side: "right", offset: 52, desc: "Switch Ground Return" }
              ]
            },
            {
            type: "simide-relay-module",
              id: "relay_pumps",
              label: "2 Relay Module (Pump Contactor Panel)",
              top: 330,
              left: 880,
              w: 280,
              h: 226,
              attrs: {
                mode: "ACTIVE_LOW",
                channels: "2",
                pinLayoutVer: "4",
                channelLabels: "LAB_A (26),LAB_B (27)"
              },
              pins: [
                { name: "GND", side: "bottom", offset: 68, desc: "Relay Module Ground (0V)" },
                { name: "IN_A", side: "bottom", offset: 116, desc: "IN1: Pump Transfer Lab A (Pin 26)" },
                { name: "IN_B", side: "bottom", offset: 164, desc: "IN2: Pump Transfer Lab B (Pin 27)" },
                { name: "VCC", side: "bottom", offset: 212, desc: "Relay Module VCC (+5V)" },
                { name: "NO1", side: "top", offset: 52, desc: "CH1 (LAB_A) Normally Open Contact" },
                { name: "COM1", side: "top", offset: 76, desc: "CH1 (LAB_A) Common Contact" },
                { name: "NC1", side: "top", offset: 100, desc: "CH1 (LAB_A) Normally Closed Contact" },
                { name: "NO2", side: "top", offset: 180, desc: "CH2 (LAB_B) Normally Open Contact" },
                { name: "COM2", side: "top", offset: 204, desc: "CH2 (LAB_B) Common Contact" },
                { name: "NC2", side: "top", offset: 228, desc: "CH2 (LAB_B) Normally Closed Contact" },
                { name: "L_220V", side: "bottom", offset: 196, desc: "220VAC MCC supply Line (L) — to -X2-MCC" },
                { name: "N_220V", side: "bottom", offset: 228, desc: "220VAC MCC supply Neutral (N) — to -X2-MCC" }
              ]
            },
            {
              type: "part-operator-panel",
              id: "btn_panel",
              label: "Operator Pushbutton & Pilot Station (A0-A3)",
              top: 495,
              left: 20,
              w: 300,
              h: 245,
              attrs: { node: "MEGA_2" },
              pins: [
                { name: "A0", side: "top", offset: 40, desc: "OLED Page / Alarm ACK Pushbutton (Pin A0)" },
                { name: "A1", side: "top", offset: 95, desc: "AUTO / MANUAL Selector Pushbutton (Pin A1)" },
                { name: "A3", side: "top", offset: 150, desc: "Manual Lab Pump A Pushbutton (Pin A3)" },
                { name: "A2", side: "top", offset: 205, desc: "Manual Lab Pump B Pushbutton (Pin A2)" },
                { name: "GND", side: "top", offset: 260, desc: "Operator Station Common Ground (0V)" },
                { name: "33_TRA", side: "right", offset: 40, desc: "Pilot LED Pump A (Pin 33/A9)" },
                { name: "34_TRB", side: "right", offset: 75, desc: "Pilot LED Pump B (Pin 34/A7)" },
                { name: "32_SUB", side: "right", offset: 110, desc: "Pilot LED Sub/OK (Pin 32/A4)" },
                { name: "38_ERR", side: "right", offset: 145, desc: "Fault Pilot LED (Pin 38/A5)" },
                { name: "48_OVR", side: "right", offset: 180, desc: "Override Pilot LED (Pin 48/5)" },
                { name: "47_BZR", side: "right", offset: 215, desc: "Piezo Alarm Horn (Pin 47)" }
              ]
            },
            {
              type: "simide-ds1307",
              id: "rtc1",
              label: "RTC DS3231SN I2C (0x68)",
              top: 505,
              left: 340,
              w: 205,
              h: 225,
              attrs: { tempC: "31.8", i2cAddr: "0x68" },
              pins: [
                { name: "VCC", side: "top", offset: 32, desc: "VCC +5V" },
                { name: "GND", side: "top", offset: 80, desc: "Ground (0V)" },
                { name: "SDA", side: "top", offset: 130, desc: "I2C SDA (Pin 20)" },
                { name: "SCL", side: "top", offset: 175, desc: "I2C SCL (Pin 21)" }
              ]
            },
            {
              type: "simide-ssd1306",
              id: "oled1",
              label: "SH1106 128x64 I2C OLED (0x3C)",
              top: 505,
              left: 565,
              w: 285,
              h: 225,
              attrs: { i2cAddr: "0x3C", driver: "SH1106" },
              pins: [
                { name: "GND", side: "top", offset: 45, desc: "OLED Ground (0V)" },
                { name: "VCC", side: "top", offset: 105, desc: "OLED VCC (+5V)" },
                { name: "SCL", side: "top", offset: 175, desc: "I2C SCL Clock (Pin 21)" },
                { name: "SDA", side: "top", offset: 240, desc: "I2C SDA Data (Pin 20)" }
              ]
            },
            {
              type: "simide-esp32-devkit-v1",
              id: "esp_bridge",
              label: "ESP32 DevKit V1 (RS485 + SD + DS18B20)",
              top: 505,
              left: 870,
              w: 315,
              h: 225,
              attrs: { tempC: "38.4", rssi: "-64", baud: "115200" },
              pins: [
                { name: "5V", side: "top", offset: 35, desc: "VIN +5V Supply" },
                { name: "GND", side: "top", offset: 95, desc: "Common Ground" },
                { name: "RX16", side: "top", offset: 160, desc: "RS485 RO / RX (Pin 16)" },
                { name: "TX17", side: "top", offset: 220, desc: "RS485 DI / TX (Pin 17)" },
                { name: "DE4", side: "top", offset: 280, desc: "RS485 DE/RE (Pin 4)" }
              ]
            }
          ],
          connections: [
            ["mcu1:5V", "us1:VCC", "#ef4444", [], { id: "w_us1_vcc", label: "US1 VCC (+5V)", role: "us1_vcc", cut: false }],
            ["mcu1:22", "us1:TRIG", "#22d3ee", [], { id: "w_us1_trig", label: "US1 TRIG (Pin 22)", role: "us1_trig", cut: false }],
            ["mcu1:23", "us1:ECHO", "#34d399", [], { id: "w_us1_echo", label: "US1 ECHO (Pin 23)", role: "us1_echo", cut: false }],
            ["mcu1:GND", "us1:GND", "#64748b", [], { id: "w_us1_gnd", label: "US1 GND (Ground)", role: "us1_gnd", cut: false }],
            ["mcu1:5V", "us2:VCC", "#ef4444", [], { id: "w_us2_vcc", label: "US2 VCC (+5V)", role: "us2_vcc", cut: false }],
            ["mcu1:19", "us2:TRIG", "#22d3ee", [], { id: "w_us2_trig", label: "US2 TRIG (Pin 19)", role: "us2_trig", cut: false }],
            ["mcu1:25", "us2:ECHO", "#34d399", [], { id: "w_us2_echo", label: "US2 ECHO (Pin 25)", role: "us2_echo", cut: false }],
            ["mcu1:GND", "us2:GND", "#64748b", [], { id: "w_us2_gnd", label: "US2 GND (Ground)", role: "us2_gnd", cut: false }],
            ["mcu1:2", "sw_flow_a:OUT", "#34d399", [], { id: "w_flow_a", label: "FLOW_TR_LAB_A Signal (Pin 2)", role: "flow_a", cut: false }],
            ["mcu1:GND_L", "sw_flow_a:GND", "#64748b", [], { id: "w_flow_a_gnd", label: "FLOW_TR_LAB_A GND", role: "flow_a_gnd", cut: false }],
            ["mcu1:3", "sw_flow_b:OUT", "#34d399", [], { id: "w_flow_b", label: "FLOW_TR_LAB_B Signal (Pin 3)", role: "flow_b", cut: false }],
            ["mcu1:GND_L", "sw_flow_b:GND", "#64748b", [], { id: "w_flow_b_gnd", label: "FLOW_TR_LAB_B GND", role: "flow_b_gnd", cut: false }],
            ["mcu1:5", "sw_press:OUT", "#f59e0b", [], { id: "w_press", label: "PRESSURE_SWITCH Signal (Pin 5)", role: "pressure_sw", cut: false }],
            ["mcu1:GND_L", "sw_press:GND", "#64748b", [], { id: "w_press_gnd", label: "PRESSURE_SWITCH GND", role: "pressure_sw_gnd", cut: false }],
            ["mcu1:5V_R", "relay_pumps:VCC", "#ef4444", [], { id: "w_rel_pumps_vcc", label: "Pump Contactor Relay VCC (+5V)", role: "relay_pumps_vcc", cut: false }],
            ["mcu1:26", "relay_pumps:IN_A", "#f59e0b", [], { id: "w_pump_a", label: "PUMP_TR_LAB_A (Pin 26)", role: "pump_a", cut: false }],
            ["mcu1:27", "relay_pumps:IN_B", "#f59e0b", [], { id: "w_pump_b", label: "PUMP_TR_LAB_B (Pin 27)", role: "pump_b", cut: false }],
            ["mcu1:GND_R", "relay_pumps:GND", "#64748b", [], { id: "w_rel_pumps_gnd", label: "Pump Contactor Relay GND (0V)", role: "relay_pumps_gnd", cut: false }],
            ["mcu1:A0", "btn_panel:A0", "#60a5fa", [], { id: "w_btn_oled", label: "BTN_OLED (Pin A0)", role: "btn_oled", cut: false }],
            ["mcu1:A1", "btn_panel:A1", "#fbbf24", [], { id: "w_btn_mode", label: "BTN_MODE (Pin A1)", role: "btn_mode", cut: false }],
            ["mcu1:A3", "btn_panel:A3", "#34d399", [], { id: "w_btn_tra", label: "BTN_TR_LAB_A (Pin A3)", role: "btn_tra", cut: false }],
            ["mcu1:A2", "btn_panel:A2", "#34d399", [], { id: "w_btn_trb", label: "BTN_TR_LAB_B (Pin A2)", role: "btn_trb", cut: false }],
            ["mcu1:GND_B", "btn_panel:GND", "#64748b", [], { id: "w_btn_gnd", label: "Panel Button Common GND", role: "btn_gnd", cut: false }],
            ["mcu1:5V_B", "rtc1:VCC", "#ef4444", [], { id: "w_rtc_vcc", label: "RTC DS3231 VCC (+5V)", role: "rtc_vcc", cut: false }],
            ["mcu1:GND_B", "rtc1:GND", "#64748b", [], { id: "w_rtc_gnd", label: "RTC DS3231 GND (0V)", role: "rtc_gnd", cut: false }],
            ["mcu1:20", "rtc1:SDA", "#a855f7", [], { id: "w_rtc_sda", label: "RTC DS3231 SDA (Pin 20)", role: "rtc_sda", cut: false }],
            ["mcu1:21", "rtc1:SCL", "#a855f7", [], { id: "w_rtc_scl", label: "RTC DS3231 SCL (Pin 21)", role: "rtc_scl", cut: false }],
            ["mcu1:GND_B", "oled1:GND", "#64748b", [], { id: "w_oled_gnd", label: "SH1106 OLED GND (0V)", role: "oled_gnd", cut: false }],
            ["mcu1:5V_B", "oled1:VCC", "#ef4444", [], { id: "w_oled_vcc", label: "SH1106 OLED VCC (+5V)", role: "oled_vcc", cut: false }],
            ["mcu1:21", "oled1:SCL", "#c084fc", [], { id: "w_oled_scl", label: "SH1106 OLED SCL (Pin 21)", role: "oled_scl", cut: false }],
            ["mcu1:20", "oled1:SDA", "#c084fc", [], { id: "w_oled_sda", label: "SH1106 OLED SDA (Pin 20)", role: "oled_sda", cut: false }],
            ["mcu1:5V_B", "esp_bridge:5V", "#ef4444", [], { id: "w_esp_vcc", label: "ESP32 Bridge VIN (+5V)", role: "esp_vcc", cut: false }],
            ["mcu1:GND_B", "esp_bridge:GND", "#64748b", [], { id: "w_esp_gnd", label: "ESP32 Bridge Common GND", role: "esp_gnd", cut: false }],
            ["mcu1:16", "esp_bridge:RX16", "#38bdf8", [], { id: "w_uart_tx", label: "RS485 TX2 -> ESP32 (Pin 16)", role: "uart_tx", cut: false }],
            ["mcu1:17", "esp_bridge:TX17", "#38bdf8", [], { id: "w_uart_rx", label: "RS485 RX2 <- ESP32 (Pin 17)", role: "uart_rx", cut: false }],
            ["mcu1:4", "esp_bridge:DE4", "#f59e0b", [], { id: "w_rs485_de", label: "RS485 DE/RE (Pin 4)", role: "rs485_de", cut: false }]
          ]
        });
    SIMIDE_EXAMPLE_SCHEMATICS["mega1"] = () => ({
        version: 1,
        author: "Sandi Widigdo - SimIDE — Microcontroller & IoT Simulation (Mega 1 Ground Tank v22.8)",
        editor: "simide",
        parts: [
          {
            type: "part-dc-power-adapter",
            id: "pwr_adapter",
            label: "DC Power Adaptor (220VAC -> 12V DC)",
            top: 24,
            left: 24,
            w: 205,
            h: 115,
            attrs: { acIn: "220VAC", dcOut: "12.0V", maxA: "5.0A" },
            pins: [
              { name: "V_PLUS", side: "right", offset: 36, desc: "+12V DC Unregulated/Adapter Output (>5V)" },
              { name: "GND_OUT", side: "right", offset: 82, desc: "0V DC Ground Return" }
            ]
          },
          {
            type: "part-dcdc-stepdown",
            id: "buck_5v",
            label: "LM2596S Step-Down Buck (12V -> 5.0V DC)",
            top: 24,
            left: 310,
            w: 210,
            h: 102,
            attrs: { vin: "12.0V", vout: "5.0V", ic: "LM2596S" },
            pins: [
              { name: "VIN_PLUS", side: "left", offset: 14, desc: "DC Input >5V (+12V from Adaptor)" },
              { name: "VIN_GND", side: "left", offset: 91, desc: "DC Input Ground (0V)" },
              { name: "VOUT_5V", side: "right", offset: 14, desc: "Regulated +5.0V DC Output -> Terminal Strip +5V Bus" },
              { name: "VOUT_GND", side: "right", offset: 91, desc: "Regulated 0V Ground Output -> Terminal Strip GND Bus" }
            ]
          },
          {
            type: "part-terminal-block",
            id: "tb_pwr_dist",
            label: "Terminal Strip (+5V & GND Parallel)",
            top: 28,
            left: 585,
            w: 186,
            h: 196,
            attrs: {
              strip: "TB-5V/GND",
              poles: "12",
              busMode: "split_5v_gnd",
              pinLayoutVer: "4",
              busGroups: "V5_IN,V5_US1,V5_MCU,V5_US2,V5_AUX,V5_RLY;GND_IN,GND_US1,GND_MCU,GND_US2,GND_AUX,GND_RLY"
            },
            pins: [
              // Row 1 (+5VDC Bus)
              { name: "V5_IN", side: "left", offset: 32, desc: "Row 1L: +5V Bus Input (from LM2596 VOUT+)" },
              { name: "V5_US1", side: "right", offset: 32, desc: "Row 1R: +5V Parallel Out -> US1 VCC" },
              // Row 2 (+5VDC Bus)
              { name: "V5_MCU", side: "left", offset: 58, desc: "Row 2L: +5V Parallel Out -> Mega 2560 VIN_5V" },
              { name: "V5_US2", side: "right", offset: 58, desc: "Row 2R: +5V Parallel Out -> US2 VCC" },
              // Row 3 (+5VDC Bus)
              { name: "V5_AUX", side: "left", offset: 84, desc: "Row 3L: +5V Parallel Auxiliary Tap" },
              { name: "V5_RLY", side: "right", offset: 84, desc: "Row 3R: +5V Parallel Out -> 8-Relay Module VCC" },
              // Row 4 (0V GND Bus)
              { name: "GND_IN", side: "left", offset: 114, desc: "Row 4L: 0V GND Bus Input (from LM2596 VOUT-)" },
              { name: "GND_US1", side: "right", offset: 114, desc: "Row 4R: 0V GND Parallel Out -> US1 GND" },
              // Row 5 (0V GND Bus)
              { name: "GND_MCU", side: "left", offset: 140, desc: "Row 5L: 0V GND Parallel Out -> Mega 2560 GND_IN" },
              { name: "GND_US2", side: "right", offset: 140, desc: "Row 5R: 0V GND Parallel Out -> US2 GND" },
              // Row 6 (0V GND Bus)
              { name: "GND_AUX", side: "left", offset: 166, desc: "Row 6L: 0V GND Parallel Auxiliary Tap" },
              { name: "GND_RLY", side: "right", offset: 166, desc: "Row 6R: 0V GND Parallel Out -> 8-Relay & Switches GND" }
            ]
          },
          {
            type: "simide-arduino-mega",
            id: "mcu1",
            label: "Arduino Mega 2560 (MEGA_1 v22.8)",
            top: 340,
            left: 384,
            w: 430,
            h: 275,
            attrs: { node: "MEGA_1", fw: "v22.8" },
            pins: [
              { name: "VIN_5V", side: "top", offset: 24, desc: "+5.0V Main Supply Input (from Terminal Strip +5V Bus)" },
              { name: "GND_IN", side: "top", offset: 68, desc: "0V Main Ground Input (from Terminal Strip GND Bus)" },
              { name: "5V", side: "top", offset: 112, desc: "+5V Rail" },
              { name: "22", side: "top", offset: 165, desc: "TRIG1 (US1)" },
              { name: "23", side: "top", offset: 215, desc: "ECHO1 (US1)" },
              { name: "GND", side: "top", offset: 265, desc: "Ground Rail (0V)" },
              { name: "24", side: "top", offset: 325, desc: "TRIG2 (US2)" },
              { name: "25", side: "top", offset: 380, desc: "ECHO2 (US2)" },
              { name: "2", side: "left", offset: 40, desc: "FLOW_A (Pin 2)" },
              { name: "3", side: "left", offset: 90, desc: "FLOW_B (Pin 3)" },
              { name: "4", side: "left", offset: 140, desc: "FLOW_C Sub (Pin 4)" },
              { name: "5", side: "left", offset: 190, desc: "L5 Float Switch (Pin 5)" },
              { name: "GND_L", side: "left", offset: 240, desc: "Switch Ground Return (0V)" },
              { name: "5V_R", side: "right", offset: 22, desc: "+5V Relay Supply Rail" },
              { name: "26", side: "right", offset: 54, desc: "PUMP_TRA -> Relay IN1 (Pin 26)" },
              { name: "27", side: "right", offset: 86, desc: "PUMP_TRB -> Relay IN2 (Pin 27)" },
              { name: "28", side: "right", offset: 118, desc: "PUMP_SUB -> Relay IN3 (Pin 28)" },
              { name: "31", side: "right", offset: 150, desc: "RELAY_SERI_TR -> Relay IN4 (Pin 31)" },
              { name: "41", side: "right", offset: 182, desc: "RELAY_PARALEL_A -> Relay IN5 (Pin 41)" },
              { name: "42", side: "right", offset: 214, desc: "RELAY_PARALEL_B -> Relay IN6 (Pin 42)" },
              { name: "46", side: "right", offset: 242, desc: "FAN_PIN -> Relay IN7 (Pin 46)" },
              { name: "GND_R", side: "right", offset: 264, desc: "Relay Ground Rail (0V)" },
              { name: "A0", side: "bottom", offset: 22, desc: "BTN_OLED (Pin A0)" },
              { name: "A1", side: "bottom", offset: 50, desc: "BTN_MODE (Pin A1)" },
              { name: "A2", side: "bottom", offset: 78, desc: "BTN_TRA (Pin A2)" },
              { name: "A3", side: "bottom", offset: 106, desc: "BTN_TRB (Pin A3)" },
              { name: "A4", side: "bottom", offset: 134, desc: "BTN_SUB (Pin A4)" },
              { name: "5V_B", side: "bottom", offset: 175, desc: "+5V Bus (RTC, OLED, Level Shifter & ESP32)" },
              { name: "GND_B", side: "bottom", offset: 215, desc: "Common Ground (0V)" },
              { name: "20", side: "bottom", offset: 265, desc: "I2C SDA (Pin 20)" },
              { name: "21", side: "bottom", offset: 315, desc: "I2C SCL (Pin 21)" },
              { name: "16", side: "bottom", offset: 365, desc: "UART2 TX2 5V (Pin 16) -> Level Shifter HV1" },
              { name: "17", side: "bottom", offset: 405, desc: "UART2 RX2 5V (Pin 17) <- Level Shifter HV2" }
            ]
          },
          {
            type: "simide-aj-sr04m",
            id: "us1",
            label: "AJ-SR04M #1 (US1 Primary)",
            top: 24,
            left: 805,
            w: 205,
            h: 132,
            attrs: { distance: "95", waterLevelCm: "165", tankHeightCm: "260", sensorModel: "AJ-SR04M" },
            pins: [
              { name: "VCC", side: "bottom", offset: 28, desc: "VCC +5V Power (from Terminal Strip)" },
              { name: "TRIG", side: "bottom", offset: 78, desc: "Trigger Input (Pin 22)" },
              { name: "ECHO", side: "bottom", offset: 128, desc: "Echo Output (Pin 23)" },
              { name: "GND", side: "bottom", offset: 178, desc: "Ground 0V (from Terminal Strip)" }
            ]
          },
          {
            type: "simide-aj-sr04m",
            id: "us2",
            label: "AJ-SR04M #2 (US2 Redundant)",
            top: 24,
            left: 1045,
            w: 205,
            h: 132,
            attrs: { distance: "95", waterLevelCm: "165", tankHeightCm: "260", sensorModel: "AJ-SR04M" },
            pins: [
              { name: "VCC", side: "bottom", offset: 28, desc: "VCC +5V Power (from Terminal Strip)" },
              { name: "TRIG", side: "bottom", offset: 78, desc: "Trigger Input (Pin 24)" },
              { name: "ECHO", side: "bottom", offset: 128, desc: "Echo Output (Pin 25)" },
              { name: "GND", side: "bottom", offset: 178, desc: "Ground 0V (from Terminal Strip)" }
            ]
          },
          {
            type: "simide-slide-switch",
            id: "sw_flow_a",
            rotate: 270,
            label: "Flow Switch A (Pin 2)",
            top: 320,
            left: 24,
            w: 200,
            h: 66,
            attrs: { value: "0", pin: "2" },
            pins: [
              { name: "OUT", side: "right", offset: 20, desc: "Flow A Signal (LOW=Flow)" },
              { name: "GND", side: "right", offset: 48, desc: "Switch Ground Return (0V)" }
            ]
          },
          {
            type: "simide-slide-switch",
            id: "sw_flow_b",
            rotate: 270,
            label: "Flow Switch B (Pin 3)",
            top: 397,
            left: 24,
            w: 200,
            h: 66,
            attrs: { value: "0", pin: "3" },
            pins: [
              { name: "OUT", side: "right", offset: 20, desc: "Flow B Signal (LOW=Flow)" },
              { name: "GND", side: "right", offset: 48, desc: "Switch Ground Return (0V)" }
            ]
          },
          {
            type: "simide-slide-switch",
            id: "sw_flow_c",
            rotate: 270,
            label: "Flow Switch C Sub (Pin 4)",
            top: 494,
            left: 24,
            w: 200,
            h: 66,
            attrs: { value: "0", pin: "4" },
            pins: [
              { name: "OUT", side: "right", offset: 20, desc: "Flow C Submersible (LOW=Flow)" },
              { name: "GND", side: "right", offset: 48, desc: "Switch Ground Return (0V)" }
            ]
          },
          {
            type: "simide-slide-switch",
            id: "sw_toren_radar",
            rotate: 270,
            label: "Roof Tank L5 Float Switch (Pin 5)",
            top: 577,
            left: 24,
            w: 200,
            h: 66,
            attrs: { value: "0", pin: "5" },
            pins: [
              { name: "OUT", side: "right", offset: 20, desc: "Float Switch Input (HIGH=Demand)" },
              { name: "GND", side: "right", offset: 48, desc: "Float Switch Ground Return (0V)" }
            ]
          },
          {
            type: "part-mcc-load-panel",
            id: "mcc_load_panel",
            label: "MCC Contactors, Radar Loop & 12V Panel Fan",
            top: 215,
            left: 1058,
            w: 604,
            h: 104,
            attrs: { node: "MEGA_1", pinLayoutVer: "4" },
            pins: [
              { name: "KM_TRA", side: "bottom", offset: 28, desc: "KM1 Contactor Coil A1 (Transfer Pump A — via K1 NO1)" },
              { name: "L_COM1", side: "bottom", offset: 50, desc: "220VAC Contactor Phase Feed -> K1 COM1" },
              { name: "KM_TRB", side: "bottom", offset: 100, desc: "KM2 Contactor Coil A1 (Transfer Pump B — via K2 NO2)" },
              { name: "L_COM2", side: "bottom", offset: 122, desc: "220VAC Contactor Phase Feed -> K2 COM2" },
              { name: "KM_SUB", side: "bottom", offset: 172, desc: "KM3 Contactor Coil A1 (Submersible Pump — via K3 NO3)" },
              { name: "L_COM3", side: "bottom", offset: 194, desc: "220VAC Contactor Phase Feed -> K3 COM3" },
              { name: "RADAR_IN", side: "bottom", offset: 266, desc: "Radar Toren Lt.5 Line Feed -> K4 COM4" },
              { name: "RADAR_NC", side: "bottom", offset: 288, desc: "Radar Toren Lt.5 Series NC Cut-Off Return <- K4 NC4" },
              { name: "BYP_TRA", side: "bottom", offset: 316, desc: "Failover Parallel Backup A -> KM1 Coil A1 (via K5 NO5)" },
              { name: "BYP_COMA", side: "bottom", offset: 338, desc: "Failover Parallel Feed A -> K5 COM5" },
              { name: "BYP_TRB", side: "bottom", offset: 388, desc: "Failover Parallel Backup B -> KM2 Coil A1 (via K6 NO6)" },
              { name: "BYP_COMB", side: "bottom", offset: 410, desc: "Failover Parallel Feed B -> K6 COM6" },
              { name: "FAN_OUT", side: "bottom", offset: 460, desc: "12VDC Box Panel Cooling Fan (+) <- K7 NO7" },
              { name: "FAN_12V", side: "bottom", offset: 482, desc: "+12VDC Cooling Fan Supply Feed -> K7 COM7" }
            ]
          },
          {
            type: "simide-relay-module",
            id: "relay_pumps",
            label: "8 Relay Module (5VDC Opto-Isolated)",
            top: 368,
            left: 1058,
            w: 604,
            h: 236,
            attrs: {
              mode: "ACTIVE_LOW",
              channels: "8",
              unified8Ch: "1",
              pinLayoutVer: "4",
              channelLabels: "TRA (26),TRB (27),SUB (28),SERI (31),PARA (41),PARB (42),FAN (46),AUX (30)"
            },
            pins: [
              // Bottom edge: Control Input Header [GND | IN1..IN8 | VCC]
              { name: "GND", side: "bottom", offset: 170, desc: "8-Relay Module Common Ground (0V from Terminal Strip)" },
              { name: "TRA", side: "bottom", offset: 204, desc: "IN1: Pump Transfer A Contactor Trigger (Mega Pin 26)" },
              { name: "TRB", side: "bottom", offset: 238, desc: "IN2: Pump Transfer B Contactor Trigger (Mega Pin 27)" },
              { name: "SUB", side: "bottom", offset: 272, desc: "IN3: Pump Submersible Contactor Trigger (Mega Pin 28)" },
              { name: "SERI", side: "bottom", offset: 306, desc: "IN4: Failover Series Radar Cut-Off Relay (Mega Pin 31)" },
              { name: "PARA", side: "bottom", offset: 340, desc: "IN5: Failover Parallel Pump A Backup Relay (Mega Pin 41)" },
              { name: "PARB", side: "bottom", offset: 374, desc: "IN6: Failover Parallel Pump B Backup Relay (Mega Pin 42)" },
              { name: "FAN", side: "bottom", offset: 408, desc: "IN7: Box Panel Cooling Fan Relay (Mega Pin 46)" },
              { name: "IN8", side: "bottom", offset: 442, desc: "IN8: Spare / Aux Relay Channel 8 (Pin 30)" },
              { name: "VCC", side: "bottom", offset: 476, desc: "8-Relay Module VCC (+5V Opto Supply from Terminal Strip)" },
              // Top edge: 8x 3-Pole Screw Terminal Output Contacts [NOk | COMk | NCk]
              { name: "NO1", side: "top", offset: 28, desc: "CH1 (TRA) Normally Open Contact" },
              { name: "COM1", side: "top", offset: 50, desc: "CH1 (TRA) Common Contact" },
              { name: "NC1", side: "top", offset: 72, desc: "CH1 (TRA) Normally Closed Contact" },
              { name: "NO2", side: "top", offset: 100, desc: "CH2 (TRB) Normally Open Contact" },
              { name: "COM2", side: "top", offset: 122, desc: "CH2 (TRB) Common Contact" },
              { name: "NC2", side: "top", offset: 144, desc: "CH2 (TRB) Normally Closed Contact" },
              { name: "NO3", side: "top", offset: 172, desc: "CH3 (SUB) Normally Open Contact" },
              { name: "COM3", side: "top", offset: 194, desc: "CH3 (SUB) Common Contact" },
              { name: "NC3", side: "top", offset: 216, desc: "CH3 (SUB) Normally Closed Contact" },
              { name: "NO4", side: "top", offset: 244, desc: "CH4 (SERI) Normally Open Contact" },
              { name: "COM4", side: "top", offset: 266, desc: "CH4 (SERI) Common Contact" },
              { name: "NC4", side: "top", offset: 288, desc: "CH4 (SERI) Normally Closed Contact" },
              { name: "NO5", side: "top", offset: 316, desc: "CH5 (PARA) Normally Open Contact" },
              { name: "COM5", side: "top", offset: 338, desc: "CH5 (PARA) Common Contact" },
              { name: "NC5", side: "top", offset: 360, desc: "CH5 (PARA) Normally Closed Contact" },
              { name: "NO6", side: "top", offset: 388, desc: "CH6 (PARB) Normally Open Contact" },
              { name: "COM6", side: "top", offset: 410, desc: "CH6 (PARB) Common Contact" },
              { name: "NC6", side: "top", offset: 432, desc: "CH6 (PARB) Normally Closed Contact" },
              { name: "NO7", side: "top", offset: 460, desc: "CH7 (FAN) Normally Open Contact" },
              { name: "COM7", side: "top", offset: 482, desc: "CH7 (FAN) Common Contact" },
              { name: "NC7", side: "top", offset: 504, desc: "CH7 (FAN) Normally Closed Contact" },
              { name: "NO8", side: "top", offset: 532, desc: "CH8 (AUX) Normally Open Contact" },
              { name: "COM8", side: "top", offset: 554, desc: "CH8 (AUX) Common Contact" },
              { name: "NC8", side: "top", offset: 576, desc: "CH8 (AUX) Normally Closed Contact" },
              { name: "L_220V", side: "bottom", offset: 560, desc: "220VAC MCC supply Line (L) — to -X2-MCC" },
              { name: "N_220V", side: "bottom", offset: 590, desc: "220VAC MCC supply Neutral (N) — to -X2-MCC" }
              ]
          },
          {
            type: "part-operator-panel-vertical",
            id: "btn_panel",
            label: "Operator Pushbutton & Pilot Station (Vertical Door)",
            top: 907,
            left: 24,
            w: 235,
            h: 365,
            attrs: { node: "MEGA_1", layout: "vertical" },
            pins: [
              { name: "A0", side: "top", offset: 28, desc: "OLED Page / Alarm ACK Pushbutton (Pin A0)" },
              { name: "A1", side: "top", offset: 66, desc: "AUTO / MANUAL Selector Pushbutton (Pin A1)" },
              { name: "A2", side: "top", offset: 104, desc: "Manual Pump A Pushbutton (Pin A2)" },
              { name: "A3", side: "top", offset: 142, desc: "Manual Pump B Pushbutton (Pin A3)" },
              { name: "A4", side: "top", offset: 180, desc: "Manual Submersible Pushbutton (Pin A4)" },
              { name: "GND", side: "top", offset: 212, desc: "Operator Station Common Ground (0V)" },
              { name: "33_TRA", side: "right", offset: 55, desc: "Pilot LED Pump A (Pin 33)" },
              { name: "34_TRB", side: "right", offset: 105, desc: "Pilot LED Pump B (Pin 34)" },
              { name: "32_SUB", side: "right", offset: 155, desc: "Pilot LED Submersible (Pin 32)" },
              { name: "38_ERR", side: "right", offset: 205, desc: "Fault Pilot LED (Pin 38)" },
              { name: "48_OVR", side: "right", offset: 255, desc: "Override Pilot LED (Pin 48)" },
              { name: "47_BZR", side: "right", offset: 305, desc: "Piezo Alarm Horn (Pin 47)" }
            ]
          },
          {
            type: "simide-ds1307",
            id: "rtc1",
            label: "RTC DS3231SN I2C (0x68)",
            top: 907,
            left: 362,
            w: 205,
            h: 225,
            attrs: { tempC: "32.5", i2cAddr: "0x68" },
            pins: [
              { name: "VCC", side: "top", offset: 32, desc: "VCC +5V Power" },
              { name: "GND", side: "top", offset: 80, desc: "Common Ground (0V)" },
              { name: "SDA", side: "top", offset: 130, desc: "I2C SDA (Pin 20)" },
              { name: "SCL", side: "top", offset: 175, desc: "I2C SCL (Pin 21)" }
            ]
          },
          {
            type: "simide-ssd1306",
            id: "oled1",
            label: "SH1106 128x64 I2C OLED (0x3C)",
            top: 907,
            left: 627,
            w: 285,
            h: 225,
            attrs: { i2cAddr: "0x3C", driver: "SH1106" },
            pins: [
              { name: "GND", side: "top", offset: 45, desc: "OLED Ground (0V)" },
              { name: "VCC", side: "top", offset: 105, desc: "OLED VCC (+5V)" },
              { name: "SCL", side: "top", offset: 175, desc: "I2C SCL Clock (Pin 21)" },
              { name: "SDA", side: "top", offset: 240, desc: "SH1106 OLED I2C SDA (Pin 20)" }
            ]
          },
          {
            type: "part-logic-level-shifter",
            id: "level_shifter",
            label: "4-Ch Bi-Directional Logic Level Shifter (5V <-> 3.3V)",
            top: 907,
            left: 1000,
            w: 180,
            h: 144,
            attrs: { hv: "5.0V", lv: "3.3V", channels: "4-Ch BSS138" },
            pins: [
              { name: "HV_TX", side: "top", offset: 18, desc: "HV1 5V TX2 Input (from Mega Pin 16)" },
              { name: "HV_RX", side: "top", offset: 47, desc: "HV2 5V RX2 Output (to Mega Pin 17)" },
              { name: "HV_5V", side: "top", offset: 76, desc: "High Voltage Ref +5.0V (from Mega 5V)" },
              { name: "GND", side: "top", offset: 104, desc: "Common Ground Reference (0V)" },
              { name: "LV_DI", side: "bottom", offset: 18, desc: "LV1 3.3V TX Output -> RS485 DI" },
              { name: "LV_RO", side: "bottom", offset: 47, desc: "LV2 3.3V RX Input <- RS485 RO" },
              { name: "LV_3V3", side: "bottom", offset: 76, desc: "Low Voltage Ref +3.3V (from ESP32-C3 3V3)" }
            ]
          },
          {
            type: "part-rs485-transceiver",
            id: "rs485_mod",
            label: "UART TTL to RS485 Two-Way Converter (MAX485)",
            top: 1127,
            left: 1000,
            w: 236,
            h: 88,
            attrs: { chip: "MAX485ESA", mode: "Auto-Direction", termOhm: "120" },
            pins: [
              { name: "VCC", side: "left", offset: 21, desc: "RS485 Transceiver VCC (+5V / +3.3V)" },
              { name: "DI_IN", side: "left", offset: 36, desc: "Driver Input (DI / TXD) <- Level Shifter LV_DI" },
              { name: "RO_OUT", side: "left", offset: 51, desc: "Receiver Output (RO / RXD) -> Level Shifter LV_RO" },
              { name: "BUS_A", side: "right", offset: 19, desc: "RS485 Bus A+ -> ESP32-C3 UART1 RX (GPIO4 / Pin 4)" },
              { name: "BUS_B", side: "right", offset: 46, desc: "RS485 Bus B- <- ESP32-C3 UART1 TX (GPIO3 / Pin 3)" },
              { name: "GND", side: "right", offset: 73, desc: "RS485 Ground Reference (0V)" }
            ]
          },
          {
            type: "board-esp32-c3-devkitm-1",
            id: "esp_bridge",
            label: "ESP32-C3 SuperMini Bridge V13 (WiFi + RS485 + Fan)",
            top: 907,
            left: 1332,
            w: 108,
            h: 141,
            attrs: { tempC: "46.2", rssi: "-61", baud: "19200", boardModel: "ESP32-C3 SuperMini" },
            pins: [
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
            ]
          },
          {
            type: "part-dcdc-stepdown",
            id: "buck_3v3",
            label: "LM2596S Step-Down Buck #2 (12V -> 3.3V DC)",
            top: 1127,
            left: 1332,
            w: 210,
            h: 102,
            attrs: { vin: "12.0V", vout: "3.3V", ic: "LM2596S" },
            pins: [
              { name: "VIN_PLUS", side: "left", offset: 14, desc: "DC Input +12V (from 12V Power Supply)" },
              { name: "VIN_GND", side: "left", offset: 91, desc: "DC Input Ground (0V)" },
              { name: "VOUT_3V3", side: "right", offset: 14, desc: "Regulated +3.3V DC Output -> ESP32-C3 3V3" },
              { name: "VOUT_GND", side: "right", offset: 91, desc: "Regulated 0V Ground Output -> ESP32-C3 GND" }
            ]
          },
          {
            type: "part-dc-cooling-fan",
            id: "fan_esp32",
            label: "Kipas Pendingin Box ESP32-C3 (12VDC 0.18A)",
            top: 907,
            left: 1580,
            w: 116,
            h: 116,
            attrs: { volt: "12.0V", currentA: "0.18", rpm: "3200", controlledBy: "esp_bridge:6" },
            pins: [
              { name: "V_PLUS", side: "right", offset: 34, desc: "Fan +12V Positive Supply (Red Wire <- MOSFET V+)" },
              { name: "LOAD_NEG", side: "right", offset: 82, desc: "Fan Switched Negative Return (Blue Wire <- MOSFET LOAD)" }
            ]
          },
          {
            type: "part-lr7843-mosfet",
            id: "mosfet_fan",
            label: "HW-532 / LR7843 Opto-MOSFET Driver (Fan Control GPIO6)",
            top: 907,
            left: 1790,
            w: 220,
            h: 112,
            attrs: { model: "HW-532 / LR7843", opto: "EL817 / PC817", pcbColor: "black", activeHigh: "1" },
            pins: [
              { name: "V_PLUS", side: "left", offset: 20.5, desc: "Blue Terminal Top Screw: V+ (+12VDC Input & Fan Positive)" },
              { name: "LOAD", side: "left", offset: 52.5, desc: "Blue Terminal Middle Screw: LOAD (Switched Drain Output -> Fan -)" },
              { name: "GND_OUT", side: "left", offset: 84.5, desc: "Blue Terminal Bottom Screw: GND (- 0V Power Ground)" },
              { name: "PWM", side: "right", offset: 45.5, desc: "Green Terminal Top Screw: PWM Trigger Input (<- ESP32-C3 GPIO6)" },
              { name: "GND_IN", side: "right", offset: 64.5, desc: "Green Terminal Bottom Screw: Control GND (<- ESP32-C3 GND)" }
            ]
          }
        ],
        connections: [
          ["pwr_adapter:V_PLUS", "buck_5v:VIN_PLUS", "#f97316", [], { id: "w_pwr_12v", label: "DC Adaptor +12V (>5V) -> Step-Down VIN+", role: "pwr_adapter_vcc", cut: false }],
          ["pwr_adapter:GND_OUT", "buck_5v:VIN_GND", "#64748b", [], { id: "w_pwr_12v_gnd", label: "DC Adaptor 0V GND -> Step-Down VIN-", role: "pwr_adapter_gnd", cut: false }],
          ["buck_5v:VOUT_5V", "tb_pwr_dist:V5_IN", "#ef4444", [], { id: "w_buck_tb_5v", label: "Step-Down +5.0V -> Terminal Strip +5V Parallel Bus", role: "buck_5v_vcc", cut: false }],
          ["buck_5v:VOUT_GND", "tb_pwr_dist:GND_IN", "#64748b", [], { id: "w_buck_tb_gnd", label: "Step-Down 0V GND -> Terminal Strip GND Parallel Bus", role: "buck_5v_gnd", cut: false }],
          ["tb_pwr_dist:V5_MCU", "mcu1:VIN_5V", "#ef4444", [], { id: "w_tb_mcu_5v", label: "Terminal Strip +5V Bus -> Mega 2560 5V Supply", role: "tb_mcu_vcc", cut: false }],
          ["tb_pwr_dist:GND_MCU", "mcu1:GND_IN", "#64748b", [], { id: "w_tb_mcu_gnd", label: "Terminal Strip GND Bus -> Mega 2560 Common GND", role: "tb_mcu_gnd", cut: false }],
          ["tb_pwr_dist:V5_US1", "us1:VCC", "#ef4444", [], { id: "w_us1_vcc", label: "Terminal Strip +5V Bus -> US1 VCC (+5V)", role: "us1_vcc", cut: false }],
          ["mcu1:22", "us1:TRIG", "#22d3ee", [], { id: "w_us1_trig", label: "US1 TRIG (Pin 22)", role: "us1_trig", cut: false }],
          ["mcu1:23", "us1:ECHO", "#34d399", [], { id: "w_us1_echo", label: "US1 ECHO (Pin 23)", role: "us1_echo", cut: false }],
          ["tb_pwr_dist:GND_US1", "us1:GND", "#64748b", [], { id: "w_us1_gnd", label: "Terminal Strip GND Bus -> US1 GND (0V)", role: "us1_gnd", cut: false }],
          ["tb_pwr_dist:V5_US2", "us2:VCC", "#ef4444", [], { id: "w_us2_vcc", label: "Terminal Strip +5V Bus -> US2 VCC (+5V)", role: "us2_vcc", cut: false }],
          ["mcu1:24", "us2:TRIG", "#22d3ee", [], { id: "w_us2_trig", label: "US2 TRIG (Pin 24)", role: "us2_trig", cut: false }],
          ["mcu1:25", "us2:ECHO", "#34d399", [], { id: "w_us2_echo", label: "US2 ECHO (Pin 25)", role: "us2_echo", cut: false }],
          ["tb_pwr_dist:GND_US2", "us2:GND", "#64748b", [], { id: "w_us2_gnd", label: "Terminal Strip GND Bus -> US2 GND (0V)", role: "us2_gnd", cut: false }],
          ["mcu1:2", "sw_flow_a:OUT", "#34d399", [], { id: "w_flow_a", label: "FLOW_A Signal (Pin 2)", role: "flow_a", cut: false }],
          ["mcu1:GND_L", "sw_flow_a:GND", "#64748b", [], { id: "w_flow_a_gnd", label: "FLOW_A Ground (GND)", role: "flow_a_gnd", cut: false }],
          ["mcu1:3", "sw_flow_b:OUT", "#34d399", [], { id: "w_flow_b", label: "FLOW_B Signal (Pin 3)", role: "flow_b", cut: false }],
          ["mcu1:GND_L", "sw_flow_b:GND", "#64748b", [], { id: "w_flow_b_gnd", label: "FLOW_B Ground (GND)", role: "flow_b_gnd", cut: false }],
          ["mcu1:4", "sw_flow_c:OUT", "#34d399", [], { id: "w_flow_c", label: "FLOW_C Sub Signal (Pin 4)", role: "flow_c", cut: false }],
          ["mcu1:GND_L", "sw_flow_c:GND", "#64748b", [], { id: "w_flow_c_gnd", label: "FLOW_C Sub Ground (GND)", role: "flow_c_gnd", cut: false }],
          ["mcu1:5", "sw_toren_radar:OUT", "#f59e0b", [], { id: "w_toren", label: "L5 Float Switch Signal (Pin 5)", role: "toren_radar", cut: false }],
          ["mcu1:GND_L", "sw_toren_radar:GND", "#64748b", [], { id: "w_toren_gnd", label: "L5 Float Switch Ground (0V)", role: "toren_radar_gnd", cut: false }],
          ["tb_pwr_dist:GND_RLY", "relay_pumps:GND", "#64748b", [], { id: "w_rel_pumps_gnd", label: "Terminal Strip GND Bus -> 8-Relay Module GND (0V)", role: "relay_pumps_gnd", cut: false }],
          ["mcu1:26", "relay_pumps:TRA", "#f59e0b", [], { id: "w_pump_a", label: "PUMP_TRA -> 8-Relay IN1 (Pin 26)", role: "pump_a", cut: false }],
          ["mcu1:27", "relay_pumps:TRB", "#f59e0b", [], { id: "w_pump_b", label: "PUMP_TRB -> 8-Relay IN2 (Pin 27)", role: "pump_b", cut: false }],
          ["mcu1:28", "relay_pumps:SUB", "#f59e0b", [], { id: "w_pump_sub", label: "PUMP_SUB -> 8-Relay IN3 (Pin 28)", role: "pump_sub", cut: false }],
          ["mcu1:31", "relay_pumps:SERI", "#ef4444", [], { id: "w_rel_seri", label: "RELAY_SERI_TR -> 8-Relay IN4 (Pin 31)", role: "relay_seri", cut: false }],
          ["mcu1:41", "relay_pumps:PARA", "#22d3ee", [], { id: "w_rel_para", label: "RELAY_PARALEL_A -> 8-Relay IN5 (Pin 41)", role: "relay_para", cut: false }],
          ["mcu1:42", "relay_pumps:PARB", "#22d3ee", [], { id: "w_rel_parb", label: "RELAY_PARALEL_B -> 8-Relay IN6 (Pin 42)", role: "relay_parb", cut: false }],
          ["mcu1:46", "relay_pumps:FAN", "#38bdf8", [], { id: "w_rel_fan", label: "FAN_PIN -> 8-Relay IN7 (Pin 46)", role: "fan_mega", cut: false }],
          ["tb_pwr_dist:V5_RLY", "relay_pumps:VCC", "#ef4444", [], { id: "w_rel_pumps_vcc", label: "Terminal Strip +5V Bus -> 8-Relay Module VCC (+5V)", role: "relay_pumps_vcc", cut: false }],
          ["relay_pumps:NO1", "mcc_load_panel:KM_TRA", "#f59e0b", [], { id: "w_no1_tra", label: "K1 NO1 -> Contactor KM1 Coil A1 (Pompa Transfer A)", role: "contact_no1_tra", cut: false }],
          ["relay_pumps:COM1", "mcc_load_panel:L_COM1", "#ef4444", [], { id: "w_com1_tra", label: "K1 COM1 <- 220VAC Contactor Feed (Pompa Transfer A)", role: "contact_com1_tra", cut: false }],
          ["relay_pumps:NO2", "mcc_load_panel:KM_TRB", "#f59e0b", [], { id: "w_no2_trb", label: "K2 NO2 -> Contactor KM2 Coil A1 (Pompa Transfer B)", role: "contact_no2_trb", cut: false }],
          ["relay_pumps:COM2", "mcc_load_panel:L_COM2", "#ef4444", [], { id: "w_com2_trb", label: "K2 COM2 <- 220VAC Contactor Feed (Pompa Transfer B)", role: "contact_com2_trb", cut: false }],
          ["relay_pumps:NO3", "mcc_load_panel:KM_SUB", "#f59e0b", [], { id: "w_no3_sub", label: "K3 NO3 -> Contactor KM3 Coil A1 (Pompa Submersible/Satelite)", role: "contact_no3_sub", cut: false }],
          ["relay_pumps:COM3", "mcc_load_panel:L_COM3", "#ef4444", [], { id: "w_com3_sub", label: "K3 COM3 <- 220VAC Contactor Feed (Pompa Submersible)", role: "contact_com3_sub", cut: false }],
          ["relay_pumps:COM4", "mcc_load_panel:RADAR_IN", "#a855f7", [], { id: "w_com4_rad", label: "K4 COM4 <- Jalur Seri Radar Toren Lt.5 (Common In)", role: "contact_com4_rad", cut: false }],
          ["relay_pumps:NC4", "mcc_load_panel:RADAR_NC", "#ec4899", [], { id: "w_nc4_rad", label: "K4 NC4 (Normally Closed) -> Jalur Seri Radar Toren Lt.5 (Cut-Off)", role: "contact_nc4_rad", cut: false }],
          ["relay_pumps:NO5", "mcc_load_panel:BYP_TRA", "#22d3ee", [], { id: "w_no5_para", label: "K5 NO5 -> Paralel Bypass KM1 Pompa A (Failover Backup A)", role: "contact_no5_para", cut: false }],
          ["relay_pumps:COM5", "mcc_load_panel:BYP_COMA", "#ef4444", [], { id: "w_com5_para", label: "K5 COM5 <- Jumper Common Paralel Backup A", role: "contact_com5_para", cut: false }],
          ["relay_pumps:NO6", "mcc_load_panel:BYP_TRB", "#22d3ee", [], { id: "w_no6_parb", label: "K6 NO6 -> Paralel Bypass KM2 Pompa B (Failover Backup B)", role: "contact_no6_parb", cut: false }],
          ["relay_pumps:COM6", "mcc_load_panel:BYP_COMB", "#ef4444", [], { id: "w_com6_parb", label: "K6 COM6 <- Jumper Common Paralel Backup B", role: "contact_com6_parb", cut: false }],
          ["relay_pumps:NO7", "mcc_load_panel:FAN_OUT", "#38bdf8", [], { id: "w_no7_fan", label: "K7 NO7 -> Kipas Box Panel Mega (+12VDC Switched)", role: "contact_no7_fan", cut: false }],
          ["relay_pumps:COM7", "mcc_load_panel:FAN_12V", "#ef4444", [], { id: "w_com7_fan", label: "K7 COM7 <- Suplai +12VDC Kipas Box Panel Mega", role: "contact_com7_fan", cut: false }],
          ["mcu1:A0", "btn_panel:A0", "#60a5fa", [], { id: "w_btn_oled", label: "BTN_OLED (Pin A0)", role: "btn_oled", cut: false }],
          ["mcu1:A1", "btn_panel:A1", "#fbbf24", [], { id: "w_btn_mode", label: "BTN_MODE (Pin A1)", role: "btn_mode", cut: false }],
          ["mcu1:A2", "btn_panel:A2", "#34d399", [], { id: "w_btn_tra", label: "BTN_TRA (Pin A2)", role: "btn_tra", cut: false }],
          ["mcu1:A3", "btn_panel:A3", "#34d399", [], { id: "w_btn_trb", label: "BTN_TRB (Pin A3)", role: "btn_trb", cut: false }],
          ["mcu1:A4", "btn_panel:A4", "#22d3ee", [], { id: "w_btn_sub", label: "BTN_SUB (Pin A4)", role: "btn_sub", cut: false }],
          ["mcu1:GND_B", "btn_panel:GND", "#64748b", [], { id: "w_btn_gnd", label: "Panel Button Common GND", role: "btn_gnd", cut: false }],
          ["mcu1:5V_B", "rtc1:VCC", "#ef4444", [], { id: "w_rtc_vcc", label: "RTC DS3231 VCC (+5V)", role: "rtc_vcc", cut: false }],
          ["mcu1:GND_B", "rtc1:GND", "#64748b", [], { id: "w_rtc_gnd", label: "RTC DS3231 GND (0V)", role: "rtc_gnd", cut: false }],
          ["mcu1:20", "rtc1:SDA", "#a855f7", [], { id: "w_rtc_sda", label: "RTC DS3231 I2C SDA (Pin 20)", role: "rtc_sda", cut: false }],
          ["mcu1:21", "rtc1:SCL", "#a855f7", [], { id: "w_rtc_scl", label: "RTC DS3231 I2C SCL (Pin 21)", role: "rtc_scl", cut: false }],
          ["mcu1:GND_B", "oled1:GND", "#64748b", [], { id: "w_oled_gnd", label: "SH1106 OLED GND (0V)", role: "oled_gnd", cut: false }],
          ["mcu1:5V_B", "oled1:VCC", "#ef4444", [], { id: "w_oled_vcc", label: "SH1106 OLED VCC (+5V)", role: "oled_vcc", cut: false }],
          ["mcu1:21", "oled1:SCL", "#c084fc", [], { id: "w_oled_scl", label: "SH1106 OLED I2C SCL (Pin 21)", role: "oled_scl", cut: false }],
          ["mcu1:20", "oled1:SDA", "#c084fc", [], { id: "w_oled_sda", label: "SH1106 OLED I2C SDA (Pin 20)", role: "oled_sda", cut: false }],
          ["mcu1:5V_B", "level_shifter:HV_5V", "#ef4444", [], { id: "w_lls_hv", label: "Mega +5V -> Logic Level Shifter HV Ref (+5V)", role: "lls_hv", cut: false }],
          ["mcu1:GND_B", "level_shifter:GND", "#64748b", [], { id: "w_lls_gnd", label: "Mega Common GND -> Logic Level Shifter GND", role: "lls_gnd", cut: false }],
          ["esp_bridge:3V3", "level_shifter:LV_3V3", "#fbbf24", [], { id: "w_lls_lv", label: "ESP32-C3 +3.3V -> Logic Level Shifter LV Ref (+3.3V)", role: "lls_lv", cut: false }],
          ["mcu1:16", "level_shifter:HV_TX", "#38bdf8", [], { id: "w_uart_tx", label: "Mega UART2 TX2 (5V Pin 16) -> Level Shifter HV1", role: "uart_tx", cut: false }],
          ["mcu1:17", "level_shifter:HV_RX", "#38bdf8", [], { id: "w_uart_rx", label: "Mega UART2 RX2 (5V Pin 17) <- Level Shifter HV2", role: "uart_rx", cut: false }],
          ["level_shifter:LV_DI", "rs485_mod:DI_IN", "#22d3ee", [], { id: "w_rs485_di", label: "Level Shifter LV1 (3.3V) -> RS485 Driver Input (DI)", role: "rs485_di", cut: false }],
          ["level_shifter:LV_RO", "rs485_mod:RO_OUT", "#22d3ee", [], { id: "w_rs485_ro", label: "Level Shifter LV2 (3.3V) <- RS485 Receiver Output (RO)", role: "rs485_ro", cut: false }],
          ["mcu1:5V_B", "rs485_mod:VCC", "#ef4444", [], { id: "w_rs485_vcc", label: "+5V Rail -> RS485 Transceiver VCC", role: "rs485_vcc", cut: false }],
          ["rs485_mod:GND", "esp_bridge:GND", "#64748b", [], { id: "w_rs485_gnd", label: "RS485 Common GND <-> ESP32-C3 GND", role: "rs485_gnd", cut: false }],
          ["pwr_adapter:V_PLUS", "buck_3v3:VIN_PLUS", "#f97316", [], { id: "w_buck3v3_vin", label: "DC Adaptor +12V -> Step-Down #2 (12V->3.3V) VIN+", role: "buck_3v3_vin", cut: false }],
          ["pwr_adapter:GND_OUT", "buck_3v3:VIN_GND", "#64748b", [], { id: "w_buck3v3_gnd", label: "DC Adaptor 0V GND -> Step-Down #2 (12V->3.3V) VIN-", role: "buck_3v3_vin_gnd", cut: false }],
          ["buck_3v3:VOUT_3V3", "esp_bridge:3V3", "#fbbf24", [], { id: "w_esp_vcc", label: "Step-Down #2 (+3.3V DC) -> ESP32-C3 3V3 Supply", role: "esp_vcc", cut: false }],
          ["buck_3v3:VOUT_GND", "esp_bridge:GND", "#64748b", [], { id: "w_esp_gnd", label: "Step-Down #2 (0V GND) -> ESP32-C3 Common GND", role: "esp_gnd", cut: false }],
          ["rs485_mod:BUS_A", "esp_bridge:4", "#10b981", [], { id: "w_rs485_a", label: "RS485 Bus A+ -> ESP32-C3 UART1 RX (GPIO4 / Pin 4)", role: "rs485_bus_a", cut: false }],
          ["rs485_mod:BUS_B", "esp_bridge:3", "#34d399", [], { id: "w_rs485_b", label: "RS485 Bus B- <- ESP32-C3 UART1 TX (GPIO3 / Pin 3)", role: "rs485_bus_b", cut: false }],
          ["buck_3v3:VIN_PLUS", "mosfet_fan:V_PLUS", "#ef4444", [], { id: "w_mosfet_vplus", label: "+12V DC Supply Rail -> HW-532 MOSFET V+ (+)", role: "mosfet_vplus_12v", cut: false }],
          ["mosfet_fan:V_PLUS", "fan_esp32:V_PLUS", "#ef4444", [], { id: "w_esp_fan_vcc", label: "HW-532 MOSFET V+ (+12V) -> Kipas ESP32-C3 (+12V Red)", role: "esp_fan_vcc", cut: false }],
          ["mosfet_fan:LOAD", "fan_esp32:LOAD_NEG", "#3b82f6", [], { id: "w_esp_fan_load", label: "HW-532 MOSFET LOAD -> Kipas ESP32-C3 (- Switched Blue)", role: "esp_fan_load", cut: false }],
          ["buck_3v3:VIN_GND", "mosfet_fan:GND_OUT", "#64748b", [], { id: "w_mosfet_gnd_out", label: "0V Power GND -> HW-532 MOSFET Power GND (-)", role: "mosfet_gnd_12v", cut: false }],
          ["esp_bridge:6", "mosfet_fan:PWM", "#22d3ee", [], { id: "w_esp_fan_pwm", label: "ESP32-C3 GPIO6 (FAN_RELAY_PIN 6) -> HW-532 MOSFET PWM", role: "esp_fan_pwm", cut: false }],
          ["esp_bridge:GND", "mosfet_fan:GND_IN", "#64748b", [], { id: "w_esp_fan_gnd_in", label: "ESP32-C3 Common GND -> HW-532 MOSFET Control GND", role: "esp_fan_gnd_in", cut: false }]
        ]
      });

// Sub-assembly sample schematics
// Moved out of createDefaultSubAssemblySchematic (02_boards_and_subassembly_presets.js) without changes (P147 CLEAN-3); each entry returns a fresh object.
    window.SIMIDE_EXAMPLE_SCHEMATICS = simideBind__("SIMIDE_EXAMPLE_SCHEMATICS", SIMIDE_EXAMPLE_SCHEMATICS || {});
    SIMIDE_EXAMPLE_SCHEMATICS["sub_operator_panel"] = ({ subKey, isMega2 }) => ({
          version: 1,
          author: "Sandi Widigdo - SimIDE Sub-Assembly (Operator Pushbutton & Pilot Station)",
          editor: "simide",
          sub_id: subKey,
          sub_file: "sub_operator_panel.json",
          parts: [
            {
              type: "part-terminal-block",
              id: "tb_door",
              label: "TB_DOOR (Panel Harness Connector X1)",
              top: 35,
              left: 30,
              w: 195,
              h: 530,
              attrs: { strip: "X1-DOOR", poles: isMega2 ? "11" : "12" },
              pins: [
                { name: "A0", side: "right", offset: 35, desc: "From MCU Pin A0 (BTN_OLED)" },
                { name: "A1", side: "right", offset: 75, desc: "From MCU Pin A1 (BTN_MODE)" },
                { name: "A2", side: "right", offset: 115, desc: "From MCU Pin A2 (BTN_PUMP_A)" },
                { name: "A3", side: "right", offset: 155, desc: "From MCU Pin A3 (BTN_PUMP_B)" },
                ...(isMega2 ? [] : [{ name: "A4", side: "right", offset: 195, desc: "From MCU Pin A4 (BTN_SUB)" }]),
                { name: "GND", side: "right", offset: 240, desc: "Operator Station Common 0V GND" },
                { name: "33_TRA", side: "right", offset: 290, desc: "From MCU Pin 33/A9 (Pilot LED Pump A)" },
                { name: "34_TRB", side: "right", offset: 335, desc: "From MCU Pin 34/A7 (Pilot LED Pump B)" },
                { name: "32_SUB", side: "right", offset: 380, desc: "From MCU Pin 32/A4 (Pilot LED Sub/OK)" },
                { name: "38_ERR", side: "right", offset: 425, desc: "From MCU Pin 38/A5 (Fault Pilot LED)" },
                { name: "48_OVR", side: "right", offset: 465, desc: "From MCU Pin 48/5 (Override Pilot LED)" },
                { name: "47_BZR", side: "right", offset: 500, desc: "From MCU Pin 47 (Piezo Alarm Horn)" }
              ]
            },
            // 5 Individual Momentary Pushbuttons (NO Contacts)
            {
              type: "simide-pushbutton",
              id: "pb_oled",
              label: "PB1: OLED Page / Alarm ACK (Pin A0)",
              top: 20,
              left: 310,
              w: 215,
              h: 85,
              attrs: { color: "blue", action: "oled", pin: "A0" },
              pins: [
                { name: "IN", side: "left", offset: 42, desc: "NO Contact Input (Pin A0)" },
                { name: "GND", side: "right", offset: 42, desc: "NO Contact Common Return (0V)" }
              ]
            },
            {
              type: "simide-pushbutton",
              id: "pb_mode",
              label: "PB2: AUTO / MANUAL Selector (Pin A1)",
              top: 120,
              left: 310,
              w: 215,
              h: 85,
              attrs: { color: "yellow", action: "mode", pin: "A1" },
              pins: [
                { name: "IN", side: "left", offset: 42, desc: "NO Contact Input (Pin A1)" },
                { name: "GND", side: "right", offset: 42, desc: "NO Contact Common Return (0V)" }
              ]
            },
            {
              type: "simide-pushbutton",
              id: "pb_pump_a",
              label: isMega2 ? "PB3: Manual Lab Pump A (Pin A3)" : "PB3: Manual Transfer Pump A (Pin A2)",
              top: 220,
              left: 310,
              w: 215,
              h: 85,
              attrs: { color: "green", action: "pump_a", pin: isMega2 ? "A3" : "A2" },
              pins: [
                { name: "IN", side: "left", offset: 42, desc: "NO Contact Input (Pump A)" },
                { name: "GND", side: "right", offset: 42, desc: "NO Contact Common Return (0V)" }
              ]
            },
            {
              type: "simide-pushbutton",
              id: "pb_pump_b",
              label: isMega2 ? "PB4: Manual Lab Pump B (Pin A2)" : "PB4: Manual Transfer Pump B (Pin A3)",
              top: 320,
              left: 310,
              w: 215,
              h: 85,
              attrs: { color: "green", action: "pump_b", pin: isMega2 ? "A2" : "A3" },
              pins: [
                { name: "IN", side: "left", offset: 42, desc: "NO Contact Input (Pump B)" },
                { name: "GND", side: "right", offset: 42, desc: "NO Contact Common Return (0V)" }
              ]
            },
            {
              type: "simide-pushbutton",
              id: "pb_sub",
              label: "PB5: Manual Submersible Pump (Pin A4)",
              top: 420,
              left: 310,
              w: 215,
              h: 85,
              attrs: { color: "cyan", action: "pump_sub", pin: "A4" },
              pins: [
                { name: "IN", side: "left", offset: 42, desc: "NO Contact Input (Pin A4)" },
                { name: "GND", side: "right", offset: 42, desc: "NO Contact Common Return (0V)" }
              ]
            },
            // 5 Individual Current-Limiting Series Resistors (220 Ohm)
            {
              type: "simide-resistor",
              id: "r_tra",
              label: "R1: 220Ω Series Limiter (TRA)",
              top: 25,
              left: 610,
              w: 175,
              h: 72,
              attrs: { value: "220" },
              pins: [
                { name: "IN", side: "left", offset: 36, desc: "From Terminal 33_TRA" },
                { name: "OUT", side: "right", offset: 36, desc: "To LED_TRA Anode" }
              ]
            },
            {
              type: "simide-resistor",
              id: "r_trb",
              label: "R2: 220Ω Series Limiter (TRB)",
              top: 115,
              left: 610,
              w: 175,
              h: 72,
              attrs: { value: "220" },
              pins: [
                { name: "IN", side: "left", offset: 36, desc: "From Terminal 34_TRB" },
                { name: "OUT", side: "right", offset: 36, desc: "To LED_TRB Anode" }
              ]
            },
            {
              type: "simide-resistor",
              id: "r_sub",
              label: "R3: 220Ω Series Limiter (SUB)",
              top: 205,
              left: 610,
              w: 175,
              h: 72,
              attrs: { value: "220" },
              pins: [
                { name: "IN", side: "left", offset: 36, desc: "From Terminal 32_SUB" },
                { name: "OUT", side: "right", offset: 36, desc: "To LED_SUB Anode" }
              ]
            },
            {
              type: "simide-resistor",
              id: "r_err",
              label: "R4: 220Ω Series Limiter (ERR)",
              top: 295,
              left: 610,
              w: 175,
              h: 72,
              attrs: { value: "220" },
              pins: [
                { name: "IN", side: "left", offset: 36, desc: "From Terminal 38_ERR" },
                { name: "OUT", side: "right", offset: 36, desc: "To LED_ERR Anode" }
              ]
            },
            {
              type: "simide-resistor",
              id: "r_ovr",
              label: "R5: 220Ω Series Limiter (OVR)",
              top: 385,
              left: 610,
              w: 175,
              h: 72,
              attrs: { value: "220" },
              pins: [
                { name: "IN", side: "left", offset: 36, desc: "From Terminal 48_OVR" },
                { name: "OUT", side: "right", offset: 36, desc: "To LED_OVR Anode" }
              ]
            },
            // 5 Individual Pilot Annunciator LEDs + 1 Piezo Alarm Horn
            {
              type: "simide-led",
              id: "led_tra",
              label: "LED_TRA: Pump A Pilot Lamp (Green)",
              top: 20,
              left: 850,
              w: 205,
              h: 80,
              attrs: { color: "green", ledRole: "tra" },
              pins: [
                { name: "A", side: "left", offset: 40, desc: "Anode (+)" },
                { name: "C", side: "right", offset: 40, desc: "Cathode (- / GND)" }
              ]
            },
            {
              type: "simide-led",
              id: "led_trb",
              label: "LED_TRB: Pump B Pilot Lamp (Green)",
              top: 110,
              left: 850,
              w: 205,
              h: 80,
              attrs: { color: "green", ledRole: "trb" },
              pins: [
                { name: "A", side: "left", offset: 40, desc: "Anode (+)" },
                { name: "C", side: "right", offset: 40, desc: "Cathode (- / GND)" }
              ]
            },
            {
              type: "simide-led",
              id: "led_sub",
              label: "LED_SUB: Submersible Pilot Lamp (Cyan)",
              top: 200,
              left: 850,
              w: 205,
              h: 80,
              attrs: { color: "cyan", ledRole: "sub" },
              pins: [
                { name: "A", side: "left", offset: 40, desc: "Anode (+)" },
                { name: "C", side: "right", offset: 40, desc: "Cathode (- / GND)" }
              ]
            },
            {
              type: "simide-led",
              id: "led_err",
              label: "LED_ERR: Fault Alarm Pilot (Red)",
              top: 290,
              left: 850,
              w: 205,
              h: 80,
              attrs: { color: "red", ledRole: "err" },
              pins: [
                { name: "A", side: "left", offset: 40, desc: "Anode (+)" },
                { name: "C", side: "right", offset: 40, desc: "Cathode (- / GND)" }
              ]
            },
            {
              type: "simide-led",
              id: "led_ovr",
              label: "LED_OVR: Override Active Pilot (Purple)",
              top: 380,
              left: 850,
              w: 205,
              h: 80,
              attrs: { color: "purple", ledRole: "ovr" },
              pins: [
                { name: "A", side: "left", offset: 40, desc: "Anode (+)" },
                { name: "C", side: "right", offset: 40, desc: "Cathode (- / GND)" }
              ]
            },
            {
              type: "simide-buzzer",
              id: "bz_alarm",
              label: "BZ_ALARM: Panel Audible Horn (Pin 47)",
              top: 475,
              left: 610,
              w: 235,
              h: 90,
              attrs: { bzRole: "alarm_horn" },
              pins: [
                { name: "VCC", side: "left", offset: 45, desc: "Drive Input (+5V Pin 47)" },
                { name: "GND", side: "right", offset: 45, desc: "Common Ground (0V)" }
              ]
            }
          ],
          connections: [
            ["tb_door:A0", "pb_oled:IN", "#60a5fa", [], { id: "sub_w_a0", label: "Harness A0 -> PB_OLED Input", role: "sub_btn_oled", cut: false }],
            ["tb_door:A1", "pb_mode:IN", "#fbbf24", [], { id: "sub_w_a1", label: "Harness A1 -> PB_MODE Input", role: "sub_btn_mode", cut: false }],
            ["tb_door:A2", "pb_pump_a:IN", "#34d399", [], { id: "sub_w_a2", label: "Harness A2 -> PB_PUMP_A Input", role: "sub_btn_tra", cut: false }],
            ["tb_door:A3", "pb_pump_b:IN", "#34d399", [], { id: "sub_w_a3", label: "Harness A3 -> PB_PUMP_B Input", role: "sub_btn_trb", cut: false }],
            ["tb_door:A4", "pb_sub:IN", "#22d3ee", [], { id: "sub_w_a4", label: "Harness A4 -> PB_SUB Input", role: "sub_btn_sub", cut: false }],
            ["tb_door:GND", "pb_oled:GND", "#64748b", [], { id: "sub_w_pb_gnd0", label: "PB Common GND Feed", role: "sub_btn_gnd", cut: false }],
            ["pb_oled:GND", "pb_mode:GND", "#64748b", [], { id: "sub_w_pb_gnd1", label: "PB Daisy-Chain GND (PB1-PB2)", role: "sub_btn_gnd_1", cut: false }],
            ["pb_mode:GND", "pb_pump_a:GND", "#64748b", [], { id: "sub_w_pb_gnd2", label: "PB Daisy-Chain GND (PB2-PB3)", role: "sub_btn_gnd_2", cut: false }],
            ["pb_pump_a:GND", "pb_pump_b:GND", "#64748b", [], { id: "sub_w_pb_gnd3", label: "PB Daisy-Chain GND (PB3-PB4)", role: "sub_btn_gnd_3", cut: false }],
            ["pb_pump_b:GND", "pb_sub:GND", "#64748b", [], { id: "sub_w_pb_gnd4", label: "PB Daisy-Chain GND (PB4-PB5)", role: "sub_btn_gnd_4", cut: false }],
            ["tb_door:33_TRA", "r_tra:IN", "#34d399", [], { id: "sub_w_r_tra", label: "Pin 33 -> R1 (220Ω)", role: "sub_led_tra", cut: false }],
            ["r_tra:OUT", "led_tra:A", "#34d399", [], { id: "sub_w_led_tra", label: "R1 -> LED_TRA Anode", role: "sub_led_tra_a", cut: false }],
            ["tb_door:34_TRB", "r_trb:IN", "#34d399", [], { id: "sub_w_r_trb", label: "Pin 34 -> R2 (220Ω)", role: "sub_led_trb", cut: false }],
            ["r_trb:OUT", "led_trb:A", "#34d399", [], { id: "sub_w_led_trb", label: "R2 -> LED_TRB Anode", role: "sub_led_trb_a", cut: false }],
            ["tb_door:32_SUB", "r_sub:IN", "#22d3ee", [], { id: "sub_w_r_sub", label: "Pin 32 -> R3 (220Ω)", role: "sub_led_sub", cut: false }],
            ["r_sub:OUT", "led_sub:A", "#22d3ee", [], { id: "sub_w_led_sub", label: "R3 -> LED_SUB Anode", role: "sub_led_sub_a", cut: false }],
            ["tb_door:38_ERR", "r_err:IN", "#f43f5e", [], { id: "sub_w_r_err", label: "Pin 38 -> R4 (220Ω)", role: "sub_led_err", cut: false }],
            ["r_err:OUT", "led_err:A", "#f43f5e", [], { id: "sub_w_led_err", label: "R4 -> LED_ERR Anode", role: "sub_led_err_a", cut: false }],
            ["tb_door:48_OVR", "r_ovr:IN", "#c084fc", [], { id: "sub_w_r_ovr", label: "Pin 48 -> R5 (220Ω)", role: "sub_led_ovr", cut: false }],
            ["r_ovr:OUT", "led_ovr:A", "#c084fc", [], { id: "sub_w_led_ovr", label: "R5 -> LED_OVR Anode", role: "sub_led_ovr_a", cut: false }],
            ["tb_door:47_BZR", "bz_alarm:VCC", "#f59e0b", [], { id: "sub_w_bz_vcc", label: "Pin 47 -> BZ_ALARM (+)", role: "sub_buzzer", cut: false }],
            ["bz_alarm:GND", "tb_door:GND", "#64748b", [], { id: "sub_w_bz_gnd", label: "BZ_ALARM (-) -> Common GND", role: "sub_buzzer_gnd", cut: false }],
            ["led_tra:C", "tb_door:GND", "#64748b", [], { id: "sub_w_ltra_gnd", label: "LED_TRA Cathode -> GND", role: "sub_led_gnd", cut: false }],
            ["led_trb:C", "tb_door:GND", "#64748b", [], { id: "sub_w_ltrb_gnd", label: "LED_TRB Cathode -> GND", role: "sub_led_gnd", cut: false }],
            ["led_sub:C", "tb_door:GND", "#64748b", [], { id: "sub_w_lsub_gnd", label: "LED_SUB Cathode -> GND", role: "sub_led_gnd", cut: false }],
            ["led_err:C", "tb_door:GND", "#64748b", [], { id: "sub_w_lerr_gnd", label: "LED_ERR Cathode -> GND", role: "sub_led_gnd", cut: false }],
            ["led_ovr:C", "tb_door:GND", "#64748b", [], { id: "sub_w_lovr_gnd", label: "LED_OVR Cathode -> GND", role: "sub_led_gnd", cut: false }]
          ]
        });
    SIMIDE_EXAMPLE_SCHEMATICS["sub_relay_pumps"] = ({ isMega2 }) => ({
          version: 1,
          author: "Sandi Widigdo - SimIDE Sub-Assembly (Pump Contactor & Motor Power Panel)",
          editor: "simide",
          sub_id: "relay_pumps",
          sub_file: "sub_relay_pumps.json",
          parts: [
            {
              type: "part-terminal-block",
              id: "tb_mcc",
              label: "TB_MCC (Interface Terminal Strip X2-MCC)",
              top: 40,
              left: 30,
              w: 195,
              h: isMega2 ? 470 : 570,
              attrs: { strip: "X2-MCC", poles: isMega2 ? "12" : "36" },
              pins: isMega2 ? [
                { name: "GND", side: "right", offset: 35, desc: "Relay Module Ground (0V)" },
                { name: "IN_A", side: "right", offset: 75, desc: "IN1: Pump Transfer Lab A (Pin 26)" },
                { name: "IN_B", side: "right", offset: 115, desc: "IN2: Pump Transfer Lab B (Pin 27)" },
                { name: "VCC", side: "right", offset: 155, desc: "Relay Module VCC (+5V)" },
                { name: "NO1", side: "right", offset: 200, desc: "CH1 (LAB_A) NO Contact" },
                { name: "COM1", side: "right", offset: 235, desc: "CH1 (LAB_A) COM Contact" },
                { name: "NC1", side: "right", offset: 270, desc: "CH1 (LAB_A) NC Contact" },
                { name: "NO2", side: "right", offset: 310, desc: "CH2 (LAB_B) NO Contact" },
                { name: "COM2", side: "right", offset: 345, desc: "CH2 (LAB_B) COM Contact" },
                { name: "NC2", side: "right", offset: 380, desc: "CH2 (LAB_B) NC Contact" },
                { name: "L_220V", side: "right", offset: 415, desc: "220VAC Contactor Coil Line (L) — power interface" },
                { name: "N_220V", side: "right", offset: 440, desc: "220VAC Neutral Return (N) — power interface" }
              ] : [
                { name: "GND", side: "right", offset: 25, desc: "8-Relay Module Common Ground (0V)" },
                { name: "TRA", side: "right", offset: 45, desc: "IN1: Pump Transfer A (Pin 26)" },
                { name: "TRB", side: "right", offset: 65, desc: "IN2: Pump Transfer B (Pin 27)" },
                { name: "SUB", side: "right", offset: 85, desc: "IN3: Pump Submersible (Pin 28)" },
                { name: "SERI", side: "right", offset: 105, desc: "IN4: Failover Series Radar (Pin 31)" },
                { name: "PARA", side: "right", offset: 125, desc: "IN5: Failover Parallel A (Pin 41)" },
                { name: "PARB", side: "right", offset: 145, desc: "IN6: Failover Parallel B (Pin 42)" },
                { name: "FAN", side: "right", offset: 165, desc: "IN7: Panel Cooling Fan (Pin 46)" },
                { name: "IN8", side: "right", offset: 185, desc: "IN8: Spare / Aux Channel 8 (Pin 30)" },
                { name: "VCC", side: "right", offset: 205, desc: "8-Relay Module VCC (+5V)" },
                ...Array.from({ length: 8 }, (_, i) => [
                  { name: `NO${i + 1}`, side: "right", offset: 230 + i * 38, desc: `CH${i + 1} NO Contact` },
                  { name: `COM${i + 1}`, side: "right", offset: 242 + i * 38, desc: `CH${i + 1} COM Contact` },
                  { name: `NC${i + 1}`, side: "right", offset: 254 + i * 38, desc: `CH${i + 1} NC Contact` }
                ]).flat(),
                { name: "L_220V", side: "right", offset: 530, desc: "220VAC Contactor Coil Line (L) — power interface" },
                { name: "N_220V", side: "right", offset: 545, desc: "220VAC Neutral Return (N) — power interface" }
              ]
            },
            {
              type: "simide-relay-module",
              id: "rly_drv_a",
              label: "K1: Opto Relay Driver Ch-A (Pin 26)",
              top: 30,
              left: 300,
              w: 225,
              h: 130,
              attrs: { mode: "ACTIVE_LOW", channel: "A" },
              pins: [
                { name: "VCC", side: "left", offset: 30, desc: "+5V Supply" },
                { name: "IN", side: "left", offset: 65, desc: "Active-LOW Input (Pin 26)" },
                { name: "GND", side: "left", offset: 100, desc: "Ground" },
                { name: "NO", side: "right", offset: 35, desc: "NO Contact -> KM1 Coil A1" },
                { name: "COM", side: "right", offset: 90, desc: "Common 220VAC Line" }
              ]
            },
            {
              type: "simide-relay-module",
              id: "rly_drv_b",
              label: "K2: Opto Relay Driver Ch-B (Pin 27)",
              top: 195,
              left: 300,
              w: 225,
              h: 130,
              attrs: { mode: "ACTIVE_LOW", channel: "B" },
              pins: [
                { name: "VCC", side: "left", offset: 30, desc: "+5V Supply" },
                { name: "IN", side: "left", offset: 65, desc: "Active-LOW Input (Pin 27)" },
                { name: "GND", side: "left", offset: 100, desc: "Ground" },
                { name: "NO", side: "right", offset: 35, desc: "NO Contact -> KM2 Coil A1" },
                { name: "COM", side: "right", offset: 90, desc: "Common 220VAC Line" }
              ]
            },
            {
              type: "simide-relay-module",
              id: "rly_drv_sub",
              label: "K3: Opto Relay Driver Sub (Pin 28)",
              top: 360,
              left: 300,
              w: 225,
              h: 130,
              attrs: { mode: "ACTIVE_LOW", channel: "SUB" },
              pins: [
                { name: "VCC", side: "left", offset: 30, desc: "+5V Supply" },
                { name: "IN", side: "left", offset: 65, desc: "Active-LOW Input (Pin 28)" },
                { name: "GND", side: "left", offset: 100, desc: "Ground" },
                { name: "NO", side: "right", offset: 35, desc: "NO Contact -> KM3 Coil A1" },
                { name: "COM", side: "right", offset: 90, desc: "Common 220VAC Line" }
              ]
            },
            {
              type: "part-industrial-contactor",
              id: "km_pump_a",
              label: "KM1: 3-Phase Contactor (Pump A)",
              top: 20,
              left: 590,
              w: 245,
              h: 150,
              attrs: { coilVolt: "220VAC", energized: "0", trip: "0", pumpRole: "A" },
              pins: [
                { name: "A1", side: "left", offset: 40, desc: "Coil A1 (220VAC Switched)" },
                { name: "A2", side: "left", offset: 105, desc: "Coil A2 (Neutral)" },
                { name: "T1", side: "right", offset: 50, desc: "3-Phase Motor Out T1" },
                { name: "14", side: "right", offset: 110, desc: "Aux NO 13-14 -> Solenoid A" }
              ]
            },
            {
              type: "part-industrial-contactor",
              id: "km_pump_b",
              label: "KM2: 3-Phase Contactor (Pump B)",
              top: 190,
              left: 590,
              w: 245,
              h: 150,
              attrs: { coilVolt: "220VAC", energized: "0", trip: "0", pumpRole: "B" },
              pins: [
                { name: "A1", side: "left", offset: 40, desc: "Coil A1 (220VAC Switched)" },
                { name: "A2", side: "left", offset: 105, desc: "Coil A2 (Neutral)" },
                { name: "T1", side: "right", offset: 50, desc: "3-Phase Motor Out T1" },
                { name: "14", side: "right", offset: 110, desc: "Aux NO 13-14 -> Solenoid B" }
              ]
            },
            {
              type: "part-industrial-contactor",
              id: "km_pump_sub",
              label: "KM3: 3-Phase Contactor (Submersible)",
              top: 360,
              left: 590,
              w: 245,
              h: 150,
              attrs: { coilVolt: "220VAC", energized: "0", trip: "0", pumpRole: "SUB" },
              pins: [
                { name: "A1", side: "left", offset: 40, desc: "Coil A1 (220VAC Switched)" },
                { name: "A2", side: "left", offset: 105, desc: "Coil A2 (Neutral)" },
                { name: "T1", side: "right", offset: 75, desc: "3-Phase Submersible Out T1" }
              ]
            },
            {
              type: "simide-pump-motor",
              id: "motor_pump_a",
              label: "M1: Transfer Pump Motor A (1.5 kW)",
              top: 25,
              left: 900,
              w: 210,
              h: 115,
              attrs: { pumpRole: "A" },
              pins: [
                { name: "L", side: "left", offset: 40, desc: "From KM1 T1" },
                { name: "N", side: "left", offset: 80, desc: "Return Neutral/Phase" }
              ]
            },
            {
              type: "simide-pump-motor",
              id: "motor_pump_b",
              label: "M2: Transfer Pump Motor B (1.5 kW)",
              top: 195,
              left: 900,
              w: 210,
              h: 115,
              attrs: { pumpRole: "B" },
              pins: [
                { name: "L", side: "left", offset: 40, desc: "From KM2 T1" },
                { name: "N", side: "left", offset: 80, desc: "Return Neutral/Phase" }
              ]
            },
            {
              type: "simide-pump-motor",
              id: "motor_pump_sub",
              label: "M3: Deep-Well Submersible Motor (2.2 kW)",
              top: 365,
              left: 900,
              w: 210,
              h: 115,
              attrs: { pumpRole: "SUB" },
              pins: [
                { name: "L", side: "left", offset: 40, desc: "From KM3 T1" },
                { name: "N", side: "left", offset: 80, desc: "Return Neutral/Phase" }
              ]
            }
          ],
          connections: [
            ["tb_mcc:VCC", "rly_drv_a:VCC", "#ef4444", [], { id: "sub_rp_vcc1", label: "+5V -> Relay Ch-A VCC", role: "sub_rp_vcc", cut: false }],
            ["tb_mcc:VCC", "rly_drv_b:VCC", "#ef4444", [], { id: "sub_rp_vcc2", label: "+5V -> Relay Ch-B VCC", role: "sub_rp_vcc", cut: false }],
            ["tb_mcc:VCC", "rly_drv_sub:VCC", "#ef4444", [], { id: "sub_rp_vcc3", label: "+5V -> Relay Sub VCC", role: "sub_rp_vcc", cut: false }],
            [isMega2 ? "tb_mcc:IN_A" : "tb_mcc:TRA", "rly_drv_a:IN", "#f59e0b", [], { id: "sub_rp_ina", label: "Pin 26 -> Relay Ch-A IN", role: "sub_pump_a", cut: false }],
            [isMega2 ? "tb_mcc:IN_B" : "tb_mcc:TRB", "rly_drv_b:IN", "#f59e0b", [], { id: "sub_rp_inb", label: "Pin 27 -> Relay Ch-B IN", role: "sub_pump_b", cut: false }],
            ...(isMega2 ? [] : [["tb_mcc:SUB", "rly_drv_sub:IN", "#f59e0b", [], { id: "sub_rp_insub", label: "Pin 28 -> Relay Sub IN", role: "sub_pump_sub", cut: false }]]),
            ["tb_mcc:GND", "rly_drv_a:GND", "#64748b", [], { id: "sub_rp_gnd1", label: "GND -> Relay Ch-A GND", role: "sub_rp_gnd", cut: false }],
            ["tb_mcc:GND", "rly_drv_b:GND", "#64748b", [], { id: "sub_rp_gnd2", label: "GND -> Relay Ch-B GND", role: "sub_rp_gnd", cut: false }],
            ["tb_mcc:GND", "rly_drv_sub:GND", "#64748b", [], { id: "sub_rp_gnd3", label: "GND -> Relay Sub GND", role: "sub_rp_gnd", cut: false }],
            ["rly_drv_a:NO", "km_pump_a:A1", "#f59e0b", [], { id: "sub_rp_kma", label: "Relay Ch-A NO -> Contactor KM1 Coil A1", role: "sub_km_a", cut: false }],
            ["rly_drv_b:NO", "km_pump_b:A1", "#f59e0b", [], { id: "sub_rp_kmb", label: "Relay Ch-B NO -> Contactor KM2 Coil A1", role: "sub_km_b", cut: false }],
            ["rly_drv_sub:NO", "km_pump_sub:A1", "#f59e0b", [], { id: "sub_rp_kmsub", label: "Relay Sub NO -> Contactor KM3 Coil A1", role: "sub_km_sub", cut: false }],
            ["tb_mcc:N_220V", "km_pump_a:A2", "#64748b", [], { id: "sub_rp_na", label: "220V Neutral -> KM1 A2", role: "sub_km_n", cut: false }],
            ["tb_mcc:N_220V", "km_pump_b:A2", "#64748b", [], { id: "sub_rp_nb", label: "220V Neutral -> KM2 A2", role: "sub_km_n", cut: false }],
            ["tb_mcc:N_220V", "km_pump_sub:A2", "#64748b", [], { id: "sub_rp_nsub", label: "220V Neutral -> KM3 A2", role: "sub_km_n", cut: false }],
            ["km_pump_a:T1", "motor_pump_a:L", "#34d399", [], { id: "sub_rp_ma", label: "KM1 T1 -> Pump Motor A", role: "sub_motor_a", cut: false }],
            ["km_pump_b:T1", "motor_pump_b:L", "#34d399", [], { id: "sub_rp_mb", label: "KM2 T1 -> Pump Motor B", role: "sub_motor_b", cut: false }],
            ["km_pump_sub:T1", "motor_pump_sub:L", "#22d3ee", [], { id: "sub_rp_msub", label: "KM3 T1 -> Submersible Motor", role: "sub_motor_sub", cut: false }]
          ]
        });
    SIMIDE_EXAMPLE_SCHEMATICS["sub_relay_failover"] = () => ({
          version: 1,
          author: "Sandi Widigdo - SimIDE Sub-Assembly (3x Failover Interlock Relay Matrix)",
          editor: "simide",
          sub_id: "relay_failover",
          sub_file: "sub_relay_failover.json",
          parts: [
            {
              type: "part-terminal-block",
              id: "tb_failover",
              label: "TB_FAILOVER (Failover Control Strip X3)",
              top: 45,
              left: 35,
              w: 205,
              h: 410,
              attrs: { strip: "X3-FAILOVER", poles: "6" },
              pins: [
                { name: "VCC_5V", side: "right", offset: 45, desc: "+5V Failover Relay Supply" },
                { name: "SERI_31", side: "right", offset: 110, desc: "MCU Pin 31 (Series NC Cut-Off)" },
                { name: "PARA_41", side: "right", offset: 175, desc: "MCU Pin 41 (Parallel Backup A)" },
                { name: "PARB_42", side: "right", offset: 240, desc: "MCU Pin 42 (Parallel Backup B)" },
                { name: "GND_0V", side: "right", offset: 305, desc: "Relay Driver Common Ground (0V)" },
                { name: "FLOAT_LOOP", side: "right", offset: 365, desc: "L5 Float Switch Interlock Loop" }
              ]
            },
            {
              type: "simide-relay-module",
              id: "rly_seri_31",
              label: "K_SERI (Pin 31 Series NC Interlock)",
              top: 35,
              left: 335,
              w: 235,
              h: 130,
              attrs: { mode: "SERIES_NC", pin: "31" },
              pins: [
                { name: "VCC", side: "left", offset: 30, desc: "+5V Supply" },
                { name: "IN", side: "left", offset: 65, desc: "Pin 31 Trigger (Trips Stuck-ON Float)" },
                { name: "GND", side: "left", offset: 100, desc: "Ground" },
                { name: "NC", side: "right", offset: 45, desc: "Series NC Contact (Breaks Float Loop)" },
                { name: "COM", side: "right", offset: 95, desc: "Float Loop Common" }
              ]
            },
            {
              type: "simide-relay-module",
              id: "rly_para_41",
              label: "K_PAR_A (Pin 41 Parallel NO Backup A)",
              top: 195,
              left: 335,
              w: 235,
              h: 130,
              attrs: { mode: "PARALLEL_NO", pin: "41" },
              pins: [
                { name: "VCC", side: "left", offset: 30, desc: "+5V Supply" },
                { name: "IN", side: "left", offset: 65, desc: "Pin 41 Trigger (Forces Pump A ON)" },
                { name: "GND", side: "left", offset: 100, desc: "Ground" },
                { name: "NO", side: "right", offset: 45, desc: "Parallel NO Contact -> KM1 Coil" },
                { name: "COM", side: "right", offset: 95, desc: "220VAC Line Bypass" }
              ]
            },
            {
              type: "simide-relay-module",
              id: "rly_parb_42",
              label: "K_PAR_B (Pin 42 Parallel NO Backup B)",
              top: 355,
              left: 335,
              w: 235,
              h: 130,
              attrs: { mode: "PARALLEL_NO", pin: "42" },
              pins: [
                { name: "VCC", side: "left", offset: 30, desc: "+5V Supply" },
                { name: "IN", side: "left", offset: 65, desc: "Pin 42 Trigger (Forces Pump B ON)" },
                { name: "GND", side: "left", offset: 100, desc: "Ground" },
                { name: "NO", side: "right", offset: 45, desc: "Parallel NO Contact -> KM2 Coil" },
                { name: "COM", side: "right", offset: 95, desc: "220VAC Line Bypass" }
              ]
            },
            {
              type: "part-industrial-contactor",
              id: "km_bypass_a",
              label: "KM1_BYPASS: Pump A Contactor Bus",
              top: 110,
              left: 665,
              w: 245,
              h: 150,
              attrs: { coilVolt: "220VAC", energized: "0", trip: "0", pumpRole: "PARA" },
              pins: [
                { name: "A1", side: "left", offset: 50, desc: "From K_PAR_A NO Contact" },
                { name: "A2", side: "left", offset: 105, desc: "Series NC Interlock Return" }
              ]
            },
            {
              type: "part-industrial-contactor",
              id: "km_bypass_b",
              label: "KM2_BYPASS: Pump B Contactor Bus",
              top: 310,
              left: 665,
              w: 245,
              h: 150,
              attrs: { coilVolt: "220VAC", energized: "0", trip: "0", pumpRole: "PARB" },
              pins: [
                { name: "A1", side: "left", offset: 50, desc: "From K_PAR_B NO Contact" },
                { name: "A2", side: "left", offset: 105, desc: "Series NC Interlock Return" }
              ]
            }
          ],
          connections: [
            ["tb_failover:VCC_5V", "rly_seri_31:VCC", "#ef4444", [], { id: "sub_fo_vcc1", label: "+5V -> K_SERI VCC", role: "sub_fo_vcc", cut: false }],
            ["tb_failover:VCC_5V", "rly_para_41:VCC", "#ef4444", [], { id: "sub_fo_vcc2", label: "+5V -> K_PAR_A VCC", role: "sub_fo_vcc", cut: false }],
            ["tb_failover:VCC_5V", "rly_parb_42:VCC", "#ef4444", [], { id: "sub_fo_vcc3", label: "+5V -> K_PAR_B VCC", role: "sub_fo_vcc", cut: false }],
            ["tb_failover:SERI_31", "rly_seri_31:IN", "#ef4444", [], { id: "sub_fo_seri", label: "Pin 31 -> K_SERI Input", role: "sub_relay_seri", cut: false }],
            ["tb_failover:PARA_41", "rly_para_41:IN", "#22d3ee", [], { id: "sub_fo_para", label: "Pin 41 -> K_PAR_A Input", role: "sub_relay_para", cut: false }],
            ["tb_failover:PARB_42", "rly_parb_42:IN", "#22d3ee", [], { id: "sub_fo_parb", label: "Pin 42 -> K_PAR_B Input", role: "sub_relay_parb", cut: false }],
            ["tb_failover:GND_0V", "rly_seri_31:GND", "#64748b", [], { id: "sub_fo_gnd1", label: "GND -> K_SERI GND", role: "sub_fo_gnd", cut: false }],
            ["tb_failover:GND_0V", "rly_para_41:GND", "#64748b", [], { id: "sub_fo_gnd2", label: "GND -> K_PAR_A GND", role: "sub_fo_gnd", cut: false }],
            ["tb_failover:GND_0V", "rly_parb_42:GND", "#64748b", [], { id: "sub_fo_gnd3", label: "GND -> K_PAR_B GND", role: "sub_fo_gnd", cut: false }],
            ["rly_para_41:NO", "km_bypass_a:A1", "#22d3ee", [], { id: "sub_fo_bypa", label: "K_PAR_A NO -> KM1 Bypass A1", role: "sub_byp_a", cut: false }],
            ["rly_parb_42:NO", "km_bypass_b:A1", "#22d3ee", [], { id: "sub_fo_bypb", label: "K_PAR_B NO -> KM2 Bypass A1", role: "sub_byp_b", cut: false }],
            ["rly_seri_31:NC", "km_bypass_a:A2", "#ef4444", [], { id: "sub_fo_ loop1", label: "K_SERI NC -> KM1 Loop Return", role: "sub_seri_nc", cut: false }],
            ["rly_seri_31:NC", "km_bypass_b:A2", "#ef4444", [], { id: "sub_fo_loop2", label: "K_SERI NC -> KM2 Loop Return", role: "sub_seri_nc", cut: false }]
          ]
        });
    SIMIDE_EXAMPLE_SCHEMATICS["sub_power_supply"] = ({ subKey }) => ({
        version: 1,
        author: "Sandi Widigdo - SimIDE Sub-Assembly (Industrial Multi-Rail DC Power Supply)",
        editor: "simide",
        sub_id: subKey,
        sub_file: `sub_${subKey}.json`,
        parts: [
          {
            type: "part-terminal-block",
            id: "tb_ac_in",
            label: "TB_AC_IN (220VAC 50Hz Panel Feed)",
            top: 90,
            left: 40,
            w: 185,
            h: 220,
            attrs: { strip: "X0-AC220", poles: "3" },
            pins: [
              { name: "L_220V", side: "right", offset: 55, desc: "220VAC Phase Line" },
              { name: "N_220V", side: "right", offset: 115, desc: "220VAC Neutral" },
              { name: "PE_GND", side: "right", offset: 175, desc: "Protective Earth" }
            ]
          },
          {
            type: "part-dc-dc-stepdown",
            id: "psu_24v_5v",
            label: "PSU_5V: Buck Regulator (24V -> +5.0V Logic)",
            top: 50,
            left: 340,
            w: 225,
            h: 125,
            attrs: { vin: "24.0", vout: "5.0", enabled: "1" },
            pins: [
              { name: "VIN+", side: "left", offset: 40, desc: "24VDC Input" },
              { name: "VIN-", side: "left", offset: 90, desc: "Common 0V" },
              { name: "VOUT+", side: "right", offset: 40, desc: "+5.0VDC Logic Output" },
              { name: "VOUT-", side: "right", offset: 90, desc: "0V Ground Output" }
            ]
          },
          {
            type: "part-dc-dc-stepdown",
            id: "psu_24v_12v",
            label: "PSU_12V: Buck Regulator (24V -> +12.0V Aux)",
            top: 220,
            left: 340,
            w: 225,
            h: 125,
            attrs: { vin: "24.0", vout: "12.0", enabled: "1" },
            pins: [
              { name: "VIN+", side: "left", offset: 40, desc: "24VDC Input" },
              { name: "VIN-", side: "left", offset: 90, desc: "Common 0V" },
              { name: "VOUT+", side: "right", offset: 40, desc: "+12.0VDC Aux Output" },
              { name: "VOUT-", side: "right", offset: 90, desc: "0V Ground Output" }
            ]
          }
        ],
        connections: [
          ["tb_ac_in:L_220V", "psu_24v_5v:VIN+", "#ef4444", [], { id: "sub_pwr_1", label: "24V Bus -> 5V Buck VIN+", role: "sub_pwr_5v", cut: false }],
          ["tb_ac_in:N_220V", "psu_24v_5v:VIN-", "#64748b", [], { id: "sub_pwr_2", label: "0V Bus -> 5V Buck GND", role: "sub_pwr_gnd", cut: false }],
          ["tb_ac_in:L_220V", "psu_24v_12v:VIN+", "#f59e0b", [], { id: "sub_pwr_3", label: "24V Bus -> 12V Buck VIN+", role: "sub_pwr_12v", cut: false }],
          ["tb_ac_in:N_220V", "psu_24v_12v:VIN-", "#64748b", [], { id: "sub_pwr_4", label: "0V Bus -> 12V Buck GND", role: "sub_pwr_gnd", cut: false }]
        ]
      });
