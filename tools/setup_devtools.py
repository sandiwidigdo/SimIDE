#!/usr/bin/env python3
"""SimIDE developer tools (P147 CLEAN-1/2, P161 FND-5): ESLint, Prettier, TypeScript, ruff, coverage.py.

Versions are pinned IN THE REPO (tools/devtools/package.json + package-lock.json, tools/devtools/requirements.txt);
the tools are installed OUTSIDE the repo so node_modules never lands in git or Google Drive:
  $SIMIDE_DEVTOOLS (CI), else macOS ~/Library/Application Support/SimIDE/devtools,
  Windows %APPDATA%/SimIDE/devtools, other ~/.simide/devtools
Run once per computer (needs internet):  python3 tools/setup_devtools.py
  --update-lock   resolve tools/devtools/package.json again and copy the new package-lock.json back into the repo
It also points git at the repo hooks (core.hooksPath = tools/git-hooks) when run inside a git checkout.
"""

import os, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PINS = os.path.join(ROOT, "tools", "devtools")


def devtools_dir():
    if os.environ.get("SIMIDE_DEVTOOLS"):
        return os.environ["SIMIDE_DEVTOOLS"]
    if sys.platform == "darwin":
        base = os.path.expanduser("~/Library/Application Support/SimIDE")
    elif os.name == "nt":
        base = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "SimIDE")
    else:
        base = os.path.expanduser("~/.simide")
    return os.path.join(base, "devtools")


def install_node(d, update_lock):
    shutil.copyfile(os.path.join(PINS, "package.json"), os.path.join(d, "package.json"))
    lock = os.path.join(PINS, "package-lock.json")
    npm = "npm.cmd" if os.name == "nt" else "npm"
    if os.path.exists(lock) and not update_lock:
        shutil.copyfile(lock, os.path.join(d, "package-lock.json"))
        subprocess.check_call([npm, "ci", "--no-audit", "--no-fund"], cwd=d)
    else:
        subprocess.check_call([npm, "install", "--no-audit", "--no-fund"], cwd=d)
        shutil.copyfile(os.path.join(d, "package-lock.json"), lock)
        print("package-lock.json written to", lock)


def install_python(d):
    venv = os.path.join(d, "py")
    if not os.path.exists(venv):
        subprocess.check_call([sys.executable, "-m", "venv", venv])
    py = os.path.join(venv, "Scripts" if os.name == "nt" else "bin", "python")
    subprocess.check_call([py, "-m", "pip", "install", "-q", "-r", os.path.join(PINS, "requirements.txt")])


def install_hooks():
    if os.path.isdir(os.path.join(ROOT, ".git")):
        subprocess.call(["git", "config", "core.hooksPath", "tools/git-hooks"], cwd=ROOT)


def main():
    d = devtools_dir()
    os.makedirs(d, exist_ok=True)
    install_node(d, "--update-lock" in sys.argv)
    install_python(d)
    install_hooks()
    print("devtools ready in", d)


if __name__ == "__main__":
    main()
