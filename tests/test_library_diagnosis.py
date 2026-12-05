"""LIB-1 (P122): compile library diagnosis — blocked folders, missing headers, no caching of failures."""

import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import simide_bridge as b  # noqa: E402


class LibraryDiagnosisTests(unittest.TestCase):
    def test_missing_headers_clang_and_gcc(self):
        txt = (
            "x.ino:42:10: fatal error: 'OneWire.h' file not found\n"
            "y.ino:3:10: fatal error: DallasTemperature.h: No such file or directory\n"
            "z: fatal error: 'OneWire.h' file not found"
        )
        self.assertEqual(b._missing_headers_from_output(txt), ["OneWire.h", "DallasTemperature.h"])

    def test_no_missing_headers(self):
        self.assertEqual(b._missing_headers_from_output("error: expected ';'"), [])

    def test_access_report_ok_and_absent(self):
        with tempfile.TemporaryDirectory() as home:
            self.assertEqual(b._library_dir_access_report(home), [])  # no Documents folder → nothing blocked
            os.makedirs(os.path.join(home, "Documents", "Arduino", "libraries"))
            self.assertEqual(b._library_dir_access_report(home), [])

    def test_access_report_permission_denied(self):
        with tempfile.TemporaryDirectory() as home:
            docs = os.path.join(home, "Documents")
            real = os.listdir

            def fake(p):
                if p == docs:
                    raise PermissionError(1, "Operation not permitted")
                return real(p)

            with mock.patch.object(b.os, "listdir", side_effect=fake):
                rep = b._library_dir_access_report(home)
            self.assertEqual([r["path"] for r in rep], [docs])

    def test_failed_compile_not_cached(self):
        src = b.bridge_source_text()
        self.assertIn('if status == "success":  # LIB-1', src)

    def test_missing_header_does_not_fall_back_to_gpp(self):
        src = b.bridge_source_text()
        start = src.index("missing_env_dep = (")
        block = src[start : src.index(")", src.index("core is not installed", start)) + 1]
        self.assertNotIn("No such file or directory", block)


class LibraryResolveInstallTests(unittest.TestCase):
    """LIB-1 B (P123)."""

    def test_includes_and_missing_detection(self):
        code = '// #include <Commented.h>\n#include <OneWire.h>\n#include "local.h"\n#include <Adafruit_NeoPixel.h>\n#include <BLEDevice.h>\n#include <string.h>\n#include <esp_task_wdt.h>\n#include <freertos/task.h>\n'
        self.assertNotIn("Commented.h", b._sketch_includes(code))
        miss = b._detect_missing_library_headers(code, ["Reported.h"], available={"OneWire.h"})
        self.assertEqual(miss, ["Adafruit_NeoPixel.h", "Reported.h"])  # core/C/SDK/lowercase/path headers skipped

    def test_available_headers_scan(self):
        with tempfile.TemporaryDirectory() as d:
            lib = os.path.join(d, "libraries")
            os.makedirs(os.path.join(lib, "Foo", "src"))
            open(os.path.join(lib, "Foo", "src", "Foo.h"), "w").close()
            os.makedirs(os.path.join(lib, "Bar"))
            open(os.path.join(lib, "Bar", "Bar.hpp"), "w").close()
            a15 = os.path.join(d, "a15")
            core_lib = os.path.join(a15, "packages", "esp32", "hardware", "esp32", "3.0.0", "libraries", "BLE", "src")
            os.makedirs(core_lib)
            open(os.path.join(core_lib, "BLEDevice.h"), "w").close()
            self.assertEqual(b._available_headers([lib], a15), {"Foo.h", "Bar.hpp", "BLEDevice.h"})

    def test_rank_candidates_exact_first(self):
        libs = [
            {"name": "Easy NeoPixels", "latest": {"version": "1", "sentence": "x"}},
            {"name": "Adafruit NeoPixel", "latest": {"version": "1.12", "sentence": "y", "types": ["Recommended"]}},
            {"name": "Unrelated", "latest": {"version": "1", "sentence": "nothing"}},
            {"name": "bad;rm -rf", "latest": {"version": "1"}},
        ]
        r = b._rank_library_candidates("Adafruit_NeoPixel.h", libs)
        self.assertEqual(r[0]["name"], "Adafruit NeoPixel")
        self.assertTrue(r[0]["exact"])
        self.assertNotIn("Unrelated", [c["name"] for c in r])
        self.assertNotIn("bad;rm -rf", [c["name"] for c in r])

    def test_install_rejects_names_not_offered(self):
        with (
            mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value="/bin/false"),
            mock.patch.object(b.subprocess, "run") as run,
        ):
            out = b.install_libraries([{"name": "NeverOffered", "header": "X.h"}])
        run.assert_not_called()
        self.assertFalse(out["results"][0]["ok"])

    def test_install_offered_records_map_and_clears_cache(self):
        with tempfile.TemporaryDirectory() as store:
            b._LIB_OFFERED.add("QaLib")
            b._COMPILE_CACHE[("x", "y", 1)] = {}
            done = mock.Mock(returncode=0, stdout="Installed QaLib", stderr="")
            with (
                mock.patch.object(b.owner_module("_simide_local_store"), "_simide_local_store", return_value=store),
                mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value="/x/arduino-cli"),
                mock.patch.object(b.subprocess, "run", return_value=done) as run,
            ):
                out = b.install_libraries([{"name": "QaLib", "header": "QaLib.h"}])
                self.assertEqual(run.call_args[0][0], ["/x/arduino-cli", "lib", "install", "QaLib"])
                self.assertTrue(out["results"][0]["ok"])
                self.assertEqual(b._load_user_lib_map(), {"QaLib": "QaLib"})
            self.assertEqual(b._COMPILE_CACHE, {})


if __name__ == "__main__":
    unittest.main()
