#!/usr/bin/env python3
"""Ship the current branch in one command (P185): commit, push, open or reuse the PR, wait for CI, merge with
tools/pr_merge.py, update main and sync the Google Drive mirror.

  python3 -B tools/ship.py --title "P185: …" (--body "…" | --body-file F) [--trailer "Co-Authored-By: …"]…
                           [--tag short] [--no-merge] [--no-sync]

Run tools/finish.py first. Never on main. The Drive folder comes from $SIMIDE_DRIVE_DIR or the one-line file
drive_dir.txt in the SimIDE app-data folder (macOS ~/Library/Application Support/SimIDE/, Windows %APPDATA%\\SimIDE\\,
Linux ~/.config/simide/) — never from the repo. Without it the sync is skipped and the P165 "Drive sync PENDING"
line to add to SIMIDE_WORK_CHECKPOINT.md is printed.
"""

import argparse
import datetime
import json
import os
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = sys.executable or "python3"


def run(cmd, check=True):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise SystemExit(f"FAIL {' '.join(cmd[:4])}: {(r.stderr or r.stdout).strip()[:400]}")
    return r


def app_data_dir(platform=sys.platform, env=os.environ):
    if platform == "darwin":
        return os.path.expanduser("~/Library/Application Support/SimIDE")
    if platform.startswith("win"):
        return os.path.join(env.get("APPDATA", os.path.expanduser("~")), "SimIDE")
    return os.path.expanduser("~/.config/simide")


def drive_dir(env=os.environ, platform=sys.platform):
    """The local Drive mirror folder, or None when this machine has none configured / reachable."""
    d = env.get("SIMIDE_DRIVE_DIR")
    if not d:
        f = os.path.join(app_data_dir(platform, env), "drive_dir.txt")
        if os.path.isfile(f):
            with open(f, encoding="utf-8") as fh:
                d = fh.read().strip()
    return d if d and os.path.isdir(d) else None


def sync_tag(tag, today=None):
    return (today or datetime.date.today()).strftime("%Y%m%d") + (tag or "ship")


def commit_message(title, trailers):
    return title + ("\n\n" + "\n".join(trailers) if trailers else "")


def pr_number(branch):
    r = run(["gh", "pr", "view", branch, "--json", "number,url"], check=False)
    if r.returncode != 0:
        return None, None
    d = json.loads(r.stdout)
    return d["number"], d["url"]


def wait_and_merge(number, tries=3):
    for _ in range(tries):
        run(["gh", "pr", "checks", str(number), "--watch", "--interval", "30"], check=False)  # network hiccups: retried
        r = run([PY, "-B", "tools/pr_merge.py", str(number)], check=False)
        last = (r.stdout or r.stderr).strip().splitlines()[-1:] or [""]
        if r.returncode == 0:
            print(f"  ok   merge: {last[0]}")
            return True
        print(f"  wait merge: {last[0]}")
        time.sleep(20)
    return False


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--title", required=True)
    ap.add_argument("--body", default="")
    ap.add_argument("--body-file")
    ap.add_argument("--trailer", action="append", default=[])
    ap.add_argument("--tag", default="")
    ap.add_argument("--no-merge", action="store_true")
    ap.add_argument("--no-sync", action="store_true")
    a = ap.parse_args(argv)
    branch = run(["git", "branch", "--show-current"]).stdout.strip()
    if branch in ("", "main"):
        raise SystemExit("FAIL ship: run it on a task branch, never on main")
    run(["git", "fetch", "-q", "origin", "main"])
    base = run(["git", "rev-parse", "origin/main"]).stdout.strip()
    run(["git", "add", "-A"])
    if run(["git", "diff", "--cached", "--quiet"], check=False).returncode != 0:
        run(["git", "commit", "-q", "-m", commit_message(a.title, a.trailer)])
        print("  ok   commit")
    run(["git", "push", "-q", "-u", "origin", branch])
    print("  ok   push")
    number, url = pr_number(branch)
    if not number:
        body = a.body
        if a.body_file:
            with open(a.body_file, encoding="utf-8") as f:
                body = f.read()
        run(["gh", "pr", "create", "--base", "main", "--head", branch, "--title", a.title, "--body", body])
        number, url = pr_number(branch)
    print(f"  ok   PR {url}")
    if a.no_merge:
        return 0
    if not wait_and_merge(number):
        print("FAIL merge: checks not green — see the PR")
        return 1
    run(["git", "checkout", "-q", "main"])
    run(["git", "pull", "-q", "--ff-only"])
    head = run(["git", "log", "--oneline", "-1"]).stdout.strip()
    print(f"  ok   main {head}")
    if a.no_sync:
        return 0
    d = drive_dir()
    if not d:
        today = datetime.date.today().strftime("%-d %b %Y") if sys.platform != "win32" else str(datetime.date.today())
        print(
            f"  SKIP Drive sync: no Drive folder here — add to SIMIDE_WORK_CHECKPOINT.md '## Drive sync PENDING': "
            f"- `{base[:7]}..{head.split()[0]}` {today} {a.title.split(':')[0]}"
        )
        return 0
    r = run([PY, "-B", "tools/sync_drive.py", ".", d, sync_tag(a.tag), base, "--apply"], check=False)
    tail = (r.stdout or r.stderr).strip().splitlines()[-1:] or [""]
    print(f"  {'ok  ' if r.returncode == 0 else 'FAIL'} Drive sync: {tail[0]}")
    return r.returncode


if __name__ == "__main__":
    sys.exit(main())
