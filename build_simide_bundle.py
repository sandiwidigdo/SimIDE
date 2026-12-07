#!/usr/bin/env python3
"""
SimIDE Studio — Modular-to-Single-File Bundler (build_simide_bundle.py)
======================================================================
Compiles `simide_studio_modular.html` + every `src/*.css` / `src/*.js` it references
(in the exact order of the <link>/<script> tags) into one self-contained
`simide_studio.html` (release artifact, 100% offline).

The bundle carries a stamp:
    <meta name="simide-bundle" content="v=<cache-buster>;sha256=<sources hash>;built=<UTC ISO>">
`sha256` covers the modular HTML and every inlined module, so QA can detect a stale bundle.

Usage:
    python3 build_simide_bundle.py            # build simide_studio.html
    python3 build_simide_bundle.py --check    # exit 1 if simide_studio.html is missing or stale
    python3 build_simide_bundle.py --out X    # build to another path (used by QA)
"""
import argparse
import datetime
import hashlib
import os
import re
import subprocess
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODULAR_HTML = os.path.join(BASE_DIR, "simide_studio_modular.html")
OUTPUT_HTML = os.path.join(BASE_DIR, "simide_studio.html")

CSS_TAG_RE = re.compile(r'<link\s+rel="stylesheet"\s+href="(src/[A-Za-z0-9_.\-]+\.css)(?:\?v=([^"]*))?"\s*/?>')
JS_TAG_RE = re.compile(r'<script\s+src="(src/[A-Za-z0-9_.\-]+\.js)(?:\?v=([^"]*))?"\s*></script>')
STAMP_RE = re.compile(r'<meta name="simide-bundle" content="v=([^;"]*);sha256=([0-9a-f]{64});built=([^"]*)">')
RAW_SCRIPT_CLOSE_RE = re.compile(r"</script", re.IGNORECASE)
# FND-A2 (ADR-0002): the shell loads one ES module entry; the bundle inlines esbuild's single IIFE built from it.
ENTRY_TAG_RE = re.compile(r'<script\s+type="module"\s+src="(src/main\.js)(?:\?v=([^"]*))?"\s*></script>')


def esbuild_bin():
    """esbuild from the pinned devtools (tools/setup_devtools.py), else one on PATH."""
    d = os.environ.get("SIMIDE_DEVTOOLS")  # CI installs devtools here (tools/setup_devtools.py)
    if not d:
        if sys.platform == "darwin":
            d = os.path.expanduser("~/Library/Application Support/SimIDE/devtools")
        elif os.name == "nt":
            d = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "SimIDE", "devtools")
        else:
            d = os.path.expanduser("~/.simide/devtools")
    exe = os.path.join(d, "node_modules", ".bin", "esbuild.cmd" if os.name == "nt" else "esbuild")
    return exe if os.path.exists(exe) else "esbuild"


def esbuild_iife(entry_rel):
    r = subprocess.run([esbuild_bin(), os.path.join(BASE_DIR, *entry_rel.split("/")), "--bundle", "--format=iife",
                        "--charset=utf8", "--log-level=warning"], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise RuntimeError("esbuild failed:\n" + r.stderr)
    return r.stdout


def _read(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def collect_sources():
    """Return (shell_html, [(kind, rel_path, version, content)]) in document order."""
    if not os.path.exists(MODULAR_HTML):
        raise FileNotFoundError(f"Missing {MODULAR_HTML}")
    shell = _read(MODULAR_HTML)
    found = []
    for m in CSS_TAG_RE.finditer(shell):
        found.append((m.start(), "css", m.group(1), m.group(2) or ""))
    for m in JS_TAG_RE.finditer(shell):
        found.append((m.start(), "js", m.group(1), m.group(2) or ""))
    em = ENTRY_TAG_RE.search(shell)
    if em:  # every ES module source counts for the stamp, in a stable order
        src_dir = os.path.join(BASE_DIR, "src")
        rels = ["src/" + f for f in sorted(os.listdir(src_dir)) if f.endswith(".js")]
        mod_dir = os.path.join(src_dir, "modules")  # FND-A2 M3: the pure core is bundled too
        if os.path.isdir(mod_dir):
            rels += ["src/modules/" + f for f in sorted(os.listdir(mod_dir)) if f.endswith(".mjs")]
        for i, rel in enumerate(rels):
            found.append((em.start() + i / 1000.0, "js", rel, em.group(2) or ""))
    found.sort(key=lambda t: t[0])
    if not any(k == "js" for _, k, _, _ in found):
        raise RuntimeError("No <script src=\"src/...js\"> or module entry found in simide_studio_modular.html")
    modules = []
    for _, kind, rel, ver in found:
        path = os.path.join(BASE_DIR, *rel.split("/"))
        if not os.path.isfile(path):
            raise FileNotFoundError(f"Missing module referenced by the HTML: {rel}")
        modules.append((kind, rel, ver, _read(path)))
    return shell, modules


def sources_hash(shell, modules):
    h = hashlib.sha256()
    h.update(shell.encode("utf-8"))
    for kind, rel, ver, content in modules:
        h.update(b"\0" + rel.encode("utf-8") + b"\0")
        h.update(content.encode("utf-8"))
    return h.hexdigest()


def cache_buster(modules):
    versions = sorted({ver for kind, rel, ver, _ in modules if ver})
    return versions[0] if len(versions) == 1 else ("|".join(versions) if versions else "none")


def validate_js(modules):
    for kind, rel, ver, content in modules:
        if kind != "js":
            continue
        if RAW_SCRIPT_CLOSE_RE.search(content):
            line = content[: RAW_SCRIPT_CLOSE_RE.search(content).start()].count("\n") + 1
            raise RuntimeError(f"Raw '</script' found in {rel}:{line} — escape it as '<\\/script>' before bundling")
        try:
            chk = subprocess.run(["node", "--check", os.path.join(BASE_DIR, *rel.split("/"))],
                                 capture_output=True, text=True)
            if chk.returncode != 0:
                raise RuntimeError(f"JS syntax error in {rel}:\n{chk.stderr}")
        except FileNotFoundError:
            pass  # node not installed: syntax check skipped (QA runs it separately)


def build_bundle(out_path=OUTPUT_HTML):
    shell, modules = collect_sources()
    validate_js(modules)
    digest = sources_hash(shell, modules)
    version = cache_buster(modules)
    built = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    def inline_css(m):
        rel = m.group(1)
        content = next(c for k, r, v, c in modules if r == rel)
        return f'<style data-simide-src="{rel}">\n{content}\n  </style>'

    def inline_js(m):
        rel = m.group(1)
        content = next(c for k, r, v, c in modules if r == rel)
        return f'<script data-simide-src="{rel}">\n{content}\n  </script>'

    bundled = CSS_TAG_RE.sub(inline_css, shell)
    bundled = JS_TAG_RE.sub(inline_js, bundled)
    em = ENTRY_TAG_RE.search(bundled)
    if em:
        code = RAW_SCRIPT_CLOSE_RE.sub("<\\/script", esbuild_iife(em.group(1)))
        bundled = bundled[: em.start()] + f'<script data-simide-src="{em.group(1)}">\n{code}\n  </script>' + bundled[em.end():]
    stamp = f'<meta name="simide-bundle" content="v={version};sha256={digest};built={built}">'
    bundled, n = re.subn(r"<head>", "<head>\n  " + stamp, bundled, count=1)
    if n == 0:
        raise RuntimeError("Could not find <head> in simide_studio_modular.html")

    tmp_path = out_path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        f.write(bundled)
    os.replace(tmp_path, out_path)
    print(f"[SimIDE Bundler] Built {os.path.basename(out_path)} ({len(bundled):,} bytes, "
          f"{bundled.count(chr(10)) + 1:,} lines) from {len(modules)} modules | v={version} | sha256={digest[:12]}")
    return out_path


def check_bundle(path=OUTPUT_HTML):
    shell, modules = collect_sources()
    expected = sources_hash(shell, modules)
    if not os.path.isfile(path):
        print(f"[SimIDE Bundler] MISSING: {os.path.basename(path)} — run: python3 build_simide_bundle.py")
        return 1
    m = STAMP_RE.search(_read(path)[:4096])
    if not m:
        print(f"[SimIDE Bundler] STALE: {os.path.basename(path)} has no build stamp — rebuild it")
        return 1
    if m.group(2) != expected:
        print(f"[SimIDE Bundler] STALE: {os.path.basename(path)} (built {m.group(3)}) does not match current sources — rebuild it")
        return 1
    print(f"[SimIDE Bundler] OK: {os.path.basename(path)} matches sources (v={m.group(1)}, built {m.group(3)})")
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Build or verify the single-file SimIDE bundle")
    ap.add_argument("--check", action="store_true", help="verify simide_studio.html is present and up to date")
    ap.add_argument("--out", default=OUTPUT_HTML, help="output path (default: simide_studio.html)")
    args = ap.parse_args()
    if args.check:
        sys.exit(check_bundle(args.out))
    build_bundle(args.out)
