#!/usr/bin/env python3
"""Drive mirror = GitHub main (P172). The Google Drive SimIDE folder must hold exactly the files git tracks, with the
same bytes, plus only the local data listed in LOCAL_DATA (gitignored on purpose: user run data, secrets, archives).

  python3 tools/drive_mirror_check.py "<Drive folder>" [--repo .]

projects/ is user data edited by the app inside Drive: new or changed files there are reported as USER DATA (warning,
commit them through a PR to bring git up to date) but do not fail the check.
Exit 1 lists: EXTRA (on Drive, not in git and not local data), MISSING (in git, not on Drive), DIFFERENT (bytes differ).
Fix: missing/different → python3 -B tools/sync_drive.py …; extra → archive unique content to logs_sim_archive/_prev_<tag>_…
(or add it to git through a PR), move the rest to the Trash. Empty folders are ignored (git cannot track them).
"""

import fnmatch
import hashlib
import os
import subprocess
import sys

# Paths that live only on Drive, never in git (keep in step with .gitignore)
LOCAL_DATA = (
    "logs_sim_archive/*",  # _prev_ archive of the Drive protocol
    "projects/logs_sim/*",  # simulation run logs
    "projects/exports_pdf/*",  # PDF exports
    "projects/.simide/*",  # compile status cache
    "projects/*.bak",  # atomic-save backups (any depth below projects/)
    "projects/server_workspace/dashboard_config.json",  # real bot tokens (secret)
)
IGNORED_NAMES = {".DS_Store", "Icon\r", ".localized"}


def is_local_data(rel):
    return any(fnmatch.fnmatch(rel, pat) for pat in LOCAL_DATA)


def git_files(repo):
    out = subprocess.run(["git", "-C", repo, "ls-files", "-z"], capture_output=True, check=True).stdout
    return {p.decode("utf-8") for p in out.split(b"\0") if p}


def drive_files(root):
    found = set()
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x != ".git"]
        for n in files:
            if n not in IGNORED_NAMES:
                found.add(os.path.relpath(os.path.join(d, n), root).replace(os.sep, "/"))
    return found


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def compare(drive, repo):
    tracked, present = git_files(repo), drive_files(drive)
    extra = sorted(p for p in present - tracked if not is_local_data(p))
    missing = sorted(tracked - present)
    different = []
    for p in sorted(tracked & present):
        a, b = os.path.join(drive, p), os.path.join(repo, p)
        if os.path.getsize(a) != os.path.getsize(b) or sha(a) != sha(b):
            different.append(p)
    return extra, missing, different


def main(argv):
    if not argv:
        raise SystemExit(__doc__)
    repo = argv[argv.index("--repo") + 1] if "--repo" in argv else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    extra, missing, different = compare(argv[0], repo)
    user = [p for p in extra + different if p.startswith("projects/")]
    extra = [p for p in extra if not p.startswith("projects/")]
    different = [p for p in different if not p.startswith("projects/")]
    if user:
        print(f"USER DATA changed in Drive (warning — commit via PR to update git): {len(user)}\n  " + "\n  ".join(user[:20]))
    for label, items in (("EXTRA (not in git)", extra), ("MISSING", missing), ("DIFFERENT", different)):
        if items:
            print(f"{label}: {len(items)}\n  " + "\n  ".join(items[:50]) + ("\n  …" if len(items) > 50 else ""))
    if extra or missing or different:
        print("Drive mirror != git (see tools/drive_mirror_check.py for the fix)")
        return 1
    print("Drive mirror = git: every tracked file present and identical, no extra files")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
