"""
SimIDE bridge security & Server-tab contract tests (stdlib unittest only, pytest-compatible).

Run from the project root:
    python3 -m unittest discover -s tests -v

The bridge is started as a subprocess from a TEMPORARY COPY of the needed files on free ports
(--no-virtual-nodes --no-port-cleanup --token test-token). The real project folder is never written.
"""

import pathlib
import http.client
import importlib.util
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRIDGE_SRC = os.path.join(ROOT, "simide_bridge.py")


def BRIDGE_SOURCE_TEXT():
    """P140: simide_bridge.py + bridge_parts/*.py in load order (the bridge body lives in the parts)."""
    parts = os.path.join(ROOT, "bridge_parts")
    files = [BRIDGE_SRC] + [os.path.join(parts, f) for f in sorted(os.listdir(parts)) if f.endswith(".py")]
    texts = []
    for f in files:
        with open(f, encoding="utf-8") as fh:  # P185: closed at once (no ResourceWarning noise)
            texts.append(fh.read())
    return "\n".join(texts)


TOKEN = "test-token"
SECRET_MARKER = "SIMIDE-TEST-SECRET-OUTSIDE-BASE"

_STATE = {}


def _free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _load_bridge_module():
    spec = importlib.util.spec_from_file_location("simide_bridge_under_test", BRIDGE_SRC)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def setUpModule():
    outer = tempfile.mkdtemp(prefix="simide_bridge_test_")
    base = os.path.join(outer, "simide_app")
    os.makedirs(base)
    shutil.copy2(BRIDGE_SRC, os.path.join(base, "simide_bridge.py"))
    shutil.copytree(
        os.path.join(ROOT, "bridge_parts"), os.path.join(base, "bridge_parts"), ignore=shutil.ignore_patterns("__pycache__")
    )  # P140: the bridge body lives in bridge_parts/
    studio = os.path.join(ROOT, "simide_studio_modular.html")
    if os.path.isfile(studio):
        shutil.copy2(studio, os.path.join(base, "simide_studio_modular.html"))
    else:
        with open(os.path.join(base, "simide_studio_modular.html"), "w", encoding="utf-8") as fh:
            fh.write("<!DOCTYPE html><html><head><title>SimIDE</title></head><body>SimIDE</body></html>")
    vendor_src = os.path.join(ROOT, "assets", "vendor", "chartjs", "chart.umd.js")
    os.makedirs(os.path.join(base, "assets", "vendor", "chartjs"))
    if os.path.isfile(vendor_src):
        shutil.copy2(vendor_src, os.path.join(base, "assets", "vendor", "chartjs", "chart.umd.js"))
    else:
        with open(os.path.join(base, "assets", "vendor", "chartjs", "chart.umd.js"), "w") as fh:
            fh.write("/* chart stub */")
    os.makedirs(os.path.join(base, "src"))
    with open(os.path.join(base, "src", "app.js"), "w") as fh:
        fh.write("console.log('ok');")
    os.makedirs(os.path.join(base, "qa"))
    with open(os.path.join(base, "qa", "simide_runtime_suites.js"), "w") as fh:
        fh.write("/* qa suites */")
    # Default project folder = <SimIDE>/projects (flat layout, Request 51)
    os.makedirs(os.path.join(base, "projects", "server_workspace"))
    with open(os.path.join(outer, "secret.txt"), "w") as fh:
        fh.write(SECRET_MARKER)
    with open(os.path.join(base, "keep_me.txt"), "w") as fh:
        fh.write("keep")

    port = _free_port()
    log_path = os.path.join(outer, "bridge.log")
    log_fh = open(log_path, "w")
    env = dict(os.environ)
    env.pop("SIMIDE_BRIDGE_TOKEN", None)
    env.pop("SIMIDE_AUTOSTART_DASH", None)
    env.pop("SIMIDE_PROJECT_DIR", None)
    # Never touch the user's real ~/.simide (recent projects) from the tests (Request 51)
    env["SIMIDE_USER_CONFIG_DIR"] = os.path.join(outer, "user_config")
    proc = subprocess.Popen(
        [
            sys.executable,
            os.path.join(base, "simide_bridge.py"),
            "--control-port",
            str(port),
            "--no-virtual-nodes",
            "--no-port-cleanup",
            "--token",
            TOKEN,
        ],
        cwd=base,
        stdout=log_fh,
        stderr=subprocess.STDOUT,
        env=env,
    )
    _STATE.update(
        outer=outer,
        base=base,
        port=port,
        proc=proc,
        log_fh=log_fh,
        log_path=log_path,
        ws=os.path.join(base, "projects", "server_workspace"),
    )
    deadline = time.time() + 30
    while time.time() < deadline:
        if proc.poll() is not None:
            break
        try:
            status, _h, _b = request("GET", "/sim/health", token=False)
            if status == 200:
                return
        except OSError:
            pass
        time.sleep(0.2)
    tearDownModule()
    raise RuntimeError("bridge did not start; see log")


def tearDownModule():
    proc = _STATE.get("proc")
    if proc is not None and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
    fh = _STATE.get("log_fh")
    if fh:
        fh.close()
    if _STATE.get("outer") and os.environ.get("SIMIDE_KEEP_TEST_DIR") != "1":
        shutil.rmtree(_STATE["outer"], ignore_errors=True)


def request(method, path, body=None, token=True, host=None, ctype="application/json", headers=None, port=None):
    port = port or _STATE["port"]
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=30)
    conn.putrequest(method, path, skip_host=True, skip_accept_encoding=True)
    conn.putheader("Host", host if host is not None else f"127.0.0.1:{port}")
    if token:
        conn.putheader("X-SimIDE-Token", TOKEN if token is True else token)
    payload = None
    if body is not None:
        payload = body if isinstance(body, bytes) else (body.encode("utf-8") if isinstance(body, str) else json.dumps(body).encode("utf-8"))
        if ctype:
            conn.putheader("Content-Type", ctype)
        conn.putheader("Content-Length", str(len(payload)))
    elif method in ("POST", "PUT"):
        conn.putheader("Content-Length", "0")
        if ctype:
            conn.putheader("Content-Type", ctype)
    for k, v in (headers or {}).items():
        conn.putheader(k, v)
    conn.endheaders(payload)
    resp = conn.getresponse()
    data = resp.read()
    hdrs = {k.lower(): v for k, v in resp.getheaders()}
    conn.close()
    return resp.status, hdrs, data


def jreq(method, path, body=None, **kw):
    status, hdrs, data = request(method, path, body, **kw)
    try:
        return status, hdrs, json.loads(data.decode("utf-8") or "{}")
    except ValueError:
        return status, hdrs, {"_raw": data.decode("utf-8", "replace")}


def raw_http(lines):
    """Send raw header lines (no body) and return (status_code, body)."""
    with socket.create_connection(("127.0.0.1", _STATE["port"]), timeout=15) as s:
        s.sendall(("\r\n".join(lines) + "\r\n\r\n").encode("latin-1"))
        chunks = []
        while True:
            try:
                c = s.recv(65536)
            except (ConnectionResetError, socket.timeout):
                break
            if not c:
                break
            chunks.append(c)
    data = b"".join(chunks)
    status = int(data.split(b" ", 2)[1]) if data.startswith(b"HTTP/") else 0
    return status, data


class SafeJoinUnitTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = _load_bridge_module()
        cls.tmp = tempfile.mkdtemp(prefix="simide_safejoin_")
        cls.base = os.path.join(cls.tmp, "base")
        os.makedirs(os.path.join(cls.base, "sub"))

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def test_sanitize_nets_like_the_js_model(self):
        """Package B1: guard-only cleaning of the stored nets list (same rules as src/modules/nets.mjs)."""
        clean = self.mod._sanitize_nets
        self.assertIsNone(clean({"a": 1}))
        self.assertIsNone(clean("x"))
        self.assertEqual(clean([]), [])
        out = clean(
            [
                {"id": "net_1", "anchor": "k1:13", "name": "<A>`", "class": "PE", "potential": "L1"},
                {"id": "net_1", "anchor": "k1:14", "name": "dup"},
                {"id": "net_2", "anchor": "nopin", "name": "x"},
                {"id": "", "anchor": "a:1", "name": "x"},
                {"id": "net_3", "anchor": "a:1", "class": "weird"},
                7,
                None,
            ]
        )
        self.assertEqual(
            out, [{"id": "net_1", "anchor": "k1:13", "name": "A", "wireNo": "", "potential": "L1", "class": "pe", "nameSource": "user"}]
        )

    def test_pre_upgrade_copy_only_when_the_schema_rises(self):
        """FND-A4: no file, bad JSON, same or lower schema -> nothing kept; a rise keeps the old file once."""
        keep_copy = self.mod._keep_pre_upgrade_copy
        path = os.path.join(self.tmp, "diagram.json")
        self.assertIsNone(keep_copy(path, json.dumps({"schema_version": 2})), "no file on disk")
        with open(path, "w") as f:
            json.dump({"schema_version": 1, "parts": [], "connections": [], "tag": "old"}, f)
        self.assertIsNone(keep_copy(path, "{not json"))
        self.assertIsNone(keep_copy(path, json.dumps([1])))
        self.assertIsNone(keep_copy(path, json.dumps({"parts": []})), "same schema (1)")
        kept = keep_copy(path, json.dumps({"schema_version": 2}))
        self.assertEqual(kept, path + ".schema-v1.bak")
        with open(path, "w") as f:
            json.dump({"schema_version": 1, "tag": "changed"}, f)
        keep_copy(path, json.dumps({"schema_version": 2}))
        self.assertEqual(json.loads(pathlib.Path(kept).read_text())["tag"], "old", "never overwritten")

    def test_accepts_relative_paths(self):
        sj = self.mod.safe_join
        real_base = os.path.realpath(self.base)
        self.assertEqual(sj(self.base, "sub/a.py"), os.path.join(real_base, "sub", "a.py"))
        self.assertEqual(sj(self.base, "sub\\b.html"), os.path.join(real_base, "sub", "b.html"))
        self.assertEqual(sj(self.base, "./sub/./c.txt"), os.path.join(real_base, "sub", "c.txt"))

    def test_rejects_unsafe_paths(self):
        sj = self.mod.safe_join
        for bad in (
            "",
            ".",
            "./",
            "..",
            "../x",
            "sub/../../x",
            "..\\x",
            "sub\\..\\..\\x",
            "/etc/passwd",
            "\\windows\\x",
            "C:/x",
            "C:\\x",
            "c:x",
            "\\\\server\\share\\x",
            "//server/share/x",
            "a\x00b",
            None,
            123,
        ):
            self.assertIsNone(sj(self.base, bad), f"accepted unsafe path {bad!r}")

    def test_rejects_symlink_escape(self):
        link = os.path.join(self.base, "escape_link")
        try:
            os.symlink(self.tmp, link)
        except (OSError, NotImplementedError):
            self.skipTest("symlinks unavailable")
        self.assertIsNone(self.mod.safe_join(self.base, "escape_link/anything.txt"))

    def test_offline_rewriter_unit(self):
        html = (
            "<html><head>"
            '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
            '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Roboto+Mono" rel="stylesheet">'
            '<style>@import url("https://fonts.googleapis.com/css?family=Open+Sans");body{color:red}</style>'
            '<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js" integrity="sha384-abc" crossorigin="anonymous"></script>'
            '<script src="https://unpkg.com/chart.js@3.9.1/dist/chart.min.js"></script>'
            "<script src='https://cdnjs.cloudflare.com/ajax/libs/Chart.js/2.9.4/Chart.min.js'></script>"
            '<script src="https://cdn.example.com/lib.js"></script>'
            '<script src="http://127.0.0.1:5050/static/local.js"></script>'
            '</head><body><a href="https://example.org/docs">docs</a></body></html>'
        )
        out, refs = self.mod.rewrite_html_offline(html, "/__simide_vendor__")
        self.assertEqual(out.count('src="/__simide_vendor__/chartjs/chart.umd.js"'), 3)
        self.assertNotIn("integrity", out)
        self.assertNotIn("fonts.googleapis.com", out)
        self.assertNotIn("fonts.gstatic.com", out)
        self.assertIn('id="simide-offline-fonts"', out)
        self.assertIn('font-family:"Inter"', out)
        self.assertIn("body{color:red}", out)
        self.assertEqual(refs, ["https://cdn.example.com/lib.js"])
        self.assertIn('src="https://cdn.example.com/lib.js"', out)

    def test_validators(self):
        m = self.mod
        self.assertEqual(m.validate_dashboard_url("http://127.0.0.1:5050/"), "http://127.0.0.1:5050")
        self.assertEqual(m.validate_dashboard_url("http://localhost:8000"), "http://localhost:8000")
        for bad in (
            "https://127.0.0.1:5050",
            "http://evil.com:5050",
            "http://127.0.0.1:5050/x",
            "javascript:alert(1)",
            "http://127.0.0.1",
            "http://127.0.0.1:99999",
            '"><script>',
        ):
            self.assertIsNone(m.validate_dashboard_url(bad), bad)
        self.assertTrue(m.validate_loopback_browser_url("http://127.0.0.1:5050/dashboard"))
        self.assertTrue(m.validate_loopback_browser_url("https://localhost/"))
        for bad in (
            "file:///etc/passwd",
            "http://evil.com/",
            "http://127.0.0.1:5050@evil.com/",
            "javascript:alert(1)",
            "ftp://127.0.0.1/",
            "http://user:pw@127.0.0.1/",
            "http://0.0.0.0:5050/",
        ):
            self.assertIsNone(m.validate_loopback_browser_url(bad), bad)


class BridgeSecurityTests(unittest.TestCase):
    def test_health_without_token(self):
        status, hdrs, body = jreq("GET", "/sim/health", token=False)
        self.assertEqual(status, 200)
        self.assertEqual(body, {"status": "ok", "service": "simide-bridge", "token_required": True})
        self.assertNotIn("access-control-allow-origin", hdrs)

    def test_status_and_ping_without_token(self):
        for path in ("/sim/status", "/sim/ping"):
            self.assertEqual(request("GET", path, token=False)[0], 200, path)

    def test_missing_or_wrong_token_401(self):
        self.assertEqual(request("GET", "/sim/server/workspace", token=False)[0], 401)
        self.assertEqual(request("GET", "/sim/state", token="wrong-token")[0], 401)
        self.assertEqual(request("GET", "/api/anything", token=False)[0], 401)
        self.assertEqual(request("POST", "/sim/server/set_main_py", {"main_py": "x.py", "py_content": "print(1)"}, token=False)[0], 401)
        self.assertFalse(os.path.exists(os.path.join(_STATE["ws"], "x.py")))

    def test_wrong_host_403(self):
        port = _STATE["port"]
        self.assertEqual(request("GET", "/sim/health", token=False, host=f"evil.example:{port}")[0], 403)
        self.assertEqual(request("GET", "/", token=False, host=f"127.0.0.1:{port + 1}")[0], 403)
        self.assertEqual(request("GET", "/sim/health", token=False, host="127.0.0.1")[0], 403)
        self.assertEqual(request("GET", "/sim/health", token=False, host=f"localhost:{port}")[0], 200)
        self.assertEqual(request("GET", "/sim/health", token=False, host=f"[::1]:{port}")[0], 200)

    def test_no_cors_headers(self):
        status, hdrs, _ = request(
            "OPTIONS",
            "/sim/server/set_main_py",
            token=False,
            headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
        )
        self.assertEqual(status, 204)
        self.assertFalse(any(k.startswith("access-control-") for k in hdrs), hdrs)
        for method, path, body in (
            ("GET", "/sim/health", None),
            ("GET", "/sim/server/workspace", None),
            ("POST", "/sim/server/workspace", {"files": []}),
            ("GET", "/", None),
        ):
            _s, hdrs, _ = request(method, path, body, headers={"Origin": "https://evil.example"})
            self.assertFalse(any(k.startswith("access-control-") for k in hdrs), (path, hdrs))

    def test_text_plain_post_415(self):
        status, _h, body = jreq(
            "POST", "/sim/server/set_main_py", json.dumps({"main_py": "../plain_escape.py", "py_content": "x=1"}), ctype="text/plain"
        )
        self.assertEqual(status, 415)
        self.assertFalse(os.path.exists(os.path.join(_STATE["base"], "plain_escape.py")))
        status, _h, _b = jreq("POST", "/sim/server/workspace", json.dumps({"files": []}), ctype="application/x-www-form-urlencoded")
        self.assertEqual(status, 415)

    def test_body_limits(self):
        port = _STATE["port"]
        common = [f"Host: 127.0.0.1:{port}", f"X-SimIDE-Token: {TOKEN}", "Content-Type: application/json"]
        status, _ = raw_http(["POST /sim/server/workspace HTTP/1.1"] + common + [f"Content-Length: {64 * 1024 * 1024 + 1}"])
        self.assertEqual(status, 413)
        status, _ = raw_http(["POST /sim/server/workspace HTTP/1.1"] + common)
        self.assertEqual(status, 400)
        status, _ = raw_http(["POST /sim/server/workspace HTTP/1.1"] + common + ["Content-Length: -5"])
        self.assertEqual(status, 400)
        status, _ = raw_http(["POST /sim/server/workspace HTTP/1.1"] + common + ["Content-Length: abc"])
        self.assertEqual(status, 400)

    def test_invalid_json_400(self):
        self.assertEqual(request("POST", "/sim/server/workspace", "{not json")[0], 400)
        self.assertEqual(request("POST", "/sim/server/workspace", "[1,2]")[0], 400)

    def test_unknown_routes_404(self):
        self.assertEqual(request("GET", "/sim/does_not_exist")[0], 404)
        self.assertEqual(request("POST", "/sim/does_not_exist", {})[0], 404)
        self.assertEqual(request("GET", "/not_a_route", token=False)[0], 404)

    def test_static_serving_and_traversal(self):
        self.assertEqual(request("GET", "/src/app.js", token=False)[0], 200)
        self.assertEqual(request("GET", "/qa/simide_runtime_suites.js", token=False)[0], 200)
        s, h, b = request("GET", "/assets/vendor/chartjs/chart.umd.js", token=False)
        self.assertEqual(s, 200)
        self.assertTrue(h.get("content-type", "").startswith("application/javascript"))
        for path in (
            "/src/../simide_bridge.py",
            "/src/../../secret.txt",
            "/assets/..%2f..%2fsecret.txt",
            "/qa/%2e%2e/%2e%2e/secret.txt",
            "/src/..%5c..%5csecret.txt",
            "/assets/%2fetc%2fpasswd",
            "/src/C:%5cWindows%5cwin.ini",
            "/qa/..;/secret.txt",
        ):
            s, _h, b = request("GET", path, token=False)
            self.assertNotEqual(s, 200, path)
            self.assertNotIn(SECRET_MARKER.encode(), b, path)
            self.assertNotIn(b"def safe_join", b, path)

    def test_studio_token_and_qa_injection(self):
        s, h, b = request("GET", "/", token=False)
        html = b.decode("utf-8", "replace")
        self.assertEqual(s, 200)
        self.assertIn('window.SIMIDE_BRIDGE_TOKEN="test-token";', html)
        self.assertLess(html.lower().index("<head"), html.index("SIMIDE_BRIDGE_TOKEN"))
        self.assertNotIn("/qa/simide_runtime_suites.js", html)
        s, _h, b = request("GET", "/?simide_qa=1", token=False)
        html = b.decode("utf-8", "replace")
        qa_tag = '<script defer src="/qa/simide_runtime_suites.js"></script>'
        self.assertIn(qa_tag, html)
        if "</body>" in html.lower():
            self.assertLess(html.index(qa_tag), html.lower().rindex("</body>"))

    def test_qa_report_roundtrip(self):
        self.assertEqual(request("GET", "/sim/qa/report", token=False)[0], 401)
        status, _h, body = jreq("POST", "/sim/qa/report", {"suite": "smoke", "passed": 3, "failed": 0})
        self.assertEqual(status, 200)
        status, _h, body = jreq("GET", "/sim/qa/report")
        self.assertEqual(status, 200)
        self.assertEqual(body, {"suite": "smoke", "passed": 3, "failed": 0})

    def test_open_browser_rejects_non_loopback(self):
        for url in (
            "file:///etc/passwd",
            "http://evil.example/",
            "http://127.0.0.1:5050@evil.example/",
            "javascript:alert(1)",
            "ftp://127.0.0.1/x",
            "http://0.0.0.0:5050/",
        ):
            status, _h, body = jreq("POST", "/sim/open_browser", {"url": url, "port": 5050})
            self.assertEqual(status, 400, url)
            self.assertEqual(body.get("status"), "error")

    def test_set_dashboard_url_validation(self):
        status, _h, _b = jreq("POST", "/sim/set", {"dashboard_url": "http://evil.example:80", "push_now": False})
        self.assertEqual(status, 400)
        status, _h, _b = jreq("POST", "/sim/set", {"node": "__dict__", "updates": {"x": 1}, "push_now": False})
        self.assertEqual(status, 400)

    def test_save_disk_file_containment(self):
        for rel in ("../escape.json", "/tmp/x.json", "simide_bridge.py", "src/evil.js", ".simide/x.json"):
            status, _h, _b = jreq("POST", "/sim/save_disk_file", {"rel_path": rel, "content": "{}"})
            self.assertEqual(status, 400, rel)
        self.assertFalse(os.path.exists(os.path.join(_STATE["outer"], "escape.json")))
        status, _h, body = jreq("POST", "/sim/save_disk_file", {"rel_path": "projects/nodeA/layout.json", "content": "{}"})
        self.assertEqual(status, 200)
        self.assertTrue(os.path.isfile(os.path.join(_STATE["base"], "projects", "nodeA", "layout.json")))


class SchematicTreeStateTests(unittest.TestCase):
    def test_schematic_tree_roundtrip_and_sanitising(self):
        good = {
            "version": 7,
            "page_numbering": "node",
            "groups": [
                {"id": "grp_1", "name": "Ground <b>Tank</b>" + "x" * 100, "expanded": False, "children": ["node_a", "bad id!", "../x"]}
            ],
            "root": ["grp_1", "node_b", "../evil", 5],
            "open": {"node_a": True, "grp:grp_1": False, "k" * 200: True},
            "extra": {"x": 1},
        }
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"schematic_tree": good})
        self.assertEqual(status, 200)
        tree = data["schematic_tree"]
        self.assertEqual(tree["version"], 1)
        self.assertEqual(tree["page_numbering"], "node")
        self.assertNotIn("extra", tree)
        g = tree["groups"][0]
        self.assertEqual(g["id"], "grp_1")
        self.assertEqual(len(g["name"]), 60)
        self.assertNotIn("<", g["name"])
        self.assertEqual(g["expanded"], False)
        self.assertEqual(g["children"], ["node_a"], "invalid node ids dropped")
        self.assertEqual(tree["root"], ["grp_1", "node_b"], "path-like and non-string root entries dropped")
        self.assertEqual(tree["open"], {"node_a": True, "grp:grp_1": False}, "over-long keys dropped")
        status, _h, data = jreq("GET", "/sim/tree/state")
        self.assertEqual(status, 200)
        self.assertEqual(data["schematic_tree"]["groups"][0]["children"], ["node_a"], "persisted and returned by the tree state")
        # a later save of unrelated state keeps the tree
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"sidebar_open": True})
        self.assertEqual(data["schematic_tree"]["root"], ["grp_1", "node_b"])

    def test_schematic_tree_limits_and_type_check(self):
        many = {"groups": [{"id": f"grp_{i}", "name": "g", "children": []} for i in range(300)], "root": [f"grp_{i}" for i in range(2000)]}
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"schematic_tree": many})
        self.assertEqual(status, 200)
        self.assertEqual(len(data["schematic_tree"]["groups"]), 100)
        self.assertEqual(len(data["schematic_tree"]["root"]), 700)
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"schematic_tree": "not an object"})
        self.assertEqual(status, 400)
        status, _h, _d = jreq("POST", "/sim/tree/save_state", {"schematic_tree": {}}, token=False)
        self.assertEqual(status, 401)
        status, _h, data = jreq(
            "POST", "/sim/tree/save_state", {"schematic_tree": {"groups": [{"id": "grp_dup"}, {"id": "grp_dup"}, {"id": "nogrp"}]}}
        )
        self.assertEqual([g["id"] for g in data["schematic_tree"]["groups"]], ["grp_dup"], "duplicate / malformed group ids dropped")


class TitleBlockStateTests(unittest.TestCase):
    def test_title_block_roundtrip_and_sanitising(self):
        raw = {"project": "Pump <b>house</b>\x07 " + "p" * 100, "drawn_by": ["not", "text"], "revision": 3, "extra": "dropped"}
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"title_block": raw})
        self.assertEqual(status, 200)
        tb = data["title_block"]
        self.assertEqual(sorted(tb), ["drawn_by", "project", "revision"])
        self.assertNotIn("<", tb["project"])
        self.assertNotIn("\x07", tb["project"])
        self.assertEqual(len(tb["project"]), 80)
        self.assertEqual(tb["drawn_by"], "", "non-text values are dropped")
        self.assertEqual(tb["revision"], "3")
        status, _h, data = jreq("GET", "/sim/tree/state")
        self.assertEqual(data["title_block"]["revision"], "3", "persisted and returned by the tree state")
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"sidebar_open": True})
        self.assertEqual(data["title_block"]["revision"], "3", "kept by unrelated saves")

    def test_title_block_type_check_and_token(self):
        status, _h, _d = jreq("POST", "/sim/tree/save_state", {"title_block": "x"})
        self.assertEqual(status, 400)
        status, _h, _d = jreq("POST", "/sim/tree/save_state", {"title_block": {}}, token=False)
        self.assertEqual(status, 401)


class TitleBlockTemplateTests(unittest.TestCase):
    def test_template_roundtrip_and_sanitising(self):
        tpl = {
            "w": 9999,
            "h": 40,
            "attributes": [
                {"key": "approved_by", "label": "Approved <b>by</b>"},
                {"key": "project", "label": "dup builtin"},
                {"key": "Bad Key"},
            ],
            "items": [
                {"id": "frame", "type": "rect", "x": -5, "y": 0, "w": 9999, "h": 40, "lw": 9},
                {
                    "id": "frame",
                    "type": "text",
                    "x": 10,
                    "y": 5,
                    "w": 50,
                    "h": 8,
                    "text": "<script>x</script>",
                    "size": 99,
                    "align": "middle",
                    "valign": "top",
                    "color": "red",
                },
                {
                    "id": "a1",
                    "type": "attr",
                    "x": 20,
                    "y": 10,
                    "w": 40,
                    "h": 8,
                    "key": "approved_by",
                    "align": "right",
                    "valign": "bottom",
                    "bold": 1,
                },
                {"id": "a2", "type": "attr", "key": "../etc"},
                {"type": "circle"},
                "junk",
            ],
        }
        status, _h, data = jreq(
            "POST",
            "/sim/tree/save_state",
            {
                "title_block_template": tpl,
                "title_block": {"project": "P", "extra": {"approved_by": "QA <x>", "Bad": "y", "nested": {"a": 1}}},
            },
        )
        self.assertEqual(status, 200)
        t = data["title_block_template"]
        self.assertEqual((t["w"], t["h"]), (400, 40))
        self.assertEqual(t["attributes"], [{"key": "approved_by", "label": "Approved bby/b"}])
        self.assertEqual([i["type"] for i in t["items"]], ["rect", "text", "attr"], "bad key / type / non-dict dropped")
        rect, text, attr = t["items"]
        self.assertEqual((rect["x"], rect["w"], rect["lw"]), (0, 400, 3))
        self.assertNotEqual(text["id"], "frame", "duplicate id renamed")
        self.assertNotIn("<", text["text"])
        self.assertEqual((text["size"], text["align"], text["valign"], text["color"]), (20, "left", "top", "normal"))
        self.assertEqual((attr["key"], attr["align"], attr["valign"], attr["bold"]), ("approved_by", "right", "bottom", True))
        self.assertEqual(data["title_block"]["extra"], {"approved_by": "QA x"})
        status, _h, data = jreq("GET", "/sim/tree/state")
        self.assertEqual(data["title_block_template"]["items"][2]["key"], "approved_by", "persisted and returned")

    def test_template_type_check(self):
        status, _h, _d = jreq("POST", "/sim/tree/save_state", {"title_block_template": {"w": 10}})
        self.assertEqual(status, 400)
        status, _h, _d = jreq("POST", "/sim/tree/save_state", {"title_block_template": {"items": []}}, token=False)
        self.assertEqual(status, 401)


class TitleBlockLibraryTests(unittest.TestCase):
    TPL = {
        "w": 150,
        "h": 25,
        "items": [
            {"id": "r", "type": "rect", "x": 0, "y": 0, "w": 150, "h": 25},
            {"id": "t", "type": "text", "x": 0, "y": 0, "w": 150, "h": 25, "text": "<b>Lib</b>", "align": "center"},
        ],
        "attributes": [{"key": "customer", "label": "Customer"}],
    }

    def test_save_list_get_overwrite_delete(self):
        status, _h, data = jreq("POST", "/sim/title_blocks/save", {"name": "QA Plant / A3 (v1)", "template": self.TPL})
        self.assertEqual(status, 200)
        self.assertEqual(data["file"], "QA_Plant_A3_v1.json", "name -> safe file name")
        status, _h, data = jreq("POST", "/sim/title_blocks/save", {"name": "QA Plant / A3 (v1)", "template": self.TPL})
        self.assertEqual(status, 409, "no silent overwrite")
        status, _h, data = jreq(
            "POST", "/sim/title_blocks/save", {"name": "QA Plant / A3 (v1)", "template": dict(self.TPL, h=30), "overwrite": True}
        )
        self.assertEqual(status, 200)
        status, _h, data = jreq("GET", "/sim/title_blocks")
        entry = [t for t in data["templates"] if t["file"] == "QA_Plant_A3_v1.json"][0]
        self.assertEqual(
            (entry["name"], entry["w"], entry["h"], entry["items"], entry["attributes"]), ("QA Plant / A3 (v1)", 150, 30, 2, 1)
        )
        status, _h, data = jreq("GET", "/sim/title_blocks/get?file=QA_Plant_A3_v1.json")
        self.assertEqual(status, 200)
        self.assertEqual(data["template"]["items"][1]["text"], "bLib/b", "stored sanitised")
        status, _h, data = jreq("POST", "/sim/title_blocks/delete", {"file": "QA_Plant_A3_v1.json"})
        self.assertEqual(status, 200)
        status, _h, _d = jreq("GET", "/sim/title_blocks/get?file=QA_Plant_A3_v1.json")
        self.assertEqual(status, 404)

    def test_rejects_bad_names_paths_templates_and_tokens(self):
        for bad in ("", "///", "..", "\u0000"):
            status, _h, _d = jreq("POST", "/sim/title_blocks/save", {"name": bad, "template": self.TPL})
            self.assertEqual(status, 400, bad)
        status, _h, _d = jreq("POST", "/sim/title_blocks/save", {"name": "ok", "template": {"w": 1}})
        self.assertEqual(status, 400)
        for bad in ("../workspace_tree.json", "x.txt", ".hidden.json", "a/b.json"):
            status, _h, _d = jreq("GET", "/sim/title_blocks/get?file=" + bad)
            self.assertEqual(status, 404, bad)
            status, _h, _d = jreq("POST", "/sim/title_blocks/delete", {"file": bad})
            self.assertEqual(status, 404, bad)
        status, _h, _d = jreq("POST", "/sim/title_blocks/save", {"name": "ok", "template": self.TPL}, token=False)
        self.assertEqual(status, 401)
        status, _h, _d = jreq("GET", "/sim/title_blocks", token=False)
        self.assertEqual(status, 401)


class SafeDiagramPersistenceTests(unittest.TestCase):
    """Paket A1: atomic writes, rotating .bak, rev / base_rev conflicts, suspicious payloads, validation."""

    @staticmethod
    def _node():
        status, _h, data = jreq("GET", "/sim/tree/state")
        found = [n for n in data.get("nodes", []) if n.get("name") == "a1_safe_node"]
        if not found:
            status, _h, data = jreq("POST", "/sim/tree/add_node", {"name": "a1_safe_node"})
            found = [n for n in data.get("nodes", []) if n.get("name") == "a1_safe_node"]
        return found[0]

    @staticmethod
    def _diag(n_parts, extra=None):
        d = {"version": 1, "parts": [{"id": f"p{i}", "type": "wokwi-led"} for i in range(n_parts)], "connections": []}
        d.update(extra or {})
        return json.dumps(d)

    def _save(self, node, diag, **kw):
        body = {"node_id": node["id"], "diagram_content": diag}
        body.update(kw)
        return jreq("POST", "/sim/tree/save_state", body)

    def _path(self, node):
        status, _h, data = jreq("GET", "/sim/tree/state")
        cur = [n for n in data["nodes"] if n["id"] == node["id"]][0]
        return os.path.join(_STATE["base"], "projects", cur.get("folder") or cur["name"], cur.get("diagram_file") or "diagram.json")

    def test_rev_conflict_force_and_backups(self):
        node = self._node()
        rev0 = node["diagram_rev"]
        status, _h, data = self._save(node, self._diag(8), base_rev=rev0, force=True)
        self.assertEqual(status, 200)
        rev1 = data["saved_rev"]
        self.assertEqual(rev1, rev0 + 1)
        status, _h, data = self._save(node, self._diag(8), base_rev=rev0)
        self.assertEqual(status, 409, "stale base_rev")
        self.assertEqual((data["status"], data["rev"]), ("conflict", rev1))
        status, _h, data = self._save(node, self._diag(9), base_rev=rev1)
        self.assertEqual((status, data["saved_rev"]), (200, rev1 + 1))
        status, _h, data = self._save(node, self._diag(9), base_rev=rev0, force=True)
        self.assertEqual((status, data["saved_rev"]), (200, rev1 + 2), "force overrides a stale base_rev")
        path = self._path(node)
        for suffix in (".bak", ".bak2", ".bak3"):
            self.assertTrue(os.path.isfile(path + suffix), suffix)
        self.assertEqual(json.loads(pathlib.Path(path + ".bak").read_text())["rev"], rev1 + 1, ".bak = previous version")
        status, _h, data = jreq("GET", "/sim/tree/state")
        self.assertEqual([n for n in data["nodes"] if n["id"] == node["id"]][0]["diagram_rev"], rev1 + 2)

    def test_suspicious_drop_invalid_and_untouched_file(self):
        node = self._node()
        status, _h, data = self._save(node, self._diag(10), force=True)
        rev = data["saved_rev"]
        path = self._path(node)
        before = pathlib.Path(path).read_text(encoding="utf-8")
        status, _h, data = self._save(node, self._diag(3), base_rev=rev)
        self.assertEqual((status, data["status"], data["parts_before"], data["parts_after"]), (409, "suspicious", 10, 3))
        for bad in ("{not json", json.dumps({"parts": "x", "connections": []}), json.dumps([1, 2])):
            status, _h, data = self._save(node, bad, base_rev=rev)
            self.assertEqual((status, data["status"]), (400, "invalid"), bad)
        self.assertEqual(pathlib.Path(path).read_text(encoding="utf-8"), before, "rejected saves never touch the file")
        status, _h, data = self._save(node, self._diag(3), base_rev=rev, force=True)
        self.assertEqual(status, 200, "force accepts the drop")

    def test_newer_schema_is_read_only_and_unknown_keys_kept(self):
        node = self._node()
        status, _h, data = self._save(node, self._diag(6, {"namedViews": [{"id": "nv1"}], "futureKey": {"a": 1}}), force=True)
        path = self._path(node)
        stored = json.loads(pathlib.Path(path).read_text())
        self.assertEqual((stored["namedViews"], stored["futureKey"]), ([{"id": "nv1"}], {"a": 1}), "unknown root keys kept")
        stored["schema_version"] = 99
        pathlib.Path(path).write_text(json.dumps(stored))
        status, _h, data = self._save(node, self._diag(6), force=True)
        self.assertEqual((status, data["status"]), (409, "newer_schema"))
        self.assertEqual(json.loads(pathlib.Path(path).read_text())["schema_version"], 99, "newer file untouched even with force")
        stored["schema_version"] = 3
        pathlib.Path(path).write_text(json.dumps(stored))

    def test_schema_upgrade_keeps_pre_migration_copy(self):
        """FND-A4: the first save that raises the schema keeps the old file as .schema-v<old>.bak, never overwritten."""
        node = self._node()
        path = self._path(node)
        self._save(node, self._diag(6), force=True)
        old = dict(json.loads(pathlib.Path(path).read_text()), schema_version=1, legacy_marker="v1")
        old.pop("rev", None)
        pathlib.Path(path).write_text(json.dumps(old))
        keep = path + ".schema-v1.bak"
        if os.path.exists(keep):
            os.remove(keep)
        status, _h, data = self._save(node, self._diag(6, {"schema_version": 2}), force=True)
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(pathlib.Path(keep).read_text())["legacy_marker"], "v1", "pre-migration original kept")
        status, _h, data = self._save(node, self._diag(6, {"schema_version": 2}), force=True)
        self.assertEqual(json.loads(pathlib.Path(keep).read_text())["legacy_marker"], "v1", "same-schema saves never touch it")
        os.remove(keep)

    def test_nets_are_sanitized_on_save(self):
        """Package B1: `nets` must be a list; records are cleaned like nets.mjs normalizeNets."""
        node = self._node()
        nets = [
            {"id": "net_1", "anchor": "k1:13", "name": "<PUMP>", "class": "Control", "wireNo": "101"},
            {"id": "net_1", "anchor": "k1:14", "name": "dup"},
            {"id": "net_2", "anchor": "nopin", "name": "x"},
            {"id": "net_3", "anchor": "a:1"},
            "junk",
        ]
        status, _h, data = self._save(node, self._diag(6, {"schema_version": 3, "nets": nets}), force=True)
        self.assertEqual(status, 200)
        stored = json.loads(pathlib.Path(self._path(node)).read_text())["nets"]
        self.assertEqual(
            stored,
            [
                {
                    "id": "net_1",
                    "anchor": "k1:13",
                    "name": "PUMP",
                    "wireNo": "101",
                    "potential": "",
                    "class": "control",
                    "nameSource": "user",
                }
            ],
        )
        status, _h, data = self._save(node, self._diag(6, {"nets": {"a": 1}}), force=True)
        self.assertEqual((status, data["status"]), (400, "invalid"))

    def test_failed_write_keeps_original(self):
        node = self._node()
        status, _h, data = self._save(node, self._diag(6), force=True)
        path = self._path(node)
        before = pathlib.Path(path).read_text(encoding="utf-8")
        bridge_mod = _load_bridge_module()
        real = bridge_mod.os.replace

        def boom(src, dst):
            if dst == path:
                raise OSError("disk full")
            return real(src, dst)

        bridge_mod.os.replace = boom
        try:
            with self.assertRaises(OSError):
                bridge_mod._write_text_safely(path, '{"parts": [], "connections": []}', backups=False)
        finally:
            bridge_mod.os.replace = real
        self.assertEqual(pathlib.Path(path).read_text(encoding="utf-8"), before, "original intact after a failed write")
        self.assertFalse([f for f in os.listdir(os.path.dirname(path)) if f.endswith(".tmp")], "temp file removed")

    def test_stale_temp_cleanup(self):
        bridge_mod = _load_bridge_module()
        folder = os.path.join(_STATE["base"], "projects")
        old_tmp = os.path.join(folder, ".diagram.json.abc.tmp")
        new_tmp = os.path.join(folder, ".diagram.json.def.tmp")
        for f in (old_tmp, new_tmp):
            pathlib.Path(f).write_text("x")
        os.utime(old_tmp, (time.time() - 7200, time.time() - 7200))
        self.assertGreaterEqual(bridge_mod._cleanup_stale_temp_files(_STATE["base"]), 1)
        self.assertFalse(os.path.exists(old_tmp))
        self.assertTrue(os.path.exists(new_tmp), "recent temp files are kept")
        os.remove(new_tmp)


class SheetFormatTests(unittest.TestCase):
    def test_cover_sanitised_and_returned(self):
        status, _h, data = jreq(
            "POST",
            "/sim/tree/save_state",
            {"cover": {"supply": "3/N/PE AC 400 V <b>", "frequency": "50 Hz", "evil": "x", "notes": "n" * 300}},
        )
        self.assertEqual(status, 200)
        self.assertEqual(data["cover"]["supply"], "3/N/PE AC 400 V b")
        self.assertNotIn("evil", data["cover"])
        self.assertEqual(len(data["cover"]["notes"]), 200)
        status, _h, data = jreq("GET", "/sim/tree/state")
        self.assertEqual(data["cover"]["frequency"], "50 Hz")
        status, _h, _d = jreq("POST", "/sim/tree/save_state", {"cover": "nope"})
        self.assertEqual(status, 400)

    def test_abbreviations_sanitised_and_returned(self):
        status, _h, data = jreq(
            "POST",
            "/sim/tree/save_state",
            {
                "abbreviations": [
                    {"abbr": "TR<A>", "meaning": "Transfer <pump> A"},
                    {"abbr": "tra", "meaning": "dup"},
                    {"abbr": "", "meaning": "x"},
                    "bad",
                ]
            },
        )
        self.assertEqual((status, data["abbreviations"]), (200, [{"abbr": "TRA", "meaning": "Transfer pump A"}]))
        status, _h, data = jreq("GET", "/sim/tree/state")
        self.assertEqual(data.get("abbreviations"), [{"abbr": "TRA", "meaning": "Transfer pump A"}])  # sent back on load
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"toc_mode": "project"})
        self.assertEqual(data.get("toc_mode"), "project")  # P76 setting survives a reload
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"abbreviations": "nope"})
        self.assertEqual(status, 400)

    def test_sheet_format_sanitised_and_returned(self):
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"sheet_format": {"size": "a2", "orientation": "portrait", "w_mm": 1}})
        self.assertEqual((status, data["sheet_format"]), (200, {"size": "A2", "orientation": "portrait"}))
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"sheet_format": {"size": "custom", "w_mm": 99999, "h_mm": "x"}})
        self.assertEqual(data["sheet_format"], {"size": "custom", "orientation": "landscape", "w_mm": 5000, "h_mm": 297})
        status, _h, data = jreq("POST", "/sim/tree/save_state", {"sheet_format": {"size": "B5"}})
        self.assertEqual(data["sheet_format"]["size"], "A3", "unknown size -> A3")
        status, _h, _d = jreq("POST", "/sim/tree/save_state", {"sheet_format": "A3"})
        self.assertEqual(status, 400)
        status, _h, data = jreq("GET", "/sim/tree/state")
        self.assertEqual(data["sheet_format"]["size"], "A3")


class ProjectScenarioTests(unittest.TestCase):
    def test_scenarios_list_and_containment(self):
        scn = os.path.join(_STATE["base"], "projects", "nodeS", "scenarios")
        os.makedirs(scn, exist_ok=True)
        with open(os.path.join(scn, "a.json"), "w", encoding="utf-8") as fh:
            fh.write('{"id": "a"}')
        with open(os.path.join(scn, "notes.txt"), "w", encoding="utf-8") as fh:
            fh.write("ignored")
        status, _h, data = jreq("GET", "/sim/project/scenarios?folder=nodeS")
        self.assertEqual(status, 200)
        self.assertEqual([f["name"] for f in data["files"]], ["a.json"])
        self.assertEqual(json.loads(data["files"][0]["content"])["id"], "a")
        status, _h, data = jreq("GET", "/sim/project/scenarios?folder=missing_node")
        self.assertEqual((status, data["files"]), (200, []))
        for bad in ("..", "../..", "nodeS/../..", "%2e%2e", ".hidden", ""):
            status, _h, _d = jreq("GET", "/sim/project/scenarios?folder=" + bad)
            self.assertEqual(status, 400, bad)
        status, _h, _d = jreq("GET", "/sim/project/scenarios?folder=nodeS", token=False)
        self.assertEqual(status, 401)


class ServerTabContractTests(unittest.TestCase):
    def ws(self, *parts):
        return os.path.join(_STATE["ws"], *parts)

    def test_a_traversal_rejected_on_set_main_py(self):
        for bad in ("../evil.py", "..\\evil.py", "/tmp/evil_abs.py", "C:/evil.py", "sub/../../evil.py", ".simide/evil.py"):
            status, _h, body = jreq("POST", "/sim/server/set_main_py", {"main_py": bad, "py_content": "print('x')"})
            self.assertEqual(status, 400, bad)
            self.assertEqual(body.get("status"), "error")
        self.assertFalse(os.path.exists(os.path.join(_STATE["base"], "evil.py")))
        self.assertFalse(os.path.exists(os.path.join(_STATE["outer"], "evil.py")))

    def test_b_set_main_py_missing_file_404(self):
        status, _h, body = jreq("POST", "/sim/server/set_main_py", {"main_py": "does/not/exist.py"})
        self.assertEqual(status, 404)
        self.assertEqual(body.get("status"), "error")
        self.assertTrue(body.get("message"))

    def test_c_workspace_sync_traversal_and_hidden(self):
        status, _h, body = jreq(
            "POST",
            "/sim/server/workspace",
            {
                "folders": ["../outside_dir", "okdir"],
                "files": [
                    {"path": "../escape.txt", "content": "x"},
                    {"path": "..\\escape2.txt", "content": "x"},
                    {"path": "/tmp/simide_abs_escape.txt", "content": "x"},
                    {"path": ".simide/server_state.json", "content": json.dumps({"main_py": "hijack.py"})},
                    {"path": "okdir/ok.txt", "content": "fine"},
                ],
            },
        )
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(body.get("rejected", [])), 5)
        self.assertFalse(os.path.exists(os.path.join(_STATE["base"], "escape.txt")))
        self.assertFalse(os.path.exists(os.path.join(_STATE["base"], "outside_dir")))
        self.assertTrue(os.path.isfile(self.ws("okdir", "ok.txt")))
        self.assertNotEqual(body.get("main_py"), "hijack.py")

    def test_d_main_py_persistence_roundtrip(self):
        status, _h, body = jreq(
            "POST", "/sim/server/set_main_py", {"main_py": "app/main.py", "py_content": "print('main')\n", "entry_route": "/home"}
        )
        self.assertEqual(status, 200, body)
        self.assertEqual(body["main_py"], "app/main.py")
        self.assertIn("kept_existing", body)
        self.assertIn("generated_files", body)
        state_file = self.ws(".simide", "server_state.json")
        self.assertTrue(os.path.isfile(state_file))
        with open(state_file, encoding="utf-8") as fh:
            self.assertEqual(json.load(fh)["main_py"], "app/main.py")

        status, _h, ws = jreq("GET", "/sim/server/workspace")
        self.assertEqual(status, 200)
        self.assertEqual(ws["main_py"], "app/main.py")
        self.assertEqual(ws["entry_route"], "/home")
        self.assertFalse(any(f["path"].startswith(".") or "/." in f["path"] for f in ws["files"]))
        self.assertFalse(any(d.startswith(".") for d in ws["folders"]))
        self.assertTrue(all("mtime" in f for f in ws["files"]))

        # Workspace sync ignores main_py; entry_route may change
        jreq(
            "POST",
            "/sim/server/workspace",
            {"main_py": "other.py", "entry_route": "/dash", "port": 5050, "files": [{"path": "other.py", "content": "print('other')\n"}]},
        )
        status, _h, ws = jreq("GET", "/sim/server/workspace")
        self.assertEqual(ws["main_py"], "app/main.py")
        self.assertEqual(ws["entry_route"], "/dash")

        # Deleting an unrelated file keeps main_py
        status, _h, body = jreq("POST", "/sim/server/delete_file", {"path": "other.py", "main_py": "other.py"})
        self.assertEqual(status, 200)
        self.assertEqual(body["main_py"], "app/main.py")

        # Deleting the main file clears main_py and never picks another file
        jreq("POST", "/sim/server/workspace", {"files": [{"path": "spare.py", "content": "print('spare')\n"}]})
        status, _h, body = jreq("POST", "/sim/server/delete_file", {"path": "app/main.py"})
        self.assertEqual(status, 200)
        self.assertTrue(body["deleted"])
        self.assertEqual(body["main_py"], "")
        status, _h, ws = jreq("GET", "/sim/server/workspace")
        self.assertEqual(ws["main_py"], "")

        # dashboard/start without a main file -> 409
        status, _h, body = jreq("POST", "/sim/dashboard/start", {"port": _free_port(), "entry_route": "/"})
        self.assertEqual(status, 409)
        self.assertIn("Set Main", body.get("message", ""))

    def test_e_delete_file_traversal(self):
        keep = os.path.join(_STATE["base"], "keep_me.txt")
        for bad in ("../keep_me.txt", "..\\keep_me.txt", "/etc/hosts", "", ".simide/server_state.json"):
            status, _h, _b = jreq("POST", "/sim/server/delete_file", {"path": bad})
            self.assertEqual(status, 400, bad)
        self.assertTrue(os.path.isfile(keep))

    def test_f_delete_folder(self):
        jreq("POST", "/sim/server/workspace", {"files": [{"path": "pkg/sub/m.py", "content": "print('m')\n"}]})
        status, _h, body = jreq("POST", "/sim/server/set_main_py", {"main_py": "pkg/sub/m.py"})
        self.assertEqual(status, 200)
        for bad in ("../", "..", "", ".", "/", "./", "../simide_app", ".simide"):
            status, _h, _b = jreq("POST", "/sim/server/delete_folder", {"folder": bad})
            self.assertEqual(status, 400, bad)
        self.assertTrue(os.path.isdir(_STATE["ws"]))
        status, _h, body = jreq("POST", "/sim/server/delete_folder", {"folder": "pkg"})
        self.assertEqual(status, 200)
        self.assertEqual(set(body), {"status", "deleted", "folder", "main_py"})
        self.assertTrue(body["deleted"])
        self.assertEqual(body["folder"], "pkg")
        self.assertEqual(body["main_py"], "")
        self.assertFalse(os.path.exists(self.ws("pkg")))
        self.assertEqual(jreq("GET", "/sim/server/workspace")[2]["main_py"], "")

    def test_g_template_never_overwritten(self):
        original = b"<!DOCTYPE html><html><body>USER TEMPLATE \xc3\xa9 keep me</body></html>"
        inline_existing = b"<html><body>user dash.html must stay</body></html>"
        py = (
            "from flask import Flask, render_template, render_template_string\n"
            "app = Flask(__name__)\n"
            "DASH_TEMPLATE = '''<html><body>" + "inline template body " * 10 + "</body></html>'''\n"
            "@app.route('/')\n"
            "def index():\n"
            "    return render_template('index.html')\n"
            "@app.route('/missing')\n"
            "def missing():\n"
            "    return render_template('missing.html')\n"
            "@app.route('/dash')\n"
            "def dash():\n"
            "    return render_template_string(DASH_TEMPLATE)\n"
        )
        os.makedirs(self.ws("tpl", "templates"), exist_ok=True)
        with open(self.ws("tpl", "templates", "index.html"), "wb") as fh:
            fh.write(original)
        with open(self.ws("tpl", "templates", "dash.html"), "wb") as fh:
            fh.write(inline_existing)
        status, _h, body = jreq("POST", "/sim/server/set_main_py", {"main_py": "tpl/main.py", "py_content": py})
        self.assertEqual(status, 200, body)
        with open(self.ws("tpl", "templates", "index.html"), "rb") as fh:
            self.assertEqual(fh.read(), original)
        with open(self.ws("tpl", "templates", "dash.html"), "rb") as fh:
            self.assertEqual(fh.read(), inline_existing)
        self.assertIn("tpl/templates/index.html", body["kept_existing"])
        gen_paths = [g["path"] if isinstance(g, dict) else g for g in body["generated_files"]]
        self.assertEqual(gen_paths, ["tpl/templates/missing.html"])
        placeholder = self.ws("tpl", "templates", "missing.html")
        with open(placeholder, "rb") as fh:
            ph = fh.read()
        self.assertIn(b"missing.html", ph)
        self.assertNotIn(b"http://", ph.replace(b"http://127.0.0.1", b""))
        self.assertNotIn(b"https://", ph)
        routes = {r["route"]: r for r in body["routes"]}
        self.assertEqual(routes["/dash"]["source_type"], "inline")
        self.assertEqual(routes["/dash"]["html_path"], "")
        self.assertIn("inline template body", routes["/dash"]["inline_html"])
        # The user edits the placeholder; a second discovery must keep the edit
        with open(placeholder, "wb") as fh:
            fh.write(b"<html>edited by user</html>")
        status, _h, body2 = jreq("POST", "/sim/server/set_main_py", {"main_py": "tpl/main.py"})
        self.assertEqual(status, 200)
        self.assertEqual(body2["generated_files"], [])
        with open(placeholder, "rb") as fh:
            self.assertEqual(fh.read(), b"<html>edited by user</html>")

    def test_h_offline_rewrite_endpoint(self):
        self.assertEqual(request("POST", "/sim/server/offline_rewrite", {"html": "<p>x</p>"}, token=False)[0], 401)
        html = (
            '<html><head><link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">'
            '<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>'
            '<script src="https://cdn.example.com/other.js"></script></head><body></body></html>'
        )
        status, _h, body = jreq("POST", "/sim/server/offline_rewrite", {"html": html})
        self.assertEqual(status, 200)
        expected = f'src="http://127.0.0.1:{_STATE["port"]}/assets/vendor/chartjs/chart.umd.js"'
        self.assertIn(expected, body["html"])
        self.assertNotIn("fonts.googleapis.com", body["html"])
        self.assertEqual(body["online_refs"], ["https://cdn.example.com/other.js"])
        self.assertEqual(jreq("POST", "/sim/server/offline_rewrite", {"html": 5})[0], 400)

    def test_i_dashboard_lifecycle_offline_and_loopback(self):
        page = (
            '<html><head><link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">'
            '<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js" integrity="sha384-x" crossorigin="anonymous"></script>'
            "</head><body>dash ok</body></html>"
        )
        py = f"from flask import Flask\napp = Flask(__name__)\nPAGE = {page!r}\n@app.route('/')\ndef index():\n    return PAGE\n"
        status, _h, body = jreq("POST", "/sim/server/set_main_py", {"main_py": "dash/app.py", "py_content": py})
        self.assertEqual(status, 200, body)
        with open(self.ws("dash", "app.py"), encoding="utf-8") as fh:
            disk_before = fh.read()
        dport = _free_port()
        status, _h, body = jreq(
            "POST", "/sim/dashboard/start", {"port": dport, "entry_route": "/", "open_terminal": False, "open_browser": False}
        )
        self.assertEqual(status, 200, body)
        self.assertTrue(body["dashboard_running"])
        try:
            s, h, b = request("GET", "/", token=False, port=dport)
            self.assertEqual(s, 200)
            html = b.decode("utf-8")
            self.assertIn('src="/__simide_vendor__/chartjs/chart.umd.js"', html)
            self.assertNotIn("integrity", html)
            self.assertNotIn("fonts.googleapis.com", html)
            self.assertIn("dash ok", html)
            self.assertEqual(request("GET", "/__simide_vendor__/chartjs/chart.umd.js", token=False, port=dport)[0], 200)
            self.assertEqual(request("GET", "/", token=False, port=dport, host=f"evil.example:{dport}")[0], 403)
            s, h, _b = request("GET", "/", token=False, port=dport, headers={"Origin": "https://evil.example"})
            self.assertEqual(s, 403)
            s, h, _b = request("GET", "/", token=False, port=dport, headers={"Origin": f"http://127.0.0.1:{_STATE['port']}"})
            self.assertEqual(s, 200)
            self.assertEqual(h.get("access-control-allow-origin"), f"http://127.0.0.1:{_STATE['port']}")
            with open(self.ws("dash", "app.py"), encoding="utf-8") as fh:
                self.assertEqual(fh.read(), disk_before)
            # Not bound to the LAN: only loopback listens
            self.assertNotEqual(_listening_on_non_loopback(dport), True)
            # A port SimIDE did not start cannot be stopped
            status, _h, body = jreq("POST", "/sim/dashboard/stop", {"port": dport + 1})
            self.assertEqual(status, 409)
        finally:
            status, _h, body = jreq("POST", "/sim/dashboard/stop", {"port": dport})
            self.assertEqual(status, 200)
            self.assertFalse(body["dashboard_running"])


def _listening_on_non_loopback(port):
    """True if something accepts on a non-loopback local address for this port (None if not determinable)."""
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        probe.connect(("192.0.2.1", 9))  # TEST-NET, no packet sent
        lan_ip = probe.getsockname()[0]
        probe.close()
    except OSError:
        return None
    if lan_ip.startswith("127."):
        return None
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((lan_ip, port)) == 0


class TestClusterProfileUniversalA5(unittest.TestCase):
    """Paket A5: cluster profile externalised from simide_bridge.py; neutral empty when absent."""

    def test_neutral_profile_when_absent(self):
        mod = _load_bridge_module()
        with tempfile.TemporaryDirectory(prefix="simide_empty_prof_") as tmp:
            prof = mod.load_cluster_profile(profile_spec=None, base_dir=tmp)
            self.assertEqual(prof["node_port_map"], {})
            self.assertEqual(prof["pin_macro_to_role"], {})
            self.assertEqual(prof["initial_nodes"], {})
            self.assertEqual(mod._build_hostname_to_port(prof["node_port_map"]), {})

    def test_explicit_none_profile_is_neutral(self):
        mod = _load_bridge_module()
        prof = mod.load_cluster_profile(profile_spec="none", base_dir=ROOT)
        self.assertEqual(prof["node_port_map"], {})
        self.assertEqual(prof["initial_nodes"], {})

    def test_groundtank_profile_loads_all_nodes_and_macros(self):
        prof_file = os.path.join(ROOT, "assets", "examples", "groundtank", "cluster_profile.json")
        self.assertTrue(os.path.isfile(prof_file), "assets/examples/groundtank/cluster_profile.json must exist")
        mod = _load_bridge_module()
        prof = mod.load_cluster_profile(profile_spec="groundtank", base_dir=ROOT)
        self.assertEqual(sorted(prof["node_port_map"].keys()), ["dk1", "ext_flow", "mega1", "mega2", "mega4", "mega5", "mega6"])
        self.assertIn("TRIG1", prof["pin_macro_to_role"])
        self.assertIn("PUMP_TRA", prof["pin_macro_to_role"])
        self.assertEqual(prof["initial_nodes"]["mega1"]["location"], "GROUND_TANK")
        self.assertEqual(prof["initial_nodes"]["mega4"]["gl2"], 78.0)
        hmap = mod._build_hostname_to_port(prof["node_port_map"])
        self.assertEqual(hmap.get("esp32ground.local"), 18081)


class TestExternalProjectFolderAProj(unittest.TestCase):
    """Paket A-PROJ: create & open external project folders outside SIMIDE_BASE_DIR."""

    def test_workspace_endpoint_and_external_create_open_switch(self):
        status, _, ws0_b = request("GET", "/sim/project/workspace")
        self.assertEqual(status, 200)
        ws0 = json.loads(ws0_b)
        orig_dir = ws0["active_project_dir"]
        self.assertFalse(ws0["is_external"])

        ext_parent = tempfile.mkdtemp(prefix="simide_ext_parent_")
        try:
            status, _, created_b = request(
                "POST",
                "/sim/project/create",
                {
                    "parent_dir": ext_parent,
                    "folder_name": "MyPumpPlant",
                    "project_name": "My Pump Plant",
                    "template": "blank",
                },
            )
            self.assertEqual(status, 200, created_b)
            created = json.loads(created_b)
            ext_dir = created["active_project_dir"]
            self.assertTrue(created["is_external"])
            self.assertTrue(os.path.isfile(os.path.join(ext_dir, "simide.project.json")))
            self.assertTrue(os.path.isfile(os.path.join(ext_dir, "cluster_profile.json")))
            # Flat layout (Request 51): nodes + tree directly in the project folder
            self.assertTrue(os.path.isfile(os.path.join(ext_dir, "workspace_tree.json")))
            self.assertTrue(os.path.isfile(os.path.join(ext_dir, "node_main", "platformio.ini")))
            self.assertTrue(os.path.isfile(os.path.join(ext_dir, "node_main", "simide.toml")))
            self.assertFalse(os.path.exists(os.path.join(ext_dir, "projects")))
            for sub in ("server_workspace", "exports_pdf", "logs_sim"):
                self.assertTrue(os.path.isdir(os.path.join(ext_dir, sub)), sub)

            # Verify browse_fs lists the newly created project folder
            status, _, br_b = request("POST", "/sim/project/browse_fs", {"path": ext_parent})
            self.assertEqual(status, 200)
            br = json.loads(br_b)
            self.assertTrue(any(d["name"] == "MyPumpPlant" and d["is_simide_project"] for d in br["dirs"]))

            # Verify invalid folder name is rejected
            status, _, bad = request(
                "POST",
                "/sim/project/create",
                {
                    "parent_dir": ext_parent,
                    "folder_name": "../escape",
                    "template": "blank",
                },
            )
            self.assertEqual(status, 400)
        finally:
            # Always switch bridge back to original workspace so other tests stay isolated
            request("POST", "/sim/project/open", {"path": orig_dir})
            shutil.rmtree(ext_parent, ignore_errors=True)

    def test_external_project_saves_stay_in_project_and_open_needs_a_project_folder(self):
        """Request 48: save_disk_file / scenarios follow the ACTIVE project; Open never alters a plain folder."""
        status, _, ws0_b = request("GET", "/sim/project/workspace")
        orig_dir = json.loads(ws0_b)["active_project_dir"]
        ext_parent = tempfile.mkdtemp(prefix="simide_ext_parent_")
        plain = tempfile.mkdtemp(prefix="simide_plain_")
        try:
            status, _, created_b = request(
                "POST", "/sim/project/create", {"parent_dir": ext_parent, "folder_name": "SavePlant", "template": "blank"}
            )
            self.assertEqual(status, 200, created_b)
            ext_dir = json.loads(created_b)["active_project_dir"]
            rel = "projects/node_main/scenarios/p48_check.json"
            status, _, saved_b = request("POST", "/sim/save_disk_file", {"rel_path": rel, "content": {"name": "p48"}})
            self.assertEqual(status, 200, saved_b)
            self.assertTrue(
                os.path.isfile(os.path.join(ext_dir, "node_main", "scenarios", "p48_check.json")), "saved inside the external project"
            )
            self.assertFalse(
                os.path.isfile(os.path.join(orig_dir, "node_main", "scenarios", "p48_check.json")), "nothing written to the default project"
            )
            status, _, sc_b = request("GET", "/sim/project/scenarios?folder=node_main")
            self.assertEqual(status, 200)
            self.assertEqual([f["name"] for f in json.loads(sc_b)["files"]], ["p48_check.json"])
            status, _, op_b = request("POST", "/sim/project/open", {"path": plain})
            self.assertEqual(status, 400, op_b)
            self.assertEqual(os.listdir(plain), [], "Open must not create folders in a non-project folder")
            status, _, op2_b = request("POST", "/sim/project/open", {"path": ext_dir})
            self.assertEqual(status, 200, op2_b)
        finally:
            request("POST", "/sim/project/open", {"path": orig_dir})
            shutil.rmtree(ext_parent, ignore_errors=True)
            shutil.rmtree(plain, ignore_errors=True)

    def test_project_folder_holds_user_files_only(self):
        """Request 51: default project = <SimIDE>/projects (flat); server_workspace/exports_pdf/logs_sim live in the
        project; the install folder is never a project; old nested projects still open; recent list drops gone folders."""
        status, _, ws0_b = request("GET", "/sim/project/workspace")
        ws0 = json.loads(ws0_b)
        default_dir = os.path.join(_STATE["base"], "projects")
        self.assertEqual(os.path.realpath(ws0["active_project_dir"]), os.path.realpath(default_dir))
        self.assertEqual(ws0["layout"], "flat")
        self.assertTrue(ws0["is_default"])
        # server workspace writes land in <project>/server_workspace, never in the install folder
        status, _, b = request("POST", "/sim/save_disk_file", {"rel_path": "server_workspace/p51_probe.txt", "content": "x"})
        self.assertEqual(status, 200, b)
        self.assertTrue(os.path.isfile(os.path.join(default_dir, "server_workspace", "p51_probe.txt")))
        self.assertFalse(os.path.exists(os.path.join(_STATE["base"], "server_workspace", "p51_probe.txt")))
        os.remove(os.path.join(default_dir, "server_workspace", "p51_probe.txt"))
        # a node path may not alias the project's data folders in the flat layout
        status, _, b = request("POST", "/sim/save_disk_file", {"rel_path": "projects/server_workspace/x.json", "content": {}})
        self.assertEqual(status, 400, b)
        # opening the install folder opens its default project folder
        status, _, b = request("POST", "/sim/project/open", {"path": _STATE["base"]})
        self.assertEqual(status, 200, b)
        self.assertEqual(os.path.realpath(json.loads(b)["active_project_dir"]), os.path.realpath(default_dir))
        # a system folder of the install is not a project
        status, _, b = request("POST", "/sim/project/open", {"path": os.path.join(_STATE["base"], "src")})
        self.assertEqual(status, 400, b)
        # old nested project (<P>/projects/workspace_tree.json) still opens and resolves node paths
        legacy = tempfile.mkdtemp(prefix="simide_legacy_")
        gone = tempfile.mkdtemp(prefix="simide_gone_")
        try:
            os.makedirs(os.path.join(legacy, "projects", "nodeL"))
            with open(os.path.join(legacy, "projects", "workspace_tree.json"), "w") as fh:
                json.dump({"version": "4.0", "nodes": [{"id": "nodeL", "name": "nodeL", "folder": "nodeL"}]}, fh)
            status, _, b = request("POST", "/sim/project/open", {"path": legacy})
            self.assertEqual(status, 200, b)
            status, _, b = request("POST", "/sim/save_disk_file", {"rel_path": "projects/nodeL/scenarios/s.json", "content": {}})
            self.assertEqual(status, 200, b)
            self.assertTrue(os.path.isfile(os.path.join(legacy, "projects", "nodeL", "scenarios", "s.json")))
            status, _, b = request("GET", "/sim/project/workspace")
            self.assertEqual(json.loads(b)["layout"], "nested")
            # recent list: a project folder that disappeared is not listed
            os.makedirs(os.path.join(gone, "nodeG"))
            with open(os.path.join(gone, "workspace_tree.json"), "w") as fh:
                json.dump({"version": "4.0", "nodes": []}, fh)
            status, _, b = request("POST", "/sim/project/open", {"path": gone})
            self.assertEqual(status, 200, b)
            shutil.rmtree(gone)
            status, _, b = request("GET", "/sim/project/workspace")
            paths = [os.path.realpath(r["path"]) for r in json.loads(b)["recent_projects"]]
            self.assertNotIn(os.path.realpath(gone), paths)
            self.assertIn(os.path.realpath(legacy), paths)
            self.assertNotIn(os.path.realpath(_STATE["base"]), paths, "install folder is never listed as a project")
        finally:
            request("POST", "/sim/project/open", {"path": default_dir})
            shutil.rmtree(legacy, ignore_errors=True)
            shutil.rmtree(gone, ignore_errors=True)


class TestServerBacklog(unittest.TestCase):
    def test_listen_backlog_is_deep_enough_for_parallel_script_loads(self):
        """Request 55: ~25 parallel script requests must never be reset (default backlog 5 did)."""
        src = BRIDGE_SOURCE_TEXT()
        self.assertIn("ThreadingHTTPServer.request_queue_size = 128", src)
        import concurrent.futures

        def get(_):
            status, _h, _b = request("GET", "/sim/health", token=False)
            return status

        with concurrent.futures.ThreadPoolExecutor(max_workers=40) as ex:
            codes = list(ex.map(get, range(80)))
        self.assertEqual(codes.count(200), 80)


class TitleBlockStripTest(unittest.TestCase):
    def test_fit_width_kept(self):
        """Request 74: the sanitizer keeps fit=width (full-width strip title block) and drops other values."""
        tpl = {"w": 400, "h": 20, "items": [{"id": "frame", "type": "rect", "x": 0, "y": 0, "w": 400, "h": 20}], "fit": "width"}
        bridge = _load_bridge_module()
        self.assertEqual(bridge._sanitize_title_block_template(tpl).get("fit"), "width")
        tpl["fit"] = "x"
        self.assertNotIn("fit", bridge._sanitize_title_block_template(tpl))


class TocModeTest(unittest.TestCase):
    def test_save_state_toc_mode_source(self):
        """Request 76: the bridge stores the project-wide table-of-contents mode (system | project)."""
        src = BRIDGE_SOURCE_TEXT()
        self.assertIn('tree["toc_mode"] = "project" if data["toc_mode"] == "project" else "system"', src)


if __name__ == "__main__":
    unittest.main(verbosity=2)
