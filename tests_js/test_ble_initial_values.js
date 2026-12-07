#!/usr/bin/env node
// SimIDE — BLE virtual peripheral (src/04d): payload fields start from the firmware's own initial values
// (#define, globals, enum members) instead of zeros (Request 130). Run: node tests_js/test_ble_initial_values.js
"use strict";
const { esmScript } = require("./esm_source.js");
const fs = require("fs"),
  path = require("path"),
  vm = require("vm"),
  assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const ctx = { window: { addEventListener() {} }, console, TextEncoder, TextDecoder };
vm.createContext(ctx);
vm.runInContext(esmScript(fs.readFileSync(path.join(ROOT, "src/04d_ble_virtual.js"), "utf8")), ctx);
const W = ctx.window;

const INO = `
#include <BLEDevice.h>
#define SVC "12345678-0000-0000-0000-000000000001"
#define REMOTE_START_ENABLED true
const float DEF_ON = 45.0f;
float onC = DEF_ON;          // set from dashboard
uint32_t idleMs = 5UL * 60UL * 1000UL;
uint32_t oilS = 500UL * 3600UL;
enum State { ST_STANDBY, ST_RUN, ST_IDLE = 7 };
State state = ST_STANDBY;
bool fanOn = false;
void setup() { BLEDevice::init("Dev"); }
void sendParams() {
  char buf[96];
  snprintf(buf, sizeof(buf), "{\\"t\\":\\"p\\",\\"fon\\":%d,\\"idm\\":%lu,\\"oi\\":%lu,\\"rs\\":%u,\\"x\\":%u}",
    (int)lroundf(onC * 10.0f), (unsigned long)(idleMs / 60000UL), (unsigned long)(oilS / 3600UL),
    REMOTE_START_ENABLED ? 1u : 0u, readSomething());
}
void sendStatus() {
  char buf[96];
  snprintf(buf, sizeof(buf), "{\\"t\\":\\"s\\",\\"st\\":%u,\\"fan\\":%u}", (unsigned)state, fanOn ? 1u : 0u);
}
`;
const p = W.simideBleProfileFromIno(INO);
const dflt = (fn) =>
  Object.fromEntries(
    p.formats
      .find((f) => f.fn === fn)
      .fields.filter((f) => f.spec)
      .map((f) => [f.key, f.dflt]),
  );
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(dflt("sendParams"))),
  { fon: 450, idm: 5, oi: 500, rs: 1 },
  "params defaults (x: function call stays unknown)",
);
assert.deepStrictEqual(JSON.parse(JSON.stringify(dflt("sendStatus"))), { st: 0, fan: 0 });
assert.strictEqual(W.simideBleInitialValueOf("ST_IDLE", INO), 7);
// never evaluates code: calls, member access and unknown names are rejected
["process.exit(1)", "evil()", "a.b", "unknownVar * 2", "constructor"].forEach((e) =>
  assert.strictEqual(W.simideBleInitialValueOf(e, INO), null, e),
);
console.log("test_ble_initial_values: 4 checks passed");
