# SimIDE bridge part (P140): ESP32 GPIO matrix (SignalRouter), virtual cluster, per-node HTTP servers.
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import os
import csv
import datetime
import json
import re
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from bridge_parts import b05_project_files as b05
from bridge_parts import b10_offline_server_state_qa as b10
from bridge_parts import b20_boards_and_compiler as b20
from bridge_parts import b40_node_state_and_libraries as b40


# ==============================================================================
# ESP32 GPIO MATRIX (`SignalRouter`) 1:1 PYTHON MIRROR (Velxio Architecture)
# ==============================================================================
ESP32_SIGNAL_IDS = {
    "SIG_UART0_RXD": 14,
    "SIG_UART0_TXD": 14,
    "SIG_UART1_RXD": 17,
    "SIG_UART1_TXD": 17,
    "SIG_I2CEXT0_SCL": 29,
    "SIG_I2CEXT0_SDA": 30,
    "SIG_SPID_MOSI": 63,
    "SIG_SPIQ_MISO": 64,
    "SIG_SPICLK": 65,
    "SIG_SPICS0": 66,
    "SIG_LEDC_HS_CH0": 72,
    "SIG_LEDC_HS_CH1": 73,
    "SIG_LEDC_HS_CH2": 74,
    "SIG_LEDC_HS_CH3": 75,
    "SIG_LEDC_HS_CH4": 76,
    "SIG_LEDC_HS_CH5": 77,
    "SIG_LEDC_HS_CH6": 78,
    "SIG_LEDC_HS_CH7": 79,
    "SIG_LEDC_LS_CH0": 80,
    "SIG_LEDC_LS_CH1": 81,
    "SIG_LEDC_LS_CH2": 82,
    "SIG_LEDC_LS_CH3": 83,
    "SIG_LEDC_LS_CH4": 84,
    "SIG_LEDC_LS_CH5": 85,
    "SIG_LEDC_LS_CH6": 86,
    "SIG_LEDC_LS_CH7": 87,
    "SIG_RMT_OUT_CH0": 88,
    "SIG_RMT_OUT_CH1": 89,
    "SIG_RMT_OUT_CH2": 90,
    "SIG_RMT_OUT_CH3": 91,
    "SIG_GPIO_OUT_IDX": 256,
}


def ledc_signal_for_channel(channel: int) -> int:
    ch = max(0, min(15, int(channel)))
    return (72 + ch) if ch < 8 else (80 + (ch - 8))


class SignalRouter:
    """1:1 Python mirror of frontend SimIdeSignalRouter modeling ESP32 gpio_out_sel[40]."""
    def __init__(self, board_id: str = "esp_bridge", gpio_count: int = 40):
        self.board_id = board_id
        self.gpio_count = gpio_count
        self.gpio_out_sel = {}
        self.signal_to_pins = {}
        self.ledc_channels = {
            ch: {"channel": ch, "signal_id": ledc_signal_for_channel(ch), "duty_pct": 0.0}
            for ch in range(16)
        }
        self.reset_defaults()

    def reset_defaults(self):
        self.gpio_out_sel.clear()
        self.signal_to_pins.clear()
        self.update_routing("4", ESP32_SIGNAL_IDS["SIG_UART1_RXD"], "default")
        self.update_routing("3", ESP32_SIGNAL_IDS["SIG_UART1_TXD"], "default")
        self.update_routing("8", ESP32_SIGNAL_IDS["SIG_LEDC_HS_CH0"], "default")
        self.update_routing("2", ESP32_SIGNAL_IDS["SIG_LEDC_HS_CH1"], "default")

    def update_routing(self, gpio_pin, signal_id: int, source: str = "api"):
        pin = str(gpio_pin).strip().split(":")[-1]
        sig = int(signal_id)
        if pin in self.gpio_out_sel:
            prev_sig = self.gpio_out_sel[pin]["signal_id"]
            if prev_sig in self.signal_to_pins:
                self.signal_to_pins[prev_sig].discard(pin)
                if not self.signal_to_pins[prev_sig]:
                    del self.signal_to_pins[prev_sig]
        self.gpio_out_sel[pin] = {"pin": pin, "signal_id": sig, "source": source}
        self.signal_to_pins.setdefault(sig, set()).add(pin)

    def clear_routing(self, gpio_pin) -> bool:
        pin = str(gpio_pin).strip().split(":")[-1]
        if pin not in self.gpio_out_sel:
            return False
        prev_sig = self.gpio_out_sel.pop(pin)["signal_id"]
        if prev_sig in self.signal_to_pins:
            self.signal_to_pins[prev_sig].discard(pin)
            if not self.signal_to_pins[prev_sig]:
                del self.signal_to_pins[prev_sig]
        return True

    def pins_for_signal(self, signal_id: int):
        return sorted(self.signal_to_pins.get(int(signal_id), set()))

    def replace_snapshot(self, out_sel_list):
        routed = []
        cleared = []
        for idx, raw_sig in enumerate(out_sel_list or []):
            pin = str(idx)
            sig = int(raw_sig or 0)
            cur = self.gpio_out_sel.get(pin, {}).get("signal_id")
            if sig <= 0 or sig == ESP32_SIGNAL_IDS["SIG_GPIO_OUT_IDX"]:
                if cur is not None:
                    self.clear_routing(pin)
                    cleared.append(idx)
            elif cur != sig:
                self.update_routing(pin, sig, "qemu_snapshot")
                routed.append({"gpio": idx, "signal_id": sig})
        return {"routed": routed, "cleared": cleared}

    def update_ledc_duty(self, channel: int, duty_pct: float):
        ch = max(0, min(15, int(channel)))
        pct = max(0.0, min(100.0, float(duty_pct)))
        sig = ledc_signal_for_channel(ch)
        self.ledc_channels[ch] = {"channel": ch, "signal_id": sig, "duty_pct": pct}
        return {"channel": ch, "signal_id": sig, "duty_pct": pct, "pins": self.pins_for_signal(sig)}

    def to_dict(self):
        return {
            "board_id": self.board_id,
            "routes": list(self.gpio_out_sel.values()),
            "ledc_channels": list(self.ledc_channels.values()),
        }


class VirtualSmartFactoryCluster:
    _DEFAULT_DASHBOARD_URL = "http://127.0.0.1:5050"

    @property
    def dashboard_url(self) -> str:
        return getattr(self, "_dashboard_url", self._DEFAULT_DASHBOARD_URL)

    @dashboard_url.setter
    def dashboard_url(self, value):
        valid = b05.validate_dashboard_url(value)
        if valid:
            self._dashboard_url = valid
        else:
            print(f"⚠️  [SECURITY] Ignored dashboard_url {str(value)[:80]!r} (only http://127.0.0.1|localhost:<port>)")
            if not hasattr(self, "_dashboard_url"):
                self._dashboard_url = self._DEFAULT_DASHBOARD_URL

    def __init__(self, dashboard_url="http://127.0.0.1:5050", sd_dir=None, attached_to_existing=False):
        self._tree_lock = threading.RLock()
        self._dashboard_started_port = 0
        self.dashboard_url = str(dashboard_url or "").rstrip("/")
        self.attached_to_existing = attached_to_existing
        self.block_external_esp_posts = True  # Cegah ESP32 fisik menimpa state simulasi saat sedang uji cabut kabel
        self.lock = threading.Lock()
        self.start_time = time.time()
        self.sim_speed = 1.0          # Multiplier kecepatan waktu untuk test timer/failover
        self.physics_enabled = True   # Jika True, pompa ON otomatis menaikkan/menurunkan air
        self.auto_post_enabled = True # Jika True, kirim POST /api/data tiap 2.5 detik
        self.telegram_muted = True
        self.muted_telegram_logs = []
        self.dashboard_running = False
        self.loaded_dashboard_py = ""
        self.loaded_config_json = ""
        self.loaded_inos = {}

        self.sd_dir = sd_dir or os.path.join(b05.project_data_dir("logs_sim"), "virtual_sd_mega2")
        os.makedirs(self.sd_dir, exist_ok=True)

        self.serial_logs = {k: [] for k in b20.NODE_PORT_MAP}
        self.rfc2217_clients = {}
        self.signal_router = SignalRouter('esp_bridge', 40)

        # Load initial node states from external cluster profile (neutral empty cluster when absent — Paket A5)
        self.cluster_profile = b20.ACTIVE_CLUSTER_PROFILE
        now_ts = time.time()
        raw_nodes = self.cluster_profile.get("initial_nodes") or {}
        for node_key, node_tpl in raw_nodes.items():
            node_state = json.loads(json.dumps(node_tpl))
            for fk, fv in list(node_state.items()):
                if fv == "__NOW__":
                    node_state[fk] = now_ts
            setattr(self, node_key, node_state)

        if hasattr(self, "mega2") and isinstance(getattr(self, "mega2", None), dict):
            self._append_mega2_sd_log()
        self.load_or_init_project_tree()


    def reload_for_active_project(self, profile: dict):
        with self.lock:
            self.cluster_profile = profile or b20._empty_cluster_profile()
            self.sd_dir = os.path.join(b05.project_data_dir("logs_sim"), "virtual_sd_mega2")
            os.makedirs(self.sd_dir, exist_ok=True)
            self.serial_logs = {k: [] for k in b20.NODE_PORT_MAP}
            for old_k in ("mega1", "mega2", "dk1", "mega4", "mega5", "mega6", "ext_flow"):
                if hasattr(self, old_k):
                    delattr(self, old_k)
            now_ts = time.time()
            for node_key, node_tpl in (self.cluster_profile.get("initial_nodes") or {}).items():
                node_state = json.loads(json.dumps(node_tpl))
                for fk, fv in list(node_state.items()):
                    if fv == "__NOW__":
                        node_state[fk] = now_ts
                setattr(self, node_key, node_state)
            self.project_tree = {}
        self.load_or_init_project_tree()

    def get_projects_dir(self) -> str:
        pdir = b05.project_nodes_dir()
        os.makedirs(pdir, exist_ok=True)
        return pdir

    def get_tree_state_file(self) -> str:
        return os.path.join(self.get_projects_dir(), "workspace_tree.json")

    def load_or_init_project_tree(self) -> dict:
        """
        Read projects/workspace_tree.json (falls back to .bak on a JSON error). A missing file gets a
        neutral empty tree; an unreadable file is preserved (.corrupt-<ts>) and NEVER overwritten
        with defaults until the user changes the tree.
        """
        with self._tree_lock:
            tfile = self.get_tree_state_file()
            tree_data, src = b05._load_json_with_bak(tfile)
            if src == "bak":
                print(f"⚠️  [PROJECT-TREE] {tfile} is unreadable — loaded the last good copy (.bak).")
            if not isinstance(tree_data, dict) or "nodes" not in tree_data:
                file_exists = os.path.isfile(tfile)
                if file_exists and not getattr(self, "_tree_corrupt_preserved", False):
                    b05._preserve_corrupt_file(tfile)
                    self._tree_corrupt_preserved = True
                tree_data = {
                    "version": "3.0",
                    "sidebar_open": True,
                    "active_node_id": "",
                    "dashboard_py_name": os.path.basename(self.loaded_dashboard_py) if self.loaded_dashboard_py else "",
                    "config_json_name": os.path.basename(self.loaded_config_json) if self.loaded_config_json else "",
                    "nodes": [],
                }
                if not file_exists:
                    self.save_project_tree(tree_data)

            self.project_tree = tree_data
            self.sync_active_nodes_from_tree()
            return tree_data

    def save_project_tree(self, tree_data: dict = None):
        with self._tree_lock:
            if tree_data is not None:
                self.project_tree = tree_data
            if not hasattr(self, "project_tree") or not isinstance(self.project_tree, dict):
                return
            tfile = self.get_tree_state_file()
            try:
                b05._atomic_write_json(tfile, self.project_tree, keep_bak=True)
                self._tree_corrupt_preserved = False
            except OSError as e:
                print(f"⚠️  [PROJECT-TREE] Could not save {tfile}: {e}")
            self.sync_active_nodes_from_tree()

    def sync_active_nodes_from_tree(self):
        """Pastikan HANYA node yang memiliki firmware (.ino) atau rangkaian (diagram.json) di Project Tree yang berstatus ONLINE!"""
        with self.lock:
            for k in b20.NODE_PORT_MAP:
                n_obj = getattr(self, k, None)
                if isinstance(n_obj, dict):
                    n_obj["enabled"] = False

            tree = getattr(self, "project_tree", None) or {}
            active_keys = []
            for n in tree.get("nodes", []):
                has_data = bool((n.get("ino_file") or "").strip() or (n.get("diagram_file") or "").strip())
                tkey = n.get("target_key") or ""
                if has_data and tkey in b20.NODE_PORT_MAP:
                    n_obj = getattr(self, tkey, None)
                    if isinstance(n_obj, dict):
                        n_obj["enabled"] = True
                        if tkey not in active_keys:
                            active_keys.append(tkey)

            # Jika Dashboard Python sedang aktif, pastikan node yang tidak aktif langsung ditandai OFFLINE di Dashboard
            mod = getattr(self, "_active_dashboard_mod", None)
            if mod is not None and hasattr(mod, "nodes_data"):
                try:
                    for k in b20.NODE_PORT_MAP:
                        if k not in active_keys and k in mod.nodes_data:
                            mod.nodes_data[k]["connected"] = False
                            mod.nodes_data[k]["last_update"] = None
                except Exception:
                    pass

    def build_full_tree_response(self) -> dict:
        tree = self.load_or_init_project_tree()
        pdir = self.get_projects_dir()
        enriched_nodes = []
        for n in tree.get("nodes", []):
            n_copy = dict(n)
            folder = n.get("folder") or re.sub(r"[^a-zA-Z0-9_\-]", "_", n.get("name") or "node")
            ndir = b10._safe_node_dir(pdir, folder)
            os.makedirs(ndir, exist_ok=True)
            for slot_key, content_key in (
                ("ino_file", "ino_content"),
                ("companion_ino_file", "companion_ino_content"),
                ("diagram_file", "diagram_content"),
                ("pio_file", "pio_content"),
                ("toml_file", "toml_content"),
            ):
                fn = n.get(slot_key) or ""
                fpath = os.path.join(ndir, os.path.basename(fn)) if fn else ""
                if fn and os.path.isfile(fpath):
                    try:
                        with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                            n_copy[content_key] = f.read()
                    except OSError:
                        n_copy[content_key] = ""
                else:
                    n_copy[content_key] = ""
            # rev of diagram.json on disk: the client sends it back as base_rev when saving (Paket A1)
            try:
                _d = json.loads(n_copy.get("diagram_content") or "{}")
                n_copy["diagram_rev"] = int(_d.get("rev") or 0) if isinstance(_d, dict) else 0
            except (ValueError, TypeError):
                n_copy["diagram_rev"] = 0
            # Discover and load all .ino files (active & inactive, Main MCU & ESP32 Bridge) inside projects/<node_folder>/
            deleted_inos = set(n.get("deleted_ino_files") or [])
            if not n.get("companion_ino_file"):
                comp_defaults = (self.cluster_profile or {}).get("companion_ino_defaults") or {}
                default_comp = comp_defaults.get(n.get("id"))
                if default_comp and default_comp not in deleted_inos:
                    n["companion_ino_file"] = default_comp
                    n_copy["companion_ino_file"] = default_comp

            ino_map = {}
            # First include any saved ino_files metadata on the node
            for saved_item in (n.get("ino_files") or []):
                if isinstance(saved_item, dict) and saved_item.get("filename"):
                    sfn = os.path.basename(str(saved_item["filename"]))
                    if sfn and sfn not in deleted_inos:
                        ino_map[sfn] = dict(saved_item, filename=sfn)

            # Scan disk directory ndir for all *.ino files
            try:
                for entry_fn in sorted(os.listdir(ndir)):
                    if entry_fn.lower().endswith(".ino") and entry_fn not in deleted_inos:
                        ino_p = os.path.join(ndir, entry_fn)
                        if os.path.isfile(ino_p):
                            try:
                                with open(ino_p, "r", encoding="utf-8", errors="ignore") as inf:
                                    icontent = inf.read()
                            except OSError:
                                icontent = ""
                            role, bid, clbl = b40._classify_ino_role_and_board(entry_fn, icontent, n.get("board_id") or "simide-arduino-mega", b40._node_has_real_avr_main(ndir, n, entry_fn))
                            if n.get("main_ino_user"):  # P119: the user's 🎯 Main choice wins over the classifier
                                role = "mcu" if entry_fn == n.get("main_ino_user") else ("bridge" if b40._ino_target(entry_fn, icontent)[0] else role)
                            prev = ino_map.get(entry_fn, {})
                            ino_map[entry_fn] = {
                                "filename": entry_fn,
                                "role": role if n.get("main_ino_user") else (prev.get("role") or role),
                                "board_id": prev.get("board_id") or bid,
                                "chip_label": prev.get("chip_label") or clbl,
                                "content": icontent or prev.get("content") or "",
                            }
            except OSError:
                pass

            # Ensure active ino_file and companion_ino_file are in ino_map
            for slot_fn, slot_content, forced_role in (
                (n_copy.get("ino_file") or "", n_copy.get("ino_content") or "", "mcu"),
                (n_copy.get("companion_ino_file") or "", n_copy.get("companion_ino_content") or "", "bridge"),
            ):
                clean_sfn = os.path.basename(slot_fn) if slot_fn else ""
                if clean_sfn and clean_sfn not in deleted_inos:
                    role, bid, clbl = b40._classify_ino_role_and_board(clean_sfn, slot_content, n.get("board_id") or "simide-arduino-mega")
                    if forced_role == "bridge":
                        role = "bridge"
                    prev = ino_map.get(clean_sfn, {})
                    ino_map[clean_sfn] = {
                        "filename": clean_sfn,
                        "role": role,
                        "board_id": prev.get("board_id") or bid,
                        "chip_label": prev.get("chip_label") or clbl,
                        "content": slot_content or prev.get("content") or "",
                    }

            act_mcu_fn = os.path.basename(n_copy.get("ino_file") or "")
            act_brg_fn = os.path.basename(n_copy.get("companion_ino_file") or "")
            ino_files_list = []
            for fn_k, item_v in ino_map.items():
                is_act = (fn_k == act_mcu_fn) or (fn_k == act_brg_fn)
                item_v["active"] = bool(is_act)
                ino_files_list.append(item_v)
                if fn_k == act_mcu_fn and item_v.get("content") and not n_copy.get("ino_content"):
                    n_copy["ino_content"] = item_v["content"]
                if fn_k == act_brg_fn and item_v.get("content") and not n_copy.get("companion_ino_content"):
                    n_copy["companion_ino_content"] = item_v["content"]

            ino_files_list.sort(key=lambda x: (0 if x.get("active") else 1, 0 if x.get("role") == "mcu" else 1, x.get("filename", "")))
            n_copy["ino_files"] = ino_files_list
            n_copy["deleted_ino_files"] = list(deleted_inos)

            # Discover and load all child Sub-Assembly JSON files (sub_*.json) inside projects/<node_folder>/
            sub_files_content = {}
            sub_assemblies = list(n.get("sub_assemblies") or [])
            try:
                for entry_fn in sorted(os.listdir(ndir)):
                    if entry_fn.startswith("sub_") and entry_fn.endswith(".json"):
                        sf_path = os.path.join(ndir, entry_fn)
                        if os.path.isfile(sf_path):
                            with open(sf_path, "r", encoding="utf-8", errors="ignore") as sf:
                                sub_files_content[entry_fn] = sf.read()
                            if not any(sa.get("sub_file") == entry_fn for sa in sub_assemblies if isinstance(sa, dict)):
                                sub_assemblies.append({
                                    "id": entry_fn[:-5].replace("sub_", ""),
                                    "sub_file": entry_fn,
                                    "title": entry_fn
                                })
            except OSError:
                pass
            n_copy["sub_assemblies"] = sub_assemblies
            n_copy["sub_files_content"] = sub_files_content
            n_copy["online"] = bool((n.get("ino_file") or "").strip() or (n.get("diagram_file") or "").strip())
            enriched_nodes.append(n_copy)

        active_online_keys = [k for k in b20.NODE_PORT_MAP if getattr(self, k, {}).get("enabled", False)]
        response = {
            "status": "ok",
            "bridge_version": b20.BRIDGE_VERSION,
            "sidebar_open": bool(tree.get("sidebar_open", True)),
            "active_sidebar_tab": tree.get("active_sidebar_tab", "project"),
            "display_theme": tree.get("display_theme", "multicolor"),
            "sim_engine": tree.get("sim_engine", "behavioral_js"),
            "active_node_id": tree.get("active_node_id", (self.cluster_profile or {}).get("default_active_node_id", "")),
            "dashboard_running": self.dashboard_running,
            "dashboard_url": self.dashboard_url,
            "dashboard_py_name": tree.get("dashboard_py_name") or (os.path.basename(self.loaded_dashboard_py) if self.loaded_dashboard_py else ""),
            "config_json_name": tree.get("config_json_name") or (os.path.basename(self.loaded_config_json) if self.loaded_config_json else ""),
            "active_online_nodes": active_online_keys,
            "nodes": enriched_nodes,
        }
        if isinstance(tree.get("schematic_tree"), dict):
            response["schematic_tree"] = tree["schematic_tree"]
        if isinstance(tree.get("title_block"), dict):
            response["title_block"] = tree["title_block"]
        if isinstance(tree.get("title_block_template"), dict):
            response["title_block_template"] = tree["title_block_template"]
        if isinstance(tree.get("sheet_format"), dict):
            response["sheet_format"] = tree["sheet_format"]
        if tree.get("toc_mode") in ("system", "project"):  # Permintaan 76 (returned since P98: was saved but not sent back)
            response["toc_mode"] = tree["toc_mode"]
        if isinstance(tree.get("abbreviations"), list):  # Permintaan 98
            response["abbreviations"] = tree["abbreviations"]
        if isinstance(tree.get("cover"), dict):  # Permintaan 103
            response["cover"] = tree["cover"]
        return response

    def log_serial(self, node_key, direction, text):
        ts = datetime.datetime.now().strftime("%H:%M:%S.%f")[:-3]
        entry = {"ts": ts, "dir": direction, "text": str(text).strip()}
        with self.lock:
            buf = self.serial_logs.setdefault(node_key, [])
            buf.append(entry)
            if len(buf) > 80:
                del buf[:-80]

    def step_simulation(self, dt_real=1.0):
        with self.lock:
            dt = dt_real * self.sim_speed
            now_str = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            # --- 1. Node 1 ---
            m1 = getattr(self, "mega1", None)
            if not isinstance(m1, dict):
                return
            if m1["enabled"] and m1["execution_mode"] == "INTERNAL":
                m1["cnt"] += 1
                m1["timestamp"] = now_str
                m1["both_fail"] = 1 if (m1["error_sensor1"] and m1["error_sensor2"]) else 0
                if m1["both_fail"]:
                    m1["sensor_active"] = 0
                elif m1["error_sensor1"]:
                    m1["sensor_active"] = 2
                elif m1["error_sensor2"]:
                    m1["sensor_active"] = 1

                if not m1["fan_on"] and m1["box_temp"] >= m1["fan_threshold"]:
                    m1["fan_on"] = 1
                elif m1["fan_on"] and m1["box_temp"] < (m1["fan_threshold"] - 2.0):
                    m1["fan_on"] = 0

                self._update_esp32_fan_and_alarm(m1)

                if m1["mode"] == "AUTO":
                    if m1["both_fail"]:
                        m1["pump_sub"] = 0
                        m1["pump_tr_a"] = 0
                        m1["pump_tr_b"] = 0
                    else:
                        if not m1["error_flow_c"]:
                            if m1["gl"] <= m1["low_level"]:
                                m1["pump_sub"] = 1
                            elif m1["gl"] >= m1["high_level"]:
                                m1["pump_sub"] = 0
                        else:
                            m1["pump_sub"] = 0

                        toren_full = (m1["toren_kosong"] == 0)
                        primary_is_a = (m1["primary_pump"] == "A")
                        if not toren_full and m1["gl"] > m1["safe_level"] and not m1["relay_seri_open"]:
                            if primary_is_a:
                                if not m1["perm_a"] and not m1["error_flow_a"]:
                                    m1["pump_tr_a"] = 1
                                    m1["pump_tr_b"] = 0
                                elif not m1["perm_b"] and not m1["error_flow_b"]:
                                    m1["pump_tr_a"] = 0
                                    m1["pump_tr_b"] = 1
                            else:
                                if not m1["perm_b"] and not m1["error_flow_b"]:
                                    m1["pump_tr_b"] = 1
                                    m1["pump_tr_a"] = 0
                                elif not m1["perm_a"] and not m1["error_flow_a"]:
                                    m1["pump_tr_b"] = 0
                                    m1["pump_tr_a"] = 1
                        else:
                            m1["pump_tr_a"] = 0
                            m1["pump_tr_b"] = 0

                if m1["auto_flow_from_pump"]:
                    m1["flow_c"] = 1 if (m1["pump_sub"] and not m1["error_flow_c"]) else 0
                    m1["flow_a"] = 1 if ((m1["pump_tr_a"] or m1["relay_paralel_a_closed"]) and not m1["error_flow_a"] and not m1["perm_a"]) else 0
                    m1["flow_b"] = 1 if ((m1["pump_tr_b"] or m1["relay_paralel_b_closed"]) and not m1["error_flow_b"] and not m1["perm_b"]) else 0

                self._step_mega1_failover(m1, dt)

                errs = []
                if m1["error_sensor1"] and m1["error_sensor2"]:
                    errs.append("SENSOR1&2 ERR")
                elif m1["error_sensor1"]:
                    errs.append("SENSOR1 ERR")
                elif m1["error_sensor2"]:
                    errs.append("SENSOR2 ERR")
                if m1["error_flow_a"]:
                    errs.append("FLOW_A ERR")
                if m1["error_flow_b"]:
                    errs.append("FLOW_B ERR")
                if m1["error_flow_c"]:
                    errs.append("FLOW_C ERR")
                if m1["perm_a"]:
                    errs.append("TRANSFER_A PERMANENT FAIL")
                if m1["perm_b"]:
                    errs.append("TRANSFER_B PERMANENT FAIL")
                if m1["both_fail"]:
                    errs.append("BOTH SENSOR FAIL")
                if m1["flag_pump_collision"]:
                    errs.append("PUMP_COLLISION")
                if m1["flag_radar_stuck_off"]:
                    errs.append("RADAR_STUCK_OFF")
                if m1["flag_radar_stuck_on"]:
                    errs.append("RADAR_STUCK_ON")
                if m1["flag_pump_a_perm_fail"]:
                    errs.append("PUMP_A_PERMANENT_FAIL")
                if m1["flag_pump_b_perm_fail"]:
                    errs.append("PUMP_B_PERMANENT_FAIL")
                if m1["flag_both_pumps_fail"]:
                    errs.append("BOTH_PUMPS_FAIL")
                if m1["flow_switch_a_suspect"]:
                    errs.append("FLOW_SWITCH_A_SUSPECT")
                if m1["flow_switch_b_suspect"]:
                    errs.append("FLOW_SWITCH_B_SUSPECT")

                m1["error_messages"] = " ".join(errs)
                m1["error_active"] = 1 if errs else 0

                tx_ok = bool(m1.get("uart_tx_connected", True)) and bool(m1.get("uart_connected", True))
                if not tx_ok:
                    m1["mega_data_age_s"] = int(m1.get("mega_data_age_s", 1) + max(1, round(dt)))
                    m1["data_src"] = "HEARTBEAT"
                else:
                    m1["mega_data_age_s"] = 1
                    m1["data_src"] = "MEGA"

                if self.physics_enabled:
                    delta_gl = 0.0
                    if m1["flow_c"]:
                        delta_gl += 0.35 * dt
                    if m1["flow_a"] or m1["flow_b"]:
                        delta_gl -= 0.25 * dt
                    m1["gl"] = round(max(0.0, min(260.0, m1["gl"] + delta_gl)), 1)

            # --- 2. Node 2 ---
            m2 = getattr(self, "mega2", None)
            if not isinstance(m2, dict):
                return
            if m2["enabled"] and m2["execution_mode"] == "INTERNAL":
                m2["cnt"] += 1
                m2["mega_uptime"] = int(time.time() - self.start_time)
                m2["timestamp"] = now_str
                m2["both_fail"] = 1 if (m2["error_sensor1"] and m2["error_sensor2"]) else 0
                if m2["both_fail"]:
                    m2["sensor_active"] = 0
                elif m2["error_sensor1"]:
                    m2["sensor_active"] = 2
                elif m2["error_sensor2"]:
                    m2["sensor_active"] = 1

                if not m2["fan_on"] and m2["box_temp"] >= m2["fan_threshold"]:
                    m2["fan_on"] = 1
                elif m2["fan_on"] and m2["box_temp"] <= (m2["fan_threshold"] - 2.0):
                    m2["fan_on"] = 0

                self._update_esp32_fan_and_alarm(m2)

                if m2["mode"] == "AUTO":
                    if m2["both_fail"] or m2["gl"] <= m2["safe_level"] or not m2["pressure_switch"]:
                        m2["pump_tr_lab_a"] = 0
                        m2["pump_tr_lab_b"] = 0
                    else:
                        if m2["primary_pump"] == "A":
                            if not m2["perm_tr_lab_a"] and not m2["error_flow_tr_lab_a"]:
                                m2["pump_tr_lab_a"] = 1
                                m2["pump_tr_lab_b"] = 0
                            elif not m2["perm_tr_lab_b"] and not m2["error_flow_tr_lab_b"]:
                                m2["pump_tr_lab_a"] = 0
                                m2["pump_tr_lab_b"] = 1
                        else:
                            if not m2["perm_tr_lab_b"] and not m2["error_flow_tr_lab_b"]:
                                m2["pump_tr_lab_b"] = 1
                                m2["pump_tr_lab_a"] = 0
                            elif not m2["perm_tr_lab_a"] and not m2["error_flow_tr_lab_a"]:
                                m2["pump_tr_lab_b"] = 0
                                m2["pump_tr_lab_a"] = 1

                if m2["auto_flow_from_pump"]:
                    m2["flow_tr_lab_a"] = 1 if (m2["pump_tr_lab_a"] and not m2["error_flow_tr_lab_a"] and not m2["perm_tr_lab_a"]) else 0
                    m2["flow_tr_lab_b"] = 1 if (m2["pump_tr_lab_b"] and not m2["error_flow_tr_lab_b"] and not m2["perm_tr_lab_b"]) else 0

                if self.physics_enabled:
                    delta_t5 = 0.0
                    if m1["flow_a"] or m1["flow_b"]:
                        delta_t5 += 0.30 * dt
                    if m2["flow_tr_lab_a"] or m2["flow_tr_lab_b"]:
                        delta_t5 -= 0.22 * dt
                    m2["gl"] = round(max(0.0, min(200.0, m2["gl"] + delta_t5)), 1)

                m2["water_level_cm"] = int(round(m2["gl"]))
                m2["water_level_pct"] = int(max(0, min(100, round((m2["gl"] / 200.0) * 100.0))))

                errs2 = []
                if m2["error_sensor1"] and m2["error_sensor2"]:
                    errs2.append("SENSOR1&2 ERR")
                elif m2["error_sensor1"]:
                    errs2.append("SENSOR1 ERR")
                elif m2["error_sensor2"]:
                    errs2.append("SENSOR2 ERR")
                if m2["perm_tr_lab_a"]:
                    errs2.append("TR_LAB_A PERMANENT FAIL")
                if m2["perm_tr_lab_b"]:
                    errs2.append("TR_LAB_B PERMANENT FAIL")
                if m2["both_fail"]:
                    errs2.append("BOTH SENSOR FAIL")
                if not m2["both_fail"] and m2["gl"] >= m2["high_level"]:
                    errs2.append("OVERFILL")
                if not m2["both_fail"] and m2["gl"] <= m2["safe_level"]:
                    errs2.append("LEVEL KRITIS")

                m2["error_messages"] = " ".join(errs2)
                m2["error_active"] = 1 if errs2 else 0

            for node in [getattr(self, k, None) for k in ('dk1', 'mega4', 'mega5', 'mega6', 'ext_flow') if isinstance(getattr(self, k, None), dict)]:
                if node.get("enabled"):
                    self._update_esp32_fan_and_alarm(node)

            if self.mega4.get("enabled"):
                self.mega4["gl2_critical"] = 1 if self.mega4.get("gl2", 78.0) < 50.0 else 0
                self.mega4["safety_lockout"] = 1 if self.mega4.get("gl", 82.0) <= self.mega4.get("level_safety", 40.0) else 0
            if self.mega5.get("enabled"):
                self.mega5["safety_lockout"] = 1 if self.mega5.get("gl", 94.0) <= self.mega5.get("level_safety", 40.0) else 0
            if self.mega6.get("enabled"):
                self.mega6["safety_lockout"] = 1 if self.mega6.get("gl", 98.0) <= self.mega6.get("level_safety", 40.0) else 0

    def _update_esp32_fan_and_alarm(self, node):
        if not node.get("esp32_temp_ok", 1):
            return
        mode = node.get("esp32_fan_mode", "AUTO")
        temp = float(node.get("esp32_temp", 45.0))
        fan_th = float(node.get("esp32_fan_threshold", 55.0))
        alm_th = float(node.get("esp32_temp_alarm_th", 60.0))

        if mode == "ON":
            node["esp32_fan_on"] = 1
        elif mode == "OFF":
            node["esp32_fan_on"] = 0
        else:
            if not node["esp32_fan_on"] and temp >= fan_th:
                node["esp32_fan_on"] = 1
            elif node["esp32_fan_on"] and temp < (fan_th - 3.0):
                node["esp32_fan_on"] = 0

        if not node.get("esp32_temp_alarm") and temp >= alm_th:
            node["esp32_temp_alarm"] = 1
            node["esp32_temp_alarm_ack"] = 0
        elif node.get("esp32_temp_alarm") and temp < (alm_th - 2.0):
            node["esp32_temp_alarm"] = 0
            node["esp32_temp_alarm_ack"] = 0

    def _step_mega1_failover(self, m1, dt):
        now = time.time()
        rx_ok = (
            bool(m1.get("uart_rx_connected", True))
            and bool(m1.get("uart_tx_connected", True))
            and bool(m1.get("uart_connected", True))
            and not bool(m1.get("manual_toren_invalid", False))
        )
        if not rx_ok:
            m1["toren_lt5_valid"] = 0
            m1["toren_lt5_last_rx"] = 0.0
        else:
            if self.mega2.get("enabled", True) or self.dk1.get("enabled", True):
                m1["toren_lt5_last_rx"] = now
                m1["toren_lt5_level"] = float(self.mega2.get("gl", m1.get("toren_lt5_level", 152.0)))
            age = (now - m1["toren_lt5_last_rx"]) * self.sim_speed
            m1["toren_lt5_valid"] = 1 if age < 30.0 else 0

        if m1["flow_a"] and m1["flow_b"]:
            m1["override_state"] = "EMERGENCY"
            m1["override_reason"] = "Flow A & B aktif bareng"
            m1["relay_seri_open"] = 0
            m1["relay_paralel_a_closed"] = 0
            m1["relay_paralel_b_closed"] = 0
            m1["flag_pump_collision"] = True
            return

        if not m1["toren_lt5_valid"]:
            if m1["override_state"] not in ("EMERGENCY", "FAIL_ALARM"):
                m1["override_state"] = "FAIL_PASS"
                m1["override_reason"] = "Data Toren Lt.5 timeout"
                m1["relay_seri_open"] = 0
                m1["relay_paralel_a_closed"] = 0
                m1["relay_paralel_b_closed"] = 0
            return
        elif m1["override_state"] == "FAIL_PASS":
            m1["override_state"] = "NORMAL"
            m1["override_reason"] = "Data kembali valid"

        t_lvl = float(m1["toren_lt5_level"])
        t_low = float(m1["toren_lt5_low"])
        t_high = float(m1["toren_lt5_high"])

        if m1["override_state"] == "NORMAL":
            if t_lvl < t_low and not m1["flow_a"] and not m1["flow_b"]:
                m1["radar_stuck_off_elapsed_s"] += dt
                if m1["radar_stuck_off_elapsed_s"] >= 100.0:
                    m1["flag_radar_stuck_off"] = True
                    m1["override_state"] = "A_RUN" if not m1["perm_a"] else "B_RUN"
                    m1["override_reason"] = "Radar macet OFF -> Backup Aktif"
                    m1["relay_seri_open"] = 1
                    if not m1["perm_a"]:
                        m1["relay_paralel_a_closed"] = 1
                        m1["active_pump"] = "A"
                    elif not m1["perm_b"]:
                        m1["relay_paralel_b_closed"] = 1
                        m1["active_pump"] = "B"
                    else:
                        m1["override_state"] = "FAIL_ALARM"
                        m1["flag_both_pumps_fail"] = True
                    m1["radar_stuck_off_elapsed_s"] = 0.0
            else:
                m1["radar_stuck_off_elapsed_s"] = 0.0

            if t_lvl >= t_high and (m1["flow_a"] or m1["flow_b"]):
                m1["radar_stuck_on_elapsed_s"] += dt
                if m1["radar_stuck_on_elapsed_s"] >= 60.0:
                    m1["flag_radar_stuck_on"] = True
                    m1["override_state"] = "FORCE_OFF"
                    m1["override_reason"] = "Radar macet ON - radar diputus"
                    m1["relay_seri_open"] = 1
                    m1["relay_paralel_a_closed"] = 0
                    m1["relay_paralel_b_closed"] = 0
                    m1["pump_tr_a"] = 0
                    m1["pump_tr_b"] = 0
                    m1["radar_stuck_on_elapsed_s"] = 0.0
            else:
                m1["radar_stuck_on_elapsed_s"] = 0.0

        elif m1["override_state"] in ("TRY_A", "A_RUN", "TRY_B", "B_RUN"):
            if t_lvl >= t_high:
                m1["relay_paralel_a_closed"] = 0
                m1["relay_paralel_b_closed"] = 0
                m1["relay_seri_open"] = 0
                m1["active_pump"] = "NONE"
                m1["override_state"] = "NORMAL"
                m1["override_reason"] = "Toren penuh - backup selesai"  # simide-allow-id
            elif m1["override_state"] in ("TRY_A", "A_RUN") and m1["perm_a"]:
                m1["flag_pump_a_perm_fail"] = True
                m1["relay_paralel_a_closed"] = 0
                if not m1["perm_b"]:
                    m1["relay_paralel_b_closed"] = 1
                    m1["active_pump"] = "B"
                    m1["override_state"] = "B_RUN"
                    m1["override_reason"] = "A gagal -> pindah ke B"  # simide-allow-id
                else:
                    m1["flag_pump_b_perm_fail"] = True
                    m1["flag_both_pumps_fail"] = True
                    m1["relay_seri_open"] = 0
                    m1["active_pump"] = "NONE"
                    m1["override_state"] = "FAIL_ALARM"
                    m1["override_reason"] = "Kedua pompa gagal"  # simide-allow-id

        elif m1["override_state"] == "FORCE_OFF":
            if t_lvl < t_low:
                m1["relay_seri_open"] = 0
                m1["override_state"] = "NORMAL"
                m1["override_reason"] = "Toren turun - kembali ke normal"

    def handle_node_command(self, node_key, payload):
        cmd = str(payload.get("command", "")).strip()
        field = payload.get("field")
        val = payload.get("value")
        self.log_serial(node_key, "RX_CMD", f"{cmd} {f'({field}={val})' if field else ''}")

        if node_key in ("mega1", "mega2"):
            node_obj = getattr(self, node_key)
            if node_obj.get("execution_mode") == "RFC2217" and node_key in self.rfc2217_clients:
                try:
                    self.rfc2217_clients[node_key].sendall((cmd + "\n").encode("utf-8"))
                except OSError:
                    pass

        with self.lock:
            node = getattr(self, node_key, None)
            if not node:
                return 404, {"status": "error", "message": "unknown node"}

            if cmd.startswith("ESP32_FAN:"):
                mode = cmd.split(":", 1)[1].upper()
                node["esp32_fan_mode"] = mode
                self._update_esp32_fan_and_alarm(node)
                return 200, {"status": "success", "mode": mode}

            if cmd.startswith("ESP32_SET_TEMP:"):
                v = float(cmd.split(":", 1)[1])
                node["esp32_fan_threshold"] = v
                self._update_esp32_fan_and_alarm(node)
                return 200, {"status": "success"}

            if cmd.startswith("ESP32_SET_ALARM_TEMP:"):
                v = float(cmd.split(":", 1)[1])
                node["esp32_temp_alarm_th"] = v
                self._update_esp32_fan_and_alarm(node)
                return 200, {"status": "success"}

            if cmd == "ESP32_ACK_OVERHEAT":
                node["esp32_temp_alarm_ack"] = 1
                return 200, {"status": "success"}

            if cmd == "BUZZER_ON":
                node["buzzer_enabled"] = 1
                return 200, {"status": "success"}
            if cmd == "BUZZER_OFF":
                node["buzzer_enabled"] = 0
                return 200, {"status": "success"}
            if cmd in ("PRIMARY_A", "PRIMARY_B"):
                node["primary_pump"] = cmd.split("_")[1]
                return 200, {"status": "success"}
            if cmd.startswith("PRIMARY_AB_"):
                node["primary_ab"] = cmd.split("_")[-1]
                return 200, {"status": "success"}
            if cmd.startswith("PRIMARY_CD_"):
                node["primary_cd"] = cmd.split("_")[-1]
                return 200, {"status": "success"}

            if cmd in ("RESET_ERROR", "HARD_RESET", "RESET_FAILOVER"):
                for k in list(node.keys()):
                    if k.startswith("error_") or k.startswith("perm_") or k.startswith("retry_") or k.startswith("flag_"):
                        if isinstance(node[k], bool):
                            node[k] = False
                        elif isinstance(node[k], (int, float)):
                            node[k] = 0
                node["error_messages"] = ""
                node["both_fail"] = 0
                if node_key == "mega1":
                    node["override_state"] = "NORMAL"
                    node["override_reason"] = "reset"
                    node["relay_seri_open"] = 0
                    node["relay_paralel_a_closed"] = 0
                    node["relay_paralel_b_closed"] = 0
                    node["active_pump"] = "NONE"
                if cmd == "HARD_RESET":
                    node["boot_count"] = node.get("boot_count", 1) + 1
                    node["restart_why"] = "HARD_RESET_DASHBOARD"
                return 200, {"status": "success"}

            if cmd == "RESET_CUTOFF_SOFT":
                self.ext_flow["cutoff_soft_active"] = 0
                self.mega4["ext_lockout_active"] = 0
                return 200, {"status": "success", "ext_reset_ok": True}
            if cmd == "RESET_CUTOFF_RO":
                self.ext_flow["cutoff_ro_active"] = 0
                return 200, {"status": "success", "ext_reset_ok": True}

            if cmd.startswith("TOREN_LT5:") and node_key == "mega1":
                rx_ok = (
                    bool(node.get("uart_rx_connected", True))
                    and bool(node.get("uart_tx_connected", True))
                    and bool(node.get("uart_connected", True))
                    and not bool(node.get("manual_toren_invalid", False))
                )
                if not rx_ok:
                    # Kabel UART Pin 16/17 antara ESP32-C3 dan Mega 1 terputus!
                    node["toren_lt5_valid"] = 0
                    node["toren_lt5_last_rx"] = 0.0
                    return 200, {"status": "success", "uart_dropped": True}
                v = float(cmd.split(":", 1)[1])
                node["toren_lt5_level"] = v
                node["toren_lt5_valid"] = 1
                node["toren_lt5_last_rx"] = time.time()
                return 200, {"status": "success"}

            prefix_map = {
                "SETHIGH:": "high_level",
                "SETLOW:": "low_level",
                "SETSAFE:": "safe_level",
                "SETFAN:": "fan_threshold",
                "SET_TOREN_LOW:": "toren_lt5_low",
                "SET_TOREN_HIGH:": "toren_lt5_high",
            }
            for pfx, target_key in prefix_map.items():
                if cmd.startswith(pfx):
                    node[target_key] = float(cmd.split(":", 1)[1])
                    return 200, {"status": "success"}

            if cmd == "SET_THRESHOLD" and field is not None and val is not None:
                fval = float(val)
                node[field] = fval
                if field == "high_level":
                    node["level_high"] = fval
                elif field == "low_level":
                    node["level_low"] = fval
                return 200, {"status": "success"}

            if cmd == "MODE_AUTO":
                node["mode"] = "AUTO"
                return 200, {"status": "success"}
            if cmd == "MODE_MAN":
                node["mode"] = "MANUAL"
                return 200, {"status": "success"}

            return 200, {"status": "success", "note": f"forwarded {cmd}"}

    def _append_mega2_sd_log(self):
        today = datetime.datetime.now().strftime("%Y-%m-%d")
        fname = os.path.join(self.sd_dir, f"LOG_{today}.CSV")
        file_exists = os.path.isfile(fname)
        m2 = getattr(self, "mega2", None)
        if not isinstance(m2, dict):
            return fname
        with open(fname, "a", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            if not file_exists:
                w.writerow([
                    "Timestamp", "GL_cm", "GroundLevel", "SensorActive",
                    "FlowTrLabA", "FlowTrLabB", "PumpTrLabA", "PumpTrLabB",
                    "Mode", "ErrSensor1", "ErrSensor2", "RetryTrLabA", "RetryTrLabB",
                    "PermTrLabA", "PermTrLabB", "BothFail", "StateTrLabA", "StateTrLabB",
                    "ErrorActive", "ErrorMsg", "BoxTemp", "FanOn",
                    "WifiStatus", "WifiDiscReason", "WifiDiscReasonStr",
                    "WifiDownDurationS", "WifiDiscCountToday", "WifiDiscCountWeek",
                    "WifiDiscCountTotal", "WifiDownTotalS", "WifiRssiMin", "WifiRssiAvg", "WifiEventSeq"
                ])
            w.writerow([
                datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                m2["gl"], m2["ground_level"], m2["sensor_active"],
                m2["flow_tr_lab_a"], m2["flow_tr_lab_b"], m2["pump_tr_lab_a"], m2["pump_tr_lab_b"],
                m2["mode"], m2["error_sensor1"], m2["error_sensor2"], m2["retry_tr_lab_a"], m2["retry_tr_lab_b"],
                m2["perm_tr_lab_a"], m2["perm_tr_lab_b"], m2["both_fail"], m2["state_tr_lab_a"], m2["state_tr_lab_b"],
                m2["error_active"], m2["error_messages"], m2["box_temp"], m2["fan_on"],
                "UP", 0, "UNKNOWN", 0, m2["wifi_disc_count_today"], m2["wifi_disc_count_week"],
                m2["wifi_disc_count_total"], m2["wifi_down_total_s"], m2["wifi_rssi_min"], m2["wifi_rssi_avg"], 1
            ])
        return fname

    def get_node_sd_csv(self, node_key, date_str=None):
        if not date_str or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(date_str)):
            date_str = datetime.datetime.now().strftime("%Y-%m-%d")
        fname = self._append_mega2_sd_log()
        target = os.path.join(self.sd_dir, f"LOG_{date_str}.CSV")
        if os.path.isfile(target):
            with open(target, "r", encoding="utf-8") as f:
                return f.read()
        with open(fname, "r", encoding="utf-8") as f:
            return f.read()

    def push_all_nodes_to_dashboard(self):
        if not self.auto_post_enabled:
            return
        for node_key in b20.NODE_PORT_MAP:
            node = getattr(self, node_key, None)
            if not node or not node.get("enabled", False):
                continue
            with self.lock:
                payload = dict(node)
                payload["_from_wokwi_sim"] = True
                if "wifi_events" in payload and payload["wifi_events"]:
                    node["wifi_events"] = []
            try:
                resp = b10.requests.post(f"{self.dashboard_url}/api/data", json=payload, timeout=2.0)
                if resp.status_code == 200:
                    self.log_serial(node_key, "TX_HTTP", f"POST {self.dashboard_url}/api/data -> 200 OK (gl={payload.get('gl', payload.get('water_level_cm', '-'))})")
            except b10.requests.RequestException as e:
                self.log_serial(node_key, "ERR_HTTP", f"POST {self.dashboard_url}/api/data failed: {e}")

        _m2 = getattr(self, "mega2", None)
        if isinstance(_m2, dict) and _m2.get("enabled"):
            try:
                r = b10.requests.get(f"{self.dashboard_url}/api/ground_level", timeout=2.0)
                if r.status_code == 200:
                    gl_val = r.json().get("gl", -1)
                    with self.lock:
                        _m2["ground_level"] = float(gl_val)
            except b10.requests.RequestException:
                pass

    def connect_rfc2217(self, node_key, host="127.0.0.1", port=4001):
        if node_key not in ("mega1", "mega2"):
            return False, "Only mega1 and mega2 use the Dual-MCU UART Bridge architecture."
        node = getattr(self, node_key)
        node["rfc2217_host"] = host
        node["rfc2217_port"] = int(port)

        def _reader():
            while node.get("execution_mode") == "RFC2217":
                try:
                    s = socket.create_connection((host, int(port)), timeout=3.0)
                    s.settimeout(1.0)
                    self.rfc2217_clients[node_key] = s
                    node["rfc2217_connected"] = True
                    self.log_serial(node_key, "RFC2217", f"Connected to Wokwi TCP {host}:{port}")
                    buf = ""
                    while node.get("execution_mode") == "RFC2217":
                        try:
                            chunk = s.recv(1024)
                            if not chunk:
                                break
                            clean_bytes = bytes(b for b in chunk if 32 <= b <= 126 or b in (10, 13))
                            buf += clean_bytes.decode("utf-8", errors="ignore")
                            while "\n" in buf:
                                line, buf = buf.split("\n", 1)
                                line = line.strip()
                                if line.startswith("{") and line.endswith("}"):
                                    try:
                                        parsed = json.loads(line)
                                        with self.lock:
                                            node.update(parsed)
                                            node["location"] = b20.NODE_PORT_MAP[node_key]["location"]
                                        self.log_serial(node_key, "RX_UART", line[:120] + "...")
                                    except json.JSONDecodeError:
                                        pass
                        except socket.timeout:
                            continue
                except OSError as e:
                    node["rfc2217_connected"] = False
                    self.log_serial(node_key, "RFC2217", f"Waiting for Wokwi TCP {host}:{port} ({e})...")
                    time.sleep(3.0)
            node["rfc2217_connected"] = False

        node["execution_mode"] = "RFC2217"
        threading.Thread(target=_reader, daemon=True).start()
        return True, f"RFC2217 mode enabled for {node_key} on {host}:{port}"


# ============================================================================
#  HTTP SERVER PER VIRTUAL ESP32 NODE (Port 18081..18087)
# ============================================================================
def start_virtual_esp_http_server(cluster: VirtualSmartFactoryCluster, node_key: str, port: int):
    class EspNodeHandler(BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):
            pass

        def _send_json(self, code, obj):
            body = json.dumps(obj).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def _host_ok(self) -> bool:
            # DNS-rebinding guard: loopback Host only (the virtual node ports are never exposed to the LAN)
            if not b05._simide_dashboard_request_allowed(self.headers.get("Host"), self.headers.get("Origin")):
                self._send_json(403, {"status": "error", "message": "forbidden host/origin"})
                return False
            return True

        def do_GET(self):
            if not self._host_ok():
                return
            parsed = urlparse(self.path)
            if parsed.path == "/download-log":
                qs = parse_qs(parsed.query)
                date_str = qs.get("date", [None])[0]
                csv_data = cluster.get_node_sd_csv(node_key, date_str).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/csv")
                self.send_header("Content-Length", str(len(csv_data)))
                self.end_headers()
                self.wfile.write(csv_data)
                return
            if parsed.path in ("/diag", "/status"):
                node = getattr(cluster, node_key, {})
                self._send_json(200, {"status": "success", "node": node_key, "state": node})
                return
            self._send_json(404, {"status": "error", "message": "not found"})

        def do_POST(self):
            if not self._host_ok():
                return
            if urlparse(self.path).path == "/command":
                length = b05._as_int(self.headers.get("Content-Length"), -1)
                if length < 0:
                    self._send_json(400, {"status": "error", "message": "Missing or invalid Content-Length"})
                    return
                if length > b05.SIMIDE_MAX_BODY_BYTES:
                    self._send_json(413, {"status": "error", "message": "Request body too large"})
                    return
                raw = self.rfile.read(length).decode("utf-8", errors="ignore")
                try:
                    data = json.loads(raw) if raw else {}
                except json.JSONDecodeError:
                    data = {}
                if not isinstance(data, dict):
                    data = {}
                try:
                    code, resp = cluster.handle_node_command(node_key, data)
                except Exception as exc:
                    code, resp = 500, {"status": "error", "message": f"{type(exc).__name__}: {exc}"}
                self._send_json(code, resp)
                return
            self._send_json(404, {"status": "error"})

    srv = ThreadingHTTPServer(("127.0.0.1", port), EspNodeHandler)
    srv.daemon_threads = True
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv
