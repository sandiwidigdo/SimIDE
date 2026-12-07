#!/usr/bin/env python3
"""Find duplicate copies that cloud sync / Finder leave in the Drive mirror (P170).

Patterns: "name (2).ext" (Google Drive conflict copy), "name 2.ext" / "name.json 2.bak2" (Finder duplicate),
"name 01.08.31.ext" (Drive time-stamped copy); also root files that were deleted on purpose (FORBIDDEN_ROOT). logs_sim_archive/ and vendor_packages/ are skipped.

  python3 tools/drive_dup_check.py "<Drive folder>"   exit 1 and list them when any exist
"""

import os
import re
import sys

PATTERNS = (
    re.compile(r" \(\d+\)(\.[^/]*)?$"),  # name (2).ext
    re.compile(r" \d{2}\.\d{2}\.\d{2}(\.[^/]*)?$"),  # name 01.08.31.ext
    re.compile(r"\.[A-Za-z0-9]+ \d+\.[A-Za-z0-9]+$"),  # name.json 2.bak2
    re.compile(r"^[^.]+ \d+\.[A-Za-z0-9]+$"),  # name 2.ext (no dot before the number)
)
# P171: root entries the user deleted that must never come back (Google Drive restored the first two on 5 Dec 2026);
# a root dashboard_config.json may also hold a bot token.
FORBIDDEN_ROOT = ("Dashboard_V13_36.py", "dashboard_config.json", "SIMIDE_TASK_PROGRESS.md", "__pycache__", "Request")
FORBIDDEN_ROOT_PREFIXES = ("sudo ", "chmod ")  # files accidentally named after shell commands
SKIP_DIRS = {"logs_sim_archive", "vendor_packages", ".git", "node_modules"}


def is_duplicate_name(name):
    return any(p.search(name) for p in PATTERNS)


def find_duplicates(root):
    found = []
    for d, dirs, files in os.walk(root):
        rel = os.path.relpath(d, root)
        if rel == ".":
            dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for name in sorted(dirs + files):
            if is_duplicate_name(name):
                found.append(os.path.normpath(os.path.join(rel, name)).replace(os.sep, "/"))  # FND-13: same report on every OS
        dirs[:] = [x for x in dirs if not is_duplicate_name(x)]  # report a duplicated folder once
    return sorted(found)


def find_forbidden(root):
    names = os.listdir(root) if os.path.isdir(root) else []
    return sorted(n for n in names if n in FORBIDDEN_ROOT or n.startswith(FORBIDDEN_ROOT_PREFIXES))


def main(argv):
    if not argv:
        raise SystemExit(__doc__)
    dups = find_duplicates(argv[0])
    bad = find_forbidden(argv[0])
    if bad:
        print("deleted files came back in the Drive mirror root (move them to the Trash; check Drive > Activity for who restored them):")
        print("  " + "\n  ".join(bad))
    if dups:
        print(f"{len(dups)} duplicate copies in the Drive mirror (keep the newest, archive unique content, trash the rest):")
        print("  " + "\n  ".join(dups))
        return 1
    if bad:
        return 1
    print("no duplicate copies or returned files in the Drive mirror")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
