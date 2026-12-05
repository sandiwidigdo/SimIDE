// SimIDE ES module (P148 CLEAN-4b): firmware pin-usage extractor, board pin catalogue, firmware Check run builder (pure)
// Pure core moved verbatim from src/04_json_sync_and_firmware_sim.js (block @@SIMIDE_FW_PIN_USAGE_BEGIN/_END). Linked into src/00b_esm_modules.gen.js by
// tools/build_esm_modules.py; src/04_json_sync_and_firmware_sim.js publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.

// Late-bound lookups of legacy runtime globals (the old IIFE parameter `root` was window).
const root = /** @type {any} */ (globalThis);


function range(a, b) { const out = []; for (let i = a; i <= b; i++) out.push(i); return out; }
function analogSeq(base, count) { const m = {}; for (let i = 0; i < count; i++) m["A" + i] = base + i; return m; }

// Board pin catalogue per MCU family. "valid" = usable GPIO numbers,
// "flash" = pins wired to the SPI flash on most modules (never route),
// "inputOnly" = pins that cannot drive an output.
export const BOARD_PIN_FAMILIES = {
  avr_mega2560: {
    label: "ATmega2560 (Arduino Mega 2560)", arch: "avr", known: true,
    valid: range(0, 69), analog: analogSeq(54, 16),
    named: { LED_BUILTIN: 13, SDA: 20, SCL: 21, SS: 53, MOSI: 51, MISO: 50, SCK: 52, RX: 0, TX: 1, RX0: 0, TX0: 1, RX1: 19, TX1: 18, RX2: 17, TX2: 16, RX3: 15, TX3: 14 },
    uart: { Serial: { rx: 0, tx: 1, onboard: true }, Serial1: { rx: 19, tx: 18 }, Serial2: { rx: 17, tx: 16 }, Serial3: { rx: 15, tx: 14 } },
    i2c: { Wire: { sda: 20, scl: 21 } },
    spi: { SPI: { sck: 52, miso: 50, mosi: 51, ss: 53 } },
    extInt: [2, 3, 21, 20, 19, 18],
    macros: { ARDUINO: 10819, ARDUINO_ARCH_AVR: 1, ARDUINO_AVR_MEGA2560: 1, __AVR__: 1, __AVR_ATmega2560__: 1 }
  },
  avr_uno: {
    label: "ATmega328P (Arduino Uno)", arch: "avr", known: true,
    valid: range(0, 19), analog: analogSeq(14, 6),
    named: { LED_BUILTIN: 13, SDA: 18, SCL: 19, SS: 10, MOSI: 11, MISO: 12, SCK: 13, RX: 0, TX: 1 },
    uart: { Serial: { rx: 0, tx: 1, onboard: true } },
    i2c: { Wire: { sda: 18, scl: 19 } },
    spi: { SPI: { sck: 13, miso: 12, mosi: 11, ss: 10 } },
    extInt: [2, 3],
    macros: { ARDUINO: 10819, ARDUINO_ARCH_AVR: 1, ARDUINO_AVR_UNO: 1, __AVR__: 1, __AVR_ATmega328P__: 1 }
  },
  avr_nano: {
    label: "ATmega328P (Arduino Nano)", arch: "avr", known: true,
    valid: range(0, 21), analog: analogSeq(14, 8),
    named: { LED_BUILTIN: 13, SDA: 18, SCL: 19, SS: 10, MOSI: 11, MISO: 12, SCK: 13, RX: 0, TX: 1 },
    uart: { Serial: { rx: 0, tx: 1, onboard: true } },
    i2c: { Wire: { sda: 18, scl: 19 } },
    spi: { SPI: { sck: 13, miso: 12, mosi: 11, ss: 10 } },
    extInt: [2, 3],
    macros: { ARDUINO: 10819, ARDUINO_ARCH_AVR: 1, ARDUINO_AVR_NANO: 1, __AVR__: 1, __AVR_ATmega328P__: 1 }
  },
  avr_attiny85: {
    label: "ATtiny85", arch: "avr", known: true,
    valid: range(0, 5), analog: { A0: 5, A1: 2, A2: 4, A3: 3 },
    named: {}, uart: {}, i2c: {}, spi: {}, extInt: [2],
    macros: { ARDUINO: 10819, ARDUINO_ARCH_AVR: 1, __AVR__: 1, __AVR_ATtiny85__: 1 }
  },
  esp32: {
    label: "ESP32 (WROOM-32)", arch: "esp32", known: true,
    valid: range(0, 19).concat([21, 22, 23, 25, 26, 27], range(32, 39)),
    flash: range(6, 11), inputOnly: range(34, 39),
    analog: { A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35, A10: 4, A11: 0, A12: 2, A13: 15, A14: 13, A15: 12, A16: 14, A17: 27, A18: 25, A19: 26 },
    named: { SDA: 21, SCL: 22, SS: 5, MOSI: 23, MISO: 19, SCK: 18, TX: 1, RX: 3, TX0: 1, RX0: 3, TX2: 17, RX2: 16, VP: 36, VN: 39 },
    uart: { Serial: { rx: 3, tx: 1, onboard: true }, Serial2: { rx: 16, tx: 17 } },
    i2c: { Wire: { sda: 21, scl: 22 } },
    spi: { SPI: { sck: 18, miso: 19, mosi: 23, ss: 5 } },
    macros: { ARDUINO: 10819, ARDUINO_ARCH_ESP32: 1, ESP32: 1, ESP_PLATFORM: 1, CONFIG_IDF_TARGET_ESP32: 1 }
  },
  esp32c3: {
    label: "ESP32-C3", arch: "esp32", known: true,
    valid: range(0, 21), flash: range(12, 17), analog: analogSeq(0, 6),
    named: { SDA: 8, SCL: 9, SS: 7, MOSI: 6, MISO: 5, SCK: 4, TX: 21, RX: 20 },
    uart: {}, i2c: { Wire: { sda: 8, scl: 9 } },
    spi: { SPI: { sck: 4, miso: 5, mosi: 6, ss: 7 } },
    macros: { ARDUINO: 10819, ARDUINO_ARCH_ESP32: 1, ESP32: 1, ESP_PLATFORM: 1, CONFIG_IDF_TARGET_ESP32C3: 1 }
  },
  esp32s3: {
    label: "ESP32-S3", arch: "esp32", known: true,
    valid: range(0, 21).concat(range(26, 48)), flash: range(26, 32),
    analog: (function () { const m = {}; for (let i = 0; i < 20; i++) m["A" + i] = i + 1; return m; })(),
    named: { SDA: 8, SCL: 9, SS: 10, MOSI: 11, MISO: 13, SCK: 12, TX: 43, RX: 44 },
    uart: {}, i2c: { Wire: { sda: 8, scl: 9 } },
    spi: { SPI: { sck: 12, miso: 13, mosi: 11, ss: 10 } },
    macros: { ARDUINO: 10819, ARDUINO_ARCH_ESP32: 1, ESP32: 1, ESP_PLATFORM: 1, CONFIG_IDF_TARGET_ESP32S3: 1 }
  },
  esp32s2: {
    label: "ESP32-S2", arch: "esp32", known: true,
    valid: range(0, 21).concat(range(26, 46)), flash: range(26, 32),
    analog: (function () { const m = {}; for (let i = 0; i < 20; i++) m["A" + i] = i + 1; return m; })(),
    named: {}, uart: {}, i2c: {}, spi: {},
    macros: { ARDUINO: 10819, ARDUINO_ARCH_ESP32: 1, ESP32: 1, ESP_PLATFORM: 1, CONFIG_IDF_TARGET_ESP32S2: 1 }
  },
  esp32c6: {
    label: "ESP32-C6", arch: "esp32", known: true,
    valid: range(0, 30), flash: range(24, 30), analog: analogSeq(0, 7),
    named: {}, uart: {}, i2c: {}, spi: {},
    macros: { ARDUINO: 10819, ARDUINO_ARCH_ESP32: 1, ESP32: 1, ESP_PLATFORM: 1, CONFIG_IDF_TARGET_ESP32C6: 1 }
  },
  esp32h2: {
    label: "ESP32-H2", arch: "esp32", known: true,
    valid: range(0, 27), analog: {}, named: {}, uart: {}, i2c: {}, spi: {},
    macros: { ARDUINO: 10819, ARDUINO_ARCH_ESP32: 1, ESP32: 1, ESP_PLATFORM: 1, CONFIG_IDF_TARGET_ESP32H2: 1 }
  },
  esp32_other: {
    label: "ESP32 family (pin catalogue not available)", arch: "esp32", known: false,
    analog: {}, named: {}, uart: {}, i2c: {}, spi: {},
    macros: { ARDUINO: 10819, ARDUINO_ARCH_ESP32: 1, ESP32: 1, ESP_PLATFORM: 1 }
  },
  rp2040: {
    label: "RP2040 / RP2350 (Raspberry Pi Pico)", arch: "rp2040", known: true,
    valid: range(0, 29), analog: { A0: 26, A1: 27, A2: 28, A3: 29 },
    named: { LED_BUILTIN: 25 },
    uart: { Serial1: { tx: 0, rx: 1 } }, i2c: { Wire: { sda: 4, scl: 5 } },
    spi: { SPI: { sck: 18, mosi: 19, miso: 16, ss: 17 } },
    macros: { ARDUINO: 10819, ARDUINO_ARCH_RP2040: 1 }
  },
  stm32: {
    label: "STM32 (port-named pins, numeric validation not available)", arch: "stm32", known: false,
    analog: {}, named: {}, uart: {}, i2c: {}, spi: {},
    macros: { ARDUINO: 10819, ARDUINO_ARCH_STM32: 1 }
  },
  unknown: {
    label: "Unknown board (pin catalogue not available)", arch: "unknown", known: false,
    analog: {}, named: {}, uart: {}, i2c: {}, spi: {}, macros: { ARDUINO: 10819 }
  }
};

// Platform macros that are known to be UNDEFINED on a family that does not list them.
const ALL_PLATFORM_MACROS = new Set([
  "ESP32", "ESP8266", "ESP_PLATFORM", "ARDUINO_ARCH_ESP32", "ARDUINO_ARCH_ESP8266", "ARDUINO_ARCH_AVR",
  "ARDUINO_ARCH_RP2040", "ARDUINO_ARCH_STM32", "ARDUINO_ARCH_SAMD", "__AVR__", "TEENSYDUINO",
  "CONFIG_IDF_TARGET_ESP32", "CONFIG_IDF_TARGET_ESP32C3", "CONFIG_IDF_TARGET_ESP32S3",
  "CONFIG_IDF_TARGET_ESP32S2", "CONFIG_IDF_TARGET_ESP32C6", "CONFIG_IDF_TARGET_ESP32H2",
  "ARDUINO_AVR_MEGA2560", "ARDUINO_AVR_UNO", "ARDUINO_AVR_NANO",
  "__AVR_ATmega2560__", "__AVR_ATmega328P__", "__AVR_ATtiny85__"
]);
const TOOLCHAIN_IDENT_RE = /^(?:ARDUINO|ESP|CONFIG_|IDF_|_|AVR|TEENSY|CORE_|PLATFORMIO|SOC_|BOARD_|USB|STM32|NRF|SAMD|RP2040|PICO|LWIP|F_CPU)/;

function catalogEntryFor(boardId) {
  let list = null;
  try {
    list = (root && Array.isArray(root.WOKWI_BOARDS)) ? root.WOKWI_BOARDS
      : ((typeof WOKWI_BOARDS !== "undefined" && Array.isArray(WOKWI_BOARDS)) ? WOKWI_BOARDS : null); // eslint-disable-line no-undef
  } catch (e) { list = null; }
  if (!list) return null;
  return list.find(b => b && b.id === boardId) || null;
}

function familyKeyFor(boardId, entry) {
  const s = [boardId, entry && entry.pioBoard, entry && entry.name].filter(Boolean).join(" ").toLowerCase();
  if (/nucleo|stm32|bluepill/.test(s)) return "stm32";
  if (/rp2040|rp2350|pi-pico|\bpico|rpipico/.test(s)) return "rp2040";
  if (/esp32[-_ ]?c3|esp32c3/.test(s)) return "esp32c3";
  if (/esp32[-_ ]?s3/.test(s)) return "esp32s3";
  if (/esp32[-_ ]?s2|franzininho[-_ ]wifi/.test(s)) return "esp32s2";
  if (/esp32[-_ ]?c6/.test(s)) return "esp32c6";
  if (/esp32[-_ ]?h2/.test(s)) return "esp32h2";
  if (/esp32[-_ ]?(c5|c61|p4|s31)|mosaico/.test(s)) return "esp32_other";
  if (/esp32/.test(s)) return "esp32";
  if (/attiny85|franzininho/.test(s)) return "avr_attiny85";
  if (/mega/.test(s)) return "avr_mega2560";
  if (/nano/.test(s)) return "avr_nano";
  if (/uno/.test(s)) return "avr_uno";
  return "unknown";
}

const specCache = new Map();
// Usable GPIO list: board-catalogue overrides (validGpios / gpioCount) win over the family table.
function catalogValidity(entry, fam) {
  if (entry && Array.isArray(entry.validGpios)) return { valid: entry.validGpios.map(Number), known: true };
  if (entry && Number.isFinite(Number(entry.gpioCount)) && Number(entry.gpioCount) > 0) return { valid: range(0, Number(entry.gpioCount) - 1), known: true };
  return { valid: fam.valid ? fam.valid.slice() : null, known: !!fam.known };
}
function catalogPinList(entry, field, fallback) {
  return (entry && Array.isArray(entry[field])) ? entry[field].map(Number) : (fallback || []);
}
// AVR boards name analog pins "A0".. on the header; ESP32 / RP2040 headers use GPIO numbers.
function analogLabelsFor(fam, analog) {
  const out = {};
  if (fam.arch === "avr") Object.keys(analog).forEach(k => { if (out[analog[k]] === undefined) out[analog[k]] = k; });
  return out;
}
export function resolveBoardPinSpec(boardId) {
  const id = String(boardId || "");
  if (specCache.has(id)) return specCache.get(id);
  const entry = catalogEntryFor(id);
  const familyKey = familyKeyFor(id, entry);
  const fam = BOARD_PIN_FAMILIES[familyKey] || BOARD_PIN_FAMILIES.unknown;
  const { valid, known } = catalogValidity(entry, fam);
  const analog = Object.assign({}, fam.analog || {});
  const spec = {
    boardId: id, familyKey, label: (entry && entry.name) || fam.label, familyLabel: fam.label, arch: fam.arch, known,
    validSet: valid ? new Set(valid) : null,
    flashSet: new Set(catalogPinList(entry, "flashPins", fam.flash)),
    inputOnlySet: new Set(catalogPinList(entry, "inputOnlyGpios", fam.inputOnly)),
    analog, analogLabel: analogLabelsFor(fam, analog), named: fam.named || {}, uart: fam.uart || {}, i2c: fam.i2c || {}, spi: fam.spi || {},
    extInt: fam.extInt || null, macros: fam.macros || {}
  };
  specCache.set(id, spec);
  return spec;
}

// "5", "D5", "GPIO6", "PB3" (ATtiny), "A0" -> GPIO key; null when the name is not numeric.
function numericPinKey(up, spec) {
  let m;
  if (/^\d+$/.test(up)) return String(parseInt(up, 10));
  if ((m = up.match(/^(?:D|GPIO|IO|GP)(\d+)$/))) return String(parseInt(m[1], 10));
  if ((m = up.match(/^PB(\d)$/)) && spec.familyKey === "avr_attiny85") return m[1];
  if (/^A(\d+)$/.test(up)) {
    const v = spec.analog ? spec.analog[up] : undefined;
    return v !== undefined ? String(v) : up;
  }
  return null;
}
// "SDA", "TX2" (board names) and, on ESP32 / RP2040, "RX16" / "DE4" style connection points.
function namedPinKey(up, spec) {
  if (spec.named && spec.named[up] !== undefined) return String(spec.named[up]);
  const m = (spec.arch === "esp32" || spec.arch === "rp2040") ? up.match(/^(?:RX|TX|DE|RE|CS)(\d{1,2})$/) : null;
  return m ? String(parseInt(m[1], 10)) : null;
}
// Map a schematic connection-point name (e.g. "5", "D5", "A0", "GPIO6", "SDA", "TX2", "GND.1")
// to the board GPIO key used by the extractor. Returns null for power / ground / control pins.
export function mapPinNameToGpio(name, specOrBoardId) {
  const spec = (specOrBoardId && typeof specOrBoardId === "object") ? specOrBoardId : resolveBoardPinSpec(specOrBoardId);
  const n = String(name == null ? "" : name).trim();
  if (!n) return null;
  const up = n.replace(/\.\d+$/, "").toUpperCase();
  const key = numericPinKey(up, spec);
  return key !== null ? key : namedPinKey(up, spec);
}

// ---------------------------------------------------------------- helpers
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return ("0000000" + h.toString(16)).slice(-8) + ":" + str.length.toString(16);
}

// Comment / string blanking: each scanner blanks one token into `out` and returns the index after it.
const isIdentChar = ch => /[A-Za-z0-9_]/.test(ch || "");
function blankLineComment(s, out, i) {
  while (i < s.length && s[i] !== "\n") { out[i] = " "; i++; }
  return i;
}
function blankBlockComment(s, out, i) {
  const n = s.length;
  out[i] = " "; out[i + 1] = " "; i += 2;
  while (i < n && !(s[i] === "*" && s[i + 1] === "/")) { out[i] = (s[i] === "\n") ? "\n" : " "; i++; }
  if (i < n) { out[i] = " "; out[i + 1] = " "; i += 2; }
  return i;
}
// Index of the "(" that opens the raw string R"delim( at i, or -1 when it is not a raw string.
function rawStringOpen(s, i) {
  if (s[i] !== "R" || s[i + 1] !== "\"" || isIdentChar(s[i - 1])) return -1;
  let j = i + 2;
  while (j < s.length && j - i < 20 && s[j] !== "(" && s[j] !== "\n") j++;
  return s[j] === "(" ? j : -1;
}
function blankRawString(s, out, i, open) {
  const n = s.length;
  const endMark = ")" + s.slice(i + 2, open) + "\"";
  let endIdx = s.indexOf(endMark, open + 1);
  if (endIdx < 0) endIdx = n;
  out[i] = "R"; out[i + 1] = "\"";
  for (let k = i + 2; k < Math.min(n, endIdx + endMark.length - 1); k++) out[k] = (s[k] === "\n") ? "\n" : " ";
  const closeAt = endIdx + endMark.length - 1;
  if (closeAt < n) out[closeAt] = "\"";
  return closeAt + 1;
}
function blankQuoted(s, out, i) {
  const n = s.length, c = s[i];
  out[i] = c; i++;
  while (i < n && s[i] !== c && s[i] !== "\n") {
    if (s[i] === "\\" && i + 1 < n && s[i + 1] !== "\n") { out[i] = " "; out[i + 1] = " "; i += 2; continue; }
    out[i] = " "; i++;
  }
  if (i < n) { out[i] = s[i]; i++; }
  return i;
}
// Replace comments with spaces and blank string / char / raw-string contents (newlines kept).
function stripCommentsAndStrings(src) {
  const s = String(src || "");
  const out = new Array(s.length);
  let i = 0;
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    const rawOpen = rawStringOpen(s, i);
    if (c === "/" && d === "/") i = blankLineComment(s, out, i);
    else if (c === "/" && d === "*") i = blankBlockComment(s, out, i);
    else if (rawOpen >= 0) i = blankRawString(s, out, i, rawOpen);
    else if (c === "\"" || c === "'") i = blankQuoted(s, out, i);
    else { out[i] = c; i++; }
  }
  return out.join("");
}

function stripCasts(e) {
  return String(e || "")
    .replace(/\(\s*(?:const\s+)?(?:unsigned\s+|signed\s+)?(?:int|long|short|char|byte|float|double|bool|uint\d+_t|int\d+_t|size_t|gpio_num_t|pin_size_t|word)\s*\)/g, "")
    .replace(/\b(?:static_cast|reinterpret_cast)\s*<[^>]*>\s*/g, "");
}

// Split "a, b, (c, d)" at top level.
function splitTopLevel(str, sep) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") depth--;
    else if (ch === sep && depth === 0) { parts.push(str.slice(start, i)); start = i + 1; }
  }
  parts.push(str.slice(start));
  return parts;
}

function parseArgsAt(code, openIdx) {
  let depth = 0, i = openIdx;
  for (; i < code.length; i++) {
    const ch = code[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") { depth--; if (depth === 0) break; }
  }
  const inner = code.slice(openIdx + 1, i);
  if (!inner.trim()) return [];
  return splitTopLevel(inner, ",").map(a => a.trim());
}

// Index of the brace/paren that closes the one at openIdx (-1 if unbalanced).
function matchClose(code, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < code.length; i++) {
    const ch = code[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") { depth--; if (depth === 0) return i; }
  }
  return -1;
}
// "c ? A : (d ? B : C)" -> ["A", "B", "C"]; no top-level ternary -> [expr]
function ternaryBranches(expr, guard) {
  let e = String(expr || "").trim();
  while (/^\(/.test(e) && matchClose(e, 0) === e.length - 1) e = e.slice(1, -1).trim();
  let d = 0, q = -1;
  for (let i = 0; i < e.length; i++) {
    const ch = e[i];
    if ("([{".includes(ch)) d++; else if (")]}".includes(ch)) d--; else if (ch === "?" && d === 0) { q = i; break; }
  }
  if (q < 0 || (guard || 0) > 6) return [e];
  const parts = splitTopLevel(e.slice(q + 1), ":");
  if (parts.length < 2) return [e];
  return ternaryBranches(parts[0], (guard || 0) + 1).concat(ternaryBranches(parts.slice(1).join(":"), (guard || 0) + 1));
}

// ------------------------------------------------- tri-state expression evaluator
const TOKEN_RE = /\s*(0[xX][0-9a-fA-F]+[uUlL]*|0[bB][01]+[uUlL]*|\d+\.\d*(?:[eE][+-]?\d+)?[fFlL]?|\.\d+(?:[eE][+-]?\d+)?[fFlL]?|\d+(?:[eE][+-]?\d+)?[uUlLfF]*|[A-Za-z_]\w*|&&|\|\||==|!=|>=|<=|<<|>>|[-+*\/%()!<>?:~&|^,])/y;
function tokenize(expr) {
  const toks = [];
  TOKEN_RE.lastIndex = 0;
  const s = String(expr);
  let pos = 0;
  while (pos < s.length) {
    if (!s.slice(pos).trim()) break;
    TOKEN_RE.lastIndex = pos;
    const m = TOKEN_RE.exec(s);
    if (!m) return null;
    toks.push(m[1]);
    pos = TOKEN_RE.lastIndex;
  }
  return toks;
}
function numLiteral(t) {
  if (/^0[xX]/.test(t)) return parseInt(t.replace(/[uUlL]+$/, ""), 16);
  if (/^0[bB]/.test(t)) return parseInt(t.slice(2).replace(/[uUlL]+$/, ""), 2);
  const v = parseFloat(t.replace(/[uUlLfF]+$/, ""));
  return Number.isFinite(v) ? v : null;
}
// Tri-state unary operators: null (unknown) stays unknown.
const UNARY_OPS = Object.assign(Object.create(null), {
  "!": v => v === null ? null : (v ? 0 : 1),
  "-": v => v === null ? null : -v,
  "+": v => v,
  "~": v => v === null ? null : ~v
});
// identFn(name) -> number | null (unknown)
function evalExpr(expr, identFn) {
  const toks = tokenize(stripCasts(expr));
  if (!toks || !toks.length) return null;
  let p = 0;
  const peek = () => toks[p];
  const bin = (a, b, f) => (a === null || b === null) ? null : f(a, b);
  // function-like macro / call: skip its argument list; the value is unknown
  function skipCall() {
    let depth = 0;
    for (; p < toks.length; p++) {
      if (toks[p] === "(") depth++;
      else if (toks[p] === ")") { depth--; if (depth === 0) { p++; return; } }
    }
  }
  function identifier(t) {
    if (toks[p] !== "(") return identFn(t);
    skipCall();
    return null;
  }
  function primary() {
    const t = toks[p++];
    if (t === undefined) throw new Error("eof");
    if (t === "(") { const v = ternary(); if (toks[p] === ")") p++; return v; }
    if (UNARY_OPS[t]) return UNARY_OPS[t](primary());
    if (/^[0-9.]/.test(t)) return numLiteral(t);
    if (/^[A-Za-z_]/.test(t)) return identifier(t);
    throw new Error("bad token " + t);
  }
  function mul() { let a = primary(); while (["*", "/", "%"].includes(peek())) { const op = toks[p++]; const b = primary(); a = bin(a, b, (x, y) => op === "*" ? x * y : (y === 0 ? null : (op === "/" ? x / y : x % y))); } return a; }
  function add() { let a = mul(); while (["+", "-"].includes(peek())) { const op = toks[p++]; const b = mul(); a = bin(a, b, (x, y) => op === "+" ? x + y : x - y); } return a; }
  function shift() { let a = add(); while (["<<", ">>"].includes(peek())) { const op = toks[p++]; const b = add(); a = bin(a, b, (x, y) => op === "<<" ? x << y : x >> y); } return a; }
  function rel() { let a = shift(); while (["<", ">", "<=", ">="].includes(peek())) { const op = toks[p++]; const b = shift(); a = bin(a, b, (x, y) => ((op === "<" && x < y) || (op === ">" && x > y) || (op === "<=" && x <= y) || (op === ">=" && x >= y)) ? 1 : 0); } return a; }
  function eq() { let a = rel(); while (["==", "!="].includes(peek())) { const op = toks[p++]; const b = rel(); a = bin(a, b, (x, y) => ((op === "==") === (x === y)) ? 1 : 0); } return a; }
  function band() { let a = eq(); while (peek() === "&") { p++; const b = eq(); a = bin(a, b, (x, y) => x & y); } return a; }
  function bxor() { let a = band(); while (peek() === "^") { p++; const b = band(); a = bin(a, b, (x, y) => x ^ y); } return a; }
  function bor() { let a = bxor(); while (peek() === "|") { p++; const b = bxor(); a = bin(a, b, (x, y) => x | y); } return a; }
  function land() { let a = bor(); while (peek() === "&&") { p++; const b = bor(); a = (a === 0 || b === 0) ? 0 : ((a === null || b === null) ? null : 1); } return a; }
  function lor() { let a = land(); while (peek() === "||") { p++; const b = land(); a = ((a !== null && a !== 0) || (b !== null && b !== 0)) ? 1 : ((a === null || b === null) ? null : 0); } return a; }
  function ternary() {
    const c = lor();
    if (peek() !== "?") return c;
    p++;
    const a = ternary();
    if (peek() === ":") p++;
    const b = ternary();
    if (c === null) return (a !== null && a === b) ? a : null;
    return c ? a : b;
  }
  try {
    const v = ternary();
    if (p < toks.length) return null;
    return (typeof v === "number" && Number.isFinite(v)) ? v : null;
  } catch (e) {
    return null;
  }
}

// ------------------------------------------------- extractor
const MODE_NORMALIZE = { INPUT: "INPUT", INPUT_PULLUP: "INPUT_PULLUP", INPUT_PULLDOWN: "INPUT", OUTPUT: "OUTPUT", OUTPUT_OPEN_DRAIN: "OUTPUT", GPIO_MODE_OUTPUT: "OUTPUT", GPIO_MODE_INPUT: "INPUT", GPIO_MODE_INPUT_OUTPUT: "OUTPUT", GPIO_MODE_OUTPUT_OD: "OUTPUT" };
const SCALAR_TYPES = "bool|boolean|char|byte|int|long|short|float|double|word|size_t|String|gpio_num_t|pin_size_t|u?int(?:8|16|32|64)_t";
const OBJECT_TYPES = ["HardwareSerial", "SoftwareSerial", "TwoWire", "Servo", "HX711", "DHT", "OneWire", "Adafruit_NeoPixel", "IRrecv", "LiquidCrystal", "NewPing", "Stepper", "AccelStepper", "MFRC522", "Encoder", "ezButton", "TM1637Display", "LedControl", "Keypad"];
// Library constructor pin arguments: index -> access.
const CTOR_PINS = {
  SoftwareSerial: [{ i: 0, read: true, bus: "SoftwareSerial RX" }, { i: 1, write: true, bus: "SoftwareSerial TX" }],
  OneWire: [{ i: 0, read: true, write: true, bus: "OneWire" }],
  DHT: [{ i: 0, read: true }],
  Adafruit_NeoPixel: [{ i: 1, write: true }],
  IRrecv: [{ i: 0, read: true }],
  NewPing: [{ i: 0, write: true }, { i: 1, read: true }],
  MFRC522: [{ i: 0, write: true }, { i: 1, write: true }],
  Encoder: [{ i: 0, read: true }, { i: 1, read: true }],
  ezButton: [{ i: 0, read: true, mode: "INPUT_PULLUP" }],
  TM1637Display: [{ i: 0, write: true }, { i: 1, write: true }],
  LedControl: [{ i: 0, write: true }, { i: 1, write: true }, { i: 2, write: true }],
  Keypad: [{ i: 1, read: true, write: true }, { i: 2, read: true, write: true }],
  LiquidCrystal: "all",
  Stepper: "from1",
  AccelStepper: "from1"
};

const usageCache = new Map();
const USAGE_CACHE_MAX = 24;
let lastCall = { code: null, boardId: null, result: null };

export function extractFirmwarePinUsage(code, boardId) {
  const src = (typeof code === "string") ? code : String(code == null ? "" : code);
  const bId = String(boardId || "");
  if (lastCall.result && lastCall.boardId === bId && lastCall.code === src) return lastCall.result;
  const hash = fnv1a(src);
  const key = hash + "|" + bId;
  let res = usageCache.get(key);
  if (!res) {
    try {
      res = doExtract(src, bId, hash);
    } catch (err) {
      res = { boardId: bId, hash, pins: {}, defines: {}, constants: {}, globals: {}, declared: [], includes: [], unresolved: [], warnings: [{ code: "FW_PARSE_FAILED", severity: "warning", text: "Firmware could not be analysed: " + (err && err.message ? err.message : String(err)) }] };
    }
    usageCache.set(key, res);
    if (usageCache.size > USAGE_CACHE_MAX) usageCache.delete(usageCache.keys().next().value);
  }
  lastCall = { code: src, boardId: bId, result: res };
  return res;
}

// The extractor runs as named passes over one firmware text (P151 CLEAN-6b):
//   preprocess -> scanStructure -> buildSymbols -> parseStructs   build the firmware MODEL `m`
//   (spec, code, functions, symRaw, arrays, objects, structInstances, numCache);
//   resolvePinExpr(m, …) turns a pin expression into pin keys; a usage tracker (createUsageTracker) records
//   every use, and the call / constructor / bus / propagation passes feed it; validatePins + publicResult report.
function doExtract(src, boardId, hash) {
  const spec = resolveBoardPinSpec(boardId);
  const pp = preprocess(stripCommentsAndStrings(src), spec);
  const code = pp.code;
  const structure = scanStructure(code);
  const sym = buildSymbols(code, pp.defines, structure.topStatements);
  const m = {
    spec, code, functions: structure.functions,
    symRaw: sym.symRaw, arrays: sym.arrays, objects: sym.objects,
    structInstances: parseStructs(code, sym.declared), numCache: Object.create(null)
  };
  const lineOf = createLineIndex(code);
  const fx = {
    m, lineOf, t: createUsageTracker(m, lineOf),
    isEspLike: spec.arch === "esp32" || spec.arch === "rp2040",
    explicitBus: { i2c: Object.create(null), spi: Object.create(null) }
  };
  const calls = scanCalls(code, structure.headerPositions);
  calls.forEach(c => recordCall(fx, c));
  recordConstructors(fx);
  recordImplicitBuses(fx, pp.includes);
  propagateParameters(fx, calls);
  const warnings = validatePins(spec, fx.t.pins, boardId).concat(unresolvedWarnings(fx.t.unresolved));
  return {
    boardId, board: spec.label, family: spec.familyKey, boardKnown: spec.known, hash,
    pins: fx.t.pins, defines: publicDefines(m, pp.defines), ...numericSymbols(m),
    declared: Array.from(sym.declared), includes: pp.includes,
    structs: structSummary(m.structInstances),
    unresolved: fx.t.unresolved.slice(0, 50),
    warnings
  };
}

// ---------- preprocessor pass ----------
// #if / #ifdef evaluation against the board macros and the #defines seen so far (tri-state: null = unknown).
function createPpEvaluator(spec, defines, fnMacros) {
  const definedState = name => {
    if (defines[name] !== undefined || fnMacros.has(name)) return 1;
    if (spec.macros[name] !== undefined) return 1;
    if (ALL_PLATFORM_MACROS.has(name) && spec.arch !== "unknown") return 0;
    if (TOOLCHAIN_IDENT_RE.test(name)) return null;
    return 0;
  };
  let ppDepth = 0;
  const ppIdent = name => {
    if (name === "__SIMIDE_UNKNOWN__") return null;
    if (defines[name] !== undefined) {
      if (ppDepth > 16) return null;
      ppDepth++;
      try { return evalExpr(defines[name] === "" ? "1" : defines[name], ppIdent); } finally { ppDepth--; }
    }
    if (spec.macros[name] !== undefined) return Number(spec.macros[name]);
    const d = definedState(name);
    return d === null ? null : 0;
  };
  const evalCond = expr => {
    const replaced = String(expr || "").replace(/\bdefined\s*\(\s*([A-Za-z_]\w*)\s*\)|\bdefined\s+([A-Za-z_]\w*)/g, (m0, a, b) => {
      const st = definedState(a || b);
      return st === null ? "__SIMIDE_UNKNOWN__" : String(st);
    });
    return evalExpr(replaced, ppIdent);
  };
  // value of an #if / #ifdef / #ifndef line
  const openValue = (dir, body) => {
    if (dir === "if") return evalCond(body);
    const nm = (body.match(/^([A-Za-z_]\w*)/) || [])[1];
    const st = nm ? definedState(nm) : null;
    if (st === null) return null;
    return dir === "ifdef" ? st : (st ? 0 : 1);
  };
  return { evalCond, openValue };
}
// Conditional-compilation stack; `active` says whether the current line is compiled.
function createCondStack() {
  const stack = [];
  const cs = { active: true };
  const settle = (entry, v) => {
    if (v === null) { entry.uncertain = true; cs.active = entry.parentActive; }
    else { entry.taken = !!v; cs.active = entry.parentActive && !!v; }
  };
  cs.open = v => { const entry = { parentActive: cs.active, taken: false, uncertain: false }; settle(entry, v); stack.push(entry); };
  cs.elif = valueOf => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (top.taken) cs.active = false;
    else settle(top, valueOf());
  };
  cs.orElse = () => { const top = stack[stack.length - 1]; if (top) cs.active = top.parentActive && !top.taken; };
  cs.endif = () => { const top = stack.pop(); cs.active = top ? top.parentActive : true; };
  return cs;
}
// One directive starting at line i (continuation lines joined); its lines are blanked in `lines`.
function readDirective(lines, i, dm) {
  let body = dm[2];
  let j = i;
  while (/\\\s*$/.test(lines[j]) && j + 1 < lines.length) {
    body = body.replace(/\\\s*$/, " ") + lines[j + 1];
    j++;
  }
  for (let k = i; k <= j; k++) lines[k] = "";
  return { dir: dm[1], body: body.trim(), end: j };
}
function applyDefinition(pp, dir, body) {
  if (dir === "define") {
    const mm = body.match(/^([A-Za-z_]\w*)(\()?\s*([\s\S]*)$/);
    if (!mm) return;
    if (mm[2]) pp.fnMacros.add(mm[1]);
    else pp.defines[mm[1]] = (mm[3] || "").trim();
  } else if (dir === "undef") {
    const nm = (body.match(/^([A-Za-z_]\w*)/) || [])[1];
    if (nm) { delete pp.defines[nm]; pp.fnMacros.delete(nm); }
  } else if (dir === "include") {
    const im = body.match(/^[<"]\s*([^>"]*?)\s*[>"]/);
    if (im) pp.includes.push(im[1]);
  }
}
function applyDirective(d, cond, ev, pp) {
  const { dir, body } = d;
  if (dir === "if" || dir === "ifdef" || dir === "ifndef") cond.open(ev.openValue(dir, body));
  else if (dir === "elif") cond.elif(() => ev.evalCond(body));
  else if (dir === "else") cond.orElse();
  else if (dir === "endif") cond.endif();
  else if (cond.active) applyDefinition(pp, dir, body);
}
// -> { code (inactive branches and directives blanked, line count kept), defines, fnMacros, includes }
function preprocess(stripped, spec) {
  const lines = stripped.split("\n");
  const pp = { code: "", defines: Object.create(null), fnMacros: new Set(), includes: [] };
  const ev = createPpEvaluator(spec, pp.defines, pp.fnMacros);
  const cond = createCondStack();
  for (let i = 0; i < lines.length; i++) {
    const dm = lines[i].match(/^\s*#\s*([A-Za-z_]+)\b(.*)$/);
    if (!dm) {
      if (!cond.active) lines[i] = "";
      continue;
    }
    const d = readDirective(lines, i, dm);
    applyDirective(d, cond, ev, pp);
    i = d.end;
  }
  pp.code = lines.join("\n");
  return pp;
}

function createLineIndex(code) {
  const lineStarts = [0];
  for (let i = 0; i < code.length; i++) if (code.charCodeAt(i) === 10) lineStarts.push(i + 1);
  return pos => {
    let lo = 0, hi = lineStarts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= pos) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
}

// ---------- structure pass: function spans, top-level statements ----------
const FN_HEADER_RE = /([A-Za-z_][\w:~]*)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*(?:const\s*)?(?:noexcept\s*)?(?:override\s*)?$/;
function paramNames(text) {
  if (text.trim() === "" || text.trim() === "void") return [];
  return splitTopLevel(text, ",").map(pp => {
    const cleaned = pp.replace(/=[\s\S]*$/, "").replace(/\[[^\]]*\]/g, "").trim();
    const nm = cleaned.match(/([A-Za-z_]\w*)\s*$/);
    return nm ? nm[1] : "";
  });
}
// Function definition whose body opens at bracePos (top level), or null.
function functionAt(code, stmtStart, bracePos) {
  const header = code.slice(stmtStart, bracePos);
  const hm = header.match(FN_HEADER_RE);
  if (!hm || /=/.test(header.slice(0, header.lastIndexOf(hm[1]))) || /^(?:if|for|while|switch|catch)$/.test(hm[1])) return null;
  const namePos = stmtStart + header.lastIndexOf(hm[1]);
  return { name: hm[1].split("::").pop(), params: paramNames(hm[2]), start: bracePos, end: code.length, namePos };
}
// -> { functions: [{name, params, start, end}], headerPositions: Set(name pos), topStatements: [{text, pos}] }
function scanStructure(code) {
  const out = { functions: [], headerPositions: new Set(), topStatements: [] };
  const st = { depth: 0, parenDepth: 0, stmtStart: 0, fnOpen: null };
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === "(") st.parenDepth++;
    else if (ch === ")") st.parenDepth = Math.max(0, st.parenDepth - 1);
    else if (ch === "{") openBrace(code, i, st, out);
    else if (ch === "}") closeBrace(i, st);
    else if (ch === ";" && st.depth === 0 && st.parenDepth === 0) {
      out.topStatements.push({ text: code.slice(st.stmtStart, i), pos: st.stmtStart });
      st.stmtStart = i + 1;
    }
  }
  return out;
}
function openBrace(code, i, st, out) {
  if (st.depth === 0 && st.parenDepth === 0) {
    const fn = functionAt(code, st.stmtStart, i);
    if (fn) { st.fnOpen = fn; out.functions.push(fn); out.headerPositions.add(fn.namePos); }
  }
  st.depth++;
}
function closeBrace(i, st) {
  st.depth = Math.max(0, st.depth - 1);
  if (st.depth === 0 && st.fnOpen) { st.fnOpen.end = i; st.fnOpen = null; st.stmtStart = i + 1; }
}
function enclosingFunction(functions, pos) {
  for (let k = functions.length - 1; k >= 0; k--) {
    const f = functions[k];
    if (f.start <= pos && pos <= f.end) return f;
  }
  return null;
}

// ---------- symbol tables ----------
const SCALAR_DECL_RE = new RegExp("^\\s*((?:(?:static|const|constexpr|volatile|extern|unsigned|signed|long|short|PROGMEM)\\s+)*)(" + SCALAR_TYPES + ")\\b\\s*((?:const\\s+)?[\\s\\S]+)$");
const ARRAY_DECL_RE = new RegExp("^\\s*(?:(?:static|const|constexpr|volatile|unsigned|signed|PROGMEM)\\s+)*(?:" + SCALAR_TYPES + ")\\s+(?:const\\s+)?(?:PROGMEM\\s+)?([A-Za-z_]\\w*)\\s*\\[[^\\]]*\\]\\s*(?:PROGMEM\\s*)?=\\s*\\{([^{}]*)\\}\\s*$");
const LOCAL_CONST_RE = new RegExp("\\b(?:static\\s+)?(?:const|constexpr)\\s+(?:static\\s+)?(?:unsigned\\s+|signed\\s+)?(?:" + SCALAR_TYPES + ")\\s+(?:const\\s+)?([A-Za-z_]\\w*)\\s*=\\s*([^;,{}]+?)\\s*[;,]", "g");
const LOCAL_ARRAY_RE = /\b(?:(?:static|const|constexpr)\s+)*(?:unsigned\s+)?(?:int|uint8_t|uint16_t|byte|short|gpio_num_t|pin_size_t)\s+([A-Za-z_]\w*)\s*\[[^\]]*\]\s*=\s*\{([^{}]*)\}/g;
const OBJECT_DECL_RE = new RegExp("\\b(" + OBJECT_TYPES.join("|") + ")\\s+(?:\\*\\s*)?([A-Za-z_]\\w*)\\s*(\\(([^;]*)\\))?\\s*;", "g");
const listItems = text => splitTopLevel(text, ",").map(x => x.trim()).filter(Boolean);

function addTopDeclaration(sym, text) {
  let m = text.match(ARRAY_DECL_RE);
  if (m) {
    sym.arrays[m[1]] = listItems(m[2]);
    sym.declared.add(m[1]);
    return;
  }
  m = text.match(SCALAR_DECL_RE);
  if (!m || /\{/.test(text)) return;
  const isConst = /\b(?:const|constexpr)\b/.test(m[1] + " " + m[3].slice(0, 6));
  splitTopLevel(m[3].replace(/^\s*const\s+/, ""), ",").forEach(decl => {
    const dm = decl.match(/^\s*[*&]*\s*([A-Za-z_]\w*)\s*(?:\[[^\]]*\])?\s*(?:=\s*([\s\S]+))?$/);
    if (!dm) return;
    sym.declared.add(dm[1]);
    if (dm[2] !== undefined && sym.symRaw[dm[1]] === undefined) sym.symRaw[dm[1]] = { raw: dm[2].trim(), kind: isConst ? "const" : "global" };
  });
}
// Local const scalars / arrays anywhere (e.g. `const int led = 5;` inside setup()) and library objects.
function addLocalDeclarations(sym, code) {
  for (const m of code.matchAll(LOCAL_CONST_RE)) {
    sym.declared.add(m[1]);
    if (sym.symRaw[m[1]] === undefined) sym.symRaw[m[1]] = { raw: m[2].trim(), kind: "const" };
  }
  for (const m of code.matchAll(LOCAL_ARRAY_RE)) {
    if (!sym.arrays[m[1]]) sym.arrays[m[1]] = listItems(m[2]);
  }
  for (const m of code.matchAll(OBJECT_DECL_RE)) {
    sym.objects[m[2]] = { type: m[1], argsText: m[3] || "", pos: m.index };
    sym.declared.add(m[2]);
  }
}
// -> { symRaw: name -> {raw, kind}, arrays: name -> [raw], declared: Set, objects: name -> {type, argsText, pos} }
function buildSymbols(code, defines, topStatements) {
  const sym = { symRaw: Object.create(null), arrays: Object.create(null), declared: new Set(Object.keys(defines)), objects: Object.create(null) };
  Object.keys(defines).forEach(nm => { sym.symRaw[nm] = { raw: defines[nm], kind: "define" }; });
  topStatements.forEach(st => addTopDeclaration(sym, st.text));
  addLocalDeclarations(sym, code);
  return sym;
}

// ---------- struct pin tables: struct definitions and initialised instances ----------
// struct S { uint8_t pumpPin, flowPin; ... };  S ch[2] = { {..}, {..} };  designated (.pin = 5) or positional.
function stripMethodBodies(body) {
  for (let guard = 0; guard < 50; guard++) {
    const mb = body.match(/\)\s*(?:const\s*)?(?:override\s*)?\{/);
    if (!mb) break;
    const bo = mb.index + mb[0].length - 1;
    const bc = matchClose(body, bo);
    if (bc < 0) break;
    body = body.slice(0, bo) + ";" + body.slice(bc + 1);
  }
  return body;
}
// "uint8_t pin = 5" / "int pins[2]{1, 2}" / "x : 3" -> { name, def } (def = default initialiser or null)
function memberOf(pc) {
  let piece = pc.replace(/:\s*\d+\s*$/, "").trim();
  let def = null;
  const eq = piece.match(/^([^=]*[^=!<>])=([^=][\s\S]*)$/);
  if (eq) { piece = eq[1].trim(); def = eq[2].trim(); }
  const bi = piece.match(/^([\s\S]*?)\{([\s\S]*)\}$/);
  if (bi) { piece = bi[1].trim(); def = bi[2].trim(); }
  piece = piece.replace(/\[[^\]]*\]/g, "").trim();
  const nm = piece.match(/([A-Za-z_]\w*)\s*$/);
  return nm ? { name: nm[1], def } : null;
}
function dataMembers(body) {
  const members = [];
  splitTopLevel(stripMethodBodies(body), ";").forEach(decl => {
    const d = decl.replace(/^\s*(?:public|private|protected)\s*:\s*/, "").trim();
    if (!d || /^(?:static|typedef|enum|friend|using)\b/.test(d) || /\(/.test(d.replace(/=[\s\S]*$/, "").replace(/\{[\s\S]*\}$/, ""))) return;
    splitTopLevel(d, ",").forEach(pc => { const mm = memberOf(pc); if (mm) members.push(mm); });
  });
  return members;
}
// type name -> [{ name, def }] data members
function structDefinitions(code) {
  const defs = Object.create(null);
  for (const m of code.matchAll(/\b(typedef\s+)?struct\s+([A-Za-z_]\w*)?\s*(?::[^{;]*)?\{/g)) {
    const open = m.index + m[0].length - 1;
    const close = matchClose(code, open);
    if (close < 0) continue;
    let name = m[2] || null;
    if (m[1]) { const td = code.slice(close + 1, close + 120).match(/^\s*([A-Za-z_]\w*)\s*;/); if (td) name = td[1]; }
    if (!name) continue;
    const members = dataMembers(code.slice(open + 1, close));
    if (members.length) defs[name] = members;
  }
  return defs;
}
// One initialiser "{ .pin = 5, 6 }" -> { member: raw } (member defaults first)
function parseElement(members, text) {
  const out = Object.create(null);
  members.forEach(mm => { if (mm.def !== null && mm.def !== undefined) out[mm.name] = mm.def; });
  let inner = String(text || "").trim();
  if (inner[0] === "{" && matchClose(inner, 0) === inner.length - 1) inner = inner.slice(1, -1);
  let pos = 0;
  listItems(inner).forEach(item => {
    const dz = item.match(/^\.\s*([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/) || item.match(/^([A-Za-z_]\w*)\s*:\s*([\s\S]+)$/);
    if (dz) {
      out[dz[1]] = dz[2].trim();
      const k = members.findIndex(mm => mm.name === dz[1]);
      if (k >= 0) pos = k + 1;
    } else if (members[pos]) {
      out[members[pos].name] = item;
      pos++;
    }
  });
  return out;
}
function instanceElements(members, inner, isArray) {
  if (!isArray) return [parseElement(members, inner)];
  const items = listItems(inner);
  if (items.length && items.every(x => x[0] === "{")) return items.map(x => parseElement(members, x));
  const out = [];
  for (let k = 0; k < items.length; k += members.length) out.push(parseElement(members, items.slice(k, k + members.length).join(",")));
  return out;
}
// ident -> { type, isArray, elements: [ {member: raw} ] }; every instance name is added to `declared`.
function parseStructs(code, declared) {
  const instances = Object.create(null);
  const defs = structDefinitions(code);
  const typeNames = Object.keys(defs);
  if (!typeNames.length) return instances;
  const ire = new RegExp("\\b(?:(?:static|const|constexpr|volatile)\\s+)*(?:struct\\s+)?(" + typeNames.join("|") + ")\\s+([A-Za-z_]\\w*)\\s*(\\[[^\\]]*\\])?\\s*=?\\s*\\{", "g");
  for (const im of code.matchAll(ire)) {
    const open = im.index + im[0].length - 1;
    const close = matchClose(code, open);
    if (close < 0) continue;
    const isArray = !!im[3];
    instances[im[2]] = { type: im[1], isArray, elements: instanceElements(defs[im[1]], code.slice(open + 1, close), isArray) };
    declared.add(im[2]);
  }
  return instances;
}

// ---------- numeric values and pin expression resolution (over the firmware model m) ----------
// Numeric value of a symbol (thresholds etc.); results are cached on the model.
function numberOf(m, name, seen) {
  if (m.numCache[name] !== undefined) return m.numCache[name];
  const ent = m.symRaw[name];
  if (!ent) return null;
  seen = seen || new Set();
  if (seen.has(name)) return null;
  seen.add(name);
  const v = evalExpr(ent.raw, nm => symbolValue(m, nm, seen));
  m.numCache[name] = v;
  return v;
}
function symbolValue(m, nm, seen) {
  if (m.symRaw[nm]) return numberOf(m, nm, seen);
  if (m.spec.analog[nm] !== undefined) return m.spec.analog[nm];
  if (m.spec.named[nm] !== undefined) return m.spec.named[nm];
  if (/^(?:HIGH|true)$/.test(nm)) return 1;
  if (/^(?:LOW|false)$/.test(nm)) return 0;
  return null;
}
// `for (int i = A; i < B; i++)` enclosing pos -> [A..B-1] for index variable `idx` (null = unknown)
function loopRange(m, idx, pos) {
  if (!/^[A-Za-z_]\w*$/.test(String(idx || "").trim()) || typeof pos !== "number") return null;
  const v = String(idx).trim();
  const fn = enclosingFunction(m.functions, pos);
  const from = fn ? fn.start : Math.max(0, pos - 4000);
  const re = new RegExp("\\bfor\\s*\\(\\s*(?:(?:const\\s+)?(?:unsigned\\s+)?(?:int|uint8_t|uint16_t|byte|size_t|short|long|auto)\\s+)?" + v + "\\s*=\\s*([^;]+);\\s*" + v + "\\s*(<=|<|!=)\\s*([^;]+);", "g");
  let last = null;
  for (const lm of m.code.slice(from, pos).matchAll(re)) last = lm;
  if (!last) return null;
  const a = evalExpr(last[1], nm => numberOf(m, nm));
  const b = evalExpr(last[3], nm => numberOf(m, nm));
  if (a === null || b === null) return null;
  const hi = last[2] === "<=" ? b : b - 1;
  const outR = [];
  for (let k = a; k <= hi && outR.length < 256; k++) outR.push(k);
  return outR;
}

// Pin expression resolution: resolvePinExpr(m, raw, symbolOverride, seen, rctx) -> { pins: [{key, symbol, aliases?}], unresolved: [text] }.
// Each resolver below handles one expression form and returns a result, or null when the form does not apply.
// q = the resolution request: { override (symbol to report instead), seen (identifiers being expanded), rctx ({pos} | null) }.
const emptyResolution = () => ({ pins: [], unresolved: [] });
function mergeResolution(res, r) { res.pins.push(...r.pins); res.unresolved.push(...r.unresolved); }
function pushPinNumber(res, num, sym, override) {
  if (typeof num === "number" && Number.isInteger(num) && num >= 0 && num < 1000) res.pins.push({ key: String(num), symbol: override || sym });
  else res.unresolved.push(override || sym);
}
function unwrapParens(e) {
  for (let guard = 0; guard < 4 && /^\(([\s\S]*)\)$/.test(e); guard++) {
    const inner = e.slice(1, -1);
    let d = 0, ok = true;
    for (const ch of inner) { if (ch === "(") d++; else if (ch === ")") { d--; if (d < 0) { ok = false; break; } } }
    if (!ok || d !== 0) break;
    e = inner.trim();
  }
  return e;
}
function topLevelQuestion(e) {
  let d = 0;
  for (let i = 0; i < e.length; i++) {
    const ch = e[i];
    if ("([{".includes(ch)) d++; else if (")]}".includes(ch)) d--; else if (ch === "?" && d === 0) return i;
  }
  return -1;
}
function resolveTernary(m, e, q) {
  const qIdx = topLevelQuestion(e);
  if (qIdx <= 0) return null;
  const parts = splitTopLevel(e.slice(qIdx + 1), ":");
  if (parts.length < 2) return null;
  const res = emptyResolution();
  [parts[0], parts.slice(1).join(":")].forEach(br => mergeResolution(res, resolvePinExpr(m, br, null, q.seen, q.rctx)));
  return res;
}
function resolveInterruptWrapper(m, e, q) {
  const mt = e.match(/^digitalPinToInterrupt\s*\(([\s\S]*)\)$/);
  return mt ? resolvePinExpr(m, mt[1], q.override, q.seen, q.rctx) : null;
}
// Element indices `inst[idxExpr]` may refer to: a constant, the enclosing for-loop range, or every element.
function structIndices(m, inst, idxExpr, q) {
  if (!inst.isArray || idxExpr === undefined) return [0];
  const iv = evalExpr(idxExpr, nm => numberOf(m, nm));
  return (iv !== null) ? [iv] : (loopRange(m, idxExpr, q.rctx && q.rctx.pos) || inst.elements.map((_, k) => k));
}
// struct pin table member: ch[i].pumpPin / cfg.pin / ch->pumpPin
function resolveStructMember(m, e, q) {
  const mt = e.match(/^([A-Za-z_]\w*)\s*(?:\[([\s\S]*?)\])?\s*(?:\.|->)\s*([A-Za-z_]\w*)$/);
  if (!mt || !m.structInstances[mt[1]]) return null;
  const res = emptyResolution();
  const inst = m.structInstances[mt[1]];
  const mem = mt[3];
  structIndices(m, inst, mt[2], q).forEach(k => {
    const el = inst.elements[k];
    if (!el || el[mem] === undefined) return;
    const sym = inst.isArray ? `${mt[1]}[${k}].${mem}` : `${mt[1]}.${mem}`;
    const r = resolvePinExpr(m, el[mem], null, new Set(q.seen), q.rctx);
    r.pins.forEach(pp => res.pins.push({ key: pp.key, symbol: q.override || sym, aliases: [pp.symbol].concat(pp.aliases || []).filter(x => x && x !== sym) }));
    if (r.unresolved.length && !r.pins.length) res.unresolved.push(q.override || sym);
  });
  return res;
}
function resolveLiteral(m, e, q) {
  const mt = e.match(/^GPIO_NUM_(\d+)$/);
  if (!mt && !/^(?:0[xX][0-9a-fA-F]+|\d+)[uUlL]*$/.test(e)) return null;
  const res = emptyResolution();
  pushPinNumber(res, mt ? parseInt(mt[1], 10) : numLiteral(e), e, q.override);
  return res;
}
function resolveAnalogName(m, e, q) {
  if (!/^A(\d+)$/.test(e)) return null;
  const res = emptyResolution();
  if (m.spec.analog[e] !== undefined) pushPinNumber(res, m.spec.analog[e], e, q.override);
  else if (!m.symRaw[e]) res.pins.push({ key: e, symbol: q.override || e });
  else mergeResolution(res, resolvePinExpr(m, m.symRaw[e].raw, q.override || e, q.seen));
  return res;
}
function resolveArrayElement(m, e, q) {
  const mt = e.match(/^([A-Za-z_]\w*)\s*\[([\s\S]*)\]$/);
  if (!mt || !m.arrays[mt[1]]) return null;
  const res = emptyResolution();
  const idx = evalExpr(mt[2], nm => numberOf(m, nm));
  const els = m.arrays[mt[1]];
  const ks = (idx !== null && els[idx] !== undefined) ? [idx] : (loopRange(m, mt[2], q.rctx && q.rctx.pos) || els.map((_, k) => k));
  ks.forEach(k => {
    if (els[k] === undefined) return;
    mergeResolution(res, resolvePinExpr(m, els[k], q.override || `${mt[1]}[${k}]`, q.seen, q.rctx));
  });
  return res;
}
function resolveIdentifier(m, e, q) {
  if (!/^[A-Za-z_]\w*$/.test(e)) return null;
  const res = emptyResolution();
  if (q.seen.has(e)) { res.unresolved.push(e); return res; }
  q.seen.add(e);
  if (m.symRaw[e]) {
    const r = resolvePinExpr(m, m.symRaw[e].raw, q.override || e, q.seen);
    mergeResolution(res, r);
    if (!r.pins.length && !r.unresolved.length) res.unresolved.push(q.override || e);
  } else if (m.arrays[e]) {
    m.arrays[e].forEach((el, k) => mergeResolution(res, resolvePinExpr(m, el, q.override || `${e}[${k}]`, q.seen)));
  } else if (m.spec.named[e] !== undefined) {
    pushPinNumber(res, m.spec.named[e], e, q.override);
  } else {
    res.unresolved.push(q.override || e);
  }
  return res;
}
function constantValue(m, nm) {
  if (numberOf(m, nm) !== null) return numberOf(m, nm);
  if (m.spec.named[nm] !== undefined) return m.spec.named[nm];
  return m.spec.analog[nm] !== undefined ? m.spec.analog[nm] : null;
}
function resolveArithmetic(m, e, q) {
  const res = emptyResolution();
  const v = evalExpr(e, nm => constantValue(m, nm));
  if (v !== null) pushPinNumber(res, v, e.replace(/\s+/g, ""), q.override);
  else res.unresolved.push(q.override || e.replace(/\s+/g, " "));
  return res;
}
const PIN_RESOLVERS = [resolveTernary, resolveInterruptWrapper, resolveStructMember, resolveLiteral, resolveAnalogName, resolveArrayElement, resolveIdentifier];
function resolvePinExpr(m, raw, symbolOverride, seen, rctx) {
  const e = unwrapParens(stripCasts(String(raw == null ? "" : raw)).trim());
  const q = { override: symbolOverride, seen: seen || new Set(), rctx };
  if (!e) return emptyResolution();
  for (const resolver of PIN_RESOLVERS) {
    const res = resolver(m, e, q);
    if (res) return res;
  }
  return resolveArithmetic(m, e, q);
}

// ---------- usage recording ----------
function pinEntry(pins, key, spec) {
  if (pins[key]) return pins[key];
  const num = /^\d+$/.test(key) ? parseInt(key, 10) : null;
  const label = (num !== null && spec.analogLabel[num] !== undefined) ? spec.analogLabel[num] : key;
  return (pins[key] = { pin: key, label, symbols: [], modes: [], reads: false, writes: false, lines: [], buses: [], implicit: true, onboard: true });
}
const addOnce = (list, v) => { if (v && !list.includes(v)) list.push(v); };
function mergeUse(e, info) {
  addOnce(e.symbols, info.symbol);
  (info.aliases || []).forEach(a => addOnce(e.symbols, a));
  addOnce(e.modes, info.mode);
  if (info.read) e.reads = true;
  if (info.write) e.writes = true;
  addOnce(e.lines, info.line);
  addOnce(e.buses, info.bus);
  if (!info.implicit) e.implicit = false;
  if (!info.onboard && info.symbol !== "LED_BUILTIN") e.onboard = false;
}
// Usage tracker: pins (key -> entry), unresolved expressions and pending parameter propagations.
//   addUse(key, info)                          record one use of a pin
//   use(expr, info, pos, allowPropagate)       resolve an expression and record it (unresolved -> defer or report)
//   defer(u, pos, info, depth, line)           an unresolved expression inside a helper: a parameter (`pin`,
//                                              `c.pumpPin`) is queued for the call sites; a local reference
//                                              (`PumpChannel &p = cond ? ch_a : ch_b;`) is expanded first.
function createUsageTracker(m, lineOf) {
  const t = { pins: Object.create(null), unresolved: [], pending: [] };
  t.addUse = (key, info) => mergeUse(pinEntry(t.pins, key, m.spec), info);
  t.addResolved = (r, info, line) => r.pins.forEach(pp => t.addUse(pp.key, Object.assign({}, info, { symbol: pp.symbol, aliases: pp.aliases, line })));
  t.defer = (u, pos, info, depth, line) => {
    const mm = String(u).match(/^([A-Za-z_]\w*)\s*((?:\[[^\]]*\])?\s*(?:(?:\.|->)\s*[A-Za-z_]\w*)?)$/);
    const fn = enclosingFunction(m.functions, pos);
    if (!mm || !fn) return false;
    const base = mm[1], suffix = (mm[2] || "").replace(/\s+/g, "");
    const pIdx = fn.params.indexOf(base);
    if (pIdx >= 0) { t.pending.push({ fn, pIdx, suffix, info, line, expr: u, depth: depth || 0 }); return true; }
    if (!suffix || (depth || 0) >= 3) return false;
    const lref = new RegExp("(?:&|\\*)\\s*" + base + "\\s*=\\s*([^;]+);").exec(m.code.slice(fn.start, pos));
    if (!lref) return false;
    let any = false;
    ternaryBranches(lref[1]).forEach(br => {
      const r = resolvePinExpr(m, br + suffix, null, null, { pos });
      if (r.pins.length) any = true;
      t.addResolved(r, info, line);
      r.unresolved.forEach(u2 => { if (t.defer(u2, pos, info, (depth || 0) + 1, line)) any = true; });
    });
    return any;
  };
  t.use = (expr, info, pos, allowPropagate) => {
    const r = resolvePinExpr(m, expr, null, null, { pos });
    const line = lineOf(pos);
    t.addResolved(r, info, line);
    r.unresolved.forEach(u => {
      if (allowPropagate !== false && t.defer(u, pos, info, 0, line)) return;
      t.unresolved.push({ expr: u, line, call: info.call || "" });
    });
    return r;
  };
  return t;
}

// ---------- call pass ----------
const CALL_RE = /\b([A-Za-z_]\w*)\s*(?:(?:\.|->)\s*([A-Za-z_]\w*)\s*)?\(/g;
// Every call / method call that is not a function definition header: { name, method, open, pos }.
function scanCalls(code, headerPositions) {
  const calls = [];
  for (const cm of code.matchAll(CALL_RE)) {
    if (headerPositions.has(cm.index)) continue;
    calls.push({ name: cm[1], method: cm[2] || null, open: cm.index + cm[0].length - 1, pos: cm.index });
  }
  return calls;
}
// fx = the extraction run: { m (model), t (usage tracker), lineOf, isEspLike, explicitBus }.
// Plain pin functions: the first argument is the pin, used with the given access.
const firstPinArg = access => (fx, c, a) => { if (a.length) fx.t.use(a[0], Object.assign({}, access, { call: c.name }), c.pos); };
const twoPinArgs = (first, second) => (fx, c, a) => {
  if (a.length < 2) return;
  fx.t.use(a[0], Object.assign({}, first, { call: c.name }), c.pos);
  fx.t.use(a[1], Object.assign({}, second, { call: c.name }), c.pos);
};
function pinModeCall(fx, c, a) {
  if (!a.length) return;
  const modeTok = (a[1] || "").trim();
  let mode = MODE_NORMALIZE[modeTok] || null;
  if (!mode && fx.m.symRaw[modeTok]) mode = MODE_NORMALIZE[String(fx.m.symRaw[modeTok].raw).trim()] || null;
  fx.t.use(a[0], { mode, call: c.name }, c.pos);
}
function gpioDirectionCall(fx, c, a) {
  if (a.length) fx.t.use(a[0], { mode: MODE_NORMALIZE[(a[1] || "").trim()] || null, call: c.name }, c.pos);
}
// attachInterrupt(n, …) on AVR takes the interrupt NUMBER; map it through the board's extInt table.
function attachInterruptCall(fx, c, a) {
  if (!a.length) return;
  const first = a[0].trim();
  const spec = fx.m.spec;
  if (/^digitalPinToInterrupt\s*\(/.test(first) || fx.isEspLike || !spec.extInt) { fx.t.use(first, { read: true, call: c.name }, c.pos); return; }
  const intNo = evalExpr(first, n2 => numberOf(fx.m, n2));
  if (intNo !== null && spec.extInt[intNo] !== undefined) fx.t.addUse(String(spec.extInt[intNo]), { read: true, symbol: "INT" + intNo, line: fx.lineOf(c.pos) });
  else fx.t.use(first, { read: true, call: c.name }, c.pos);
}
const PIN_FUNCTIONS = new Map(/** @type {Array<[string, Function]>} */ ([
  ["pinMode", pinModeCall],
  ...["digitalRead", "digitalReadFast", "pulseIn", "pulseInLong", "gpio_get_level"].map(n => [n, firstPinArg({ read: true })]),
  ...["digitalWrite", "digitalWriteFast", "digitalToggle", "gpio_set_level", "neopixelWrite", "rgbLedWrite"].map(n => [n, firstPinArg({ write: true })]),
  ...["analogRead", "analogReadMilliVolts", "adcAttachPin", "touchRead"].map(n => [n, firstPinArg({ read: true, mode: "ANALOG" })]),
  ["dacWrite", firstPinArg({ write: true, mode: "ANALOG" })],
  ...["analogWrite", "tone", "noTone", "ledcAttachPin", "ledcAttach", "ledcAttachChannel"].map(n => [n, firstPinArg({ write: true, mode: "PWM" })]),
  ["gpio_set_direction", gpioDirectionCall],
  ["gpio_pullup_en", firstPinArg({ mode: "INPUT_PULLUP" })],
  ["gpio_reset_pin", firstPinArg({})],
  ["attachInterrupt", attachInterruptCall],
  ["shiftOut", twoPinArgs({ write: true }, { write: true })],
  ["shiftIn", twoPinArgs({ read: true }, { write: true })]
]));

// Method calls: Serial.begin(…), Wire.setPins(…), SPI.begin(…), servo.attach(…), scale.begin(…).
function serialBegin(fx, c, line) {
  const obj = c.name;
  const a = parseArgsAt(fx.m.code, c.open);
  if (a.length >= 4 && /SERIAL_\d[NEO]\d/.test(a[1] || "")) {
    fx.t.use(a[2], { read: true, bus: obj + " RX", call: obj + ".begin" }, c.pos, false);
    fx.t.use(a[3], { write: true, bus: obj + " TX", call: obj + ".begin" }, c.pos, false);
  } else if (fx.m.spec.uart[obj]) {
    const u = fx.m.spec.uart[obj];
    fx.t.addUse(String(u.rx), { read: true, bus: obj + " RX", symbol: obj + " RX", line, onboard: !!u.onboard });
    fx.t.addUse(String(u.tx), { write: true, bus: obj + " TX", symbol: obj + " TX", line, onboard: !!u.onboard });
  }
}
function wireCall(fx, c, line) {
  const bus = c.name, meth = c.method, call = bus + "." + meth;
  const a = parseArgsAt(fx.m.code, c.open);
  const sda = { read: true, write: true, bus: bus + " SDA", call }, scl = { write: true, bus: bus + " SCL", call };
  if (meth === "setSDA" && a.length) { fx.t.use(a[0], sda, c.pos, false); fx.explicitBus.i2c[bus] = true; }
  else if (meth === "setSCL" && a.length) { fx.t.use(a[0], scl, c.pos, false); fx.explicitBus.i2c[bus] = true; }
  else if ((meth === "setPins" && a.length >= 2) || (meth === "begin" && fx.isEspLike && a.length >= 2)) {
    const off = (meth === "begin" && a.length >= 4) ? 1 : 0;
    fx.t.use(a[off], sda, c.pos, false);
    fx.t.use(a[off + 1], scl, c.pos, false);
    fx.explicitBus.i2c[bus] = true;
  } else if (meth === "begin") defaultWirePins(fx, bus, line);
}
// Wire.begin() without pins: the board's default SDA / SCL (unless set explicitly before)
function defaultWirePins(fx, bus, line) {
  const d = fx.m.spec.i2c[bus] || fx.m.spec.i2c.Wire;
  if (!d || fx.explicitBus.i2c[bus]) return;
  fx.t.addUse(String(d.sda), { read: true, write: true, bus: bus + " SDA", symbol: bus + " SDA", line });
  fx.t.addUse(String(d.scl), { write: true, bus: bus + " SCL", symbol: bus + " SCL", line });
}
function spiBegin(fx, c, line) {
  const obj = c.name;
  const a = parseArgsAt(fx.m.code, c.open);
  if (fx.isEspLike && a.length >= 3) {
    ["SCK", "MISO", "MOSI", "SS"].forEach((lbl, k) => { if (a[k]) fx.t.use(a[k], { read: lbl === "MISO", write: lbl !== "MISO", bus: obj + " " + lbl, call: obj + ".begin" }, c.pos, false); });
    fx.explicitBus.spi[obj] = true;
    return;
  }
  const d = fx.m.spec.spi[obj] || fx.m.spec.spi.SPI;
  if (!d) return;
  fx.t.addUse(String(d.sck), { write: true, bus: obj + " SCK", symbol: obj + " SCK", line });
  fx.t.addUse(String(d.miso), { read: true, bus: obj + " MISO", symbol: obj + " MISO", line });
  fx.t.addUse(String(d.mosi), { write: true, bus: obj + " MOSI", symbol: obj + " MOSI", line });
}
const servoAttach = (fx, c, a) => { if (a.length) fx.t.use(a[0], { write: true, mode: "PWM", call: c.name + ".attach" }, c.pos); };
const hx711Begin = twoPinArgs({ read: true }, { write: true });
const isSerialObject = (obj, objType) => /^Serial\d*$/.test(obj) || objType === "HardwareSerial";
const isWireObject = (obj, objType) => /^Wire\d*$/.test(obj) || objType === "TwoWire";
const isSpiObject = (obj, objType) => /^(?:SPI|HSPI|VSPI|FSPI)\d*$/.test(obj) || objType === "SPIClass";
const WIRE_METHODS = new Set(["begin", "setPins", "setSDA", "setSCL"]);
function recordMethodCall(fx, c) {
  const obj = c.name, meth = c.method;
  const objType = fx.m.objects[obj] ? fx.m.objects[obj].type : null;
  const line = fx.lineOf(c.pos);
  if (meth === "begin" && isSerialObject(obj, objType)) serialBegin(fx, c, line);
  else if (isWireObject(obj, objType) && WIRE_METHODS.has(meth)) wireCall(fx, c, line);
  else if (isSpiObject(obj, objType) && meth === "begin") spiBegin(fx, c, line);
  else if (objType === "Servo" && meth === "attach") servoAttach(fx, c, parseArgsAt(fx.m.code, c.open));
  else if (objType === "HX711" && meth === "begin") hx711Begin(fx, { name: obj + ".begin", pos: c.pos }, parseArgsAt(fx.m.code, c.open));
}
function recordCall(fx, c) {
  if (c.method) { recordMethodCall(fx, c); return; }
  const handler = PIN_FUNCTIONS.get(c.name);
  if (handler) handler(fx, c, parseArgsAt(fx.m.code, c.open));
}

// library constructors: SoftwareSerial ss(10, 11); Servo s; DHT dht(4, DHT22); …
function recordConstructors(fx) {
  Object.keys(fx.m.objects).forEach(name => {
    const o = fx.m.objects[name];
    const map = CTOR_PINS[o.type];
    if (!map || !o.argsText) return;
    const a = parseArgsAt(o.argsText, 0);
    const info = { call: o.type };
    if (map === "all") a.forEach(x => fx.t.use(x, Object.assign({ write: true }, info), o.pos, false));
    else if (map === "from1") a.slice(1).forEach(x => fx.t.use(x, Object.assign({ write: true }, info), o.pos, false));
    else map.forEach(mp => { if (a[mp.i] !== undefined) fx.t.use(a[mp.i], { read: !!mp.read, write: !!mp.write, mode: mp.mode || null, bus: mp.bus || null, call: o.type }, o.pos, false); });
  });
}

// bus pins implied by #include <Wire.h> / <SPI.h> (libraries call begin() internally)
function recordImplicitBuses(fx, includes) {
  const spec = fx.m.spec, t = fx.t;
  const incLower = includes.map(s => s.toLowerCase());
  if (incLower.includes("wire.h") && spec.i2c.Wire && !fx.explicitBus.i2c.Wire) {
    t.addUse(String(spec.i2c.Wire.sda), { read: true, write: true, bus: "Wire SDA", symbol: "Wire SDA", implicit: true });
    t.addUse(String(spec.i2c.Wire.scl), { write: true, bus: "Wire SCL", symbol: "Wire SCL", implicit: true });
  }
  if (incLower.includes("spi.h") && spec.spi.SPI && !fx.explicitBus.spi.SPI) {
    t.addUse(String(spec.spi.SPI.sck), { write: true, bus: "SPI SCK", symbol: "SPI SCK", implicit: true });
    t.addUse(String(spec.spi.SPI.miso), { read: true, bus: "SPI MISO", symbol: "SPI MISO", implicit: true });
    t.addUse(String(spec.spi.SPI.mosi), { write: true, bus: "SPI MOSI", symbol: "SPI MOSI", implicit: true });
  }
}

// ---------- parameter propagation (up to 3 call levels): pin / struct element passed into helper functions ----------
// Resolve pending parameter `pd` at one call site c; true when it produced a pin or a further propagation.
function propagateToCall(fx, pd, c) {
  if (c.method || c.name !== pd.fn.name) return false;
  const a = parseArgsAt(fx.m.code, c.open);
  if (a[pd.pIdx] === undefined) return false;
  const t = fx.t;
  const r = resolvePinExpr(fx.m, a[pd.pIdx].replace(/^&\s*/, "") + (pd.suffix || ""), null, null, { pos: c.pos });
  let any = r.pins.length > 0;
  t.addResolved(r, pd.info, fx.lineOf(c.pos));
  if ((pd.depth || 0) >= 3) return any;
  r.unresolved.forEach(u => {
    const before = t.pending.length;
    if (!t.defer(u, c.pos, pd.info, (pd.depth || 0) + 1, pd.line)) return;
    any = true;
    for (let j = before; j < t.pending.length; j++) if (t.pending[j].expr === u) t.pending[j].expr = pd.expr;
  });
  return any;
}
function propagateParameters(fx, calls) {
  const t = fx.t;
  const doneKeys = new Set();
  for (let qi = 0; qi < t.pending.length && qi < 2000; qi++) {
    const pd = t.pending[qi];
    const k = pd.fn.name + "#" + pd.pIdx + "#" + (pd.suffix || "") + "#" + JSON.stringify(pd.info);
    if (doneKeys.has(k)) continue;
    doneKeys.add(k);
    let any = false;
    calls.forEach(c => { if (propagateToCall(fx, pd, c)) any = true; });
    if (!any) t.unresolved.push({ expr: pd.expr, line: pd.line, call: pd.info.call || "" });
  }
}

// ---------- validation against the board pin catalogue ----------
function pinWarning(spec, key, e) {
  const line = e.lines[0] || null;
  if (!/^\d+$/.test(key)) {
    return spec.known ? { code: "FW_PIN_INVALID", severity: "error", pin: key, symbol: e.symbols[0] || key, line, text: `Pin ${key} (${e.symbols[0] || key}) is not available on ${spec.label}.` } : null;
  }
  const num = parseInt(key, 10);
  const sym = e.symbols[0] || key;
  if (spec.known && spec.validSet && !spec.validSet.has(num)) {
    return { code: "FW_PIN_INVALID", severity: "error", pin: key, symbol: sym, line, text: `Pin ${key} (${sym}) is not a valid GPIO on ${spec.label}.` };
  }
  if (spec.flashSet.has(num)) {
    return { code: "FW_PIN_FLASH", severity: "error", pin: key, symbol: sym, line, text: `GPIO ${key} (${sym}) is connected to the SPI flash on most ${spec.familyLabel} modules and must not be used.` };
  }
  if (spec.inputOnlySet.has(num) && (e.writes || e.modes.includes("OUTPUT") || e.modes.includes("PWM"))) {
    return { code: "FW_PIN_INPUT_ONLY", severity: "warning", pin: key, symbol: sym, line, text: `GPIO ${key} (${sym}) is input-only on ${spec.familyLabel} but the firmware drives it.` };
  }
  return null;
}
// Sorts each pin's lines (in place) and returns the pin warnings, then FW_BOARD_UNKNOWN.
function validatePins(spec, pins, boardId) {
  const warnings = [];
  Object.keys(pins).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0)).forEach(key => {
    const e = pins[key];
    e.lines.sort((x, y) => x - y);
    const w = pinWarning(spec, key, e);
    if (w) warnings.push(w);
  });
  if (!spec.known) {
    warnings.push({ code: "FW_BOARD_UNKNOWN", severity: "info", text: `Pin validation skipped: no pin catalogue for board "${boardId || "?"}".` });
  }
  return warnings;
}
function unresolvedWarnings(unresolved) {
  const out = [];
  const seenUnres = new Set();
  unresolved.forEach(u => {
    const k = u.expr + "@" + u.line;
    if (seenUnres.has(k) || seenUnres.size >= 20) return;
    seenUnres.add(k);
    out.push({ code: "FW_PIN_UNRESOLVED", severity: "info", line: u.line, text: `Pin expression "${u.expr}" in ${u.call || "a pin call"} (line ${u.line}) could not be resolved to a pin number.` });
  });
  return out;
}

// ---------- public result ----------
function publicDefines(m, defines) {
  const out = {};
  Object.keys(defines).forEach(nm => {
    const raw = defines[nm];
    if (/^"/.test(raw)) { out[nm] = "<string>"; return; }
    const v = numberOf(m, nm);
    out[nm] = (v !== null) ? v : raw;
  });
  return out;
}
function numericSymbols(m) {
  const constants = {}, globals = {};
  Object.keys(m.symRaw).forEach(nm => {
    const ent = m.symRaw[nm];
    if (ent.kind === "define") return;
    const v = numberOf(m, nm);
    if (v === null) return;
    if (ent.kind === "const") constants[nm] = v; else globals[nm] = v;
  });
  return { constants, globals };
}
function structSummary(structInstances) {
  return Object.keys(structInstances).reduce((o, nm) => { o[nm] = { type: structInstances[nm].type, count: structInstances[nm].elements.length }; return o; }, {});
}


// Look up a numeric firmware parameter by the first matching name (#define, const or global initialiser).
export function firmwareNumber(usage, names, fallback) {
  if (!usage) return fallback;
  const list = Array.isArray(names) ? names : [names];
  for (const nm of list) {
    const v = (typeof usage.defines[nm] === "number") ? usage.defines[nm]
      : (usage.constants[nm] !== undefined ? usage.constants[nm] : usage.globals[nm]);
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return fallback;
}
const declaredSets = new WeakMap();
export function firmwareDeclares(usage, name) {
  if (!usage) return false;
  let set = declaredSets.get(usage);
  if (!set) { set = new Set(usage.declared || []); declaredSets.set(usage, set); }
  return set.has(name);
}
const symbolPinMaps = new WeakMap();
// Pin (string key) that the firmware uses for one of the given symbols, or null.
export function firmwarePinForSymbols(usage, symbols) {
  if (!usage) return null;
  let map = symbolPinMaps.get(usage);
  if (!map) {
    map = Object.create(null);
    Object.keys(usage.pins).forEach(k => usage.pins[k].symbols.forEach(s => { if (map[s] === undefined) map[s] = k; }));
    symbolPinMaps.set(usage, map);
  }
  for (const s of (Array.isArray(symbols) ? symbols : [symbols])) if (map[s] !== undefined) return map[s];
  return null;
}

// ------------------------------------------------- part -> firmware mapping
function isMcuPartLike(part) {
  if (!part) return false;
  if (typeof root.isMcuBoardPart === "function") { try { return !!root.isMcuBoardPart(part); } catch (e) { /* fall through */ } }
  const t = String(part.type || "").toLowerCase();
  return part.id === "mcu1" || part.id === "esp_bridge" || /arduino|esp32|pico|nucleo|stm32|attiny/.test(t);
}
const isEspType = t => /esp32/.test(String(t || "").toLowerCase());
const baseName = p => String(p).split(/[\\/]/).pop();
// Firmware named `fname` from node.ino_files, or from the node's main / companion firmware fields.
function firmwareByName(node, files, fname) {
  const f = String(fname || "").split(/[\\/]/).pop();
  if (!f) return null;
  const it = files.find(x => x && x.filename === f);
  if (it && it.content) return { filename: f, code: it.content, boardId: it.board_id || "", role: it.role || "" };
  if (f === String(node.ino_file || "").split(/[\\/]/).pop() && node.ino_content) return { filename: f, code: node.ino_content, boardId: node.board_id || "", role: "mcu" };
  if (f === String(node.companion_ino_file || "").split(/[\\/]/).pop() && node.companion_ino_content) return { filename: f, code: node.companion_ino_content, boardId: "", role: "bridge" };
  return null;
}
const activeFirmwareFile = (files, role) => files.find(x => x && x.active && x.role === role && x.content) || null;
// The MCU that runs the node's main firmware: same board type, else a non-ESP pair, else an ESP for an ESP node.
function primaryMcuOf(mcus, nodeBoard) {
  return mcus.find(p => String(p.type || "") === nodeBoard)
    || mcus.find(p => !isEspType(p.type) && !isEspType(nodeBoard))
    || (isEspType(nodeBoard) ? mcus.find(p => isEspType(p.type)) : null)
    || mcus[0] || null;
}
function mainFirmware(node, files, part, nodeBoard) {
  const it = activeFirmwareFile(files, "mcu");
  const code = node.ino_content || (it && it.content) || "";
  if (!code) return null;
  return { filename: baseName(node.ino_file || (it && it.filename) || "firmware.ino"), code, boardId: nodeBoard || part.type, role: "mcu" };
}
// Companion (bridge) firmware belongs to the first ESP that is not the primary MCU.
function bridgeFirmware(node, files, part, mcus, primary) {
  const otherEsp = mcus.filter(p => p.id !== (primary && primary.id) && isEspType(p.type));
  if (otherEsp.length && otherEsp[0].id !== part.id) return null;
  const it = activeFirmwareFile(files, "bridge");
  const code = node.companion_ino_content || (it && it.content) || "";
  if (!code) return null;
  return { filename: baseName(node.companion_ino_file || (it && it.filename) || "bridge.ino"), code, boardId: (it && it.board_id) || part.type, role: "bridge" };
}
// Uses the project-tree node convention: role "mcu" -> node.ino_file/ino_content (board node.board_id),
// role "bridge" -> node.companion_ino_file/companion_ino_content. part.attrs.firmware / ino_file overrides.
export function resolvePartFirmware(part, node, parts) {
  if (!part || !node) return null;
  const files = Array.isArray(node.ino_files) ? node.ino_files : [];
  const attrs = part.attrs || {};
  const explicit = attrs.firmware || attrs.ino_file || attrs.fw_file;
  if (explicit) { const r = firmwareByName(node, files, explicit); if (r) return r; }
  const mcus = (Array.isArray(parts) ? parts : []).filter(isMcuPartLike);
  const nodeBoard = String(node.board_id || "");
  const primary = primaryMcuOf(mcus, nodeBoard);
  if (primary && primary.id === part.id) return mainFirmware(node, files, part, nodeBoard);
  if (isEspType(part.type) && (node.companion_ino_content || activeFirmwareFile(files, "bridge"))) return bridgeFirmware(node, files, part, mcus, primary);
  return null;
}

// ------------------------------------------------- firmware Check run (ERC-FW-001..003)
// partId -> Set(pinName) of every wired connection point
function wiredPinsByPart(conns) {
  const wired = Object.create(null);
  conns.forEach(c => {
    if (!Array.isArray(c)) return;
    [c[0], c[1]].forEach(ep => {
      const s = String(ep || "");
      const idx = s.indexOf(":");
      if (idx <= 0) return;
      const pid = s.slice(0, idx), pin = s.slice(idx + 1);
      (wired[pid] || (wired[pid] = new Set())).add(pin);
    });
  });
  return wired;
}
// GPIO key -> [connection-point names] for the wired pins of one part
function wiredGpioOf(wiredSet, spec) {
  const out = Object.create(null);
  Array.from(wiredSet || []).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0)).forEach(pinName => {
    const g = mapPinNameToGpio(pinName, spec);
    if (g === null) return;
    (out[g] || (out[g] = [])).push(pinName);
  });
  return out;
}
// chk = the firmware check of one MCU part: { part, tag, file, spec, usage, wiredGpio }
function wiredButUndeclared(chk) {
  const out = [];
  Object.keys(chk.wiredGpio).forEach(g => {
    if (chk.usage.pins[g]) return;
    chk.wiredGpio[g].forEach(pinName => {
      out.push({ severity: "warning", code: "ERC-FW-001", deviceTag: chk.tag, pin: pinName, partId: chk.part.id, firmware: chk.file,
        text: `Connection point ${chk.tag}:${pinName} is wired in the schematic but not declared in firmware ${chk.file}.` });
    });
  });
  return out;
}
function invalidPinMessages(chk, badPins) {
  const out = [];
  (chk.usage.warnings || []).forEach(w => {
    if (w.code !== "FW_PIN_INVALID" && w.code !== "FW_PIN_FLASH") return;
    badPins.add(String(w.pin));
    const why = (w.code === "FW_PIN_FLASH")
      ? `GPIO ${w.pin} is an SPI-flash pin on most ${chk.spec.familyLabel} modules`
      : `it is not a valid GPIO on ${chk.spec.label}`;
    out.push({ severity: "error", code: "ERC-FW-003", deviceTag: chk.tag, pin: String(w.pin), partId: chk.part.id, firmware: chk.file, line: w.line || null,
      text: `Firmware ${chk.file} uses pin ${w.pin} (${w.symbol}) on ${chk.tag}, but ${why}.` });
  });
  return out;
}
function declaredButUnwired(chk, badPins) {
  const out = [];
  Object.keys(chk.usage.pins).forEach(g => {
    const e = chk.usage.pins[g];
    if (chk.wiredGpio[g] || badPins.has(g) || e.implicit || e.onboard) return;
    out.push({ severity: "info", code: "ERC-FW-002", deviceTag: chk.tag, pin: e.label, partId: chk.part.id, firmware: chk.file, line: e.lines[0] || null,
      text: `Firmware ${chk.file} declares pin ${e.label} (${e.symbols[0] || e.label}) but no wire is connected to ${chk.tag}:${e.label}.` });
  });
  return out;
}
function partFirmwareMessages(part, fw, wiredSet, o) {
  let specBoard = String(part.type || "");
  if (resolveBoardPinSpec(specBoard).familyKey === "unknown" && fw.boardId) specBoard = fw.boardId;
  const spec = resolveBoardPinSpec(specBoard);
  const usage = extractFirmwarePinUsage(fw.code, specBoard);
  let tag = part.id;
  try { tag = (o.designator ? o.designator(part) : "") || part.id; } catch (e) { tag = part.id; }
  const chk = { part, tag, file: fw.filename || "firmware.ino", spec, usage, wiredGpio: wiredGpioOf(wiredSet, spec) };
  const badPins = new Set();
  return wiredButUndeclared(chk).concat(invalidPinMessages(chk, badPins), declaredButUnwired(chk, badPins));
}
// opts: { resolveFirmware(part) -> {filename, code, boardId} | null, designator(part) -> "-U1" }
export function buildFirmwarePinErcMessages(schematic, opts) {
  const out = [];
  if (!schematic || !Array.isArray(schematic.parts)) return out;
  const o = opts || {};
  const wired = wiredPinsByPart(Array.isArray(schematic.connections) ? schematic.connections : []);
  schematic.parts.filter(isMcuPartLike).forEach(part => {
    let fw = null;
    try { fw = o.resolveFirmware ? o.resolveFirmware(part) : null; } catch (e) { fw = null; }
    if (!fw || !fw.code) return;
    out.push(...partFirmwareMessages(part, fw, wired[part.id], o));
  });
  return out;
}

export const SIMIDE_GLOBALS = Object.freeze({
  simideExtractFirmwarePinUsage: extractFirmwarePinUsage,
  simideResolveBoardPinSpec: resolveBoardPinSpec,
  simideMapBoardPinNameToGpio: mapPinNameToGpio,
  simideFirmwareNumber: firmwareNumber,
  simideFirmwareDeclares: firmwareDeclares,
  simideFirmwarePinForSymbols: firmwarePinForSymbols,
  simideResolvePartFirmware: resolvePartFirmware,
  simideBuildFirmwarePinErcMessages: buildFirmwarePinErcMessages,
  SIMIDE_BOARD_PIN_FAMILIES: BOARD_PIN_FAMILIES
});
