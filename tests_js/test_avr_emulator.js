// P136 (EMU-AVR8JS): the real ATmega2560 binary of tests_js/fixtures/avr_mega_selftest.ino (compiled with arduino-cli,
// arduino:avr:mega) runs in src/04f on the vendored avr8js: timer0 vector (millis), USART0 + USART2 (Mega addresses),
// EEPROM, TWI RTC, pull-ups, HC-SR04 echo, GPIO events.
"use strict";
const { esmScript } = require("./esm_source.js");
const fs = require("fs"),
  path = require("path"),
  assert = require("assert");
const ROOT = path.join(__dirname, "..");
global.window = {};
new Function(
  "window",
  fs.readFileSync(path.join(ROOT, "assets/vendor/avr8js/avr8js.js"), "utf8") + "\nwindow.simideAvr8jsFactory = simideAvr8jsFactory;",
)(window);
new Function("window", esmScript(fs.readFileSync(path.join(ROOT, "src/04f_avr_emulator.js"), "utf8")))(window);
const avr = window.simideAvr8jsFactory();
const ev = [];
let serial = "";
const rt = window.simideAvrRuntime(avr, (m) => {
  ev.push(m);
  if (m.ev === "serial") serial += m.text;
});
rt.load(fs.readFileSync(path.join(__dirname, "fixtures/avr_mega_selftest.hex"), "utf8"), "simide-arduino-mega");
rt.input({ sensors: [{ trig: 22, echo: 23, us: 95 * 58 }] }); // A0 (pin 54) left floating: its pull-up must read HIGH
rt.run(16e6 * 0.6);
rt.input({ rx: { port: 2, hex: Buffer.from("PONG\n").toString("hex") } });
rt.run(16e6 * 0.8);
const s = serial.replace(/\r/g, "");
assert.ok(/eeprom=123456/.test(s), "EEPROM put/get: " + s.slice(0, 200));
assert.ok(/rtc=ok/.test(s) && /year=20\d\d/.test(s), "DS3231 over TWI: " + s.slice(0, 200));
const cm = Number((s.match(/cm=(\d+)/) || [])[1]);
assert.ok(cm >= 90 && cm <= 98, "pulseIn echo ~95 cm, got " + cm);
const ms = (s.match(/ms=(\d+)/g) || []).map((x) => Number(x.slice(3)));
assert.ok(ms.length >= 4 && ms[0] === 250 && ms[1] === 500, "millis() from Timer0 overflow vector: " + ms.join(","));
assert.ok(/rx2=PONG/.test(s), "USART2 receive");
const u = ev
  .filter((e) => e.ev === "uart" && e.port === 2)
  .map((e) => Buffer.from(e.hex, "hex").toString())
  .join("");
assert.ok(u.includes("HELLO"), "USART2 transmit");
assert.ok(
  ev.some((e) => e.ev === "uart_begin" && e.port === 0 && e.baud === 115200),
  "Serial baud reported as the standard rate",
);
assert.ok(
  ev.some((e) => e.ev === "gpio" && e.pin === 26 && e.v === 1),
  "A0 pull-up reads HIGH → pin 26 HIGH",
);
assert.ok(ev.filter((e) => e.ev === "gpio" && e.pin === 13).length >= 3, "LED pin 13 toggles");
console.log("test_avr_emulator: OK (" + ms.length + " ticks, cm=" + cm + ")");
