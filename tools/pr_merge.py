#!/usr/bin/env python3
"""Merge a PR only when every required CI check is green (P168; GitHub branch protection is not enabled, see docs/GIT_WORKFLOW.md).

  python3 tools/pr_merge.py <PR number> [--dry-run]

Refuses when a required check (static-qa, runtime-qa) is missing, pending or failing, when the PR is not mergeable,
or when its base is not main. Merges with squash and deletes the branch.
"""

import json
import subprocess
import sys

REQUIRED = ("static-qa", "runtime-qa")


def gh(*args):
    r = subprocess.run(["gh", *args], capture_output=True, text=True)
    if r.returncode not in (0, 8):  # 8 = checks pending
        raise SystemExit(f"gh {' '.join(args)} failed: {r.stderr.strip()}")
    return r.stdout


def verdict(checks, pr):
    """Return a list of problems (empty = safe to merge). checks: [{name, state}], pr: {baseRefName, mergeable, state}."""
    problems = []
    if pr.get("state") != "OPEN":
        problems.append(f"PR is {pr.get('state')}")
    if pr.get("baseRefName") != "main":
        problems.append(f"base is {pr.get('baseRefName')}, not main")
    if pr.get("mergeable") == "CONFLICTING":
        problems.append("PR has merge conflicts")
    for name in REQUIRED:
        states = [c.get("state") for c in checks if c.get("name") == name]
        if not states:
            problems.append(f"required check {name} has not run")
        elif any(s != "SUCCESS" for s in states):
            problems.append(f"{name}: {', '.join(sorted(set(states)))}")
    return problems


def main(argv):
    if not argv or not argv[0].isdigit():
        raise SystemExit(__doc__)
    n = argv[0]
    pr = json.loads(gh("pr", "view", n, "--json", "state,baseRefName,mergeable"))
    checks = json.loads(gh("pr", "checks", n, "--json", "name,state") or "[]")
    problems = verdict(checks, pr)
    if problems:
        print(f"PR #{n} NOT merged:\n  " + "\n  ".join(problems))
        return 1
    if "--dry-run" in argv:
        print(f"PR #{n}: all required checks green — would merge")
        return 0
    gh("pr", "merge", n, "--squash", "--delete-branch")
    print(f"PR #{n} merged (squash); required checks: {', '.join(REQUIRED)} green")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
