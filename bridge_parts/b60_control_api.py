# SimIDE bridge part (P140): control API /sim/* and studio web server (port 5055).
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import sys, os
import json
import re
import threading
import time
import webbrowser
import glob
import shutil
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
import traceback
from urllib.parse import unquote
from bridge_parts import b00_core as b00
from bridge_parts import b05_project_files as b05
from bridge_parts import b10_offline_server_state_qa as b10
from bridge_parts import b20_boards_and_compiler as b20
from bridge_parts import b30_host_firmware_twin as b30
from bridge_parts import b40_node_state_and_libraries as b40
from bridge_parts import b50_gpio_matrix_and_cluster as b50


# ============================================================================
#  CONTROL API & WOKWI STUDIO WEB SERVER (Port 5055)
# ============================================================================
def start_sim_control_server(cluster: b50.VirtualSmartFactoryCluster, control_port: int = 5055, studio_html_path: str = None):
    b05.get_bridge_token()  # make sure a per-launch token exists before the first request

    class SimControlHandler(BaseHTTPRequestHandler):
        server_version = "SimIDEBridge/" + b20.BRIDGE_VERSION

        def log_message(self, fmt, *args):
            pass

        def send_response(self, code, message=None):
            self._simide_responded = True
            super().send_response(code, message)

        def _send_json(self, code, obj):
            body = json.dumps(obj).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def _send_bytes(self, code, body: bytes, ctype: str, extra_headers=None):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            for hk, hv in (extra_headers or {}).items():
                self.send_header(hk, hv)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def _send_internal_error(self, exc: Exception):
            try:
                traceback.print_exc()
            except Exception:
                pass
            if getattr(self, "_simide_responded", False):
                return
            try:
                self._send_json(500, {"status": "error", "message": f"Internal bridge error ({type(exc).__name__}): {str(exc)[:240]}"})
            except Exception:
                pass

        def _guard(self, method: str, route: str) -> bool:
            """Host header (DNS rebinding) + token check. Sends the error response itself."""
            if not b05._host_header_allowed(self.headers.get("Host"), self.server.server_address[1]):
                self._send_json(403, {"status": "error", "message": "Forbidden: unexpected Host header (SimIDE bridge accepts loopback only)."})
                return False
            if method == "GET":
                needs_token = (route.startswith(("/sim/", "/api/")) or route in ("/sim", "/api")) and route not in b05.SIMIDE_TOKEN_EXEMPT_GET
            else:
                needs_token = True
            if needs_token and not b05._token_matches(self.headers.get(b05.SIMIDE_TOKEN_HEADER)):
                self._send_json(401, {"status": "error", "message": "Unauthorized: missing or invalid X-SimIDE-Token."})
                return False
            return True

        def _read_json_body(self):
            """Returns a dict, or None after sending 400/413/415 itself."""
            raw_len = self.headers.get("Content-Length")
            if raw_len is None or not str(raw_len).strip().isdigit():
                self._send_json(400, {"status": "error", "message": "Missing or invalid Content-Length."})
                return None
            length = int(str(raw_len).strip())
            if length > b05.SIMIDE_MAX_BODY_BYTES:
                self._send_json(413, {"status": "error", "message": f"Request body too large (max {b05.SIMIDE_MAX_BODY_BYTES} bytes)."})
                return None
            ctype = (self.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower()
            if ctype != "application/json":
                self._send_json(415, {"status": "error", "message": "Content-Type must be application/json."})
                return None
            raw = self.rfile.read(length) if length > 0 else b""
            if len(raw) < length:
                self._send_json(400, {"status": "error", "message": "Incomplete request body."})
                return None
            if not raw.strip():
                return {}
            try:
                data = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, ValueError):
                self._send_json(400, {"status": "error", "message": "Invalid JSON body."})
                return None
            if not isinstance(data, dict):
                self._send_json(400, {"status": "error", "message": "JSON body must be an object."})
                return None
            return data

        def do_OPTIONS(self):
            # No CORS at all: the studio is same-origin, foreign origins get no preflight grant.
            self.send_response(204)
            self.send_header("Allow", "GET, POST, OPTIONS")
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            self._simide_responded = False
            try:
                parsed = urlparse(self.path)
                if not self._guard("GET", parsed.path):
                    return
                self._handle_get(parsed)
            except Exception as exc:
                self._send_internal_error(exc)

        def do_POST(self):
            self._simide_responded = False
            try:
                route = urlparse(self.path).path
                if not self._guard("POST", route):
                    return
                data = self._read_json_body()
                if data is None:
                    return
                self._handle_post(route, data)
            except Exception as exc:
                self._send_internal_error(exc)

        def do_PUT(self):
            self.do_POST()

        def do_DELETE(self):
            self._simide_responded = False
            try:
                if not self._guard("DELETE", urlparse(self.path).path):
                    return
                self._send_json(405, {"status": "error", "message": "Method not allowed."})
            except Exception as exc:
                self._send_internal_error(exc)

        # ------------------------------------------------------------------ static + studio
        def _serve_static_file(self, root_dir: str, rel: str):
            rel = unquote(rel or "")
            if not rel or b05._has_hidden_segment(rel):
                self._send_json(404, {"status": "error", "message": "Not found"})
                return
            target_f = b05.safe_join(root_dir, rel)
            if target_f is None:
                self._send_json(400, {"status": "error", "message": "Unsafe path"})
                return
            if not os.path.isfile(target_f):
                stem, ext = os.path.splitext(target_f)
                dup_matches = [m for m in sorted(glob.glob(f"{glob.escape(stem)} (*){glob.escape(ext)}"), reverse=True) if b05._path_is_within(m, root_dir)]
                if dup_matches:
                    target_f = dup_matches[0]
            if not os.path.isfile(target_f):
                self._send_json(404, {"status": "error", "message": "Not found"})
                return
            with open(target_f, "rb") as fh:
                body = fh.read()
            self._send_bytes(200, body, b05._guess_mime(target_f))

        def _serve_studio_html(self, parsed):
            base_d = b00.SIMIDE_BASE_DIR
            html_file = ""
            for cand in (os.path.join(base_d, "simide_studio_modular.html"), studio_html_path,
                         os.path.join(base_d, "simide_studio.html"), os.path.join(base_d, "wokwi_local_studio.html")):
                if cand and os.path.isfile(cand):
                    html_file = cand
                    break
            if not html_file:
                self._send_json(404, {"status": "error", "message": "Studio HTML not found"})
                return
            with open(html_file, "rb") as f:
                raw_html = f.read()
            # Default dashboardUrl follows the active (validated) dashboard port
            durl = (b05.validate_dashboard_url(cluster.dashboard_url) or "http://127.0.0.1:5050").encode("utf-8")
            raw_html = raw_html.replace(b'dashboardUrl: "http://127.0.0.1:5000"', b'dashboardUrl: "' + durl + b'"')
            raw_html = raw_html.replace(b'value="http://127.0.0.1:5000"', b'value="' + durl + b'"')
            token_js = json.dumps(b05.get_bridge_token()).replace("<", "\\u003c").replace(">", "\\u003e")
            token_tag = f"<script>window.SIMIDE_BRIDGE_TOKEN={token_js};</script>".encode("utf-8")
            hm = re.search(rb"<head\b[^>]*>", raw_html, re.IGNORECASE) or re.search(rb"<html\b[^>]*>", raw_html, re.IGNORECASE)
            raw_html = (raw_html[:hm.end()] + token_tag + raw_html[hm.end():]) if hm else (token_tag + raw_html)
            qs = parse_qs(parsed.query)
            if (qs.get("simide_qa") or [""])[0] == "1":
                qa_tag = b'<script defer src="/qa/simide_runtime_suites.js"></script>'  # FND-A2: after the deferred ES module entry
                ends = list(re.finditer(rb"</body\s*>", raw_html, re.IGNORECASE))
                raw_html = (raw_html[:ends[-1].start()] + qa_tag + raw_html[ends[-1].start():]) if ends else (raw_html + qa_tag)
            self._send_bytes(200, raw_html, "text/html; charset=utf-8", {
                "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
                "Content-Security-Policy": "frame-ancestors 'self'",
                "Referrer-Policy": "same-origin",
            })

        def _handle_get(self, parsed):
            route = parsed.path
            if route in ("/", "/index.html", "/studio", "/simide_studio_modular.html"):
                self._serve_studio_html(parsed)
                return
            if route == "/sim/health":
                self._send_json(200, {"status": "ok", "service": "simide-bridge", "token_required": True})
                return
            if route in ("/sim/status", "/sim/ping"):
                self._send_json(200, {"ok": True, "status": "running", "control_port": control_port, "dashboard_url": cluster.dashboard_url})
                return
            for prefix in ("/src/", "/assets/", "/qa/"):
                if route.startswith(prefix):
                    self._serve_static_file(os.path.join(b00.SIMIDE_BASE_DIR, prefix.strip("/")), route[len(prefix):])
                    return
            if route == "/custom_parts_library.json":
                self._serve_static_file(b00.SIMIDE_BASE_DIR, route.lstrip("/"))
                return
            if route == "/sim/qa/report":
                self._send_json(200, b10._get_qa_report())
                return
            if route == "/sim/title_blocks":
                self._send_json(200, {"status": "ok", "folder": "assets/title_blocks", "templates": b05._title_block_lib_list()})
                return
            if route == "/sim/title_blocks/get":
                file_name = (parse_qs(parsed.query).get("file") or [""])[0].strip()
                got = b05._title_block_lib_read(file_name)
                if not got:
                    self._send_json(404, {"status": "error", "message": "template not found"})
                    return
                self._send_json(200, {"status": "ok", "file": file_name, "name": got[0], "template": got[1], "modified": got[2]})
                return
            if route == "/sim/project/scenarios":
                # Read-only list of projects/<folder>/scenarios/*.json (scenario test runner, src/04c).
                folder = (parse_qs(parsed.query).get("folder") or [""])[0].strip()
                if not folder or "/" in folder.replace("\\", "/") or b05._has_hidden_segment(folder):
                    self._send_json(400, {"status": "error", "message": "folder must be a single project folder name"})
                    return
                proj_dir = b05.resolve_project_rel(f"projects/{folder}")
                if proj_dir is None:
                    self._send_json(400, {"status": "error", "message": "invalid folder"})
                    return
                scn_dir = os.path.join(proj_dir, "scenarios")
                files = []
                if os.path.isdir(scn_dir):
                    for name in sorted(os.listdir(scn_dir))[:200]:
                        full = b05.safe_join(scn_dir, name)
                        if not full or not name.lower().endswith(".json") or name.startswith(".") or not os.path.isfile(full):
                            continue
                        if os.path.getsize(full) > 1024 * 1024:
                            continue
                        with open(full, "r", encoding="utf-8", errors="replace") as fh:
                            files.append({"name": name, "content": fh.read()})
                self._send_json(200, {"status": "ok", "folder": folder, "files": files})
                return
            if parsed.path == "/sim/project/workspace":
                ex_dir = os.path.join(b00.SIMIDE_BASE_DIR, "assets", "examples")
                templates = [{"id": "blank", "name": "Blank Project (Universal Neutral)"}]
                if os.path.isdir(ex_dir):
                    for entry in sorted(os.listdir(ex_dir)):
                        if os.path.isfile(os.path.join(ex_dir, entry, "cluster_profile.json")):
                            templates.append({"id": entry, "name": f"Example: {entry}"})
                self._send_json(200, {
                    "status": "ok",
                    "active_project_dir": b05.get_active_project_dir(),
                    "active_project_name": b05.get_project_display_name(),
                    "project_file": b05.find_project_file(b05.get_active_project_dir()),
                    "is_external": b05.is_external_project_dir(),
                    "is_default": os.path.normcase(b05.get_active_project_dir()) == os.path.normcase(b05.default_project_dir()),
                    "layout": "nested" if b05.project_is_nested() else "flat",
                    "default_project_dir": b05.default_project_dir(),
                    "app_dir": b00.SIMIDE_BASE_DIR,
                    "home_dir": os.path.expanduser("~"),
                    "recent_projects": b05.list_recent_projects(),
                    "available_templates": templates,
                })
                return

            if parsed.path == "/sim/tree/state":
                self._send_json(200, cluster.build_full_tree_response())
                return

            if parsed.path == "/sim/gpio_matrix":
                self._send_json(200, {"status": "ok", "matrix": cluster.signal_router.to_dict()})
                return

            if parsed.path == "/sim/project/status":
                search_dirs = b80._get_all_project_search_dirs(os.path.dirname(os.path.abspath(b00.SIMIDE_BRIDGE_FILE)))
                found_py, found_json, found_ino = [], [], []
                seen = set()
                for sd in search_dirs:
                    if not os.path.isdir(sd):
                        continue
                    for p in sorted(glob.glob(os.path.join(sd, "*.py")) + glob.glob(os.path.join(sd, "*.json")) + glob.glob(os.path.join(sd, "*.ino")) + glob.glob(os.path.join(sd, "projects", "*", "src", "*.ino"))):
                        ap = os.path.abspath(p)
                        if ap in seen or os.path.basename(ap) in ("simide_bridge.py", "local_wokwi_bridge.py"):
                            continue
                        seen.add(ap)
                        if ap.endswith(".py"):
                            found_py.append({"name": os.path.basename(ap), "path": ap})
                        elif ap.endswith(".json"):
                            found_json.append({"name": os.path.basename(ap), "path": ap})
                        elif ap.endswith(".ino"):
                            found_ino.append({"name": os.path.basename(ap), "path": ap})
                self._send_json(200, {
                    "status": "ok",
                    "bridge_version": b20.BRIDGE_VERSION,
                    "dashboard_running": cluster.dashboard_running,
                    "dashboard_url": cluster.dashboard_url,
                    "loaded_dashboard_py": cluster.loaded_dashboard_py,
                    "loaded_config_json": cluster.loaded_config_json,
                    "loaded_inos": {k: {"filename": v["filename"], "lines_count": v["lines_count"], "board_id": v["board_id"]} for k, v in cluster.loaded_inos.items()},
                    "candidates": {"py": found_py[:15], "json": found_json[:15], "ino": found_ino[:20]},
                })
                return

            if parsed.path == "/sim/server/workspace":
                ws_dir = b10._server_ws_dir()
                os.makedirs(ws_dir, exist_ok=True)
                ws_real = os.path.realpath(ws_dir)
                folders_out = []
                files_out = []
                for root_d, dirs, files in os.walk(ws_real):
                    # Hidden segments ('.simide/', '.git/' ...) and dunder folders are never listed
                    dirs[:] = sorted(d for d in dirs if not d.startswith("__") and not d.startswith("."))
                    rel_dir = os.path.relpath(root_d, ws_real).replace("\\", "/")
                    if rel_dir == ".":
                        rel_dir = ""
                    elif rel_dir not in folders_out:
                        folders_out.append(rel_dir)
                    for fn in sorted(files):
                        if fn.startswith(".") or fn.endswith(".pyc"):
                            continue
                        rel_file = f"{rel_dir}/{fn}" if rel_dir else fn
                        abs_file = os.path.join(root_d, fn)
                        try:
                            if os.path.getsize(abs_file) <= 600000:
                                with open(abs_file, "r", encoding="utf-8", errors="ignore") as rf:
                                    f_content = rf.read()
                            else:
                                f_content = ""
                            files_out.append({"path": rel_file, "name": fn, "folder": rel_dir, "content": f_content,
                                              "mtime": round(os.path.getmtime(abs_file), 3)})
                        except OSError:
                            pass
                st = b10.load_server_state(ws_dir)
                main_abs = b05.safe_join(ws_dir, st["main_py"]) if st["main_py"] else None
                self._send_json(200, {
                    "status": "ok",
                    "dashboard_running": cluster.dashboard_running,
                    "dashboard_url": cluster.dashboard_url,
                    "folders": sorted(folders_out),
                    "files": files_out,
                    "main_py": st["main_py"],
                    "main_py_exists": bool(main_abs and os.path.isfile(main_abs)),
                    "entry_route": st["entry_route"],
                })
                return

            if parsed.path == "/sim/state":
                with cluster.lock:
                    snapshot = {
                        "bridge_version": b20.BRIDGE_VERSION,
                        "dashboard_running": cluster.dashboard_running,
                        "sim_speed": cluster.sim_speed,
                        "physics_enabled": cluster.physics_enabled,
                        "auto_post_enabled": cluster.auto_post_enabled,
                        "telegram_muted": cluster.telegram_muted,
                        "muted_telegram_logs": cluster.muted_telegram_logs[-20:],
                        "dashboard_url": cluster.dashboard_url,
                        "nodes": {
                            nk: dict(getattr(cluster, nk))
                            for nk in b20.NODE_PORT_MAP
                            if isinstance(getattr(cluster, nk, None), dict)
                        },
                        "serial_logs": cluster.serial_logs,
                        "boards_catalog": b20.WOKWI_BOARDS_CATALOG,
                    }
                self._send_json(200, snapshot)
                return
            self._send_json(404, {"status": "error", "message": "Not found", "service": "simide-bridge"})

        def _handle_post(self, route, data):
            if route == "/sim/gpio_matrix":
                if "snapshot" in data and isinstance(data["snapshot"], list):
                    diff = cluster.signal_router.replace_snapshot(data["snapshot"])
                    self._send_json(200, {"status": "ok", "diff": diff, "matrix": cluster.signal_router.to_dict()})
                    return
                if "clear_pin" in data:
                    ok = cluster.signal_router.clear_routing(data["clear_pin"])
                    self._send_json(200, {"status": "ok", "cleared": ok, "matrix": cluster.signal_router.to_dict()})
                    return
                pin = data.get("pin")
                sig = data.get("signal_id")
                if pin is not None and sig is not None:
                    cluster.signal_router.update_routing(pin, int(sig), str(data.get("source") or "api"))
                    self._send_json(200, {"status": "ok", "matrix": cluster.signal_router.to_dict()})
                    return
                self._send_json(400, {"status": "error", "message": "Provide pin+signal_id, clear_pin, or snapshot"})
                return

            if route == "/sim/ledc_duty":
                ch = int(data.get("channel", 0))
                pct = float(data.get("duty_pct", 0.0))
                res = cluster.signal_router.update_ledc_duty(ch, pct)
                self._send_json(200, {"status": "ok", "ledc": res, "matrix": cluster.signal_router.to_dict()})
                return

            if route == "/sim/title_blocks/save":
                name = b05._tb_text(data.get("name"), 60)
                file_name = b05._title_block_lib_file(name)
                tpl = b05._sanitize_title_block_template(data.get("template"))
                if not name or not file_name:
                    self._send_json(400, {"status": "error", "message": "template name must contain letters or digits"})
                    return
                if tpl is None:
                    self._send_json(400, {"status": "error", "message": "template must be an object with items"})
                    return
                full = b05.safe_join(b05._title_block_lib_dir(create=True), file_name)
                if not full:
                    self._send_json(400, {"status": "error", "message": "invalid template name"})
                    return
                if os.path.isfile(full) and not data.get("overwrite"):
                    self._send_json(409, {"status": "exists", "file": file_name, "message": "a template with this name already exists"})
                    return
                b05._atomic_write_json(full, {"version": 1, "name": name, "template": tpl}, keep_bak=True)
                self._send_json(200, {"status": "ok", "file": file_name, "name": name, "templates": b05._title_block_lib_list()})
                return
            if route == "/sim/title_blocks/delete":
                file_name = str(data.get("file") or "").strip()
                full = b05.safe_join(b05._title_block_lib_dir(), file_name) if b05._TB_LIB_FILE_RE.match(file_name) else None
                if not full or not os.path.isfile(full):
                    self._send_json(404, {"status": "error", "message": "template not found"})
                    return
                os.remove(full)
                if os.path.isfile(full + ".bak"):
                    os.remove(full + ".bak")
                self._send_json(200, {"status": "ok", "file": file_name, "templates": b05._title_block_lib_list()})
                return

            if route == "/sim/save_disk_file":
                rel_path = str(data.get("rel_path") or "").strip()
                content = data.get("content")
                norm_rel = b10._normalize_ws_rel(rel_path)
                top_seg = norm_rel.split("/", 1)[0] if norm_rel else ""
                # Allowed targets: project/workspace/export folders, or a top-level *.json library file
                allowed = (
                    top_seg in ("projects", "server_workspace", "exports_pdf") and "/" in norm_rel
                ) or ("/" not in norm_rel and norm_rel.lower().endswith(".json"))
                # Project folders follow the ACTIVE project (flat or nested, Request 48/51); top-level *.json
                # libraries (custom parts, part library) stay with the SimIDE installation.
                full_p = None
                if rel_path and allowed and not b05._has_hidden_segment(rel_path):
                    full_p = b05.resolve_project_rel(norm_rel) if "/" in norm_rel else b05.safe_join(b00.SIMIDE_BASE_DIR, norm_rel)
                if full_p is None or content is None:
                    self._send_json(400, {"status": "error", "message": "Invalid rel_path or content (allowed: projects/…, server_workspace/…, exports_pdf/…, top-level *.json)"})
                    return
                if os.path.isdir(full_p):
                    self._send_json(400, {"status": "error", "message": "rel_path is a folder"})
                    return
                os.makedirs(os.path.dirname(full_p), exist_ok=True)
                text = content if isinstance(content, str) else json.dumps(content, indent=2)
                b05._write_text_safely(full_p, text, backups=full_p.lower().endswith(".json"))
                self._send_json(200, {"status": "ok", "saved_path": full_p})
                return

            if route == "/sim/fs/pick_project_file":
                self._send_json(200, b05.pick_native_file(str(data.get("start_dir") or ""), str(data.get("prompt") or "")))
                return

            if route == "/sim/project/open_request":
                req_path = b05.take_open_request()
                if not req_path:
                    self._send_json(200, {"status": "none"})
                    return
                res, err = b05.switch_active_project(req_path, cluster_obj=cluster)
                if err:
                    self._send_json(200, {"status": "error", "message": err, "path": req_path})
                    return
                self._send_json(200, dict({"status": "success"}, **res))
                return

            if route == "/sim/fs/pick_folder":
                self._send_json(200, b05.pick_native_folder(str(data.get("start_dir") or ""), str(data.get("prompt") or "")))
                return

            if route == "/sim/project/open":
                target_path = str(data.get("path") or "").strip()
                res, err = b05.switch_active_project(target_path, cluster_obj=cluster)
                if err:
                    self._send_json(400, {"status": "error", "message": err})
                    return
                # P127: read the project once here (warms a cloud folder's local cache) so the reload is fast
                t_read = time.time()
                try:
                    cluster.build_full_tree_response()
                except Exception:
                    pass
                res = dict(res, read_seconds=round(time.time() - t_read, 2))
                self._send_json(200, dict({"status": "success"}, **res))
                return

            if route == "/sim/project/create":
                parent_dir = str(data.get("parent_dir") or "").strip()
                folder_name = str(data.get("folder_name") or "").strip()
                project_name = str(data.get("project_name") or folder_name).strip()
                template = str(data.get("template") or "blank").strip()
                created_dir, err = b05.init_external_project(parent_dir, folder_name, project_name, template)
                if err:
                    self._send_json(400, {"status": "error", "message": err})
                    return
                res, err2 = b05.switch_active_project(created_dir, cluster_obj=cluster)
                if err2:
                    self._send_json(500, {"status": "error", "message": err2})
                    return
                self._send_json(200, dict({"status": "success", "created": True}, **res))
                return

            if route == "/sim/project/browse_fs":
                req_path = str(data.get("path") or os.path.expanduser("~")).strip()
                abs_p, err = b05._validate_external_dir_input(req_path)
                if err or not os.path.isdir(abs_p):
                    abs_p = os.path.expanduser("~")
                dirs = []
                try:
                    for name in sorted(os.listdir(abs_p)):
                        if name.startswith("."):
                            continue
                        full = os.path.join(abs_p, name)
                        if os.path.isdir(full):
                            dirs.append({
                                "name": name,
                                "path": full,
                                "is_simide_project": b05.is_simide_project_folder(full),
                            })
                except OSError:
                    pass
                parent_p = os.path.dirname(abs_p) if os.path.dirname(abs_p) != abs_p else ""
                self._send_json(200, {
                    "status": "ok",
                    "current_path": abs_p,
                    "parent_path": parent_p,
                    "dirs": dirs[:200],
                })
                return

            if route.startswith("/sim/tree/"):
                with cluster._tree_lock:
                    tree = cluster.load_or_init_project_tree()
                    pdir = cluster.get_projects_dir()

                    if route == "/sim/tree/save_state":
                        if "schematic_tree" in data:
                            clean_tree = b05._sanitize_schematic_tree(data["schematic_tree"])
                            if clean_tree is None:
                                self._send_json(400, {"status": "error", "message": "schematic_tree must be an object"})
                                return
                            tree["schematic_tree"] = clean_tree
                        if "title_block" in data:
                            clean_tb = b05._sanitize_title_block(data["title_block"])
                            if clean_tb is None:
                                self._send_json(400, {"status": "error", "message": "title_block must be an object"})
                                return
                            tree["title_block"] = clean_tb
                        if "sheet_format" in data:
                            clean_sf = b05._sanitize_sheet_format(data["sheet_format"])
                            if clean_sf is None:
                                self._send_json(400, {"status": "error", "message": "sheet_format must be an object"})
                                return
                            tree["sheet_format"] = clean_sf
                        if "title_block_template" in data:
                            clean_tpl = b05._sanitize_title_block_template(data["title_block_template"])
                            if clean_tpl is None:
                                self._send_json(400, {"status": "error", "message": "title_block_template must be an object with items"})
                                return
                            tree["title_block_template"] = clean_tpl
                        if "cover" in data:  # Request 103 (BENCH-1): cover sheet rated data
                            clean_cv = b05._sanitize_cover(data["cover"])
                            if clean_cv is None:
                                self._send_json(400, {"status": "error", "message": "cover must be an object"})
                                return
                            tree["cover"] = clean_cv
                        if "abbreviations" in data:  # Request 98: project list of abbreviations
                            clean_ab = b05._sanitize_abbreviations(data["abbreviations"])
                            if clean_ab is None:
                                self._send_json(400, {"status": "error", "message": "abbreviations must be a list"})
                                return
                            tree["abbreviations"] = clean_ab
                        if "toc_mode" in data:  # Request 76: project-wide table-of-contents mode
                            tree["toc_mode"] = "project" if data["toc_mode"] == "project" else "system"
                        if "sidebar_open" in data:
                            tree["sidebar_open"] = bool(data["sidebar_open"])
                        if "active_sidebar_tab" in data:
                            tree["active_sidebar_tab"] = str(data["active_sidebar_tab"])
                        if "display_theme" in data:
                            tree["display_theme"] = str(data["display_theme"])
                        if "sim_engine" in data:
                            tree["sim_engine"] = str(data["sim_engine"])
                        if "active_node_id" in data:
                            tree["active_node_id"] = str(data["active_node_id"])
                        saved_rev = None
                        if "node_id" in data:
                            nid = str(data["node_id"])
                            for n in tree.get("nodes", []):
                                if n.get("id") == nid:
                                    if "expanded" in data:
                                        n["expanded"] = bool(data["expanded"])
                                    if "board_id" in data:
                                        n["board_id"] = str(data["board_id"])
                                    if "target_key" in data:
                                        n["target_key"] = str(data["target_key"])
                                    folder = n.get("folder") or re.sub(r"[^a-zA-Z0-9_\-]", "_", n.get("name") or "node")
                                    ndir = b10._safe_node_dir(pdir, folder)
                                    os.makedirs(ndir, exist_ok=True)
                                    if "diagram_content" in data and data["diagram_content"] is not None and str(data["diagram_content"]).strip():
                                        diag_fn = n.get("diagram_file") or "diagram.json"
                                        diag_path = os.path.join(ndir, os.path.basename(diag_fn))
                                        try:
                                            raw_diag_str, new_rev = b05._prepare_diagram_save(diag_path, str(data["diagram_content"]),
                                                                                          data.get("base_rev"), bool(data.get("force")))
                                        except b05.DiagramSaveRejected as rej:
                                            self._send_json(rej.status, dict(rej.body, node_id=nid))
                                            return
                                        n["diagram_file"] = diag_fn
                                        b05._keep_pre_upgrade_copy(diag_path, raw_diag_str)
                                        b05._write_text_safely(diag_path, raw_diag_str)
                                        saved_rev = new_rev
                                        # Also extract embedded sub_schematic objects from diagram.json and write physical sub_*.json files!
                                        try:
                                            parsed_diag = json.loads(raw_diag_str)
                                            if isinstance(parsed_diag, dict):
                                                if isinstance(parsed_diag.get("sub_assemblies"), list):
                                                    n["sub_assemblies"] = parsed_diag["sub_assemblies"]
                                                for p_item in (parsed_diag.get("parts") or []):
                                                    if isinstance(p_item, dict) and p_item.get("sub_file") and isinstance(p_item.get("sub_schematic"), dict):
                                                        s_fn = os.path.basename(str(p_item["sub_file"]))
                                                        if s_fn.endswith(".json"):
                                                            b05._write_text_safely(os.path.join(ndir, s_fn), json.dumps(p_item["sub_schematic"], indent=2))
                                        except Exception:
                                            pass
                                    if "sub_assemblies" in data and isinstance(data["sub_assemblies"], list):
                                        n["sub_assemblies"] = data["sub_assemblies"]
                                    if "sub_files_content" in data and isinstance(data["sub_files_content"], dict):
                                        for s_fn, s_body in data["sub_files_content"].items():
                                            clean_sfn = os.path.basename(str(s_fn))
                                            if clean_sfn.endswith(".json"):
                                                b05._write_text_safely(os.path.join(ndir, clean_sfn), str(s_body))
                                    if "ino_content" in data and data["ino_content"] is not None and n.get("ino_file"):
                                        b05._write_text_safely(os.path.join(ndir, os.path.basename(n["ino_file"])), str(data["ino_content"]), backups=False)
                                    if "pio_content" in data and data["pio_content"] is not None and n.get("pio_file"):
                                        b05._write_text_safely(os.path.join(ndir, os.path.basename(n["pio_file"])), str(data["pio_content"]), backups=False)
                                    if "toml_content" in data and data["toml_content"] is not None and n.get("toml_file"):
                                        b05._write_text_safely(os.path.join(ndir, os.path.basename(n["toml_file"])), str(data["toml_content"]), backups=False)
                                    break
                        cluster.save_project_tree(tree)
                        try:
                            b05.ensure_project_file(b05.get_active_project_dir())  # P129: keep the .sim index current (writes only on change)
                        except Exception:
                            pass
                        resp = cluster.build_full_tree_response()
                        if saved_rev is not None:
                            resp["saved_rev"] = saved_rev
                        self._send_json(200, resp)
                        return

                    if route == "/sim/tree/add_node":
                        raw_name = (data.get("name") or f"node_baru_{len(tree.get('nodes', [])) + 1}").strip()
                        safe_folder = re.sub(r"[^a-zA-Z0-9_\-]", "_", raw_name) or f"node_{int(time.time())}"
                        ndir = os.path.join(pdir, safe_folder)
                        os.makedirs(ndir, exist_ok=True)
                        used_targets = {n.get("target_key") for n in tree.get("nodes", [])}
                        default_target = data.get("target_key") or ""
                        if not default_target:
                            for cand_k in ("mega1", "mega2", "dk1", "mega4", "mega5", "mega6", "ext_flow"):
                                if cand_k not in used_targets:
                                    default_target = cand_k
                                    break
                            if not default_target:
                                default_target = "mega1"
                        new_node = {
                            "id": f"node_{int(time.time() * 1000)}",
                            "name": raw_name,
                            "folder": safe_folder,
                            "target_key": default_target,
                            "board_id": data.get("board_id") or "simide-arduino-mega",
                            "expanded": True,
                            "ino_file": "",
                            "companion_ino_file": "",
                            "diagram_file": "",
                            "pio_file": "",
                            "toml_file": "",
                        }
                        tree.setdefault("nodes", []).append(new_node)
                        tree["active_node_id"] = new_node["id"]
                        cluster.save_project_tree(tree)
                        self._send_json(200, cluster.build_full_tree_response())
                        return

                    if route == "/sim/tree/rename_node":
                        nid = str(data.get("node_id") or "")
                        new_name = (data.get("new_name") or "").strip()
                        if nid and new_name:
                            for n in tree.get("nodes", []):
                                if n.get("id") == nid:
                                    old_folder = n.get("folder") or ""
                                    new_folder = re.sub(r"[^a-zA-Z0-9_\-]", "_", new_name) or old_folder
                                    old_path = b10._safe_node_dir(pdir, old_folder)
                                    new_path = b10._safe_node_dir(pdir, new_folder)
                                    if old_folder and old_folder != new_folder and os.path.isdir(old_path) and not os.path.exists(new_path):
                                        try:
                                            os.rename(old_path, new_path)
                                            n["folder"] = new_folder
                                        except OSError:
                                            pass
                                    n["name"] = new_name
                                    break
                        cluster.save_project_tree(tree)
                        self._send_json(200, cluster.build_full_tree_response())
                        return

                    if route == "/sim/tree/delete_node":
                        nid = str(data.get("node_id") or "")
                        clear_only = bool(data.get("clear_only", False))
                        req_folder = str(data.get("folder") or "").strip()
                        if clear_only:
                            for n in tree.get("nodes", []):
                                if n.get("id") == nid:
                                    n["ino_file"] = ""
                                    n["companion_ino_file"] = ""
                                    n["diagram_file"] = ""
                                    n["pio_file"] = ""
                                    n["toml_file"] = ""
                                    break
                        else:
                            target_folders = set()
                            if req_folder:
                                target_folders.add(os.path.basename(req_folder))
                            for n in tree.get("nodes", []):
                                if n.get("id") == nid:
                                    nf = str(n.get("folder") or n.get("name") or "").strip()
                                    if nf:
                                        target_folders.add(os.path.basename(nf))
                                        target_folders.add(re.sub(r"[^a-zA-Z0-9_\-]", "_", nf))
                            for tf in target_folders:
                                if not tf or tf in (".", ".."):
                                    continue
                                ndir = b05.safe_join(pdir, tf)
                                if ndir and not tf.startswith(".") and os.path.isdir(ndir):
                                    try:
                                        shutil.rmtree(ndir, ignore_errors=True)
                                    except OSError:
                                        pass
                            tree["nodes"] = [n for n in tree.get("nodes", []) if n.get("id") != nid]
                            if tree.get("active_node_id") == nid:
                                tree["active_node_id"] = tree["nodes"][0]["id"] if tree["nodes"] else ""
                        cluster.save_project_tree(tree)
                        self._send_json(200, cluster.build_full_tree_response())
                        return

                    if route == "/sim/tree/delete_ino":
                        nid = str(data.get("node_id") or "")
                        filename = os.path.basename(str(data.get("filename") or ""))
                        if nid and filename:
                            for n in tree.get("nodes", []):
                                if n.get("id") == nid:
                                    folder = n.get("folder") or re.sub(r"[^a-zA-Z0-9_\-]", "_", n.get("name") or "node")
                                    ndir = b10._safe_node_dir(pdir, folder)
                                    fpath = os.path.join(ndir, filename)
                                    if os.path.isfile(fpath):
                                        try:
                                            os.remove(fpath)
                                        except OSError:
                                            pass
                                    del_set = set(n.get("deleted_ino_files") or [])
                                    del_set.add(filename)
                                    n["deleted_ino_files"] = list(del_set)
                                    n["ino_files"] = [x for x in (n.get("ino_files") or []) if isinstance(x, dict) and os.path.basename(str(x.get("filename") or "")) != filename]
                                    # If deleted file was active ino_file or companion_ino_file, promote next available .ino of same role if any
                                    remaining_on_disk = []
                                    if os.path.isdir(ndir):
                                        for efn in sorted(os.listdir(ndir)):
                                            if efn.lower().endswith(".ino") and efn not in del_set and efn != filename:
                                                remaining_on_disk.append(efn)
                                    if os.path.basename(n.get("ino_file") or "") == filename:
                                        next_mcu = ""
                                        for rfn in remaining_on_disk:
                                            r_role, _, _ = b40._classify_ino_role_and_board(rfn, "", n.get("board_id") or "simide-arduino-mega")
                                            if r_role == "mcu":
                                                next_mcu = rfn
                                                break
                                        n["ino_file"] = next_mcu
                                    if os.path.basename(n.get("companion_ino_file") or "") == filename:
                                        next_brg = ""
                                        for rfn in remaining_on_disk:
                                            r_role, _, _ = b40._classify_ino_role_and_board(rfn, "", n.get("board_id") or "simide-arduino-mega")
                                            if r_role == "bridge":
                                                next_brg = rfn
                                                break
                                        n["companion_ino_file"] = next_brg
                                    break
                            with cluster.lock:
                                cluster.loaded_inos.pop(filename, None)
                            cluster.save_project_tree(tree)
                        self._send_json(200, cluster.build_full_tree_response())
                        return

                    if route == "/sim/tree/set_active_ino":
                        nid = str(data.get("node_id") or "")
                        filename = os.path.basename(str(data.get("filename") or ""))
                        req_role = str(data.get("role") or "")
                        if nid and filename and data.get("main"):
                            # P119: user's explicit choice of the node's main firmware ("🎯 Main" in the firmware tree)
                            for n in tree.get("nodes", []):
                                if n.get("id") == nid:
                                    folder = n.get("folder") or re.sub(r"[^a-zA-Z0-9_\-]", "_", n.get("name") or "node")
                                    ndir = b10._safe_node_dir(pdir, folder)
                                    n["main_ino_user"] = filename
                                    n["ino_file"] = filename
                                    if n.get("companion_ino_file") == filename:
                                        n["companion_ino_file"] = ""
                                    try:
                                        with open(os.path.join(ndir, filename), encoding="utf-8", errors="replace") as fh:
                                            code = fh.read()
                                    except OSError:
                                        code = ""
                                    _, bid, clbl = b40._classify_ino_role_and_board(filename, code, n.get("board_id") or "simide-arduino-mega", False)
                                    lst = [x for x in (n.get("ino_files") or []) if isinstance(x, dict) and x.get("filename") != filename]
                                    for x in lst:
                                        if x.get("role") == "mcu":
                                            x["role"] = "bridge" if b40._ino_target(x.get("filename") or "", "")[0] else "mcu"
                                            x["active"] = False if x.get("role") == "mcu" else x.get("active", False)
                                    lst.append({"filename": filename, "role": "mcu", "board_id": bid, "chip_label": clbl, "active": True})
                                    n["ino_files"] = lst
                                    try:
                                        n["build_configs"] = b40._write_node_build_configs(ndir, n, filename, code, bid, os.path.basename(pdir))
                                    except OSError as exc:
                                        n["build_configs"] = {"error": str(exc)}
                                    break
                            cluster.save_project_tree(tree)
                            self._send_json(200, cluster.build_full_tree_response())
                            return
                        if nid and filename:
                            for n in tree.get("nodes", []):
                                if n.get("id") == nid:
                                    role, _, _ = b40._classify_ino_role_and_board(filename, "", n.get("board_id") or "simide-arduino-mega")
                                    eff_role = req_role if req_role in ("mcu", "bridge") else role
                                    if eff_role == "bridge":
                                        n["companion_ino_file"] = filename
                                    else:
                                        n["ino_file"] = filename
                                    break
                            cluster.save_project_tree(tree)
                        self._send_json(200, cluster.build_full_tree_response())
                        return

                    if route == "/sim/tree/select_file":
                        nid = str(data.get("node_id") or "")
                        slot = str(data.get("slot") or "")
                        filename = os.path.basename(str(data.get("filename") or ""))
                        content = str(data.get("content") or "")

                        if slot in ("dashboard_py", "config_json"):
                            ws_dir = b05.project_data_dir("server_workspace")
                            if filename and not filename.startswith("."):
                                with open(os.path.join(pdir, filename), "w", encoding="utf-8") as f:
                                    f.write(content)
                                dst_ws = os.path.join(ws_dir, "dashboard_config.json" if slot == "config_json" else filename)
                                with open(dst_ws, "w", encoding="utf-8") as f:
                                    f.write(content)
                                if slot == "dashboard_py":
                                    cluster.loaded_dashboard_py = dst_ws
                                    tree["dashboard_py_name"] = filename
                                else:
                                    cluster.loaded_config_json = dst_ws
                                    tree["config_json_name"] = filename
                            cluster.save_project_tree(tree)
                            self._send_json(200, cluster.build_full_tree_response())
                            return

                        for n in tree.get("nodes", []):
                            if n.get("id") == nid:
                                folder = n.get("folder") or re.sub(r"[^a-zA-Z0-9_\-]", "_", n.get("name") or "node")
                                n["folder"] = folder
                                ndir = b10._safe_node_dir(pdir, folder)
                                os.makedirs(ndir, exist_ok=True)
                                if filename:
                                    fpath = os.path.join(ndir, filename)
                                    with open(fpath, "w", encoding="utf-8") as f:
                                        f.write(content)
                                    if slot in ("ino", "companion_ino"):
                                        del_list = [x for x in (n.get("deleted_ino_files") or []) if x != filename]
                                        n["deleted_ino_files"] = del_list
                                        role, bid, clbl = b40._classify_ino_role_and_board(filename, content, n.get("board_id") or "simide-arduino-mega",
                                                                                       b40._node_has_real_avr_main(ndir, n, filename))
                                        if slot == "companion_ino" or role == "bridge":
                                            n["companion_ino_file"] = filename
                                            role = "bridge"
                                        elif n.get("main_ino_user") and n.get("main_ino_user") != filename:
                                            role = "mcu"  # P119: added next to the user's 🎯 Main firmware — main stays unchanged
                                        else:
                                            n["ino_file"] = filename
                                            role = "mcu"
                                            # P118: build configs follow the active main firmware (never overwriting hand edits)
                                            try:
                                                n["build_configs"] = b40._write_node_build_configs(ndir, n, filename, content, bid, os.path.basename(pdir))
                                            except OSError as exc:
                                                n["build_configs"] = {"error": str(exc)}
                                        cur_list = [x for x in (n.get("ino_files") or []) if isinstance(x, dict) and x.get("filename") != filename]
                                        cur_list.append({
                                            "filename": filename,
                                            "role": role,
                                            "board_id": bid,
                                            "chip_label": clbl,
                                            "active": True,
                                        })
                                        n["ino_files"] = cur_list
                                    elif slot == "diagram":
                                        n["diagram_file"] = filename
                                    elif slot == "pio":
                                        n["pio_file"] = filename
                                    elif slot == "toml":
                                        n["toml_file"] = filename
                                    elif slot.startswith("sub_"):
                                        sub_id = slot.replace("sub_diagram:", "").replace("sub_", "")
                                        subs = list(n.get("sub_assemblies") or [])
                                        found_sub = False
                                        for sa in subs:
                                            if isinstance(sa, dict) and (sa.get("id") == sub_id or sa.get("sub_file") == filename):
                                                sa["sub_file"] = filename
                                                found_sub = True
                                        if not found_sub:
                                            subs.append({"id": sub_id, "sub_file": filename, "title": filename})
                                        n["sub_assemblies"] = subs
                                tree["active_node_id"] = nid
                                break

                        cluster.save_project_tree(tree)
                        self._send_json(200, cluster.build_full_tree_response())
                        return

            if route == "/sim/set":
                node_key = data.get("node")
                updates = data.get("updates", {})
                if "dashboard_url" in data and data["dashboard_url"] and not b05.validate_dashboard_url(data["dashboard_url"]):
                    self._send_json(400, {"status": "error", "message": "dashboard_url must be http://127.0.0.1:<port> or http://localhost:<port>"})
                    return
                if node_key is not None and node_key not in b20.NODE_PORT_MAP:
                    self._send_json(400, {"status": "error", "message": f"Unknown node '{str(node_key)[:40]}'"})
                    return
                with cluster.lock:
                    if "sim_speed" in data:
                        cluster.sim_speed = max(0.1, min(50.0, float(data["sim_speed"])))
                    if "physics_enabled" in data:
                        cluster.physics_enabled = bool(data["physics_enabled"])
                    if "auto_post_enabled" in data:
                        cluster.auto_post_enabled = bool(data["auto_post_enabled"])
                    if "dashboard_url" in data and data["dashboard_url"]:
                        cluster.dashboard_url = str(data["dashboard_url"]).rstrip("/")
                    if node_key and node_key in b20.NODE_PORT_MAP and isinstance(updates, dict):
                        target = getattr(cluster, node_key)
                        target.update(updates)
                        now_rx = (
                            bool(target.get("uart_rx_connected", True))
                            and bool(target.get("uart_tx_connected", True))
                            and bool(target.get("uart_connected", True))
                            and not bool(target.get("manual_toren_invalid", False))
                        )
                        if not now_rx or not updates.get("toren_lt5_valid", 1):
                            target["toren_lt5_last_rx"] = 0.0
                            target["toren_lt5_valid"] = 0
                        else:
                            target["toren_lt5_last_rx"] = time.time()
                            target["toren_lt5_valid"] = 1
                        if node_key == "mega1":
                            cluster._step_mega1_failover(target, 0.0)
                if data.get("push_now", True):
                    cluster.push_all_nodes_to_dashboard()
                self._send_json(200, {"status": "success", "dashboard_url": cluster.dashboard_url})
                return

            if route == "/sim/command":
                node_key = data.get("node", "mega1")
                if node_key not in b20.NODE_PORT_MAP:
                    self._send_json(400, {"status": "error", "message": f"Unknown node '{str(node_key)[:40]}'"})
                    return
                code, resp = cluster.handle_node_command(node_key, data)
                cluster.push_all_nodes_to_dashboard()
                self._send_json(code, resp)
                return

            if route == "/sim/toolchain/status":
                self._send_json(200, b30.toolchain_status(str(data.get("board_id") or "")))
                return

            if route == "/sim/toolchain/setup":
                self._send_json(200, b30.start_toolchain_setup(str(data.get("board_id") or "")))
                return

            if route == "/sim/hostcxx/setup":
                self._send_json(200, b30.start_host_cxx_setup())
                return

            if route == "/sim/toolchain/job":
                job = b30._TOOLCHAIN_JOBS.get(str(data.get("job_id") or ""))
                self._send_json(200 if job else 404, dict(job) if job else {"status": "error", "message": "Job not found."})
                return

            if route == "/sim/lib/list":
                fw = data.get("firmware") if isinstance(data.get("firmware"), dict) else {}
                self._send_json(200, b40.list_installed_libraries(fw))
                return

            if route == "/sim/lib/uninstall":
                self._send_json(200, b40.uninstall_libraries(data.get("names") or []))
                return

            if route == "/sim/lib/resolve":
                self._send_json(200, b40.resolve_missing_libraries(str(data.get("code") or ""), data.get("missing_headers") or []))
                return

            if route == "/sim/lib/install":
                self._send_json(200, b40.install_libraries(data.get("libraries") or []))
                return

            if route == "/sim/avr/hex":
                self._send_json(200, b30.build_avr_hex(str(data.get("code") or ""), str(data.get("filename") or "sketch.ino"),
                                                   str(data.get("board_id") or "simide-arduino-mega"), bool(data.get("force"))))
                return
            if route == "/sim/hostfw/start":
                self._send_json(200, b30.start_host_firmware(str(data.get("code") or ""), str(data.get("filename") or "sketch.ino"),
                                                         str(data.get("board_id") or "simide-esp32-devkit-v1"), data.get("inputs") or {}, bool(data.get("force")),
                                                         bool(data.get("reuse")), str(data.get("id") or "main")))
                return
            if route == "/sim/hostfw/send":
                lines = list(data.get("lines") or []) + b30._hostfw_lines(data.get("inputs") or {})
                self._send_json(200, b30.send_host_firmware(lines, str(data.get("id") or "main")))
                return
            if route == "/sim/hostfw/events":
                self._send_json(200, b30.host_firmware_events(data.get("since") or 0, str(data.get("id") or "main")))
                return
            if route == "/sim/hostfw/link":
                self._send_json(200, b30.link_host_firmware(data.get("links") or []))
                return
            if route == "/sim/hostfw/stop":
                self._send_json(200, b30.stop_host_firmware(str(data["id"]) if data.get("id") else None))
                return

            if route == "/sim/compile":
                filename = str(data.get("filename") or "sketch.ino")
                board_id = str(data.get("board_id") or "simide-arduino-mega")
                code_str = str(data.get("code") or "")
                node_key = str(data.get("node") or "mega1")
                ws_dir = b10._server_ws_dir()
                os.makedirs(ws_dir, exist_ok=True)
                safe_name = os.path.basename(filename.replace("\\", "/"))
                saved_path = b05.safe_join(ws_dir, safe_name) if (safe_name and not safe_name.startswith(".")) else None
                if saved_path and not os.path.isdir(saved_path):
                    try:
                        with open(saved_path, "w", encoding="utf-8") as f:
                            f.write(code_str)
                    except OSError:
                        pass
                # P131: unchanged firmware (same board, file name and code) comes from the persistent compile cache;
                # the client asks for a real rebuild with "force": true.
                report = b30.analyze_and_compile_ino(filename, board_id, code_str, data.get("connections"), force_recompile=bool(data.get("force")))
                with cluster.lock:
                    cluster.loaded_inos[filename] = dict(report, code=code_str)
                    if report["status"] == "success" and report.get("thresholds") and node_key in b20.NODE_PORT_MAP:
                        target_node = getattr(cluster, node_key)
                        target_node.update(report["thresholds"])
                cluster.log_serial(
                    node_key if node_key in b20.NODE_PORT_MAP else "mega1",
                    "COMPILER",
                    f"Compile {filename} ({board_id}) -> {report['status'].upper()} ({len(report['errors'])} err, Flash {report['flash_pct']}%)",
                )
                self._send_json(200, report)
                return

            if route == "/sim/server/set_main_py":
                # The ONLY way main_py changes (user clicked "🎯 Set Main").
                ws_dir = b10._server_ws_dir()
                os.makedirs(ws_dir, exist_ok=True)
                raw_main = data.get("main_py")
                py_content = data.get("py_content")
                if not isinstance(raw_main, str) or not raw_main.strip():
                    self._send_json(400, {"status": "error", "message": "main_py (workspace-relative .py path) is required"})
                    return
                raw_main = raw_main.strip()
                main_abs = b05.safe_join(ws_dir, raw_main)
                if main_abs is None or b05._has_hidden_segment(raw_main):
                    self._send_json(400, {"status": "error", "message": "Unsafe main_py path (must stay inside the Server Workspace)"})
                    return
                if not main_abs.lower().endswith(".py"):
                    self._send_json(400, {"status": "error", "message": "main_py must be a .py file"})
                    return
                if isinstance(py_content, str) and len(py_content) > 0:
                    if os.path.isdir(main_abs):
                        self._send_json(400, {"status": "error", "message": "main_py points to a folder"})
                        return
                    os.makedirs(os.path.dirname(main_abs), exist_ok=True)
                    with open(main_abs, "w", encoding="utf-8") as wf:
                        wf.write(py_content)
                if not os.path.isfile(main_abs):
                    self._send_json(404, {"status": "error", "message": f"Main Python file not found in Server Workspace: {b10._normalize_ws_rel(raw_main)}"})
                    return
                rel_main = b05._rel_to(ws_dir, main_abs)
                entry_route = data.get("entry_route")
                upd = {"main_py": rel_main}
                if isinstance(entry_route, str):
                    upd["entry_route"] = entry_route.strip()
                    cluster.active_entry_route = entry_route.strip() or getattr(cluster, "active_entry_route", "")
                st = b10.save_server_state(ws_dir, **upd)
                cluster.loaded_dashboard_py = main_abs
                disc = b80.discover_and_generate_html_for_py(main_abs, ws_dir, b00.SIMIDE_BASE_DIR)
                self._send_json(200, {
                    "status": "success",
                    "main_py": st["main_py"],
                    "entry_route": st["entry_route"],
                    "routes": disc.get("routes", []),
                    "generated_files": disc.get("generated_files", []),
                    "kept_existing": disc.get("kept_existing", []),
                    "dependencies": disc.get("dependencies", []),
                    "template_folder": disc.get("template_folder", "templates"),
                    "static_folder": disc.get("static_folder", "static"),
                })
                return

            if route == "/sim/server/workspace":
                # Workspace sync never changes main_py (a posted "main_py" key is ignored).
                ws_dir = b10._server_ws_dir()
                sync_res = b70.sync_server_workspace_files_to_disk(ws_dir, data.get("folders"), data.get("files"), prune_missing=False)
                if isinstance(data.get("entry_route"), str):
                    er = data["entry_route"].strip()
                    b10.save_server_state(ws_dir, entry_route=er)
                    if er:
                        cluster.active_entry_route = er
                st = b10.load_server_state(ws_dir)
                self._send_json(200, {
                    "status": "success",
                    "main_py": st["main_py"],
                    "entry_route": st["entry_route"],
                    "rejected": sync_res.get("rejected", []),
                })
                return

            if route == "/sim/server/delete_file":
                ws_dir = b10._server_ws_dir()
                raw_p = str(data.get("path") or "").strip()
                abs_target = b05.safe_join(ws_dir, raw_p) if raw_p else None
                if abs_target is None or b05._has_hidden_segment(raw_p):
                    self._send_json(400, {"status": "error", "message": "Unsafe or empty path", "path": raw_p})
                    return
                rel_p = b05._rel_to(ws_dir, abs_target)
                deleted_ok = False
                if os.path.isfile(abs_target):
                    os.remove(abs_target)
                    deleted_ok = True
                elif os.path.isdir(abs_target):
                    shutil.rmtree(abs_target, ignore_errors=True)
                    deleted_ok = not os.path.exists(abs_target)
                # Also remove from legacy workspace_loaded if present
                legacy_target = b05.safe_join(os.path.join(b00.SIMIDE_BASE_DIR, "workspace_loaded"), rel_p)
                if legacy_target and os.path.isfile(legacy_target):
                    try:
                        os.remove(legacy_target)
                    except OSError:
                        pass
                st = b10.load_server_state(ws_dir)
                if st["main_py"] and (st["main_py"] == rel_p or st["main_py"].startswith(rel_p + "/")):
                    st = b10.save_server_state(ws_dir, main_py="")  # never pick another file automatically
                    cluster.loaded_dashboard_py = ""
                self._send_json(200, {"status": "success", "deleted": deleted_ok, "path": rel_p, "main_py": st["main_py"]})
                return

            if route == "/sim/server/offline_rewrite":
                html_in = data.get("html")
                if not isinstance(html_in, str):
                    self._send_json(400, {"status": "error", "message": "html (string) is required"})
                    return
                vendor_base = f"http://127.0.0.1:{self.server.server_address[1]}/assets/vendor"
                html_out, online_refs = b10.rewrite_html_offline(html_in, vendor_base)
                self._send_json(200, {"status": "ok", "html": html_out, "online_refs": online_refs})
                return

            if route == "/sim/qa/report":
                b10._store_qa_report(data)
                self._send_json(200, {"status": "ok", "stored": True})
                return

            if route == "/sim/layout/save_pdf":
                import base64
                base_d = os.path.dirname(os.path.abspath(b00.SIMIDE_BRIDGE_FILE))
                raw_fname = os.path.basename(str(data.get("filename") or "SimIDE_Layout.pdf").strip().replace("\\", "/"))
                if not raw_fname or raw_fname.startswith(".") or "\x00" in raw_fname:
                    raw_fname = "SimIDE_Layout.pdf"
                if not raw_fname.lower().endswith(".pdf"):
                    raw_fname += ".pdf"
                b64_str = str(data.get("pdf_base64") or "").strip()
                if "," in b64_str:
                    b64_str = b64_str.split(",", 1)[1]
                pdf_bytes = base64.b64decode(b64_str) if b64_str else b""
                node_name = os.path.basename(str(data.get("node_name") or "").strip().replace("\\", "/"))
                ask_directory = bool(data.get("ask_directory", False))
                custom_dir = str(data.get("custom_dir") or "").strip()

                exports_dir = b05.project_data_dir("exports_pdf")
                node_dir = (b05.resolve_project_rel(f"projects/{node_name}") or "") if (node_name and not node_name.startswith(".")) else ""
                default_dir = getattr(self.server, "last_pdf_save_dir", None)
                if not default_dir or not os.path.isdir(default_dir):
                    default_dir = node_dir if (node_dir and os.path.isdir(node_dir)) else exports_dir

                chosen_full_path = None
                if custom_dir:
                    # Only a folder inside the SimIDE project folder (relative path) is accepted from a request
                    custom_abs = b05.safe_join(base_d, custom_dir)
                    if custom_abs is None or b05._has_hidden_segment(custom_dir):
                        self._send_json(400, {"status": "error", "message": "custom_dir must be a relative folder inside the SimIDE project folder"})
                        return
                    os.makedirs(custom_abs, exist_ok=True)
                    chosen_full_path = os.path.join(custom_abs, raw_fname)
                    self.server.last_pdf_save_dir = custom_abs
                elif ask_directory:
                    if sys.platform == "darwin":
                        # File name and folder are passed as argv items, never interpolated into AppleScript
                        prompt_txt = "SimIDE CAD Plotter — Select folder and file name for the vector PDF:"
                        osa_scripts = [
                            [
                                "on run argv",
                                "tell application (path to frontmost application as text)",
                                "set f to choose file name with prompt (item 3 of argv) default name (item 1 of argv) default location (POSIX file (item 2 of argv))",
                                "return POSIX path of f",
                                "end tell",
                                "end run",
                            ],
                            [
                                "on run argv",
                                "return POSIX path of (choose file name with prompt (item 3 of argv) default name (item 1 of argv) default location (POSIX file (item 2 of argv)))",
                                "end run",
                            ],
                        ]
                        for script_lines in osa_scripts:
                            try:
                                osa_cmd = ["osascript"]
                                for ln in script_lines:
                                    osa_cmd += ["-e", ln]
                                proc = subprocess.run(
                                    osa_cmd + [raw_fname, default_dir, prompt_txt],
                                    capture_output=True,
                                    text=True,
                                    timeout=120
                                )
                                if proc.returncode == 0 and proc.stdout.strip():
                                    chosen_full_path = proc.stdout.strip()
                                    break
                                stderr_low = (proc.stderr or "").lower()
                                if "user canceled" in stderr_low or "-128" in stderr_low:
                                    self._send_json(200, {"status": "cancelled", "message": "User cancelled directory selection"})
                                    return
                            except Exception:
                                pass
                    elif sys.platform == "win32":
                        try:
                            # Folder and file name reach PowerShell through environment variables only
                            ps_cmd = (
                                "Add-Type -AssemblyName System.Windows.Forms; "
                                "$dlg = New-Object System.Windows.Forms.SaveFileDialog; "
                                "$dlg.InitialDirectory = $env:SIMIDE_PDF_DIR; "
                                "$dlg.FileName = $env:SIMIDE_PDF_NAME; "
                                "$dlg.Filter = 'PDF Vector Files (*.pdf)|*.pdf'; "
                                "if ($dlg.ShowDialog() -eq 'OK') { Write-Output $dlg.FileName } else { Write-Output 'CANCELLED' }"
                            )
                            ps_env = dict(os.environ, SIMIDE_PDF_DIR=default_dir, SIMIDE_PDF_NAME=raw_fname)
                            proc = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps_cmd], capture_output=True, text=True, timeout=120, env=ps_env)
                            out_s = (proc.stdout or "").strip()
                            if out_s == "CANCELLED":
                                self._send_json(200, {"status": "cancelled", "message": "User cancelled directory selection"})
                                return
                            elif out_s:
                                chosen_full_path = out_s
                        except Exception:
                            pass

                if chosen_full_path:
                    if not chosen_full_path.lower().endswith(".pdf"):
                        chosen_full_path += ".pdf"
                    target_dir = os.path.dirname(os.path.abspath(chosen_full_path))
                    os.makedirs(target_dir, exist_ok=True)
                    with open(chosen_full_path, "wb") as pf:
                        pf.write(pdf_bytes)
                    self.server.last_pdf_save_dir = target_dir
                    reveal_target = chosen_full_path
                    if data.get("reveal_in_finder", True):
                        try:
                            if sys.platform == "darwin":
                                subprocess.Popen(["open", "-R", reveal_target], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                            elif sys.platform == "win32":
                                subprocess.Popen(["explorer", f"/select,{reveal_target}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                        except Exception:
                            pass
                    self._send_json(200, {
                        "status": "success",
                        "filename": os.path.basename(chosen_full_path),
                        "export_path": chosen_full_path,
                        "node_pdf_path": chosen_full_path,
                        "rel_folder": chosen_full_path,
                        "bytes": len(pdf_bytes)
                    })
                    return

                # Default fallback if ask_directory was False or no GUI dialog available:
                export_path = os.path.join(exports_dir, raw_fname)
                with open(export_path, "wb") as pf:
                    pf.write(pdf_bytes)

                node_pdf_path = None
                if node_dir and os.path.isdir(node_dir):
                    node_pdf_path = os.path.join(node_dir, raw_fname)
                    with open(node_pdf_path, "wb") as nf:
                        nf.write(pdf_bytes)

                reveal_target = node_pdf_path or export_path
                if data.get("reveal_in_finder", True):
                    try:
                        if sys.platform == "darwin":
                            subprocess.Popen(["open", "-R", reveal_target], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                        elif sys.platform == "win32":
                            subprocess.Popen(["explorer", f"/select,{reveal_target}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    except Exception:
                        pass

                self._send_json(200, {
                    "status": "success",
                    "filename": raw_fname,
                    "export_path": export_path,
                    "node_pdf_path": node_pdf_path,
                    "rel_folder": f"projects/{node_name}/ & exports_pdf/" if node_pdf_path else "exports_pdf/",
                    "bytes": len(pdf_bytes)
                })
                return

            if route == "/sim/server/delete_folder":
                ws_dir = b10._server_ws_dir()
                raw_f = str(data.get("folder") or "").strip()
                abs_target = b05.safe_join(ws_dir, raw_f) if raw_f else None
                if abs_target is None or b05._has_hidden_segment(raw_f):
                    self._send_json(400, {"status": "error", "message": "Unsafe or empty folder", "folder": raw_f})
                    return
                rel_f = b05._rel_to(ws_dir, abs_target)
                deleted_ok = False
                if os.path.isdir(abs_target):
                    shutil.rmtree(abs_target, ignore_errors=True)
                    deleted_ok = not os.path.exists(abs_target)
                st = b10.load_server_state(ws_dir)
                if st["main_py"] and (st["main_py"] == rel_f or st["main_py"].startswith(rel_f + "/")):
                    st = b10.save_server_state(ws_dir, main_py="")  # never pick another file automatically
                    cluster.loaded_dashboard_py = ""
                self._send_json(200, {"status": "success", "deleted": deleted_ok, "folder": rel_f, "main_py": st["main_py"]})
                return

            if route == "/sim/open_browser":
                req_port = b05._as_int(data.get("port"), 5050)
                entry = str(data.get("entry_route") or "/")
                if not entry.startswith("/"):
                    entry = "/" + entry
                if data.get("url"):
                    target_url = b05.validate_loopback_browser_url(data.get("url"))
                else:
                    target_url = b05.validate_loopback_browser_url(f"http://127.0.0.1:{req_port}{entry}") if 1 <= req_port <= 65535 else None
                if not target_url:
                    self._send_json(400, {"status": "error", "message": "Only http(s) URLs on a loopback host (127.0.0.1 / localhost) can be opened."})
                    return
                if not cluster.dashboard_running or not b20.is_tcp_port_in_use(req_port):
                    st = b10.load_server_state(b10._server_ws_dir())
                    target_py = b05.safe_join(b10._server_ws_dir(), st["main_py"]) if st["main_py"] else None
                    if target_py and os.path.isfile(target_py):
                        b70.start_or_reload_dashboard_server(
                            cluster,
                            target_py,
                            preferred_port=req_port,
                            open_terminal=False,
                            open_browser=False,
                        )
                opened = False
                try:
                    if sys.platform == "darwin":
                        subprocess.Popen(["open", target_url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                        opened = True
                    elif sys.platform == "win32":
                        os.startfile(target_url)
                        opened = True
                except Exception:
                    pass
                if not opened:
                    try:
                        opened = bool(webbrowser.open(target_url, new=2))
                    except Exception:
                        opened = False
                self._send_json(200, {"status": "success", "opened": opened, "url": target_url})
                return

            if route == "/sim/dashboard/stop":
                # Only the dashboard SimIDE itself started can be stopped (no foreign process / port).
                req_port = b05._as_int(data.get("port"), 0)
                started_port = int(getattr(cluster, "_dashboard_started_port", 0) or 0)
                if req_port and started_port and req_port != started_port:
                    self._send_json(409, {
                        "status": "error",
                        "dashboard_running": cluster.dashboard_running,
                        "message": f"Port {req_port} was not started by SimIDE — the SimIDE dashboard runs on port {started_port}.",
                    })
                    return
                stopped = b70.stop_dashboard_server(cluster, started_port)
                self._send_json(200, {
                    "status": "success",
                    "dashboard_running": False,
                    "stopped": bool(stopped and started_port),
                    "message": "Python Dashboard Server stopped." if started_port else "No SimIDE dashboard was running.",
                })
                return

            if route == "/sim/dashboard/start":
                base_d = b00.SIMIDE_BASE_DIR
                ws_dir = b10._server_ws_dir()
                os.makedirs(ws_dir, exist_ok=True)

                # 1. Posted files land inside server_workspace only (safe_join); this never sets main_py.
                if data.get("folders") or data.get("files"):
                    b70.sync_server_workspace_files_to_disk(ws_dir, data.get("folders"), data.get("files"))
                if data.get("config_json_content"):
                    cfg_name = os.path.basename(str(data.get("config_json_name") or "dashboard_config.json").replace("\\", "/"))
                    cfg_path = b05.safe_join(ws_dir, cfg_name) if (cfg_name and not cfg_name.startswith(".")) else None
                    if cfg_path and not os.path.isdir(cfg_path):
                        with open(cfg_path, "w", encoding="utf-8") as f:
                            f.write(str(data["config_json_content"]))
                        cluster.loaded_config_json = cfg_path
                if data.get("dashboard_py_content") and data.get("dashboard_py_name"):
                    py_name = os.path.basename(str(data.get("dashboard_py_name")).replace("\\", "/"))
                    py_path = b05.safe_join(ws_dir, py_name) if (py_name.lower().endswith(".py") and not py_name.startswith(".")) else None
                    if py_path and not os.path.isdir(py_path):
                        with open(py_path, "w", encoding="utf-8") as f:
                            f.write(str(data["dashboard_py_content"]))
                if isinstance(data.get("entry_route"), str) and data.get("entry_route").strip():
                    b10.save_server_state(ws_dir, entry_route=data["entry_route"].strip())
                    cluster.active_entry_route = data["entry_route"].strip()

                # 2. The persisted main_py (set only by "🎯 Set Main") is the one and only start target.
                st = b10.load_server_state(ws_dir)
                if not st["main_py"]:
                    self._send_json(409, {"status": "error", "dashboard_running": False, "message": "No main Python file selected — use 🎯 Set Main"})
                    return
                target_py = b05.safe_join(ws_dir, st["main_py"])
                if not target_py or not os.path.isfile(target_py):
                    self._send_json(404, {
                        "status": "error",
                        "dashboard_running": False,
                        "main_py": st["main_py"],
                        "message": f"Main Python file not found in Server Workspace: {st['main_py']} — use 🎯 Set Main",
                    })
                    return
                req_port = b05._as_int(data.get("port"), 5050)
                if not (1024 <= req_port <= 65535) or req_port == self.server.server_address[1]:
                    self._send_json(400, {"status": "error", "dashboard_running": False, "message": f"Invalid dashboard port {req_port}"})
                    return
                cluster.loaded_dashboard_py = target_py
                disc = b80.discover_and_generate_html_for_py(target_py, ws_dir, base_d)

                # Stop the previous SimIDE dashboard instance (only the one SimIDE started)
                if cluster.dashboard_running or getattr(cluster, "_dashboard_started_port", 0):
                    b70.stop_dashboard_server(cluster, 0)
                    time.sleep(0.15)

                ok_start, msg_start, durl = b70.start_or_reload_dashboard_server(
                    cluster,
                    target_py,
                    preferred_port=req_port,
                    open_terminal=bool(data.get('open_terminal', False)),
                    open_browser=bool(data.get('open_browser', False)),
                )
                self._send_json(200 if ok_start else 500, {
                    "status": "success" if ok_start else "error",
                    "dashboard_running": ok_start,
                    "dashboard_url": durl,
                    "main_py": st["main_py"],
                    "entry_route": st["entry_route"],
                    "loaded_dashboard_py": target_py,
                    "loaded_config_json": cluster.loaded_config_json,
                    "generated_files": disc.get("generated_files", []),
                    "message": msg_start,
                })
                return

            if route == "/sim/project/load":
                # Legacy import flow: files are copied into server_workspace (never outside), main_py is untouched.
                ws_dir = b10._server_ws_dir()
                os.makedirs(ws_dir, exist_ok=True)
                loaded_summary = {"dashboard_started": False, "dashboard_url": cluster.dashboard_url, "inos": []}

                def _contained_input_file(p):
                    p = str(p or "").strip()
                    if not p:
                        return None
                    if not os.path.isabs(p):  # logical project path first (flat/nested, Request 51)
                        cand = b05.resolve_project_rel(p)
                        if cand and os.path.isfile(cand):
                            return cand
                    for root in (b05.get_active_project_dir(), b00.SIMIDE_BASE_DIR):  # active project first (Request 48)
                        cand = os.path.realpath(p) if os.path.isabs(p) else b05.safe_join(root, p)
                        if cand and b05._path_is_within(cand, root) and os.path.isfile(cand):
                            return cand
                    return None

                if data.get("config_json_content"):
                    cfg_name = os.path.basename(str(data.get("config_json_name") or "dashboard_config.json").replace("\\", "/"))
                    cfg_path = b05.safe_join(ws_dir, cfg_name) if (cfg_name and not cfg_name.startswith(".")) else None
                    if cfg_path and not os.path.isdir(cfg_path):
                        with open(cfg_path, "w", encoding="utf-8") as f:
                            f.write(str(data["config_json_content"]))
                        cluster.loaded_config_json = cfg_path
                elif data.get("config_json_path"):
                    src_cfg = _contained_input_file(data.get("config_json_path"))
                    if src_cfg:
                        dst_cfg = os.path.join(ws_dir, "dashboard_config.json")
                        if os.path.realpath(src_cfg) != os.path.realpath(dst_cfg):
                            shutil.copy2(src_cfg, dst_cfg)
                        cluster.loaded_config_json = dst_cfg

                dash_path_to_load = None
                if data.get("dashboard_py_content"):
                    py_name = os.path.basename(str(data.get("dashboard_py_name") or "dashboard_imported.py").replace("\\", "/"))
                    if not py_name.lower().endswith(".py") or py_name.startswith("."):
                        py_name = "dashboard_imported.py"
                    dash_path_to_load = b05.safe_join(ws_dir, py_name)
                    if dash_path_to_load and not os.path.isdir(dash_path_to_load):
                        with open(dash_path_to_load, "w", encoding="utf-8") as f:
                            f.write(str(data["dashboard_py_content"]))
                elif data.get("dashboard_py_path"):
                    dash_path_to_load = _contained_input_file(data.get("dashboard_py_path"))

                if dash_path_to_load and os.path.isfile(dash_path_to_load):
                    cluster.loaded_dashboard_py = dash_path_to_load
                    if data.get("auto_start_dashboard", True):
                        if cluster.dashboard_running or getattr(cluster, "_dashboard_started_port", 0):
                            b70.stop_dashboard_server(cluster, 0)
                            time.sleep(0.15)
                        ok_start, msg_start, durl = b70.start_or_reload_dashboard_server(
                            cluster,
                            dash_path_to_load,
                            preferred_port=b05._as_int(data.get("port"), 5050),
                            open_terminal=bool(data.get("open_terminal", True)),
                            open_browser=bool(data.get("open_browser", False)),
                        )
                        loaded_summary["dashboard_started"] = ok_start
                        loaded_summary["dashboard_message"] = msg_start
                        loaded_summary["dashboard_url"] = durl

                ino_items = data.get("ino_files") or []
                for item in ino_items:
                    if not isinstance(item, dict):
                        continue
                    fn = os.path.basename(str(item.get("filename") or "firmware.ino").replace("\\", "/"))
                    b_id = item.get("board_id") or "wokwi-arduino-mega"
                    content = item.get("content")
                    if content is None and item.get("path"):
                        src_ino = _contained_input_file(item.get("path"))
                        if src_ino:
                            with open(src_ino, "r", encoding="utf-8", errors="ignore") as f:
                                content = f.read()
                    if content is not None:
                        rep = b30.analyze_and_compile_ino(fn, b_id, content)
                        with cluster.lock:
                            cluster.loaded_inos[fn] = dict(rep, code=content)
                        loaded_summary["inos"].append({
                            "filename": fn,
                            "board_id": b_id,
                            "code": content,
                            "report": rep,
                        })

                self._send_json(200, {"status": "success", "bridge_version": b20.BRIDGE_VERSION, "loaded": loaded_summary})
                return

            if route == "/sim/rfc2217":
                node_key = data.get("node", "mega1")
                mode = data.get("mode", "INTERNAL")
                if node_key not in b20.NODE_PORT_MAP:
                    self._send_json(400, {"status": "error", "message": f"Unknown node '{str(node_key)[:40]}'"})
                    return
                if mode == "INTERNAL":
                    with cluster.lock:
                        getattr(cluster, node_key)["execution_mode"] = "INTERNAL"
                    self._send_json(200, {"status": "success", "mode": "INTERNAL"})
                else:
                    ok, msg = cluster.connect_rfc2217(node_key, data.get("host", "127.0.0.1"), b05._as_int(data.get("port"), 4001))
                    self._send_json(200 if ok else 400, {"status": "success" if ok else "error", "message": msg})
                return

            self._send_json(404, {"status": "error", "message": "Not found"})

    srv = ThreadingHTTPServer(("127.0.0.1", control_port), SimControlHandler)
    srv.daemon_threads = True
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv


# Later parts, imported at the end so import order stays b00 → b05 → … → b80 (names are only used inside functions).
from bridge_parts import b70_flask_shim_and_dashboard_hook as b70  # noqa: E402
from bridge_parts import b80_runner as b80  # noqa: E402
