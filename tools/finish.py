#!/usr/bin/env python3
"""Finish a task in one command (P185): regenerate every derived file, then run the right QA gate quietly.

  python3 -B tools/finish.py [--request N] [--full | --docs-only]

Mode: decided from the files changed against origin/main (tools/docs_only.js) unless --full / --docs-only is given.
  docs  documentation only: roadmap HTML, skills bundle, release manifest, then QA --docs-only (~35 s).
        No version stamp, no format run, no bundle rebuild — those would touch code files.
  full  anything else: version stamp, format --write, code index, bundle, roadmap HTML, skills bundle,
        release manifest, then the full QA with --write-banners (lint, types, coverage, unit and runtime run inside it).
Prints one line per step; exit code = the QA exit code (or the first failing step's).
"""

import argparse
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = sys.executable or "python3"


def detect_mode(cwd=ROOT):
    """'docs' when every file changed against origin/main is documentation, else 'full' (also when git is unavailable)."""
    code = "const d=require('./tools/docs_only.js');process.stdout.write(JSON.stringify(d.docsOnlyVerdict(d.changedFiles())))"
    r = subprocess.run(["node", "-e", code], cwd=cwd, capture_output=True, text=True)
    try:
        return "docs" if json.loads(r.stdout).get("ok") else "full"
    except ValueError:
        return "full"


def plan(mode, request=None):
    """The ordered steps (label, argv) for a mode. Pure: no side effects."""
    docs = [
        ("roadmap HTML", [PY, "-B", "tools/build_roadmap_html.py"]),
        ("skills bundle", [PY, "-B", "tools/build_skills_bundle.py"]),
        ("release manifest", [PY, "-B", "tools/release_manifest.py", "--write"]),
    ]
    if mode == "docs":
        return docs + [("QA --docs-only", ["node", "run_full_simide_qa.js", "--docs-only", "--quiet"])]
    qa = ["node", "run_full_simide_qa.js", "--write-banners", "--quiet", "--fail-fast"] + ([f"--request={request}"] if request else [])
    return (
        [
            ("version stamp", [PY, "-B", "tools/version.py", "--stamp"]),
            ("format", ["node", "tools/format.js", "--write"]),
            # P190: seconds-fast checks first — the most common reasons a 2.5-minute full QA had to be rerun
            ("quick: types", ["node", "tools/typecheck.js"]),
            ("quick: lint", ["node", "tools/lint.js"]),
            ("quick: module order", ["node", "tools/module_order.js", "--check"]),
            ("code index", ["node", "tools/build_code_index.js"]),
            ("bundle", [PY, "-B", "build_simide_bundle.py"]),
        ]
        + docs
        + [("QA full", qa)]
    )


def clean_pycache(root=ROOT):
    shutil.rmtree(os.path.join(root, "__pycache__"), ignore_errors=True)  # QA S5.16 (py_compile writes it even with -B)
    for d in ("bridge_parts", "tests", "tools"):
        for base, dirs, _ in os.walk(os.path.join(root, d)):
            for x in [x for x in dirs if x == "__pycache__"]:
                shutil.rmtree(os.path.join(base, x), ignore_errors=True)


def last_line(text):
    lines = [x for x in text.strip().splitlines() if x.strip()]
    return lines[-1][:200] if lines else ""


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--request", help="request number for the QA banners (full mode)")
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--full", action="store_true")
    g.add_argument("--docs-only", action="store_true")
    a = ap.parse_args(argv)
    mode = "full" if a.full else "docs" if a.docs_only else detect_mode()
    print(f"finish: mode {mode}")
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
    clean_pycache()
    for label, cmd in plan(mode, a.request):
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, env=env)
        out = (r.stdout or "") + (r.stderr or "")
        if label.startswith("QA"):
            body = [x for x in out.splitlines() if x.strip()]
            print("\n".join(body[-25:]))  # quiet QA: only problems + RESULT
        else:
            print(f"  {'ok  ' if r.returncode == 0 else 'FAIL'} {label}: {last_line(out)}")
            if r.returncode != 0:  # P190: show what to fix now, so the agent does not rerun the step to read it
                print("\n".join([x for x in out.splitlines() if x.strip()][-15:]))
        if r.returncode != 0:
            return r.returncode
    clean_pycache()
    return 0


if __name__ == "__main__":
    sys.exit(main())
