import "./02_boards_and_subassembly_presets.js";
import { simState } from "./02_boards_and_subassembly_presets.js";
import { isActualPartPinMode } from "./03_canvas_svg_and_wiring.js";
import { isSchematicSymbolMode } from "./03e_canvas_erc_crossprobe.js";
Object.assign(window, { _inferWokwiPinSide, _rotateSideStep, getDirectWokwiTagForPart, probeLiveWokwiElementSpec, resolveWokwiPinFromPinInfo, resolveCanonicalPinForPart, isWokwiDirectPart, getWokwiDirectEffectiveLayout, getBoardProportionalSpec, buildFullMcuPins, getPartModeLeft, getPartModeTop, setPartModeCoords });
Object.defineProperties(window, {
  WOKWI_DIRECT_NATURAL_SIZES: { configurable: true, get: () => WOKWI_DIRECT_NATURAL_SIZES, set: (v) => simideWindowValue("WOKWI_DIRECT_NATURAL_SIZES", v) },
  WOKWI_NATIVE_PIN_INFO: { configurable: true, get: () => WOKWI_NATIVE_PIN_INFO, set: (v) => simideWindowValue("WOKWI_NATIVE_PIN_INFO", v) },
  WOKWI_PIN_NAME_ALIASES: { configurable: true, get: () => WOKWI_PIN_NAME_ALIASES, set: (v) => simideWindowValue("WOKWI_PIN_NAME_ALIASES", v) },
  _liveWokwiSpecCache: { configurable: true, get: () => _liveWokwiSpecCache, set: (v) => simideWindowValue("_liveWokwiSpecCache", v) },
  UNIVERSAL_PIN_FALLBACK_ALIASES: { configurable: true, get: () => UNIVERSAL_PIN_FALLBACK_ALIASES, set: (v) => simideWindowValue("UNIVERSAL_PIN_FALLBACK_ALIASES", v) },
  DEFAULT_EPLAN_SCHEM_COORDS: { configurable: true, get: () => DEFAULT_EPLAN_SCHEM_COORDS, set: (v) => simideWindowValue("DEFAULT_EPLAN_SCHEM_COORDS", v) },
});
// SimIDE Studio — Module 02c: Wokwi natural sizes, native pin info, pin aliases, board/part layout helpers.
// P140 MOD-2: split out of src/02 without changes; loads right after src/02 (classic script, shared global scope).
    // ========================================================================
    // Official Physical & Wokwi Benchmark Dimensions (Calibrated to Wokwi Reference & Datasheets):
    // - Arduino Mega 2560 Rev3:       101.52 mm x 53.3 mm (Wokwi ref: 616 x 306 px, ratio 2.01:1) -> 456 x 226 px (100% x 100%)
    // - Arduino Uno R3:                68.60 mm x 53.4 mm (Wokwi ref: 412 x 306 px, ratio 1.35:1) -> 306 x 226 px (67.1% x 100%)
    // - DOIT ESP32 DevKit V1 (30p):    51.45 mm x 28.3 mm (Wokwi ref: 338 x 166 px, ratio 2.04:1) -> 252 x 126 px (55.3% x 55.8%)
    // - Espressif ESP32-C3-DevKitM-1:  43.20 mm x 25.4 mm (Wokwi ref: 257 x 168 px, ratio 1.53:1) -> 194 x 126 px (42.5% x 55.8%, 77.0% of ESP32 length, identical width!)
    // - Espressif ESP32-S3-DevKitC-1:  69.00 mm x 25.4 mm (Wokwi ref: 417 x 160 px, ratio 2.61:1) -> 308 x 126 px
    // - Espressif ESP32-S2-Saola-1:    55.00 mm x 25.4 mm (Wokwi ref: 351 x 158 px, ratio 2.22:1) -> 260 x 126 px
    // - Espressif ESP32-C6-DevKitC-1:  53.30 mm x 25.4 mm (Wokwi ref: 342 x 162 px, ratio 2.11:1) -> 254 x 126 px
    // - Raspberry Pi Pico:             51.00 mm x 21.0 mm -> 236 x 104 px
    // - Arduino Nano:                  45.00 mm x 18.0 mm -> 212 x 100 px
    // ========================================================================
    // VELXIO / WOKWI-ELEMENTS NATIVE 1:1 `element.pinInfo` OVERLAY ENGINE
    // Reference: https://github.com/davidmonterocrespo24/velxio (CLAUDE.md 6a)
    //            https://github.com/wokwi/wokwi-elements
    // ========================================================================
    export const WOKWI_DIRECT_NATURAL_SIZES = {
      "wokwi-arduino-mega":            { w: 392.6, h: 201.6 },
      "simide-lm2596-buck":          { w: 210.0, h: 102.0 },
      "simide-lr7843-mosfet":        { w: 220.0, h: 112.0 },
      "simide-logic-level-shifter-4ch":{ w: 180.0, h: 144.0 },
      "simide-ttl-to-rs485":           { w: 236.0, h: 88.0  },
      "simide-aj-sr04m":               { w: 205.0, h: 132.0 },
      "wokwi-arduino-uno":             { w: 274.32, h: 201.6 },
      "wokwi-arduino-nano":            { w: 169.7, h: 67.28 },
      "wokwi-esp32-c3-supermini":      { w: 108.0, h: 141.0 },
      "wokwi-esp32-devkit-v1":         { w: 112.0, h: 210.0 },
      "wokwi-pi-pico":                 { w: 79.5,  h: 197.8 },
      "wokwi-attiny85":                { w: 38.0,  h: 36.0  },
      "wokwi-franzininho":             { w: 241.89, h: 113.39 },
      "wokwi-nano-rp2040-connect":     { w: 168.46, h: 67.87 },
      "wokwi-hc-sr04":                 { w: 172.8, h: 108.0 },
      "wokwi-ssd1306":                 { w: 135.3, h: 105.1 },
      "wokwi-ds1307":                  { w: 75.6,  h: 75.6  },
      "wokwi-lcd1602":                 { w: 302.36, h: 136.06 },
      "wokwi-lcd2004":                 { w: 355.46, h: 179.53 },
      "wokwi-ili9341":                 { w: 175.75, h: 293.29 },
      "wokwi-max7219-matrix":          { w: 122.0, h: 122.0 },
      "wokwi-slide-switch":            { w: 43.8,  h: 34.0  },
      "wokwi-dip-switch-8":            { w: 82.87, h: 55.36 },
      "wokwi-pushbutton":              { w: 68.0,  h: 46.0  },
      "wokwi-pushbutton-6mm":          { w: 34.0,  h: 34.0  },
      "wokwi-led":                     { w: 38.0,  h: 50.0  },
      "wokwi-rgb-led":                 { w: 42.13, h: 72.58 },
      "wokwi-neopixel":                { w: 21.4, h: 18.9 },
      "wokwi-neopixel-matrix":         { w: 197.59, h: 177.64 },
      "wokwi-led-ring":                { w: 141.6, h: 152.94 },
      "wokwi-led-bar-graph":           { w: 38.17, h: 96.38 },
      "wokwi-7segment":                { w: 47.43, h: 83.15 },
      "wokwi-buzzer":                  { w: 68.0,  h: 88.0  },
      "wokwi-resistor":                { w: 60.0,  h: 20.0  },
      "wokwi-ks2e-m-dc5":              { w: 78.0,  h: 40.0  },
      "wokwi-microsd-card":            { w: 81.64, h: 77.1 },
      "wokwi-dht22":                   { w: 57.07, h: 116.73 },
      "wokwi-ntc-temperature-sensor":  { w: 135.41, h: 71.81 },
      "wokwi-potentiometer":           { w: 75.59, h: 75.59 },
      "wokwi-slide-potentiometer":     { w: 207.87, h: 109.61 },
      "wokwi-servo":                   { w: 170.08, h: 119.55 },
      "wokwi-stepper-motor":           { w: 220.35, h: 235.46 },
      "wokwi-biaxial-stepper":         { w: 211.65, h: 255.12 },
      "wokwi-membrane-keypad":         { w: 265.84, h: 287.24 },
      "wokwi-ky-040":                  { w: 116.47, h: 70.41 },
      "wokwi-pir-motion-sensor":       { w: 90.71, h: 92.4 },
      "wokwi-photoresistor-sensor":    { w: 173.67, h: 61.48 },
      "wokwi-flame-sensor":            { w: 199.95, h: 61.48 },
      "wokwi-gas-sensor":              { w: 136.94, h: 62.8 },
      "wokwi-heart-beat-sensor":       { w: 88.44, h: 79.15 },
      "wokwi-big-sound-sensor":        { w: 140.05, h: 50.44 },
      "wokwi-small-sound-sensor":      { w: 133.08, h: 50.44 },
      "wokwi-mpu6050":                 { w: 81.64, h: 61.23 },
      "wokwi-hx711":                   { w: 219.21, h: 162.52 },
      "wokwi-ir-receiver":             { w: 61.15, h: 88.75 },
      "wokwi-ir-remote":               { w: 151.18, h: 316.17 },
      "wokwi-analog-joystick":         { w: 102.8, h: 120.19 },
      "wokwi-rotary-dialer":           { w: 266, h: 286 },
      "wokwi-tilt-switch":             { w: 88.44, h: 55.56 }
    };
    window.WOKWI_DIRECT_NATURAL_SIZES = WOKWI_DIRECT_NATURAL_SIZES;

    // Exact 1:1 native `element.pinInfo` coordinates from @wokwi/elements + ESP32-C3 SuperMini
    export const WOKWI_NATIVE_PIN_INFO = {
      "wokwi-arduino-mega": [
        { name: "SCL",   x: 84.5,  y: 9.5, side: "top", desc: "I2C SCL (Pin 21)" },
        { name: "SDA",   x: 94.1,  y: 9.5, side: "top", desc: "I2C SDA (Pin 20)" },
        { name: "AREF",  x: 103.7, y: 9.5, side: "top", desc: "Analog Reference" },
        { name: "GND.1", x: 113.3, y: 9.5, side: "top", desc: "Digital Ground" },
        { name: "13",    x: 122.9, y: 9.5, side: "top", desc: "Digital Pin 13 / PWM / LED" },
        { name: "12",    x: 132.5, y: 9.5, side: "top", desc: "Digital Pin 12 / PWM" },
        { name: "11",    x: 142.1, y: 9.5, side: "top", desc: "Digital Pin 11 / PWM" },
        { name: "10",    x: 151.7, y: 9.5, side: "top", desc: "Digital Pin 10 / PWM" },
        { name: "9",     x: 161.3, y: 9.5, side: "top", desc: "Digital Pin 9 / PWM" },
        { name: "8",     x: 170.9, y: 9.5, side: "top", desc: "Digital Pin 8 / PWM" },
        { name: "7",     x: 186.3, y: 9.5, side: "top", desc: "Digital Pin 7 / PWM" },
        { name: "6",     x: 195.9, y: 9.5, side: "top", desc: "Digital Pin 6 / PWM" },
        { name: "5",     x: 205.5, y: 9.5, side: "top", desc: "Digital Pin 5 / PWM" },
        { name: "4",     x: 215.1, y: 9.5, side: "top", desc: "Digital Pin 4 / PWM" },
        { name: "3",     x: 224.7, y: 9.5, side: "top", desc: "Digital Pin 3 / PWM" },
        { name: "2",     x: 234.3, y: 9.5, side: "top", desc: "Digital Pin 2 / PWM" },
        { name: "1",     x: 243.9, y: 9.5, side: "top", desc: "TX0 (Digital Pin 1)" },
        { name: "0",     x: 253.5, y: 9.5, side: "top", desc: "RX0 (Digital Pin 0)" },
        { name: "14",    x: 268.8, y: 9.5, side: "top", desc: "TX3 (Digital Pin 14)" },
        { name: "15",    x: 278.4, y: 9.5, side: "top", desc: "RX3 (Digital Pin 15)" },
        { name: "16",    x: 288.0, y: 9.5, side: "top", desc: "TX2 (Digital Pin 16)" },
        { name: "17",    x: 297.6, y: 9.5, side: "top", desc: "RX2 (Digital Pin 17)" },
        { name: "18",    x: 307.2, y: 9.5, side: "top", desc: "TX1 (Digital Pin 18)" },
        { name: "19",    x: 316.8, y: 9.5, side: "top", desc: "RX1 (Digital Pin 19)" },
        { name: "20",    x: 326.4, y: 9.5, side: "top", desc: "SDA (Digital Pin 20)" },
        { name: "21",    x: 336.0, y: 9.5, side: "top", desc: "SCL (Digital Pin 21)" },
        { name: "IOREF", x: 132.5, y: 192.0, side: "bottom", desc: "I/O Reference Voltage" },
        { name: "RESET", x: 142.1, y: 192.0, side: "bottom", desc: "Reset Pin" },
        { name: "3.3V",  x: 151.7, y: 192.0, side: "bottom", desc: "+3.3V Power Rail" },
        { name: "5V",    x: 161.3, y: 192.0, side: "bottom", desc: "+5V Power Rail" },
        { name: "GND.2", x: 170.9, y: 192.0, side: "bottom", desc: "Power Ground 1" },
        { name: "GND.3", x: 180.5, y: 192.0, side: "bottom", desc: "Power Ground 2" },
        { name: "VIN",   x: 190.1, y: 192.0, side: "bottom", desc: "Voltage Input (7-12V)" },
        { name: "A0",    x: 205.5, y: 192.0, side: "bottom", desc: "Analog In A0" },
        { name: "A1",    x: 215.1, y: 192.0, side: "bottom", desc: "Analog In A1" },
        { name: "A2",    x: 224.7, y: 192.0, side: "bottom", desc: "Analog In A2" },
        { name: "A3",    x: 234.3, y: 192.0, side: "bottom", desc: "Analog In A3" },
        { name: "A4",    x: 243.9, y: 192.0, side: "bottom", desc: "Analog In A4" },
        { name: "A5",    x: 253.5, y: 192.0, side: "bottom", desc: "Analog In A5" },
        { name: "A6",    x: 263.1, y: 192.0, side: "bottom", desc: "Analog In A6" },
        { name: "A7",    x: 272.7, y: 192.0, side: "bottom", desc: "Analog In A7" },
        { name: "A8",    x: 288.0, y: 192.0, side: "bottom", desc: "Analog In A8" },
        { name: "A9",    x: 297.6, y: 192.0, side: "bottom", desc: "Analog In A9" },
        { name: "A10",   x: 307.2, y: 192.0, side: "bottom", desc: "Analog In A10" },
        { name: "A11",   x: 316.8, y: 192.0, side: "bottom", desc: "Analog In A11" },
        { name: "A12",   x: 326.4, y: 192.0, side: "bottom", desc: "Analog In A12" },
        { name: "A13",   x: 336.0, y: 192.0, side: "bottom", desc: "Analog In A13" },
        { name: "A14",   x: 345.6, y: 192.0, side: "bottom", desc: "Analog In A14" },
        { name: "A15",   x: 355.2, y: 192.0, side: "bottom", desc: "Analog In A15" },
        { name: "5V.1",  x: 374.5, y: 19.1,  side: "right", desc: "+5V Top-Left Header" },
        { name: "5V.2",  x: 384.1, y: 19.1,  side: "right", desc: "+5V Top-Right Header" },
        { name: "22",    x: 374.5, y: 28.7,  side: "right", desc: "Digital Pin 22 (PA0)" },
        { name: "23",    x: 384.1, y: 28.7,  side: "right", desc: "Digital Pin 23 (PA1)" },
        { name: "24",    x: 374.5, y: 38.3,  side: "right", desc: "Digital Pin 24 (PA2)" },
        { name: "25",    x: 384.1, y: 38.3,  side: "right", desc: "Digital Pin 25 (PA3)" },
        { name: "26",    x: 374.5, y: 47.9,  side: "right", desc: "Digital Pin 26 (PA4)" },
        { name: "27",    x: 384.1, y: 47.9,  side: "right", desc: "Digital Pin 27 (PA5)" },
        { name: "28",    x: 374.5, y: 57.5,  side: "right", desc: "Digital Pin 28 (PA6)" },
        { name: "29",    x: 384.1, y: 57.5,  side: "right", desc: "Digital Pin 29 (PA7)" },
        { name: "30",    x: 374.5, y: 67.1,  side: "right", desc: "Digital Pin 30 (PC7)" },
        { name: "31",    x: 384.1, y: 67.1,  side: "right", desc: "Digital Pin 31 (PC6)" },
        { name: "32",    x: 374.5, y: 76.7,  side: "right", desc: "Digital Pin 32 (PC5)" },
        { name: "33",    x: 384.1, y: 76.7,  side: "right", desc: "Digital Pin 33 (PC4)" },
        { name: "34",    x: 374.5, y: 86.3,  side: "right", desc: "Digital Pin 34 (PC3)" },
        { name: "35",    x: 384.1, y: 86.3,  side: "right", desc: "Digital Pin 35 (PC2)" },
        { name: "36",    x: 374.5, y: 95.9,  side: "right", desc: "Digital Pin 36 (PC1)" },
        { name: "37",    x: 384.1, y: 95.9,  side: "right", desc: "Digital Pin 37 (PC0)" },
        { name: "38",    x: 374.5, y: 105.5, side: "right", desc: "Digital Pin 38 (PD7)" },
        { name: "39",    x: 384.1, y: 105.5, side: "right", desc: "Digital Pin 39 (PG2)" },
        { name: "40",    x: 374.5, y: 115.1, side: "right", desc: "Digital Pin 40 (PG1)" },
        { name: "41",    x: 384.1, y: 115.1, side: "right", desc: "Digital Pin 41 (PG0)" },
        { name: "42",    x: 374.5, y: 124.7, side: "right", desc: "Digital Pin 42 (PL7)" },
        { name: "43",    x: 384.1, y: 124.7, side: "right", desc: "Digital Pin 43 (PL6)" },
        { name: "44",    x: 374.5, y: 134.3, side: "right", desc: "Digital Pin 44 (PL5)" },
        { name: "45",    x: 384.1, y: 134.3, side: "right", desc: "Digital Pin 45 (PL4)" },
        { name: "46",    x: 374.5, y: 143.9, side: "right", desc: "Digital Pin 46 (PL3)" },
        { name: "47",    x: 384.1, y: 143.9, side: "right", desc: "Digital Pin 47 (PL2)" },
        { name: "48",    x: 374.5, y: 153.5, side: "right", desc: "Digital Pin 48 (PL1)" },
        { name: "49",    x: 384.1, y: 153.5, side: "right", desc: "Digital Pin 49 (PL0)" },
        { name: "50",    x: 374.5, y: 163.1, side: "right", desc: "Digital Pin 50 (MISO)" },
        { name: "51",    x: 384.1, y: 163.1, side: "right", desc: "Digital Pin 51 (MOSI)" },
        { name: "52",    x: 374.5, y: 172.7, side: "right", desc: "Digital Pin 52 (SCK)" },
        { name: "53",    x: 384.1, y: 172.7, side: "right", desc: "Digital Pin 53 (SS)" },
        { name: "GND.4", x: 374.5, y: 182.3, side: "right", desc: "Bottom-Left Header GND" },
        { name: "GND.5", x: 384.1, y: 182.3, side: "right", desc: "Bottom-Right Header GND" }
      ],
      // ESP32-C3 SuperMini (Exact 16 keyhole pads from `ESP32 C3 Super Mini.svg` in 108.0 x 141.0 px space)
      "wokwi-esp32-c3-supermini": [
        // Left 8 pads (L1..L8, x = 8.3)
        { name: "5",   x: 8.3,  y: 15.6,  side: "left",  desc: "GPIO5 / A5 / SPI MISO / ADC2_CH0" },
        { name: "6",   x: 8.3,  y: 30.8,  side: "left",  desc: "GPIO6 / SPI MOSI / FSPICLK" },
        { name: "7",   x: 8.3,  y: 46.0,  side: "left",  desc: "GPIO7 / SPI SS / FSPID" },
        { name: "8",   x: 8.3,  y: 61.3,  side: "left",  desc: "GPIO8 / I2C SDA / Onboard Blue LED" },
        { name: "9",   x: 8.3,  y: 76.5,  side: "left",  desc: "GPIO9 / I2C SCL / BOOT Button" },
        { name: "10",  x: 8.3,  y: 91.7,  side: "left",  desc: "GPIO10 / FSPICS0 Safe GPIO" },
        { name: "20",  x: 8.3,  y: 106.9, side: "left",  desc: "GPIO20 / UART0 RX (U0RXD)" },
        { name: "21",  x: 8.3,  y: 122.2, side: "left",  desc: "GPIO21 / UART0 TX (U0TXD)" },
        // Right 8 pads (R1..R8, x = 99.7)
        { name: "5V",  x: 99.7, y: 15.6,  side: "right", desc: "5V Power Input / USB VBUS" },
        { name: "GND", x: 99.7, y: 30.8,  side: "right", desc: "Common Ground (0V)" },
        { name: "3V3", x: 99.7, y: 46.0,  side: "right", desc: "+3.3V Regulated Output" },
        { name: "4",   x: 99.7, y: 61.3,  side: "right", desc: "GPIO4 / A4 / SPI SCK / ADC1_CH4 (RS485 RX4)" },
        { name: "3",   x: 99.7, y: 76.5,  side: "right", desc: "GPIO3 / A3 / ADC1_CH3 (RS485 TX3)" },
        { name: "2",   x: 99.7, y: 91.7,  side: "right", desc: "GPIO2 / A2 / FSPIQ / ADC1_CH2" },
        { name: "1",   x: 99.7, y: 106.9, side: "right", desc: "GPIO1 / A1 / XTAL_32K_N / ADC1_CH1" },
        { name: "0",   x: 99.7, y: 122.2, side: "right", desc: "GPIO0 / A0 / XTAL_32K_P / ADC1_CH0" }
      ],
      "wokwi-arduino-uno": [
        { name: "A5.2", x: 87, y: 9, side: "top", desc: "Pin A5.2" },
        { name: "A4.2", x: 97, y: 9, side: "top", desc: "Pin A4.2" },
        { name: "AREF", x: 106, y: 9, side: "top", desc: "Pin AREF" },
        { name: "GND.1", x: 115.5, y: 9, side: "top", desc: "Pin GND.1" },
        { name: "13", x: 125, y: 9, side: "top", desc: "Pin 13" },
        { name: "12", x: 134.5, y: 9, side: "top", desc: "Pin 12" },
        { name: "11", x: 144, y: 9, side: "top", desc: "Pin 11" },
        { name: "10", x: 153.5, y: 9, side: "top", desc: "Pin 10" },
        { name: "9", x: 163, y: 9, side: "top", desc: "Pin 9" },
        { name: "8", x: 173, y: 9, side: "top", desc: "Pin 8" },
        { name: "7", x: 189, y: 9, side: "top", desc: "Pin 7" },
        { name: "6", x: 198.5, y: 9, side: "top", desc: "Pin 6" },
        { name: "5", x: 208, y: 9, side: "top", desc: "Pin 5" },
        { name: "4", x: 217.5, y: 9, side: "top", desc: "Pin 4" },
        { name: "3", x: 227, y: 9, side: "top", desc: "Pin 3" },
        { name: "2", x: 236.5, y: 9, side: "top", desc: "Pin 2" },
        { name: "1", x: 246, y: 9, side: "top", desc: "Pin 1" },
        { name: "0", x: 255.5, y: 9, side: "top", desc: "Pin 0" },
        { name: "IOREF", x: 131, y: 191.5, side: "bottom", desc: "Pin IOREF" },
        { name: "RESET", x: 140.5, y: 191.5, side: "bottom", desc: "Pin RESET" },
        { name: "3.3V", x: 150, y: 191.5, side: "bottom", desc: "Pin 3.3V" },
        { name: "5V", x: 160, y: 191.5, side: "bottom", desc: "Pin 5V" },
        { name: "GND.2", x: 169.5, y: 191.5, side: "bottom", desc: "Pin GND.2" },
        { name: "GND.3", x: 179, y: 191.5, side: "bottom", desc: "Pin GND.3" },
        { name: "VIN", x: 188.5, y: 191.5, side: "bottom", desc: "Pin VIN" },
        { name: "A0", x: 208, y: 191.5, side: "bottom", desc: "Pin A0" },
        { name: "A1", x: 217.5, y: 191.5, side: "bottom", desc: "Pin A1" },
        { name: "A2", x: 227, y: 191.5, side: "bottom", desc: "Pin A2" },
        { name: "A3", x: 236.5, y: 191.5, side: "bottom", desc: "Pin A3" },
        { name: "A4", x: 246, y: 191.5, side: "bottom", desc: "Pin A4" },
        { name: "A5", x: 255.5, y: 191.5, side: "bottom", desc: "Pin A5" }
      ],
      "wokwi-arduino-nano": [
        { name: "12", x: 19.7, y: 4.8, side: "top", desc: "Pin 12" },
        { name: "11", x: 29.3, y: 4.8, side: "top", desc: "Pin 11" },
        { name: "10", x: 38.9, y: 4.8, side: "top", desc: "Pin 10" },
        { name: "9", x: 48.5, y: 4.8, side: "top", desc: "Pin 9" },
        { name: "8", x: 58.1, y: 4.8, side: "top", desc: "Pin 8" },
        { name: "7", x: 67.7, y: 4.8, side: "top", desc: "Pin 7" },
        { name: "6", x: 77.3, y: 4.8, side: "top", desc: "Pin 6" },
        { name: "5", x: 86.9, y: 4.8, side: "top", desc: "Pin 5" },
        { name: "4", x: 96.5, y: 4.8, side: "top", desc: "Pin 4" },
        { name: "3", x: 106.1, y: 4.8, side: "top", desc: "Pin 3" },
        { name: "2", x: 115.7, y: 4.8, side: "top", desc: "Pin 2" },
        { name: "GND.2", x: 125.3, y: 4.8, side: "top", desc: "Pin GND.2" },
        { name: "RESET.2", x: 134.9, y: 4.8, side: "top", desc: "Pin RESET.2" },
        { name: "0", x: 144.5, y: 4.8, side: "top", desc: "Pin 0" },
        { name: "1", x: 154.1, y: 4.8, side: "top", desc: "Pin 1" },
        { name: "13", x: 19.7, y: 62.4, side: "bottom", desc: "Pin 13" },
        { name: "3.3V", x: 29.3, y: 62.4, side: "bottom", desc: "Pin 3.3V" },
        { name: "AREF", x: 38.9, y: 62.4, side: "bottom", desc: "Pin AREF" },
        { name: "A0", x: 48.5, y: 62.4, side: "bottom", desc: "Pin A0" },
        { name: "A1", x: 58.1, y: 62.4, side: "bottom", desc: "Pin A1" },
        { name: "A2", x: 67.7, y: 62.4, side: "bottom", desc: "Pin A2" },
        { name: "A3", x: 77.3, y: 62.4, side: "bottom", desc: "Pin A3" },
        { name: "A4", x: 86.9, y: 62.4, side: "bottom", desc: "Pin A4" },
        { name: "A5", x: 96.5, y: 62.4, side: "bottom", desc: "Pin A5" },
        { name: "A6", x: 106.1, y: 62.4, side: "bottom", desc: "Pin A6" },
        { name: "A7", x: 115.7, y: 62.4, side: "bottom", desc: "Pin A7" },
        { name: "5V", x: 125.3, y: 62.4, side: "bottom", desc: "Pin 5V" },
        { name: "RESET", x: 134.9, y: 62.4, side: "bottom", desc: "Pin RESET" },
        { name: "GND.1", x: 144.5, y: 62.4, side: "bottom", desc: "Pin GND.1" },
        { name: "VIN", x: 154.1, y: 62.4, side: "bottom", desc: "Pin VIN" },
        { name: "12.2", x: 163.7, y: 43.2, side: "right", desc: "Pin 12.2" },
        { name: "5V.2", x: 154.1, y: 43.2, side: "right", desc: "Pin 5V.2" },
        { name: "13.2", x: 163.7, y: 33.6, side: "right", desc: "Pin 13.2" },
        { name: "11.2", x: 154.1, y: 33.6, side: "right", desc: "Pin 11.2" },
        { name: "RESET.3", x: 163.7, y: 24, side: "right", desc: "Pin RESET.3" },
        { name: "GND.3", x: 154.1, y: 24, side: "right", desc: "Pin GND.3" }
      ],
      "wokwi-nano-rp2040-connect": [
        { name: "D12", x: 20.1, y: 1, side: "top", desc: "Pin D12" },
        { name: "D11", x: 29.8, y: 1, side: "top", desc: "Pin D11" },
        { name: "D10", x: 39.3, y: 1, side: "top", desc: "Pin D10" },
        { name: "D9", x: 48.9, y: 1, side: "top", desc: "Pin D9" },
        { name: "D8", x: 58.5, y: 1, side: "top", desc: "Pin D8" },
        { name: "D7", x: 68.1, y: 1, side: "top", desc: "Pin D7" },
        { name: "D6", x: 77.7, y: 1, side: "top", desc: "Pin D6" },
        { name: "D5", x: 87.3, y: 1, side: "top", desc: "Pin D5" },
        { name: "D4", x: 96.9, y: 1, side: "top", desc: "Pin D4" },
        { name: "D3", x: 106.5, y: 1, side: "top", desc: "Pin D3" },
        { name: "D2", x: 116.1, y: 1, side: "top", desc: "Pin D2" },
        { name: "GND.1", x: 125.2, y: 1, side: "top", desc: "Pin GND.1" },
        { name: "RESET", x: 135.3, y: 1, side: "top", desc: "Pin RESET" },
        { name: "RX", x: 153.9, y: 1, side: "top", desc: "Pin RX" },
        { name: "TX", x: 144.5, y: 1, side: "top", desc: "Pin TX" },
        { name: "D13", x: 20.1, y: 67.5, side: "bottom", desc: "Pin D13" },
        { name: "3.3V", x: 29.7, y: 67.5, side: "bottom", desc: "Pin 3.3V" },
        { name: "AREF", x: 39.3, y: 67.5, side: "bottom", desc: "Pin AREF" },
        { name: "A0", x: 48.8, y: 67.5, side: "bottom", desc: "Pin A0" },
        { name: "A1", x: 58.5, y: 67.5, side: "bottom", desc: "Pin A1" },
        { name: "A2", x: 68, y: 67.5, side: "bottom", desc: "Pin A2" },
        { name: "A3", x: 77.6, y: 67.5, side: "bottom", desc: "Pin A3" },
        { name: "A4", x: 87.3, y: 67.5, side: "bottom", desc: "Pin A4" },
        { name: "A5", x: 96.9, y: 67.5, side: "bottom", desc: "Pin A5" },
        { name: "A6", x: 106.5, y: 67.5, side: "bottom", desc: "Pin A6" },
        { name: "A7", x: 116.1, y: 67.5, side: "bottom", desc: "Pin A7" },
        { name: "5V", x: 125.5, y: 67.5, side: "bottom", desc: "Pin 5V" },
        { name: "RESET.2", x: 134.9, y: 67.5, side: "bottom", desc: "Pin RESET.2" },
        { name: "GND.2", x: 145.3, y: 67.5, side: "bottom", desc: "Pin GND.2" },
        { name: "VIN", x: 154.1, y: 67.5, side: "bottom", desc: "Pin VIN" }
      ],
      "wokwi-pi-pico": [
        ...["GP0","GP1","GND.1","GP2","GP3","GP4","GP5","GND.2","GP6","GP7","GP8","GP9","GND.3","GP10","GP11","GP12","GP13","GND.4","GP14","GP15"].map((n, i) => ({ name: n, x: 5.5, y: Math.round((8.0 + i * 9.6) * 10) / 10, side: "left" })),
        ...["VBUS","VSYS","GND.5","3V3_EN","3V3","ADC_VREF","GP28","GND.6","GP27","GP26","RUN","GP22","GND.7","GP21","GP20","GP19","GP18","GND.8","GP17","GP16"].map((n, i) => ({ name: n, x: 74.0, y: Math.round((8.0 + i * 9.6) * 10) / 10, side: "right" }))
      ],
      "wokwi-attiny85": [
        { name: "PB5", x: 5.0,  y: 4.0,  side: "top" },
        { name: "PB3", x: 14.6, y: 4.0,  side: "top" },
        { name: "PB4", x: 24.2, y: 4.0,  side: "top" },
        { name: "GND", x: 33.8, y: 4.0,  side: "top" },
        { name: "PB0", x: 5.0,  y: 32.0, side: "bottom" },
        { name: "PB1", x: 14.6, y: 32.0, side: "bottom" },
        { name: "PB2", x: 24.2, y: 32.0, side: "bottom" },
        { name: "VCC", x: 33.8, y: 32.0, side: "bottom" }
      ],
      "wokwi-franzininho": [
        { name: "GND.1", x: 218.5, y: 23.3, side: "top", desc: "Pin GND.1" },
        { name: "VCC.1", x: 218.5, y: 32.9, side: "right", desc: "Pin VCC.1" },
        { name: "PB4", x: 218.5, y: 42.5, side: "right", desc: "Pin PB4" },
        { name: "PB5", x: 218.5, y: 52.2, side: "right", desc: "Pin PB5" },
        { name: "PB3", x: 218.5, y: 61.7, side: "right", desc: "Pin PB3" },
        { name: "PB2", x: 218.5, y: 71.2, side: "right", desc: "Pin PB2" },
        { name: "PB1", x: 218.5, y: 80.9, side: "right", desc: "Pin PB1" },
        { name: "PB0", x: 218.5, y: 90.5, side: "bottom", desc: "Pin PB0" },
        { name: "VIN", x: 132.7, y: 8.1, side: "top", desc: "Pin VIN" },
        { name: "GND.2", x: 142.9, y: 8.1, side: "top", desc: "Pin GND.2" },
        { name: "VCC.2", x: 153, y: 8.1, side: "top", desc: "Pin VCC.2" }
      ],
      "wokwi-esp32-devkit-v1": [
        { name: "3V3",   x: 7.5,   y: 46.5,  side: "left" },
        { name: "EN",    x: 7.5,   y: 56.1,  side: "left" },
        { name: "VP",    x: 7.5,   y: 65.7,  side: "left" },
        { name: "VN",    x: 7.5,   y: 75.3,  side: "left" },
        { name: "D34",   x: 7.5,   y: 84.9,  side: "left" },
        { name: "D35",   x: 7.5,   y: 94.5,  side: "left" },
        { name: "D32",   x: 7.5,   y: 104.1, side: "left" },
        { name: "D33",   x: 7.5,   y: 113.7, side: "left" },
        { name: "D25",   x: 7.5,   y: 123.3, side: "left" },
        { name: "D26",   x: 7.5,   y: 132.9, side: "left" },
        { name: "D27",   x: 7.5,   y: 142.5, side: "left" },
        { name: "D14",   x: 7.5,   y: 152.1, side: "left" },
        { name: "D12",   x: 7.5,   y: 161.7, side: "left" },
        { name: "GND.2", x: 7.5,   y: 171.3, side: "left" },
        { name: "D13",   x: 7.5,   y: 180.9, side: "left" },
        { name: "VIN",   x: 7.5,   y: 190.5, side: "left" },
        { name: "GND.1", x: 104.5, y: 46.5,  side: "right" },
        { name: "D23",   x: 104.5, y: 56.1,  side: "right" },
        { name: "D22",   x: 104.5, y: 65.7,  side: "right" },
        { name: "TX0",   x: 104.5, y: 75.3,  side: "right" },
        { name: "RX0",   x: 104.5, y: 84.9,  side: "right" },
        { name: "D21",   x: 104.5, y: 94.5,  side: "right" },
        { name: "D19",   x: 104.5, y: 113.7, side: "right" },
        { name: "D18",   x: 104.5, y: 123.3, side: "right" },
        { name: "D5",    x: 104.5, y: 132.9, side: "right" },
        { name: "TX2",   x: 104.5, y: 142.5, side: "right" },
        { name: "RX2",   x: 104.5, y: 152.1, side: "right" },
        { name: "D4",    x: 104.5, y: 161.7, side: "right" },
        { name: "D2",    x: 104.5, y: 171.3, side: "right" },
        { name: "D15",   x: 104.5, y: 180.9, side: "right" }
      ],
      "simide-aj-sr04m": [
        { name: "VCC",   x: 56.0,  y: 127.0, side: "bottom", desc: "AJ-SR04M 5V Power Supply (J1 Pin 1)" },
        { name: "TRIG",  x: 68.0,  y: 127.0, side: "bottom", desc: "AJ-SR04M Trigger / RX Input (J1 Pin 2)" },
        { name: "ECHO",  x: 80.0,  y: 127.0, side: "bottom", desc: "AJ-SR04M Echo / TX Output (J1 Pin 3)" },
        { name: "GND",   x: 92.0,  y: 127.0, side: "bottom", desc: "AJ-SR04M Common Ground 0V (J1 Pin 4)" }
      ],
      "wokwi-hc-sr04": [
        { name: "VCC",   x: 75.6,  y: 104.0, side: "bottom", desc: "HC-SR04 +5V Supply" },
        { name: "TRIG",  x: 85.2,  y: 104.0, side: "bottom", desc: "HC-SR04 Trigger Input" },
        { name: "ECHO",  x: 94.8,  y: 104.0, side: "bottom", desc: "HC-SR04 Echo Output" },
        { name: "GND",   x: 104.4, y: 104.0, side: "bottom", desc: "HC-SR04 Ground" }
      ],
      "wokwi-ssd1306": [
        { name: "DATA",  x: 34.5,  y: 11.5,  side: "top", desc: "I2C SDA / SPI MOSI" },
        { name: "CLK",   x: 44.1,  y: 11.5,  side: "top", desc: "I2C SCL / SPI SCK" },
        { name: "DC",    x: 53.7,  y: 11.5,  side: "top", desc: "Data / Command" },
        { name: "RST",   x: 63.3,  y: 11.5,  side: "top", desc: "Reset" },
        { name: "CS",    x: 72.9,  y: 11.5,  side: "top", desc: "Chip Select" },
        { name: "3V3",   x: 82.5,  y: 11.5,  side: "top", desc: "3.3V Output" },
        { name: "VIN",   x: 92.1,  y: 11.5,  side: "top", desc: "VCC Power Input" },
        { name: "GND",   x: 101.7, y: 11.5,  side: "top", desc: "Ground" }
      ],
      "wokwi-ds1307": [
        { name: "GND",   x: 7.5,   y: 25.5,  side: "left", desc: "Ground" },
        { name: "5V",    x: 7.5,   y: 35.1,  side: "left", desc: "+5V Power" },
        { name: "SDA",   x: 7.5,   y: 44.7,  side: "left", desc: "I2C SDA" },
        { name: "SCL",   x: 7.5,   y: 54.3,  side: "left", desc: "I2C SCL" },
        { name: "SQW",   x: 7.5,   y: 63.9,  side: "left", desc: "Square Wave Output" }
      ],
      "wokwi-lcd1602": [
        { name: "VSS", x: 32, y: 130.97, side: "bottom", desc: "Pin VSS" },
        { name: "VDD", x: 41.5, y: 130.97, side: "bottom", desc: "Pin VDD" },
        { name: "V0", x: 51.5, y: 130.97, side: "bottom", desc: "Pin V0" },
        { name: "RS", x: 60.5, y: 130.97, side: "bottom", desc: "Pin RS" },
        { name: "RW", x: 70.5, y: 130.97, side: "bottom", desc: "Pin RW" },
        { name: "E", x: 80, y: 130.97, side: "bottom", desc: "Pin E" },
        { name: "D0", x: 89.5, y: 130.97, side: "bottom", desc: "Pin D0" },
        { name: "D1", x: 99.5, y: 130.97, side: "bottom", desc: "Pin D1" },
        { name: "D2", x: 109, y: 130.97, side: "bottom", desc: "Pin D2" },
        { name: "D3", x: 118.5, y: 130.97, side: "bottom", desc: "Pin D3" },
        { name: "D4", x: 128, y: 130.97, side: "bottom", desc: "Pin D4" },
        { name: "D5", x: 137.5, y: 130.97, side: "bottom", desc: "Pin D5" },
        { name: "D6", x: 147, y: 130.97, side: "bottom", desc: "Pin D6" },
        { name: "D7", x: 156.5, y: 130.97, side: "bottom", desc: "Pin D7" },
        { name: "A", x: 166.5, y: 130.97, side: "bottom", desc: "Pin A" },
        { name: "K", x: 176, y: 130.97, side: "bottom", desc: "Pin K" }
      ],
      "wokwi-lcd2004": [
        { name: "VSS", x: 32, y: 174.44, side: "bottom", desc: "Pin VSS" },
        { name: "VDD", x: 41.5, y: 174.44, side: "bottom", desc: "Pin VDD" },
        { name: "V0", x: 51.5, y: 174.44, side: "bottom", desc: "Pin V0" },
        { name: "RS", x: 60.5, y: 174.44, side: "bottom", desc: "Pin RS" },
        { name: "RW", x: 70.5, y: 174.44, side: "bottom", desc: "Pin RW" },
        { name: "E", x: 80, y: 174.44, side: "bottom", desc: "Pin E" },
        { name: "D0", x: 89.5, y: 174.44, side: "bottom", desc: "Pin D0" },
        { name: "D1", x: 99.5, y: 174.44, side: "bottom", desc: "Pin D1" },
        { name: "D2", x: 109, y: 174.44, side: "bottom", desc: "Pin D2" },
        { name: "D3", x: 118.5, y: 174.44, side: "bottom", desc: "Pin D3" },
        { name: "D4", x: 128, y: 174.44, side: "bottom", desc: "Pin D4" },
        { name: "D5", x: 137.5, y: 174.44, side: "bottom", desc: "Pin D5" },
        { name: "D6", x: 147, y: 174.44, side: "bottom", desc: "Pin D6" },
        { name: "D7", x: 156.5, y: 174.44, side: "bottom", desc: "Pin D7" },
        { name: "A", x: 166.5, y: 174.44, side: "bottom", desc: "Pin A" },
        { name: "K", x: 176, y: 174.44, side: "bottom", desc: "Pin K" }
      ],
      "wokwi-ili9341": [
        { name: "VCC", x: 48.3, y: 287.2, side: "bottom", desc: "Pin VCC" },
        { name: "GND", x: 57.9, y: 287.2, side: "bottom", desc: "Pin GND" },
        { name: "CS", x: 67.5, y: 287.2, side: "bottom", desc: "Pin CS" },
        { name: "RST", x: 77.1, y: 287.2, side: "bottom", desc: "Pin RST" },
        { name: "D/C", x: 86.7, y: 287.2, side: "bottom", desc: "Pin D/C" },
        { name: "MOSI", x: 96.31, y: 287.2, side: "bottom", desc: "Pin MOSI" },
        { name: "SCK", x: 105.91, y: 287.2, side: "bottom", desc: "Pin SCK" },
        { name: "LED", x: 115.51, y: 287.2, side: "bottom", desc: "Pin LED" },
        { name: "MISO", x: 125.11, y: 287.2, side: "bottom", desc: "Pin MISO" }
      ],
      "wokwi-max7219-matrix": [
        { name: "VCC",   x: 36.0,  y: 6.0,   side: "top" },
        { name: "GND",   x: 50.0,  y: 6.0,   side: "top" },
        { name: "DIN",   x: 64.0,  y: 6.0,   side: "top" },
        { name: "CS",    x: 78.0,  y: 6.0,   side: "top" },
        { name: "CLK",   x: 92.0,  y: 6.0,   side: "top" }
      ],
      "wokwi-slide-switch": [
        { name: "1",     x: 12.3,  y: 32.0,  side: "bottom", desc: "Terminal 1" },
        { name: "2",     x: 21.9,  y: 32.0,  side: "bottom", desc: "Common Terminal 2" },
        { name: "3",     x: 31.5,  y: 32.0,  side: "bottom", desc: "Terminal 3" }
      ],
      "wokwi-dip-switch-8": [
        { name: "1a", x: 8.1, y: 51.3, side: "bottom", desc: "Pin 1a" },
        { name: "2a", x: 17.7, y: 51.3, side: "bottom", desc: "Pin 2a" },
        { name: "3a", x: 27.3, y: 51.3, side: "bottom", desc: "Pin 3a" },
        { name: "4a", x: 36.9, y: 51.3, side: "bottom", desc: "Pin 4a" },
        { name: "5a", x: 46.5, y: 51.3, side: "bottom", desc: "Pin 5a" },
        { name: "6a", x: 56.1, y: 51.3, side: "bottom", desc: "Pin 6a" },
        { name: "7a", x: 65.7, y: 51.3, side: "bottom", desc: "Pin 7a" },
        { name: "8a", x: 75.3, y: 51.3, side: "bottom", desc: "Pin 8a" },
        { name: "8b", x: 75.3, y: 3, side: "top", desc: "Pin 8b" },
        { name: "7b", x: 65.7, y: 3, side: "top", desc: "Pin 7b" },
        { name: "6b", x: 56.1, y: 3, side: "top", desc: "Pin 6b" },
        { name: "5b", x: 46.5, y: 3, side: "top", desc: "Pin 5b" },
        { name: "4b", x: 36.9, y: 3, side: "top", desc: "Pin 4b" },
        { name: "3b", x: 27.3, y: 3, side: "top", desc: "Pin 3b" },
        { name: "2b", x: 17.7, y: 3, side: "top", desc: "Pin 2b" },
        { name: "1b", x: 8.1, y: 3, side: "top", desc: "Pin 1b" }
      ],
      "wokwi-pushbutton": [
        { name: "1.l",   x: 2.0,   y: 13.0,  side: "left" },
        { name: "2.l",   x: 2.0,   y: 33.0,  side: "left" },
        { name: "1.r",   x: 66.0,  y: 13.0,  side: "right" },
        { name: "2.r",   x: 66.0,  y: 33.0,  side: "right" }
      ],
      "wokwi-pushbutton-6mm": [
        { name: "1.l",   x: 2.0,   y: 9.0,   side: "left" },
        { name: "2.l",   x: 2.0,   y: 25.0,  side: "left" },
        { name: "1.r",   x: 32.0,  y: 9.0,   side: "right" },
        { name: "2.r",   x: 32.0,  y: 25.0,  side: "right" }
      ],
      "wokwi-led": [
        { name: "A",     x: 23.0,  y: 48.0,  side: "bottom", desc: "Anode (+)" },
        { name: "C",     x: 13.0,  y: 48.0,  side: "bottom", desc: "Cathode (-)" }
      ],
      "wokwi-rgb-led": [
        { name: "R", x: 8.5, y: 44, side: "left", desc: "Pin R" },
        { name: "COM", x: 18, y: 54, side: "left", desc: "Pin COM" },
        { name: "G", x: 26.4, y: 44, side: "right", desc: "Pin G" },
        { name: "B", x: 35.7, y: 44, side: "right", desc: "Pin B" }
      ],
      "wokwi-neopixel": [
        { name: "VDD", x: 1, y: 3.5, side: "left", desc: "Pin VDD" },
        { name: "DOUT", x: 1, y: 14, side: "left", desc: "Pin DOUT" },
        { name: "VSS", x: 21, y: 14, side: "right", desc: "Pin VSS" },
        { name: "DIN", x: 21, y: 3.5, side: "right", desc: "Pin DIN" }
      ],
      "wokwi-neopixel-matrix": [
        { name: "GND", x: 86.3, y: 181.44, side: "bottom", desc: "Pin GND" },
        { name: "VCC", x: 95.9, y: 181.44, side: "bottom", desc: "Pin VCC" },
        { name: "DIN", x: 105.5, y: 181.44, side: "bottom", desc: "Pin DIN" },
        { name: "DOUT", x: 115.1, y: 181.44, side: "bottom", desc: "Pin DOUT" }
      ],
      "wokwi-led-ring": [
        { name: "GND", x: 56.41, y: 152.96, side: "bottom", desc: "Pin GND" },
        { name: "VCC", x: 66.01, y: 152.96, side: "bottom", desc: "Pin VCC" },
        { name: "DIN", x: 75.61, y: 152.96, side: "bottom", desc: "Pin DIN" },
        { name: "DOUT", x: 85.21, y: 152.96, side: "bottom", desc: "Pin DOUT" }
      ],
      "wokwi-led-bar-graph": [
        { name: "A1", x: 4.8, y: 4.8, side: "top", desc: "Pin A1" },
        { name: "A2", x: 4.8, y: 14.4, side: "left", desc: "Pin A2" },
        { name: "A3", x: 4.8, y: 24, side: "left", desc: "Pin A3" },
        { name: "A4", x: 4.8, y: 33.6, side: "left", desc: "Pin A4" },
        { name: "A5", x: 4.8, y: 43.21, side: "left", desc: "Pin A5" },
        { name: "A6", x: 4.8, y: 52.81, side: "left", desc: "Pin A6" },
        { name: "A7", x: 4.8, y: 62.41, side: "left", desc: "Pin A7" },
        { name: "A8", x: 4.8, y: 72.01, side: "left", desc: "Pin A8" },
        { name: "A9", x: 4.8, y: 81.61, side: "left", desc: "Pin A9" },
        { name: "A10", x: 4.8, y: 91.21, side: "left", desc: "Pin A10" },
        { name: "C1", x: 33.38, y: 4.8, side: "right", desc: "Pin C1" },
        { name: "C2", x: 33.38, y: 14.4, side: "right", desc: "Pin C2" },
        { name: "C3", x: 33.38, y: 24, side: "right", desc: "Pin C3" },
        { name: "C4", x: 33.38, y: 33.6, side: "right", desc: "Pin C4" },
        { name: "C5", x: 33.38, y: 43.21, side: "right", desc: "Pin C5" },
        { name: "C6", x: 33.38, y: 52.81, side: "right", desc: "Pin C6" },
        { name: "C7", x: 33.38, y: 62.41, side: "right", desc: "Pin C7" },
        { name: "C8", x: 33.38, y: 72.01, side: "right", desc: "Pin C8" },
        { name: "C9", x: 33.38, y: 81.61, side: "right", desc: "Pin C9" },
        { name: "C10", x: 33.38, y: 91.21, side: "right", desc: "Pin C10" }
      ],
      "wokwi-7segment": [
        { name: "COM.1", x: 23.72, y: 71.82, side: "bottom", desc: "Pin COM.1" },
        { name: "COM.2", x: 23.72, y: 3.78, side: "top", desc: "Pin COM.2" },
        { name: "A", x: 33.32, y: 3.78, side: "top", desc: "Pin A" },
        { name: "B", x: 42.92, y: 3.78, side: "top", desc: "Pin B" },
        { name: "C", x: 33.32, y: 71.82, side: "bottom", desc: "Pin C" },
        { name: "D", x: 14.12, y: 71.82, side: "bottom", desc: "Pin D" },
        { name: "E", x: 4.52, y: 71.82, side: "left", desc: "Pin E" },
        { name: "F", x: 14.12, y: 3.78, side: "top", desc: "Pin F" },
        { name: "G", x: 4.52, y: 3.78, side: "top", desc: "Pin G" },
        { name: "DP", x: 42.92, y: 71.82, side: "right", desc: "Pin DP" }
      ],
      "wokwi-buzzer": [
        { name: "1",     x: 29.0,  y: 85.0,  side: "bottom", desc: "Buzzer Negative (GND)" },
        { name: "2",     x: 39.0,  y: 85.0,  side: "bottom", desc: "Buzzer Positive (Signal)" }
      ],
      "wokwi-resistor": [
        { name: "1",     x: 2.0,   y: 10.0,  side: "left" },
        { name: "2",     x: 58.0,  y: 10.0,  side: "right" }
      ],
      "wokwi-ks2e-m-dc5": [
        { name: "COIL1", x: 6.0,   y: 36.0,  side: "bottom" },
        { name: "COM1",  x: 25.0,  y: 36.0,  side: "bottom" },
        { name: "NC1",   x: 44.0,  y: 36.0,  side: "bottom" },
        { name: "NO1",   x: 63.0,  y: 36.0,  side: "bottom" },
        { name: "COIL2", x: 6.0,   y: 4.0,   side: "top" },
        { name: "COM2",  x: 25.0,  y: 4.0,   side: "top" },
        { name: "NC2",   x: 44.0,  y: 4.0,   side: "top" },
        { name: "NO2",   x: 63.0,  y: 4.0,   side: "top" }
      ],
      "wokwi-microsd-card": [
        { name: "CD", x: 76.73, y: 9.37, side: "right", desc: "Pin CD" },
        { name: "DO", x: 76.73, y: 18.86, side: "right", desc: "Pin DO" },
        { name: "GND", x: 76.73, y: 28.46, side: "right", desc: "Pin GND" },
        { name: "SCK", x: 76.73, y: 38.18, side: "right", desc: "Pin SCK" },
        { name: "VCC", x: 76.73, y: 47.63, side: "right", desc: "Pin VCC" },
        { name: "DI", x: 76.73, y: 57.46, side: "right", desc: "Pin DI" },
        { name: "CS", x: 76.73, y: 66.91, side: "right", desc: "Pin CS" }
      ],
      "wokwi-dht22": [
        { name: "VCC", x: 15, y: 114.9, side: "bottom", desc: "Pin VCC" },
        { name: "SDA", x: 24.5, y: 114.9, side: "bottom", desc: "Pin SDA" },
        { name: "NC", x: 34.1, y: 114.9, side: "bottom", desc: "Pin NC" },
        { name: "GND", x: 43.8, y: 114.9, side: "bottom", desc: "Pin GND" }
      ],
      "wokwi-ntc-temperature-sensor": [
        { name: "GND", x: 135, y: 26.2, side: "right", desc: "Pin GND" },
        { name: "VCC", x: 135, y: 35.8, side: "right", desc: "Pin VCC" },
        { name: "OUT", x: 135, y: 45.5, side: "right", desc: "Pin OUT" }
      ],
      "wokwi-potentiometer": [
        { name: "GND", x: 29, y: 68.5, side: "bottom", desc: "Pin GND" },
        { name: "SIG", x: 39, y: 68.5, side: "bottom", desc: "Pin SIG" },
        { name: "VCC", x: 49, y: 68.5, side: "bottom", desc: "Pin VCC" }
      ],
      "wokwi-slide-potentiometer": [
        { name: "VCC", x: 1, y: 43, side: "left", desc: "Pin VCC" },
        { name: "SIG", x: 1, y: 63, side: "left", desc: "Pin SIG" },
        { name: "GND", x: 207, y: 43, side: "right", desc: "Pin GND" }
      ],
      "wokwi-servo": [
        { name: "GND", x: 0, y: 50, side: "left", desc: "Pin GND" },
        { name: "V+", x: 0, y: 59.5, side: "left", desc: "Pin V+" },
        { name: "PWM", x: 0, y: 69, side: "left", desc: "Pin PWM" }
      ],
      "wokwi-stepper-motor": [
        { name: "A-", x: 95.12, y: 235.49, side: "bottom", desc: "Pin A-" },
        { name: "A+", x: 104.72, y: 235.49, side: "bottom", desc: "Pin A+" },
        { name: "B+", x: 114.32, y: 235.49, side: "bottom", desc: "Pin B+" },
        { name: "B-", x: 123.93, y: 235.49, side: "bottom", desc: "Pin B-" }
      ],
      "wokwi-biaxial-stepper": [
        { name: "A1-", x: 45, y: 109.24, side: "left", desc: "Pin A1-" },
        { name: "A1+", x: 45, y: 118.84, side: "left", desc: "Pin A1+" },
        { name: "B1+", x: 45, y: 128.44, side: "left", desc: "Pin B1+" },
        { name: "B1-", x: 45, y: 138.05, side: "left", desc: "Pin B1-" },
        { name: "A2-", x: 45, y: 147.65, side: "left", desc: "Pin A2-" },
        { name: "A2+", x: 45, y: 157.25, side: "left", desc: "Pin A2+" },
        { name: "B2+", x: 45, y: 166.85, side: "left", desc: "Pin B2+" },
        { name: "B2-", x: 45, y: 176.45, side: "left", desc: "Pin B2-" }
      ],
      "wokwi-membrane-keypad": [
        { name: "R1", x: 100, y: 338, side: "bottom", desc: "Pin R1" },
        { name: "R2", x: 110, y: 338, side: "bottom", desc: "Pin R2" },
        { name: "R3", x: 119.5, y: 338, side: "bottom", desc: "Pin R3" },
        { name: "R4", x: 129, y: 338, side: "bottom", desc: "Pin R4" },
        { name: "C1", x: 138.5, y: 338, side: "bottom", desc: "Pin C1" },
        { name: "C2", x: 148, y: 338, side: "bottom", desc: "Pin C2" },
        { name: "C3", x: 157.75, y: 338, side: "bottom", desc: "Pin C3" },
        { name: "C4", x: 167.5, y: 338, side: "bottom", desc: "Pin C4" }
      ],
      "wokwi-ky-040": [
        { name: "CLK", x: 116, y: 7.9, side: "right", desc: "Pin CLK" },
        { name: "DT", x: 116, y: 17.4, side: "right", desc: "Pin DT" },
        { name: "SW", x: 116, y: 27, side: "right", desc: "Pin SW" },
        { name: "VCC", x: 116, y: 36.3, side: "right", desc: "Pin VCC" },
        { name: "GND", x: 116, y: 45.5, side: "right", desc: "Pin GND" }
      ],
      "wokwi-pir-motion-sensor": [
        { name: "VCC", x: 36.18, y: 92, side: "bottom", desc: "Pin VCC" },
        { name: "OUT", x: 45.92, y: 92, side: "bottom", desc: "Pin OUT" },
        { name: "GND", x: 55.64, y: 92, side: "bottom", desc: "Pin GND" }
      ],
      "wokwi-photoresistor-sensor": [
        { name: "VCC", x: 172, y: 16, side: "right", desc: "Pin VCC" },
        { name: "GND", x: 172, y: 26, side: "right", desc: "Pin GND" },
        { name: "DO", x: 172, y: 35.8, side: "right", desc: "Pin DO" },
        { name: "AO", x: 172, y: 45.5, side: "right", desc: "Pin AO" }
      ],
      "wokwi-flame-sensor": [
        { name: "VCC", x: 199, y: 14.6, side: "right", desc: "Pin VCC" },
        { name: "GND", x: 199, y: 24.3, side: "right", desc: "Pin GND" },
        { name: "DOUT", x: 199, y: 34, side: "right", desc: "Pin DOUT" },
        { name: "AOUT", x: 199, y: 43.7, side: "right", desc: "Pin AOUT" }
      ],
      "wokwi-gas-sensor": [
        { name: "AOUT", x: 137, y: 16.5, side: "right", desc: "Pin AOUT" },
        { name: "DOUT", x: 137, y: 26.4, side: "right", desc: "Pin DOUT" },
        { name: "GND", x: 137, y: 36.5, side: "right", desc: "Pin GND" },
        { name: "VCC", x: 137, y: 46.2, side: "right", desc: "Pin VCC" }
      ],
      "wokwi-heart-beat-sensor": [
        { name: "GND", x: 87, y: 17.8, side: "right", desc: "Pin GND" },
        { name: "VCC", x: 87, y: 27.5, side: "right", desc: "Pin VCC" },
        { name: "OUT", x: 87, y: 37.5, side: "right", desc: "Pin OUT" }
      ],
      "wokwi-big-sound-sensor": [
        { name: "AOUT", x: 0, y: 11, side: "left", desc: "Pin AOUT" },
        { name: "GND", x: 0, y: 20.5, side: "left", desc: "Pin GND" },
        { name: "VCC", x: 0, y: 30.5, side: "left", desc: "Pin VCC" },
        { name: "DOUT", x: 0, y: 40.5, side: "left", desc: "Pin DOUT" }
      ],
      "wokwi-small-sound-sensor": [
        { name: "AOUT", x: 0, y: 11, side: "left", desc: "Pin AOUT" },
        { name: "GND", x: 0, y: 20.5, side: "left", desc: "Pin GND" },
        { name: "VCC", x: 0, y: 30.5, side: "left", desc: "Pin VCC" },
        { name: "DOUT", x: 0, y: 40.5, side: "left", desc: "Pin DOUT" }
      ],
      "wokwi-mpu6050": [
        { name: "INT", x: 7.28, y: 5.78, side: "top", desc: "Pin INT" },
        { name: "AD0", x: 16.9, y: 5.78, side: "top", desc: "Pin AD0" },
        { name: "XCL", x: 26.4, y: 5.78, side: "top", desc: "Pin XCL" },
        { name: "XDA", x: 36, y: 5.78, side: "top", desc: "Pin XDA" },
        { name: "SDA", x: 45.6, y: 5.78, side: "top", desc: "Pin SDA" },
        { name: "SCL", x: 55.2, y: 5.78, side: "top", desc: "Pin SCL" },
        { name: "GND", x: 64.8, y: 5.78, side: "top", desc: "Pin GND" },
        { name: "VCC", x: 74.4, y: 5.78, side: "top", desc: "Pin VCC" }
      ],
      "wokwi-hx711": [
        { name: "VCC", x: 7, y: 55, side: "left", desc: "Pin VCC" },
        { name: "DT", x: 7, y: 36.3, side: "left", desc: "Pin DT" },
        { name: "SCK", x: 7, y: 46.2, side: "left", desc: "Pin SCK" },
        { name: "GND", x: 7, y: 26.5, side: "left", desc: "Pin GND" }
      ],
      "wokwi-ir-receiver": [
        { name: "GND", x: 20.98, y: 87.75, side: "bottom", desc: "Pin GND" },
        { name: "VCC", x: 30.58, y: 87.75, side: "bottom", desc: "Pin VCC" },
        { name: "DAT", x: 40.18, y: 87.75, side: "bottom", desc: "Pin DAT" }
      ],
      "wokwi-ir-remote": [

      ],
      "wokwi-analog-joystick": [
        { name: "VCC", x: 33, y: 115.8, side: "bottom", desc: "Pin VCC" },
        { name: "VERT", x: 42.6, y: 115.8, side: "bottom", desc: "Pin VERT" },
        { name: "HORZ", x: 52.2, y: 115.8, side: "bottom", desc: "Pin HORZ" },
        { name: "SEL", x: 61.8, y: 115.8, side: "bottom", desc: "Pin SEL" },
        { name: "GND", x: 71.4, y: 115.8, side: "bottom", desc: "Pin GND" }
      ],
      "wokwi-rotary-dialer": [
        { name: "GND", x: 122, y: 286, side: "bottom", desc: "Pin GND" },
        { name: "DIAL", x: 131.6, y: 286, side: "bottom", desc: "Pin DIAL" },
        { name: "PULSE", x: 141.2, y: 286, side: "bottom", desc: "Pin PULSE" }
      ],
      "simide-lm2596-buck": [
        { name: "VIN_PLUS", x: 11.0,  y: 11.0,  side: "left",   desc: "IN+ DC Input (+4.5V..40V)" },
        { name: "VIN_GND",  x: 11.0,  y: 91.0,  side: "left",   desc: "IN- DC Input Ground (0V)" },
        { name: "VOUT_5V",  x: 199.0, y: 11.0,  side: "right",  desc: "OUT+ Regulated DC Output (+5.0V / +3.3V)" },
        { name: "VOUT_GND", x: 199.0, y: 91.0,  side: "right",  desc: "OUT- Regulated Ground Output (0V)" }
      ],
      "simide-lr7843-mosfet": [
        { name: "V_PLUS",   x: 24.0,  y: 20.5,  side: "left",   desc: "Blue Terminal Top Screw: V+ (+12VDC Power Supply Input & Load +)" },
        { name: "LOAD",     x: 24.0,  y: 52.5,  side: "left",   desc: "Blue Terminal Middle Screw: LOAD (Switched Low-Side Drain Output)" },
        { name: "GND_OUT",  x: 24.0,  y: 84.5,  side: "left",   desc: "Blue Terminal Bottom Screw: GND (- 0V Power Ground)" },
        { name: "PWM",      x: 187.5, y: 45.5,  side: "right",  desc: "Green Terminal Top Screw: PWM Trigger Input (Active HIGH)" },
        { name: "GND_IN",   x: 187.5, y: 64.5,  side: "right",  desc: "Green Terminal Bottom Screw: Control GND Return (0V)" }
      ],
      "simide-logic-level-shifter-4ch": [
        { name: "HV_TX",    x: 18.0,  y: 12.0,  side: "top",    desc: "HV1 Channel 1 High Side (5V TX2)" },
        { name: "HV_RX",    x: 47.0,  y: 12.0,  side: "top",    desc: "HV2 Channel 2 High Side (5V RX2)" },
        { name: "HV_5V",    x: 76.0,  y: 12.0,  side: "top",    desc: "HV High Voltage Reference (+5.0V)" },
        { name: "GND",      x: 104.0, y: 12.0,  side: "top",    desc: "GND High-Side Common Ground (0V)" },
        { name: "HV3",      x: 133.0, y: 12.0,  side: "top",    desc: "HV3 Channel 3 High Side (5V)" },
        { name: "HV4",      x: 162.0, y: 12.0,  side: "top",    desc: "HV4 Channel 4 High Side (5V)" },
        { name: "LV_DI",    x: 18.0,  y: 132.0, side: "bottom", desc: "LV1 Channel 1 Low Side (3.3V -> DI)" },
        { name: "LV_RO",    x: 47.0,  y: 132.0, side: "bottom", desc: "LV2 Channel 2 Low Side (3.3V <- RO)" },
        { name: "LV_3V3",   x: 76.0,  y: 132.0, side: "bottom", desc: "LV Low Voltage Reference (+3.3V)" },
        { name: "GND_LV",   x: 104.0, y: 132.0, side: "bottom", desc: "GND Low-Side Common Ground (0V)" },
        { name: "LV3",      x: 133.0, y: 132.0, side: "bottom", desc: "LV3 Channel 3 Low Side (3.3V)" },
        { name: "LV4",      x: 162.0, y: 132.0, side: "bottom", desc: "LV4 Channel 4 Low Side (3.3V)" }
      ],
      "simide-ttl-to-rs485": [
        { name: "VCC",      x: 6.0,   y: 21.0,  side: "left",   desc: "VCC Supply (+3.3V..+5.0V)" },
        { name: "DI_IN",    x: 6.0,   y: 36.0,  side: "left",   desc: "TXD / DI TTL Transmit Input" },
        { name: "RO_OUT",   x: 6.0,   y: 51.0,  side: "left",   desc: "RXD / RO TTL Receive Output" },
        { name: "GND_TTL",  x: 6.0,   y: 66.0,  side: "left",   desc: "GND TTL Signal Ground (0V)" },
        { name: "BUS_A",    x: 228.0, y: 19.0,  side: "right",  desc: "A+ RS485 Differential Bus (+)" },
        { name: "BUS_B",    x: 228.0, y: 46.0,  side: "right",  desc: "B- RS485 Differential Bus (-)" },
        { name: "GND",      x: 228.0, y: 73.0,  side: "right",  desc: "接地 / GND RS485 Bus Ground (0V)" }
      ],
      "wokwi-tilt-switch": [
        { name: "GND", x: 88, y: 18, side: "right", desc: "Pin GND" },
        { name: "VCC", x: 88, y: 27.8, side: "right", desc: "Pin VCC" },
        { name: "OUT", x: 88, y: 37.5, side: "right", desc: "Pin OUT" }
      ]
    };
    window.WOKWI_NATIVE_PIN_INFO = WOKWI_NATIVE_PIN_INFO;

    export const WOKWI_PIN_NAME_ALIASES = {
      "simide-aj-sr04m": {
        "5V": "VCC", "V+": "VCC",
        "RX": "TRIG", "TRIG1": "TRIG", "TRIG2": "TRIG",
        "TX": "ECHO", "ECHO1": "ECHO", "ECHO2": "ECHO",
        "0V": "GND"
      },
      "simide-lr7843-mosfet": {
        "V+":       "V_PLUS",
        "+":        "V_PLUS",
        "VIN+":     "V_PLUS",
        "LOAD-":    "LOAD",
        "OUT":      "LOAD",
        "DRAIN":    "LOAD",
        "-":        "GND_OUT",
        "GND_PWR":  "GND_OUT",
        "IN":       "PWM",
        "TRIG":     "PWM",
        "SIG":      "PWM",
        "GND":      "GND_IN",
        "GND_CTRL": "GND_IN"
      },
      "simide-lm2596-buck": {
        "VOUT_3V3": "VOUT_5V",
        "IN+":      "VIN_PLUS",
        "VIN+":     "VIN_PLUS",
        "VIN":      "VIN_PLUS",
        "IN-":      "VIN_GND",
        "VIN-":     "VIN_GND",
        "GND_IN":   "VIN_GND",
        "OUT+":     "VOUT_5V",
        "VOUT+":    "VOUT_5V",
        "VOUT":     "VOUT_5V",
        "5V":       "VOUT_5V",
        "OUT-":     "VOUT_GND",
        "VOUT-":    "VOUT_GND",
        "GND_OUT":  "VOUT_GND",
        "GND":      "VOUT_GND"
      },
      "simide-logic-level-shifter-4ch": {
        "HV1":      "HV_TX",
        "HV2":      "HV_RX",
        "HV":       "HV_5V",
        "5V":       "HV_5V",
        "LV1":      "LV_DI",
        "LV2":      "LV_RO",
        "LV":       "LV_3V3",
        "3V3":      "LV_3V3",
        "3.3V":     "LV_3V3",
        "GND.1":    "GND",
        "GND.2":    "GND_LV"
      },
      "simide-ttl-to-rs485": {
        "TXD":      "DI_IN",
        "DI":       "DI_IN",
        "TX":       "DI_IN",
        "RXD":      "RO_OUT",
        "RO":       "RO_OUT",
        "RX":       "RO_OUT",
        "A+":       "BUS_A",
        "A":        "BUS_A",
        "B-":       "BUS_B",
        "B":        "BUS_B",
        "GND.1":    "GND_TTL",
        "GND.2":    "GND"
      },
      "wokwi-arduino-mega": {
        "GND":    "GND.1",
        "GND_T":  "GND.1",
        "GND_B":  "GND.2",
        "GND_L":  "GND.3",
        "GND_R":  "GND.4",
        "GND2":   "GND.4",
        "GND_IN": "GND.2",
        "5V_B":   "5V",
        "5V_R":   "5V.1",
        "VIN_5V": "VIN",
        "3V3":    "3.3V"
      },
      "wokwi-esp32-c3-supermini": {
        "RX4":    "4",
        "IO4":    "4",
        "GPIO4":  "4",
        "A4":     "4",
        "SCK":    "4",
        "DE4":    "4",
        "RX_A":   "4",
        "TX3":    "3",
        "IO3":    "3",
        "GPIO3":  "3",
        "A3":     "3",
        "TX_B":   "3",
        "RX":     "20",
        "RX0":    "20",
        "U0RXD":  "20",
        "IO20":   "20",
        "GPIO20": "20",
        "RX16":   "20",
        "TX":     "21",
        "TX0":    "21",
        "U0TXD":  "21",
        "IO21":   "21",
        "GPIO21": "21",
        "TX17":   "21",
        "SDA":    "8",
        "IO8":    "8",
        "GPIO8":  "8",
        "SCL":    "9",
        "IO9":    "9",
        "GPIO9":  "9",
        "MISO":   "5",
        "IO5":    "5",
        "A5":     "5",
        "MOSI":   "6",
        "IO6":    "6",
        "SS":     "7",
        "CS":     "7",
        "IO7":    "7",
        "IO10":   "10",
        "IO2":    "2",
        "A2":     "2",
        "IO1":    "1",
        "A1":     "1",
        "IO0":    "0",
        "A0":     "0",
        "3.3V":   "3V3",
        "VCC":    "5V",
        "VIN":    "5V",
        "G":      "GND"
      },
      "wokwi-arduino-uno": {
        "GND":    "GND.1",
        "GND2":   "GND.2",
        "3V3":    "3.3V"
      },
      "wokwi-esp32-devkit-v1": {
        "GND":    "GND.1",
        "5V":     "VIN",
        "RX4":    "RX2",
        "TX3":    "TX2",
        "RX16":   "RX2",
        "TX17":   "TX2",
        "DE4":    "D4",
        "A0":     "VP"
      },
      "wokwi-ssd1306": {
        "SDA":    "DATA",
        "SCL":    "CLK",
        "VCC":    "VIN",
        "5V":     "VIN"
      },
      "wokwi-ds1307": {
        "VCC":    "5V",
        "5V":     "5V"
      },
      "wokwi-slide-switch": {
        "L":      "1",
        "NO":     "1",
        "VCC":    "1",
        "COM":    "2",
        "C":      "2",
        "OUT":    "2",
        "R":      "3",
        "NC":     "3",
        "GND":    "3"
      },
      "wokwi-pushbutton": {
        "1":      "1.l",
        "A":      "1.l",
        "IN":     "1.l",
        "2":      "2.r",
        "B":      "2.r",
        "OUT":    "2.r",
        "GND":    "2.r"
      },
      "wokwi-pushbutton-6mm": {
        "1":      "1.l",
        "A":      "1.l",
        "IN":     "1.l",
        "2":      "2.r",
        "B":      "2.r",
        "OUT":    "2.r",
        "GND":    "2.r"
      },
      "wokwi-led": {
        "ANODE":   "A",
        "+":       "A",
        "VCC":     "A",
        "CATHODE": "C",
        "K":       "C",
        "-":       "C",
        "GND":     "C"
      },
      "wokwi-buzzer": {
        "GND":    "1",
        "-":      "1",
        "VCC":    "2",
        "SIG":    "2",
        "+":      "2"
      },
      "wokwi-resistor": {
        "A":      "1",
        "L":      "1",
        "IN":     "1",
        "PIN1":   "1",
        "B":      "2",
        "R":      "2",
        "OUT":    "2",
        "PIN2":   "2"
      }
    };
    window.WOKWI_PIN_NAME_ALIASES = WOKWI_PIN_NAME_ALIASES;

    export const _liveWokwiSpecCache = {};
    window._liveWokwiSpecCache = _liveWokwiSpecCache;

    export function _inferWokwiPinSide(px, py, w, h) {
      const dTop = py;
      const dBot = Math.max(0, h - py);
      const dLeft = px;
      const dRight = Math.max(0, w - px);
      const m = Math.min(dTop, dBot, dLeft, dRight);
      if (m === dTop) return "top";
      if (m === dBot) return "bottom";
      if (m === dLeft) return "left";
      return "right";
    }

    export function _rotateSideStep(side, rot) {
      const order = ["top", "right", "bottom", "left"];
      const idx = order.indexOf(side || "top");
      if (idx === -1) return side || "top";
      const steps = Math.round((((rot % 360) + 360) % 360) / 90) % 4;
      return order[(idx + steps) % 4];
    }

    export function getDirectWokwiTagForPart(part) {
      if (!part) return null;
      const pid = String(part.id || "");
      const t = String(part.type || "").toLowerCase();
      // Route actual hardware modules (AJ-SR04M, LM2596, 4-Ch Level Shifter, RS485) to their 1:1 lossless vector SVGs
      if (t === "simide-aj-sr04m" || part.attrs?.sensorModel === "AJ-SR04M" || ((pid === "us1" || pid === "us2") && part.attrs?.sensorModel !== "HC-SR04" && t !== "wokwi-hc-sr04")) return "simide-aj-sr04m";
      if (pid === "buck_5v" || pid === "buck_3v3" || pid.startsWith("buck_") || t === "part-dcdc-stepdown" || t === "part-dc-dc-stepdown" || t === "simide-lm2596-buck" || t === "part-lm2596-buck") return "simide-lm2596-buck";
      if (pid === "mosfet_fan" || t === "part-lr7843-mosfet" || t === "simide-lr7843-mosfet") return "simide-lr7843-mosfet";
      if (pid === "level_shifter" || t === "part-logic-level-shifter" || t === "simide-logic-level-shifter-4ch") return "simide-logic-level-shifter-4ch";
      if (pid === "rs485_mod" || t === "part-rs485-transceiver" || t === "part-rs485-max485" || t === "simide-ttl-to-rs485") return "simide-ttl-to-rs485";
      if (t === "simide-relay-module" || t.startsWith("part-")) return null;
      if (pid === "us1" || pid === "us2" || t.includes("hc-sr04")) return "wokwi-hc-sr04";
      if (pid === "rtc1" || t.includes("ds1307") || t.includes("ds3231")) return "wokwi-ds1307";
      if (pid === "oled1" || t.includes("ssd1306")) return "wokwi-ssd1306";
      // ESP32-C3 SuperMini in groundtank (mega1) or any esp32-c3 board
      if (t.includes("esp32-c3") || t.includes("supermini") || (pid === "esp_bridge" && !t.includes("devkit-v1"))) {
        return "wokwi-esp32-c3-supermini";
      }
      if (pid === "esp_bridge" || t.includes("esp32")) return "wokwi-esp32-devkit-v1";
      if (t.includes("arduino-mega") || (pid === "mcu1" && !t.includes("uno") && !t.includes("nano") && !t.includes("pico") && !t.includes("esp32"))) return "wokwi-arduino-mega";
      if (t.includes("arduino-uno") || t.includes("nucleo-c031") || t.includes("leonardo")) return "wokwi-arduino-uno";
      if (t.includes("nano-rp2040")) return "wokwi-nano-rp2040-connect";
      if (t.includes("arduino-nano") || t.includes("nucleo-l031") || t.includes("bluepill") || t.includes("stm32")) return "wokwi-arduino-nano";
      if (t.includes("pico")) return "wokwi-pi-pico";
      if (t.includes("attiny")) return "wokwi-attiny85";
      if (t.includes("franzininho")) return "wokwi-franzininho";
      if (t.includes("ili9341")) return "wokwi-ili9341";
      if (t.includes("max7219")) return "wokwi-max7219-matrix";
      if (t.includes("lcd2004")) return "wokwi-lcd2004";
      if (t.includes("lcd1602")) return "wokwi-lcd1602";
      if (t.includes("slide-switch")) return "wokwi-slide-switch";
      if (t.includes("dip-switch")) return "wokwi-dip-switch-8";
      if (t.includes("pushbutton-6mm")) return "wokwi-pushbutton-6mm";
      if (t.includes("pushbutton")) return "wokwi-pushbutton";
      if (t.includes("neopixel-matrix")) return "wokwi-neopixel-matrix";
      if (t.includes("neopixel")) return "wokwi-neopixel";
      if (t.includes("led-ring")) return "wokwi-led-ring";
      if (t.includes("led-bar-graph")) return "wokwi-led-bar-graph";
      if (t.includes("tm1637")) return "wokwi-tm1637-7segment";
      if (t.includes("7segment")) return "wokwi-7segment";
      if (t.includes("rgb-led")) return "wokwi-rgb-led";
      if (t.includes("led")) return "wokwi-led";
      if (t.includes("buzzer")) return "wokwi-buzzer";
      if (t.includes("resistor") && !t.includes("photo")) return "wokwi-resistor";
      if (t.includes("ks2e-m-dc5")) return "wokwi-ks2e-m-dc5";
      if (t.startsWith("simide-")) {
        const cand = "wokwi-" + t.slice(7);
        if (WOKWI_NATIVE_PIN_INFO[cand] || (typeof customElements !== "undefined" && customElements.get(cand))) return cand;
      }
      if (t.startsWith("wokwi-") && (WOKWI_NATIVE_PIN_INFO[t] || (typeof customElements !== "undefined" && customElements.get(t)))) {
        return t;
      }
      return null;
    }
    window.getDirectWokwiTagForPart = getDirectWokwiTagForPart;

    export function probeLiveWokwiElementSpec(wokwiTag) {
      if (!wokwiTag) return null;
      const fallbackSz = WOKWI_DIRECT_NATURAL_SIZES[wokwiTag] || { w: 120, h: 90 };
      // SSOT Guard: Always prioritize canonical local WOKWI_NATIVE_PIN_INFO over any external/CDN customElement pinInfo
      if (WOKWI_NATIVE_PIN_INFO[wokwiTag]) {
        return { w: fallbackSz.w, h: fallbackSz.h, pins: WOKWI_NATIVE_PIN_INFO[wokwiTag] };
      }
      if (_liveWokwiSpecCache[wokwiTag]) return _liveWokwiSpecCache[wokwiTag];
      try {
        if (typeof document !== "undefined" && typeof customElements !== "undefined" && customElements.get(wokwiTag)) {
          const tempEl = document.createElement(wokwiTag);
          const rawPins = Array.isArray(tempEl.pinInfo) ? tempEl.pinInfo : null;
          if (rawPins && rawPins.length > 0) {
            const w = fallbackSz.w;
            const h = fallbackSz.h;
            const pins = rawPins.map(p => ({
              name: String(p.name),
              x: Number(p.x) || 0,
              y: Number(p.y) || 0,
              side: _inferWokwiPinSide(Number(p.x) || 0, Number(p.y) || 0, w, h),
              desc: p.description || `Pin ${p.name}`
            }));
            _liveWokwiSpecCache[wokwiTag] = { w, h, pins };
            return _liveWokwiSpecCache[wokwiTag];
          }
        }
      } catch (e) {}
      if (WOKWI_NATIVE_PIN_INFO[wokwiTag]) {
        return { w: fallbackSz.w, h: fallbackSz.h, pins: WOKWI_NATIVE_PIN_INFO[wokwiTag] };
      }
      return null;
    }
    window.probeLiveWokwiElementSpec = probeLiveWokwiElementSpec;

    export function resolveWokwiPinFromPinInfo(partOrTag, pinName, pinsList) {
      const tag = typeof partOrTag === "string" ? partOrTag : getDirectWokwiTagForPart(partOrTag);
      const spec = tag ? probeLiveWokwiElementSpec(tag) : null;
      const list = pinsList || (spec ? spec.pins : []);
      if (!list || !list.length) return null;
      const raw = String(pinName || "").trim();
      // 1. Exact match
      let found = list.find(p => p.name === raw);
      if (found) return found;
      // 2. Alias map match
      const aliases = (tag && WOKWI_PIN_NAME_ALIASES[tag]) || {};
      if (aliases[raw]) {
        found = list.find(p => p.name === aliases[raw]);
        if (found) return found;
      }
      // 3. Case-insensitive match
      const upper = raw.toUpperCase();
      found = list.find(p => p.name.toUpperCase() === upper);
      if (found) return found;
      // 4. Base name before dot (e.g. GND -> GND.1, 5V -> 5V.1, 1 -> 1.l)
      found = list.find(p => p.name.split(".")[0].toUpperCase() === upper.split(".")[0]);
      if (found) return found;
      // 5. Numeric / D-prefix match (e.g. D2 <-> 2)
      if (/^D?\d+$/.test(upper)) {
        const num = upper.replace(/^D/, "");
        found = list.find(p => p.name === num || p.name === "D" + num);
        if (found) return found;
      }
      return null;
    }
    window.resolveWokwiPinFromPinInfo = resolveWokwiPinFromPinInfo;

    export const UNIVERSAL_PIN_FALLBACK_ALIASES = {
      "RX4":    ["4", "D4", "GPIO4", "RX", "RXD"],
      "TX3":    ["3", "D3", "GPIO3", "TX", "TXD"],
      "IO4":    ["4", "RX4"],
      "IO3":    ["3", "TX3"],
      "GPIO4":  ["4", "RX4"],
      "GPIO3":  ["3", "TX3"],
      "VIN_5V": ["VIN", "5V", "5V.1", "VCC"],
      "5V_B":   ["5V", "5V.1", "5V.2", "VCC", "VIN"],
      "5V_R":   ["5V.1", "5V", "5V.2", "VCC"],
      "GND_IN": ["GND.1", "GND", "GND.2", "GND2"],
      "GND_L":  ["GND.2", "GND", "GND.1", "GND2"],
      "GND_B":  ["GND.3", "GND", "GND.2", "GND2"],
      "GND_R":  ["GND.4", "GND2", "GND", "GND.3"],
      "IN":     ["1", "1.l", "A", "SIG", "DI", "DIN"],
      "OUT":    ["2", "1.r", "2.r", "B", "SIG", "DO", "DOUT"]
    };

    export function resolveCanonicalPinForPart(part, rawPinName, pinsList) {
      const list = Array.isArray(pinsList) ? pinsList : (part && Array.isArray(part.pins) ? part.pins : []);
      if (!list.length || !rawPinName) return null;
      const raw = String(rawPinName).trim();
      let found = list.find(p => String(p.name) === raw);
      if (found) return found;
      found = resolveWokwiPinFromPinInfo(part, raw, list);
      if (found) return found;
      const candidates = UNIVERSAL_PIN_FALLBACK_ALIASES[raw] || UNIVERSAL_PIN_FALLBACK_ALIASES[raw.toUpperCase()] || [];
      for (const cand of candidates) {
        found = list.find(p => String(p.name) === cand || String(p.name).toUpperCase() === cand.toUpperCase());
        if (found) return found;
      }
      const up = raw.toUpperCase();
      found = list.find(p => String(p.name).toUpperCase() === up);
      if (found) return found;
      return null;
    }
    window.resolveCanonicalPinForPart = resolveCanonicalPinForPart;

    export function isWokwiDirectPart(part) {
      if (typeof isActualPartPinMode === "function" && !isActualPartPinMode()) {
        return false;
      }
      if (simState && simState.pinPlacementMode === "bbox") {
        return false;
      }
      const tag = getDirectWokwiTagForPart(part);
      return Boolean(tag && probeLiveWokwiElementSpec(tag));
    }
    window.isWokwiDirectPart = isWokwiDirectPart;

    export function getWokwiDirectEffectiveLayout(part) {
      const tag = getDirectWokwiTagForPart(part);
      const spec = probeLiveWokwiElementSpec(tag);
      if (!spec) return null;
      const w0 = spec.w;
      const h0 = spec.h;
      let rot = ((Number(part.rotate ?? part.attrs?.rotate) || 0) % 360 + 360) % 360;
      if (rot === 0 && part.w && part.h && part.w < part.h && w0 > h0) {
        rot = 270;
        part.rotate = 270;
        part.attrs = part.attrs || {};
        part.attrs.rotate = "270";
      }
      const isRot90 = (rot === 90 || rot === 270);
      const w = isRot90 ? h0 : w0;
      const h = isRot90 ? w0 : h0;

      const transformedPins = spec.pins.map(p => {
        let rx = p.x;
        let ry = p.y;
        if (rot === 90) {
          rx = h0 - p.y;
          ry = p.x;
        } else if (rot === 180) {
          rx = w0 - p.x;
          ry = h0 - p.y;
        } else if (rot === 270) {
          rx = p.y;
          ry = w0 - p.x;
        }
        const side = _rotateSideStep(p.side || _inferWokwiPinSide(p.x, p.y, w0, h0), rot);
        const offset = (side === "top" || side === "bottom") ? Math.round(rx * 10) / 10 : Math.round(ry * 10) / 10;
        let pinName = p.name;
        if (tag === "simide-lm2596-buck" && p.name === "VOUT_5V") {
          const hasVout3v3 = part.id === "buck_3v3" || (part.pins || []).some(hp => hp.name === "VOUT_3V3");
          const hasVoutPlus = (part.pins || []).some(hp => hp.name === "VOUT+");
          if (hasVout3v3) {
            pinName = "VOUT_3V3";
          } else if (hasVoutPlus) {
            pinName = "VOUT+";
          }
        }
        return {
          name: pinName,
          x: Math.round(rx * 10) / 10,
          y: Math.round(ry * 10) / 10,
          origX: p.x,
          origY: p.y,
          side,
          offset,
          desc: p.desc || `Pin ${p.name}`,
          isExactXY: true
        };
      });

      return {
        w,
        h,
        w0,
        h0,
        rot,
        isRot90,
        isWokwiDirect: true,
        wokwiTag: tag,
        pins: transformedPins
      };
    }
    window.getWokwiDirectEffectiveLayout = getWokwiDirectEffectiveLayout;

    export function getBoardProportionalSpec(boardType) {
      const t = String(boardType || "").toLowerCase();
      if (t.includes("mega")) return { w: 456, h: 226 };
      if (t.includes("arduino-uno") || t.includes("nucleo-c031") || t.includes("leonardo")) return { w: 306, h: 226 };
      if (t.includes("arduino-nano") || t.includes("nucleo-l031") || t.includes("bluepill") || t.includes("attiny")) return { w: 212, h: 100 };
      if (t.includes("pico")) return { w: 236, h: 104 };
      if (t.includes("esp32-c3") || t.includes("supermini")) return { w: 108, h: 141 };
      if (t.includes("xiao-esp32") || t.includes("esp32-h2")) return { w: 194, h: 126 };
      if (t.includes("esp32-s3")) return { w: 308, h: 126 };
      if (t.includes("esp32-s2")) return { w: 260, h: 126 };
      if (t.includes("esp32-c6")) return { w: 254, h: 126 };
      if (t.includes("esp32")) return { w: 252, h: 126 };
      return { w: 252, h: 126 };
    }
    window.getBoardProportionalSpec = getBoardProportionalSpec;

    export function buildFullMcuPins(boardType, w, h) {
      const pins = [];
      const t = String(boardType || "").toLowerCase();
      if (t.includes("mega")) {
        const topNames = ["5V", "GND", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37"];
        topNames.forEach((n, i) => {
          pins.push({ name: n, side: "top", offset: Math.round(68 + i * ((w - 116) / (topNames.length - 1))), desc: `Mega Pin ${n}` });
        });
        const rightNames = ["38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "50", "51", "52", "53", "GND2"];
        rightNames.forEach((n, i) => {
          pins.push({ name: n, side: "right", offset: Math.round(22 + i * ((h - 44) / (rightNames.length - 1))), desc: `Mega Pin ${n}` });
        });
        const leftNames = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "3.3V", "VIN"];
        leftNames.forEach((n, i) => {
          pins.push({ name: n, side: "left", offset: Math.round(22 + i * ((h - 44) / (leftNames.length - 1))), desc: `Mega Pin ${n}` });
        });
        const botNames = ["16", "17", "18", "19", "20", "21", "A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13", "A14", "A15"];
        botNames.forEach((n, i) => {
          pins.push({ name: n, side: "bottom", offset: Math.round(68 + i * ((w - 116) / (botNames.length - 1))), desc: `Mega Pin ${n}` });
        });
        return pins;
      }
      if (t.includes("esp32-c3") || t.includes("supermini")) {
        const leftNames = ["5", "6", "7", "8", "9", "10", "20", "21"];
        const rightNames = ["5V", "GND", "3V3", "4", "3", "2", "1", "0"];
        const yOffsets = [16, 31, 46, 61, 77, 92, 107, 122];
        leftNames.forEach((n, i) => pins.push({ name: n, side: "left", offset: yOffsets[i], desc: `ESP32-C3 SuperMini GPIO${n}` }));
        rightNames.forEach((n, i) => pins.push({ name: n, side: "right", offset: yOffsets[i], desc: `ESP32-C3 SuperMini ${n}` }));
        return pins;
      }
      if (t.includes("xiao-esp32") || t.includes("esp32-h2")) {
        const topNames = ["3V3", "5V", "GND", "RX4", "TX3", "D2", "D4", "D5", "D6", "D7", "D8"];
        topNames.forEach((n, i) => pins.push({ name: n, side: "top", offset: Math.round(18 + i * ((w - 42) / (topNames.length - 1))), desc: `ESP32 ${n}` }));
        const botNames = ["D9", "D10", "D18", "D19", "D20", "D21", "A0", "A1", "A2", "A3", "EN"];
        botNames.forEach((n, i) => pins.push({ name: n, side: "bottom", offset: Math.round(18 + i * ((w - 42) / (botNames.length - 1))), desc: `ESP32 ${n}` }));
        return pins;
      }
      if (t.includes("esp32")) {
        const topNames = ["3V3", "5V", "GND", "RX4", "TX3", "RX16", "TX17", "DE4", "D2", "D4", "D5", "D6"];
        topNames.forEach((n, i) => pins.push({ name: n, side: "top", offset: Math.round(18 + i * ((w - 42) / (topNames.length - 1))), desc: `ESP32 ${n}` }));
        const botNames = ["D12", "D13", "D14", "D15", "D18", "D19", "D21", "D22", "D23", "D25", "D26", "D27", "D32", "D33", "A0"];
        botNames.forEach((n, i) => pins.push({ name: n, side: "bottom", offset: Math.round(18 + i * ((w - 42) / (botNames.length - 1))), desc: `ESP32 ${n}` }));
        return pins;
      }
      const topNames = ["5V", "3V3", "GND", "0", "1", "2", "3", "4", "5", "6", "7"];
      topNames.forEach((n, i) => pins.push({ name: n, side: "top", offset: Math.round(52 + i * ((w - 86) / (topNames.length - 1))), desc: `Pin ${n}` }));
      const botNames = ["8", "9", "10", "11", "12", "13", "A0", "A1", "A2", "A3", "A4", "A5"];
      botNames.forEach((n, i) => pins.push({ name: n, side: "bottom", offset: Math.round(52 + i * ((w - 86) / (botNames.length - 1))), desc: `Pin ${n}` }));
      return pins;
    }

    // ========================================================================
    // STANDARD IEC 60617 / EPLAN SCHEMATIC PIN & SYMBOL LAYOUT ENGINE
    // Separates Schematic Mode pin positions (uniform left/right/top/bottom
    // stubs on symbol boundary) & part positions (schemLeft/schemTop) from
    // Physical Wiring Mode!
    // ========================================================================
    export function getPartModeLeft(part, forceMode = null) {
      if (!part) return 0;
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchem && Number.isFinite(Number(part.schemLeft))) {
        return Number(part.schemLeft);
      }
      return Number(part.left) || 0;
    }
    window.getPartModeLeft = getPartModeLeft;

    export function getPartModeTop(part, forceMode = null) {
      if (!part) return 0;
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchem && Number.isFinite(Number(part.schemTop))) {
        return Number(part.schemTop);
      }
      return Number(part.top) || 0;
    }
    window.getPartModeTop = getPartModeTop;

    export function setPartModeCoords(part, leftVal, topVal, forceMode = null) {
      if (!part) return;
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchem) {
        part.schemLeft = Math.round(Number(leftVal) || 0);
        part.schemTop = Math.round(Number(topVal) || 0);
        part.attrs = part.attrs || {};
        part.attrs.schemLeft = String(part.schemLeft);
        part.attrs.schemTop = String(part.schemTop);
      } else {
        part.left = Math.round(Number(leftVal) || 0);
        part.top = Math.round(Number(topVal) || 0);
      }
    }
    window.setPartModeCoords = setPartModeCoords;

    export const DEFAULT_EPLAN_SCHEM_COORDS = {
      "pwr_adapter":    { left: 30,   top: 24  },
      "buck_5v":        { left: 450,  top: 24  },
      "tb_pwr_dist":    { left: 880,  top: 24  },
      "rtc1":           { left: 1340, top: 24  },
      "oled1":          { left: 1700, top: 24  },
      "us1":            { left: 30,   top: 210 },
      "us2":            { left: 30,   top: 370 },
      "sw_flow_a":      { left: 30,   top: 530 },
      "sw_flow_b":      { left: 30,   top: 640 },
      "sw_flow_c":      { left: 30,   top: 750 },
      "sw_toren_radar": { left: 30,   top: 860 },
      "sw_press":       { left: 30,   top: 970 },
      "mcu1":           { left: 460,  top: 310 },
      "btn_panel":      { left: 460,  top: 880 },
      "mcc_load_panel": { left: 980,  top: 330 },
      "relay_pumps":    { left: 980,  top: 570 },
      "relay_failover": { left: 1620, top: 570 },
      "level_shifter":  { left: 960,  top: 880 },
      "rs485_mod":      { left: 1360, top: 880 },
      "buck_3v3":       { left: 1360, top: 1090 },
      "esp_bridge":     { left: 1740, top: 860 },
      "mosfet_fan":     { left: 2120, top: 880 },
      "fan_esp32":      { left: 2480, top: 880 }
    };
    window.DEFAULT_EPLAN_SCHEM_COORDS = DEFAULT_EPLAN_SCHEM_COORDS;
