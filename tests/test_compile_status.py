"""P131: compile status is stored in the project folder and reused only for identical firmware."""
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import simide_bridge as b  # noqa: E402


class CompileStatusTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.proj = os.path.realpath(self.tmp.name)
        self.p = mock.patch.object(b.owner_module("SIMIDE_ACTIVE_PROJECT_DIR"), "SIMIDE_ACTIVE_PROJECT_DIR", self.proj)
        self.p.start()
        b._COMPILE_CACHE.clear()

    def tearDown(self):
        self.p.stop()
        b._COMPILE_CACHE.clear()
        self.tmp.cleanup()

    def test_status_file_lives_in_project(self):
        self.assertEqual(b._compile_cache_file(), os.path.join(self.proj, ".simide", "compile_status.json"))

    def test_put_get_survives_restart_and_any_change_resets(self):
        key = b._compile_cache_key("esp32", "a.ino", "void setup(){}")
        b._compile_cache_put(key, {"status": "success", "compile_seconds": 12.5}, 12.5)
        b._COMPILE_CACHE.clear()                       # bridge restart
        self.assertEqual(b._compile_cache_get(key)["status"], "success")
        for other in (("esp32", "a.ino", "void setup(){ }"), ("uno", "a.ino", "void setup(){}"), ("esp32", "b.ino", "void setup(){}")):
            self.assertIsNone(b._compile_cache_get(b._compile_cache_key(*other)), other)
        with open(b._compile_cache_file()) as fh:
            self.assertIn(key, json.load(fh)["entries"])

    def test_clear_removes_project_status(self):
        key = b._compile_cache_key("esp32", "a.ino", "x")
        b._compile_cache_put(key, {"status": "success"}, 1)
        b._compile_cache_clear()
        self.assertFalse(os.path.exists(b._compile_cache_file()))
        self.assertIsNone(b._compile_cache_get(key))

    def test_entries_are_capped(self):
        for i in range(b._COMPILE_CACHE_MAX + 5):
            b._compile_cache_put(b._compile_cache_key("e", "a.ino", str(i)), {"status": "success"}, 1)
        self.assertEqual(len(b._compile_cache_load()["entries"]), b._COMPILE_CACHE_MAX)


if __name__ == "__main__":
    unittest.main()
