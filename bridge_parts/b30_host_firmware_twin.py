# SimIDE bridge part (P140): host firmware twin (compile .ino for this computer, run, UART/WiFi links).
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import sys, os
import json
import re
import threading
import hashlib
import time
import glob
import shutil
import subprocess
import urllib.error
import urllib.request
import tempfile
from bridge_parts import b00_core as b00
from bridge_parts import b20_boards_and_compiler as b20


# ============================================================================
#  HOST FIRMWARE TWIN (P132, BLE-FW-1)
#  The node's .ino is compiled for the host computer against small Arduino/ESP32 library shims
#  (assets/hostsim/) and run as a subprocess, so the BLE dashboard talks to the REAL firmware logic
#  (PIN check, state machine, command handler) instead of a behavioral auto-ack. Line protocol:
#  see assets/hostsim/simide_host_main.cpp. Not an ESP32 emulator: wall-clock timing, modelled peripherals.
# ============================================================================
HOSTSIM_DIR = os.path.join(b00.SIMIDE_BASE_DIR, "assets", "hostsim")
_HOSTFW_LOCK = threading.Lock()
# P135 (TWIN-ALL): one twin process per MCU of the project, keyed by an id chosen by the page (e.g. "node_mega1/mcu").
_HOSTFW_TWINS = {}       # id -> {"proc", "events", "seq", "key", "started", "outputs", "modes", "index"}
_HOSTFW_LINKS = []       # [(id_a, port_a, id_b, port_b)] UART links: bytes out of a's port go into b's port and back
_HOSTFW_MAX_EVENTS = 2000
_HOSTFW_LIBS = {"at": 0.0, "map": {}}

def find_host_cxx_all() -> list:
    """Every host C++ compiler for the firmware twin, best first. On Windows g++ (MinGW, own C++ library) comes first:
    clang++ there uses the Visual Studio C++ library, which refuses clang versions it was not built for (FND-13)."""
    import shutil
    names = ("g++", "clang++", "c++") if sys.platform.startswith("win") else ("clang++", "g++", "c++")
    found = []
    local = _local_host_cxx()
    if local:
        found.append(local)  # P189: w64devkit installed by SimIDE
    for name in names:
        p = shutil.which(name)
        if p and os.path.realpath(p) not in [os.path.realpath(x) for x in found]:
            found.append(p)
    return found


# P189: portable MinGW g++ for Windows (w64devkit, Unlicense), pinned release + SHA-256 from the GitHub release digest.
W64DEVKIT = {
    "version": "2.12.0", "size_mb": 69,
    "url": "https://github.com/skeeto/w64devkit/releases/download/v2.12.0/w64devkit-x64-2.12.0.7z.exe",
    "sha256": "1d4842404cc394b15e49978707e8995c8ba29da366bcd2c34561381ddd556d5e",
}


def _local_host_cxx() -> str:
    exe = os.path.join(b40._simide_local_store(), "w64devkit", "bin", "g++.exe")
    return exe if sys.platform.startswith("win") and os.path.isfile(exe) else ""


def _install_host_cxx(log) -> str:
    """Download w64devkit, verify SHA-256, unpack its self-extracting 7z into SimIDE's local store, check g++ runs."""
    store = b40._simide_local_store()
    os.makedirs(store, exist_ok=True)
    log(f"Downloading w64devkit {W64DEVKIT['version']} (~{W64DEVKIT['size_mb']} MB, github.com/skeeto/w64devkit)…")
    req = urllib.request.Request(W64DEVKIT["url"], headers={"User-Agent": "SimIDE"})
    with urllib.request.urlopen(req, timeout=600) as r:
        blob = r.read()
    if hashlib.sha256(blob).hexdigest() != W64DEVKIT["sha256"]:
        raise RuntimeError("SHA-256 checksum mismatch; download discarded")
    log("SHA-256 checksum OK. Unpacking…")
    sfx = os.path.join(store, "w64devkit-setup.7z.exe")
    with open(sfx, "wb") as f:
        f.write(blob)
    try:
        r = subprocess.run([sfx, "-y", "-o" + store], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600)
    finally:
        try:
            os.remove(sfx)
        except OSError:
            pass
    gxx = _local_host_cxx()
    if r.returncode != 0 or not gxx:
        raise RuntimeError("unpacking w64devkit failed: " + ((r.stderr or r.stdout or "").strip())[-300:])
    v = subprocess.run([gxx, "--version"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
    log((v.stdout or "").splitlines()[0] if v.stdout else "g++ installed")
    return gxx


def _host_cxx_setup_worker(job: dict) -> None:
    def log(msg):
        job["lines"].append(str(msg))
        del job["lines"][:-400]
    try:
        gxx = _local_host_cxx() or _install_host_cxx(log)
        job.update(state="done", ok=True, message=f"C++ compiler ready: {gxx}")
    except Exception as e:  # network, checksum, unpack errors → shown to the user
        log(f"❌ {e}")
        job.update(state="done", ok=False, message=str(e))


def start_host_cxx_setup() -> dict:
    """POST /sim/hostcxx/setup: install the Windows host C++ compiler (user clicked). Poll /sim/toolchain/job."""
    if not sys.platform.startswith("win"):
        return {"status": "error", "message": "Automatic install is Windows-only. macOS: xcode-select --install; Linux: install g++."}
    for j in _TOOLCHAIN_JOBS.values():
        if j["state"] == "running":
            return {"status": "ok", "job_id": j["id"], "already_running": True}
    jid = f"cx{int(time.time() * 1000)}"
    job = {"id": jid, "state": "running", "ok": False, "step": "hostcxx", "lines": [], "message": ""}
    _TOOLCHAIN_JOBS.clear()
    _TOOLCHAIN_JOBS[jid] = job
    threading.Thread(target=_host_cxx_setup_worker, args=(job,), daemon=True).start()
    return {"status": "ok", "job_id": jid}


def find_host_cxx() -> str:
    """Preferred host C++ compiler for the firmware twin, or ''."""
    return (find_host_cxx_all() or [""])[0]


def _hostsim_signature() -> str:
    h = hashlib.sha256()
    for root, dirs, files in os.walk(HOSTSIM_DIR):  # every shim file, sub-folders (avr/) included
        dirs.sort()
        for name in sorted(files):
            path = os.path.join(root, name)
            try:
                with open(path, "rb") as f:
                    h.update(os.path.relpath(path, HOSTSIM_DIR).encode() + b"\0" + f.read())
            except OSError:
                pass
    return h.hexdigest()


def _hostfw_preprocess(code: str, filename: str, board_id: str, work: str) -> tuple:
    """Arduino-style sketch -> C++ with function prototypes (arduino-cli --preprocess); falls back to the raw sketch."""
    stem = re.sub(r"[^A-Za-z0-9_]", "_", os.path.splitext(os.path.basename(filename or "sketch.ino"))[0]) or "sketch"
    sk_dir = os.path.join(work, stem)
    os.makedirs(sk_dir, exist_ok=True)
    with open(os.path.join(sk_dir, stem + ".ino"), "w", encoding="utf-8") as f:
        f.write(code)
    cli = find_arduino_cli_binary()
    fqbn = (b20.BOARD_MEMORY_LIMITS.get(board_id) or {}).get("fqbn") or "esp32:esp32:esp32"
    if cli:
        try:
            r = subprocess.run([cli, "compile", "--preprocess", "-b", fqbn, sk_dir], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
            if r.returncode == 0 and r.stdout.strip():
                return r.stdout, "arduino-cli --preprocess"
        except (OSError, subprocess.SubprocessError):
            pass
    return "#include <Arduino.h>\n#line 1 \"" + stem + ".ino\"\n" + code, "raw sketch (no prototypes)"


def _hostfw_board_define(board_id: str) -> str:
    b = (board_id or "").lower()
    fqbn = ((b20.BOARD_MEMORY_LIMITS.get(board_id) or {}).get("fqbn") or "").lower()
    if "mega" in b or ":mega" in fqbn:
        return "SIMIDE_BOARD_AVR_MEGA"
    if any(k in b for k in ("uno", "nano", "attiny")) or fqbn.startswith("arduino:avr"):
        return "SIMIDE_BOARD_AVR_UNO"
    if "c3" in b or "esp32c3" in fqbn:
        return "SIMIDE_BOARD_ESP32C3"
    return "SIMIDE_BOARD_ESP32"


def _hostfw_generated_header(code: str) -> str:
    """Per-sketch declarations the shims cannot know in advance (P134): U8g2 constructor class names and font names."""
    src = code or ""
    out = ["// generated by SimIDE for this sketch (firmware twin)", "#pragma once"]
    if re.search(r"\bU8(?:G2|X8)\w*", src):
        out.append('#include "U8g2lib.h"')
        for name in sorted(set(re.findall(r"\b(U8(?:G2|X8)_[A-Z0-9_]+)\s+[A-Za-z_]\w*\s*[\(;{]", src))):
            if name not in ("U8G2_R0", "U8G2_R1", "U8G2_R2", "U8G2_R3", "U8G2_MIRROR", "U8X8_PIN_NONE"):
                out.append("typedef U8G2 %s;" % name)
        for font in sorted(set(re.findall(r"\b(u8(?:g2|x8)_font_\w+)", src))):
            m = re.search(r"(\d+)(?:x\d+)?", font.split("font_", 1)[1])
            h = max(6, min(32, int(m.group(1)))) if m else 8
            out.append("inline const uint8_t %s[2] = {%d, 0};" % (font, h))
    return "\n".join(out) + "\n"


def build_host_firmware(code: str, filename: str = "sketch.ino", board_id: str = "simide-esp32-devkit-v1", force: bool = False) -> dict:
    compilers = find_host_cxx_all()
    if not compilers:
        return {"ok": False, "reason": "no_compiler", "installable": sys.platform.startswith("win"),
                "message": "No host C++ compiler (clang++ / g++) found — the BLE dashboard stays behavioral."}
    first = None
    for cxx in compilers:  # FND-13: a broken toolchain must not hide a working one (e.g. clang++ vs the MSVC library)
        res = _build_host_firmware_with(cxx, code, filename, board_id, force)
        if res.get("ok") or res.get("reason") != "compile_error":
            return res
        first = first or res
    return first


def _build_host_firmware_with(cxx: str, code: str, filename: str, board_id: str, force: bool) -> dict:
    key = hashlib.sha256("\0".join(["gen2", _hostsim_signature(), board_id or "", os.path.basename(filename or ""), code or ""]).encode("utf-8")).hexdigest()[:24]
    out_dir = os.path.join(_get_safe_ascii_build_root(), "hostfw", key)
    exe = os.path.join(out_dir, "twin.exe" if sys.platform.startswith("win") else "twin")
    if os.path.isfile(exe) and not force:
        return {"ok": True, "exe": exe, "key": key, "cached": True, "seconds": 0.0}
    os.makedirs(out_dir, exist_ok=True)
    t0 = time.time()
    src, how = _hostfw_preprocess(code, filename, board_id, out_dir)
    cpp = os.path.join(out_dir, "sketch_host.cpp")
    with open(cpp, "w", encoding="utf-8") as f:
        f.write(src)
    gen = os.path.join(out_dir, "simide_gen.h")
    with open(gen, "w", encoding="utf-8") as f:
        f.write(_hostfw_generated_header(code))
    board_def = _hostfw_board_define(board_id)
    lib_dirs, lib_srcs, used_libs = [], [], []
    for _attempt in range(4):  # a real library may include another one: resolve missing headers until none is new
        cmd = [cxx, "-std=gnu++17", "-O1", "-w", "-D" + board_def, "-DARDUINO=10819", "-I", HOSTSIM_DIR] + \
              [x for d in lib_dirs for x in ("-I", d)] + ["-include", "Arduino.h", "-include", gen, "-x", "c++", cpp,
                                                         os.path.join(HOSTSIM_DIR, "simide_host_main.cpp")] + lib_srcs + ["-o", exe]
        if not sys.platform.startswith("win"):
            cmd.append("-pthread")
        else:
            cmd.append("-lws2_32")  # FND-13: Winsock for the WiFi / WebServer shims (simide_net.h)
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
        except (OSError, subprocess.SubprocessError) as exc:
            return {"ok": False, "reason": "compile_error", "message": str(exc)}
        if r.returncode == 0:
            break
        err = _strip_ansi_codes(r.stderr or "")
        found = re.findall(r"['<\"]([\w/.]+\.h(?:pp)?)['>\"] file not found|fatal error: ([\w/.]+\.h(?:pp)?): No such file", err)
        missing = sorted(set(a or c for a, c in found))
        added = False
        for hdr in missing:  # P135: a pure-software library installed in the Arduino libraries folder is compiled as is
            lib = _hostfw_find_library(hdr)
            if lib and lib["src"] not in lib_dirs:
                lib_dirs.append(lib["src"])
                lib_srcs += lib["sources"]
                used_libs.append(lib["name"])
                added = True
        if not added:
            msg = ("Library not supported by the firmware twin yet: " + ", ".join(missing)) if missing else "Host build failed (see detail)."
            return {"ok": False, "reason": "unsupported_library" if missing else "compile_error", "missing": missing, "message": msg,
                    "detail": err[-4000:], "preprocess": how, "libraries": used_libs}
    else:
        return {"ok": False, "reason": "compile_error", "message": "Host build failed (library chain too deep).", "detail": _strip_ansi_codes(r.stderr or "")[-4000:]}
    return {"ok": True, "exe": exe, "key": key, "cached": False, "seconds": round(time.time() - t0, 1), "preprocess": how, "libraries": used_libs}


def _hostfw_find_library(header: str):
    """Installed Arduino library (user folder) that provides `header` and has no hardware-specific code we would have to
    shim: {"name", "src", "sources"}; None when unknown. The arduino-cli listing is cached for 10 minutes."""
    if time.time() - _HOSTFW_LIBS["at"] > 600:
        m = {}
        try:
            for lib in (b40.list_installed_libraries() or {}).get("libraries") or []:
                for h in lib.get("headers") or []:
                    m.setdefault(os.path.basename(h), lib)
        except Exception:  # noqa: BLE001 - no arduino-cli: no real libraries
            m = {}
        _HOSTFW_LIBS.update({"at": time.time(), "map": m})
    lib = _HOSTFW_LIBS["map"].get(os.path.basename(header))
    if not lib or not lib.get("install_dir"):
        return None
    root = lib["install_dir"]
    src = os.path.join(root, "src") if os.path.isdir(os.path.join(root, "src")) else root
    sources = []
    for dirpath, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d.lower() not in ("examples", "extras", "test", "tests", "docs")]
        sources += [os.path.join(dirpath, f) for f in sorted(files) if f.endswith((".cpp", ".c")) and not f.endswith(".ino")]
        if src == root:
            break  # old flat layout: only the library's top folder
    return {"name": lib.get("name") or os.path.basename(root), "src": src, "sources": sources}


_AVR_HEX_LOCK = threading.Lock()


def build_avr_hex(code: str, filename: str = "sketch.ino", board_id: str = "simide-arduino-mega", force: bool = False) -> dict:
    """P136 (EMU-AVR8JS): compile an AVR sketch with arduino-cli and return its Intel HEX for the in-browser avr8js
    emulator. Cached by sha256(board, file name, code) in the build root; the real toolchain and libraries are used."""
    spec = b20.BOARD_MEMORY_LIMITS.get(board_id) or {}
    fqbn = spec.get("fqbn") or ""
    if not fqbn.startswith("arduino:avr"):
        return {"ok": False, "reason": "not_avr", "message": "The AVR emulator runs ATmega boards (Uno / Nano / Mega) only."}
    cli = find_arduino_cli_binary()
    if not cli:
        return {"ok": False, "reason": "no_cli", "message": "arduino-cli not installed."}
    stem = re.sub(r"[^A-Za-z0-9_]", "_", os.path.splitext(os.path.basename(filename or "sketch.ino"))[0]) or "sketch"
    key = hashlib.sha256("\0".join([fqbn, stem, code or ""]).encode("utf-8")).hexdigest()[:24]
    root = os.path.join(_get_safe_ascii_build_root(), "avrhex", key)
    hexf = os.path.join(root, "out", stem + ".ino.hex")
    with _AVR_HEX_LOCK:
        if os.path.isfile(hexf) and not force:
            with open(hexf, "r", encoding="ascii", errors="replace") as f:
                return {"ok": True, "hex": f.read(), "fqbn": fqbn, "cached": True, "key": key}
        sk = os.path.join(root, stem)
        os.makedirs(sk, exist_ok=True)
        with open(os.path.join(sk, stem + ".ino"), "w", encoding="utf-8") as f:
            f.write(code or "")
        env, cfg = _cli_env_and_cfg()
        t0 = time.time()
        try:
            r = subprocess.run([cli, "compile", "-b", fqbn, "--output-dir", os.path.join(root, "out"), sk] + cfg,
                               capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300, env=env)
        except (OSError, subprocess.SubprocessError) as exc:
            return {"ok": False, "reason": "compile_error", "message": str(exc)}
        if r.returncode != 0 or not os.path.isfile(hexf):
            return {"ok": False, "reason": "compile_error", "message": "AVR compile failed.", "detail": _strip_ansi_codes((r.stderr or "") + (r.stdout or ""))[-4000:]}
        with open(hexf, "r", encoding="ascii", errors="replace") as f:
            return {"ok": True, "hex": f.read(), "fqbn": fqbn, "cached": False, "key": key, "seconds": round(time.time() - t0, 1)}


def _hostfw_twin(tid: str) -> dict:
    return _HOSTFW_TWINS.get(tid or "main")


def _hostfw_reader(tid: str, proc) -> None:
    for line in iter(proc.stdout.readline, ""):
        line = line.strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
        except ValueError:
            ev = {"ev": "serial", "text": line + "\n"}
        forward = []
        with _HOSTFW_LOCK:
            tw = _HOSTFW_TWINS.get(tid)
            if not tw or tw["proc"] is not proc:
                return
            tw["seq"] += 1
            ev["seq"] = tw["seq"]
            kind = ev.get("ev")
            if kind == "gpio":
                tw["outputs"][str(ev.get("pin"))] = {"v": ev.get("v")}
            elif kind == "pwm":
                tw["outputs"][str(ev.get("pin"))] = {"v": 1 if ev.get("duty") else 0, "pwm": ev.get("duty")}
            elif kind == "mode":
                tw["modes"][str(ev.get("pin"))] = ev.get("mode")
            elif kind == "uart_begin":
                tw["uarts"][str(ev.get("port"))] = ev.get("baud")
            elif kind == "http_server":
                tw["http_port"] = ev.get("port")
            elif kind == "uart":  # route UART bytes to the linked twin right away (no round trip through the page)
                for a, pa, b, pb in _HOSTFW_LINKS:
                    if a == tid and int(pa) == int(ev.get("port", -1)):
                        forward.append((b, pb))
                    elif b == tid and int(pb) == int(ev.get("port", -1)):
                        forward.append((a, pa))
            tw["events"].append(ev)
            if len(tw["events"]) > _HOSTFW_MAX_EVENTS:
                del tw["events"][: len(tw["events"]) - _HOSTFW_MAX_EVENTS]
        for other, port in forward:
            send_host_firmware(["R %d %s" % (int(port), ev.get("hex", ""))], other)


def stop_host_firmware(tid: str = None) -> dict:
    """Stop one twin (tid) or all of them (tid None)."""
    with _HOSTFW_LOCK:
        ids = [tid or "main"] if tid else list(_HOSTFW_TWINS)
        procs = [(_HOSTFW_TWINS.pop(i, None) or {}).get("proc") for i in ids]
        if not tid:
            _HOSTFW_LINKS.clear()
        else:  # links of a stopped twin are gone with it
            _HOSTFW_LINKS[:] = [l for l in _HOSTFW_LINKS if l[0] != (tid or "main") and l[2] != (tid or "main")]
    for proc in procs:
        if not proc:
            continue
        if proc.poll() is None:
            try:
                proc.stdin.write("Q\n")
                proc.stdin.flush()
                proc.wait(timeout=1.5)
            except (OSError, ValueError, subprocess.SubprocessError):
                pass
            if proc.poll() is None:
                proc.kill()
        for stream in (proc.stdin, proc.stdout):
            try:
                stream.close()
            except (OSError, ValueError):
                pass
    return {"ok": True, "stopped": sum(1 for p in procs if p)}


def _hostfw_lines(inputs: dict) -> list:
    """Canvas inputs -> protocol lines: {"pins": {gpio: 0/1}, "analog": {gpio: n}, "temp": float|None}."""
    out = []
    for pin, v in ((inputs or {}).get("pins") or {}).items():
        if str(pin).isdigit():
            out.append("P %d %d" % (int(pin), 1 if v else 0))
    for pin, v in ((inputs or {}).get("analog") or {}).items():
        if str(pin).isdigit():
            try:
                out.append("A %d %d" % (int(pin), max(0, min(65535, int(float(v))))))
            except (TypeError, ValueError):
                pass
    for pin, us in ((inputs or {}).get("pulses") or {}).items():
        if str(pin).isdigit():
            try:
                out.append("U %d %d" % (int(pin), max(0, int(float(us)))))
            except (TypeError, ValueError):
                pass
    if "temp" in (inputs or {}):
        t = inputs.get("temp")
        try:
            out.append("T %.3f" % float(t))
        except (TypeError, ValueError):
            out.append("T none")
    return out


def start_host_firmware(code: str, filename: str = "sketch.ino", board_id: str = "simide-esp32-devkit-v1", inputs=None, force: bool = False,
                        reuse: bool = False, tid: str = "main") -> dict:
    tid = tid or "main"
    b = build_host_firmware(code, filename, board_id, force)
    if not b.get("ok"):
        return b
    with _HOSTFW_LOCK:
        tw = _HOSTFW_TWINS.get(tid)
        alive = bool(tw and tw["proc"].poll() is None and tw["key"] == b["key"])
    if reuse and alive:  # P133: the Canvas and the BLE dashboard share one running twin of the same firmware
        send_host_firmware(_hostfw_lines(inputs), tid)
        return dict(b, running=True, reused=True, seq=0, id=tid)
    stop_host_firmware(tid)
    with _HOSTFW_LOCK:
        index = len(_HOSTFW_TWINS)
    env = dict(os.environ, SIMIDE_TWIN_INDEX=str(index))
    try:
        proc = subprocess.Popen([b["exe"]], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                text=True, bufsize=1, cwd=os.path.dirname(b["exe"]), env=env)
    except OSError as exc:
        return {"ok": False, "reason": "launch_error", "message": str(exc)}
    with _HOSTFW_LOCK:
        _HOSTFW_TWINS[tid] = {"proc": proc, "events": [], "seq": 0, "key": b["key"], "started": time.time(), "outputs": {}, "modes": {},
                              "uarts": {}, "http_port": None, "index": index, "lock": threading.Lock()}
    threading.Thread(target=_hostfw_reader, args=(tid, proc), daemon=True).start()
    send_host_firmware(_hostfw_lines(inputs), tid)
    return dict(b, running=True, seq=0, id=tid)


def send_host_firmware(lines, tid: str = "main") -> dict:
    with _HOSTFW_LOCK:
        tw = _HOSTFW_TWINS.get(tid or "main")
    if not tw or tw["proc"].poll() is not None:
        return {"ok": False, "running": False}
    try:
        with tw["lock"]:  # UART forwarding (reader threads) and page requests write concurrently
            for ln in lines or []:
                ln = str(ln).replace("\n", " ").replace("\r", " ")[:8192]
                if ln:
                    tw["proc"].stdin.write(ln + "\n")
            tw["proc"].stdin.flush()
    except (OSError, ValueError):
        return {"ok": False, "running": False}
    return {"ok": True, "running": True}


def link_host_firmware(links) -> dict:
    """Replace the UART links: [[id_a, port_a, id_b, port_b], …] (port = Serial number, 0 = Serial)."""
    clean = []
    for l in links or []:
        try:
            clean.append((str(l[0]), int(l[1]), str(l[2]), int(l[3])))
        except (TypeError, ValueError, IndexError):
            continue
    with _HOSTFW_LOCK:
        _HOSTFW_LINKS[:] = clean
    return {"ok": True, "links": len(clean)}


def host_firmware_events(since=0, tid: str = "main") -> dict:
    """Events of one twin (tid, since = seq) or, with tid "*", of every twin (since = {id: seq})."""
    with _HOSTFW_LOCK:
        def one(i, after):
            tw = _HOSTFW_TWINS.get(i)
            if not tw:
                return {"running": False, "events": [], "seq": 0, "state": {"outputs": {}, "modes": {}}}
            return {"running": tw["proc"].poll() is None, "events": [e for e in tw["events"] if e.get("seq", 0) > after], "seq": tw["seq"],
                    "state": {"outputs": dict(tw["outputs"]), "modes": dict(tw["modes"]), "uarts": dict(tw["uarts"]), "http_port": tw["http_port"]}}
        if tid == "*":
            s = since if isinstance(since, dict) else {}
            return {"ok": True, "twins": {i: one(i, int(s.get(i) or 0)) for i in list(_HOSTFW_TWINS)}, "links": [list(l) for l in _HOSTFW_LINKS]}
        r = one(tid or "main", int(since or 0) if not isinstance(since, dict) else 0)
    return dict(r, ok=True)


import atexit as _atexit
_atexit.register(stop_host_firmware)



def _get_safe_ascii_build_root() -> str:
    if not sys.platform.startswith("win") and os.path.isdir("/tmp") and os.access("/tmp", os.W_OK):
        root = "/tmp/simide_arduino_cli_build"
    else:
        root = os.path.join(tempfile.gettempdir(), "simide_arduino_cli_build")
    os.makedirs(root, exist_ok=True)
    return root


def _strip_ansi_codes(text: str) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"\x1b\[[0-9;]*[a-zA-Z]", "", text)
    cleaned = re.sub(r"\[(?:0|90|91|92|93|94|95|96|97|31|32|33|34|35|36|37)m", "", cleaned)
    return cleaned


def _heal_gdrive_duplicate_filenames(base_d: str):
    """
    Startup-only healer for Google Drive Desktop 'name (1).ext' duplicates of SimIDE APP files
    (src/, assets/, top-level simide_*.html / simide_*.py). User data (server_workspace/, projects/)
    is never touched. The losing copy is moved to .simide_trash/<timestamp>/ — nothing is deleted.
    """
    dup_re = re.compile(r"^(.+?)\s+\((\d+)\)(\.[A-Za-z0-9_]+)$")
    top_re = re.compile(r"^simide_[^/\\]*\.(?:html|py)$", re.IGNORECASE)
    trash_root = os.path.join(base_d, ".simide_trash", time.strftime("%Y%m%d-%H%M%S"))
    actions = []

    def _move_to_trash(path: str):
        rel = os.path.relpath(path, base_d)
        dst = os.path.join(trash_root, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.move(path, dst)
        return dst

    scan = [(base_d, False)]
    for sub in ("src", "assets"):
        sub_d = os.path.join(base_d, sub)
        if os.path.isdir(sub_d):
            for r_root, r_dirs, _r_files in os.walk(sub_d):
                r_dirs[:] = [d for d in r_dirs if not d.startswith(".")]
                scan.append((r_root, True))
    for folder, any_file in scan:
        try:
            entries = os.listdir(folder)
        except OSError:
            continue
        for fname in entries:
            m = dup_re.match(fname)
            if not m:
                continue
            canonical_name = m.group(1) + m.group(3)
            if not any_file and not top_re.match(canonical_name):
                continue
            dup_path = os.path.join(folder, fname)
            canon_path = os.path.join(folder, canonical_name)
            if not os.path.isfile(dup_path):
                continue
            try:
                if not os.path.isfile(canon_path):
                    os.replace(dup_path, canon_path)
                    actions.append(f"renamed {os.path.relpath(dup_path, base_d)} -> {canonical_name}")
                elif os.path.getmtime(dup_path) > os.path.getmtime(canon_path):
                    trashed = _move_to_trash(canon_path)
                    os.replace(dup_path, canon_path)
                    actions.append(f"kept newer {os.path.relpath(dup_path, base_d)} as {canonical_name}; older copy -> {trashed}")
                else:
                    trashed = _move_to_trash(dup_path)
                    actions.append(f"kept {os.path.relpath(canon_path, base_d)}; duplicate -> {trashed}")
            except OSError as e:
                actions.append(f"skipped {os.path.relpath(dup_path, base_d)}: {e}")
    for line in actions:
        try:
            print(f"🧹 [DRIVE-DUPLICATES] {line}")
        except Exception:
            pass
    return actions


def find_espressif_qemu_binary(target_arch: str = "riscv32") -> str:
    """Locate Espressif QEMU binary (qemu-system-riscv32 for ESP32-C3 or qemu-system-xtensa for ESP32/S3)."""
    bin_name = "qemu-system-riscv32" if "riscv" in target_arch.lower() or "c3" in target_arch.lower() else "qemu-system-xtensa"
    if sys.platform == "win32":
        bin_name += ".exe"
    w = shutil.which(bin_name)
    if w:
        return w
    home = os.path.expanduser("~")
    search_patterns = [
        os.path.join(home, ".espressif", "tools", "qemu-*", "*", "qemu", "bin", bin_name),
        os.path.join("/opt/homebrew/bin", bin_name),
        os.path.join("/usr/local/bin", bin_name),
    ]
    for pat in search_patterns:
        matches = sorted(glob.glob(pat), reverse=True)
        for m in matches:
            if os.path.isfile(m) and os.access(m, os.X_OK):
                return m
    return ""


# P124 (Toolchain-A): arduino-cli is the only compiler. Cores outside arduino:avr need their Boards Manager index URL.
CORE_INDEX_URLS = {
    "arduino:avr": "",
    "esp32:esp32": "https://espressif.github.io/arduino-esp32/package_esp32_index.json",
    "rp2040:rp2040": "https://github.com/earlephilhower/arduino-pico/releases/download/global/package_rp2040_index.json",
    "STMicroelectronics:stm32": "https://github.com/stm32duino/BoardManagerFiles/raw/main/package_stmicroelectronics_index.json",
    "ATTinyCore:avr": "http://drazzy.com/package_drazzy.com_index.json",
}
CORE_TITLES = {
    "arduino:avr": "Arduino AVR (Uno, Nano, Mega)", "esp32:esp32": "Espressif ESP32",
    "rp2040:rp2040": "Raspberry Pi Pico / RP2040 / RP2350", "STMicroelectronics:stm32": "STM32 (STMicroelectronics)",
    "ATTinyCore:avr": "ATTinyCore (ATtiny85)",
}
_INSTALLED_CORES_CACHE = {"t": 0.0, "cores": None}
_TOOLCHAIN_JOBS = {}


def _core_of_fqbn(fqbn: str) -> str:
    parts = (fqbn or "").split(":")
    return f"{parts[0]}:{parts[1]}" if len(parts) >= 3 else ""


def _cli_env_and_cfg():
    """Same data/user folders and config file as the compile step (shared with the Arduino IDE)."""
    arduino15_dir, user_dir, _lib_dirs = _find_arduino15_and_user_dirs()
    env = os.environ.copy()
    env["NO_COLOR"] = "1"
    if arduino15_dir:
        env["ARDUINO_DIRECTORIES_DATA"] = arduino15_dir
    if user_dir:
        env["ARDUINO_DIRECTORIES_USER"] = user_dir
    cfg = []
    if arduino15_dir and os.path.isfile(os.path.join(arduino15_dir, "arduino-cli.yaml")):
        cfg = ["--config-file", os.path.join(arduino15_dir, "arduino-cli.yaml")]
    return env, cfg


def _installed_cores(cli_bin: str, refresh: bool = False) -> set:
    now = time.time()
    if not refresh and _INSTALLED_CORES_CACHE["cores"] is not None and now - _INSTALLED_CORES_CACHE["t"] < 30:
        return _INSTALLED_CORES_CACHE["cores"]
    cores = set()
    try:
        env, cfg = _cli_env_and_cfg()
        proc = subprocess.run([cli_bin, "core", "list", "--format", "json"] + cfg, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60, env=env)
        d = json.loads(proc.stdout or "{}")
        items = d.get("platforms", d) if isinstance(d, dict) else d
        for it in items or []:
            cid = it.get("id") or (it.get("metadata") or {}).get("id")
            if cid:
                cores.add(cid)
    except (OSError, ValueError, subprocess.SubprocessError):
        return set()
    _INSTALLED_CORES_CACHE.update(t=now, cores=cores)
    return cores


def toolchain_status(board_id: str) -> dict:
    """What compiling for this board needs: arduino-cli, the board's core, or nothing. Never installs anything."""
    spec = b20.BOARD_MEMORY_LIMITS.get(board_id)
    if not spec:
        return {"ready": False, "action": "", "board_id": board_id,
                "message": f"Board '{board_id}' not mapped to an arduino-cli FQBN in SimIDE."}
    if spec.get("unsupported"):
        return {"ready": False, "action": "", "board_id": board_id, "message": spec["unsupported"]}
    core = _core_of_fqbn(spec["fqbn"])
    base = {"board_id": board_id, "fqbn": spec["fqbn"], "core": core, "core_title": CORE_TITLES.get(core, core)}
    cli_bin = find_arduino_cli_binary()
    if not cli_bin:
        return dict(base, ready=False, action="setup", cli=False, core_installed=False,
                    message="arduino-cli not installed on this computer.")
    installed = core in _installed_cores(cli_bin)
    if not installed:
        return dict(base, ready=False, action="setup", cli=True, core_installed=False,
                    message=f"Core {CORE_TITLES.get(core, core)} ({core}) not installed.")
    return dict(base, ready=True, action="", cli=True, core_installed=True, message="")


def _cli_release_asset_name(version: str) -> str:
    import platform as _pf
    mach = (_pf.machine() or "").lower()
    arm = mach in ("arm64", "aarch64")
    if sys.platform == "darwin":
        return f"arduino-cli_{version}_macOS_{'ARM64' if arm else '64bit'}.tar.gz"
    if sys.platform.startswith("win"):
        return f"arduino-cli_{version}_Windows_{'ARM64' if arm else '64bit'}.zip"
    return f"arduino-cli_{version}_Linux_{'ARM64' if arm else '64bit'}.tar.gz"


def _install_arduino_cli(log) -> str:
    """Download the official arduino-cli release (GitHub), verify its sha256, unpack into SimIDE's local bin folder."""
    import hashlib
    import tarfile
    import zipfile
    def get(url, timeout=60):
        req = urllib.request.Request(url, headers={"User-Agent": "SimIDE", "Accept": "application/octet-stream, application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    log("Mencari rilis resmi arduino-cli (github.com/arduino/arduino-cli)…")
    rel = json.loads(get("https://api.github.com/repos/arduino/arduino-cli/releases/latest"))
    version = str(rel.get("tag_name") or "").lstrip("v")
    if not re.match(r"^\d+\.\d+\.\d+$", version):
        raise RuntimeError("arduino-cli release version not recognized")
    want = _cli_release_asset_name(version)
    assets = {a.get("name"): a.get("browser_download_url") for a in rel.get("assets") or []}
    url, sums_url = assets.get(want), assets.get(f"{version}-checksums.txt")
    if not url or not sums_url:
        raise RuntimeError(f"package {want} or checksum missing in release {version}")
    expected = ""
    for line in get(sums_url).decode("utf-8", "replace").splitlines():
        parts = line.split()
        if len(parts) == 2 and parts[1].lstrip("*") == want:
            expected = parts[0].lower()
    if not re.match(r"^[0-9a-f]{64}$", expected):
        raise RuntimeError("package checksum not found")
    log(f"Mengunduh {want}…")
    blob = get(url, timeout=300)
    if hashlib.sha256(blob).hexdigest() != expected:
        raise RuntimeError("SHA-256 checksum mismatch; download discarded")
    log("Checksum SHA-256 cocok.")
    exe = "arduino-cli.exe" if sys.platform.startswith("win") else "arduino-cli"
    bin_dir = os.path.join(b40._simide_local_store(), "bin")
    os.makedirs(bin_dir, exist_ok=True)
    dest = os.path.join(bin_dir, exe)
    import io
    data = None
    if want.endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(blob)) as z:
            data = z.read(exe)
    else:
        with tarfile.open(fileobj=io.BytesIO(blob), mode="r:gz") as t:
            m = t.getmember(exe)
            data = t.extractfile(m).read()
    tmp = dest + ".part"
    with open(tmp, "wb") as f:
        f.write(data)
    os.chmod(tmp, 0o755)
    os.replace(tmp, dest)
    pass  # (MOD-7: globals of other parts are now written as bNN.<name>)
    b20._DETECTED_ARDUINO_CLI_PATH = None
    log(f"arduino-cli {version} installed.")
    return dest


def _run_cli_streaming(args, log, timeout=1800) -> bool:
    env, cfg = _cli_env_and_cfg()
    proc = subprocess.Popen(args + cfg, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", env=env)
    start = time.time()
    last = ""
    for line in proc.stdout:
        line = _strip_ansi_codes(line.rstrip())
        # progress bars repeat the same prefix; keep the log readable
        if line and line[:40] != last[:40]:
            log(line[:300])
        last = line
        if time.time() - start > timeout:
            proc.kill()
            log("⛔ waktu habis")
            return False
    return proc.wait() == 0


def _toolchain_setup_worker(job: dict, board_id: str) -> None:
    def log(msg):
        job["lines"].append(str(msg))
        del job["lines"][:-400]
    try:
        st = toolchain_status(board_id)
        if st.get("action") != "setup":
            job.update(state="done", ok=bool(st.get("ready")), message=st.get("message") or "Ready.")
            return
        cli_bin = find_arduino_cli_binary()
        if not cli_bin:
            job["step"] = "cli"
            cli_bin = _install_arduino_cli(log)
        core = st["core"]
        if core not in CORE_INDEX_URLS:
            raise RuntimeError(f"core {core} not in the SimIDE list")
        url = CORE_INDEX_URLS[core]
        extra = ["--additional-urls", url] if url else []
        if core not in _installed_cores(cli_bin, refresh=True):
            data_dir = _find_arduino15_and_user_dirs()[0] or os.path.expanduser("~")
            try:
                free_gb = shutil.disk_usage(data_dir if os.path.isdir(data_dir) else os.path.expanduser("~")).free / 1e9
            except OSError:
                free_gb = 99.0
            if free_gb < 2.0:  # a full disk breaks cloud-synced folders and half-installed cores are hard to clean up
                raise RuntimeError(f"ruang disk tinggal {free_gb:.1f} GB — kosongkan minimal 2 GB lalu coba lagi")
            job["step"] = "index"
            log(f"Memperbarui indeks board ({core})…")
            if not _run_cli_streaming([cli_bin, "core", "update-index"] + extra, log, timeout=600):
                raise RuntimeError("Board index update failed. Check the internet connection.")
            job["step"] = "core"
            log(f"Installing core {CORE_TITLES.get(core, core)} ({core})… (may take several minutes)")
            if not _run_cli_streaming([cli_bin, "core", "install", core] + extra, log):
                raise RuntimeError(f"core {core} installation failed")
        _installed_cores(cli_bin, refresh=True)
        b20._compile_cache_clear()
        ok = toolchain_status(board_id).get("ready", False)
        job.update(state="done", ok=ok, message="Ready to compile." if ok else "Installation finished, but the board is not ready.")
    except Exception as e:  # network, checksum, CLI errors → shown to the user
        log(f"❌ {e}")
        job.update(state="done", ok=False, message=str(e))


def start_toolchain_setup(board_id: str) -> dict:
    """POST /sim/toolchain/setup: install whatever compiling for board_id needs (user clicked). One job at a time."""
    for j in _TOOLCHAIN_JOBS.values():
        if j["state"] == "running":
            return {"status": "ok", "job_id": j["id"], "already_running": True}
    if board_id not in b20.BOARD_MEMORY_LIMITS or b20.BOARD_MEMORY_LIMITS[board_id].get("unsupported"):
        return {"status": "error", "message": toolchain_status(board_id)["message"]}
    jid = f"tc{int(time.time() * 1000)}"
    job = {"id": jid, "state": "running", "ok": False, "step": "", "lines": [], "message": "", "board_id": board_id}
    _TOOLCHAIN_JOBS.clear()
    _TOOLCHAIN_JOBS[jid] = job
    threading.Thread(target=_toolchain_setup_worker, args=(job, board_id), daemon=True).start()
    return {"status": "ok", "job_id": jid}


def _core_link_broken(out: str) -> bool:
    """Linker found no Arduino core (no main / digitalWrite): the cached core archive is stale or empty (P188)."""
    return "undefined reference to `main'" in out and ("undefined reference to `digitalWrite'" in out or "undefined reference to `micros'" in out
                                                         or "undefined reference to `setup'" not in out)


def find_arduino_cli_binary() -> str:
    """Locate native arduino-cli from PATH, Arduino IDE 2.x (macOS/Windows 11), or local bin."""
    pass  # (MOD-7: globals of other parts are now written as bNN.<name>)
    if b20._DETECTED_ARDUINO_CLI_PATH and os.path.isfile(b20._DETECTED_ARDUINO_CLI_PATH):
        return b20._DETECTED_ARDUINO_CLI_PATH

    candidates = []
    env_cli = os.environ.get("SIMIDE_ARDUINO_CLI", "").strip()
    if env_cli:
        candidates.append(env_cli)

    base_d = os.path.dirname(os.path.abspath(b00.SIMIDE_BRIDGE_FILE))
    is_win = sys.platform.startswith("win")
    exe_name = "arduino-cli.exe" if is_win else "arduino-cli"
    candidates.append(os.path.join(base_d, "bin", exe_name))
    candidates.append(os.path.join(b40._simide_local_store(), "bin", exe_name))  # P124: installed by SimIDE

    which_cli = shutil.which("arduino-cli")
    if which_cli:
        candidates.append(which_cli)

    home = os.path.expanduser("~")
    if sys.platform == "darwin":
        candidates.extend([
            "/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli",
            os.path.join(home, "Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli"),
            "/Applications/Arduino IDE.app/Contents/Resources/app/node_modules/arduino-ide-extension/build/bin/arduino-cli",
            "/opt/homebrew/bin/arduino-cli",
            "/usr/local/bin/arduino-cli",
            os.path.join(home, "bin/arduino-cli"),
            os.path.join(home, "Library/Arduino15/arduino-cli"),
        ])
    elif is_win:
        local_app = os.environ.get("LOCALAPPDATA", os.path.join(home, "AppData", "Local"))
        prog_files = os.environ.get("ProgramFiles", r"C:\\Program Files")
        prog_x86 = os.environ.get("ProgramFiles(x86)", r"C:\\Program Files (x86)")
        candidates.extend([
            os.path.join(prog_files, "Arduino IDE", "resources", "app", "lib", "backend", "resources", "arduino-cli.exe"),
            os.path.join(local_app, "Programs", "Arduino IDE", "resources", "app", "lib", "backend", "resources", "arduino-cli.exe"),
            os.path.join(prog_x86, "Arduino IDE", "resources", "app", "lib", "backend", "resources", "arduino-cli.exe"),
            os.path.join(local_app, "Arduino15", "arduino-cli.exe"),
            os.path.join(home, "scoop", "shims", "arduino-cli.exe"),
            r"C:\\ProgramData\\chocolatey\\bin\\arduino-cli.exe",
        ])
    else:
        candidates.extend([
            "/usr/local/bin/arduino-cli",
            "/usr/bin/arduino-cli",
            os.path.join(home, "bin/arduino-cli"),
            os.path.join(home, ".local/bin/arduino-cli"),
        ])

    for c in candidates:
        if c and os.path.isfile(c) and os.access(c, os.X_OK):
            b20._DETECTED_ARDUINO_CLI_PATH = c
            return c
    return ""


def _find_arduino15_and_user_dirs():
    """Find Arduino IDE data directory (Arduino15) and user sketchbook/libraries folders on macOS/Windows/Linux."""
    home = os.path.expanduser("~")
    is_win = sys.platform.startswith("win")
    data_dirs = []
    if sys.platform == "darwin":
        data_dirs.append(os.path.join(home, "Library", "Arduino15"))
    elif is_win:
        local_app = os.environ.get("LOCALAPPDATA", os.path.join(home, "AppData", "Local"))
        data_dirs.append(os.path.join(local_app, "Arduino15"))
    data_dirs.append(os.path.join(home, ".arduino15"))
    arduino15_dir = next((d for d in data_dirs if os.path.isdir(d)), "")

    user_dirs = [
        os.path.join(home, "Documents", "Arduino"),
        os.path.join(home, "OneDrive", "Documents", "Arduino"),
        os.path.join(home, "Arduino"),
    ]
    if is_win:
        onedrive = os.environ.get("OneDrive", "") or os.environ.get("OneDriveConsumer", "")
        if onedrive:
            user_dirs.insert(0, os.path.join(onedrive, "Documents", "Arduino"))
    user_dir = next((d for d in user_dirs if os.path.isdir(d)), "")

    lib_dirs = []
    for ud in user_dirs:
        ld = os.path.join(ud, "libraries")
        if os.path.isdir(ld) and ld not in lib_dirs:
            lib_dirs.append(ld)
    if arduino15_dir:
        ld15 = os.path.join(arduino15_dir, "libraries")
        if os.path.isdir(ld15) and ld15 not in lib_dirs:
            lib_dirs.append(ld15)
    return arduino15_dir, user_dir, lib_dirs


def _library_dir_access_report(home: str = ""):
    """LIB-1 (P122): list Arduino sketchbook/library folders the bridge process cannot read.

    On macOS, privacy protection (TCC) can block ~/Documents for SimIDE/Python while the
    Arduino IDE still has access; os.path.isdir then silently returns False and every
    library looks "not installed". Returns [{"path", "reason"}] for blocked folders.
    """
    home = home or os.path.expanduser("~")
    blocked = []
    for parent in (os.path.join(home, "Documents"), os.path.join(home, "Documents", "Arduino"),
                   os.path.join(home, "Documents", "Arduino", "libraries")):
        try:
            os.listdir(parent)
        except PermissionError as e:
            blocked.append({"path": parent, "reason": f"izin ditolak ({e.strerror or 'EPERM'})"})
            break
        except FileNotFoundError:
            break
        except OSError as e:
            blocked.append({"path": parent, "reason": str(e.strerror or e)})
            break
    return blocked


_MISSING_HEADER_RE = re.compile(r"(?:fatal error:\s*)?['\"<]?([\w./+-]+\.h(?:pp)?)['\">]?:?\s*(?:file not found|No such file or directory)")


def _missing_headers_from_output(text: str):
    """LIB-1: header names reported missing by gcc/clang/arduino-cli output (unique, in order)."""
    out = []
    for m in _MISSING_HEADER_RE.finditer(text or ""):
        h = m.group(1)
        if h not in out:
            out.append(h)
    return out


def _parse_gcc_diagnostics(stderr_text: str, filename: str, raw_lines: list):
    errors = []
    warnings = []
    seen_err = set()
    seen_warn = set()
    diag_re = re.compile(r"^(.+?):(\d+):(?:(\d+):)?\s*(fatal error|error|warning):\s*(.+)$")
    for line in (stderr_text or "").splitlines():
        m = diag_re.match(line.strip())
        if not m:
            continue
        src_file, line_str, col_str, severity, msg = m.groups()
        msg = msg.replace("\u2018", "'").replace("\u2019", "'")
        base_src = os.path.basename(src_file)
        if base_src != os.path.basename(filename) and not src_file.endswith(".ino") and severity != "fatal error":
            continue
        line_no = max(1, min(len(raw_lines) if raw_lines else 1, int(line_str)))
        code_snip = raw_lines[line_no - 1].strip() if 1 <= line_no <= len(raw_lines) else ""
        if "'setup' was not declared" in msg:
            msg = "Arduino Entry Point Error: Required function `void setup()` not found in the .ino file."
            line_no = 1
            code_snip = ""
        elif "'loop' was not declared" in msg:
            msg = "Arduino Entry Point Error: Required function `void loop()` not found in the .ino file."
            line_no = 1
            code_snip = ""
        if severity in ("error", "fatal error"):
            key = (line_no, msg)
            if key not in seen_err:
                seen_err.add(key)
                errors.append({"line": line_no, "col": int(col_str or 1), "message": f"Arduino CLI Error: {msg}", "code": code_snip})
        elif severity == "warning" and "[-fpermissive]" not in msg:
            key = (line_no, msg)
            if key not in seen_warn:
                seen_warn.add(key)
                warnings.append({"line": line_no, "message": msg})
    return errors, warnings


def analyze_and_compile_ino(filename: str, board_id: str, code: str, active_connections=None, force_recompile: bool = False) -> dict:
    """Compile & verify .ino using real Arduino CLI (arduino-cli compile) + C++ toolchain (zero heuristic false positives)."""
    code = code or ""
    raw_lines = code.splitlines()
    no_block_comments = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), code, flags=re.S)
    clean_lines = no_block_comments.splitlines()

    resolved_board_id = board_id or "simide-arduino-mega"
    if re.search(r"#\s*include\s*<(?:WiFi|esp_wifi|WebServer|HTTPClient|ESPmDNS|Preferences)\.h>", no_block_comments):
        if "mega" in resolved_board_id or "uno" in resolved_board_id or "nano" in resolved_board_id:
            if "c3" in filename.lower() or "ESP32-C3" in code:
                resolved_board_id = "board-esp32-c3-devkitm-1"
            else:
                resolved_board_id = "simide-esp32-devkit-v1"
    elif re.search(r"#\s*include\s*<avr/wdt\.h>", no_block_comments):
        if "esp32" in resolved_board_id:
            resolved_board_id = "simide-arduino-mega"

    mem_spec = b20.BOARD_MEMORY_LIMITS.get(resolved_board_id, b20.BOARD_MEMORY_LIMITS["simide-arduino-mega"])
    fqbn = mem_spec["fqbn"]

    extracted_pins = []
    dynamic_expected_connections = []
    thresholds = {}
    pin_usage_map = {}
    warnings = []

    for line_idx, clean_line in enumerate(clean_lines, 1):
        stripped = re.sub(r"//.*$", "", clean_line).strip()
        if not stripped:
            continue
        m_def = re.match(r"^#define\s+([A-Za-z0-9_]+)\s+([A-Za-z0-9_.\-]+)", stripped)
        if m_def:
            macro, val = m_def.group(1), m_def.group(2)
            if re.match(r"^(A\d+|\d+)$", val) and not macro.startswith("EEPROM_") and not any(
                k in macro for k in ("DELAY", "TIMEOUT", "INTERVAL", "SAMPLES", "OFFSET", "HEIGHT", "DISTANCE", "THRESHOLD", "RETRY", "MAGIC", "CLOCK", "COUNT", "MAX", "VER", "BAUD", "PORT", "LEN", "SIZE", "PAGE")
            ):
                role_info = b20.PIN_MACRO_TO_ROLE.get(macro)
                role_key = role_info[0] if role_info else macro.lower()
                extracted_pins.append({
                    "macro": macro,
                    "pin": val,
                    "line": line_idx,
                    "role": role_key,
                    "target": role_info[1] if role_info else "",
                    "color": role_info[2] if role_info else "#22d3ee",
                    "label": f"{role_info[3]} (Pin {val})" if role_info else f"{macro} (Pin {val})",
                })
                pin_usage_map[val] = macro
                if role_info:
                    dynamic_expected_connections.append([
                        f"mcu1:{val}",
                        role_info[1],
                        role_info[2],
                        [],
                        {"id": f"dyn_{role_key}", "label": f"{role_info[3]} (Pin {val})", "role": role_key, "cut": False},
                    ])

        m_th = re.match(
            r"^(?:const\s+)?(?:float|int|double|uint8_t|uint16_t|uint32_t|unsigned\s+long)\s+([A-Za-z0-9_]+)\s*=\s*([0-9.]+)[fFulUL]*\s*;",
            stripped,
        )
        if m_th:
            t_name, t_val = m_th.group(1), float(m_th.group(2))
            t_map = b20.ACTIVE_CLUSTER_PROFILE.get("threshold_map") or {}
            if t_name in t_map:
                thresholds[t_map[t_name]] = t_val

    for bus_rule in (b20.ACTIVE_CLUSTER_PROFILE.get("bus_expected_connections") or []):
        tokens = bus_rule.get("when_any") or []
        if any(tok in no_block_comments for tok in tokens):
            for conn_item in (bus_rule.get("connections") or []):
                dynamic_expected_connections.append(json.loads(json.dumps(conn_item)))

    cache_key = b20._compile_cache_key(resolved_board_id, filename, code)
    cached = None if force_recompile else b20._compile_cache_get(cache_key)
    if cached is not None:
        cached["cached"] = True
        cached["compiler_output"] = ("Cached result: this firmware is unchanged since its last successful compile "
                                     f"({cached.get('compile_seconds', '?')} s) — no rebuild needed.\n") + str(cached.get("compiler_output") or "")
        cached["extracted_pins"] = extracted_pins
        cached["dynamic_expected_connections"] = dynamic_expected_connections
        cached["thresholds"] = thresholds
        return cached

    compile_t0 = time.time()
    build_root = _get_safe_ascii_build_root()
    sketch_stem = re.sub(r"[^A-Za-z0-9_\-]", "_", os.path.splitext(os.path.basename(filename or "sketch.ino"))[0]) or "sketch"
    fqbn_slug = re.sub(r"[^A-Za-z0-9_\-]", "_", fqbn)
    sketch_dir = os.path.join(build_root, "sketches", sketch_stem)
    build_dir = os.path.join(build_root, "build", f"{sketch_stem}_{fqbn_slug}")
    os.makedirs(sketch_dir, exist_ok=True)
    os.makedirs(build_dir, exist_ok=True)

    # Remove any stale .ino/.cpp files in sketch_dir so arduino-cli doesn't concatenate old files
    for old_f in os.listdir(sketch_dir):
        if old_f.endswith((".ino", ".cpp", ".c", ".h")) and old_f != f"{sketch_stem}.ino":
            try:
                os.remove(os.path.join(sketch_dir, old_f))
            except OSError:
                pass

    sketch_ino_path = os.path.join(sketch_dir, f"{sketch_stem}.ino")
    with open(sketch_ino_path, "w", encoding="utf-8") as wf:
        wf.write(code)

    arduino15_dir, user_dir, lib_dirs = _find_arduino15_and_user_dirs()
    cli_bin = find_arduino_cli_binary()
    errors = []
    cli_stdout = ""
    cli_stderr = ""
    used_engine = ""
    flash_used = min(mem_spec["flash_max"], 4820 + int(len(no_block_comments.encode("utf-8")) * 0.42))
    ram_used = min(mem_spec["ram_max"], 640 + len(extracted_pins) * 14)

    compiled_hex_content = ""
    compiled_hex_filename = ""
    compiled_hex_records = 0
    esp32_qemu_info = None
    ran_native_cli = False
    native_cli_fail_output = ""
    # P124: arduino-cli is the only compiler — when it or the board's core is missing, say so and offer one-click setup
    toolchain_block = None
    tc_state = toolchain_status(resolved_board_id)
    if not tc_state.get("ready"):
        toolchain_block = tc_state
    if cli_bin and not toolchain_block:
        cmd = [
            cli_bin,
            "compile",
            "--no-color",
            "--fqbn", fqbn,
            "--build-path", build_dir,
            "--warnings", "default",
        ]
        if arduino15_dir:
            cfg_yaml = os.path.join(arduino15_dir, "arduino-cli.yaml")
            if os.path.isfile(cfg_yaml):
                cmd.extend(["--config-file", cfg_yaml])
        for ld in lib_dirs:
            if "&" not in ld:
                cmd.extend(["--libraries", ld])
        cmd.append(sketch_dir)

        env = os.environ.copy()
        env["NO_COLOR"] = "1"
        if arduino15_dir:
            env["ARDUINO_DIRECTORIES_DATA"] = arduino15_dir
        if user_dir:
            env["ARDUINO_DIRECTORIES_USER"] = user_dir

        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180, env=env)
            if proc.returncode != 0 and _core_link_broken((proc.stdout or "") + (proc.stderr or "")):
                # P188: stale/empty cached core.a (interrupted earlier build) → rebuild the core once
                proc = subprocess.run(cmd[:2] + ["--clean"] + cmd[2:], capture_output=True, text=True, encoding="utf-8",
                                      errors="replace", timeout=420, env=env)
            cli_stdout = _strip_ansi_codes((proc.stdout or "").strip())
            cli_stderr = _strip_ansi_codes((proc.stderr or "").strip())
            # Strip harmless deprecation notices from stderr
            cli_stderr_lines = [
                ln for ln in cli_stderr.splitlines()
                if "flag --build-cache-path has been deprecated" not in ln
            ]
            cli_stderr = "\n".join(cli_stderr_lines).strip()
            combined_out = (cli_stdout + "\n" + cli_stderr).strip()

            missing_env_dep = (
                "Platform '" in combined_out
                or "platform not installed" in combined_out.lower()
                or "core is not installed" in combined_out.lower()
            )  # LIB-1 (P122): a missing library header is a real sketch error — report arduino-cli's own message, no g++ fallback
            if proc.returncode != 0:
                native_cli_fail_output = combined_out
            if proc.returncode == 0:
                ran_native_cli = True
                used_engine = f"Arduino CLI ({cli_bin})"
                m_flash = re.search(r"Sketch uses\s+(\d+)\s+bytes.*?Maximum is\s+(\d+)\s+bytes", combined_out)
                if m_flash:
                    flash_used = int(m_flash.group(1))
                    mem_spec = dict(mem_spec, flash_max=int(m_flash.group(2)))
                m_ram = re.search(r"Global variables use\s+(\d+)\s+bytes.*?Maximum is\s+(\d+)\s+bytes", combined_out)
                if m_ram:
                    ram_used = int(m_ram.group(1))
                    mem_spec = dict(mem_spec, ram_max=int(m_ram.group(2)))
                _, cli_warns = _parse_gcc_diagnostics(cli_stderr, f"{sketch_stem}.ino", raw_lines)
                warnings.extend(cli_warns)
                # Extract compiled Intel .hex file from build_dir for avr8js emulator
                try:
                    hex_candidates = [
                        os.path.join(build_dir, f"{sketch_stem}.ino.hex"),
                        os.path.join(build_dir, f"{sketch_stem}.ino.with_bootloader.hex"),
                    ]
                    for f_name in os.listdir(build_dir):
                        if f_name.endswith(".hex") and not f_name.endswith("with_bootloader.hex"):
                            p_cand = os.path.join(build_dir, f_name)
                            if p_cand not in hex_candidates:
                                hex_candidates.insert(0, p_cand)
                    for hc in hex_candidates:
                        if os.path.isfile(hc):
                            with open(hc, "r", encoding="utf-8", errors="ignore") as hf:
                                hex_raw = hf.read().strip()
                            if hex_raw:
                                compiled_hex_content = hex_raw
                                compiled_hex_filename = os.path.basename(hc)
                                compiled_hex_records = sum(1 for ln in hex_raw.splitlines() if ln.strip().startswith(":"))
                                break
                    # Also detect ESP32 / ESP32-C3 compiled .bin / .merged.bin for Espressif QEMU
                    if "esp32" in fqbn.lower():
                        is_c3 = "c3" in fqbn.lower() or "c6" in fqbn.lower() or "h2" in fqbn.lower()
                        qemu_arch = "riscv32" if is_c3 else "xtensa"
                        qemu_machine = "esp32c3" if is_c3 else ("esp32s3" if "s3" in fqbn.lower() else "esp32")
                        qemu_bin_path = find_espressif_qemu_binary(qemu_arch)
                        bin_candidates = [
                            os.path.join(build_dir, f"{sketch_stem}.ino.merged.bin"),
                            os.path.join(build_dir, f"{sketch_stem}.ino.bin"),
                        ]
                        for bc in bin_candidates:
                            if os.path.isfile(bc):
                                bsize = os.path.getsize(bc)
                                compiled_hex_filename = os.path.basename(bc)
                                compiled_hex_records = bsize
                                esp32_qemu_info = {
                                    "arch": "RISC-V (RV32IMC)" if is_c3 else "Xtensa LX6/LX7",
                                    "machine": qemu_machine,
                                    "bin_filename": os.path.basename(bc),
                                    "bin_size": bsize,
                                    "qemu_binary": qemu_bin_path,
                                }
                                break
                except Exception:
                    pass
            elif not missing_env_dep:
                ran_native_cli = True
                used_engine = f"Arduino CLI ({cli_bin})"
                errors, cli_warns = _parse_gcc_diagnostics(combined_out, f"{sketch_stem}.ino", raw_lines)
                warnings.extend(cli_warns)
                if not errors:
                    errors.append({"line": 1, "col": 1, "message": f"Arduino CLI Compile Error: {cli_stderr or cli_stdout}", "code": ""})
        except Exception as e:
            cli_stderr = str(e)

    if not ran_native_cli:
        if not toolchain_block and native_cli_fail_output:
            # core vanished or platform error reported by arduino-cli itself → re-check and offer setup
            _INSTALLED_CORES_CACHE["cores"] = None
            st2 = toolchain_status(resolved_board_id)
            toolchain_block = st2 if not st2.get("ready") else None
        if toolchain_block:
            used_engine = "Arduino CLI (not ready)"
            hint = " SimIDE can install it automatically: click 🛠 Install & recompile." if toolchain_block.get("action") == "setup" else ""
            errors.append({"line": 1, "col": 1, "message": (toolchain_block.get("message") or "Compile toolchain not ready.") + hint, "code": "TOOLCHAIN"})
        else:
            used_engine = f"Arduino CLI ({cli_bin})"
            errors.append({"line": 1, "col": 1, "message": f"Arduino CLI failed to run: {cli_stderr or native_cli_fail_output or 'no details'}", "code": ""})

    library_access_blocked = _library_dir_access_report()
    missing_headers = _missing_headers_from_output(native_cli_fail_output or cli_stderr) if errors else []
    if library_access_blocked:
        warnings.append({"line": 1, "col": 1, "message": "Arduino library folder not readable by SimIDE: " + ", ".join(b["path"] for b in library_access_blocked) + ". macOS: grant Full Disk Access (or Documents access) to SimIDE/Python/Terminal in System Settings › Privacy & Security, then recompile.", "code": "LIB-ACCESS"})

    flash_pct = round((flash_used / max(1, mem_spec["flash_max"])) * 100, 1)
    ram_pct = round((ram_used / max(1, mem_spec["ram_max"])) * 100, 1)
    status = "success" if len(errors) == 0 else "error"

    log_lines = [
        f"=== SimIDE Arduino CLI Compiler ({filename}) ===",
        f"Compiler Engine : {used_engine}",
        f"Target Board    : {resolved_board_id} ({mem_spec['mcu']} | FQBN: {fqbn})",
        f"Source Size     : {len(raw_lines)} lines ({len(code)} bytes)",
        f"Pin Terdeteksi  : {len(extracted_pins)} definisi pin hardware | {len(thresholds)} parameter threshold",
    ]
    if cli_stdout and ran_native_cli:
        log_lines.append("\n--- Output Arduino CLI ---")
        log_lines.append(cli_stdout)

    if toolchain_block:
        log_lines.append("\n--- Perlengkapan compile (Toolchain) ---")
        log_lines.append(toolchain_block.get("message") or "")
        if toolchain_block.get("action") == "setup":
            log_lines.append("SimIDE can install arduino-cli and/or the board core automatically (internet required): click 🛠 Install & recompile.")
    if library_access_blocked and not errors:
        log_lines.append("\n⚠️ Arduino library folder not readable: " + ", ".join(b["path"] for b in library_access_blocked) + " (grant Full Disk Access).")
    if errors:
        log_lines.append(f"\n❌ ARDUINO CLI COMPILE FAILED: {len(errors)} error(s) found:")
        for e in errors[:15]:
            loc = f"Line {e['line']}" + (f":{e['col']}" if e.get("col") else "")
            log_lines.append(f"  [{loc}] {e['message']}" + (f"  -->  {e['code']}" if e.get("code") else ""))
        if cli_stderr:
            log_lines.append("\n--- Detail Diagnostik Compiler C++ ---")
            log_lines.append(cli_stderr)
        if native_cli_fail_output and not ran_native_cli and native_cli_fail_output != cli_stderr:
            log_lines.append(f"\n--- Original Arduino CLI output (failed; fell back to syntax check {os.path.basename(cli_bin or '')} → g++) ---")
            log_lines.append(native_cli_fail_output[-4000:])
        if missing_headers:
            log_lines.append("\n--- Diagnosis Library (LIB-1) ---")
            log_lines.append("Header not found: " + ", ".join(missing_headers))
            if library_access_blocked:
                log_lines.append("⚠️ Most likely cause: library folder not readable → " + ", ".join(f"{b['path']} ({b['reason']})" for b in library_access_blocked))
                log_lines.append("   macOS: System Settings › Privacy & Security › Full Disk Access → enable for SimIDE / Python / Terminal, then recompile.")
            else:
                log_lines.append("Library folders searched: " + (", ".join(lib_dirs) if lib_dirs else "(no Arduino library folder found)"))
                log_lines.append("If the library is not installed: install it via Arduino IDE › Library Manager or `arduino-cli lib install \"<library name>\"`.")
    else:
        log_lines.append(f"\n✅ ARDUINO CLI COMPILE SUKSES (0 error, {len(warnings)} warning)")
        log_lines.append(f"📦 Sketch uses {flash_used:,} bytes ({flash_pct}%) of program storage space. Maximum is {mem_spec['flash_max']:,} bytes.")
        log_lines.append(f"🧠 Global variables use {ram_used:,} bytes ({ram_pct}%) of dynamic memory. Maximum is {mem_spec['ram_max']:,} bytes.")
        if esp32_qemu_info:
            q_stat = f"QEMU Binary: {esp32_qemu_info['qemu_binary']}" if esp32_qemu_info.get("qemu_binary") else "Built-in SimIDE QEMU Co-Emulator Ready"
            log_lines.append(f"🔷 ESP32 QEMU Flash Image : {esp32_qemu_info['bin_filename']} ({esp32_qemu_info['bin_size']:,} bytes | {esp32_qemu_info['arch']} -machine {esp32_qemu_info['machine']} | {q_stat})")
        elif compiled_hex_filename and compiled_hex_records > 0:
            log_lines.append(f"🔷 AVR8 Firmware Image : {compiled_hex_filename} ({compiled_hex_records:,} Intel HEX records) ready for the avr8js emulator.")
        if thresholds:
            log_lines.append(f"⚡ Simulation parameters synchronized from .ino: {json.dumps(thresholds)}")

    result = {
        "status": status,
        "compiler_engine": used_engine,
        "fqbn": fqbn,
        "filename": filename,
        "board_id": resolved_board_id,
        "mcu": mem_spec["mcu"],
        "lines_count": len(raw_lines),
        "errors": errors,
        "warnings": warnings,
        "extracted_pins": extracted_pins,
        "dynamic_expected_connections": dynamic_expected_connections,
        "thresholds": thresholds,
        "flash_used": flash_used,
        "flash_max": mem_spec["flash_max"],
        "flash_pct": flash_pct,
        "ram_used": ram_used,
        "ram_max": mem_spec["ram_max"],
        "ram_pct": ram_pct,
        "hex_content": compiled_hex_content,
        "hex_filename": compiled_hex_filename,
        "hex_records_count": compiled_hex_records,
        "esp32_qemu_info": esp32_qemu_info,
        "toolchain": toolchain_block,
        "library_access_blocked": library_access_blocked,
        "missing_headers": missing_headers,
        "native_cli_output": native_cli_fail_output,
        "compiler_output": "\n".join(log_lines),
    }
    result["compile_seconds"] = round(time.time() - compile_t0, 2)
    if status == "success":  # LIB-1: never cache failures (fixing access/installing a library must take effect)
        b20._compile_cache_put(cache_key, result, result["compile_seconds"])
    return result


# Later parts, imported at the end so import order stays b00 → b05 → … → b80 (names are only used inside functions).
from bridge_parts import b40_node_state_and_libraries as b40  # noqa: E402
