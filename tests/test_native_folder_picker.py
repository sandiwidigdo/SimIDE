"""P127: native OS folder dialog for the Project Manager (Finder / Windows Explorer) via the local bridge."""

import os
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import simide_bridge as b  # noqa: E402


def done(code=0, out="", err=""):
    return subprocess.CompletedProcess([], code, out, err)


class NativeFolderPickerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = os.path.realpath(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def test_macos_returns_chosen_folder_and_passes_values_as_argv(self):
        with (
            mock.patch.object(b.sys, "platform", "darwin"),
            mock.patch.object(b.subprocess, "run", return_value=done(0, self.dir + "/\n")) as run,
        ):
            r = b.pick_native_folder(self.dir, 'Pick "x" & y')
        self.assertEqual(r, {"status": "success", "path": self.dir})
        cmd = run.call_args[0][0]
        self.assertEqual(cmd[0], "osascript")
        self.assertEqual(cmd[-2:], ['Pick "x" & y', self.dir])  # argv, not script text
        self.assertTrue(all(self.dir not in a for a in cmd[:-2]))
        self.assertIn("choose folder", " ".join(cmd))

    def test_macos_cancel(self):
        with (
            mock.patch.object(b.sys, "platform", "darwin"),
            mock.patch.object(b.subprocess, "run", return_value=done(1, "", "execution error: User canceled. (-128)")),
        ):
            self.assertEqual(b.pick_native_folder(self.dir), {"status": "cancelled"})

    def test_windows_uses_env_not_command_text(self):
        with mock.patch.object(b.sys, "platform", "win32"), mock.patch.object(b.subprocess, "run", return_value=done(0, self.dir)) as run:
            r = b.pick_native_folder(self.dir, "Select")
        self.assertEqual(r["status"], "success")
        kw = run.call_args[1]
        self.assertEqual(kw["env"]["SIMIDE_PICK_DIR"], self.dir)
        self.assertNotIn(self.dir, " ".join(run.call_args[0][0]))
        self.assertIn("FolderBrowserDialog", " ".join(run.call_args[0][0]))

    def test_windows_cancel_and_other_platforms(self):
        with mock.patch.object(b.sys, "platform", "win32"), mock.patch.object(b.subprocess, "run", return_value=done(0, "")):
            self.assertEqual(b.pick_native_folder(self.dir), {"status": "cancelled"})
        with mock.patch.object(b.sys, "platform", "linux"):
            self.assertEqual(b.pick_native_folder(self.dir), {"status": "unsupported"})

    def test_missing_start_dir_falls_back_to_home(self):
        with mock.patch.object(b.sys, "platform", "darwin"), mock.patch.object(b.subprocess, "run", return_value=done(0, self.dir)) as run:
            b.pick_native_folder(os.path.join(self.dir, "nope"))
        self.assertEqual(run.call_args[0][0][-1], os.path.expanduser("~"))

    def test_nonexistent_result_is_rejected(self):
        with (
            mock.patch.object(b.sys, "platform", "darwin"),
            mock.patch.object(b.subprocess, "run", return_value=done(0, os.path.join(self.dir, "gone"))),
        ):
            self.assertEqual(b.pick_native_folder(self.dir)["status"], "unsupported")


if __name__ == "__main__":
    unittest.main()
