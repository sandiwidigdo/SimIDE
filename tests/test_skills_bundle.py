"""Shared agent skills (P117): tools/build_skills_bundle.py validates Skills/ and keeps the index and zip current."""

import pathlib
import importlib.util
import os
import shutil
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("build_skills_bundle", os.path.join(HERE, "..", "tools", "build_skills_bundle.py"))
sb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sb)


class SkillsBundleTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = (sb.DIR, sb.README, sb.ZIP)
        os.environ["SIMIDE_SKILL_UPLOAD_DIR"] = os.path.join(self.tmp, "upload")
        sb.DIR = os.path.join(self.tmp, "Skills")
        sb.README, sb.ZIP = os.path.join(sb.DIR, "README.md"), os.path.join(self.tmp, "bundle.zip")
        os.makedirs(os.path.join(sb.DIR, "good-skill"))
        self.put("good-skill", "good-skill", "Does a thing. Use when needed.")
        with open(sb.README, "w", encoding="utf-8") as fh:
            fh.write(f"# Skills\n\n{sb.BEGIN}\n{sb.END}\n")

    def tearDown(self):
        sb.DIR, sb.README, sb.ZIP = self.saved
        os.environ.pop("SIMIDE_SKILL_UPLOAD_DIR", None)
        shutil.rmtree(self.tmp)

    def put(self, folder, name, desc, body="## Steps\n"):
        os.makedirs(os.path.join(sb.DIR, folder), exist_ok=True)
        with open(os.path.join(sb.DIR, folder, "SKILL.md"), "w", encoding="utf-8") as fh:
            fh.write(f"---\nname: {name}\ndescription: {desc}\n---\n{body}")

    def build(self):
        readme = sb.readme_with_index()
        with open(sb.README, "w", encoding="utf-8") as fh:
            fh.write(readme)
        with open(sb.ZIP, "wb") as fh:
            fh.write(sb.zip_bytes())

    def test_build_then_check_is_clean_and_deterministic(self):
        self.build()
        self.assertEqual(sb.check(), [])
        self.assertEqual(sb.zip_bytes(), sb.zip_bytes())
        self.assertIn("good-skill", pathlib.Path(sb.README).read_text(encoding="utf-8"))

    def test_new_skill_makes_index_and_zip_stale(self):
        self.build()
        self.put("new-skill", "new-skill", "Another. Use when needed.")
        errs = " ".join(sb.check())
        self.assertIn("index is stale", errs)
        self.assertIn("zip is stale", errs)

    def test_invalid_skill_is_rejected(self):
        self.put("bad", "other-name", "x", body="contact me at someone@example.com\n")
        errs = " ".join(sb.validate())
        self.assertIn("!= folder", errs)
        self.assertIn("email", errs)


if __name__ == "__main__":
    unittest.main()

    def test_upload_queue_tracks_changes_since_last_upload(self):
        import zipfile

        self.assertEqual(sb.refresh_upload_queue(), ["good-skill"])
        zpath = os.path.join(self.tmp, "upload", "pending", "good-skill.zip")
        with zipfile.ZipFile(zpath) as z:
            self.assertEqual(z.namelist(), ["good-skill/SKILL.md"])
        self.assertEqual(sb.skill_zip_bytes("good-skill"), sb.skill_zip_bytes("good-skill"))
        self.assertEqual(sb.mark_uploaded(["all"]), [])
        self.assertFalse(os.path.exists(zpath))
        self.put("good-skill", "good-skill", "Changed. Use when needed.")
        self.assertEqual(sb.refresh_upload_queue(), ["good-skill"])
        with self.assertRaises(SystemExit):
            sb.mark_uploaded(["nope"])

    def test_description_with_tag_is_rejected(self):
        self.put("tag-skill", "tag-skill", "Works on <script> files. Use when needed.")
        self.assertIn("XML/HTML tag", " ".join(sb.validate()))
