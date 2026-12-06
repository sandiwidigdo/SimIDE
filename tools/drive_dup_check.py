#!/usr/bin/env python3
"""Find duplicate copies that cloud sync / Finder leave in the Drive mirror (P170).

Patterns: "name (2).ext" (Google Drive conflict copy), "name 2.ext" / "name.json 2.bak2" (Finder duplicate),
"name 01.08.31.ext" (Drive time-stamped copy). logs_sim_archive/ and vendor_packages/ are skipped.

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
                found.append(os.path.normpath(os.path.join(rel, name)))
        dirs[:] = [x for x in dirs if not is_duplicate_name(x)]  # report a duplicated folder once
    return sorted(found)


def main(argv):
    if not argv:
        raise SystemExit(__doc__)
    dups = find_duplicates(argv[0])
    if dups:
        print(f"{len(dups)} duplicate copies in the Drive mirror (keep the newest, archive unique content, trash the rest):")
        print("  " + "\n  ".join(dups))
        return 1
    print("no duplicate copies in the Drive mirror")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
