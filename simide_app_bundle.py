"""Keep a generated macOS .app bundle in step with its build copy without recreating it (P168).

Stdlib only, so it can be imported by the desktop app and by tests without side effects.
"""

import os
import shutil


def sync_app_bundle(src, dst):
    """P168: make dst an exact copy of the src bundle by touching only files that differ (no rmtree + copytree).
    Deleting and re-creating SimIDE.app inside the Google Drive project folder on every launch made Drive keep
    conflict copies "SimIDE (N).app" (107 by Dec 2026). Returns True when anything changed."""
    changed = False
    for root, dirs, files in os.walk(src):
        rel = os.path.relpath(root, src)
        out = os.path.join(dst, rel) if rel != "." else dst
        if not os.path.isdir(out):
            os.makedirs(out, exist_ok=True)
            changed = True
        for name in files:
            a, b = os.path.join(root, name), os.path.join(out, name)
            try:
                with open(a, "rb") as fa, open(b, "rb") as fb:
                    if fa.read() == fb.read():
                        continue
            except OSError:
                pass
            shutil.copy2(a, b)
            changed = True
    for root, dirs, files in os.walk(dst, topdown=False):
        rel = os.path.relpath(root, dst)
        twin = os.path.join(src, rel) if rel != "." else src
        for name in files:
            if not os.path.exists(os.path.join(twin, name)):
                os.remove(os.path.join(root, name))
                changed = True
        if rel != "." and not os.path.isdir(twin):
            shutil.rmtree(root, ignore_errors=True)
            changed = True
    return changed
