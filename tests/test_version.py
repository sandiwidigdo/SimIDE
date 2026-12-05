import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
import version as v  # noqa: E402


class VersionTests(unittest.TestCase):
    def test_bump(self):
        self.assertEqual(v.bump("0.1.9", "patch"), "0.1.10")
        self.assertEqual(v.bump("0.1.9", "minor"), "0.2.0")
        self.assertEqual(v.bump("0.1.9", "major"), "1.0.0")

    def test_stamp_rewrites_every_tag_and_keeps_others(self):
        html = '<link rel="stylesheet" href="src/a.css?v=old"><script src="src/b.js"></script><script src="x.js?v=keep"></script>'
        out = v.stamp(html, "1.2.3-abcd1234")
        self.assertEqual(v.html_versions(out), ["1.2.3-abcd1234"])
        self.assertIn('x.js?v=keep"', out)

    def test_hash_follows_content_only(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "src"))
            p = os.path.join(d, "src", "a.js")
            with open(p, "w") as f:
                f.write("1")
            h1 = v.src_hash(d)
            self.assertEqual(h1, v.src_hash(d))
            with open(p, "w") as f:
                f.write("2")
            self.assertNotEqual(h1, v.src_hash(d))

    def test_release_changelog(self):
        out = v.release_changelog("# C\n\n## [Unreleased]\n- x\n", "0.2.0", "2026-12-06")
        self.assertIn("## [Unreleased]\n\n## [0.2.0] - 2026-12-06\n- x", out)


if __name__ == "__main__":
    unittest.main()
