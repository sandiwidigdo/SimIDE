#!/usr/bin/env python3
"""SimIDE developer tools (P147 CLEAN-1/2): ESLint, TypeScript (type check of plain JS) and ruff.

Installed OUTSIDE the project folder so node_modules never syncs to Google Drive:
  macOS   ~/Library/Application Support/SimIDE/devtools
  Windows %APPDATA%/SimIDE/devtools
  other   ~/.simide/devtools
Run once per computer:  python3 tools/setup_devtools.py      (needs internet; npm + pip)
Then:                   python3 tools/lint.py                 (also run by QA S5.21)
"""
import os, subprocess, sys

NPM_PACKAGES = ["eslint@9", "globals@15", "typescript@5"]
PY_PACKAGES = ["ruff", "coverage"]  # coverage: P154 CLEAN-9 (tools/coverage.js)


def devtools_dir():
    if sys.platform == "darwin":
        base = os.path.expanduser("~/Library/Application Support/SimIDE")
    elif os.name == "nt":
        base = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "SimIDE")
    else:
        base = os.path.expanduser("~/.simide")
    return os.path.join(base, "devtools")


def main():
    d = devtools_dir()
    os.makedirs(d, exist_ok=True)
    pkg = os.path.join(d, "package.json")
    if not os.path.exists(pkg):
        with open(pkg, "w", encoding="utf-8") as f:
            f.write('{ "name": "simide-devtools", "private": true }\n')
    npm = "npm.cmd" if os.name == "nt" else "npm"
    subprocess.check_call([npm, "install", "--no-audit", "--no-fund", "--prefix", d] + NPM_PACKAGES)
    venv = os.path.join(d, "py")
    if not os.path.exists(venv):
        subprocess.check_call([sys.executable, "-m", "venv", venv])
    py = os.path.join(venv, "Scripts" if os.name == "nt" else "bin", "python")
    subprocess.check_call([py, "-m", "pip", "install", "-q"] + PY_PACKAGES)
    print("devtools ready in", d)


if __name__ == "__main__":
    main()
