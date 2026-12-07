"""Rollback guard (P116): tools/release_manifest.py detects a project folder or file that went back to an older release."""

import importlib.util
import os
import shutil
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("release_manifest", os.path.join(HERE, "..", "tools", "release_manifest.py"))
rm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rm)


class ReleaseManifestTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.root = os.path.join(self.tmp, "proj")
        self.home = os.path.join(self.tmp, "home")
        os.makedirs(os.path.join(self.root, "docs"))
        os.makedirs(os.path.join(self.root, "src"))
        self.old_env = os.environ.get("SIMIDE_MANIFEST_HOME")
        os.environ["SIMIDE_MANIFEST_HOME"] = self.home

    def tearDown(self):
        if self.old_env is None:
            os.environ.pop("SIMIDE_MANIFEST_HOME", None)
        else:
            os.environ["SIMIDE_MANIFEST_HOME"] = self.old_env
        shutil.rmtree(self.tmp)

    def put(self, rel, text):
        with open(os.path.join(self.root, rel), "w", encoding="utf-8") as fh:
            fh.write(text)

    def release(self, n, code):
        self.put("docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md", "".join(f"### Request {i}\n" for i in range(1, n + 1)))
        self.put("src/a.js", code)
        rm.write(self.root)

    def test_first_run_is_skipped(self):
        self.put("src/a.js", "x")
        self.assertEqual(rm.check(self.root)[0], "skip")

    def test_current_release_and_work_in_progress_pass(self):
        self.release(1, "v1")
        self.assertEqual(rm.check(self.root)[0], "ok")
        self.put("src/a.js", "v2-draft")  # editing is not a rollback
        self.assertEqual(rm.check(self.root)[0], "ok")

    def test_manifest_behind_context_log_is_stale(self):
        self.release(1, "v1")
        self.put("docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md", "### Request 1\n### Request 2\n")
        st, msgs = rm.check(self.root)
        self.assertEqual(st, "stale")
        self.assertIn("Request 2", msgs[0])
        os.environ["SIMIDE_MANIFEST_HOME"] = os.path.join(self.tmp, "other")  # CI: no local manifest
        self.assertEqual(rm.check(self.root)[0], "stale")

    def test_whole_folder_rollback_is_detected(self):
        self.release(1, "v1")
        snap = os.path.join(self.tmp, "snap")
        shutil.copytree(self.root, snap)
        self.release(2, "v2")
        shutil.rmtree(self.root)
        shutil.copytree(snap, self.root)  # Drive restores the P1 state
        st, msgs = rm.check(self.root)
        self.assertEqual(st, "rollback")
        self.assertIn("P1", msgs[0])

    def test_single_file_rollback_is_detected(self):
        self.release(1, "v1")
        self.release(2, "v2")
        self.put("src/a.js", "v1")  # only this file went back
        st, msgs = rm.check(self.root)
        self.assertEqual(st, "rollback")
        self.assertIn("src/a.js", " ".join(msgs))

    def test_missing_project_manifest_is_reported(self):
        self.release(1, "v1")
        os.remove(os.path.join(self.root, rm.NAME))
        self.assertEqual(rm.check(self.root)[0], "rollback")


if __name__ == "__main__":
    unittest.main()
