"""
Lightweight Zero-Dependency Flask Compatibility Engine for SimIDE Offline Mode.
When full Flask is installed via pip or vendor_packages/wheels, full Flask takes precedence.
"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

__version__ = "3.0.simide-offline"

class _RequestProxy:
    def __init__(self):
        self.method = "GET"
        self.path = "/"
        self.args = {}
        self.headers = {}
        self.data = b""
        self._json = None

    def get_json(self, silent=True, force=False):
        if self._json is not None:
            return self._json
        if not self.data:
            return None
        try:
            self._json = json.loads(self.data.decode("utf-8"))
            return self._json
        except Exception:
            if silent:
                return None
            raise

request = _RequestProxy()

class Response:
    def __init__(self, response="", status=200, headers=None, mimetype="text/html"):
        self.response = response
        self.status_code = status
        self.headers = headers or {}
        self.mimetype = mimetype

def jsonify(*args, **kwargs):
    payload = args[0] if args else kwargs
    return Response(json.dumps(payload), status=200, mimetype="application/json")

def render_template_string(source: str, **context) -> str:
    try:
        import jinja2
        return jinja2.Template(source).render(**context)
    except Exception:
        out = source
        for k, v in context.items():
            out = out.replace("{{ " + k + " }}", str(v)).replace("{{" + k + "}}", str(v))
        return out

def redirect(location: str, code: int = 302):
    return Response("", status=code, headers={"Location": location})

class Flask:
    def __init__(self, import_name, **kwargs):
        self.import_name = import_name
        self.config = {}
        self._routes = {}

    def route(self, rule: str, methods=None):
        methods = [m.upper() for m in (methods or ["GET"])]
        def decorator(fn):
            self._routes[(rule, tuple(methods))] = fn
            return fn
        return decorator

    def run(self, host="127.0.0.1", port=5050, debug=False, use_reloader=False, **kwargs):
        app_ref = self
        class _Handler(BaseHTTPRequestHandler):
            def _dispatch(self, method):
                parsed = urlparse(self.path)
                request.method = method
                request.path = parsed.path
                request.args = {k: v[0] if len(v) == 1 else v for k, v in parse_qs(parsed.query).items()}
                request.headers = dict(self.headers)
                length = int(self.headers.get("Content-Length", "0") or "0")
                request.data = self.rfile.read(length) if length > 0 else b""
                request._json = None

                target_fn = None
                for (rule, allowed_methods), fn in app_ref._routes.items():
                    if rule == parsed.path and method in allowed_methods:
                        target_fn = fn
                        break
                if not target_fn:
                    self.send_response(404)
                    self.end_headers()
                    self.wfile.write(b"Not Found")
                    return
                res = target_fn()
                status = 200
                mimetype = "text/html; charset=utf-8"
                extra_headers = {}
                if isinstance(res, tuple):
                    body, status = res[0], res[1]
                elif isinstance(res, Response):
                    body, status, mimetype, extra_headers = res.response, res.status_code, res.mimetype, res.headers
                elif isinstance(res, dict):
                    body, mimetype = json.dumps(res), "application/json"
                else:
                    body = str(res)
                self.send_response(status)
                self.send_header("Content-Type", mimetype)
                for hk, hv in extra_headers.items():
                    self.send_header(hk, hv)
                self.end_headers()
                self.wfile.write(body.encode("utf-8") if isinstance(body, str) else body)

            def do_GET(self):
                self._dispatch("GET")
            def do_POST(self):
                self._dispatch("POST")
            def log_message(self, fmt, *a):
                return

        srv = ThreadingHTTPServer((host, int(port)), _Handler)
        srv.serve_forever()
