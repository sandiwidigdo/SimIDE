#!/usr/bin/env python3
"""Copy files changed in the git work copy (BASE..HEAD, minus projects/) into the Drive folder.
Protocol: refuse when the Drive file differs from the BASE blob (someone else changed it), archive the old Drive file to
logs_sim_archive/_prev_<tag>_<flat name>, atomic replace, sha256 check. Usage: sync_drive.py <work> <drive> <tag> <base> [--apply]"""

import pathlib
import hashlib, os, shutil, subprocess, sys

work, drive, tag, base = sys.argv[1:5]
apply = "--apply" in sys.argv
git = lambda *a: subprocess.run(["git", "-C", work] + list(a), capture_output=True, check=True).stdout
sha = lambda b: hashlib.sha256(b).hexdigest()
files = [f for f in git("diff", "--name-only", base, "HEAD").decode().splitlines() if f and not f.startswith("projects/")]
conflicts = []
for f in files:
    dst = os.path.join(drive, f)
    try:
        base_blob = git("show", f"{base}:{f}")
    except subprocess.CalledProcessError:
        base_blob = None
    if os.path.exists(dst):
        cur = pathlib.Path(dst).read_bytes()
        if base_blob is None or sha(cur) != sha(base_blob):
            if sha(cur) != sha(pathlib.Path(os.path.join(work, f)).read_bytes()):
                conflicts.append(f)
if conflicts:
    print("CONFLICT (Drive changed since base):", *conflicts, sep="\n  ")
    sys.exit(2)
arch = os.path.join(drive, "logs_sim_archive")
for f in files:
    src, dst = os.path.join(work, f), os.path.join(drive, f)
    if not os.path.exists(src):
        # P172: deleted/renamed in git → archive the Drive copy, then remove it (Drive = git)
        if os.path.exists(dst):
            if not apply:
                print("  would remove", f)
                continue
            shutil.copy2(dst, os.path.join(arch, f"_prev_{tag}_" + f.replace("/", "__")))
            os.remove(dst)
            print("  removed", f)
        continue
    if not apply:
        print("  would copy", f)
        continue
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.exists(dst):
        shutil.copy2(dst, os.path.join(arch, f"_prev_{tag}_" + f.replace("/", "__")))
    tmp = dst + ".simide_tmp"
    shutil.copy2(src, tmp)
    os.replace(tmp, dst)
    ok = sha(pathlib.Path(src).read_bytes()) == sha(pathlib.Path(dst).read_bytes())
    print(("  ok " if ok else "  MISMATCH ") + f)
    if not ok:
        sys.exit(1)
print("Done: all files verified by sha256." if apply else "Dry run.")
# P170: the mirror must hold no duplicate copies ("name (2).ext", "name 2.ext", "name 01.08.31.ext")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import drive_dup_check  # noqa: E402

import drive_mirror_check  # noqa: E402  P172: Drive = git, nothing more, nothing less

dup_failed = drive_dup_check.main([drive])
if apply and (drive_mirror_check.main([drive, "--repo", work]) or dup_failed):
    sys.exit(1)
if dup_failed:
    sys.exit(1)
