"""Roadmap reading view (P95, P182): status badges, item specification cards and their links to the table rows."""

import importlib.util
import os
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("build_roadmap_html", os.path.join(HERE, "..", "tools", "build_roadmap_html.py"))
rh = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rh)

MD = """## 2. Plans

| ID | Plan / Idea | Status |
| :--- | :--- | :--- |
| **SEL-3** | Copy / paste | `PLANNED` |
| **SEL-9** | No spec yet | `APPROVED (concept)` |

## 6. Specifications

#### SEL-3 — Copy / paste with connections
- **Goal / problem:** paste keeps the conductors
### Next
plain text
"""


class RoadmapHtmlTest(unittest.TestCase):
    def test_status_badges_cover_english_status_words(self):
        self.assertEqual(rh.status_class("DONE"), "ok")
        self.assertEqual(rh.status_class("APPROVED (concept)"), "plan")
        self.assertEqual(rh.status_class("DEFERRED (user)"), "block")
        self.assertEqual(rh.status_class("NEEDS USER TEST"), "test")
        self.assertEqual(rh.status_class("PENDING APPROVAL"), "wait")
        self.assertEqual(rh.status_class("SUPERSEDED (P90)"), "block")
        self.assertEqual(rh.status_class("MERGED"), "block")
        self.assertIsNone(rh.status_class("src/03d.js"))
        self.assertIn('<span class="st plan">APPROVED (concept)</span>', rh.inline("`APPROVED (concept)`"))
        self.assertIn("<code>src/03d.js</code>", rh.inline("`src/03d.js`"))

    def test_spec_cards_link_both_ways(self):
        body, toc = rh.convert(MD)
        self.assertIn('<tr id="row-sel-3">', body)
        self.assertIn('href="#spec-sel-3"', body)
        self.assertIn('<div class="spec" id="spec-sel-3">', body)
        self.assertIn('href="#row-sel-3"', body)
        self.assertNotIn("row-sel-9", body, "no link without a specification")
        self.assertEqual(body.count('<div class="spec"'), body.count("</div>") - body.count('<div class="tw">'))
        self.assertIn("next", [t.lower() for _, _, t in toc])

    def test_build_is_deterministic_and_english(self):
        a, b = rh.build(MD, "0" * 64), rh.build(MD, "0" * 64)
        self.assertEqual(a, b)
        self.assertIn('<html lang="en">', a)

    def test_html_sha_reads_the_source_hash_from_the_html_head(self):
        import tempfile

        old = rh.DST
        try:
            with tempfile.TemporaryDirectory() as d:
                rh.DST = os.path.join(d, "r.html")
                self.assertIsNone(rh.html_sha(), "missing file -> None")
                with open(rh.DST, "w", encoding="utf-8") as f:
                    f.write('<meta name="simide-source-sha256" content="' + "a" * 64 + '">')
                self.assertEqual(rh.html_sha(), "a" * 64)
                with open(rh.DST, "w", encoding="utf-8") as f:
                    f.write("<html></html>")
                self.assertIsNone(rh.html_sha(), "no meta -> None")
        finally:
            rh.DST = old


if __name__ == "__main__":
    unittest.main()
