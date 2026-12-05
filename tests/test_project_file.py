"""PROJ-FILE-1 (P129): single project file <Project>.sim — format, open by file, index refresh, OS open request."""

import json
import os
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import simide_bridge as b  # noqa: E402
import simide_desktop as d  # noqa: E402


class ProjectFileTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = os.path.realpath(self.tmp.name)
        self.cfg = os.path.join(self.root, "cfg")
        self.env = mock.patch.dict(os.environ, {"SIMIDE_USER_CONFIG_DIR": self.cfg})
        self.env.start()
        self.proj = os.path.join(self.root, "Plant A")
        os.makedirs(self.proj)
        with open(os.path.join(self.proj, "workspace_tree.json"), "w") as fh:
            json.dump({"nodes": [{"id": "n1", "name": "Pump", "folder": "pump", "board_id": "uno", "ino_file": "a.ino"}]}, fh)

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def test_ensure_creates_valid_file_named_after_project(self):
        f = b.ensure_project_file(self.proj, "Plant A")
        self.assertEqual(os.path.basename(f), "Plant A.sim")
        data, err = b.read_project_file(f)
        self.assertIsNone(err)
        self.assertEqual(data["format"], "simide-project")
        self.assertEqual(data["format_version"], 1)
        self.assertEqual(data["index"]["workspace_tree"], "workspace_tree.json")
        self.assertEqual(data["index"]["nodes"][0]["id"], "n1")
        self.assertEqual(sorted(os.listdir(self.proj)), ["Plant A.sim", "workspace_tree.json"])  # nothing else written

    def test_ensure_is_idempotent_and_refreshes_index(self):
        f = b.ensure_project_file(self.proj, "Plant A")
        m1 = os.path.getmtime(f)
        created = b.read_project_file(f)[0]["created"]
        self.assertEqual(b.ensure_project_file(self.proj), f)
        self.assertEqual(os.path.getmtime(f), m1)
        with open(os.path.join(self.proj, "workspace_tree.json"), "w") as fh:
            json.dump({"nodes": [{"id": "n1"}, {"id": "n2"}]}, fh)
        b.ensure_project_file(self.proj)
        data = b.read_project_file(f)[0]
        self.assertEqual([n["id"] for n in data["index"]["nodes"]], ["n1", "n2"])
        self.assertEqual(data["created"], created)

    def test_unsafe_name_chars_are_replaced(self):
        f = b.ensure_project_file(self.proj, 'A/B:C*?"')
        self.assertEqual(os.path.dirname(f), self.proj)
        self.assertTrue(os.path.basename(f).endswith(".sim"))
        self.assertNotIn("/", os.path.basename(f)[:-4])

    def test_resolve_accepts_file_or_folder_and_rejects_foreign_files(self):
        f = b.ensure_project_file(self.proj, "Plant A")
        self.assertEqual(b.resolve_project_target(f)[:2], (self.proj, f))
        self.assertEqual(b.resolve_project_target(self.proj)[0], self.proj)
        bad = os.path.join(self.root, "other.sim")
        with open(bad, "w") as fh:
            fh.write('{"format": "something-else"}')
        self.assertIsNotNone(b.resolve_project_target(bad)[2])
        newer = os.path.join(self.root, "newer.sim")
        with open(newer, "w") as fh:
            json.dump({"format": "simide-project", "format_version": 99}, fh)
        self.assertIn("not supported", b.resolve_project_target(newer)[2])
        self.assertIsNotNone(b.resolve_project_target(os.path.join(self.root, "missing.sim"))[2])

    def test_switch_by_file_records_project_file_in_recents(self):
        f = b.ensure_project_file(self.proj, "Plant A")
        with mock.patch.object(
            b.owner_module("load_cluster_profile"),
            "load_cluster_profile",
            return_value={"node_port_map": {}, "pin_macro_to_role": {}, "name": ""},
        ):
            old = b.SIMIDE_ACTIVE_PROJECT_DIR
            try:
                res, err = b.switch_active_project(f)
            finally:
                b.SIMIDE_ACTIVE_PROJECT_DIR = old
        self.assertIsNone(err)
        self.assertEqual(res["project_file"], f)
        self.assertEqual(b.list_recent_projects()[0]["project_file"], f)

    def test_open_request_queue_roundtrip(self):
        f = b.ensure_project_file(self.proj, "Plant A")
        self.assertTrue(d.queue_open_project_request(f))
        self.assertEqual(b.take_open_request(), f)
        self.assertEqual(b.take_open_request(), "")  # consumed once
        self.assertFalse(d.queue_open_project_request(os.path.join(self.proj, "workspace_tree.json")))

    def test_windows_command_passes_file_as_quoted_argument(self):
        cmd = d.windows_file_association_command("C:\\Py\\python.exe", "C:\\SimIDE\\simide_desktop.py")
        self.assertTrue(cmd.endswith('--open-project "%1"'))
        self.assertIn('"C:\\SimIDE\\simide_desktop.py"', cmd)

    def test_native_file_dialog_is_limited_to_sim(self):
        import subprocess

        with (
            mock.patch.object(b.sys, "platform", "darwin"),
            mock.patch.object(b.subprocess, "run", return_value=subprocess.CompletedProcess([], 1, "", "User canceled. (-128)")) as run,
        ):
            self.assertEqual(b.pick_native_file(self.proj), {"status": "cancelled"})
        self.assertIn('of type {"sim"}', " ".join(run.call_args[0][0]))


if __name__ == "__main__":
    unittest.main()
