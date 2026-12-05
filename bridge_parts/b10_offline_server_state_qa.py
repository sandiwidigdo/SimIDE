# SimIDE bridge part (P140): offline CDN rewriter, server tab state (Set Main), QA report store.
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import sys, os
import datetime
import json
import re
import socket
import threading
import types
import glob
import urllib.error
import urllib.request
from urllib.parse import parse_qs, urlencode, urlparse
import html as _html_mod
from bridge_parts import b00_core as b00
from bridge_parts import b05_project_files as b05


# ----------------------------------------------------------------------------
#  OFFLINE CDN REWRITER (universal — applied to every HTML the user dashboard serves)
# ----------------------------------------------------------------------------
OFFLINE_VENDOR_MAP = {
    r"(?:https?:)?//cdn\.jsdelivr\.net/npm/chart\.js(?:@[\w.\-]+)?(?:/dist/chart(?:\.umd)?(?:\.min)?\.js)?/?(?:[?#][^\s\"'<>]*)?": "chartjs/chart.umd.js",
    r"(?:https?:)?//unpkg\.com/chart\.js(?:@[\w.\-]+)?(?:/dist/chart(?:\.umd)?(?:\.min)?\.js)?/?(?:[?#][^\s\"'<>]*)?": "chartjs/chart.umd.js",
    r"(?:https?:)?//cdnjs\.cloudflare\.com/ajax/libs/chart\.js/[\w.\-]+/chart(?:\.umd)?(?:\.min)?\.js(?:[?#][^\s\"'<>]*)?": "chartjs/chart.umd.js",
}
_OFFLINE_VENDOR_RULES = [(re.compile(pat, re.IGNORECASE), target) for pat, target in OFFLINE_VENDOR_MAP.items()]
_GOOGLE_FONTS_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")
_RES_TAG_RE = re.compile(r"<(script|link|img|iframe|source|video|audio|embed|track)\b([^>]*)>", re.IGNORECASE)
_RES_ATTR_RE = re.compile(r"""(\s)(src|href)(\s*=\s*)("([^"]*)"|'([^']*)'|([^\s"'>]+))""", re.IGNORECASE)
_SRI_ATTR_RE = re.compile(r"""\s+(?:integrity|crossorigin)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?""", re.IGNORECASE)
_FONTS_IMPORT_RE = re.compile(
    r"""@import\s+(?:url\(\s*)?["']?((?:https?:)?//fonts\.(?:googleapis|gstatic)\.com/[^"')\s;]*)["']?\s*\)?[^;{}]*;?""",
    re.IGNORECASE,
)
_CSS_URL_RE = re.compile(r"""url\(\s*["']?((?:https?:)?//[^"')\s]+)""", re.IGNORECASE)
_CSS_IMPORT_STR_RE = re.compile(r"""@import\s+["']((?:https?:)?//[^"']+)["']""", re.IGNORECASE)
_HEAD_OPEN_RE = re.compile(r"<head\b[^>]*>", re.IGNORECASE)
_HTML_OPEN_RE = re.compile(r"<html\b[^>]*>", re.IGNORECASE)
_LOGGED_ONLINE_REFS = set()


def _offline_url_host(url: str) -> str:
    u = str(url or "").strip()
    if u.startswith("//"):
        u = "http:" + u
    try:
        p = urlparse(u)
    except ValueError:
        return ""
    if p.scheme.lower() not in ("http", "https"):
        return ""
    return (p.hostname or "").lower()


def _offline_vendor_target(url: str):
    u = str(url or "").strip()
    for rx, target in _OFFLINE_VENDOR_RULES:
        if rx.fullmatch(u):
            return target
    return None


def _google_font_families(url: str):
    u = str(url or "").strip()
    if u.startswith("//"):
        u = "https:" + u
    try:
        qs = parse_qs(urlparse(u).query)
    except ValueError:
        return []
    fams = []
    for raw in qs.get("family", []):
        for part in raw.split("|"):
            name = part.split(":", 1)[0].strip()
            if name and re.fullmatch(r"[A-Za-z0-9 _\-]{1,64}", name) and name not in fams:
                fams.append(name)
    return fams


def _offline_font_fallback_css(families) -> str:
    rules = []
    for fam in families:
        if re.search(r"mono|code|courier", fam, re.IGNORECASE):
            locals_ = 'local("SF Mono"),local("Menlo"),local("Consolas"),local("DejaVu Sans Mono"),local("Courier New")'
        elif re.search(r"serif", fam, re.IGNORECASE) and not re.search(r"sans", fam, re.IGNORECASE):
            locals_ = 'local("Georgia"),local("Times New Roman"),local("DejaVu Serif")'
        else:
            locals_ = 'local("Helvetica Neue"),local("Segoe UI"),local("Roboto"),local("Arial"),local("DejaVu Sans")'
        rules.append(f'@font-face{{font-family:"{fam}";src:local("{fam}"),{locals_};font-weight:100 900;font-style:normal;}}')
    rules.append(":root{--simide-offline-font:system-ui,-apple-system,\"Segoe UI\",Roboto,\"Helvetica Neue\",Arial,sans-serif;}")
    return '<style id="simide-offline-fonts">/* SimIDE offline: web fonts replaced by local font stack */' + "".join(rules) + "</style>"


def rewrite_html_offline(html_text, vendor_base_url):
    """
    Universal offline rewriter for HTML served by the user's dashboard (never touches disk).
    - chart.js CDN URLs (jsdelivr / unpkg / cdnjs) -> <vendor_base>/chartjs/chart.umd.js (SRI attrs dropped)
    - Google Fonts <link> / @import removed, replaced by a local font-stack fallback <style>
    - every other non-loopback http(s) resource stays as is and is reported in online_refs
    Returns (html, online_refs).
    """
    if not isinstance(html_text, str) or not html_text:
        return html_text, []
    vendor_base = str(vendor_base_url or b05.SIMIDE_VENDOR_ROUTE).rstrip("/")
    online_refs = []
    font_families = []
    fonts_removed = [False]

    def _note_online(url):
        u = _html_mod.unescape(str(url or "")).strip()
        host = _offline_url_host(u)
        if not host or b05._is_loopback_hostname(host) or host in _GOOGLE_FONTS_HOSTS:
            return
        if u not in online_refs:
            online_refs.append(u)

    def _tag_sub(m):
        tag_name, attrs = m.group(1), m.group(2)
        am = _RES_ATTR_RE.search(attrs)
        if not am:
            return m.group(0)
        raw_url = am.group(5) if am.group(5) is not None else (am.group(6) if am.group(6) is not None else (am.group(7) or ""))
        url = _html_mod.unescape(raw_url).strip()
        host = _offline_url_host(url)
        if tag_name.lower() == "link" and host in _GOOGLE_FONTS_HOSTS:
            for fam in _google_font_families(url):
                if fam not in font_families:
                    font_families.append(fam)
            fonts_removed[0] = True
            return ""
        target = _offline_vendor_target(url)
        if target:
            new_url = f"{vendor_base}/{target}"
            new_attrs = attrs[:am.start()] + f'{am.group(1)}{am.group(2)}="{new_url}"' + attrs[am.end():]
            new_attrs = _SRI_ATTR_RE.sub("", new_attrs)
            return f"<{tag_name}{new_attrs}>"
        _note_online(url)
        return m.group(0)

    out = _RES_TAG_RE.sub(_tag_sub, html_text)

    def _fonts_import_sub(m):
        for fam in _google_font_families(m.group(1)):
            if fam not in font_families:
                font_families.append(fam)
        fonts_removed[0] = True
        return ""

    out = _FONTS_IMPORT_RE.sub(_fonts_import_sub, out)
    for m in _CSS_IMPORT_STR_RE.finditer(out):
        _note_online(m.group(1))
    for m in _CSS_URL_RE.finditer(out):
        _note_online(m.group(1))

    if fonts_removed[0]:
        fallback = _offline_font_fallback_css(font_families)
        hm = _HEAD_OPEN_RE.search(out) or _HTML_OPEN_RE.search(out)
        out = (out[:hm.end()] + fallback + out[hm.end():]) if hm else (fallback + out)

    for ref in online_refs:
        if ref not in _LOGGED_ONLINE_REFS:
            _LOGGED_ONLINE_REFS.add(ref)
            try:
                print(f"🌐 [OFFLINE] Online dependency detected: {ref}")
            except Exception:
                pass
    return out, online_refs


def _decode_html_bytes(body: bytes, content_type: str = ""):
    m = re.search(r"charset=([\w\-]+)", content_type or "", re.IGNORECASE)
    charset = (m.group(1) if m else "utf-8") or "utf-8"
    try:
        return body.decode(charset, errors="surrogateescape"), charset
    except LookupError:
        return body.decode("utf-8", errors="surrogateescape"), "utf-8"


def rewrite_html_bytes_offline(body: bytes, content_type: str = "", vendor_base_url: str = b05.SIMIDE_VENDOR_ROUTE) -> bytes:
    text, charset = _decode_html_bytes(body, content_type)
    new_text, _refs = rewrite_html_offline(text, vendor_base_url)
    try:
        return new_text.encode(charset, errors="surrogateescape")
    except (LookupError, UnicodeEncodeError):
        return new_text.encode("utf-8", errors="replace")


class _SimideOfflineWsgiMiddleware:
    """WSGI wrapper for a real Flask app: serves /__simide_vendor__/* and rewrites text/html responses."""

    def __init__(self, app):
        self.app = app
        self.__simide_offline__ = True

    def _serve_vendor(self, rel, start_response):
        target = b05._vendor_file_for(rel)
        if not target:
            body = b"Not found"
            start_response("404 Not Found", [("Content-Type", "text/plain; charset=utf-8"), ("Content-Length", str(len(body)))])
            return [body]
        with open(target, "rb") as fh:
            body = fh.read()
        start_response("200 OK", [("Content-Type", b05._guess_mime(target)), ("Content-Length", str(len(body))), ("Cache-Control", "max-age=3600")])
        return [body]

    def __call__(self, environ, start_response):
        path = environ.get("PATH_INFO", "") or ""
        if path.startswith(b05.SIMIDE_VENDOR_ROUTE):
            return self._serve_vendor(path[len(b05.SIMIDE_VENDOR_ROUTE):], start_response)
        state = {"in_app": True}
        captured = {}

        def _sr(status, headers, exc_info=None):
            ctype = ""
            encoded = False
            for k, v in headers:
                lk = k.lower()
                if lk == "content-type":
                    ctype = v
                elif lk == "content-encoding" and v and v.lower() != "identity":
                    encoded = True
            if state["in_app"] and ctype.lower().startswith("text/html") and not encoded:
                captured.update(status=status, headers=list(headers), exc_info=exc_info, ctype=ctype, buf=[])
                return captured["buf"].append
            return start_response(status, headers, exc_info) if exc_info else start_response(status, headers)

        result = self.app(environ, _sr)
        state["in_app"] = False
        if "status" not in captured:
            return result
        try:
            body = b"".join(captured["buf"]) + b"".join(result)
        finally:
            if hasattr(result, "close"):
                try:
                    result.close()
                except Exception:
                    pass
        try:
            new_body = rewrite_html_bytes_offline(body, captured["ctype"], b05.SIMIDE_VENDOR_ROUTE)
        except Exception:
            new_body = body
        headers = [(k, v) for k, v in captured["headers"] if k.lower() != "content-length"]
        headers.append(("Content-Length", str(len(new_body))))
        if captured["exc_info"]:
            start_response(captured["status"], headers, captured["exc_info"])
        else:
            start_response(captured["status"], headers)
        return [new_body]


# ----------------------------------------------------------------------------
#  SERVER TAB STATE (server_workspace/.simide/server_state.json)
#  main_py changes ONLY through POST /sim/server/set_main_py ("🎯 Set Main").
# ----------------------------------------------------------------------------
_SERVER_STATE_LOCK = threading.RLock()


def _server_ws_dir() -> str:
    return b05.project_data_dir("server_workspace", create=False)


def _server_state_path(ws_dir: str) -> str:
    return os.path.join(ws_dir, ".simide", "server_state.json")


def load_server_state(ws_dir: str) -> dict:
    with _SERVER_STATE_LOCK:
        data, _src = b05._load_json_with_bak(_server_state_path(ws_dir))
        state = {"main_py": "", "entry_route": ""}
        if isinstance(data, dict):
            state["main_py"] = str(data.get("main_py") or "")
            state["entry_route"] = str(data.get("entry_route") or "")
        return state


def save_server_state(ws_dir: str, **updates) -> dict:
    with _SERVER_STATE_LOCK:
        path = _server_state_path(ws_dir)
        data, src = b05._load_json_with_bak(path)
        if src == "bak" or (data is None and os.path.isfile(path)):
            b05._preserve_corrupt_file(path)
        state = dict(data) if isinstance(data, dict) else {}
        state.setdefault("main_py", "")
        state.setdefault("entry_route", "")
        for k, v in updates.items():
            state[k] = "" if v is None else str(v)
        state["updated_at"] = datetime.datetime.now().isoformat(timespec="seconds")
        b05._atomic_write_json(path, state, keep_bak=True)
        return {"main_py": state.get("main_py", ""), "entry_route": state.get("entry_route", "")}


def _safe_node_dir(pdir: str, folder) -> str:
    """Project-tree node folder inside projects/ (falls back to a sanitised single segment)."""
    folder = str(folder or "")
    first = folder.replace("\\", "/").strip("/").split("/", 1)[0]
    if first in b05.SIMIDE_RESERVED_NODE_NAMES:
        # Node folders sit next to server_workspace/exports_pdf/logs_sim in a flat project (Permintaan 51)
        folder = first + "_node"
    p = b05.safe_join(pdir, folder) if not b05._has_hidden_segment(folder) else None
    if p is None:
        clean = re.sub(r"[^a-zA-Z0-9_\-]", "_", folder.replace("\\", "/").rstrip("/").split("/")[-1]) or "node"
        p = os.path.join(os.path.realpath(pdir), clean)
    return p


def _missing_template_page(template_rel: str, route: str = "") -> str:
    """Neutral, offline placeholder page for a template the user's .py references but did not upload."""
    t = _html_mod.escape(str(template_rel or "?"))
    r = _html_mod.escape(str(route or "")) or "(route not detected)"
    return (
        "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        f"<title>Placeholder page — {t}</title>\n"
        "<style>body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;"
        "background:#0f172a;color:#e2e8f0;display:flex;min-height:100vh;align-items:center;justify-content:center}"
        "main{max-width:560px;margin:24px;padding:24px;border:1px dashed #475569;border-radius:10px;background:#111827}"
        "h1{font-size:18px;margin:0 0 12px}code{background:#1e293b;padding:1px 6px;border-radius:4px}"
        "p{line-height:1.5;font-size:14px;color:#cbd5e1}small{color:#94a3b8}</style>\n</head>\n<body>\n<main>\n"
        "<h1>Placeholder page — template missing</h1>\n"
        f"<p>Route <code>{r}</code> renders template <code>{t}</code>, but this file is not in the Server Workspace.</p>\n"
        f"<p>Upload the original template to <code>{t}</code> (or replace this placeholder page) and reload the route.</p>\n"
        "<p><small>Generated by SimIDE. SimIDE never writes over an existing template file.</small></p>\n"
        "</main>\n</body>\n</html>\n"
    )


def _normalize_ws_rel(rel_path) -> str:
    return "/".join(seg for seg in re.split(r"[\\/]+", str(rel_path or "")) if seg not in ("", "."))


# ----------------------------------------------------------------------------
#  QA REPORT STORE (POST/GET /sim/qa/report)
# ----------------------------------------------------------------------------
def _store_qa_report(report: dict):
    with b05._SIMIDE_QA_LOCK:
        b05._SIMIDE_QA_REPORT["report"] = report if isinstance(report, dict) else {}


def _get_qa_report() -> dict:
    with b05._SIMIDE_QA_LOCK:
        return dict(b05._SIMIDE_QA_REPORT.get("report") or {})



def _inject_local_venv_site_packages():
    """Tambahkan site-packages dari .venv hanya jika cocok dengan OS dan memiliki flask/__init__.py utuh (bukan folder kosong Google Drive)."""
    script_dir = os.path.dirname(os.path.abspath(b00.SIMIDE_BRIDGE_FILE))
    search_roots = [script_dir]  # SimIDE's own .venv / venv only (no project-specific or parent roots)
    candidates = []
    for r in search_roots:
        if sys.platform == "win32":
            candidates.append(os.path.join(r, ".venv", "Lib", "site-packages"))
            candidates.append(os.path.join(r, "venv", "Lib", "site-packages"))
        else:
            candidates.extend(glob.glob(os.path.join(r, ".venv", "lib", "python*", "site-packages")))
            candidates.extend(glob.glob(os.path.join(r, "venv", "lib", "python*", "site-packages")))
    for p in candidates:
        flask_init = os.path.join(p, "flask", "__init__.py")
        if os.path.isdir(p) and os.path.isfile(flask_init) and p not in sys.path:
            sys.path.append(p)


def _ensure_requests_or_stdlib_shim():
    """Fallback stdlib urllib.request jika modul `requests` belum ter-install di Python Windows."""
    _inject_local_venv_site_packages()
    if os.environ.get("FORCE_STDLIB_REQUESTS") != "1":
        try:
            import requests as _req  # noqa: F401
            if hasattr(_req, "Session") and hasattr(_req, "get"):
                return _req
        except Exception:
            pass
        for k in list(sys.modules.keys()):
            if k == "requests" or k.startswith("requests."):
                sys.modules.pop(k, None)

    req_mod = types.ModuleType("requests")
    exc_mod = types.ModuleType("requests.exceptions")

    class RequestException(Exception):
        pass

    class ConnectionError(RequestException):
        pass

    class Timeout(RequestException):
        pass

    class HTTPError(RequestException):
        pass

    exc_mod.RequestException = RequestException
    exc_mod.ConnectionError = ConnectionError
    exc_mod.Timeout = Timeout
    exc_mod.HTTPError = HTTPError

    class _SimpleResponse:
        def __init__(self, status_code, content, headers=None, url=""):
            self.status_code = int(status_code)
            self.content = content if isinstance(content, bytes) else str(content).encode("utf-8")
            self.headers = dict(headers or {})
            self.url = url

        @property
        def ok(self):
            return 200 <= self.status_code < 400

        @property
        def text(self):
            return self.content.decode("utf-8", errors="replace")

        def json(self):
            return json.loads(self.text)

    class Session:
        def request(self, method, url, params=None, data=None, headers=None, json_body=None, timeout=5, **kwargs):
            if "json" in kwargs and json_body is None:
                json_body = kwargs.pop("json")
            if params:
                sep = "&" if "?" in url else "?"
                url = f"{url}{sep}{urlencode(params)}"
            req_headers = dict(headers or {})
            body_bytes = None
            if json_body is not None:
                body_bytes = json.dumps(json_body).encode("utf-8")
                req_headers.setdefault("Content-Type", "application/json")
            elif data is not None:
                if isinstance(data, bytes):
                    body_bytes = data
                elif isinstance(data, str):
                    body_bytes = data.encode("utf-8")
                else:
                    body_bytes = urlencode(data).encode("utf-8")
            req = urllib.request.Request(url, data=body_bytes, headers=req_headers, method=method.upper())
            try:
                with urllib.request.urlopen(req, timeout=timeout or 5) as resp:
                    return _SimpleResponse(resp.status, resp.read(), dict(resp.headers), url)
            except urllib.error.HTTPError as e:
                return _SimpleResponse(e.code, e.read() if e.fp else b"", dict(e.headers or {}), url)
            except urllib.error.URLError as e:
                raise ConnectionError(str(e)) from e
            except socket.timeout as e:
                raise Timeout(str(e)) from e
            except OSError as e:
                raise RequestException(str(e)) from e

        def get(self, url, **kwargs):
            return self.request("GET", url, **kwargs)

        def post(self, url, data=None, json=None, **kwargs):
            return self.request("POST", url, data=data, json_body=json, **kwargs)

    _default_session = Session()
    req_mod.RequestException = RequestException
    req_mod.ConnectionError = ConnectionError
    req_mod.Timeout = Timeout
    req_mod.HTTPError = HTTPError
    req_mod.exceptions = exc_mod
    req_mod.Session = Session
    req_mod.Response = _SimpleResponse
    req_mod.request = lambda method, url, **kw: _default_session.request(method, url, **kw)
    req_mod.get = lambda url, **kw: _default_session.get(url, **kw)
    req_mod.post = lambda url, data=None, json=None, **kw: _default_session.post(url, data=data, json=json, **kw)

    sys.modules["requests"] = req_mod
    sys.modules["requests.exceptions"] = exc_mod
    return req_mod


requests = _ensure_requests_or_stdlib_shim()
