"""P136 (EMU-AVR8JS): /sim/avr/hex compiles AVR sketches with arduino-cli and returns the Intel HEX (cached)."""

import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import simide_bridge as b  # noqa: E402

BLINK = "void setup(){ pinMode(13, OUTPUT); }\nvoid loop(){ digitalWrite(13, millis() / 500 % 2); }\n"


class AvrHexTests(unittest.TestCase):
    def test_non_avr_board_is_refused(self):
        r = b.build_avr_hex(BLINK, "blink.ino", "simide-esp32-devkit-v1")
        self.assertFalse(r["ok"])
        self.assertEqual(r["reason"], "not_avr")

    @unittest.skipUnless(b.find_arduino_cli_binary(), "arduino-cli not installed")
    def test_mega_hex_is_built_and_cached(self):
        r = b.build_avr_hex(BLINK, "blink.ino", "simide-arduino-mega")
        if not r.get("ok") and "platform not installed" in (r.get("detail") or "").lower():
            self.skipTest("arduino:avr core not installed")
        self.assertTrue(r["ok"], r.get("detail"))
        self.assertTrue(r["hex"].startswith(":"))
        self.assertTrue(r["hex"].rstrip().endswith(":00000001FF"))
        self.assertTrue(b.build_avr_hex(BLINK, "blink.ino", "simide-arduino-mega")["cached"])


if __name__ == "__main__":
    unittest.main()
