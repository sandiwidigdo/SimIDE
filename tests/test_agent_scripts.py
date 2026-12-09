"""P185: tools/finish.py and tools/ship.py — the pure parts (step plan per mode, Drive folder lookup, tags, messages)."""

import datetime
import importlib.util
import os
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, "..", "tools", name + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


finish = load("finish")
ship = load("ship")


class FinishPlanTest(unittest.TestCase):
    def test_docs_mode_never_touches_code_files(self):
        labels = [label for label, _ in finish.plan("docs")]
        self.assertEqual(labels[-1], "QA --docs-only")
        for code_step in ("version stamp", "format", "code index", "bundle"):
            self.assertNotIn(code_step, labels)
        self.assertIn("--quiet", finish.plan("docs")[-1][1])

    def test_full_mode_builds_everything_then_full_qa_with_banners(self):
        steps = finish.plan("full", "185")
        labels = [label for label, _ in steps]
        self.assertEqual(labels[:6], ["version stamp", "format", "quick: types", "quick: lint", "quick: module order", "code index"])
        qa = steps[-1][1]
        self.assertEqual(labels[-1], "QA full")
        self.assertIn("--write-banners", qa)
        self.assertIn("--request=185", qa)
        self.assertIn("--quiet", qa)
        self.assertIn("--fail-fast", qa)
        self.assertNotIn("--request=None", finish.plan("full")[-1][1])

    def test_quick_checks_run_before_the_build_and_coverage_only_in_qa(self):
        # P190: types + lint (~6 s) fail before bundle and full QA; the slow coverage run stays in the gate only (S5.25)
        labels = [label for label, _ in finish.plan("full", "1")]
        self.assertLess(labels.index("quick: types"), labels.index("bundle"))
        flat = " ".join(" ".join(cmd) for _, cmd in finish.plan("full", "1"))
        self.assertNotIn("tools/coverage.js", flat)


class FinishMainTest(unittest.TestCase):
    def test_failing_quick_step_stops_and_prints_its_tail(self):
        import io
        from contextlib import redirect_stdout
        from unittest import mock

        def fake(cmd, **kw):
            bad = "tools/typecheck.js" in cmd
            return mock.Mock(returncode=1 if bad else 0, stdout=("x.js:3 TS2339 boom\n" if bad else "ok\n"), stderr="")

        buf = io.StringIO()
        with (
            mock.patch.object(finish.subprocess, "run", side_effect=fake) as run,
            mock.patch.object(finish, "clean_pycache"),
            redirect_stdout(buf),
        ):
            rc = finish.main(["--full"])
        self.assertEqual(rc, 1)
        self.assertIn("FAIL quick: types", buf.getvalue())
        self.assertIn("x.js:3 TS2339 boom", buf.getvalue())
        self.assertFalse(any("build_simide_bundle.py" in c.args[0] for c in run.call_args_list))  # stopped before the build


class ShipHelpersTest(unittest.TestCase):
    def test_drive_dir_from_env_then_app_data_file_and_none_when_missing(self):
        with tempfile.TemporaryDirectory() as d:
            drive = os.path.join(d, "Drive")
            os.makedirs(drive)
            self.assertEqual(ship.drive_dir({"SIMIDE_DRIVE_DIR": drive}), drive)
            self.assertIsNone(ship.drive_dir({"SIMIDE_DRIVE_DIR": os.path.join(d, "gone")}))
            appdata = os.path.join(d, "AppData")
            os.makedirs(os.path.join(appdata, "SimIDE"))
            with open(os.path.join(appdata, "SimIDE", "drive_dir.txt"), "w", encoding="utf-8") as f:
                f.write(drive + "\n")
            self.assertEqual(ship.drive_dir({"APPDATA": appdata}, platform="win32"), drive)
            self.assertIsNone(ship.drive_dir({"APPDATA": os.path.join(d, "none")}, platform="win32"))

    def test_sync_tag_and_commit_message(self):
        self.assertEqual(ship.sync_tag("docsqa", datetime.date(2026, 12, 9)), "20261209docsqa")
        self.assertEqual(ship.sync_tag("", datetime.date(2026, 12, 9)), "20261209ship")
        self.assertEqual(ship.commit_message("P1: x", []), "P1: x")
        self.assertEqual(ship.commit_message("P1: x", ["A: b"]), "P1: x\n\nA: b")


if __name__ == "__main__":
    unittest.main()
