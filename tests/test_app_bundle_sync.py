import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import simide_app_bundle as m  # noqa: E402


def put(p, data):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f:
        f.write(data)


class AppBundleSyncTests(unittest.TestCase):
    def test_unchanged_bundle_is_not_touched(self):
        with tempfile.TemporaryDirectory() as t:
            src, dst = os.path.join(t, "a.app"), os.path.join(t, "b.app")
            put(os.path.join(src, "Contents", "MacOS", "SimIDE"), "bin")
            put(os.path.join(src, "Contents", "Info.plist"), "plist")
            self.assertTrue(m.sync_app_bundle(src, dst))
            ino = os.stat(dst).st_ino
            self.assertFalse(m.sync_app_bundle(src, dst), "second sync must change nothing")
            self.assertEqual(os.stat(dst).st_ino, ino, "bundle dir is never recreated")

    def test_changed_extra_and_removed_files(self):
        with tempfile.TemporaryDirectory() as t:
            src, dst = os.path.join(t, "a.app"), os.path.join(t, "b.app")
            put(os.path.join(src, "Contents", "Info.plist"), "v2")
            put(os.path.join(dst, "Contents", "Info.plist"), "v1")
            put(os.path.join(dst, "Contents", "Old", "x"), "stale")
            self.assertTrue(m.sync_app_bundle(src, dst))
            with open(os.path.join(dst, "Contents", "Info.plist")) as f:
                self.assertEqual(f.read(), "v2")
            self.assertFalse(os.path.exists(os.path.join(dst, "Contents", "Old")))


if __name__ == "__main__":
    unittest.main()
