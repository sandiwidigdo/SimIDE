"""P189: Windows host C++ compiler (w64devkit) — pinned download, SHA-256 check, unpack, detection order."""

import hashlib
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import simide_bridge as b  # noqa: E402

B30 = b.owner_module("start_host_cxx_setup")


class HostCxxSetupTests(unittest.TestCase):
    def test_pinned_release(self):
        self.assertRegex(B30.W64DEVKIT["url"], r"^https://github\.com/skeeto/w64devkit/releases/download/v[\d.]+/")
        self.assertRegex(B30.W64DEVKIT["sha256"], r"^[0-9a-f]{64}$")

    def test_not_offered_outside_windows(self):
        with mock.patch.object(B30.sys, "platform", "darwin"):
            self.assertEqual(B30.start_host_cxx_setup()["status"], "error")

    def _install(self, blob, sha, unpack_ok=True):
        with tempfile.TemporaryDirectory() as store:

            def fake_run(args, **kw):
                if args[0].endswith(".7z.exe") and unpack_ok:
                    os.makedirs(os.path.join(store, "w64devkit", "bin"))
                    open(os.path.join(store, "w64devkit", "bin", "g++.exe"), "w").close()
                return mock.Mock(returncode=0, stdout="g++ (GCC) 15\n", stderr="")

            resp = mock.MagicMock()
            resp.__enter__.return_value.read.return_value = blob
            with (
                mock.patch.object(b.owner_module("_simide_local_store"), "_simide_local_store", return_value=store),
                mock.patch.dict(B30.W64DEVKIT, {"sha256": sha}),
                mock.patch.object(B30.sys, "platform", "win32"),
                mock.patch.object(B30.urllib.request, "urlopen", return_value=resp),
                mock.patch.object(B30.subprocess, "run", side_effect=fake_run),
            ):
                lines = []
                try:
                    return B30._install_host_cxx(lines.append), os.listdir(store)
                except RuntimeError as e:
                    return str(e), os.listdir(store)

    def test_checksum_mismatch_discards(self):
        out, files = self._install(b"evil", "0" * 64)
        self.assertIn("checksum mismatch", out)
        self.assertEqual(files, [])

    def test_install_ok_and_sfx_removed(self):
        out, files = self._install(b"good", hashlib.sha256(b"good").hexdigest())
        self.assertTrue(out.endswith("g++.exe"))
        self.assertEqual(files, ["w64devkit"])

    def test_unpack_failure_reported(self):
        out, _ = self._install(b"good", hashlib.sha256(b"good").hexdigest(), unpack_ok=False)
        self.assertIn("unpacking w64devkit failed", out)

    def test_local_compiler_preferred(self):
        with (
            mock.patch.object(B30, "_local_host_cxx", return_value="C:/s/w64devkit/bin/g++.exe"),
            mock.patch("shutil.which", return_value=None),
        ):
            self.assertEqual(B30.find_host_cxx_all(), ["C:/s/w64devkit/bin/g++.exe"])


if __name__ == "__main__":
    unittest.main()
