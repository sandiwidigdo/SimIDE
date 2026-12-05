# SimIDE bridge part (P140): stdlib Flask shim and non-invasive dashboard hook.
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import sys, os
import datetime
import importlib.util
import json
import re
import threading
import time
import types
import webbrowser
import shutil
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
import traceback
from bridge_parts import b00_core as b00
from bridge_parts import b05_project_files as b05
from bridge_parts import b10_offline_server_state_qa as b10
from bridge_parts import b20_boards_and_compiler as b20
from bridge_parts import b50_gpio_matrix_and_cluster as b50


# ============================================================================
#  ZERO-DEPENDENCY STDLIB FLASK SHIM (Fallback jika Flask belum ter-install)
# ============================================================================
def _ensure_flask_or_stdlib_shim(force_shim: bool = False):
    if not force_shim:
        try:
            from flask import Flask, render_template_string, jsonify, request, session, redirect, url_for, Response  # noqa: F401
            _test_app = Flask("_simide_test")
            import werkzeug.serving  # noqa: F401
            import jinja2  # noqa: F401
            return
        except Exception:
            pass
    for k in list(sys.modules.keys()):
        if k.split(".")[0] in ("flask", "werkzeug", "jinja2", "markupsafe", "itsdangerous", "click", "blinker"):
            sys.modules.pop(k, None)

    tls = threading.local()

    class _SessionDict(dict):
        permanent = True

    # Not pre-authenticated: SimIDE's before_request hook signs in trusted loopback requests only.
    _global_session = _SessionDict()

    class _RequestProxy:
        @property
        def path(self):
            return getattr(tls, "path", "/")

        @property
        def json(self):
            return getattr(tls, "json", None)

        @property
        def is_json(self):
            return getattr(tls, "is_json", False)

        @property
        def remote_addr(self):
            return getattr(tls, "remote_addr", "127.0.0.1")

        @property
        def args(self):
            return getattr(tls, "args", {})

        @property
        def headers(self):
            return getattr(tls, "headers", None) or {}

        @property
        def method(self):
            return getattr(tls, "method", "GET")

        @property
        def data(self):
            return getattr(tls, "raw", b"")

        def get_json(self, force=False, silent=False, cache=True):
            return getattr(tls, "json", None)

    class Response:
        def __init__(self, body="", status=200, mimetype="text/html", headers=None):
            self.body = body
            self.status_code = status
            self.mimetype = mimetype
            self.headers = dict(headers or {})

    class _MiniFlask:
        def __init__(self, name, template_folder="templates", static_folder="static", static_url_path=None, **kwargs):
            self.name = name
            self.template_folder = template_folder or "templates"
            self.static_folder = static_folder or "static"
            self.static_url_path = static_url_path or ("/" + os.path.basename(self.static_folder.replace("\\", "/").strip("/")))
            self.secret_key = ""
            self.permanent_session_lifetime = 86400
            self.debug = False
            self._routes = []
            self.view_functions = {}
            self._before_request_funcs = []
            self._after_request_funcs = []

        def before_request(self, f):
            self._before_request_funcs.append(f)
            return f

        def after_request(self, f):
            self._after_request_funcs.append(f)
            return f

        def route(self, rule, methods=None):
            methods = [m.upper() for m in (methods or ["GET"])]
            pattern = re.sub(r"<([a-zA-Z0-9_]+)>", r"(?P<\1>[^/]+)", rule)
            regex = re.compile("^" + pattern + "$")

            def decorator(f):
                self.view_functions[f.__name__] = f
                self._routes.append((regex, methods, f, f.__name__, rule))
                return f
            return decorator

        def run(self, host="127.0.0.1", port=5000, debug=False, use_reloader=False, threaded=True, **kwargs):
            app_ref = self
            if not b05._is_loopback_hostname(host):
                try:
                    print(f"🛡️  [SimIDE] Dashboard bound to 127.0.0.1 instead of {host} (loopback only).")
                except Exception:
                    pass
            host = "127.0.0.1"

            def _cors_headers(origin):
                if origin and b05._is_loopback_origin(origin):
                    return {
                        "Access-Control-Allow-Origin": origin,
                        "Vary": "Origin",
                        "Access-Control-Allow-Headers": "Content-Type,Authorization",
                        "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
                    }
                return {}

            class _Handler(BaseHTTPRequestHandler):
                def log_message(self, fmt, *args):
                    pass

                def _dispatch(self, method):
                    if getattr(app_ref, "_stopped", False):
                        self.send_response(503)
                        self.send_header("Content-Type", "text/plain; charset=utf-8")
                        self.end_headers()
                        self.wfile.write(b"503 Service Unavailable - Server is STOPPED in SimIDE.")
                        return
                    parsed = urlparse(self.path)
                    tls.path = parsed.path
                    tls.remote_addr = self.client_address[0] if self.client_address else "127.0.0.1"
                    tls.headers = self.headers
                    tls.method = method
                    tls.raw = b""
                    qs = parse_qs(parsed.query)
                    tls.args = {k: v[0] for k, v in qs.items()}
                    tls.json = None
                    tls.is_json = False

                    if parsed.path.startswith(b05.SIMIDE_VENDOR_ROUTE) and method == "GET":
                        vendor_f = b05._vendor_file_for(parsed.path[len(b05.SIMIDE_VENDOR_ROUTE):])
                        body_v = b"Not found"
                        if vendor_f:
                            with open(vendor_f, "rb") as vf:
                                body_v = vf.read()
                        self.send_response(200 if vendor_f else 404)
                        self.send_header("Content-Type", b05._guess_mime(vendor_f) if vendor_f else "text/plain; charset=utf-8")
                        self.send_header("Content-Length", str(len(body_v)))
                        self.end_headers()
                        self.wfile.write(body_v)
                        return

                    if method in ("POST", "PUT"):
                        length = b05._as_int(self.headers.get("Content-Length", "0"), -1)
                        if length < 0 or length > b05.SIMIDE_MAX_BODY_BYTES:
                            self.send_response(413 if length > b05.SIMIDE_MAX_BODY_BYTES else 400)
                            self.send_header("Content-Length", "0")
                            self.end_headers()
                            return
                        raw_b = self.rfile.read(length) if length > 0 else b""
                        tls.raw = raw_b
                        raw = raw_b.decode("utf-8", errors="ignore")
                        ctype = self.headers.get("Content-Type", "")
                        if "application/json" in ctype or raw.startswith("{"):
                            try:
                                tls.json = json.loads(raw) if raw else {}
                                tls.is_json = True
                            except json.JSONDecodeError:
                                tls.json = None

                    for bf in getattr(app_ref, "_before_request_funcs", []):
                        try:
                            early_resp = bf()
                            if early_resp is not None:
                                if isinstance(early_resp, Response):
                                    raw_b = early_resp.body.encode("utf-8") if isinstance(early_resp.body, str) else early_resp.body
                                    self.send_response(early_resp.status_code)
                                    self.send_header("Content-Type", early_resp.mimetype)
                                    for hk, hv in early_resp.headers.items():
                                        self.send_header(hk, hv)
                                    self.send_header("Content-Length", str(len(raw_b)))
                                    self.end_headers()
                                    self.wfile.write(raw_b)
                                    return
                        except Exception:
                            pass

                    for regex, allowed_methods, func, fname, _ in app_ref._routes:
                        m = regex.match(parsed.path)
                        if m and method in allowed_methods:
                            active_fn = app_ref.view_functions.get(fname, func)
                            try:
                                res = active_fn(**m.groupdict())
                            except Exception as exc:
                                try:
                                    traceback.print_exc()
                                except Exception:
                                    pass
                                res = Response(f"500 Internal Server Error ({type(exc).__name__}) in route {parsed.path}", status=500, mimetype="text/plain; charset=utf-8")
                            status = 200
                            headers = _cors_headers(self.headers.get("Origin"))
                            mimetype = "text/html; charset=utf-8"
                            if isinstance(res, tuple):
                                body_obj, status = res[0], res[1]
                            else:
                                body_obj = res

                            if not isinstance(body_obj, Response):
                                body_obj = Response(body_obj, status=status, mimetype=mimetype, headers=headers)
                            else:
                                body_obj.status_code = status if status != 200 else body_obj.status_code
                            for af in app_ref._after_request_funcs:
                                try:
                                    body_obj = af(body_obj) or body_obj
                                except Exception:
                                    pass
                            if isinstance(body_obj, Response):
                                status = body_obj.status_code
                                mimetype = body_obj.mimetype
                                headers.update(body_obj.headers)
                                if hasattr(body_obj.body, "__iter__") and not isinstance(body_obj.body, (bytes, str)):
                                    raw_bytes = "".join(
                                        chunk.decode("utf-8") if isinstance(chunk, bytes) else str(chunk)
                                        for chunk in body_obj.body
                                    ).encode("utf-8")
                                elif isinstance(body_obj.body, bytes):
                                    raw_bytes = body_obj.body
                                else:
                                    raw_bytes = str(body_obj.body).encode("utf-8")
                            elif isinstance(body_obj, bytes):
                                raw_bytes = body_obj
                            else:
                                raw_bytes = str(body_obj).encode("utf-8")

                            if str(mimetype).lower().startswith("text/html"):
                                try:
                                    raw_bytes = b10.rewrite_html_bytes_offline(raw_bytes, mimetype, b05.SIMIDE_VENDOR_ROUTE)
                                except Exception:
                                    pass
                            self.send_response(status)
                            self.send_header("Content-Type", mimetype)
                            for hk, hv in headers.items():
                                self.send_header(hk, hv)
                            self.send_header("Content-Length", str(len(raw_bytes)))
                            self.end_headers()
                            self.wfile.write(raw_bytes)
                            return

                    if method == "GET":
                        req_rel = parsed.path.lstrip("/")
                        ws_d = b10._server_ws_dir()
                        mod_file = getattr(sys.modules.get("dashboard_mod"), "__file__", "") or ""
                        mod_dir = os.path.dirname(os.path.abspath(mod_file)) if mod_file else ws_d
                        resolved_static = b80.resolve_workspace_file_link(req_rel, mod_dir, ws_d, getattr(app_ref, "static_folder", "static"))
                        if resolved_static and os.path.isfile(resolved_static):
                            ext = os.path.splitext(resolved_static)[1].lower()
                            mime_map = {
                                ".css": "text/css; charset=utf-8",
                                ".js": "application/javascript; charset=utf-8",
                                ".json": "application/json; charset=utf-8",
                                ".html": "text/html; charset=utf-8",
                                ".htm": "text/html; charset=utf-8",
                                ".svg": "image/svg+xml",
                                ".png": "image/png",
                                ".jpg": "image/jpeg",
                                ".jpeg": "image/jpeg",
                                ".ico": "image/x-icon",
                            }
                            ctype = mime_map.get(ext, "application/octet-stream")
                            try:
                                with open(resolved_static, "rb") as sf:
                                    raw_b = sf.read()
                                if ctype.startswith("text/html"):
                                    raw_b = b10.rewrite_html_bytes_offline(raw_b, ctype, b05.SIMIDE_VENDOR_ROUTE)
                                self.send_response(200)
                                self.send_header("Content-Type", ctype)
                                for hk, hv in _cors_headers(self.headers.get("Origin")).items():
                                    self.send_header(hk, hv)
                                self.send_header("Content-Length", str(len(raw_b)))
                                self.end_headers()
                                self.wfile.write(raw_b)
                                return
                            except OSError:
                                pass

                    self.send_response(404)
                    self.send_header("Content-Length", "0")
                    self.end_headers()

                def do_GET(self):
                    self._dispatch("GET")

                def do_POST(self):
                    self._dispatch("POST")

                def do_PUT(self):
                    self._dispatch("PUT")

                def do_OPTIONS(self):
                    self.send_response(204)
                    for hk, hv in _cors_headers(self.headers.get("Origin")).items():
                        self.send_header(hk, hv)
                    self.send_header("Content-Length", "0")
                    self.end_headers()

            ThreadingHTTPServer.allow_reuse_address = True
            srv = ThreadingHTTPServer((host, port), _Handler)
            srv.daemon_threads = True
            app_ref._stopped = False
            app_ref._http_server = srv
            try:
                srv.serve_forever()
            except Exception:
                pass

    flask_mod = types.ModuleType("flask")
    flask_mod.Flask = _MiniFlask
    flask_mod.render_template_string = lambda s, **kw: Response(s, mimetype="text/html; charset=utf-8")
    flask_mod.jsonify = lambda obj=None, **kw: Response(json.dumps(obj if obj is not None else kw), mimetype="application/json")
    flask_mod.request = _RequestProxy()
    flask_mod.session = _global_session
    flask_mod.redirect = lambda url: Response("", status=302, headers={"Location": url})
    def _url_for(endpoint, **values):
        if endpoint == "static":
            app_obj = getattr(sys.modules.get("dashboard_mod"), "app", None)
            static_url = getattr(app_obj, "static_url_path", None) or "/static"
            return f"{static_url.rstrip('/')}/{str(values.get('filename') or '').lstrip('/')}"
        return "/" if endpoint == "login_page" else f"/{endpoint.replace('_page', '')}"

    flask_mod.url_for = _url_for

    def _render_template(template_name, **kw):
        ws_d = b10._server_ws_dir()
        mod_obj = sys.modules.get("dashboard_mod")
        mod_file = getattr(mod_obj, "__file__", "") or ""
        mod_dir = os.path.dirname(os.path.abspath(mod_file)) if mod_file else ws_d
        app_obj = getattr(mod_obj, "app", None)
        tpl_folder = getattr(app_obj, "template_folder", None) or "templates"
        resolved = b80.resolve_workspace_file_link(template_name, mod_dir, ws_d, tpl_folder)
        if resolved and os.path.isfile(resolved):
            with open(resolved, "r", encoding="utf-8", errors="ignore") as tf:
                return Response(tf.read(), mimetype="text/html; charset=utf-8")
        return Response(b10._missing_template_page(str(template_name), getattr(tls, "path", "")), status=404, mimetype="text/html; charset=utf-8")

    def _send_from_directory(directory, path, **kw):
        ws_d = b10._server_ws_dir()
        mod_obj = sys.modules.get("dashboard_mod")
        mod_file = getattr(mod_obj, "__file__", "") or ""
        mod_dir = os.path.dirname(os.path.abspath(mod_file)) if mod_file else ws_d
        clean_p = str(path or "")
        resolved = None
        dir_s = str(directory or "")
        if dir_s and os.path.isabs(dir_s):
            # Absolute directory (e.g. os.path.join(app.root_path, "static")): must itself be inside the workspace
            if b05._path_is_within(dir_s, ws_d):
                resolved = b05.safe_join(dir_s, clean_p)
        else:
            clean_dir = dir_s.replace("\\", "/").strip("/")
            rel_comb = f"{clean_dir}/{clean_p}" if clean_dir else clean_p
            if b05.safe_join(ws_d, rel_comb) is not None:
                resolved = b80.resolve_workspace_file_link(rel_comb, mod_dir, ws_d, clean_dir)
        rel_comb = clean_p
        if resolved and os.path.isfile(resolved) and b05._path_is_within(resolved, ws_d):
            ext = os.path.splitext(resolved)[1].lower()
            ctype = "text/html; charset=utf-8" if ext in (".html", ".htm") else ("text/css; charset=utf-8" if ext == ".css" else ("application/javascript; charset=utf-8" if ext == ".js" else "application/octet-stream"))
            with open(resolved, "rb") as rf:
                body_b = rf.read()
            return Response(body_b.decode("utf-8", errors="ignore") if "text" in ctype or "javascript" in ctype else body_b, mimetype=ctype)
        return Response(f"File not found: {rel_comb}", status=404, mimetype="text/plain")

    def _send_file(path_or_file, **kw):
        if hasattr(path_or_file, "read"):
            return Response(path_or_file.read(), mimetype=kw.get("mimetype", "application/octet-stream"))
        p = str(path_or_file)
        if os.path.isabs(p):
            ws_d = b10._server_ws_dir()
            if not b05._path_is_within(p, ws_d):
                return Response("File not found", status=404, mimetype="text/plain")
            return _send_from_directory(os.path.dirname(p), os.path.basename(p), **kw)
        return _send_from_directory("", p, **kw)

    flask_mod.render_template = _render_template
    flask_mod.send_from_directory = _send_from_directory
    flask_mod.send_file = _send_file
    flask_mod.Response = Response
    sys.modules["flask"] = flask_mod


# ============================================================================
#  HOOK NON-INVASIF UNTUK DASHBOARD_V13_36.PY (Tanpa Mengubah File Asli)
# ============================================================================
def install_dashboard_local_routing_hook():
    orig_request = b10.requests.Session.request

    def _patched_request(self, method, url, *args, **kwargs):
        try:
            parsed = urlparse(url)
            host = (parsed.hostname or "").lower()
            if host in b20.HOSTNAME_TO_PORT and (parsed.port in (80, None)):
                new_port = b20.HOSTNAME_TO_PORT[host]
                new_netloc = f"127.0.0.1:{new_port}"
                url = parsed._replace(netloc=new_netloc).geturl()
        except Exception:
            pass
        return orig_request(self, method, url, *args, **kwargs)

    b10.requests.Session.request = _patched_request


_GLOBAL_ACTIVE_SERVERS = []

def load_and_start_dashboard(
    dashboard_path: str,
    port: int = 5050,
    cluster: b50.VirtualSmartFactoryCluster = None,
    isolate_logs: bool = True,
    mute_telegram: bool = True,
):
    _ensure_flask_or_stdlib_shim()
    install_dashboard_local_routing_hook()
    script_dir = os.path.dirname(os.path.abspath(dashboard_path))
    ws_root_dir = b10._server_ws_dir()
    for cand_sys_d in (script_dir, ws_root_dir):
        if cand_sys_d and os.path.isdir(cand_sys_d) and cand_sys_d not in sys.path:
            sys.path.insert(0, cand_sys_d)
    if os.path.isdir(ws_root_dir):
        for r_d, sub_dirs, r_files in os.walk(ws_root_dir):
            if any(fn.endswith(".py") for fn in r_files) and r_d not in sys.path:
                sys.path.insert(0, r_d)
    try:
        os.chdir(script_dir)
    except OSError:
        pass
    spec = importlib.util.spec_from_file_location("dashboard_mod", dashboard_path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules["dashboard_mod"] = mod
    try:
        spec.loader.exec_module(mod)
    except (ImportError, ModuleNotFoundError, AttributeError):
        try:
            print("ℹ️  [FLASK-FALLBACK] Menggunakan Built-in Pure-Python Flask Server (Zero-Dependency Mode)...")
        except Exception:
            pass
        _ensure_flask_or_stdlib_shim(force_shim=True)
        mod = importlib.util.module_from_spec(spec)
        sys.modules["dashboard_mod"] = mod
        spec.loader.exec_module(mod)

    # 1. Isolasi folder log simulasi ke dalam subfolder Add-on (`logs_sim/`) agar folder utama PumpDashboard tetap bersih
    if isolate_logs:
        # Dashboard logs belong to the active project (Permintaan 51)
        sim_log_dir = b05.project_data_dir("logs_sim")
        sim_arch_dir = os.path.join(sim_log_dir, "archive")
        os.makedirs(sim_log_dir, exist_ok=True)
        os.makedirs(sim_arch_dir, exist_ok=True)
        mod.LOG_DIR = sim_log_dir
        mod.LOG_ARCHIVE_DIR = sim_arch_dir
        mod.CHART_HISTORY_FILE = os.path.join(sim_log_dir, "chart_history.json")
        try:
            print(f"🛡️  [LOG ISOLATION] Simulation logs go to: {sim_log_dir} (the real 'logs/' folder is untouched)")
        except Exception:
            pass

    # 2. Intercept Telegram di memori agar pengujian alarm/failover tidak mengirim spam ke grup Telegram nyata
    if mute_telegram:
        def _intercepted_telegram(node_key, message):
            ts = datetime.datetime.now().strftime("%H:%M:%S")
            entry = f"[{ts}] [{node_key}] {message}"
            if cluster:
                cluster.muted_telegram_logs.append(entry)
                cluster.log_serial(
                    node_key if node_key in b20.NODE_PORT_MAP else "mega1",
                    "TELEGRAM_MUTED",
                    f"🔕 (Held back to avoid group spam) {message}",
                )
            try:
                print(f"🔕 [SIM-TELEGRAM-MUTED] [{node_key}] {message}")
            except Exception:
                pass

        mod._send_telegram_blocking = _intercepted_telegram
        mod.send_telegram_message = lambda node_key, message, force=False: _intercepted_telegram(node_key, message)
        try:
            print("🛡️  [TELEGRAM GUARD] Telegram notifications intercepted by the simulator (Telegram group protected from test alarms)")
        except Exception:
            pass

    if hasattr(mod, "receive_data") and cluster is not None:
        _orig_receive_data = mod.receive_data
        def _sim_guarded_receive_data(*a, **kw):
            try:
                req_json = mod.request.json
                if isinstance(req_json, dict) and cluster.block_external_esp_posts:
                    # Hanya terima paket dari SimIDE — Microcontroller & IoT Simulation / Bridge
                    if not req_json.get("_from_wokwi_sim"):
                        return mod.jsonify({"status": "ignored_external_device_during_sim"}), 200
            except Exception:
                pass
            return _orig_receive_data(*a, **kw)
        mod.receive_data = _sim_guarded_receive_data
        # Update route handler reference if already registered in Flask view_functions
        if hasattr(mod.app, "view_functions") and "receive_data" in mod.app.view_functions:
            mod.app.view_functions["receive_data"] = _sim_guarded_receive_data

    def _flask_attr(name):
        fm = sys.modules.get("flask")
        return getattr(fm, name, None) or getattr(mod, name, None)

    try:
        if hasattr(mod.app, "config") and hasattr(mod.app.config, "setdefault"):
            mod.app.config.setdefault("SESSION_COOKIE_SAMESITE", "Lax")
    except Exception:
        pass

    if hasattr(mod.app, "before_request"):
        @mod.app.before_request
        def _auto_auth_embedded_simide():
            resp_cls = _flask_attr("Response")
            if getattr(mod.app, "_stopped", False) or (cluster is not None and not cluster.dashboard_running):
                return resp_cls("503 Service Unavailable - Python Dashboard Server is STOPPED in SimIDE.", status=503, mimetype="text/plain")
            req = _flask_attr("request")
            try:
                hdrs = getattr(req, "headers", None) or {}
                host_h, origin_h = hdrs.get("Host"), hdrs.get("Origin")
                remote = getattr(req, "remote_addr", None)
            except Exception:
                host_h, origin_h, remote = None, None, None
            # DNS-rebinding / cross-site guard: loopback Host and (if sent) loopback Origin only
            if not b05._simide_dashboard_request_allowed(host_h, origin_h):
                return resp_cls("403 Forbidden - the SimIDE dashboard only accepts loopback (127.0.0.1 / localhost) requests.", status=403, mimetype="text/plain")
            if not b05._is_loopback_hostname(remote):
                return None  # never auto-login a non-loopback client
            try:
                sess = _flask_attr("session")
                req_p = getattr(req, "path", "") or ""
                active_route = getattr(cluster, "active_entry_route", "/dashboard") if cluster is not None else "/dashboard"
                if req_p == "/" and active_route == "/":
                    sess["authenticated"] = False
                else:
                    sess["authenticated"] = True
                    sess["settings_authenticated"] = True
                    sess["username"] = "operator"
            except Exception:
                pass

    if hasattr(mod.app, "after_request"):
        @mod.app.after_request
        def _add_cors_headers(response):
            if hasattr(response, "headers"):
                try:
                    origin = (getattr(_flask_attr("request"), "headers", None) or {}).get("Origin")
                except Exception:
                    origin = None
                if origin and b05._is_loopback_origin(origin):
                    # The SimIDE studio (another loopback port) may read the dashboard; foreign sites may not.
                    response.headers["Access-Control-Allow-Origin"] = origin
                    response.headers["Vary"] = "Origin"
                    response.headers["Access-Control-Allow-Headers"] = "Content-Type,Authorization"
                    response.headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS"
                try:
                    response.headers.pop("X-Frame-Options", None)
                except Exception:
                    pass
            return response

    # Offline CDN rewriter for every HTML response of a real Flask app (+ /__simide_vendor__/ static route)
    if hasattr(mod.app, "wsgi_app") and not getattr(mod.app.wsgi_app, "__simide_offline__", False):
        try:
            mod.app.wsgi_app = b10._SimideOfflineWsgiMiddleware(mod.app.wsgi_app)
        except Exception as e:
            print(f"⚠️  [OFFLINE] Could not install HTML rewriter: {e}")

    for _bg_fn in ("_connectivity_watchdog", "_log_flusher_thread_wrapper", "_sync_scheduler_thread", "_toren_lt5_forwarder"):
        if hasattr(mod, _bg_fn) and callable(getattr(mod, _bg_fn)):
            threading.Thread(target=getattr(mod, _bg_fn), daemon=True).start()
    if hasattr(mod, "_chart_load_history") and callable(mod._chart_load_history):
        try:
            mod._chart_load_history()
        except Exception:
            pass
    if hasattr(mod, "_chart_sampler_thread") and callable(mod._chart_sampler_thread):
        threading.Thread(target=mod._chart_sampler_thread, daemon=True).start()

    mod.app._stopped = False
    if cluster is not None:
        cluster.dashboard_running = True
        cluster._dashboard_started_port = int(port)

    def _serve_dashboard_http():
        try:
            if hasattr(mod.app, "wsgi_app"):
                import werkzeug.serving
                werkzeug.serving.WSGIRequestHandler.protocol_version = "HTTP/1.1"
                srv = werkzeug.serving.make_server("127.0.0.1", port, mod.app, threaded=True)
                srv.daemon_threads = True
                mod.app._http_server = srv
                _GLOBAL_ACTIVE_SERVERS.append(srv)
                if cluster is not None:
                    cluster._active_http_server = srv
                srv.serve_forever()
                return
        except Exception:
            pass
        try:
            mod.app.run(host="127.0.0.1", port=port, debug=False, use_reloader=False, threaded=True)
        except Exception:
            pass

    threading.Thread(target=_serve_dashboard_http, daemon=True).start()
    if cluster is not None:
        cluster._active_dashboard_mod = mod
    return mod



def stop_dashboard_server(cluster: b50.VirtualSmartFactoryCluster = None, port: int = 0):
    """
    Stop the Python dashboard SimIDE itself started (real Flask/werkzeug, _MiniFlask or subprocess).
    A port that SimIDE did not start is never touched (no foreign process is killed). Returns False then.
    """
    started_port = int(getattr(cluster, "_dashboard_started_port", 0) or 0) if cluster is not None else 0
    if port and started_port and int(port) != started_port:
        return False
    if cluster is not None:
        cluster.dashboard_running = False
    try:
        srv_list = list(_GLOBAL_ACTIVE_SERVERS)
        _GLOBAL_ACTIVE_SERVERS.clear()
        act_srv = getattr(cluster, "_active_http_server", None)
        if act_srv is not None:
            srv_list.append(act_srv)
        mod = getattr(cluster, "_active_dashboard_mod", None)
        if mod is not None and hasattr(mod, "app"):
            mod.app._stopped = True
            if hasattr(mod.app, "_http_server") and mod.app._http_server is not None:
                if mod.app._http_server not in srv_list:
                    srv_list.append(mod.app._http_server)

        for srv in srv_list:
            try:
                threading.Thread(target=srv.shutdown, daemon=True).start()
            except Exception:
                pass
            try:
                if hasattr(srv, "socket") and srv.socket:
                    try:
                        srv.socket.close()
                    except Exception:
                        pass
                srv.server_close()
            except Exception:
                pass

        if cluster is not None:
            cluster._active_http_server = None
        proc = getattr(cluster, "_server_proc", None) if cluster is not None else None
        if proc is not None:
            try:
                proc.terminate()
                proc.wait(timeout=1.0)
            except Exception:
                try:
                    proc.kill()
                except Exception:
                    pass
            if cluster is not None:
                cluster._server_proc = None
        if cluster is not None:
            cluster._active_dashboard_mod = None
            cluster._dashboard_started_port = 0
        sys.modules.pop("dashboard_mod", None)

        # Give the socket 150ms to release (no process outside SimIDE is ever terminated here)
        time.sleep(0.15)
    except Exception:
        if cluster is not None:
            cluster.dashboard_running = False
    return True


def sync_server_workspace_files_to_disk(ws_dir: str, folders_list, files_list, prune_missing: bool = True):
    """
    Mirror the Server Tab tree into server_workspace/. Every path goes through safe_join; paths with a
    hidden segment ('.simide/...') are rejected so the persisted server state can never be overwritten.
    Returns {"written": [...], "rejected": [...]}.
    """
    os.makedirs(ws_dir, exist_ok=True)
    ws_real = os.path.realpath(ws_dir)
    written, rejected = [], []
    valid_folders = set()
    valid_files = set()

    def _add_ancestors(rel):
        parts = rel.split("/")[:-1]
        for i in range(1, len(parts) + 1):
            valid_folders.add("/".join(parts[:i]))

    for fld in (folders_list or []):
        raw_fld = str(fld or "").rstrip("/\\")
        if not raw_fld:
            continue
        abs_fld = b05.safe_join(ws_real, raw_fld)
        if abs_fld is None or b05._has_hidden_segment(raw_fld):
            rejected.append(str(fld))
            continue
        rel_fld = b05._rel_to(ws_real, abs_fld)
        valid_folders.add(rel_fld)
        _add_ancestors(rel_fld + "/x")
        os.makedirs(abs_fld, exist_ok=True)

    for fitem in (files_list or []):
        if not isinstance(fitem, dict):
            continue
        raw_p = str(fitem.get("path") or fitem.get("name") or "")
        if not raw_p:
            continue
        abs_dst = b05.safe_join(ws_real, raw_p)
        if abs_dst is None or b05._has_hidden_segment(raw_p) or raw_p.endswith(("/", "\\")):
            rejected.append(raw_p)
            continue
        rel_p = b05._rel_to(ws_real, abs_dst)
        valid_files.add(rel_p)
        _add_ancestors(rel_p)
        content = fitem.get("content")
        if content is None:
            continue
        if os.path.isdir(abs_dst):
            rejected.append(raw_p)
            continue
        os.makedirs(os.path.dirname(abs_dst), exist_ok=True)
        with open(abs_dst, "w", encoding="utf-8") as wf:
            wf.write(str(content))
        written.append(rel_p)

    # Physically delete files/folders that were removed from the Server Tab tree
    # (hidden folders such as .simide/, dunder folders and logs/ are never pruned)
    if prune_missing and files_list is not None:
        protected_top_dirs = {"logs", "logs_archive"}
        seen_dirs = []
        for root_d, dirs, files in os.walk(ws_real):
            rel_dir = os.path.relpath(root_d, ws_real).replace("\\", "/")
            rel_dir = "" if rel_dir == "." else rel_dir
            dirs[:] = [d for d in dirs if not d.startswith(".") and not d.startswith("__") and not (rel_dir == "" and d in protected_top_dirs)]
            for fn in files:
                if fn.startswith(".") or fn.endswith(".pyc"):
                    continue
                rel_file = f"{rel_dir}/{fn}" if rel_dir else fn
                if rel_file not in valid_files:
                    try:
                        os.remove(os.path.join(root_d, fn))
                    except OSError:
                        pass
            if rel_dir:
                seen_dirs.append(rel_dir)
        keep = valid_folders | valid_files
        for rel_dir in sorted(seen_dirs, key=lambda d: d.count("/"), reverse=True):
            if rel_dir in valid_folders or any(k.startswith(rel_dir + "/") for k in keep):
                continue
            target = b05.safe_join(ws_real, rel_dir)
            if target:
                shutil.rmtree(target, ignore_errors=True)
    return {"written": written, "rejected": rejected}


def start_or_reload_dashboard_server(
    cluster: b50.VirtualSmartFactoryCluster,
    dashboard_path: str,
    preferred_port: int = 5050,
    open_terminal: bool = False,
    open_browser: bool = False,
):
    """Start atau reload konfigurasi Python Dashboard pada port simulasi (default 5050) + buka Terminal & Browser."""
    ws_dir = b05.project_data_dir("server_workspace")
    log_dir = b05.project_data_dir("logs_sim")
    console_log_path = os.path.join(log_dir, "dashboard_console.log")

    def _append_console_log(msg: str):
        ts = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        line = f"[{ts}] {msg}\n"
        try:
            with open(console_log_path, "a", encoding="utf-8") as lf:
                lf.write(line)
        except OSError:
            pass
        try:
            print(msg)
        except Exception:
            pass

    # A dashboard given explicitly from outside the workspace (CLI --dashboard) is copied into server_workspace
    if not b05._path_is_within(dashboard_path, ws_dir):
        dst_py = os.path.join(ws_dir, os.path.basename(dashboard_path))
        try:
            shutil.copy2(dashboard_path, dst_py)
            src_cfg = os.path.join(os.path.dirname(os.path.abspath(dashboard_path)), "dashboard_config.json")
            dst_cfg = os.path.join(ws_dir, "dashboard_config.json")
            if os.path.isfile(src_cfg) and not os.path.isfile(dst_cfg):
                shutil.copy2(src_cfg, dst_cfg)
                cluster.loaded_config_json = dst_cfg
            dashboard_path = dst_py
        except OSError:
            pass

    cluster.loaded_dashboard_py = dashboard_path
    parsed_u = urlparse(cluster.dashboard_url)
    dport = preferred_port or parsed_u.port or 5050
    cluster.dashboard_url = f"http://127.0.0.1:{dport}"

    if cluster.dashboard_running and getattr(cluster, "_active_dashboard_mod", None) is not None and b20.is_tcp_port_in_use(dport):
        mod = cluster._active_dashboard_mod
        if hasattr(mod, "load_app_config"):
            try:
                mod.CONFIG_FILE = os.path.join(ws_dir, "dashboard_config.json")
                mod.app_config = mod.load_app_config()
            except Exception:
                pass
        _append_console_log(f"🔄 Reload konfigurasi Python Dashboard ({os.path.basename(dashboard_path)}) di {cluster.dashboard_url}/dashboard")
        cluster.push_all_nodes_to_dashboard()
        if open_terminal:
            b20.launch_dashboard_terminal_window(b00.SIMIDE_BASE_DIR, dashboard_path, dport, console_log_path)
        if open_browser:
            threading.Timer(0.3, lambda: webbrowser.open(f"{cluster.dashboard_url}/dashboard")).start()
        return True, f"Dashboard Python aktif & konfigurasi diperbarui di {cluster.dashboard_url}/dashboard", cluster.dashboard_url

    try:
        with open(console_log_path, "w", encoding="utf-8") as lf:
            lf.write("======================================================================\n")
            lf.write(f"🚀 Memulai Python Dashboard Server: {os.path.basename(dashboard_path)}\n")
            lf.write(f"📂 Workspace Path : {dashboard_path}\n")
            lf.write(f"⚙️  Config JSON    : {cluster.loaded_config_json or os.path.join(ws_dir, 'dashboard_config.json')}\n")
            lf.write(f"🌐 URL Dashboard  : {cluster.dashboard_url}/\n")
            lf.write("======================================================================\n")

        mod = load_and_start_dashboard(
            dashboard_path,
            port=dport,
            cluster=cluster,
            isolate_logs=True,
            mute_telegram=cluster.telegram_muted,
        )

        # Hook after_request supaya setiap request HTTP ke Dashboard tercatat di Terminal Console
        if hasattr(mod, "app") and hasattr(mod.app, "after_request"):
            @mod.app.after_request
            def _log_dash_req(response):
                try:
                    p = mod.request.path
                    m = mod.request.method
                    if p == "/api/data" and m == "POST":
                        rj = mod.request.json or {}
                        nid = rj.get("node_id", "NODE")
                        gl = rj.get("gl", rj.get("water_level_cm", 0))
                        _append_console_log(f"📥 [POST /api/data] Node={nid} | Level={gl} cm -> HTTP {response.status_code}")
                    elif not p.startswith("/static"):
                        _append_console_log(f"🌐 [{m} {p}] -> HTTP {response.status_code}")
                except Exception:
                    pass
                return response

        for _ in range(20):
            if b20.is_tcp_port_in_use(dport):
                break
            time.sleep(0.2)

        cluster.dashboard_running = b20.is_tcp_port_in_use(dport)
        _append_console_log(f"✅ Flask Server aktif & mendengarkan di {cluster.dashboard_url}/dashboard")
        cluster.push_all_nodes_to_dashboard()

        if open_terminal:
            b20.launch_dashboard_terminal_window(b00.SIMIDE_BASE_DIR, dashboard_path, dport, console_log_path)
        if open_browser:
            threading.Timer(0.4, lambda: webbrowser.open(f"{cluster.dashboard_url}/dashboard")).start()

        return True, f"Python dashboard ({os.path.basename(dashboard_path)}) running at {cluster.dashboard_url}/dashboard", cluster.dashboard_url
    except Exception as e:
        _append_console_log(f"❌ Failed to start {os.path.basename(dashboard_path)}: {e}")
        return False, f"Failed to start {os.path.basename(dashboard_path)}: {e}", cluster.dashboard_url


# Later parts, imported at the end so import order stays b00 → b05 → … → b80 (names are only used inside functions).
from bridge_parts import b80_runner as b80  # noqa: E402
