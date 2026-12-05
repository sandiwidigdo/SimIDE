# SimIDE bridge part (P140): Wokwi board list, arduino-cli compiler and pinout extractor.
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import sys, os
import json
import re
import socket
import hashlib
import time
import signal
import subprocess
from http.server import ThreadingHTTPServer
from bridge_parts import b00_core as b00
from bridge_parts import b05_project_files as b05


# ============================================================================
#  DAFTAR LENGKAP 27 BOARD RESMI WOKWI (Sesuai Spesifikasi diagram.json Wokwi)
# ============================================================================
WOKWI_BOARDS_CATALOG = [
    {"id": "wokwi-arduino-mega", "name": "Arduino Mega 2560", "family": "AVR (avr8js)", "mcu": "ATmega2560", "element": "wokwi-arduino-mega", "pio_board": "megaatmega2560", "pio_platform": "atmelavr", "fw_ext": ".hex"},
    {"id": "wokwi-arduino-uno", "name": "Arduino Uno R3", "family": "AVR (avr8js)", "mcu": "ATmega328P", "element": "wokwi-arduino-uno", "pio_board": "uno", "pio_platform": "atmelavr", "fw_ext": ".hex"},
    {"id": "wokwi-arduino-nano", "name": "Arduino Nano", "family": "AVR (avr8js)", "mcu": "ATmega328P", "element": "wokwi-arduino-nano", "pio_board": "nanoatmega328", "pio_platform": "atmelavr", "fw_ext": ".hex"},
    {"id": "wokwi-attiny85", "name": "ATtiny85", "family": "AVR (avr8js)", "mcu": "ATtiny85", "element": "wokwi-attiny85", "pio_board": "attiny85", "pio_platform": "atmelavr", "fw_ext": ".hex"},
    {"id": "wokwi-esp32-devkit-v1", "name": "ESP32 DevKit V1", "family": "ESP32 (Xtensa)", "mcu": "ESP32-WROOM-32", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32dev", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-devkit-c-v4", "name": "ESP32-DevKitC V4", "family": "ESP32 (Xtensa)", "mcu": "ESP32-WROOM-32D", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32dev", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-c3-devkitm-1", "name": "ESP32-C3-DevKitM-1", "family": "ESP32 (RISC-V)", "mcu": "ESP32-C3-MINI-1", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-c3-devkitm-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-c3-rust-1", "name": "ESP32-C3-DevKit-RUST-1", "family": "ESP32 (RISC-V)", "mcu": "ESP32-C3", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-c3-devkitm-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-s3-devkitc-1", "name": "ESP32-S3-DevKitC-1", "family": "ESP32 (Xtensa Dual)", "mcu": "ESP32-S3-WROOM-1", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-s3-devkitc-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-s2-devkitm-1", "name": "ESP32-S2-DevKitM-1", "family": "ESP32 (Xtensa)", "mcu": "ESP32-S2", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-s2-saola-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-c6-devkitc-1", "name": "ESP32-C6-DevKitC-1", "family": "ESP32 (RISC-V)", "mcu": "ESP32-C6", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-c6-devkitc-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-c5-devkitc-1", "name": "ESP32-C5-DevKitC-1", "family": "ESP32 (RISC-V)", "mcu": "ESP32-C5", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-c6-devkitc-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-c61-devkitc-1", "name": "ESP32-C61-DevKitC-1", "family": "ESP32 (RISC-V)", "mcu": "ESP32-C61", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-c6-devkitc-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-h2-devkitm-1", "name": "ESP32-H2-DevKitM-1", "family": "ESP32 (RISC-V)", "mcu": "ESP32-H2", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-h2-devkitm-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-p4-preview", "name": "ESP32-P4 Function EV", "family": "ESP32 (RISC-V Dual)", "mcu": "ESP32-P4", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-s3-devkitc-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp32-s31-function-coreboard-1", "name": "ESP32-S31 Coreboard", "family": "ESP32", "mcu": "ESP32-S31", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-s3-devkitc-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-esp-mosaico", "name": "ESP Mosaico (ESP32-S31)", "family": "ESP32", "mcu": "ESP32-S31", "element": "wokwi-esp32-devkit-v1", "pio_board": "esp32-s3-devkitc-1", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-franzininho-wifi", "name": "Franzininho WiFi (ESP32-S2)", "family": "ESP32", "mcu": "ESP32-S2", "element": "wokwi-franzininho", "pio_board": "franzininho_wifi_esp32s2", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-xiao-esp32-c3", "name": "Seeed Studio XIAO ESP32-C3", "family": "ESP32 (XIAO)", "mcu": "ESP32-C3", "element": "wokwi-esp32-devkit-v1", "pio_board": "seeed_xiao_esp32c3", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-xiao-esp32-c6", "name": "Seeed Studio XIAO ESP32-C6", "family": "ESP32 (XIAO)", "mcu": "ESP32-C6", "element": "wokwi-esp32-devkit-v1", "pio_board": "seeed_xiao_esp32c6", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "board-xiao-esp32-s3", "name": "Seeed Studio XIAO ESP32-S3", "family": "ESP32 (XIAO)", "mcu": "ESP32-S3", "element": "wokwi-esp32-devkit-v1", "pio_board": "seeed_xiao_esp32s3", "pio_platform": "espressif32", "fw_ext": ".bin"},
    {"id": "wokwi-pi-pico", "name": "Raspberry Pi Pico (RP2040)", "family": "RP2040 / RP2350", "mcu": "RP2040", "element": "wokwi-pi-pico", "pio_board": "pico", "pio_platform": "raspberrypi", "fw_ext": ".uf2"},
    {"id": "board-pi-pico-w", "name": "Raspberry Pi Pico W", "family": "RP2040 / RP2350", "mcu": "RP2040 + CYW43439", "element": "wokwi-pi-pico", "pio_board": "rpipicow", "pio_platform": "raspberrypi", "fw_ext": ".uf2"},
    {"id": "board-pi-pico-2", "name": "Raspberry Pi Pico 2 (RP2350)", "family": "RP2040 / RP2350", "mcu": "RP2350", "element": "wokwi-pi-pico", "pio_board": "rpipico2", "pio_platform": "raspberrypi", "fw_ext": ".uf2"},
    {"id": "board-pi-pico-2w", "name": "Raspberry Pi Pico 2 W", "family": "RP2040 / RP2350", "mcu": "RP2350 + WiFi", "element": "wokwi-pi-pico", "pio_board": "rpipico2w", "pio_platform": "raspberrypi", "fw_ext": ".uf2"},
    {"id": "board-st-nucleo-c031c6", "name": "STM32 Nucleo-64 (C031C6)", "family": "STM32 (ARM Cortex-M)", "mcu": "STM32C031C6", "element": "wokwi-arduino-uno", "pio_board": "nucleo_c031c6", "pio_platform": "ststm32", "fw_ext": ".bin"},
    {"id": "board-st-nucleo-l031k6", "name": "STM32 Nucleo-32 (L031K6)", "family": "STM32 (ARM Cortex-M)", "mcu": "STM32L031K6", "element": "wokwi-arduino-nano", "pio_board": "nucleo_l031k6", "pio_platform": "ststm32", "fw_ext": ".bin"},
    {"id": "board-stm32-bluepill", "name": "STM32 Bluepill (F103C8)", "family": "STM32 (ARM Cortex-M)", "mcu": "STM32F103C8T6", "element": "wokwi-arduino-nano", "pio_board": "bluepill_f103c8", "pio_platform": "ststm32", "fw_ext": ".bin"},
]

def _empty_cluster_profile() -> dict:
    return {
        "version": 1,
        "name": "",
        "default_active_node_id": "",
        "node_port_map": {},
        "pin_macro_to_role": {},
        "threshold_map": {},
        "bus_expected_connections": [],
        "companion_ino_defaults": {},
        "initial_nodes": {},
    }


def _resolve_cluster_profile_path(profile_spec=None, base_dir: str = None):
    base = os.path.abspath(base_dir or b00.SIMIDE_BASE_DIR)
    spec = profile_spec if profile_spec is not None else os.environ.get("SIMIDE_CLUSTER_PROFILE")
    if spec is not None:
        s = str(spec).strip()
        if not s or s.lower() in ("none", "empty", "neutral", "off", "0"):
            return None
        if os.path.isabs(s):
            return s if os.path.isfile(s) else None
        cand = os.path.join(base, s)
        if os.path.isfile(cand):
            return cand
        cand2 = os.path.join(base, "assets", "examples", s, "cluster_profile.json")
        return cand2 if os.path.isfile(cand2) else None
    for cand_prof in (os.path.join(base, "cluster_profile.json"), os.path.join(base, "projects", "cluster_profile.json")):
        if os.path.isfile(cand_prof):
            return cand_prof
    examples_dir = os.path.join(base, "assets", "examples")
    if os.path.isdir(examples_dir):
        for entry in sorted(os.listdir(examples_dir)):
            cand = os.path.join(examples_dir, entry, "cluster_profile.json")
            if os.path.isfile(cand):
                return cand
    return None


def load_cluster_profile(profile_spec=None, base_dir: str = None) -> dict:
    """Load external cluster profile JSON (Paket A5). Returns neutral empty profile when absent."""
    prof = _empty_cluster_profile()
    path = _resolve_cluster_profile_path(profile_spec=profile_spec, base_dir=base_dir)
    if not path:
        return prof
    try:
        with open(path, "r", encoding="utf-8") as fh:
            raw = json.load(fh)
        if not isinstance(raw, dict):
            return prof
        for k in ("name", "default_active_node_id"):
            if isinstance(raw.get(k), str):
                prof[k] = raw[k]
        if isinstance(raw.get("node_port_map"), dict):
            prof["node_port_map"] = raw["node_port_map"]
        if isinstance(raw.get("pin_macro_to_role"), dict):
            prof["pin_macro_to_role"] = {
                str(k): tuple(v) for k, v in raw["pin_macro_to_role"].items()
                if isinstance(v, (list, tuple)) and len(v) >= 4
            }
        if isinstance(raw.get("threshold_map"), dict):
            prof["threshold_map"] = dict(raw["threshold_map"])
        if isinstance(raw.get("bus_expected_connections"), list):
            prof["bus_expected_connections"] = raw["bus_expected_connections"]
        if isinstance(raw.get("companion_ino_defaults"), dict):
            prof["companion_ino_defaults"] = dict(raw["companion_ino_defaults"])
        if isinstance(raw.get("initial_nodes"), dict):
            prof["initial_nodes"] = raw["initial_nodes"]
    except (OSError, ValueError, TypeError):
        return _empty_cluster_profile()
    return prof


def _build_hostname_to_port(node_port_map: dict) -> dict:
    hmap = {v["hostname"]: v["port"] for v in node_port_map.values() if isinstance(v, dict) and "hostname" in v and "port" in v}
    for idx, k in enumerate(node_port_map.keys()):
        entry = node_port_map[k]
        if isinstance(entry, dict) and "port" in entry:
            hmap[f"127.0.0.{10 + idx}"] = entry["port"]
    return hmap


ACTIVE_CLUSTER_PROFILE = (load_cluster_profile() if os.path.normcase(b05.SIMIDE_ACTIVE_PROJECT_DIR) == os.path.normcase(b05.default_project_dir())
                          else load_cluster_profile(base_dir=b05.SIMIDE_ACTIVE_PROJECT_DIR))
NODE_PORT_MAP = dict(ACTIVE_CLUSTER_PROFILE["node_port_map"])
HOSTNAME_TO_PORT = _build_hostname_to_port(NODE_PORT_MAP)



BRIDGE_VERSION = "2.5.0-flask-autofallback"
ThreadingHTTPServer.allow_reuse_address = True
# Permintaan 55: the studio page loads ~25 scripts at once; the default listen backlog (5) made macOS reset
# connections and left the app half-loaded. Keep a deep backlog for every SimIDE server.
ThreadingHTTPServer.request_queue_size = 128


def _process_command_line(pid: int) -> str:
    """Command line of a PID (argv only, never a shell string). Empty string when unknown."""
    pid = int(pid)
    try:
        if sys.platform == "win32":
            out = subprocess.check_output(
                ["powershell", "-NoProfile", "-NonInteractive", "-Command",
                 f"(Get-CimInstance Win32_Process -Filter 'ProcessId={pid}').CommandLine"],
                stderr=subprocess.DEVNULL, timeout=5,
            )
        else:
            out = subprocess.check_output(["ps", "-o", "command=", "-p", str(pid)], stderr=subprocess.DEVNULL, timeout=5)
        return out.decode("utf-8", errors="ignore").strip()
    except Exception:
        return ""


def _is_simide_process(pid: int) -> bool:
    cmd = _process_command_line(pid)
    return ("simide_bridge.py" in cmd) or ("simide_desktop.py" in cmd)


def _listening_pids(port: int):
    pids = []
    try:
        if sys.platform != "win32":
            out = subprocess.check_output(
                ["lsof", "-nP", f"-iTCP:{int(port)}", "-sTCP:LISTEN", "-t"], stderr=subprocess.DEVNULL, timeout=5
            ).decode("utf-8", errors="ignore")
            pids = [int(x.strip()) for x in out.splitlines() if x.strip().isdigit()]
        else:
            out = subprocess.check_output(["netstat", "-ano"], stderr=subprocess.DEVNULL, timeout=5).decode("utf-8", errors="ignore")
            for line in out.splitlines():
                parts = line.split()
                if len(parts) >= 5 and parts[1].endswith(f":{int(port)}") and "LISTEN" in line.upper() and parts[-1].isdigit():
                    pids.append(int(parts[-1]))
    except Exception:
        pass
    return sorted(set(pids))


def cleanup_stale_simide_ports(ports=(5055, 5050) + b05.SIMIDE_VIRTUAL_NODE_PORTS):
    """
    Stop an older SimIDE bridge that still holds a SimIDE port. Only PIDs whose command line
    contains simide_bridge.py or simide_desktop.py are terminated; any other program keeps running.
    """
    my_pid = os.getpid()
    killed_pids = set()
    for p in ports:
        if not is_tcp_port_in_use(p):
            continue
        for pid in _listening_pids(p):
            if pid in (0, my_pid) or pid in killed_pids:
                continue
            if not _is_simide_process(pid):
                print(f"ℹ️  [PORT-CLEANUP] Port {p} is held by a non-SimIDE process (PID {pid}) — left untouched.")
                continue
            print(f"🔄 [PORT-CLEANUP] Stopping older SimIDE process on port {p} (PID {pid})...")
            try:
                if sys.platform == "win32":
                    subprocess.run(["taskkill", "/PID", str(pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    os.kill(pid, signal.SIGTERM)
                killed_pids.add(pid)
            except OSError:
                pass
    if killed_pids:
        time.sleep(0.6)
        for pid in list(killed_pids):
            if not _is_simide_process(pid):
                continue
            try:
                if sys.platform == "win32":
                    subprocess.run(["taskkill", "/F", "/PID", str(pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    os.kill(pid, signal.SIGKILL)
            except OSError:
                pass
        time.sleep(0.2)


def launch_dashboard_terminal_window(base_d: str, dashboard_path: str, dport: int, console_log_path: str) -> bool:
    """Buka jendela Terminal macOS (Terminal.app) atau CMD Windows yang menampilkan live log Python Dashboard."""
    try:
        log_dir = os.path.dirname(console_log_path)
        os.makedirs(log_dir, exist_ok=True)
        dport = int(dport)
        if sys.platform == "darwin":
            import shlex
            helper_cmd = os.path.join(log_dir, "simide_dashboard_console.command")
            with open(helper_cmd, "w", encoding="utf-8") as f:
                f.write("#!/bin/bash\n")
                f.write(f'printf "\\033]0;SimIDE — Python Dashboard Server (Port {dport})\\007"\n')
                f.write("clear\n")
                f.write('echo "======================================================================"\n')
                f.write(f'echo "  SIMIDE — PYTHON DASHBOARD LIVE TERMINAL (PORT {dport})"\n')
                f.write(f"echo {shlex.quote('  File : ' + os.path.basename(dashboard_path))}\n")
                f.write(f'echo "  URL  : http://127.0.0.1:{dport}/"\n')
                f.write('echo "======================================================================"\n')
                f.write(f"tail -n +1 -f {shlex.quote(console_log_path)}\n")
            os.chmod(helper_cmd, 0o755)
            subprocess.run(["xattr", "-d", "com.apple.quarantine", helper_cmd], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            apple_script = [
                "on run argv",
                'tell application "Terminal"',
                "activate",
                'do script "bash " & quoted form of (item 1 of argv)',
                "end tell",
                "end run",
            ]
            osa_cmd = ["osascript"]
            for line in apple_script:
                osa_cmd += ["-e", line]
            res = subprocess.run(osa_cmd + [helper_cmd], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if res.returncode != 0:
                subprocess.Popen(["open", "-a", "Terminal", helper_cmd], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return True
        elif sys.platform == "win32":
            helper_bat = os.path.join(log_dir, "simide_dashboard_console.bat")
            log_name = os.path.basename(console_log_path)
            if not re.fullmatch(r"[A-Za-z0-9_.\-]+", log_name):
                log_name = "dashboard_console.log"
            with open(helper_bat, "w", encoding="utf-8") as f:
                f.write("@echo off\r\n")
                f.write(f"title SimIDE - Python Dashboard Server (Port {dport})\r\n")
                f.write("cls\r\n")
                # The log path reaches PowerShell through an environment variable, never inside the command text.
                f.write('set "SIMIDE_LOG_DIR=%~dp0"\r\n')
                f.write(f"set \"SIMIDE_LOG_NAME={log_name}\"\r\n")
                f.write('powershell -NoLogo -NoExit -Command "Get-Content -LiteralPath (Join-Path $env:SIMIDE_LOG_DIR $env:SIMIDE_LOG_NAME) -Wait"\r\n')
            os.startfile(helper_bat)  # noqa: SIM115 - ShellExecute, no shell string
            return True
    except Exception as e:
        print(f"[TERMINAL-LAUNCH] Info: {e}")
    return False


def is_tcp_port_in_use(port: int, host: str = "127.0.0.1") -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.4)
        return s.connect_ex((host, int(port))) == 0


# ============================================================================
#  SIMIDE ARDUINO CLI (.INO) COMPILER & DYNAMIC PINOUT EXTRACTOR
# ============================================================================
BOARD_MEMORY_LIMITS = {
    "wokwi-arduino-mega": {"mcu": "ATmega2560", "flash_max": 253952, "ram_max": 8192, "fqbn": "arduino:avr:mega"},
    "simide-arduino-mega": {"mcu": "ATmega2560", "flash_max": 253952, "ram_max": 8192, "fqbn": "arduino:avr:mega"},
    "wokwi-arduino-uno": {"mcu": "ATmega328P", "flash_max": 32256, "ram_max": 2048, "fqbn": "arduino:avr:uno"},
    "simide-arduino-uno": {"mcu": "ATmega328P", "flash_max": 32256, "ram_max": 2048, "fqbn": "arduino:avr:uno"},
    "wokwi-arduino-nano": {"mcu": "ATmega328P", "flash_max": 30720, "ram_max": 2048, "fqbn": "arduino:avr:nano"},
    "simide-arduino-nano": {"mcu": "ATmega328P", "flash_max": 30720, "ram_max": 2048, "fqbn": "arduino:avr:nano"},
    "simide-attiny85": {"mcu": "ATtiny85", "flash_max": 8192, "ram_max": 512, "fqbn": "ATTinyCore:avr:attinyx5:chip=85"},
    "wokwi-esp32-devkit-v1": {"mcu": "ESP32-WROOM-32", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32"},
    "simide-esp32-devkit-v1": {"mcu": "ESP32-WROOM-32", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32"},
    "board-esp32-devkit-c-v4": {"mcu": "ESP32-WROOM-32", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32"},
    "board-esp32-c3-devkitm-1": {"mcu": "ESP32-C3", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32c3"},
    "board-esp32-c3-rust-1": {"mcu": "ESP32-C3", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32c3"},
    "board-xiao-esp32-c3": {"mcu": "ESP32-C3", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:XIAO_ESP32C3"},
    "board-esp32-s3-devkitc-1": {"mcu": "ESP32-S3", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32s3"},
    "board-xiao-esp32-s3": {"mcu": "ESP32-S3", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:XIAO_ESP32S3"},
    "board-esp32-s2-devkitm-1": {"mcu": "ESP32-S2", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32s2"},
    "board-esp32-c6-devkitc-1": {"mcu": "ESP32-C6", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32c6"},
    "board-xiao-esp32-c6": {"mcu": "ESP32-C6", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:XIAO_ESP32C6"},
    "board-esp32-h2-devkitm-1": {"mcu": "ESP32-H2", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32h2"},
    "wokwi-pi-pico": {"mcu": "RP2040", "flash_max": 2097152, "ram_max": 262144, "fqbn": "rp2040:rp2040:rpipico"},
    "simide-pi-pico": {"mcu": "RP2040", "flash_max": 2097152, "ram_max": 262144, "fqbn": "rp2040:rp2040:rpipico"},
    # P124: every board in the SimIDE catalog maps to a real arduino-cli FQBN (flash/RAM are replaced by arduino-cli's report)
    "board-pi-pico-w": {"mcu": "RP2040", "flash_max": 2097152, "ram_max": 262144, "fqbn": "rp2040:rp2040:rpipicow"},
    "board-pi-pico-2": {"mcu": "RP2350", "flash_max": 4194304, "ram_max": 532480, "fqbn": "rp2040:rp2040:rpipico2"},
    "board-pi-pico-2w": {"mcu": "RP2350", "flash_max": 4194304, "ram_max": 532480, "fqbn": "rp2040:rp2040:rpipico2w"},
    "board-esp32-c5-devkitc-1": {"mcu": "ESP32-C5", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32c5"},
    "board-esp32-c61-devkitc-1": {"mcu": "ESP32-C61", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32c61"},
    "board-esp32-p4-preview": {"mcu": "ESP32-P4", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:esp32p4"},
    "board-franzininho-wifi": {"mcu": "ESP32-S2", "flash_max": 1310720, "ram_max": 327680, "fqbn": "esp32:esp32:franzininho_wifi_esp32s2"},
    "board-esp32-s31-function-coreboard-1": {"mcu": "ESP32-S31", "flash_max": 1310720, "ram_max": 327680, "fqbn": "",
        "unsupported": "ESP32-S31 not supported by the official Arduino core (esp32:esp32). Compile unavailable; simulation still runs."},
    "board-esp-mosaico": {"mcu": "ESP32-S31", "flash_max": 1310720, "ram_max": 327680, "fqbn": "",
        "unsupported": "ESP Mosaico uses ESP32-S31, not supported by the official Arduino core (esp32:esp32). Compile unavailable; simulation still runs."},
    "board-stm32-bluepill": {"mcu": "STM32F103C8", "flash_max": 65536, "ram_max": 20480, "fqbn": "STMicroelectronics:stm32:GenF1:pnum=BLUEPILL_F103C8"},
    "board-st-nucleo-c031c6": {"mcu": "STM32C031C6", "flash_max": 32768, "ram_max": 12288, "fqbn": "STMicroelectronics:stm32:Nucleo_64:pnum=NUCLEO_C031C6"},
    "board-st-nucleo-l031k6": {"mcu": "STM32L031K6", "flash_max": 32768, "ram_max": 8192, "fqbn": "STMicroelectronics:stm32:Nucleo_32:pnum=NUCLEO_L031K6"},
}

PIN_MACRO_TO_ROLE = dict(ACTIVE_CLUSTER_PROFILE["pin_macro_to_role"])

_COMPILE_CACHE = {}
_COMPILE_CACHE_MAX = 64


# P131: compile status lives in the PROJECT folder (<project>/.simide/compile_status.json) so it travels with the
# project. Key = sha256(board, file name, firmware code): any change to the file -> no match -> "not compiled".
# Start Simulation reuses a match; Verify (Firmware tab) and library / core changes force a real rebuild.
def _compile_cache_file() -> str:
    return os.path.join(b05.get_active_project_dir(), ".simide", "compile_status.json")


def _compile_cache_key(board_id: str, filename: str, code: str) -> str:
    h = hashlib.sha256()
    for part in (str(board_id or ""), str(filename or ""), str(code or "")):
        h.update(part.encode("utf-8", "replace"))
        h.update(b"\0")
    return h.hexdigest()


def _compile_cache_load() -> dict:
    try:
        with open(_compile_cache_file(), "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) and isinstance(data.get("entries"), dict) else {"entries": {}}
    except (OSError, ValueError):
        return {"entries": {}}


def _compile_cache_get(key: str):
    mem = (b05.get_active_project_dir(), key)
    if mem in _COMPILE_CACHE:
        return dict(_COMPILE_CACHE[mem])
    ent = _compile_cache_load()["entries"].get(key)
    if isinstance(ent, dict) and isinstance(ent.get("result"), dict):
        _COMPILE_CACHE[mem] = dict(ent["result"])
        return dict(ent["result"])
    return None


def _compile_cache_put(key: str, result: dict, seconds: float) -> None:
    _COMPILE_CACHE[(b05.get_active_project_dir(), key)] = dict(result)
    data = _compile_cache_load()
    ents = data["entries"]
    ents[key] = {"result": result, "seconds": round(float(seconds), 2), "at": time.time()}
    if len(ents) > _COMPILE_CACHE_MAX:
        for k in sorted(ents, key=lambda k: ents[k].get("at", 0))[: len(ents) - _COMPILE_CACHE_MAX]:
            ents.pop(k, None)
    try:
        os.makedirs(os.path.dirname(_compile_cache_file()), exist_ok=True)
        tmp = _compile_cache_file() + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        os.replace(tmp, _compile_cache_file())
    except (OSError, TypeError, ValueError):
        pass


def _compile_cache_clear() -> None:
    _COMPILE_CACHE.clear()
    try:
        os.remove(_compile_cache_file())
    except OSError:
        pass
_DETECTED_ARDUINO_CLI_PATH = None
