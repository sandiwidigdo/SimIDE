"""P132 (BLE-FW-1): the node firmware runs on the host as a 'firmware twin' so BLE commands hit the real logic."""

import json
import os
import sys
import time
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import simide_bridge as b  # noqa: E402

SKETCH = r"""
#include <Arduino.h>
#include <Preferences.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>
#define CMD_UUID "0000aaa2-0000-1000-8000-00805f9b34fb"
#define ST_UUID  "0000aaa1-0000-1000-8000-00805f9b34fb"
const char* PIN_CODE = "0000";            // test value only
BLECharacteristic* chSt = nullptr;
volatile bool ready = false; char buf[32]; bool authed = false; int state = 0;
class Cb : public BLECharacteristicCallbacks { void onWrite(BLECharacteristic* c) override {
  auto v = c->getValue(); if (v.length() < sizeof(buf)) { memcpy(buf, v.c_str(), v.length() + 1); ready = true; } } };
void sendStatus() { char t[48]; snprintf(t, sizeof t, "{\"st\":%d,\"btn\":%d}", state, digitalRead(32)); chSt->setValue(t); chSt->notify(); }
void setup() {
  pinMode(32, INPUT_PULLUP); pinMode(26, OUTPUT); digitalWrite(26, HIGH);
  BLEDevice::init("Twin-Test"); BLEServer* s = BLEDevice::createServer(); BLEService* svc = s->createService("0000aaa0-0000-1000-8000-00805f9b34fb");
  chSt = svc->createCharacteristic(ST_UUID, BLECharacteristic::PROPERTY_NOTIFY); chSt->addDescriptor(new BLE2902());
  BLECharacteristic* c = svc->createCharacteristic(CMD_UUID, BLECharacteristic::PROPERTY_WRITE); c->setCallbacks(new Cb()); svc->start();
  Serial.begin(115200); Serial.println("boot");
}
void loop() {
  if (!ready) return; ready = false;
  if (strncmp(buf, "AUTH:", 5) == 0) authed = strcmp(buf + 5, PIN_CODE) == 0;
  else if (strcmp(buf, "START") == 0 && authed) { state = 1; digitalWrite(26, LOW); }
  sendStatus();
}
"""


def _hex(s):
    return s.encode().hex()


@unittest.skipUnless(b.find_host_cxx(), "no host C++ compiler")
class HostFirmwareTwinTests(unittest.TestCase):
    def setUp(self):
        self.p = mock.patch.object(
            b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", lambda: ""
        )  # raw sketch path: fast, no toolchain
        self.p.start()

    def tearDown(self):
        b.stop_host_firmware()  # every twin
        self.p.stop()

    def wait_for(self, pred, timeout=5.0):
        end = time.time() + timeout
        seen = []
        while time.time() < end:
            seen = b.host_firmware_events(0)["events"]
            hit = [e for e in seen if pred(e)]
            if hit:
                return hit
            time.sleep(0.05)
        self.fail("event not seen; got %s" % json.dumps(seen)[-600:])

    def test_real_firmware_logic_answers_ble_commands(self):
        r = b.start_host_firmware(SKETCH, "twin_test.ino", "simide-esp32-devkit-v1", {"pins": {"32": 0}})
        self.assertTrue(r.get("ok"), r)
        self.wait_for(lambda e: e.get("ev") == "ready")
        self.wait_for(lambda e: e.get("ev") == "serial" and "boot" in e.get("text", ""))
        u = "0000aaa2-0000-1000-8000-00805f9b34fb"
        b.send_host_firmware(["C 1", "W %s %s" % (u, _hex("START"))])  # not authenticated: firmware refuses
        self.wait_for(lambda e: e.get("ev") == "notify" and e.get("data") == '{"st":0,"btn":0}')
        b.send_host_firmware(["W %s %s" % (u, _hex("AUTH:0000"))])
        time.sleep(0.1)
        b.send_host_firmware(["W %s %s" % (u, _hex("START"))])
        self.wait_for(lambda e: e.get("ev") == "notify" and e.get("data") == '{"st":1,"btn":0}')
        self.wait_for(lambda e: e.get("ev") == "gpio" and e.get("pin") == 26 and e.get("v") == 0)

    def test_build_is_cached_and_unknown_library_is_reported(self):
        self.assertTrue(b.build_host_firmware(SKETCH, "twin_test.ino")["ok"])
        self.assertTrue(b.build_host_firmware(SKETCH, "twin_test.ino")["cached"])
        r = b.build_host_firmware("#include <NoSuchLib.h>\nvoid setup(){}\nvoid loop(){}\n", "x.ino")
        self.assertFalse(r["ok"])
        self.assertEqual(r["reason"], "unsupported_library")
        self.assertIn("NoSuchLib.h", r["missing"])

    def test_common_avr_libraries_build_and_run(self):
        """P134: Wire, U8g2 (OLED text), RTClib, EEPROM, avr/wdt, avr/pgmspace, Mega A-pins, pulseIn from the Canvas."""
        sketch = r"""
#include <Wire.h>
#include <U8g2lib.h>
#include <RTClib.h>
#include <EEPROM.h>
#include <avr/wdt.h>
#include <avr/pgmspace.h>
U8G2_SH1106_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);
RTC_DS3231 rtc;
const char MSG[] PROGMEM = "LEVEL %d";
void setup() {
  MCUSR = 0; wdt_disable(); Wire.begin(); rtc.begin(); oled.begin();
  EEPROM.put(0, (int)42); int v = 0; EEPROM.get(0, v);
  pinMode(A0, INPUT_PULLUP); pinMode(26, OUTPUT); digitalWrite(26, v == 42 ? LOW : HIGH);
  char b[24]; snprintf_P(b, sizeof b, MSG, (int)(pulseIn(23, HIGH, 30000) / 58));
  oled.clearBuffer(); oled.setFont(u8g2_font_6x10_tr); oled.drawStr(0, 12, b); oled.sendBuffer();
  Serial.begin(9600); Serial.println(rtc.now().year() > 2020 ? "rtc ok" : "rtc bad");
}
void loop() {}
"""
        r = b.start_host_firmware(sketch, "avr_libs.ino", "simide-arduino-mega", {"pulses": {"23": 95 * 58}})
        self.assertTrue(r.get("ok"), r.get("detail") or r)
        self.wait_for(lambda e: e.get("ev") == "display" and e.get("lines") == ["LEVEL 95"])
        self.wait_for(lambda e: e.get("ev") == "gpio" and e.get("pin") == 26 and e.get("v") == 0)
        self.wait_for(lambda e: e.get("ev") == "mode" and e.get("pin") == 54 and e.get("mode") == "INPUT_PULLUP")
        self.wait_for(lambda e: e.get("ev") == "serial" and "rtc ok" in e.get("text", ""))

    def test_two_twins_talk_over_a_linked_uart_and_stay_offline(self):
        """P135 (TWIN-ALL): one twin per MCU; Serial2 of A is linked to Serial1 of B; WiFi / HTTP never leave the computer."""
        a_src = r"""
void setup() { Serial2.begin(19200); }
unsigned long t = 0;
void loop() {
  if (millis() - t > 200) { t = millis(); Serial2.println("PING"); }
  while (Serial2.available()) { String l = Serial2.readStringUntil('\n'); if (l.startsWith("PONG")) { Serial.println("A got PONG"); } }
}
"""
        b_src = r"""
#include <WiFi.h>
#include <HTTPClient.h>
#include <WebServer.h>
WebServer server(80);
void setup() {
  Serial1.begin(19200, SERIAL_8N1, 20, 21);
  WiFi.begin("plant", "secret"); while (WiFi.status() != WL_CONNECTED) delay(50);
  server.on("/state", []() { server.send(200, "application/json", "{\"ok\":1}"); }); server.begin();
  HTTPClient h; h.begin("http://api.example.com/x?token=abc"); int c = h.GET(); Serial.printf("ext=%d\n", c); h.end();
}
void loop() {
  server.handleClient();
  while (Serial1.available()) { String l = Serial1.readStringUntil('\n'); if (l.startsWith("PING")) Serial1.println("PONG"); }
}
"""
        self.assertTrue(b.start_host_firmware(a_src, "a.ino", "simide-arduino-mega", {}, tid="A").get("ok"))
        rb = b.start_host_firmware(b_src, "b.ino", "simide-esp32-c3-supermini", {}, tid="B")
        self.assertTrue(rb.get("ok"), rb.get("detail") or rb)
        b.link_host_firmware([["A", 2, "B", 1]])
        end = time.time() + 6
        got = blocked = port = None
        while time.time() < end and not (got and blocked and port):
            r = b.host_firmware_events({}, "*")["twins"]
            got = got or any("A got PONG" in e.get("text", "") for e in r.get("A", {}).get("events", []))
            blocked = blocked or [e for e in r.get("B", {}).get("events", []) if e.get("ev") == "net_blocked"]
            port = port or r.get("B", {}).get("state", {}).get("http_port")
            time.sleep(0.1)
        self.assertTrue(got, "A never received PONG from B over the linked UART")
        self.assertEqual(blocked[0].get("host"), "api.example.com")  # host only: no path / token reported or contacted
        import urllib.request

        self.assertEqual(urllib.request.urlopen("http://127.0.0.1:%d/state" % port, timeout=5).read(), b'{"ok":1}')
        b.stop_host_firmware("A")
        self.assertEqual(b.host_firmware_events({}, "*")["links"], [])

    def test_canvas_inputs_become_protocol_lines(self):
        self.assertEqual(b._hostfw_lines({"pins": {"27": 1}, "temp": 31.5}), ["P 27 1", "T 31.500"])
        self.assertEqual(b._hostfw_lines({"pulses": {"23": 5510}}), ["U 23 5510"])
        self.assertEqual(b._hostfw_lines({"temp": None}), ["T none"])


if __name__ == "__main__":
    unittest.main()
