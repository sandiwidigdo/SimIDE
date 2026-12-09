# SimIDE bridge part (P140): virtual node state, library detection/installer (LIB-1) and Library Manager (LIB-2).
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import sys, os
import json
import re
import subprocess
import time
from bridge_parts import b20_boards_and_compiler as b20
from bridge_parts import b30_host_firmware_twin as b30


# ============================================================================
#  VIRTUAL NODE STATE & EMULATION ENGINE
# ============================================================================

_ESP_HDR_RE = re.compile(r"#\s*include\s*[<\"](?:WiFi|esp_wifi|WebServer|HTTPClient|ESPmDNS|Preferences|esp_now|esp_system|esp_task_wdt|BLEDevice|BLEServer|NimBLEDevice|BluetoothSerial|ESP32Servo|SPIFFS|LittleFS)\.h[>\"]")


def _ino_strip_comments(code: str) -> str:
    return re.sub(r"//[^\n]*", "", re.sub(r"/\*[\s\S]*?\*/", "", code or ""))


def _ino_target(filename: str, content: str = "", default_board: str = "simide-arduino-mega"):
    """-> (is_esp, board_id, chip_label) from the file name and the firmware itself (P118)."""
    low_fn = (filename or "").lower()
    code = _ino_strip_comments(content)
    is_esp = ("esp32" in low_fn or "esp_" in low_fn or "devkit" in low_fn or bool(_ESP_HDR_RE.search(code))
              or bool(re.search(r"\b(?:ESP\.restart|esp_timer_|ledcAttach|ledcSetup|temperatureRead\s*\()", code)))
    if is_esp:
        full = content or ""
        if "c3" in low_fn or re.search(r"ESP32[-_\s]*C3|CONFIG_IDF_TARGET_ESP32C3", full):
            return True, "board-esp32-c3-devkitm-1", "ESP32-C3"
        if "s3" in low_fn or re.search(r"ESP32[-_\s]*S3|CONFIG_IDF_TARGET_ESP32S3", full):
            return True, "board-esp32-s3-devkitc-1", "ESP32-S3"
        return True, "simide-esp32-devkit-v1", "ESP32 DevKit"
    b_id = default_board if (default_board and "esp32" not in default_board) else "simide-arduino-mega"
    chip_lbl = "Uno R3" if "uno" in b_id else ("Nano" if "nano" in b_id else ("Pi Pico" if "pico" in b_id else "Mega 2560"))
    return False, b_id, chip_lbl


def _classify_ino_role_and_board(filename: str, content: str = "", default_board: str = "simide-arduino-mega", other_main_is_avr: bool = True):
    """ESP32 firmware is a companion ("bridge") only when the node also has a real non-ESP main firmware or the
    file says so; a stand-alone ESP32 project (e.g. ESP32 + BLE dashboard) is the node's main MCU (P118)."""
    is_esp, b_id, lbl = _ino_target(filename, content, default_board)
    if is_esp and ("bridge" in (filename or "").lower() or other_main_is_avr):
        return "bridge", b_id, lbl
    return "mcu", b_id, lbl


def _node_has_real_avr_main(ndir: str, node: dict, except_fn: str) -> bool:
    """True when the node already has a non-ESP main firmware with real code (not the empty starter sketch),
    or the user picked another file as main (🎯 Main, P119)."""
    if node.get("main_ino_user") and node.get("main_ino_user") != except_fn:
        return True
    names = [node.get("ino_file")] + [x.get("filename") for x in (node.get("ino_files") or []) if isinstance(x, dict) and x.get("role") != "bridge"]
    for fn in names:
        if not fn or fn == except_fn:
            continue
        try:
            with open(os.path.join(ndir, os.path.basename(fn)), encoding="utf-8", errors="replace") as fh:
                code = fh.read()
        except OSError:
            continue
        body = re.sub(r"\s+", "", _ino_strip_comments(code))
        if len(body) > 120 and not _ino_target(fn, code)[0]:
            return True
    return False


# P118: platformio.ini + simide.toml follow the active main firmware. A file is rewritten only when it is missing,
# carries the generated marker, or is the untouched starter file — a hand-edited file is never overwritten.
_PIO_TARGETS = {
    "simide-esp32-devkit-v1": ("esp32dev", "espressif32", "esp32dev"),
    "board-esp32-c3-devkitm-1": ("esp32-c3-devkitm-1", "espressif32", "esp32-c3-devkitm-1"),
    "board-esp32-s3-devkitc-1": ("esp32-s3-devkitc-1", "espressif32", "esp32-s3-devkitc-1"),
    "simide-arduino-mega": ("megaatmega2560", "atmelavr", "megaatmega2560"),
    "simide-arduino-uno": ("uno", "atmelavr", "uno"),
    "simide-arduino-nano": ("nanoatmega328", "atmelavr", "nanoatmega328"),
}
_PIO_LIBS = {
    "OneWire": "paulstoffregen/OneWire", "DallasTemperature": "milesburton/DallasTemperature",
    "RTClib": "adafruit/RTClib", "Adafruit_SSD1306": "adafruit/Adafruit SSD1306", "Adafruit_GFX": "adafruit/Adafruit GFX Library",
    "U8g2lib": "olikraus/U8g2", "LiquidCrystal_I2C": "marcoschwartz/LiquidCrystal_I2C", "ArduinoJson": "bblanchon/ArduinoJson",
    "PubSubClient": "knolleary/PubSubClient", "DHT": "adafruit/DHT sensor library", "NimBLEDevice": "h2zero/NimBLE-Arduino",
    "HX711": "bogde/HX711", "ESP32Servo": "madhephaestus/ESP32Servo",
}
_CORE_HEADERS = {"Arduino", "Wire", "SPI", "EEPROM", "Preferences", "WiFi", "WebServer", "HTTPClient", "ESPmDNS", "BLEDevice",
                 "BLEServer", "BLEUtils", "BLE2902", "BluetoothSerial", "esp_task_wdt", "esp_system", "esp_now", "esp_wifi",
                 "SoftwareSerial", "Servo", "SPIFFS", "LittleFS", "FS", "Update", "WiFiClient", "WiFiClientSecure", "Ticker",
                 "avr/wdt", "avr/io", "avr/interrupt", "avr/pgmspace", "util/atomic", "math", "string", "stdio", "stdlib", "stdint"}
_GEN_MARK = "simide:generated"


def _is_managed_build_file(path: str, starter_text: str) -> bool:
    if not os.path.exists(path):
        return True
    try:
        with open(path, encoding="utf-8", errors="replace") as fh:
            txt = fh.read()
    except OSError:
        return False
    if _GEN_MARK in txt or txt.strip() == starter_text.strip():
        return True
    # P121: the starter simide.toml is recognised by its shape (any project / node name), not by the folder name
    return bool(re.fullmatch(r'\[simide\]\s*version = 1\s*project = "[^"\n]*"\s*node = "[^"\n]*"\s*firmware = "sketch\.ino"\s*diagram = "diagram\.json"\s*', txt))


def _starter_pio_text() -> str:
    return "[env:megaatmega2560]\nplatform = atmelavr\nboard = megaatmega2560\nframework = arduino\nmonitor_speed = 115200\n"


def _starter_toml_text(pname: str, node: str) -> str:
    return f'[simide]\nversion = 1\nproject = "{pname}"\nnode = "{node}"\nfirmware = "sketch.ino"\ndiagram = "diagram.json"\n'


# ---------------------------------------------------------------------------
# LIB-1 B (P123): detect firmware library dependencies, offer candidates, install after user confirmation.
# ---------------------------------------------------------------------------
_LIB_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 _.\-+()]{0,79}$")
_LIB_OFFERED = set()          # install allow-list: only names this bridge offered in a resolve
_LIB_SEARCH_CACHE = {}
# P187: headers whose Library Manager name cannot be derived from the header name (verified against library_index.json).
_KNOWN_HEADER_LIBRARIES = {
    "U8g2lib": "U8g2", "U8x8lib": "U8g2", "MUIU8g2": "U8g2",
    "Adafruit_GFX": "Adafruit GFX Library", "Adafruit_Sensor": "Adafruit Unified Sensor",
    "DHT": "DHT sensor library", "DHT_U": "DHT sensor library",
    "NimBLEDevice": "NimBLE-Arduino", "TinyGPS++": "TinyGPSPlus",
    "SSD1306Wire": "ESP8266 and ESP32 OLED driver for SSD1306 displays",
    "SH1106Wire": "ESP8266 and ESP32 OLED driver for SSD1306 displays",
    "BlynkSimpleEsp32": "Blynk", "WebSocketsServer": "WebSockets", "WebSocketsClient": "WebSockets",
    "Firebase_ESP_Client": "Firebase Arduino Client Library for ESP8266 and ESP32",
}
_LIB_INDEX_MAX_AGE = 600  # s: install refreshes an older index so it takes the provider's newest release (P187)


def _simide_local_store() -> str:
    """Per-computer SimIDE data folder outside Drive (same place as the release manifest)."""
    override = os.environ.get("SIMIDE_LOCAL_STORE")
    if override:
        return os.path.abspath(override)
    if sys.platform == "darwin":
        return os.path.expanduser("~/Library/Application Support/SimIDE")
    if sys.platform.startswith("win"):
        return os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "SimIDE")
    return os.path.expanduser("~/.config/simide")


def _user_lib_map_path() -> str:
    return os.path.join(_simide_local_store(), "library_header_map.json")


def _load_user_lib_map() -> dict:
    try:
        with open(_user_lib_map_path(), "r", encoding="utf-8") as f:
            d = json.load(f)
        return {str(k): str(v) for k, v in d.items() if isinstance(k, str) and isinstance(v, str)} if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def _save_user_lib_map(header_stem: str, lib_name: str) -> None:
    m = _load_user_lib_map()
    m[header_stem] = lib_name
    os.makedirs(_simide_local_store(), exist_ok=True)
    _atomic_write_text(_user_lib_map_path(), json.dumps(m, indent=2, sort_keys=True) + "\n")


def _sketch_includes(code: str) -> list:
    """Header file names included by a sketch (comments stripped), in order, unique."""
    out = []
    for h in re.findall(r"#\s*include\s*[<\"]([A-Za-z0-9_./+-]+\.h(?:pp)?)[>\"]", _ino_strip_comments(code or "")):
        if h not in out:
            out.append(h)
    return out


def _available_headers(lib_dirs, arduino15_dir: str = "", sketch_dir: str = "") -> set:
    """Header file names reachable from installed libraries, installed cores' bundled libraries and core folders."""
    roots = list(lib_dirs or [])
    if arduino15_dir:
        pk = os.path.join(arduino15_dir, "packages")
        try:
            for vendor in os.listdir(pk):
                hw = os.path.join(pk, vendor, "hardware")
                for arch in (os.listdir(hw) if os.path.isdir(hw) else []):
                    for ver in os.listdir(os.path.join(hw, arch)):
                        base = os.path.join(hw, arch, ver)
                        roots.append(os.path.join(base, "libraries"))
                        cores = os.path.join(base, "cores")
                        for c in (os.listdir(cores) if os.path.isdir(cores) else []):
                            roots.append(("core", os.path.join(cores, c)))
        except OSError:
            pass
    found = set()

    def add_files(d):
        try:
            for f in os.listdir(d):
                if f.endswith((".h", ".hpp")):
                    found.add(f)
        except OSError:
            pass
    if sketch_dir:
        add_files(sketch_dir)
    for r in roots:
        if isinstance(r, tuple):
            add_files(r[1])
            continue
        try:
            subs = os.listdir(r)
        except OSError:
            continue
        for sub in subs:
            sp = os.path.join(r, sub)
            if os.path.isdir(sp):
                add_files(sp)
                add_files(os.path.join(sp, "src"))
    return found


def _detect_missing_library_headers(code: str, reported=None, available=None) -> list:
    """Headers the sketch includes that no installed library/core provides (plus any the compiler reported)."""
    if available is None:
        a15, _u, lib_dirs = b30._find_arduino15_and_user_dirs()
        available = _available_headers(lib_dirs, a15)
    out = []
    for h in _sketch_includes(code):
        stem = h.rsplit(".", 1)[0]
        if h in available or stem in _CORE_HEADERS or "/" in h:
            continue
        if not re.search(r"[A-Z]", stem):   # lowercase names are C/C++/SDK headers, not Arduino libraries
            continue
        out.append(h)
    for h in (reported or []):
        if h not in out and h not in available:
            out.append(h)
    return out


def _norm_lib(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def _library_queries(stem: str) -> list:
    """Search terms for a header stem: known library name, the stem, the stem without a 'lib' suffix (U8g2lib -> U8g2)."""
    out = []
    for q in (_KNOWN_HEADER_LIBRARIES.get(stem, ""), stem, re.sub(r"(?i)[_-]?lib(rary)?$", "", stem)):
        if q and q not in out:
            out.append(q)
    return out


def _name_score(key: str, nn: str, sentence: str) -> int:
    if nn == key:
        return 100
    if nn.startswith(key) or key.startswith(nn):
        return 60
    if key in nn:
        return 40
    return 10 if key in sentence else 0


def _rank_library_candidates(header: str, libraries: list, limit: int = 6) -> list:
    """Rank `arduino-cli lib search --format json` entries for a header name; exact name match first."""
    stem = header.rsplit(".", 1)[0]
    known = _norm_lib(_KNOWN_HEADER_LIBRARIES.get(stem, ""))
    ns = _norm_lib(stem)
    alt = [k for k in (_norm_lib(q) for q in _library_queries(stem)[1:]) if k and k != ns]
    ranked = []
    for lib in libraries or []:
        name = str(lib.get("name") or "")
        latest = lib.get("latest") or {}
        nn = _norm_lib(name)
        if not nn or not _LIB_NAME_RE.match(name):
            continue
        sent = _norm_lib(latest.get("sentence", ""))
        score = 100 if known and nn == known else max([_name_score(ns, nn, sent)] + [min(90, _name_score(k, nn, sent)) for k in alt])
        if score == 0:
            continue
        exact = score >= 90
        if "Recommended" in (latest.get("types") or []) or "Arduino" in (latest.get("types") or []):
            score += 5
        ranked.append((-score, name.lower(), {
            "name": name, "version": str(latest.get("version") or ""),
            "author": str(latest.get("author") or "")[:80], "sentence": str(latest.get("sentence") or "")[:160],
            "exact": exact,
        }))
    ranked.sort(key=lambda t: (t[0], t[1]))
    return [t[2] for t in ranked[:limit]]


def _cli_run(cli_bin: str, args: list, timeout: int):
    """arduino-cli with the compile step's folders; output decoded as UTF-8 (Windows would use cp1252 and fail, P187)."""
    env, cfg = b30._cli_env_and_cfg()
    return subprocess.run([cli_bin] + args + cfg, capture_output=True, text=True, encoding="utf-8", errors="replace",
                          timeout=timeout, env=env)


def _cli_lib_search(cli_bin: str, query: str) -> list:
    args = ["lib", "search", query, "--format", "json", "--omit-releases-details"]
    try:
        proc = _cli_run(cli_bin, args, 90)
        if proc.returncode != 0 and "omit-releases-details" in (proc.stderr or ""):  # older arduino-cli
            proc = _cli_run(cli_bin, args[:-1], 90)
        return (json.loads(proc.stdout or "{}") or {}).get("libraries") or []
    except (OSError, ValueError, subprocess.SubprocessError):
        return []


def _refresh_library_index(cli_bin: str, max_age: float = _LIB_INDEX_MAX_AGE) -> str:
    """Download the Library Manager index when missing or older than max_age; returns '' or an error line."""
    a15 = b30._find_arduino15_and_user_dirs()[0]
    try:
        if a15 and time.time() - os.path.getmtime(os.path.join(a15, "library_index.json")) < max_age:
            return ""
    except OSError:
        pass
    try:
        proc = _cli_run(cli_bin, ["lib", "update-index"], 300)
    except (OSError, subprocess.SubprocessError) as e:
        return f"library index update failed: {e}"
    return "" if proc.returncode == 0 else "library index update failed: " + ((proc.stderr or proc.stdout or "").strip())[-300:]


def _search_library_candidates(header: str, cli_bin: str) -> list:
    stem = header.rsplit(".", 1)[0]
    if stem in _LIB_SEARCH_CACHE:
        return _LIB_SEARCH_CACHE[stem]
    found, cands = {}, []
    for q in _library_queries(stem):
        for lib in _cli_lib_search(cli_bin, q):
            found.setdefault(str(lib.get("name") or ""), lib)
        cands = _rank_library_candidates(header, list(found.values()))
        if cands and cands[0]["exact"]:
            break
    known = _KNOWN_HEADER_LIBRARIES.get(stem)
    if known and not any(c["name"] == known for c in cands):
        cands.insert(0, {"name": known, "version": "", "author": "", "sentence": "", "exact": True})
    if cands:
        _LIB_SEARCH_CACHE[stem] = cands
    return cands


def _updatable_libraries(cli_bin: str) -> list:
    try:
        proc = _cli_run(cli_bin, ["lib", "list", "--updatable", "--format", "json"], 90)
        items = (json.loads(proc.stdout or "{}") or {}).get("installed_libraries") or []
    except (OSError, ValueError, subprocess.SubprocessError):
        return []
    return [{"name": str((it.get("library") or {}).get("name") or ""), "installed": str((it.get("library") or {}).get("version") or ""),
             "latest": str((it.get("release") or {}).get("version") or "")} for it in items if (it.get("library") or {}).get("name")]


def resolve_missing_libraries(code: str, reported=None) -> dict:
    """POST /sim/lib/resolve: missing headers of a sketch with library candidates (nothing is installed here)."""
    cli_bin = b30.find_arduino_cli_binary()
    a15, _u, lib_dirs = b30._find_arduino15_and_user_dirs()
    blocked = b30._library_dir_access_report()
    missing = _detect_missing_library_headers(code, [h for h in (reported or []) if isinstance(h, str)][:20],
                                              _available_headers(lib_dirs, a15))
    user_map = _load_user_lib_map()
    items = []
    if missing and cli_bin:
        _refresh_library_index(cli_bin, max_age=float("inf"))  # fresh PC: no index yet (P187)
    for h in missing[:12]:
        cands = _search_library_candidates(h, cli_bin) if cli_bin else []
        for c in cands:
            _LIB_OFFERED.add(c["name"])
        known = user_map.get(h.rsplit(".", 1)[0])
        suggested = known if any(c["name"] == known for c in cands) else (cands[0]["name"] if cands and cands[0]["exact"] else "")
        items.append({"header": h, "candidates": cands, "suggested": suggested})
    return {"status": "ok", "cli": bool(cli_bin), "library_access_blocked": blocked, "missing": items}


def install_libraries(selections) -> dict:
    """POST /sim/lib/install: install user-confirmed libraries ([{header, name}]) with arduino-cli (dependencies included)."""
    cli_bin = b30.find_arduino_cli_binary()
    if not cli_bin:
        return {"status": "error", "message": "arduino-cli not found. Install Arduino IDE 2.x.", "results": []}
    valid = [s for s in (selections or [])[:12] if isinstance(s, dict) and str(s.get("name") or "") in _LIB_OFFERED
             and _LIB_NAME_RE.match(str(s.get("name") or ""))]
    index_note = _refresh_library_index(cli_bin) if valid else ""  # newest release from the provider (P187)
    results = []
    for sel in (selections or [])[:12]:
        if not isinstance(sel, dict):
            continue
        name = str(sel.get("name") or "")
        header = str(sel.get("header") or "")
        if not _LIB_NAME_RE.match(name) or name not in _LIB_OFFERED:
            results.append({"name": name[:80], "ok": False, "output": "rejected: library is not in the SimIDE candidate list"})
            continue
        try:
            proc = _cli_run(cli_bin, ["lib", "install", name], 300)
            ok = proc.returncode == 0
            out = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()[-2000:]
        except (OSError, subprocess.SubprocessError) as e:
            ok, out = False, str(e)
        if ok and re.match(r"^[A-Za-z0-9_+-]+\.h(pp)?$", header):
            try:
                _save_user_lib_map(header.rsplit(".", 1)[0], name)
            except OSError:
                pass
        results.append({"name": name, "header": header, "ok": ok, "output": out})
    upgraded, updates = [], []
    if results and any(r["ok"] for r in results):
        done = {r["name"] for r in results if r["ok"]}
        for u in _updatable_libraries(cli_bin):  # P187: check the provider for a newer release after install
            if u["name"] in done:
                try:
                    u["ok"] = _cli_run(cli_bin, ["lib", "upgrade", u["name"]], 300).returncode == 0
                except (OSError, subprocess.SubprocessError):
                    u["ok"] = False
                upgraded.append(u)
            else:
                updates.append(u)
        b20._compile_cache_clear()
    return {"status": "ok" if results and all(r["ok"] for r in results) else "error", "results": results,
            "index": index_note, "upgraded": upgraded, "updates_available": updates[:20]}


# ---------------------------------------------------------------------------
# LIB-2 (P125): Library Manager — list installed libraries (who uses them) and uninstall user-chosen ones.
# ---------------------------------------------------------------------------
_LIB_REMOVABLE = set()   # uninstall allow-list: user-folder libraries returned by the last list


def _library_depends(install_dir: str) -> list:
    """Library names from library.properties `depends=` (version constraints dropped)."""
    try:
        with open(os.path.join(install_dir, "library.properties"), "r", encoding="utf-8", errors="replace") as f:
            for line in f:
                if line.strip().startswith("depends="):
                    return [re.sub(r"\s*\(.*\)\s*$", "", d).strip() for d in line.split("=", 1)[1].split(",") if d.strip()]
    except OSError:
        pass
    return []


def list_installed_libraries(firmware: dict = None) -> dict:
    """POST /sim/lib/list: user-folder libraries with version, headers, which firmware uses them and which libraries depend on them."""
    cli_bin = b30.find_arduino_cli_binary()
    if not cli_bin:
        return {"status": "error", "message": "arduino-cli not installed.", "libraries": []}
    env, cfg = b30._cli_env_and_cfg()
    try:
        proc = subprocess.run([cli_bin, "lib", "list", "--format", "json"] + cfg, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=90, env=env)
        items = (json.loads(proc.stdout or "{}") or {}).get("installed_libraries") or []
    except (OSError, ValueError, subprocess.SubprocessError) as e:
        return {"status": "error", "message": f"arduino-cli lib list failed: {e}", "libraries": []}
    fw_includes = {}
    for name, code in (firmware or {}).items():
        if isinstance(name, str) and isinstance(code, str):
            fw_includes[os.path.basename(name)[:120]] = set(_sketch_includes(code))
    libs = []
    for it in items:
        lib = it.get("library") or {}
        if lib.get("location") != "user" or not lib.get("name"):
            continue
        headers = list(lib.get("provides_includes") or [])
        libs.append({
            "name": str(lib["name"]), "version": str(lib.get("version") or ""),
            "author": str(lib.get("author") or "")[:80], "sentence": str(lib.get("sentence") or "")[:160],
            "headers": headers, "install_dir": str(lib.get("install_dir") or ""),
            "depends": _library_depends(str(lib.get("install_dir") or "")),
            "used_by": sorted(fn for fn, inc in fw_includes.items() if inc & set(headers)),
        })
    by_name = {l["name"]: l for l in libs}
    for l in libs:
        l["required_by"] = sorted(o["name"] for o in libs if l["name"] in o["depends"])
    # transitive: a library needed by a used library counts as used too
    for l in libs:
        if not l["used_by"]:
            via = [r for r in l["required_by"] if by_name.get(r, {}).get("used_by")]
            if via:
                l["used_via"] = via
    libs.sort(key=lambda l: l["name"].lower())
    _LIB_REMOVABLE.clear()
    _LIB_REMOVABLE.update(by_name)
    return {"status": "ok", "libraries": libs, "firmware_scanned": sorted(fw_includes)}


def uninstall_libraries(names) -> dict:
    """POST /sim/lib/uninstall: remove user-confirmed libraries (only names from the last list, user folder only)."""
    cli_bin = b30.find_arduino_cli_binary()
    if not cli_bin:
        return {"status": "error", "results": [], "message": "arduino-cli not installed."}
    env, cfg = b30._cli_env_and_cfg()
    results = []
    for name in [str(n) for n in (names or [])][:50]:
        if not _LIB_NAME_RE.match(name) or name not in _LIB_REMOVABLE:
            results.append({"name": name[:80], "ok": False, "output": "rejected: not a library in the user folder from the last list"})
            continue
        try:
            proc = subprocess.run([cli_bin, "lib", "uninstall", name] + cfg, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120, env=env)
            ok = proc.returncode == 0
            out = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()[-1000:]
        except (OSError, subprocess.SubprocessError) as e:
            ok, out = False, str(e)
        if ok:
            _LIB_REMOVABLE.discard(name)
            _LIB_OFFERED.add(name)  # can be reinstalled from the missing-library dialog
        results.append({"name": name, "ok": ok, "output": out})
    if any(r["ok"] for r in results):
        b20._compile_cache_clear()
    return {"status": "ok" if results and all(r["ok"] for r in results) else "error", "results": results}


def _write_node_build_configs(ndir: str, node: dict, ino_name: str, content: str, board_id: str, project_name: str) -> dict:
    """Generate platformio.ini + simide.toml for the active main firmware. Returns {file: 'written'|'kept (edited by user)'}."""
    env, platform, board = _PIO_TARGETS.get(board_id, _PIO_TARGETS["simide-arduino-mega"])
    code = _ino_strip_comments(content)
    incs = sorted(set(re.findall(r"#\s*include\s*[<\"]([A-Za-z0-9_/]+)\.h[>\"]", code)))
    user_map = _load_user_lib_map()  # LIB-1 B: libraries the user installed through SimIDE
    libs = [_PIO_LIBS.get(i) or user_map[i] for i in incs if i in _PIO_LIBS or i in user_map]
    unknown = [i for i in incs if i not in _PIO_LIBS and i not in user_map and i not in _CORE_HEADERS]
    baud = (re.findall(r"Serial\.begin\s*\(\s*(\d+)", code) or ["115200"])[0]
    node_name = node.get("folder") or node.get("id") or "node"
    out = {}
    pio_path = os.path.join(ndir, os.path.basename(node.get("pio_file") or "platformio.ini"))
    if _is_managed_build_file(pio_path, _starter_pio_text()):
        lines = [f"; {_GEN_MARK} from {ino_name} — SimIDE rewrites this file when the active firmware changes.",
                 "; Remove this first line to keep your own edits.", f"[env:{env}]", f"platform = {platform}",
                 f"board = {board}", "framework = arduino", f"monitor_speed = {baud}"]
        if libs:
            lines.append("lib_deps =")
            lines += [f"    {x}" for x in libs]
        if unknown:
            lines.append("; libraries not recognised — add them to lib_deps yourself: " + ", ".join(f"{u}.h" for u in unknown))
        _atomic_write_text(pio_path, "\n".join(lines) + "\n")
        out[os.path.basename(pio_path)] = "written"
    else:
        out[os.path.basename(pio_path)] = "kept (edited by user)"
    toml_path = os.path.join(ndir, os.path.basename(node.get("toml_file") or "simide.toml"))
    if _is_managed_build_file(toml_path, _starter_toml_text(project_name, node_name)):
        diag = os.path.basename(node.get("diagram_file") or "diagram.json")
        txt = (f"# {_GEN_MARK} from {ino_name} — remove this line to keep your own edits.\n[simide]\nversion = 1\n"
               f'project = "{project_name}"\nnode = "{node_name}"\nfirmware = "{ino_name}"\ndiagram = "{diag}"\n'
               f'board = "{board_id}"\nmcu = "{board}"\n')
        _atomic_write_text(toml_path, txt)
        out[os.path.basename(toml_path)] = "written"
    else:
        out[os.path.basename(toml_path)] = "kept (edited by user)"
    node["pio_file"], node["toml_file"] = os.path.basename(pio_path), os.path.basename(toml_path)
    return out


def _atomic_write_text(path: str, text: str) -> None:
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    os.replace(tmp, path)
