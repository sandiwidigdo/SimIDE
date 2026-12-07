import "./04e_live_circuit_fx.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SimideAvrTwin, simideAvrBoardSpec, simideAvrWorkerSource;
function simideBind__(name, value) {
  switch (name) {
    case "SimideAvrTwin":
      SimideAvrTwin = value;
      break;
    case "simideAvrBoardSpec":
      simideAvrBoardSpec = value;
      break;
    case "simideAvrWorkerSource":
      simideAvrWorkerSource = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 04f: AVR binary emulator (EMU-AVR8JS, Request 136)
// --------------------------------------------------------------------------------------------------
// Purpose: run the REAL compiled firmware (.hex from arduino-cli, /sim/avr/hex) of an ATmega2560 (Mega) or ATmega328P
//   (Uno / Nano) instruction by instruction with avr8js (MIT, assets/vendor/avr8js), inside a Web Worker so the Canvas
//   tick is never blocked. Every library works unchanged (no shims) and timing / int sizes / overflows are those of the
//   chip. Used by the firmware twin client (src/04e) when an AVR twin cannot be built, or on request (accurate mode).
// Emulated: CPU at 16 MHz (real-time paced), GPIO ports (Mega A–L, Uno B–D), Timer0/1/2, USART0–3 (Mega) / USART0,
//   ADC, EEPROM, watchdog, TWI with a DS3231/DS1307 RTC (host clock) and ACK-only displays (0x3C / 0x3D), HC-SR04 style
//   echo pulses fed from the Canvas. Not emulated (yet): Timer3/4/5 PWM, pin-change / external interrupts on the Mega.
// Event stream = the host twin's ({ev:"gpio"|"mode"|"serial"|"uart"|"uart_begin"|"ready"}) so src/04e treats both alike.
// Main globals: window.SimideAvrTwin, window.simideAvrBoardSpec, window.simideAvrWorkerSource.
(function () {
  "use strict";

  // ---- runs inside the worker (also unit-testable in Node: simideAvrRuntime(avr8js, post)) ----
  function simideAvrRuntime(avr, post) {
    const MEGA_PINS = ["E0", "E1", "E4", "E5", "G5", "E3", "H3", "H4", "H5", "H6", "B4", "B5", "B6", "B7", "J1", "J0", "H1", "H0", "D3", "D2",
      "D1", "D0", "A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "C7", "C6", "C5", "C4", "C3", "C2", "C1", "C0", "D7", "G2", "G1", "G0", "L7",
      "L6", "L5", "L4", "L3", "L2", "L1", "L0", "B3", "B2", "B1", "B0", "F0", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "K0", "K1", "K2", "K3",
      "K4", "K5", "K6", "K7"];
    const UNO_PINS = ["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7", "B0", "B1", "B2", "B3", "B4", "B5", "C0", "C1", "C2", "C3", "C4", "C5"];
    const v = n => n * 2; // vector number -> word address
    const MEGA = {
      // sram + 0x100: the extended I/O space (0x100–0x1FF) moves SRAM to 0x200–0x21FF (stack starts at 0x21FF)
      flash: 262144, sram: 8192 + 0x100, pins: MEGA_PINS, ports: "ABCDEFGHJKL",
      timers: [
        Object.assign({}, avr.timer0Config, { compAInterrupt: v(21), compBInterrupt: v(22), ovfInterrupt: v(23), compPortA: avr.portBConfig.PORT, compPinA: 7, compPortB: avr.portGConfig.PORT, compPinB: 5 }),
        Object.assign({}, avr.timer1Config, { captureInterrupt: v(16), compAInterrupt: v(17), compBInterrupt: v(18), ovfInterrupt: v(20), compPortA: avr.portBConfig.PORT, compPinA: 5, compPortB: avr.portBConfig.PORT, compPinB: 6 }),
        Object.assign({}, avr.timer2Config, { compAInterrupt: v(13), compBInterrupt: v(14), ovfInterrupt: v(15), compPortA: avr.portBConfig.PORT, compPinA: 4, compPortB: avr.portHConfig.PORT, compPinB: 6 })
      ],
      usarts: [
        Object.assign({}, avr.usart0Config, { rxCompleteInterrupt: v(25), dataRegisterEmptyInterrupt: v(26), txCompleteInterrupt: v(27) }),
        { rxCompleteInterrupt: v(36), dataRegisterEmptyInterrupt: v(37), txCompleteInterrupt: v(38), UCSRA: 0xc8, UCSRB: 0xc9, UCSRC: 0xca, UBRRL: 0xcc, UBRRH: 0xcd, UDR: 0xce },
        { rxCompleteInterrupt: v(51), dataRegisterEmptyInterrupt: v(52), txCompleteInterrupt: v(53), UCSRA: 0xd0, UCSRB: 0xd1, UCSRC: 0xd2, UBRRL: 0xd4, UBRRH: 0xd5, UDR: 0xd6 },
        { rxCompleteInterrupt: v(54), dataRegisterEmptyInterrupt: v(55), txCompleteInterrupt: v(56), UCSRA: 0x130, UCSRB: 0x131, UCSRC: 0x132, UBRRL: 0x134, UBRRH: 0x135, UDR: 0x136 }
      ],
      adc: Object.assign({}, avr.adcConfig, { adcInterrupt: v(29), numChannels: 16 }),
      eeprom: Object.assign({}, avr.eepromConfig, { eepromReadyInterrupt: v(30) }), eepromSize: 4096,
      twi: Object.assign({}, avr.twiConfig, { twiInterrupt: v(39) }),
      watchdog: Object.assign({}, avr.watchdogConfig, { watchdogInterrupt: v(12) }),
      plainPorts: true // Mega INT / PCINT vectors differ from the 328P tables: no pin interrupts (documented limit)
    };
    const UNO = {
      flash: 32768, sram: 2048, pins: UNO_PINS, ports: "BCD",
      timers: [avr.timer0Config, avr.timer1Config, avr.timer2Config], usarts: [avr.usart0Config],
      adc: avr.adcConfig, eeprom: avr.eepromConfig, eepromSize: 1024, twi: avr.twiConfig, watchdog: avr.watchdogConfig, plainPorts: false
    };
    const FREQ = 16e6;
    let cpu = null, spec = null, ports = {}, usarts = [], adc = null, twi = null, running = false, t0 = 0, cyc0 = 0, timer = null;
    const lastLevel = {}, lastMode = {}, txBuf = ["", "", "", ""], rxQueue = [[], [], [], []], baudSent = {};
    let sensors = [], lastStat = 0, statCyc = 0;
    const driven = new Set(); // pins SimIDE drives from the Canvas (switches, sensors); the rest float / use pull-ups

    function parseHex(text, size) {
      const bytes = new Uint8Array(size);
      let base = 0;
      String(text || "").split(/\r?\n/).forEach(line => {
        if (line[0] !== ":") return;
        const n = parseInt(line.substr(1, 2), 16), addr = parseInt(line.substr(3, 4), 16), type = parseInt(line.substr(7, 2), 16);
        if (type === 0) for (let i = 0; i < n; i++) { const a = base + addr + i; if (a < size) bytes[a] = parseInt(line.substr(9 + i * 2, 2), 16); }
        else if (type === 2) base = parseInt(line.substr(9, 4), 16) << 4;
        else if (type === 4) base = parseInt(line.substr(9, 4), 16) << 16;
      });
      return new Uint16Array(bytes.buffer);
    }
    function pinOf(port, bit) { return spec.pins.indexOf(port + bit); }
    function scanPort(letter) {
      const p = ports[letter];
      for (let bit = 0; bit < 8; bit++) {
        const pin = pinOf(letter, bit);
        if (pin < 0) continue;
        const st = p.pinState(bit); // 0 Low, 1 High, 2 Input, 3 InputPullUp
        const mode = st <= 1 ? "OUTPUT" : (st === 3 ? "INPUT_PULLUP" : "INPUT");
        if (lastMode[pin] !== mode) {
          lastMode[pin] = mode; post({ ev: "mode", pin, mode });
          // the internal pull-up of an input nobody drives reads HIGH (avr8js leaves undriven pins LOW)
          if (!driven.has(pin)) p.setPin(bit, mode === "INPUT_PULLUP");
        }
        if (mode === "OUTPUT") {
          const lv = st === 1 ? 1 : 0;
          if (lastLevel[pin] !== lv) { lastLevel[pin] = lv; post({ ev: "gpio", pin, v: lv, ms: Math.round(cpu.cycles / 16000) }); }
        }
      }
    }
    // HC-SR04 style sensors: a TRIG pulse makes ECHO high for the distance's round-trip time
    function onOutput(pin, lv) {
      sensors.forEach(s => {
        if (s.trig !== pin || lv !== 0 || !(s.us > 0)) return;
        cpu.addClockEvent(() => {
          setInput(s.echo, 1);
          cpu.addClockEvent(() => setInput(s.echo, 0), Math.round(s.us * 16));
        }, 16 * 450);
      });
    }
    function setInput(pin, lv) {
      driven.add(pin);
      const name = spec.pins[pin];
      if (!name || !ports[name[0]]) return;
      ports[name[0]].setPin(Number(name[1]), !!lv);
    }
    // TWI devices: DS3231 / DS1307 RTC at 0x68 (host clock, settable), ACK-only displays at 0x3C / 0x3D
    function twiDevices() {
      const bcd = n => ((Math.floor(n / 10) << 4) | (n % 10)) & 0xff, unbcd = b => (b >> 4) * 10 + (b & 15);
      let offsetS = 0, addr = -1, reg = 0, first = true;
      const rtcRegs = () => {
        const d = new Date(Date.now() + offsetS * 1000);
        const r = new Array(0x13).fill(0);
        r[0] = bcd(d.getSeconds()); r[1] = bcd(d.getMinutes()); r[2] = bcd(d.getHours()); r[3] = d.getDay() + 1; r[4] = bcd(d.getDate());
        r[5] = bcd(d.getMonth() + 1); r[6] = bcd(d.getFullYear() % 100); r[0x11] = 25; r[0x12] = 0; // temperature 25.00 °C
        return r;
      };
      let pending = null;
      return {
        start() { first = true; twi.completeStart(); },
        stop() { if (pending && pending.length >= 7) { // a time write: keep the offset
            const y = 2000 + unbcd(pending[6]), mo = unbcd(pending[5] & 0x1f) - 1, d = unbcd(pending[4]);
            const t = new Date(y, mo, d, unbcd(pending[2] & 0x3f), unbcd(pending[1]), unbcd(pending[0] & 0x7f));
            offsetS = Math.round((t.getTime() - Date.now()) / 1000);
          }
          pending = null; addr = -1; twi.completeStop(); },
        connectToSlave(a, write) { addr = a; first = true; twi.completeConnect(a === 0x68 || a === 0x3c || a === 0x3d); },
        writeByte(b) {
          if (addr === 0x68) { if (first) { reg = b; first = false; if (reg === 0) pending = []; } else { if (pending) pending.push(b); reg++; } }
          twi.completeWrite(addr === 0x68 || addr === 0x3c || addr === 0x3d);
        },
        readByte() { twi.completeRead(addr === 0x68 ? (rtcRegs()[reg++ % 0x13] || 0) : 0xff); }
      };
    }
    function flushTx() {
      for (let i = 0; i < txBuf.length; i++) {
        if (!txBuf[i]) continue;
        if (i === 0) post({ ev: "serial", text: txBuf[0] });
        else post({ ev: "uart", port: i, hex: Array.from(txBuf[i], c => (c.charCodeAt(0) & 255).toString(16).padStart(2, "0")).join("") });
        txBuf[i] = "";
      }
      usarts.forEach((u, i) => {
        if (!u) return;
        const b = u.baudRate;
        // UBRR quantisation (e.g. 115200 → 117647 with U2X): report the nearest standard rate, like the sketch asked for
        const std = [300, 1200, 2400, 4800, 9600, 14400, 19200, 28800, 31250, 38400, 57600, 74880, 115200, 230400, 250000, 500000, 1000000];
        const near = std.reduce((x, y) => Math.abs(y - b) < Math.abs(x - b) ? y : x, std[0]);
        if (cpu.data[u.config.UCSRB] & 0x18 && baudSent[i] !== near) { baudSent[i] = near; post({ ev: "uart_begin", port: i, baud: near }); }
        const q = rxQueue[i];
        while (q.length && u.writeByte(q[0])) q.shift();
      });
    }
    function slice() {
      if (!running) return;
      const target = cyc0 + (performance.now() - t0) * 16000;
      const deadline = performance.now() + 12;
      let n = 0;
      while (cpu.cycles < target) {
        avr.avrInstruction(cpu);
        cpu.tick();
        if (++n % 20000 === 0 && performance.now() > deadline) break;
      }
      if (cpu.cycles < target - 16e6) { t0 = performance.now(); cyc0 = cpu.cycles; } // cannot keep up: drop the backlog instead of racing
      for (const l of spec.ports) scanPort(l);
      flushTx();
      const now = performance.now();
      if (now - lastStat > 1000) { // effective speed (16 = real time); the page shows it in Settings › Simulation
        post({ ev: "stats", cycles: cpu.cycles, mhz: Math.round(((cpu.cycles - statCyc) / ((now - lastStat) * 1000)) * 10) / 10 });
        lastStat = now; statCyc = cpu.cycles;
      }
      timer = setTimeout(slice, 4);
    }
    return {
      load(hex, board) {
        spec = /mega|2560/i.test(board || "") ? MEGA : UNO;
        cpu = new avr.CPU(parseHex(hex, spec.flash), spec.sram);
        for (const l of spec.ports) {
          const base = avr["port" + l + "Config"];
          const cfg = spec.plainPorts ? Object.assign({}, base, { externalInterrupts: [], pinChange: undefined }) : base;
          ports[l] = new avr.AVRIOPort(cpu, cfg);
          // instant edge detection for sensor triggers (a 10 µs TRIG pulse is far shorter than one scan slice)
          ports[l].addListener((value, old) => {
            const changed = (value ^ old) & 0xff;
            if (!changed || !sensors.length) return;
            for (let bit = 0; bit < 8; bit++) if (changed & (1 << bit)) onOutput(pinOf(l, bit), (value >> bit) & 1);
          });
        }
        spec.timers.forEach(t => new avr.AVRTimer(cpu, t));
        usarts = spec.usarts.map((cfg, i) => {
          const u = new avr.AVRUSART(cpu, cfg, FREQ);
          u.onByteTransmit = b => { txBuf[i] += String.fromCharCode(b); if (txBuf[i].length > 256) flushTx(); };
          return u;
        });
        adc = new avr.AVRADC(cpu, spec.adc);
        for (let i = 0; i < adc.channelValues.length; i++) adc.channelValues[i] = 0;
        new avr.AVREEPROM(cpu, new avr.EEPROMMemoryBackend(spec.eepromSize), spec.eeprom);
        const clock = new avr.AVRClock(cpu, FREQ);
        new avr.AVRWatchdog(cpu, spec.watchdog, clock);
        twi = new avr.AVRTWI(cpu, spec.twi, FREQ);
        twi.eventHandler = twiDevices();
        post({ ev: "engine", engine: "avr8js", board: spec === MEGA ? "ATmega2560" : "ATmega328P", flashWords: cpu.progMem.length });
      },
      start() { running = true; t0 = performance.now(); cyc0 = cpu.cycles; post({ ev: "ready" }); slice(); },
      stop() { running = false; clearTimeout(timer); post({ ev: "exit", reason: "stopped" }); },
      // inputs: {pins:{pin:0/1}, analog:{ch:0..1023}, sensors:[{trig,echo,us}]}, serial: bytes into a USART
      input(m) {
        if (m.pins) Object.keys(m.pins).forEach(p => setInput(Number(p), m.pins[p]));
        if (m.analog) Object.keys(m.analog).forEach(ch => { if (adc && adc.channelValues.length > ch) adc.channelValues[ch] = (m.analog[ch] / 1023) * 5; });
        if (m.sensors) sensors = m.sensors;
        if (m.rx) { const q = rxQueue[m.rx.port | 0]; if (q) for (let i = 0; i + 1 < m.rx.hex.length; i += 2) q.push(parseInt(m.rx.hex.substr(i, 2), 16)); }
      },
      // deterministic stepping for tests: execute `cycles` CPU cycles, then report pins / UART like a slice does
      run(cycles) {
        const end = cpu.cycles + cycles;
        while (cpu.cycles < end) {
          avr.avrInstruction(cpu);
          cpu.tick();
          if ((cpu.cycles & 0x3fff) < 4) { for (const l of spec.ports) scanPort(l); flushTx(); }
        }
        for (const l of spec.ports) scanPort(l);
        flushTx();
      },
      get cycles() { return cpu ? cpu.cycles : 0; },
      get cpu() { return cpu; }
    };
  }

  // ---- main thread ----
  function workerMain() {
    /* global simideAvr8jsFactory, simideAvrRuntime */
    const avr = simideAvr8jsFactory();
    const rt = simideAvrRuntime(avr, m => postMessage(m));
    onmessage = e => {
      const d = e.data || {};
      try {
        if (d.op === "load") { rt.load(d.hex, d.board); rt.start(); }
        else if (d.op === "input") rt.input(d.data || {});
        else if (d.op === "stop") { rt.stop(); close(); }
      } catch (err) { postMessage({ ev: "exit", reason: "emulator error: " + (err && err.message || err) }); }
    };
  }
  window.simideAvrRuntime = simideAvrRuntime;
  window.simideAvrWorkerSource = simideBind__("simideAvrWorkerSource", function () {
    if (typeof window.simideAvr8jsFactory !== "function" && typeof simideAvr8jsFactory !== "function") return null;
    const fac = typeof simideAvr8jsFactory === "function" ? simideAvr8jsFactory : window.simideAvr8jsFactory;
    return fac.toString() + "\n" + simideAvrRuntime.toString() + "\n(" + workerMain.toString() + ")();";
  });
  window.simideAvrBoardSpec = simideBind__("simideAvrBoardSpec", board => /mega|2560/i.test(board || "") ? "ATmega2560" : (/uno|nano|328|attiny/i.test(board || "") ? "ATmega328P" : null));
  // One emulated MCU: new SimideAvrTwin(onEvent) → load(hex, board) / input({...}) / stop()
  window.SimideAvrTwin = simideBind__("SimideAvrTwin", function (onEvent) {
    const src = simideAvrWorkerSource();
    if (!src) throw new Error("avr8js not loaded");
    const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    const w = new Worker(url);
    URL.revokeObjectURL(url);
    w.onmessage = e => { try { onEvent(e.data || {}); } catch (err) { /* listener error */ } };
    w.onerror = e => onEvent({ ev: "exit", reason: "emulator error: " + (e.message || "worker") });
    this.load = (hex, board) => w.postMessage({ op: "load", hex, board });
    this.input = data => w.postMessage({ op: "input", data });
    this.stop = () => { try { w.postMessage({ op: "stop" }); } catch (e) { /* gone */ } setTimeout(() => w.terminate(), 200); };
  });
})();
