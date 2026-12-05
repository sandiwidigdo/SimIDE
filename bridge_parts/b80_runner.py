# SimIDE bridge part (P144 MOD-7): main runner (project search dirs, workspace links, dashboard HTML discovery,
# run_bridge_server, main) moved out of simide_bridge.py. Real module: other parts use these as b80.<name>.
import argparse
import sys, os
import re
import threading
import time
import webbrowser
from bridge_parts import b00_core as b00
from bridge_parts import b05_project_files as b05
from bridge_parts import b10_offline_server_state_qa as b10
from bridge_parts import b20_boards_and_compiler as b20
from bridge_parts import b30_host_firmware_twin as b30
from bridge_parts import b50_gpio_matrix_and_cluster as b50
from bridge_parts import b60_control_api as b60
from bridge_parts import b70_flask_shim_and_dashboard_hook as b70

def _get_all_project_search_dirs(addon_dir: str):
    """SimIDE's own folders only — no project-specific or drive-wide search roots."""
    dirs = [
        b10._server_ws_dir(),
        os.path.join(addon_dir, "workspace_loaded"),
        addon_dir,
    ]
    out = []
    for d in dirs:
        if d and os.path.isdir(d) and d not in out:
            out.append(d)
    return out


def _resolve_dashboard_script(user_arg: str, addon_dir: str) -> str:
    """Resolve an EXPLICIT --dashboard argument (path, or a file name inside SimIDE's folders). No defaults."""
    if not user_arg:
        return ""
    if os.path.isfile(user_arg):
        return os.path.abspath(user_arg)
    basename = os.path.basename(user_arg)
    for candidate_dir in _get_all_project_search_dirs(addon_dir):
        cand = os.path.join(candidate_dir, basename)
        if os.path.isfile(cand):
            return os.path.abspath(cand)
    return ""

def resolve_workspace_file_link(requested_path: str, script_dir: str, ws_dir: str, custom_folder: str = "") -> str:
    """
    Universal Link & Match resolver for SimIDE Server Workspace.
    Finds a file requested by Python code (HTML template, static CSS/JS, JSON config, CSV, etc.)
    across script_dir, ws_dir, custom_folder (e.g. template_folder='views') and any uploaded
    subfolder inside ws_dir (by relative path suffix or basename).
    The search NEVER leaves server_workspace/: script_dir and custom_folder count only when they
    are inside it, and every candidate goes through safe_join.
    """
    if not requested_path or not ws_dir:
        return ""
    req_clean = str(requested_path).replace("\\", "/").strip().lstrip("/")
    if not req_clean or "\x00" in req_clean or ".." in req_clean.split("/"):
        return ""
    ws_real = os.path.realpath(ws_dir)
    cf = str(custom_folder or "").strip()

    roots = []
    for root_c in (script_dir, ws_real):
        if root_c and b05._path_is_within(root_c, ws_real):
            rr = os.path.realpath(root_c)
            if rr not in roots:
                roots.append(rr)

    # 1. Exact candidate paths relative to script_dir and ws_dir (+ declared template/static folder)
    candidates = []
    if cf and os.path.isabs(cf):
        if b05._path_is_within(cf, ws_real):
            candidates.append(b05.safe_join(cf, req_clean))
        cf = ""
    cf = cf.replace("\\", "/").strip("/")
    for root_c in roots:
        if cf:
            candidates.append(b05.safe_join(root_c, f"{cf}/{req_clean}"))
        candidates.append(b05.safe_join(root_c, req_clean))
        candidates.append(b05.safe_join(root_c, f"templates/{req_clean}"))
        candidates.append(b05.safe_join(root_c, f"static/{req_clean}"))
    for cp in candidates:
        if cp and os.path.isfile(cp) and b05._path_is_within(cp, ws_real):
            return cp

    # 2. Recursive suffix match & basename match across the uploaded ws_dir tree
    req_lower = req_clean.lower()
    req_base_lower = os.path.basename(req_clean).lower()
    suffix_match = ""
    base_match = ""
    if os.path.isdir(ws_real):
        for r_root, r_dirs, r_files in os.walk(ws_real):
            r_dirs[:] = sorted(d for d in r_dirs if not d.startswith(".") and d not in ("__pycache__", "logs", "logs_archive"))
            for fn in sorted(r_files):
                if fn.startswith("."):
                    continue
                full_f = os.path.join(r_root, fn)
                if not b05._path_is_within(full_f, ws_real):
                    continue
                rel_f = os.path.relpath(full_f, ws_real).replace("\\", "/").lower()
                if rel_f == req_lower or rel_f.endswith("/" + req_lower):
                    if not suffix_match:
                        suffix_match = os.path.realpath(full_f)
                elif fn.lower() == req_base_lower:
                    if not base_match:
                        base_match = os.path.realpath(full_f)
    return suffix_match or base_match or ""


def discover_and_generate_html_for_py(py_path: str, ws_dir: str, base_d: str, py_content_override: str = None) -> dict:
    """
    Universal Link & Match Scanner for any Python (.py) dashboard/server file.
    - Detects custom Flask(template_folder=..., static_folder=...)
    - Detects routes using render_template, render_template_string, send_from_directory,
      send_file, open('...html'), Path('...html').read_text(), or custom helper functions.
    - NEVER overwrites an existing file: templates already in the workspace are linked as is
      ("kept_existing"); only a MISSING file referenced by the code gets a small neutral offline
      placeholder page ("generated_files"). Inline templates (render_template_string / *_TEMPLATE)
      are returned as "inline_html" and are never written to templates/*.html.
    - Never copies anything from outside server_workspace/.
    - Scans and links non-HTML dependencies (.json, .csv, .css, .js, local .py modules).
    """
    os.makedirs(ws_dir, exist_ok=True)
    ws_real = os.path.realpath(ws_dir)
    py_code = py_content_override
    if not py_code and py_path and os.path.isfile(py_path):
        try:
            with open(py_path, "r", encoding="utf-8", errors="ignore") as pf:
                py_code = pf.read()
        except OSError:
            py_code = ""
    py_code = py_code or ""

    if py_path and os.path.isfile(py_path) and b05._path_is_within(py_path, ws_real):
        script_dir = os.path.dirname(os.path.realpath(py_path))
    else:
        script_dir = ws_real
    rel_py_dir = os.path.relpath(script_dir, ws_real).replace("\\", "/")
    rel_py_dir = "" if rel_py_dir == "." else rel_py_dir

    # Detect custom template_folder / static_folder in Flask(...)
    tpl_folder_name = "templates"
    static_folder_name = "static"
    m_tpl_fld = re.search(r"template_folder\s*=\s*['\"]([^'\"]+)['\"]", py_code)
    if m_tpl_fld:
        tpl_folder_name = m_tpl_fld.group(1).strip().replace("\\", "/").strip("/") or "templates"
    m_stat_fld = re.search(r"static_folder\s*=\s*['\"]([^'\"]+)['\"]", py_code)
    if m_stat_fld:
        static_folder_name = m_stat_fld.group(1).strip().replace("\\", "/").strip("/") or "static"
    if b05.safe_join(ws_real, tpl_folder_name) is None:
        tpl_folder_name = "templates"   # a declared folder outside the workspace is ignored
    if b05.safe_join(ws_real, static_folder_name) is None:
        static_folder_name = "static"

    var_to_html_map = {
        "DASHBOARD_TEMPLATE": "dashboard.html",
        "OVERVIEW_TEMPLATE": "overview.html",
        "LOGIN_TEMPLATE": "login.html",
        "SETTINGS_TEMPLATE": "settings.html",
    }

    def _extract_multiline_var(src_text: str, var_name: str) -> str:
        for q in ("'" * 3, '"' * 3):
            for sep in (" = ", "="):
                marker = f"{var_name}{sep}{q}"
                idx = src_text.find(marker)
                if idx != -1:
                    start_i = idx + len(marker)
                    end_i = src_text.find(q, start_i)
                    if end_i != -1:
                        return src_text[start_i:end_i]
        return ""

    generated_files = []
    kept_existing = []
    seen_gen_paths = set()
    dependencies = []

    def _file_entry(rel_path: str, with_content: bool):
        parts = rel_path.split("/")
        entry = {"path": rel_path, "name": parts[-1], "folder": "/".join(parts[:-1])}
        if with_content:
            try:
                with open(os.path.join(ws_real, *parts), "r", encoding="utf-8", errors="ignore") as rf:
                    entry["content"] = rf.read()
            except OSError:
                entry["content"] = ""
        return entry

    def _link_or_materialize_html(req_tpl_path: str, custom_dir_hint: str = "", route_hint: str = "") -> str:
        """Return the workspace-relative path of the template ('' when it cannot live in the workspace)."""
        clean_req = req_tpl_path.replace("\\", "/").lstrip("/")
        eff_folder = (custom_dir_hint or tpl_folder_name).replace("\\", "/").strip("/")
        if eff_folder and b05.safe_join(ws_real, eff_folder) is None:
            eff_folder = tpl_folder_name
        existing_abs = resolve_workspace_file_link(clean_req, script_dir, ws_real, eff_folder)
        if existing_abs and os.path.isfile(existing_abs) and b05._path_is_within(existing_abs, ws_real):
            rel = b05._rel_to(ws_real, existing_abs)
            if rel not in seen_gen_paths:
                seen_gen_paths.add(rel)
                kept_existing.append(rel)
            return rel
        if clean_req.startswith(eff_folder + "/") or "/" in clean_req:
            sub_rel = clean_req
        else:
            sub_rel = f"{eff_folder}/{clean_req}" if eff_folder else clean_req
        target_rel = f"{rel_py_dir}/{sub_rel}".strip("/") if rel_py_dir else sub_rel.strip("/")
        dst_full = b05.safe_join(ws_real, target_rel)
        if dst_full is None or b05._has_hidden_segment(target_rel):
            return ""
        rel = b05._rel_to(ws_real, dst_full)
        if os.path.exists(dst_full):
            if rel not in seen_gen_paths and os.path.isfile(dst_full):
                seen_gen_paths.add(rel)
                kept_existing.append(rel)
            return rel if os.path.isfile(dst_full) else ""
        try:
            os.makedirs(os.path.dirname(dst_full), exist_ok=True)
            with open(dst_full, "x", encoding="utf-8") as wf:   # exclusive create: never overwrites
                wf.write(b10._missing_template_page(rel, route_hint))
        except FileExistsError:
            pass
        except OSError:
            return ""
        if rel not in seen_gen_paths:
            seen_gen_paths.add(rel)
            generated_files.append(_file_entry(rel, with_content=True))
            try:
                print(f"🧩 [LINK & MATCH] Missing template {rel} (route {route_hint or '?'}) -> placeholder page created")
            except Exception:
                pass
        return rel

    def _status_for(rel: str) -> str:
        if not rel:
            return "unresolved"
        return "placeholder" if any(g["path"] == rel for g in generated_files) else "existing"

    routes_found = []
    seen_routes = set()
    route_block_re = re.compile(
        r"((?:@[A-Za-z0-9_.]+[^\n]*\n\s*)+)(?:async\s+)?def\s+([A-Za-z0-9_]+)\s*\([^)]*\)\s*:(.*?)(?=\n@[A-Za-z0-9_.]|\n(?:async\s+)?def\s+[A-Za-z0-9_]+\s*\(|\nif\s+__name__|\Z)",
        re.DOTALL,
    )
    single_route_re = re.compile(r"@[A-Za-z0-9_]+\.(?:route|get)\(\s*['\"]([^'\"]+)['\"]([^)]*)\)")

    def _add_file_route(route_paths, template_name, rel_html, source_type="file"):
        for rp in route_paths:
            if rp not in seen_routes:
                seen_routes.add(rp)
                routes_found.append({
                    "route": rp,
                    "template": os.path.basename(template_name),
                    "html_path": rel_html,
                    "source_type": source_type,
                    "template_status": _status_for(rel_html),
                    "label": f"{rp} ({rel_html or template_name})",
                })

    for m in route_block_re.finditer(py_code):
        decos, body = m.group(1), m.group(3)
        route_paths = []
        for rm in single_route_re.finditer(decos):
            r_path, r_opts = rm.group(1).strip(), rm.group(2)
            if r_path.startswith("/api/") or "<" in r_path:
                continue
            if "methods" in r_opts and "GET" not in r_opts.upper():
                continue
            route_paths.append(r_path)
        if not route_paths:
            continue

        tpl_match = re.search(r"render_template\(\s*['\"]([^'\"]+\.html?)['\"]", body)
        tpl_str_match = re.search(r"render_template_string\(\s*([A-Za-z0-9_]+)", body)
        sfd_match = re.search(r"send_from_directory\(\s*['\"]([^'\"]+)['\"]\s*,\s*['\"]([^'\"]+\.html?)['\"]", body)
        sf_match = re.search(r"(?:send_file|open|Path)\(\s*['\"]([^'\"]+\.html?)['\"]", body)
        any_html_arg = re.search(r"['\"]([^'\"\s]+\.html?)['\"]", body)
        inline_lit_match = re.search(r"return\s+['\"](<[a-zA-Z!][^'\"]*)['\"]", body)

        if tpl_match:
            tpl_name = tpl_match.group(1).strip()
            rel_html = _link_or_materialize_html(tpl_name, custom_dir_hint=tpl_folder_name, route_hint=route_paths[0])
            _add_file_route(route_paths, tpl_name, rel_html)
        elif sfd_match:
            dir_arg, file_arg = sfd_match.group(1).strip(), sfd_match.group(2).strip()
            rel_html = _link_or_materialize_html(file_arg, custom_dir_hint=dir_arg, route_hint=route_paths[0])
            _add_file_route(route_paths, file_arg, rel_html)
        elif sf_match or any_html_arg:
            raw_h = (sf_match.group(1) if sf_match else any_html_arg.group(1)).strip()
            rel_html = _link_or_materialize_html(raw_h, custom_dir_hint="" if "/" in raw_h else tpl_folder_name, route_hint=route_paths[0])
            _add_file_route(route_paths, raw_h, rel_html)
        elif tpl_str_match:
            var_name = tpl_str_match.group(1).strip()
            short_html = var_to_html_map.get(var_name, f"{var_name.lower().replace('_template', '')}.html")
            extracted_html = _extract_multiline_var(py_code, var_name)
            for rp in route_paths:
                if rp not in seen_routes:
                    seen_routes.add(rp)
                    routes_found.append({
                        "route": rp,
                        "template": short_html,
                        "html_path": "",
                        "template_var": var_name,
                        "inline_html": extracted_html,
                        "source_type": "inline",
                        "template_status": "inline",
                        "label": f"{rp} (inline {var_name})",
                    })
        elif inline_lit_match:
            for rp in route_paths:
                if rp not in seen_routes:
                    seen_routes.add(rp)
                    routes_found.append({
                        "route": rp,
                        "template": "inline HTML",
                        "html_path": "",
                        "inline_html": inline_lit_match.group(1),
                        "source_type": "literal",
                        "template_status": "inline",
                        "label": f"{rp} (inline HTML)",
                    })

    # Scan non-HTML file dependencies (.json, .csv, .yaml, .yml, .ini, .sql, .db, .css, .js) referenced in Python code
    dep_Literal_re = re.compile(r"['\"]([^'\"\n]+\.(?:json|csv|yaml|yml|ini|sql|db|css|js))['\"]", re.IGNORECASE)
    seen_deps = set()
    for dm in dep_Literal_re.finditer(py_code):
        raw_dep = dm.group(1).strip()
        if raw_dep.startswith(("http://", "https://", "//", "*.", ".")):
            continue
        if any(ch in raw_dep for ch in ("{", "}", "%", "<", ">", "*")):
            continue
        if raw_dep in seen_deps:
            continue
        seen_deps.add(raw_dep)
        resolved_dep = resolve_workspace_file_link(raw_dep, script_dir, ws_real, "")
        if resolved_dep and os.path.isfile(resolved_dep) and b05._path_is_within(resolved_dep, ws_real):
            dependencies.append({"requested": raw_dep, "resolved_path": b05._rel_to(ws_real, resolved_dep), "status": "linked"})
        else:
            dependencies.append({"requested": raw_dep, "resolved_path": "", "status": "optional_or_runtime"})

    priority_order = {"/dashboard": 0, "/overview": 1, "/settings": 2, "/": 3}
    routes_found.sort(key=lambda r: (priority_order.get(r["route"], 10), r["route"]))

    return {
        "routes": routes_found,
        "generated_files": generated_files,
        "kept_existing": kept_existing,
        "dependencies": dependencies,
        "template_folder": tpl_folder_name,
        "static_folder": static_folder_name,
    }

_ACTIVE_BRIDGE_CLUSTER = None
_STARTUP_MAINTENANCE_DONE = False


def _startup_maintenance(base_dir: str):
    """One-time startup work (never per request): Google Drive duplicate healing of app files."""
    global _STARTUP_MAINTENANCE_DONE
    if _STARTUP_MAINTENANCE_DONE:
        return
    _STARTUP_MAINTENANCE_DONE = True
    try:
        b30._heal_gdrive_duplicate_filenames(base_dir)
    except Exception as e:
        print(f"⚠️  [DRIVE-DUPLICATES] skipped: {e}")
    try:
        n_tmp = b05._cleanup_stale_temp_files(base_dir)
        if n_tmp:
            print(f"🧹 [STARTUP] removed {n_tmp} stale temp file(s) left by interrupted saves")
    except Exception as e:
        print(f"⚠️  [STARTUP] temp cleanup skipped: {e}")


def _simide_cleanup_ports(control_port: int, virtual_nodes: bool):
    ports = (int(control_port), 5050) + (b05.SIMIDE_VIRTUAL_NODE_PORTS if virtual_nodes else ())
    b20.cleanup_stale_simide_ports(ports)


def run_bridge_server(host: str = "127.0.0.1", port: int = 5055, open_browser: bool = False, block: bool = False,
                      token: str = None, virtual_nodes: bool = True, port_cleanup: bool = True):
    """
    Programmatic entry point used by simide_desktop.py to start the full
    SimIDE localhost server (Port 5055 + Virtual ESP32 nodes 18081..18087 + _sim_loop)
    in the background without opening an external web browser.
    The bridge always binds 127.0.0.1 (a non-loopback `host` is ignored).
    token: per-launch API token (None -> env SIMIDE_BRIDGE_TOKEN or a random token).
    """
    global _ACTIVE_BRIDGE_CLUSTER
    if _ACTIVE_BRIDGE_CLUSTER is not None and b20.is_tcp_port_in_use(port):
        return _ACTIVE_BRIDGE_CLUSTER

    base_dir = b00.SIMIDE_BASE_DIR
    b05.configure_bridge_token(token)
    if port_cleanup:
        _simide_cleanup_ports(port, virtual_nodes)
    _startup_maintenance(base_dir)

    dashboard_url = "http://127.0.0.1:5050"
    cluster = b50.VirtualSmartFactoryCluster(dashboard_url=dashboard_url)
    cluster.telegram_muted = True

    if virtual_nodes:
        for node_key, cfg in b20.NODE_PORT_MAP.items():
            try:
                b50.start_virtual_esp_http_server(cluster, node_key, cfg["port"])
            except Exception:
                pass

    studio_path = os.path.join(base_dir, "simide_studio_modular.html")
    b60.start_sim_control_server(cluster, port, studio_html_path=studio_path)

    def _sim_loop():
        last_post = 0.0
        while True:
            try:
                cluster.step_simulation(dt_real=0.5)
                now = time.time()
                if now - last_post >= 2.5:
                    last_post = now
                    cluster.push_all_nodes_to_dashboard()
            except Exception:
                pass
            time.sleep(0.5)

    threading.Thread(target=_sim_loop, daemon=True).start()
    _ACTIVE_BRIDGE_CLUSTER = cluster

    print(f"  [SimIDE Localhost] Server active at http://localhost:{port}")
    if open_browser:
        threading.Timer(0.6, lambda: webbrowser.open(f"http://localhost:{port}")).start()

    if block:
        try:
            while True:
                time.sleep(1.0)
        except KeyboardInterrupt:
            pass
    return cluster


def main():
    base_dir = b00.SIMIDE_BASE_DIR

    parser = argparse.ArgumentParser(description="SimIDE — Microcontroller & IoT Simulation bridge (Studio UI + Control API on loopback)")
    parser.add_argument("--dashboard", default="", help="Optional Python dashboard (.py) to start with --self-test or SIMIDE_AUTOSTART_DASH=1 (no default)")
    parser.add_argument("--dashboard-port", type=int, default=0, help="Port of the simulated Python dashboard (default 5050)")
    parser.add_argument("--control-port", type=int, default=5055, help="Port of the SimIDE Studio Web UI & Control API (default: 5055)")
    parser.add_argument("--token", default="", help="Per-launch API token (default: env SIMIDE_BRIDGE_TOKEN or a random token)")
    parser.add_argument("--no-virtual-nodes", action="store_true", help="Do not start the virtual ESP node servers (ports 18081-18087)")
    parser.add_argument("--no-port-cleanup", action="store_true", help="Do not stop older SimIDE processes that hold SimIDE ports")
    parser.add_argument("--attach-existing", action="store_true", help="Send simulation data to an already running dashboard (default port 5000)")
    parser.add_argument("--standalone-sim-port", action="store_true", help="Run a separate dashboard instance on port 5050 even when port 5000 is busy")
    parser.add_argument("--allow-telegram", action="store_true", help="Allow real Telegram notifications during simulation")
    parser.add_argument("--use-production-logs", action="store_true", help="Write simulation logs to logs/ (default: isolated in logs_sim/)")
    parser.add_argument("--open-browser", action="store_true", help="Open the SimIDE Studio in the browser")
    parser.add_argument("--self-test", action="store_true", help="Run the integration self-test (requires --dashboard) and exit")
    args = parser.parse_args()

    if args.self_test and not args.dashboard:
        print("❌ --self-test needs an explicit --dashboard <file.py> (SimIDE has no project-specific default).")
        sys.exit(2)

    b05.configure_bridge_token(args.token or None)
    virtual_nodes = not args.no_virtual_nodes

    # Stop older SimIDE processes that still hold SimIDE ports (only processes running simide_*.py)
    if not args.self_test and not args.no_port_cleanup:
        _simide_cleanup_ports(args.control_port, virtual_nodes)
    _startup_maintenance(base_dir)

    port_5000_busy = b20.is_tcp_port_in_use(5000)
    if args.attach_existing:
        target_dash_port = args.dashboard_port or 5000
        start_own_dashboard = False
    else:
        start_own_dashboard = bool(os.environ.get("SIMIDE_AUTOSTART_DASH") == "1") or args.self_test
        target_dash_port = args.dashboard_port if args.dashboard_port > 0 else 5050

    dashboard_url = f"http://127.0.0.1:{target_dash_port}"
    cluster = b50.VirtualSmartFactoryCluster(dashboard_url=dashboard_url)
    cluster.telegram_muted = not args.allow_telegram

    # 1. Virtual ESP node HTTP servers (ports 18081..18087) unless --no-virtual-nodes
    if virtual_nodes:
        for node_key, cfg in b20.NODE_PORT_MAP.items():
            b50.start_virtual_esp_http_server(cluster, node_key, cfg["port"])

    # 2. SimIDE Studio Web Server & Control API
    studio_path = os.path.join(base_dir, "simide_studio_modular.html")
    b60.start_sim_control_server(cluster, args.control_port, studio_html_path=studio_path)

    # 3. Optional dashboard given explicitly on the command line
    resolved_dash = _resolve_dashboard_script(args.dashboard, base_dir) if args.dashboard else ""
    if args.dashboard and not resolved_dash:
        print(f"⚠️  --dashboard file not found: {args.dashboard}")
    if start_own_dashboard and resolved_dash and os.path.isfile(resolved_dash):
        print(f"🚀 Starting {os.path.basename(resolved_dash)} ({resolved_dash}) at {dashboard_url} ...")
        b70.start_or_reload_dashboard_server(cluster, resolved_dash, preferred_port=target_dash_port)
        time.sleep(1.0)
    else:
        print(f"ℹ️  [STANDALONE MODE] SimIDE Bridge ready on port {args.control_port}. Select the main Python file in the Server tab (🎯 Set Main) to start a dashboard.")

    # 4. Background simulation loop & data push
    def _sim_loop():
        last_post = 0.0
        while True:
            try:
                cluster.step_simulation(dt_real=0.5)
                now = time.time()
                if now - last_post >= 2.5:
                    last_post = now
                    cluster.push_all_nodes_to_dashboard()
            except Exception:
                pass
            time.sleep(0.5)

    threading.Thread(target=_sim_loop, daemon=True).start()

    print("\n" + "=" * 78)
    print("✅ SIMIDE — MICROCONTROLLER & IOT SIMULATION READY")
    print("=" * 78)
    print(f"🎛️  1. SimIDE Studio UI           : http://localhost:{args.control_port}")
    print(f"🐍 2. Python dashboard (when set) : http://localhost:{target_dash_port}/")
    if port_5000_busy and target_dash_port != 5000:
        print("🟢 3. Existing service on port 5000 keeps running separately")
    print("=" * 78 + "\n")

    if args.open_browser and not args.self_test:
        threading.Timer(0.8, lambda: webbrowser.open(f"http://localhost:{args.control_port}/")).start()
        if cluster.dashboard_running:
            threading.Timer(1.8, lambda: webbrowser.open(f"http://localhost:{target_dash_port}/")).start()

    if args.self_test:
        bridge_hdrs = {b05.SIMIDE_TOKEN_HEADER: b05.get_bridge_token()}
        time.sleep(2.0)
        cluster.push_all_nodes_to_dashboard()
        time.sleep(1.0)
        r_pub = b10.requests.get(f"{dashboard_url}/api/public_data", timeout=3).json()
        online_nodes = [k for k, v in r_pub["nodes"].items() if v.get("connected")]
        offline_nodes = [k for k, v in r_pub["nodes"].items() if not v.get("connected")]
        print(f"[SELF-TEST] Nodes ONLINE di Dashboard ({len(online_nodes)}): {online_nodes} | OFFLINE ({len(offline_nodes)}): {offline_nodes}")
        assert set(online_nodes) == {"mega1", "mega2"}, f"Expected only mega1 & mega2 ONLINE, found: {online_nodes}"

        # Uji apakah Wokwi Studio HTML disajikan dengan benar di http://localhost:5055/
        r_studio = b10.requests.get(f"http://127.0.0.1:{args.control_port}/", timeout=3)
        assert r_studio.status_code == 200 and "SimIDE" in r_studio.text
        print(f"[SELF-TEST] Wokwi Studio Web Server (http://localhost:{args.control_port}/): PASS ({len(r_studio.text)} bytes)")

        # Uji skenario Delete/Cabut Kabel Pin 16 & 17 (UART TX2/RX2) di Mega 1 Groundtank:
        # Pastikan setelah >6 detik (melewati siklus _toren_lt5_forwarder 5 detik),
        # toren_lt5_valid TETAP 0 ("tidak ada data") dan override_state TETAP "FAIL_PASS" (tidak kembali NORMAL!)
        r_cut = b10.requests.post(
            f"http://127.0.0.1:{args.control_port}/sim/set",
            headers=bridge_hdrs,
            json={
                "node": "mega1",
                "updates": {
                    "uart_tx_connected": False,
                    "uart_rx_connected": False,
                    "uart_connected": False,
                    "toren_lt5_valid": 0,
                    "override_state": "FAIL_PASS",
                },
                "push_now": True,
            },
            timeout=3,
        )
        assert r_cut.status_code == 200
        time.sleep(6.2)  # Tunggu siklus _toren_lt5_forwarder (5s) + _sim_loop (0.5s)
        r_after = b10.requests.get(f"{dashboard_url}/api/public_data", timeout=3).json()
        m1_dash = r_after["nodes"]["mega1"]
        print(f"[SELF-TEST] Saat Kabel 16 & 17 Dicabut/Dihapus -> toren_lt5_valid={m1_dash.get('toren_lt5_valid')}, override_state={m1_dash.get('override_state')}")
        assert m1_dash.get("toren_lt5_valid") == 0, f"Failed: toren_lt5_valid reverted to {m1_dash.get('toren_lt5_valid')}"
        assert m1_dash.get("override_state") == "FAIL_PASS", f"Failed: override_state reverted to {m1_dash.get('override_state')}"

        # Uji skenario Pasang Kembali Kabel Pin 16 & 17 (Simulasi Putus & Pasang Kembali):
        # Pastikan tidak ada blinking dan toren_lt5_valid langsung stabil di 1 ("NORMAL")
        r_reconn = b10.requests.post(
            f"http://127.0.0.1:{args.control_port}/sim/set",
            headers=bridge_hdrs,
            json={
                "node": "mega1",
                "updates": {
                    "uart_tx_connected": True,
                    "uart_rx_connected": True,
                    "uart_connected": True,
                    "manual_toren_invalid": False,
                    "toren_lt5_valid": 1,
                    "override_state": "NORMAL",
                },
                "push_now": True,
            },
            timeout=3,
        )
        assert r_reconn.status_code == 200
        for check_i in range(4):
            time.sleep(1.0)
            r_chk = b10.requests.get(f"{dashboard_url}/api/public_data", timeout=3).json()
            m1_chk = r_chk["nodes"]["mega1"]
            assert m1_chk.get("toren_lt5_valid") == 1, f"Blinking detected at second {check_i+1}: toren_lt5_valid={m1_chk.get('toren_lt5_valid')}"
            assert m1_chk.get("override_state") == "NORMAL", f"Blinking detected at second {check_i+1}: override_state={m1_chk.get('override_state')}"
        print("[SELF-TEST] Connections 16 & 17 reconnected -> STABLE toren_lt5_valid=1, override_state=NORMAL (0% Blinking!)")

        # Uji apakah Telegram benar-benar ter-mute saat terjadi alarm simulasi
        with cluster.lock:
            cluster.mega1["error_active"] = 1
            cluster.mega1["error_messages"] = "RADAR_STUCK_OFF"
        cluster.push_all_nodes_to_dashboard()
        time.sleep(0.5)
        assert len(cluster.muted_telegram_logs) > 0, "Telegram alarm must be intercepted by the mute guard."
        print(f"[SELF-TEST] Proteksi Anti-Spam Telegram: PASS ({len(cluster.muted_telegram_logs)} pesan di-intercept)")
        print("ALL SELF-TESTS PASSED.")
        return

    try:
        while True:
            time.sleep(1.0)
    except KeyboardInterrupt:
        print("\nSimulator dihentikan.")
