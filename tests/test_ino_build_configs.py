"""P118: stand-alone ESP32 firmware is the node's main MCU, and platformio.ini / simide.toml follow the active firmware
without overwriting hand-edited files."""

import pathlib
import importlib.util
import os
import shutil
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
spec = importlib.util.spec_from_file_location("simide_bridge", os.path.join(HERE, "..", "simide_bridge.py"))
br = importlib.util.module_from_spec(spec)
spec.loader.exec_module(br)

ESP_BLE = """#include <Arduino.h>
#include <Preferences.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <BLEDevice.h>
const uint8_t PIN_FAN = 23;  // MOSFET
OneWire oneWire(4);
void setup() { Serial.begin(115200); pinMode(PIN_FAN, OUTPUT); }
void loop() { digitalWrite(PIN_FAN, HIGH); }
"""
MEGA = (
    "void setup(){ Serial.begin(9600); Serial2.begin(9600); pinMode(30, OUTPUT); }\nvoid loop(){ digitalWrite(30, HIGH); delay(100); digitalWrite(30, LOW); delay(100); }\n"
    * 2
)


class InoBuildConfigTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_standalone_esp32_is_main_mcu(self):
        role, bid, _ = br._classify_ino_role_and_board("Kompresor_V04_ESP32_BLE.ino", ESP_BLE, "simide-arduino-mega", False)
        self.assertEqual(role, "mcu")
        self.assertEqual(bid, "simide-esp32-devkit-v1")

    def test_esp32_next_to_real_mega_is_bridge(self):
        with open(os.path.join(self.tmp, "mega.ino"), "w") as fh:
            fh.write(MEGA)
        node = {"ino_file": "mega.ino", "ino_files": [{"filename": "mega.ino", "role": "mcu"}]}
        self.assertTrue(br._node_has_real_avr_main(self.tmp, node, "esp.ino"))
        role, _, _ = br._classify_ino_role_and_board("esp32_link.ino", ESP_BLE, "simide-arduino-mega", True)
        self.assertEqual(role, "bridge")

    def test_empty_starter_sketch_is_not_a_main(self):
        with open(os.path.join(self.tmp, "sketch.ino"), "w") as fh:
            fh.write("// Starter\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n}\n")
        self.assertFalse(br._node_has_real_avr_main(self.tmp, {"ino_file": "sketch.ino"}, "v04.ino"))

    def test_starter_toml_recognised_whatever_the_project_name(self):
        # P121: the folder is "Swan Project" but the starter file says project = "Swan"
        with open(os.path.join(self.tmp, "simide.toml"), "w") as fh:
            fh.write('[simide]\nversion = 1\nproject = "Swan"\nnode = "node_main"\nfirmware = "sketch.ino"\ndiagram = "diagram.json"\n')
        res = br._write_node_build_configs(self.tmp, {"folder": "node_main"}, "v04.ino", ESP_BLE, "simide-esp32-devkit-v1", "Swan Project")
        self.assertEqual(res["simide.toml"], "written")
        self.assertIn('firmware = "v04.ino"', pathlib.Path(os.path.join(self.tmp, "simide.toml")).read_text())

    def test_user_main_choice_wins(self):
        # P119: with an ESP32 picked as main (🎯 Main), another ESP32 sketch is a companion, the picked one is main
        node = {"main_ino_user": "esp_main.ino"}
        self.assertTrue(br._node_has_real_avr_main(self.tmp, node, "esp_other.ino"))
        self.assertFalse(br._node_has_real_avr_main(self.tmp, node, "esp_main.ino"))

    def test_configs_written_for_starter_and_kept_when_edited(self):
        with open(os.path.join(self.tmp, "platformio.ini"), "w") as fh:
            fh.write(br._starter_pio_text())
        node = {"folder": "node_main"}
        res = br._write_node_build_configs(self.tmp, node, "v04.ino", ESP_BLE, "simide-esp32-devkit-v1", "Swan")
        self.assertEqual(res["platformio.ini"], "written")
        ini = pathlib.Path(os.path.join(self.tmp, "platformio.ini")).read_text()
        self.assertIn("board = esp32dev", ini)
        self.assertIn("paulstoffregen/OneWire", ini)
        self.assertIn("milesburton/DallasTemperature", ini)
        toml = pathlib.Path(os.path.join(self.tmp, "simide.toml")).read_text()
        self.assertIn('firmware = "v04.ino"', toml)
        with open(os.path.join(self.tmp, "platformio.ini"), "w") as fh:
            fh.write("[env:custom]\nboard = my_board\n")
        res = br._write_node_build_configs(self.tmp, node, "v05.ino", ESP_BLE, "simide-esp32-devkit-v1", "Swan")
        self.assertEqual(res["platformio.ini"], "kept (edited by user)")
        self.assertIn("my_board", pathlib.Path(os.path.join(self.tmp, "platformio.ini")).read_text())


if __name__ == "__main__":
    unittest.main()
