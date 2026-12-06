import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
import drive_dup_check as c  # noqa: E402


class DriveDupCheckTests(unittest.TestCase):
    def test_names(self):
        for dup in [
            "SimIDE (12).app",
            "start_simide (1).command",
            "projects (1)",
            "Dashboard_V13_36 01.08.31.py",
            "sub_relay_pumps.json 2.bak2",
            "notes 2.txt",
        ]:
            self.assertTrue(c.is_duplicate_name(dup), dup)
        for ok in [
            "SimIDE.app",
            "Dashboard_V13_48.py",
            "mega_1_Groundtank_v22_12.ino",
            "diagram.json.bak2",
            "SimIDE_Layout_1__Main_A3__A3.pdf",
            "simide_studio.html",
            "chart.umd.js",
        ]:
            self.assertFalse(c.is_duplicate_name(ok), ok)

    def test_walk_skips_archive_and_reports_folder_once(self):
        with tempfile.TemporaryDirectory() as t:
            for p in ["logs_sim_archive/x (1).py", "src (1)/a.js", "src/a.js", "projects/p/d.json 2.bak2"]:
                os.makedirs(os.path.dirname(os.path.join(t, p)), exist_ok=True)
                open(os.path.join(t, p), "w").close()
            self.assertEqual(c.find_duplicates(t), ["projects/p/d.json 2.bak2", "src (1)"])

    def test_forbidden_root_files(self):
        with tempfile.TemporaryDirectory() as t:
            for n in ["Dashboard_V13_36.py", "dashboard_config.json", "sudo xattr -c x", "simide_bridge.py"]:
                open(os.path.join(t, n), "w").close()
            os.makedirs(os.path.join(t, "projects"))
            open(os.path.join(t, "projects", "dashboard_config.json"), "w").close()
            self.assertEqual(c.find_forbidden(t), ["Dashboard_V13_36.py", "dashboard_config.json", "sudo xattr -c x"])
            self.assertEqual(c.main([t]), 1)


if __name__ == "__main__":
    unittest.main()
