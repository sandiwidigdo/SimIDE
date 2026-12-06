import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
import pr_merge as m  # noqa: E402

OK_PR = {"state": "OPEN", "baseRefName": "main", "mergeable": "MERGEABLE"}
GREEN = [{"name": "static-qa", "state": "SUCCESS"}, {"name": "runtime-qa", "state": "SUCCESS"}]


class PrMergeTests(unittest.TestCase):
    def test_green_pr_is_mergeable(self):
        self.assertEqual(m.verdict(GREEN, OK_PR), [])

    def test_failing_pending_or_missing_checks_block(self):
        self.assertTrue(m.verdict([GREEN[0], {"name": "runtime-qa", "state": "FAILURE"}], OK_PR))
        self.assertTrue(m.verdict([GREEN[0], {"name": "runtime-qa", "state": "IN_PROGRESS"}], OK_PR))
        self.assertTrue(m.verdict([GREEN[0]], OK_PR))

    def test_rerun_with_one_old_failure_still_blocks(self):
        self.assertTrue(m.verdict(GREEN + [{"name": "static-qa", "state": "FAILURE"}], OK_PR))

    def test_wrong_base_conflict_or_closed_block(self):
        self.assertTrue(m.verdict(GREEN, dict(OK_PR, baseRefName="dev")))
        self.assertTrue(m.verdict(GREEN, dict(OK_PR, mergeable="CONFLICTING")))
        self.assertTrue(m.verdict(GREEN, dict(OK_PR, state="MERGED")))


if __name__ == "__main__":
    unittest.main()
