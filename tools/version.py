#!/usr/bin/env python3
"""SimIDE app version (FND-12): semver in VERSION, Keep-a-Changelog CHANGELOG.md, git tags vX.Y.Z, and the ?v= cache-buster
derived from the content of src/ (never typed by hand).

  python3 tools/version.py                 print the version and the expected ?v=
  python3 tools/version.py --stamp         write ?v=<semver>-<hash8> into simide_studio_modular.html
  python3 tools/version.py --check         exit 1 when the HTML ?v= is not the expected one (QA S5.29)
  python3 tools/version.py --release patch|minor|major
                                           bump VERSION, turn "## [Unreleased]" into the release heading, stamp,
                                           and print the git commands to commit and tag (tags are never pushed here)
"""

import datetime
import hashlib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = os.path.join(ROOT, "simide_studio_modular.html")
VERSION_FILE = os.path.join(ROOT, "VERSION")
CHANGELOG = os.path.join(ROOT, "CHANGELOG.md")
SEMVER = re.compile(r"^(\d+)\.(\d+)\.(\d+)$")
V_RE = re.compile(
    r'(<(?:script\s+(?:type="module"\s+)?src|link\s+rel="stylesheet"\s+href)="src/[A-Za-z0-9_.\-]+\.(?:js|css))(?:\?v=[^"]*)?"'
)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def semver():
    v = read(VERSION_FILE).strip()
    if not SEMVER.match(v):
        raise SystemExit(f"VERSION must be MAJOR.MINOR.PATCH, got {v!r}")
    return v


def src_hash(root=ROOT):
    """sha256 over every file in src/ (sorted relative paths + bytes), first 8 hex chars."""
    h = hashlib.sha256()
    base = os.path.join(root, "src")
    files = []
    for d, _, names in os.walk(base):
        files += [os.path.join(d, n) for n in names if not n.startswith(".")]
    for p in sorted(files, key=lambda p: os.path.relpath(p, base).replace(os.sep, "/")):
        h.update(os.path.relpath(p, base).replace(os.sep, "/").encode() + b"\0")
        with open(p, "rb") as f:
            h.update(f.read() + b"\0")
    return h.hexdigest()[:8]


def expected(root=ROOT):
    return f"{semver()}-{src_hash(root)}"


def html_versions(html):
    return sorted(set(re.findall(r'src/[A-Za-z0-9_.\-]+\.(?:js|css)\?v=([^"]*)"', html)))


def stamp(html, v):
    return V_RE.sub(lambda m: f'{m.group(1)}?v={v}"', html)


def bump(v, part):
    ma, mi, pa = map(int, SEMVER.match(v).groups())
    return {"major": f"{ma + 1}.0.0", "minor": f"{ma}.{mi + 1}.0", "patch": f"{ma}.{mi}.{pa + 1}"}[part]


def release_changelog(text, new, date):
    if "## [Unreleased]" not in text:
        raise SystemExit("CHANGELOG.md has no '## [Unreleased]' section")
    return text.replace("## [Unreleased]", f"## [Unreleased]\n\n## [{new}] - {date}", 1)


def write(path, text):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    os.replace(tmp, path)


def main(argv):
    want = expected()
    html = read(HTML)
    if "--check" in argv:
        have = html_versions(html)
        if have != [want]:
            print(f"?v= is {' | '.join(have) or 'missing'}, expected {want} — run: python3 tools/version.py --stamp")
            return 1
        print(f"version OK: {want}")
        return 0
    if "--stamp" in argv:
        write(HTML, stamp(html, want))
        print(f"stamped ?v={want}")
        return 0
    if "--release" in argv:
        part = argv[argv.index("--release") + 1] if len(argv) > argv.index("--release") + 1 else ""
        if part not in ("major", "minor", "patch"):
            raise SystemExit("--release needs patch, minor or major")
        new = bump(semver(), part)
        write(CHANGELOG, release_changelog(read(CHANGELOG), new, datetime.date.today().isoformat()))
        write(VERSION_FILE, new + "\n")
        write(HTML, stamp(read(HTML), expected()))
        print(f"released {new} (?v={expected()}). Next:\n  git commit -am 'release: v{new}' && git tag -a v{new} -m 'SimIDE {new}'")
        return 0
    print(f"{semver()}  ?v={want}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
