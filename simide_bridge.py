#!/usr/bin/env python3
"""
SimIDE — Microcontroller & IoT Simulation (Standalone HIL & Compiler Server)
============================================================================
Aplikasi simulasi mikrokontroler, editor skematik interaktif, compiler/analyzer
firmware (.ino), dan jembatan Hardware-in-the-Loop (HIL) standalone untuk
berbagai proyek Python IoT Dashboard.

Fitur Keamanan Produksi (Safe-by-Default):
  1. Port Dashboard Terpisah:
     - Dashboard Python milik user (file utama dipilih lewat "🎯 Set Main") dijalankan
       di port 5050 (http://127.0.0.1:5050) agar layanan existing di port 5000 tidak terganggu.
  2. Isolasi Log Simulasi (`logs_sim/`):
     - Semua data CSV hasil simulasi ditulis ke folder terpisah `logs_sim/`
       tanpa menyentuh folder `logs/` produksi dan tanpa mengubah file .py user.
  0. Keamanan Bridge: token per-launch (X-SimIDE-Token), cek Host loopback, tanpa CORS,
     semua path dari request lewat safe_join(), dashboard user bind 127.0.0.1.
  3. Proteksi Anti-Spam Telegram (`TELEGRAM_MUTED`):
     - Karena `dashboard_config.json` memiliki token & chat_id Telegram aktif,
       pengiriman pesan Telegram saat simulasi otomatis di-intercept ke konsol
       dan Serial Monitor Wokwi Studio (kecuali diberi flag `--allow-telegram`).
  4. Built-in Web Server SimIDE — Microcontroller & IoT Simulation (`http://localhost:5055`):
     - Langsung menyajikan aplikasi `wokwi_local_studio.html` di browser melalui
       `http://localhost:5055` tanpa masalah CORS `file://`.
"""

import sys, os
sys.dont_write_bytecode = True  # P140: no __pycache__ in the synced Drive folder (cross-OS sync conflicts)
os.environ["PYTHONIOENCODING"] = "utf-8"
os.environ["PYTHONUTF8"] = "1"
for _st in (sys.stdout, sys.stderr):
    if hasattr(_st, "reconfigure"):
        try:
            _st.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass

import importlib

# ============================================================================
#  BRIDGE PARTS (P140 split, P144 MOD-7 real modules): bridge_parts/*.py are ordinary Python modules with explicit
#  imports; a name from another part is written bNN.<name> so state changes and test patches are seen everywhere.
#  This file only sets up the process, imports the parts in order and exposes them (read-only) as
#  simide_bridge.<name>. To patch a name in tests, patch its owner: mock.patch.object(owner_module("x"), "x", ...).
#  Add new features as a new part (QA S5.17 size budget), not by growing an existing one.
# ============================================================================
_SIMIDE_DIR = os.path.dirname(os.path.abspath(__file__))
if _SIMIDE_DIR not in sys.path:
    sys.path.insert(0, _SIMIDE_DIR)

SIMIDE_BRIDGE_PARTS = (
    "b00_core",
    "b05_project_files",
    "b10_offline_server_state_qa",
    "b20_boards_and_compiler",
    "b30_host_firmware_twin",
    "b40_node_state_and_libraries",
    "b50_gpio_matrix_and_cluster",
    "b60_control_api",
    "b70_flask_shim_and_dashboard_hook",
    "b80_runner",
)
_BRIDGE_MODULES = tuple(importlib.import_module("bridge_parts." + _n) for _n in SIMIDE_BRIDGE_PARTS)


def owner_module(name: str):
    """The bridge part that defines `name` (first in load order whose top level has it), or None."""
    for mod in _BRIDGE_MODULES:
        if name in vars(mod):
            return mod
    return None


def __getattr__(name):
    # Read-only view of every part: simide_bridge.<name> always returns the owner's current value.
    mod = owner_module(name)
    if mod is None:
        raise AttributeError(f"module 'simide_bridge' has no attribute {name!r}")
    return getattr(mod, name)


def bridge_source_text():
    """Whole bridge source (this file + every part, in load order) — for source-level checks in tests/QA."""
    paths = [os.path.join(_SIMIDE_DIR, "simide_bridge.py")] + [os.path.join(_SIMIDE_DIR, "bridge_parts", n + ".py") for n in SIMIDE_BRIDGE_PARTS]
    texts = []
    for p in paths:
        with open(p, "r", encoding="utf-8") as f:  # P185: closed at once (no ResourceWarning noise in test output)
            texts.append(f.read())
    return "\n".join(texts)


from bridge_parts.b80_runner import main  # noqa: E402  (public entry points)

if __name__ == "__main__":
    main()
