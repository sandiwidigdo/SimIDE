import os
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
import drive_mirror_check as m  # noqa: E402


def put(root, rel, data="x"):
    p = os.path.join(root, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f:
        f.write(data)


class DriveMirrorCheckTests(unittest.TestCase):
    def test_local_data_patterns(self):
        for ok in [
            "logs_sim_archive/_prev_x",
            "projects/logs_sim/a.csv",
            "projects/a/b/diagram.json.bak",
            "projects/server_workspace/dashboard_config.json",
            "projects/.simide/compile_status.json",
        ]:
            self.assertTrue(m.is_local_data(ok), ok)
        for bad in ["server_workspace/x.py", "logs_sim/a.csv", "dashboard_config.json", "src/__pycache__/a.pyc"]:
            self.assertFalse(m.is_local_data(bad), bad)

    def test_compare_extra_missing_different(self):
        with tempfile.TemporaryDirectory() as repo, tempfile.TemporaryDirectory() as drive:
            subprocess.run(["git", "init", "-q", repo], check=True)
            for rel, data in [("a.txt", "1"), ("src/b.js", "2"), ("c.txt", "3")]:
                put(repo, rel, data)
            subprocess.run(["git", "-C", repo, "add", "-A"], check=True)
            put(drive, "a.txt", "1")
            put(drive, "src/b.js", "changed")
            put(drive, "server_workspace/old.py")
            put(drive, "projects/logs_sim/run.csv")
            put(drive, ".DS_Store")
            extra, missing, different = m.compare(drive, repo)
            self.assertEqual(extra, ["server_workspace/old.py"])
            self.assertEqual(missing, ["c.txt"])
            self.assertEqual(different, ["src/b.js"])

    def test_user_data_in_projects_warns_only(self):
        with tempfile.TemporaryDirectory() as repo, tempfile.TemporaryDirectory() as drive:
            subprocess.run(["git", "init", "-q", repo], check=True)
            put(repo, "projects/p/diagram.json", "1")
            subprocess.run(["git", "-C", repo, "add", "-A"], check=True)
            put(drive, "projects/p/diagram.json", "edited in the app")
            put(drive, "projects/p/new_page.json")
            self.assertEqual(m.main([drive, "--repo", repo]), 0)
            put(drive, "stray.txt")
            self.assertEqual(m.main([drive, "--repo", repo]), 1)


if __name__ == "__main__":
    unittest.main()
