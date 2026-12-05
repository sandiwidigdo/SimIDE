"""LIB-2 (P125): Library Manager — list installed user libraries with usage, uninstall only confirmed user libraries."""

import json
import os
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import simide_bridge as b  # noqa: E402


def lib(name, headers, location="user", install_dir=""):
    return {"library": {"name": name, "version": "1.0", "location": location, "provides_includes": headers, "install_dir": install_dir}}


class LibraryManagerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.busio = os.path.join(self.tmp.name, "BusIO")
        self.rtc = os.path.join(self.tmp.name, "RTClib")
        os.makedirs(self.busio)
        os.makedirs(self.rtc)
        with open(os.path.join(self.rtc, "library.properties"), "w") as f:
            f.write("name=RTClib\ndepends=Adafruit BusIO (>=1.0), Wire\n")
        self.listing = {
            "installed_libraries": [
                lib("OneWire", ["OneWire.h"]),
                lib("RTClib", ["RTClib.h"], install_dir=self.rtc),
                lib("Adafruit BusIO", ["Adafruit_I2CDevice.h"], install_dir=self.busio),
                lib("Unused", ["Unused.h"]),
                lib("WiFi", ["WiFi.h"], location="platform"),
            ]
        }

    def tearDown(self):
        self.tmp.cleanup()

    def run_list(self, firmware):
        done = mock.Mock(returncode=0, stdout=json.dumps(self.listing), stderr="")
        with (
            mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value="/x/cli"),
            mock.patch.object(b.subprocess, "run", return_value=done),
        ):
            return b.list_installed_libraries(firmware)

    def test_depends_parsed(self):
        self.assertEqual(b._library_depends(self.rtc), ["Adafruit BusIO", "Wire"])

    def test_list_usage_and_dependencies(self):
        r = self.run_list({"a.ino": "#include <OneWire.h>\n#include <RTClib.h>\n"})
        by = {l["name"]: l for l in r["libraries"]}
        self.assertNotIn("WiFi", by)  # core-bundled libraries are not listed
        self.assertEqual(by["OneWire"]["used_by"], ["a.ino"])
        self.assertEqual(by["Adafruit BusIO"]["required_by"], ["RTClib"])
        self.assertEqual(by["Adafruit BusIO"]["used_via"], ["RTClib"])
        self.assertEqual(by["Unused"]["used_by"], [])
        self.assertNotIn("used_via", by["Unused"])

    def test_uninstall_only_listed_user_libraries(self):
        self.run_list({})
        done = mock.Mock(returncode=0, stdout="ok", stderr="")
        with (
            mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value="/x/cli"),
            mock.patch.object(b.subprocess, "run", return_value=done) as run,
        ):
            out = b.uninstall_libraries(["Unused", "WiFi", "Never Listed", "bad;rm"])
        ok = {r["name"]: r["ok"] for r in out["results"]}
        self.assertEqual(ok, {"Unused": True, "WiFi": False, "Never Listed": False, "bad;rm": False})
        self.assertEqual(run.call_count, 1)
        self.assertEqual(run.call_args[0][0][:4], ["/x/cli", "lib", "uninstall", "Unused"])
        self.assertIn("Unused", b._LIB_OFFERED)  # reinstallable from the missing-library dialog


if __name__ == "__main__":
    unittest.main()
