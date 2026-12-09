"""P124 (Toolchain-A): arduino-cli is the only compiler; every catalog board maps to a real FQBN; one-click setup."""

import pathlib
import os
import re
import sys
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import simide_bridge as b  # noqa: E402


def catalog_board_ids():
    src = pathlib.Path(os.path.join(HERE, "..", "src", "02_boards_and_subassembly_presets.js")).read_text(encoding="utf-8")
    blk = src[src.index("const WOKWI_BOARDS = [") :]
    blk = blk[: blk.index("];")]
    return re.findall(r'id:\s*"([^"]+)"', blk)


class ToolchainTests(unittest.TestCase):
    def test_every_catalog_board_has_fqbn_or_reason(self):
        ids = catalog_board_ids()
        self.assertGreaterEqual(len(ids), 25)
        for bid in ids:
            spec = b.BOARD_MEMORY_LIMITS.get(bid)
            self.assertIsNotNone(spec, f"{bid} not mapped")
            if spec.get("unsupported"):
                self.assertEqual(spec["fqbn"], "")
                continue
            core = b._core_of_fqbn(spec["fqbn"])
            self.assertIn(core, b.CORE_INDEX_URLS, f"{bid}: core {core} has no index URL entry")

    def test_attiny_not_compiled_as_uno(self):
        self.assertTrue(b.BOARD_MEMORY_LIMITS["simide-attiny85"]["fqbn"].startswith("ATTinyCore:avr:attinyx5"))

    def test_gpp_fallback_removed(self):
        src = pathlib.Path(b.__file__).read_text(encoding="utf-8")
        for gone in ("ARDUINO_SDK_HEADERS_BUNDLE", "_find_cpp_compiler_binary", "-fsyntax-only", "_ensure_sdk_headers_on_disk"):
            self.assertNotIn(gone, src)

    def test_status_variants(self):
        with mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value=""):
            st = b.toolchain_status("board-pi-pico-w")
            self.assertEqual((st["ready"], st["action"], st["cli"]), (False, "setup", False))
        with (
            mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value="/x/cli"),
            mock.patch.object(b.owner_module("_installed_cores"), "_installed_cores", return_value={"arduino:avr"}),
        ):
            self.assertTrue(b.toolchain_status("simide-arduino-uno")["ready"])
            st = b.toolchain_status("board-stm32-bluepill")
            self.assertEqual((st["ready"], st["action"], st["core"]), (False, "setup", "STMicroelectronics:stm32"))
        st = b.toolchain_status("board-esp-mosaico")
        self.assertFalse(st["ready"])
        self.assertEqual(st["action"], "")
        self.assertIn("ESP32-S31", st["message"])
        self.assertEqual(b.toolchain_status("no-such-board")["action"], "")

    def test_setup_refuses_unsupported_board(self):
        out = b.start_toolchain_setup("board-esp-mosaico")
        self.assertEqual(out["status"], "error")

    def test_release_asset_names(self):
        for plat, mach, want in [
            ("darwin", "arm64", "macOS_ARM64.tar.gz"),
            ("darwin", "x86_64", "macOS_64bit.tar.gz"),
            ("win32", "AMD64", "Windows_64bit.zip"),
            ("linux", "x86_64", "Linux_64bit.tar.gz"),
        ]:
            with mock.patch.object(b.sys, "platform", plat), mock.patch("platform.machine", return_value=mach):
                self.assertEqual(b._cli_release_asset_name("1.6.0"), "arduino-cli_1.6.0_" + want)

    def test_worker_stops_on_low_disk(self):
        job = {"lines": [], "state": "running", "ok": False, "step": ""}
        with (
            mock.patch.object(
                b.owner_module("toolchain_status"),
                "toolchain_status",
                return_value={"action": "setup", "core": "rp2040:rp2040", "ready": False},
            ),
            mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value="/x/cli"),
            mock.patch.object(b.owner_module("_installed_cores"), "_installed_cores", return_value=set()),
            mock.patch.object(b.shutil, "disk_usage", return_value=mock.Mock(free=1e9)),
            mock.patch.object(b.owner_module("_run_cli_streaming"), "_run_cli_streaming") as run,
        ):
            b._toolchain_setup_worker(job, "board-pi-pico-w")
        run.assert_not_called()
        self.assertFalse(job["ok"])
        self.assertIn("ruang disk", job["message"])

    def test_worker_installs_core_with_index_url(self):
        job = {"lines": [], "state": "running", "ok": False, "step": ""}
        calls = []
        states = iter([{"action": "setup", "core": "rp2040:rp2040", "ready": False}, {"ready": True}])
        with (
            mock.patch.object(b.owner_module("toolchain_status"), "toolchain_status", side_effect=lambda _b: next(states)),
            mock.patch.object(b.owner_module("find_arduino_cli_binary"), "find_arduino_cli_binary", return_value="/x/cli"),
            mock.patch.object(b.owner_module("_installed_cores"), "_installed_cores", return_value=set()),
            mock.patch.object(b.shutil, "disk_usage", return_value=mock.Mock(free=50e9)),
            mock.patch.object(
                b.owner_module("_run_cli_streaming"), "_run_cli_streaming", side_effect=lambda a, log, timeout=0: calls.append(a) or True
            ),
        ):
            b._toolchain_setup_worker(job, "board-pi-pico-w")
        self.assertTrue(job["ok"], job)
        self.assertEqual(calls[0][:3], ["/x/cli", "core", "update-index"])
        self.assertEqual(calls[1][:4], ["/x/cli", "core", "install", "rp2040:rp2040"])
        self.assertIn(b.CORE_INDEX_URLS["rp2040:rp2040"], calls[1])


if __name__ == "__main__":
    unittest.main()
