#!/usr/bin/env python3
"""SimIDE — rollback guard (P116): detects a project folder that went back to an older version
(Google Drive restoring an old state, a local restore, a stale copy), which the normal QA cannot see
because an old snapshot is consistent with itself.

Two copies of the release manifest:
  * <project>/release_manifest.json            travels with the project (Drive)
  * <local store>/release_manifest_SimIDE.json  stays on this computer, outside Drive
      macOS  ~/Library/Application Support/SimIDE/     Windows  %APPDATA%\\SimIDE\\     Linux  ~/.config/simide/
      (override: SIMIDE_MANIFEST_HOME)
The local copy keeps a history of the sha256 of every file in earlier releases.

    python3 tools/release_manifest.py --write   after QA is green, before syncing to Drive (records request N + hashes)
    python3 tools/release_manifest.py --check   exit 1 on a rollback, 0 otherwise (QA S5.13 runs it)

A rollback is reported when
  1. the local copy knows a newer request than the project manifest (whole folder went back), or
  2. a file's current content equals the content it had in an EARLIER release while the latest release recorded
     something else (single file went back). Work in progress produces new hashes and is never reported.
User data (projects/, logs, custom parts) is not covered. Zero dependencies, offline, deterministic.
"""

import hashlib
import json
import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = "release_manifest.json"
KEY = "SimIDE"
HISTORY = 30  # releases kept per file in the local history
SKIP_DIRS = {
    ".git",
    "projects",
    "logs_sim",
    "logs_sim_archive",
    "vendor_packages",
    "server_workspace",
    "exports_pdf",
    "SimIDE.app",
    "Start SimIDE.app",
    "__pycache__",
    "Request",
    "node_modules",
}
SKIP_FILES = {NAME, "custom_parts_library.json", ".DS_Store"}
EXTS = (
    ".md",
    ".html",
    ".py",
    ".js",
    ".json",
    ".css",
    ".command",
    ".bat",
    ".txt",
    ".svg",
    ".ts",
    ".ignore",
    ".cursorignore",
    ".geminiignore",
)


def local_dir():
    if os.environ.get("SIMIDE_MANIFEST_HOME"):
        return os.environ["SIMIDE_MANIFEST_HOME"]
    if sys.platform == "darwin":
        return os.path.expanduser("~/Library/Application Support/SimIDE")
    if os.name == "nt":
        return os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "SimIDE")
    return os.path.expanduser("~/.config/simide")


def local_path():
    return os.path.join(local_dir(), f"release_manifest_{KEY}.json")


def tracked_files(root):
    out = []
    for d, dirs, files in os.walk(root):
        rel = os.path.relpath(d, root)
        dirs[:] = sorted(x for x in dirs if x not in SKIP_DIRS and not (rel == "." and x.startswith(".")) and x != "__pycache__")
        for f in sorted(files):
            if f in SKIP_FILES or f.endswith(".pyc") or not (f.endswith(EXTS) or f in (".ignore", ".cursorignore", ".geminiignore")):
                continue
            out.append(os.path.normpath(os.path.join(rel, f)).replace(os.sep, "/"))
    return out


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def hashes(root):
    return {f: sha(os.path.join(root, f)) for f in tracked_files(root)}


def latest_request(root):
    """Highest 'Request N' in the context log (the project's own version counter)."""
    p = os.path.join(root, "docs", "SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md")
    try:
        with open(p, encoding="utf-8") as fh:
            txt = fh.read()
    except OSError:
        return 0
    nums = [int(n) for n in re.findall(r"^### Request (\d+)", txt, re.M)]
    return max(nums) if nums else 0


def load(path):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return None


def save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(data, fh, indent=1, sort_keys=True)
        fh.write("\n")
    os.replace(tmp, path)


def write(root=ROOT):
    req = latest_request(root)
    files = hashes(root)
    stamp = time.strftime("%Y-%m-%dT%H:%M:%S")
    save(os.path.join(root, NAME), {"key": KEY, "request": req, "written": stamp, "files": files})
    loc = load(local_path()) or {"key": KEY, "request": 0, "history": {}}
    hist = loc.get("history") or {}
    for f, h in files.items():
        lst = [x for x in hist.get(f, []) if x != h] + [h]
        hist[f] = lst[-HISTORY:]
    save(local_path(), {"key": KEY, "request": max(req, int(loc.get("request") or 0)), "written": stamp, "files": files, "history": hist})
    return req, len(files)


def check(root=ROOT):
    """-> (status, messages); status 'ok' | 'skip' | 'rollback' | 'stale'"""
    loc = load(local_path())
    proj = load(os.path.join(root, NAME))
    cur = latest_request(root)
    if proj and cur > int(proj.get("request") or 0):  # P173: --write was skipped after a request
        return "stale", [
            f"{NAME} records P{proj.get('request')} but the context log reaches Request {cur}: "
            "run python3 -B tools/release_manifest.py --write"
        ]
    if not loc:
        return "skip", ["no local manifest on this computer yet (first sync from here) — nothing to compare"]
    if not proj:
        return "rollback", [
            f"{NAME} is missing in the project but this computer recorded P{loc.get('request')} — folder restored from an old state?"
        ]
    msgs = []
    lreq, preq = int(loc.get("request") or 0), int(proj.get("request") or 0)
    if lreq > preq:
        msgs.append(f"project manifest is P{preq}, this computer last released P{lreq}: the folder went back to an older version")
    if cur < preq:
        msgs.append(f"context log ends at Request {cur}, manifest says P{preq}: log went back")
    latest, hist = loc.get("files") or {}, loc.get("history") or {}
    back = []
    for f, h in hashes(root).items():
        if f in latest and h != latest[f] and h in hist.get(f, [])[:-1]:
            back.append(f)
    if back:
        msgs.append(f"{len(back)} file(s) went back to an earlier release: " + ", ".join(back[:12]) + (" …" if len(back) > 12 else ""))
    return ("rollback" if msgs else "ok"), msgs or [f"P{preq}: no rollback (local P{lreq})"]


def main():
    if "--write" in sys.argv:
        req, n = write()
        print(f"release manifest written: P{req}, {n} files (project + {local_path()})")
        return 0
    st, msgs = check()
    print({"rollback": "ROLLBACK: ", "stale": "STALE: ", "skip": "SKIP: "}.get(st, "OK: ") + " | ".join(msgs))
    return 1 if st in ("rollback", "stale") else 0


if __name__ == "__main__":
    sys.exit(main())
