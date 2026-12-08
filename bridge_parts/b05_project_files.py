# SimIDE bridge part (P140): project folder, .sim project file, title block library, safe diagram persistence.
# Real module since P144 MOD-7: names from other parts are written bNN.<name> (imports below); stdlib imported explicitly.
import sys, os
import datetime
import json
import re
import threading
import time
import shutil
import subprocess
from urllib.parse import urlparse
import hmac
import ipaddress
import mimetypes
import ntpath
import secrets
import tempfile
from urllib.parse import unquote
from bridge_parts import b00_core as b00


# ----------------------------------------------------------------------------
#  PROJECT FOLDER (Request 51, EPLAN-style)
#  A project folder holds ONLY the user's files and may live anywhere. Default: <SimIDE>/projects.
#  Flat layout (new):   <P>/workspace_tree.json, <P>/cluster_profile.json, <P>/<node>/...,
#                       <P>/server_workspace/, <P>/exports_pdf/, <P>/logs_sim/, <P>/simide.project.json
#  Nested layout (old external projects, still opened): <P>/projects/<node>/..., <P>/server_workspace/, ...
#  The UI keeps logical paths ("projects/<node>/…", "server_workspace/…", "exports_pdf/…", "logs_sim/…");
#  resolve_project_rel() maps them onto the active project's real folders.
# ----------------------------------------------------------------------------
SIMIDE_PROJECT_DATA_DIRS = ("server_workspace", "exports_pdf", "logs_sim")
SIMIDE_RESERVED_NODE_NAMES = frozenset(SIMIDE_PROJECT_DATA_DIRS + ("projects",))


def default_project_dir() -> str:
    return os.path.join(b00.SIMIDE_BASE_DIR, "projects")


def _normalize_project_root(path_str: str) -> str:
    """The SimIDE install folder is never a project: it stands for the default project folder."""
    ap = os.path.abspath(path_str)
    if os.path.normcase(ap) == os.path.normcase(os.path.abspath(b00.SIMIDE_BASE_DIR)):
        return default_project_dir()
    return ap


SIMIDE_ACTIVE_PROJECT_DIR = _normalize_project_root(os.environ.get("SIMIDE_PROJECT_DIR") or default_project_dir())


def get_active_project_dir() -> str:
    """Return the active project folder (default <SimIDE>/projects; may be any folder outside SimIDE)."""
    return SIMIDE_ACTIVE_PROJECT_DIR


def project_is_nested(proj_dir: str = None) -> bool:
    ap = os.path.abspath(proj_dir or SIMIDE_ACTIVE_PROJECT_DIR)
    return (not os.path.isfile(os.path.join(ap, "workspace_tree.json"))) and os.path.isfile(
        os.path.join(ap, "projects", "workspace_tree.json"))


def project_nodes_dir(proj_dir: str = None) -> str:
    """Folder holding workspace_tree.json and the node folders (the project root in the flat layout)."""
    ap = os.path.abspath(proj_dir or SIMIDE_ACTIVE_PROJECT_DIR)
    return os.path.join(ap, "projects") if project_is_nested(ap) else ap


def project_data_dir(sub: str, proj_dir: str = None, create: bool = True) -> str:
    """server_workspace / exports_pdf / logs_sim of the active project (same place in both layouts)."""
    if sub not in SIMIDE_PROJECT_DATA_DIRS:
        raise ValueError(sub)
    d = os.path.join(os.path.abspath(proj_dir or SIMIDE_ACTIVE_PROJECT_DIR), sub)
    if create:
        os.makedirs(d, exist_ok=True)
    return d


def resolve_project_rel(rel_path, proj_dir: str = None):
    """Logical project path -> absolute path inside the active project, or None (never leaves the project)."""
    norm = "/".join(seg for seg in re.split(r"[\\/]+", str(rel_path or "")) if seg not in ("", "."))
    if "/" not in norm or any(seg.startswith(".") or seg == ".." for seg in norm.split("/")):
        return None
    ap = os.path.abspath(proj_dir or SIMIDE_ACTIVE_PROJECT_DIR)
    top, rest = norm.split("/", 1)
    if top == "projects":
        if not project_is_nested(ap) and rest.split("/", 1)[0] in SIMIDE_RESERVED_NODE_NAMES:
            return None
        return safe_join(project_nodes_dir(ap), rest)
    if top in SIMIDE_PROJECT_DATA_DIRS:
        return safe_join(ap, norm)
    return None


def is_external_project_dir(path_str: str = None) -> bool:
    """True when the project folder lies outside the SimIDE installation folder."""
    p = os.path.abspath(path_str or SIMIDE_ACTIVE_PROJECT_DIR)
    return not _path_is_within(p, b00.SIMIDE_BASE_DIR)


def _user_config_dir() -> str:
    override = os.environ.get("SIMIDE_USER_CONFIG_DIR")
    base = os.path.abspath(override) if override else os.path.join(os.path.expanduser("~"), ".simide")
    os.makedirs(base, exist_ok=True)
    return base


def _recent_projects_file() -> str:
    return os.path.join(_user_config_dir(), "recent_projects.json")


def list_recent_projects() -> list:
    fpath = _recent_projects_file()
    if not os.path.isfile(fpath):
        return []
    try:
        with open(fpath, "r", encoding="utf-8") as fh:
            raw = json.load(fh)
        items = raw.get("recent", []) if isinstance(raw, dict) else []
        out = []
        seen = set()
        for it in items:
            if not isinstance(it, dict) or not it.get("path"):
                continue
            ap = _normalize_project_root(str(it["path"]))
            key = os.path.normcase(ap)
            # Folders that no longer exist (deleted / temporary) are dropped (Request 51)
            if key in seen or not os.path.isdir(ap):
                continue
            seen.add(key)
            out.append({
                "path": ap,
                "name": str(it.get("name") or os.path.basename(ap) or "SimIDE Project")[:80],
                "last_opened": str(it.get("last_opened") or ""),
                "exists": True,
                "is_external": is_external_project_dir(ap),
                "project_file": str(it.get("project_file") or "") if os.path.isfile(str(it.get("project_file") or "")) else "",
            })
        return out[:15]
    except (OSError, ValueError, TypeError):
        return []


def record_recent_project(proj_dir: str, name: str = "", project_file: str = ""):
    ap = _normalize_project_root(proj_dir)
    pname = (name or os.path.basename(ap) or "SimIDE Project").strip()[:80]
    meta_path = os.path.join(ap, "simide.project.json")
    if not name and os.path.isfile(meta_path):
        try:
            with open(meta_path, "r", encoding="utf-8") as fh:
                m = json.load(fh)
            if isinstance(m, dict) and m.get("name"):
                pname = str(m["name"])[:80]
        except (OSError, ValueError, TypeError):
            pass
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    existing = [x for x in list_recent_projects() if os.path.normcase(x["path"]) != os.path.normcase(ap)]
    updated = [{"path": ap, "name": pname, "last_opened": now_iso, "project_file": project_file or ""}] + [
        {"path": x["path"], "name": x["name"], "last_opened": x["last_opened"], "project_file": x.get("project_file", "")} for x in existing[:14]
    ]
    payload = {"last_project": ap, "recent": updated}
    try:
        fpath = _recent_projects_file()
        tmp = fpath + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, indent=2, ensure_ascii=False)
        os.replace(tmp, fpath)
    except OSError:
        pass


def get_project_display_name(proj_dir: str = None) -> str:
    ap = os.path.abspath(proj_dir or SIMIDE_ACTIVE_PROJECT_DIR)
    meta_path = os.path.join(ap, "simide.project.json")
    if os.path.isfile(meta_path):
        try:
            with open(meta_path, "r", encoding="utf-8") as fh:
                m = json.load(fh)
            if isinstance(m, dict) and m.get("name"):
                return str(m["name"])[:80]
        except (OSError, ValueError, TypeError):
            pass
    if os.path.normcase(ap) == os.path.normcase(default_project_dir()):
        return "SimIDE Projects (default)"
    return os.path.basename(ap) or "External Project"


def _validate_external_dir_input(raw_path: str):
    if not raw_path or not isinstance(raw_path, str):
        return None, "Folder path is empty."
    s = raw_path.strip()
    if "\x00" in s:
        return None, "Folder path contains invalid characters."
    expanded = os.path.abspath(os.path.expanduser(s))
    return expanded, None


# ---------------------------------------------------------------------------
# PROJ-FILE-1 (P129): single project file "<Project>.sim" (like Autodesk Inventor .ipj)
# ---------------------------------------------------------------------------
SIMIDE_PROJECT_FILE_EXT = ".sim"
SIMIDE_PROJECT_FILE_FORMAT = "simide-project"
SIMIDE_PROJECT_FILE_VERSION = 1


def _project_file_safe_name(name: str) -> str:
    base = re.sub(r'[\\/:*?"<>|\x00-\x1f]+', "_", str(name or "").strip()).strip(" .")
    return (base or "SimIDE Project")[:80]


def find_project_file(proj_dir: str) -> str:
    """Return the project's .sim file in its root folder ("" when there is none)."""
    try:
        names = sorted(n for n in os.listdir(proj_dir)
                       if n.lower().endswith(SIMIDE_PROJECT_FILE_EXT) and os.path.isfile(os.path.join(proj_dir, n)))
    except OSError:
        return ""
    for n in names:
        if read_project_file(os.path.join(proj_dir, n))[0] is not None:
            return os.path.join(proj_dir, n)
    return ""


def read_project_file(file_path: str):
    """Parse and validate a .sim file. Returns (data, None) or (None, error)."""
    try:
        if os.path.getsize(file_path) > 2 * 1024 * 1024:
            return None, "Project file is too large."
        with open(file_path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError, UnicodeDecodeError):
        return None, "Not a readable SimIDE project file (.sim)."
    if not isinstance(data, dict) or data.get("format") != SIMIDE_PROJECT_FILE_FORMAT:
        return None, "Not a SimIDE project file (.sim)."
    try:
        ver = int(data.get("format_version") or 0)
    except (TypeError, ValueError):
        ver = 0
    if ver < 1 or ver > SIMIDE_PROJECT_FILE_VERSION:
        return None, f"Project file format version {data.get('format_version')} is not supported by this SimIDE."
    return data, None


def _project_index(proj_dir: str) -> dict:
    tree_rel = "workspace_tree.json"
    for rel in ("workspace_tree.json", os.path.join("projects", "workspace_tree.json")):
        if os.path.isfile(os.path.join(proj_dir, rel)):
            tree_rel = rel
            break
    nodes = []
    try:
        with open(os.path.join(proj_dir, tree_rel), "r", encoding="utf-8") as fh:
            tree = json.load(fh)
        for n in (tree.get("nodes") or []) if isinstance(tree, dict) else []:
            if isinstance(n, dict) and n.get("id"):
                nodes.append({k: str(n.get(k) or "") for k in ("id", "name", "folder", "board_id", "ino_file") if n.get(k)})
    except (OSError, ValueError, TypeError):
        pass
    return {
        "workspace_tree": tree_rel.replace(os.sep, "/"),
        "project_meta": "simide.project.json",
        "nodes": nodes,
        "server_workspace": "server_workspace",
        "exports_pdf": "exports_pdf",
        "logs": "logs_sim",
    }


def ensure_project_file(proj_dir: str, name: str = "") -> str:
    """Create the .sim file if the project has none, or refresh its index. Only the .sim file is written."""
    ap = os.path.abspath(proj_dir)
    existing = find_project_file(ap)
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    if existing:
        data, _err = read_project_file(existing)
        data = dict(data or {})
    else:
        pname = name or get_project_display_name(ap)
        existing = os.path.join(ap, _project_file_safe_name(pname) + SIMIDE_PROJECT_FILE_EXT)
        data = {"format": SIMIDE_PROJECT_FILE_FORMAT, "format_version": SIMIDE_PROJECT_FILE_VERSION,
                "app": "SimIDE", "name": pname, "created": now_iso}
    new_index = _project_index(ap)
    if data.get("index") == new_index and data.get("name"):
        return existing
    data["index"] = new_index
    data["name"] = str(data.get("name") or name or get_project_display_name(ap))[:80]
    data["modified"] = now_iso
    try:
        tmp = existing + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        os.replace(tmp, existing)
    except OSError:
        return ""
    return existing


def resolve_project_target(raw_path: str):
    """Accept a .sim project file or a project folder. Returns (project_dir, project_file_or_empty, error)."""
    ap, err = _validate_external_dir_input(raw_path)
    if err:
        return None, "", err
    if ap.lower().endswith(SIMIDE_PROJECT_FILE_EXT):
        if not os.path.isfile(ap):
            return None, "", f"Project file not found: {ap}"
        _data, ferr = read_project_file(ap)
        if ferr:
            return None, "", ferr
        return os.path.dirname(ap), ap, None
    return ap, "", None


def _open_request_file() -> str:
    return os.path.join(_user_config_dir(), "open_request.json")


def take_open_request():
    """A project file opened from Finder / Explorer (file association) waits here until the UI takes it."""
    fpath = _open_request_file()
    if not os.path.isfile(fpath):
        return ""
    try:
        with open(fpath, "r", encoding="utf-8") as fh:
            req = json.load(fh)
    except (OSError, ValueError):
        req = {}
    try:
        os.remove(fpath)
    except OSError:
        pass
    path = str((req or {}).get("path") or "").strip() if isinstance(req, dict) else ""
    return path if path.lower().endswith(SIMIDE_PROJECT_FILE_EXT) else ""


def pick_native_file(start_dir: str = "", prompt: str = "") -> dict:
    """Native OS open-file dialog limited to SimIDE project files (.sim). Same safety rules as pick_native_folder."""
    start_abs, _err = _validate_external_dir_input(start_dir or "~")
    if start_abs and os.path.isfile(start_abs):
        start_abs = os.path.dirname(start_abs)
    if not start_abs or not os.path.isdir(start_abs):
        start_abs = os.path.expanduser("~")
    prompt_txt = re.sub(r"[\x00-\x1f]", " ", str(prompt or "Open SimIDE project file (.sim)"))[:120]
    chosen = ""
    if sys.platform == "darwin":
        scripts = [
            ["on run argv",
             "tell application (path to frontmost application as text)",
             'set f to choose file with prompt (item 1 of argv) of type {"sim"} default location (POSIX file (item 2 of argv))',
             "return POSIX path of f",
             "end tell",
             "end run"],
            ["on run argv",
             'return POSIX path of (choose file with prompt (item 1 of argv) of type {"sim"} default location (POSIX file (item 2 of argv)))',
             "end run"],
        ]
        for lines in scripts:
            cmd = ["osascript"]
            for ln in lines:
                cmd += ["-e", ln]
            try:
                proc = subprocess.run(cmd + [prompt_txt, start_abs], capture_output=True, text=True, timeout=600)
            except Exception:
                continue
            if proc.returncode == 0 and proc.stdout.strip():
                chosen = proc.stdout.strip()
                break
            err_low = (proc.stderr or "").lower()
            if "user canceled" in err_low or "-128" in err_low:
                return {"status": "cancelled"}
    elif sys.platform == "win32":
        ps_cmd = (
            "Add-Type -AssemblyName System.Windows.Forms; "
            "$dlg = New-Object System.Windows.Forms.OpenFileDialog; "
            "$dlg.Title = $env:SIMIDE_PICK_PROMPT; "
            "$dlg.InitialDirectory = $env:SIMIDE_PICK_DIR; "
            "$dlg.Filter = 'SimIDE project (*.sim)|*.sim'; "
            "$owner = New-Object System.Windows.Forms.Form -Property @{TopMost = $true}; "
            "if ($dlg.ShowDialog($owner) -eq 'OK') { [Console]::Out.Write($dlg.FileName) }"
        )
        env = dict(os.environ, SIMIDE_PICK_DIR=start_abs, SIMIDE_PICK_PROMPT=prompt_txt)
        try:
            proc = subprocess.run(["powershell", "-NoProfile", "-STA", "-Command", ps_cmd],
                                  capture_output=True, text=True, timeout=600, env=env,
                                  creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except Exception:
            return {"status": "unsupported"}
        chosen = (proc.stdout or "").strip()
        if not chosen:
            return {"status": "cancelled"}
    else:
        return {"status": "unsupported"}
    if not chosen:
        return {"status": "unsupported"}
    abs_p, err = _validate_external_dir_input(chosen)
    if err or not os.path.isfile(abs_p) or not abs_p.lower().endswith(SIMIDE_PROJECT_FILE_EXT):
        return {"status": "unsupported"}
    return {"status": "success", "path": abs_p}


def pick_native_folder(start_dir: str = "", prompt: str = "") -> dict:
    """P127: open the operating system's own folder dialog (Finder on macOS, Explorer on Windows).

    Runs on the user's computer, as the user, from the local bridge. The start folder and prompt reach
    AppleScript / PowerShell only as argv / environment values, never inside the script text.
    Returns {"status": "success", "path"} | {"status": "cancelled"} | {"status": "unsupported"}.
    """
    start_abs, _err = _validate_external_dir_input(start_dir or "~")
    if not start_abs or not os.path.isdir(start_abs):
        start_abs = os.path.expanduser("~")
    prompt_txt = re.sub(r"[\x00-\x1f]", " ", str(prompt or "Select a folder"))[:120]
    chosen = ""
    if sys.platform == "darwin":
        scripts = [
            ["on run argv",
             "tell application (path to frontmost application as text)",
             "set f to choose folder with prompt (item 1 of argv) default location (POSIX file (item 2 of argv))",
             "return POSIX path of f",
             "end tell",
             "end run"],
            ["on run argv",
             "return POSIX path of (choose folder with prompt (item 1 of argv) default location (POSIX file (item 2 of argv)))",
             "end run"],
        ]
        for lines in scripts:
            cmd = ["osascript"]
            for ln in lines:
                cmd += ["-e", ln]
            try:
                proc = subprocess.run(cmd + [prompt_txt, start_abs], capture_output=True, text=True, timeout=600)
            except Exception:
                continue
            if proc.returncode == 0 and proc.stdout.strip():
                chosen = proc.stdout.strip()
                break
            err_low = (proc.stderr or "").lower()
            if "user canceled" in err_low or "-128" in err_low:
                return {"status": "cancelled"}
    elif sys.platform == "win32":
        ps_cmd = (
            "Add-Type -AssemblyName System.Windows.Forms; "
            "$dlg = New-Object System.Windows.Forms.FolderBrowserDialog; "
            "$dlg.Description = $env:SIMIDE_PICK_PROMPT; "
            "$dlg.SelectedPath = $env:SIMIDE_PICK_DIR; "
            "$dlg.ShowNewFolderButton = $true; "
            "$owner = New-Object System.Windows.Forms.Form -Property @{TopMost = $true}; "
            "if ($dlg.ShowDialog($owner) -eq 'OK') { [Console]::Out.Write($dlg.SelectedPath) }"
        )
        env = dict(os.environ, SIMIDE_PICK_DIR=start_abs, SIMIDE_PICK_PROMPT=prompt_txt)
        try:
            proc = subprocess.run(["powershell", "-NoProfile", "-STA", "-Command", ps_cmd],
                                  capture_output=True, text=True, timeout=600, env=env,
                                  creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except Exception:
            return {"status": "unsupported"}
        chosen = (proc.stdout or "").strip()
        if not chosen:
            return {"status": "cancelled"}
    else:
        return {"status": "unsupported"}
    if not chosen:
        return {"status": "unsupported"}
    abs_p, err = _validate_external_dir_input(chosen)
    if err or not os.path.isdir(abs_p):
        return {"status": "unsupported"}
    return {"status": "success", "path": abs_p.rstrip("/\\") or abs_p}


def init_external_project(parent_dir: str, folder_name: str, project_name: str = "", template: str = "blank") -> tuple:
    parent_abs, err = _validate_external_dir_input(parent_dir)
    if err:
        return None, err
    if not os.path.isdir(parent_abs):
        return None, f"Parent folder not found: {parent_abs}"
    raw_folder = str(folder_name or "").strip()
    if not raw_folder or ".." in raw_folder or "/" in raw_folder or "\\" in raw_folder:
        return None, "Project folder name is invalid."
    safe_folder = re.sub(r"[^A-Za-z0-9._\- ]", "_", raw_folder).strip(". ")
    if not safe_folder or safe_folder in (".", "..") or "/" in safe_folder or "\\" in safe_folder:
        return None, "Project folder name is invalid."
    target_dir = os.path.abspath(os.path.join(parent_abs, safe_folder))
    if os.path.dirname(target_dir) != parent_abs:
        return None, "Path folder proyek di luar parent directory"
    if _path_is_within(target_dir, b00.SIMIDE_BASE_DIR) and not _path_is_within(target_dir, default_project_dir()):
        return None, "Project folder cannot be inside the SimIDE system folder. Select another folder, e.g. Documents."
    if is_simide_project_folder(target_dir):
        return None, f"Folder already contains a SimIDE project: {target_dir}. Use Open Folder."
    os.makedirs(target_dir, exist_ok=True)
    for sub in SIMIDE_PROJECT_DATA_DIRS:
        os.makedirs(os.path.join(target_dir, sub), exist_ok=True)

    pname = (project_name or safe_folder).strip()[:80]
    tpl = str(template or "blank").strip().lower()
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    meta = {
        "schema_version": 2,
        "layout": "flat",
        "name": pname,
        "template": tpl,
        "created_at": now_iso,
        "editor": "simide",
    }
    with open(os.path.join(target_dir, "simide.project.json"), "w", encoding="utf-8") as fh:
        json.dump(meta, fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    prof_dst = os.path.join(target_dir, "cluster_profile.json")
    ex_dir = os.path.join(b00.SIMIDE_BASE_DIR, "assets", "examples", tpl)
    ex_prof = os.path.join(ex_dir, "cluster_profile.json") if tpl != "blank" else ""
    if tpl != "blank" and ex_prof and os.path.isfile(ex_prof):
        shutil.copy2(ex_prof, prof_dst)
        # Also copy the example nodes from the default project folder if present
        src_nodes = project_nodes_dir(default_project_dir())
        src_tree = os.path.join(src_nodes, "workspace_tree.json")
        if os.path.isfile(src_tree):
            shutil.copy2(src_tree, os.path.join(target_dir, "workspace_tree.json"))
            try:
                with open(src_tree, "r", encoding="utf-8") as tfh:
                    tdata = json.load(tfh)
                for nd in (tdata.get("nodes") or []):
                    nf = str(nd.get("folder") or "").strip()
                    src_nd = safe_join(src_nodes, nf) if nf else ""
                    dst_nd = safe_join(target_dir, nf) if nf else ""
                    if nf and nf not in SIMIDE_RESERVED_NODE_NAMES and src_nd and dst_nd and os.path.isdir(src_nd) and not os.path.exists(dst_nd):
                        shutil.copytree(src_nd, dst_nd)
            except (OSError, ValueError, TypeError):
                pass
    else:
        with open(prof_dst, "w", encoding="utf-8") as fh:
            json.dump(b20._empty_cluster_profile(), fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        # Create clean starter node with diagram.json, platformio.ini, simide.toml, and sketch.ino
        starter_node = "node_main"
        starter_dir = os.path.join(target_dir, starter_node)
        os.makedirs(starter_dir, exist_ok=True)
        starter_diag = {
            "version": 1,
            "schema_version": SIMIDE_DIAGRAM_SCHEMA,
            "editor": "simide",
            "author": pname,
            "rev": 1,
            "schemPages": [{"id": "page_1", "num": 1, "title": "Page 1 — Main Circuit", "sheet": {"size": "A3", "orientation": "landscape"}}],
            "activeSchemPageId": "page_1",
            "parts": [],
            "connections": [],
            "namedViews": [],
        }
        with open(os.path.join(starter_dir, "diagram.json"), "w", encoding="utf-8") as fh:
            json.dump(starter_diag, fh, indent=2, ensure_ascii=False)
        with open(os.path.join(starter_dir, "sketch.ino"), "w", encoding="utf-8") as fh:
            fh.write("// " + pname + " — Starter Arduino Sketch\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n}\n")
        with open(os.path.join(starter_dir, "platformio.ini"), "w", encoding="utf-8") as fh:
            fh.write("[env:megaatmega2560]\nplatform = atmelavr\nboard = megaatmega2560\nframework = arduino\nmonitor_speed = 115200\n")
        with open(os.path.join(starter_dir, "simide.toml"), "w", encoding="utf-8") as fh:
            fh.write(f'[simide]\nversion = 1\nproject = "{pname}"\nnode = "{starter_node}"\nfirmware = "sketch.ino"\ndiagram = "diagram.json"\n')
        starter_tree = {
            "version": "4.0",
            "sidebar_open": True,
            "active_sidebar_tab": "project",
            "active_node_id": starter_node,
            "nodes": [{
                "id": starter_node,
                "name": starter_node,
                "folder": starter_node,
                "target_key": "node1",
                "board_id": "simide-arduino-mega",
                "expanded": True,
                "ino_file": "sketch.ino",
                "diagram_file": "diagram.json",
                "pio_file": "platformio.ini",
                "toml_file": "simide.toml",
            }],
        }
        with open(os.path.join(target_dir, "workspace_tree.json"), "w", encoding="utf-8") as fh:
            json.dump(starter_tree, fh, indent=2, ensure_ascii=False)

    return target_dir, None


def is_simide_project_folder(path_str: str) -> bool:
    """True for a folder that holds a SimIDE project, flat or nested (Request 48/51); the install folder counts
    as its default project folder."""
    ap = _normalize_project_root(path_str or "")
    if os.path.normcase(ap) == os.path.normcase(default_project_dir()):
        return True
    return any(os.path.isfile(os.path.join(ap, *rel)) for rel in (
        ("simide.project.json",), ("workspace_tree.json",), ("projects", "workspace_tree.json")))


def switch_active_project(target_dir: str, cluster_obj=None) -> tuple:
    global SIMIDE_ACTIVE_PROJECT_DIR
    abs_dir, _pfile, err = resolve_project_target(target_dir)
    if err:
        return None, err
    abs_dir = _normalize_project_root(abs_dir)
    if os.path.normcase(abs_dir) == os.path.normcase(default_project_dir()):
        os.makedirs(abs_dir, exist_ok=True)
    if not os.path.isdir(abs_dir):
        return None, f"Project folder not found: {abs_dir}"
    # Open never turns an arbitrary folder into a project (no folders created there): use "New project" for that.
    if not is_simide_project_folder(abs_dir):
        return None, "Not a SimIDE project folder (no simide.project.json or workspace_tree.json). Use 'New project' to create a project."
    if _path_is_within(abs_dir, b00.SIMIDE_BASE_DIR) and not _path_is_within(abs_dir, default_project_dir()):
        return None, "The SimIDE system folder is not a project folder. Open the 'projects' folder or a project folder outside SimIDE."
    for sub in SIMIDE_PROJECT_DATA_DIRS:
        os.makedirs(os.path.join(abs_dir, sub), exist_ok=True)
    SIMIDE_ACTIVE_PROJECT_DIR = abs_dir
    b20.ACTIVE_CLUSTER_PROFILE = b20.load_cluster_profile(base_dir=abs_dir)
    b20.NODE_PORT_MAP = dict(b20.ACTIVE_CLUSTER_PROFILE["node_port_map"])
    b20.HOSTNAME_TO_PORT = b20._build_hostname_to_port(b20.NODE_PORT_MAP)
    b20.PIN_MACRO_TO_ROLE = dict(b20.ACTIVE_CLUSTER_PROFILE["pin_macro_to_role"])
    if cluster_obj is not None:
        cluster_obj.reload_for_active_project(b20.ACTIVE_CLUSTER_PROFILE)
    pname = get_project_display_name(abs_dir)
    project_file = ensure_project_file(abs_dir, pname)  # PROJ-FILE-1: every opened project has its .sim file
    record_recent_project(abs_dir, pname, project_file)
    return {
        "project_file": project_file,
        "active_project_dir": abs_dir,
        "active_project_name": pname,
        "is_external": is_external_project_dir(abs_dir),
        "profile_name": b20.ACTIVE_CLUSTER_PROFILE.get("name", ""),
        "node_count": len(b20.NODE_PORT_MAP),
    }, None
SIMIDE_MAX_BODY_BYTES = 64 * 1024 * 1024
SIMIDE_TOKEN_HEADER = "X-SimIDE-Token"
SIMIDE_TOKEN_EXEMPT_GET = frozenset({"/sim/health", "/sim/status", "/sim/ping"})
SIMIDE_VENDOR_ROUTE = "/__simide_vendor__/"
SIMIDE_VENDOR_DIR = os.path.join(b00.SIMIDE_BASE_DIR, "assets", "vendor")
SIMIDE_VIRTUAL_NODE_PORTS = (18081, 18082, 18083, 18084, 18085, 18086, 18087)

_SIMIDE_BRIDGE_TOKEN = ""
_SIMIDE_QA_LOCK = threading.Lock()
_SIMIDE_QA_REPORT = {"report": {}}


def configure_bridge_token(cli_token: str = None) -> str:
    """Token priority: CLI --token > env SIMIDE_BRIDGE_TOKEN > secrets.token_urlsafe(32)."""
    global _SIMIDE_BRIDGE_TOKEN
    tok = str(cli_token or "").strip() or str(os.environ.get("SIMIDE_BRIDGE_TOKEN") or "").strip()
    _SIMIDE_BRIDGE_TOKEN = tok or secrets.token_urlsafe(32)
    return _SIMIDE_BRIDGE_TOKEN


def get_bridge_token() -> str:
    if not _SIMIDE_BRIDGE_TOKEN:
        configure_bridge_token()
    return _SIMIDE_BRIDGE_TOKEN


def _token_matches(candidate) -> bool:
    expected = get_bridge_token()
    if not candidate or not expected:
        return False
    return hmac.compare_digest(str(candidate).encode("utf-8"), expected.encode("utf-8"))


def _is_loopback_hostname(host) -> bool:
    h = str(host or "").strip().lower()
    if h.startswith("[") and h.endswith("]"):
        h = h[1:-1]
    if h == "localhost":
        return True
    try:
        return ipaddress.ip_address(h).is_loopback
    except ValueError:
        return False


def _host_header_allowed(host_header, port: int) -> bool:
    """DNS-rebinding guard: only 127.0.0.1:<port>, localhost:<port>, [::1]:<port>."""
    h = str(host_header or "").strip().lower()
    return h in (f"127.0.0.1:{int(port)}", f"localhost:{int(port)}", f"[::1]:{int(port)}")


def _is_loopback_origin(origin) -> bool:
    o = str(origin or "").strip()
    if not o or o.lower() == "null":
        return False
    try:
        p = urlparse(o)
    except ValueError:
        return False
    return p.scheme in ("http", "https") and _is_loopback_hostname(p.hostname)


def _simide_dashboard_request_allowed(host_header, origin_header) -> bool:
    """Guard for the user dashboard port: loopback Host (if sent) and loopback Origin (if sent)."""
    if host_header:
        host_only = str(host_header).strip()
        if host_only.startswith("["):
            host_only = host_only.split("]", 1)[0] + "]"
        else:
            host_only = host_only.rsplit(":", 1)[0] if host_only.count(":") == 1 else host_only
        if not _is_loopback_hostname(host_only):
            return False
    if origin_header is not None and str(origin_header).strip() != "":
        return _is_loopback_origin(origin_header)
    return True


def _path_is_within(path: str, base_dir: str) -> bool:
    try:
        base_real = os.path.realpath(base_dir)
        cand = os.path.realpath(path)
        return os.path.commonpath([base_real, cand]) == base_real
    except (ValueError, OSError, TypeError):
        return False


def _has_hidden_segment(rel_path: str) -> bool:
    return any(seg.startswith(".") for seg in re.split(r"[\\/]+", str(rel_path or "")) if seg)


_SCHEM_GROUP_ID_RE = re.compile(r"^grp_[A-Za-z0-9_]{1,40}$")
_SCHEM_NODE_ID_RE = re.compile(r"^[A-Za-z0-9_.\-]{1,80}$")


_TITLE_BLOCK_KEYS = ("project", "drawn_by", "revision")


def _sanitize_title_block(obj):
    """
    Project title block fields shown on every schematic page sheet and Paper Layout (src/03g simideNormalizeTitleBlock
    applies the same rules): only the known keys, strings without control characters or <>, at most 80 characters.
    Returns a clean dict, or None when obj is not a dict.
    """
    if not isinstance(obj, dict):
        return None
    out = {}
    for key in _TITLE_BLOCK_KEYS:
        value = obj.get(key)
        text = "" if value is None or isinstance(value, (dict, list)) else str(value)
        out[key] = re.sub(r"[\x00-\x1f<>]", "", text).strip()[:80]
    extra_in = obj.get("extra")
    if isinstance(extra_in, dict):
        extra = {}
        for key in list(extra_in)[:200]:
            if len(extra) >= 20:
                break
            value = extra_in[key]
            if isinstance(key, str) and _TB_ATTR_KEY_RE.match(key) and not isinstance(value, (dict, list)):
                extra[key] = _tb_text(value, 80)
        if extra:
            out["extra"] = extra
    return out


_TB_ATTR_KEY_RE = re.compile(r"^[a-z][a-z0-9_]{0,31}$")
_TB_ITEM_ID_RE = re.compile(r"^[A-Za-z0-9_]{1,24}$")
_TB_BUILTIN_ATTRS = ("project", "drawing", "description", "node", "drawn_by", "revision", "date", "format", "page", "doc_type")


def _tb_text(value, limit):
    text = "" if value is None or isinstance(value, (dict, list)) else str(value)
    return re.sub(r"[\x00-\x1f<>]", "", text).strip()[:limit]


def _tb_num(value, default, low, high):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    if number != number or number in (float("inf"), float("-inf")):
        return default
    return round(max(low, min(high, number)), 2)


def _sanitize_title_block_template(obj):
    """
    Title block template drawn by the user (src/03i simideNormalizeTitleBlockTemplate applies the same rules):
    size in mm, at most 200 items of type rect / text / attr clamped to the block, at most 20 own attributes.
    Returns a clean dict, or None when obj is not a dict with an items list.
    """
    if not isinstance(obj, dict) or not isinstance(obj.get("items"), list):
        return None
    width = _tb_num(obj.get("w"), 180, 20, 400)
    height = _tb_num(obj.get("h"), 30, 5, 280)
    attributes = []
    for attr in (obj.get("attributes") if isinstance(obj.get("attributes"), list) else [])[:20]:
        key = str(attr.get("key") or "") if isinstance(attr, dict) else ""
        if not _TB_ATTR_KEY_RE.match(key) or key in _TB_BUILTIN_ATTRS or any(a["key"] == key for a in attributes):
            continue
        attributes.append({"key": key, "label": _tb_text(attr.get("label"), 40) or key})
    items, seen = [], set()
    for index, item in enumerate(obj["items"][:200]):
        if not isinstance(item, dict) or item.get("type") not in ("rect", "text", "attr"):
            continue
        item_id = str(item.get("id") or "")
        if not _TB_ITEM_ID_RE.match(item_id) or item_id in seen:
            item_id = f"i{index}"
            while item_id in seen:
                item_id += "_"
        seen.add(item_id)
        x = _tb_num(item.get("x"), 0, 0, width - 0.5)
        y = _tb_num(item.get("y"), 0, 0, height - 0.5)
        clean = {"id": item_id, "type": item["type"], "x": x, "y": y,
                 "w": _tb_num(item.get("w"), 10, 0.5, width - x), "h": _tb_num(item.get("h"), 5, 0.5, height - y)}
        if item["type"] == "rect":
            clean["lw"] = _tb_num(item.get("lw"), 0.25, 0.05, 3)
            items.append(clean)
            continue
        if item["type"] == "text":
            clean["text"] = _tb_text(item.get("text"), 120)
        else:
            key = str(item.get("key") or "")
            if not _TB_ATTR_KEY_RE.match(key):
                continue
            clean["key"] = key
        clean["size"] = _tb_num(item.get("size"), 2.5, 0.8, 20)
        clean["align"] = item.get("align") if item.get("align") in ("left", "center", "right") else "left"
        clean["valign"] = item.get("valign") if item.get("valign") in ("top", "middle", "bottom") else "middle"
        clean["bold"] = bool(item.get("bold"))
        clean["color"] = item.get("color") if item.get("color") in ("normal", "muted", "accent") else "normal"
        items.append(clean)
    out = {"version": 1, "w": width, "h": height, "items": items, "attributes": attributes}
    if obj.get("fit") == "width":  # Request 74: full-width strip title block
        out["fit"] = "width"
    return out


# ---- Global title block library (Request 32): <SimIDE>/assets/title_blocks/<file>.json, shared by every project.
_TB_LIB_FILE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_\-]{0,59}\.json$")
_TB_LIB_MAX_BYTES = 512 * 1024


def _title_block_lib_dir(create=False):
    path = os.path.join(b00.SIMIDE_BASE_DIR, "assets", "title_blocks")
    if create:
        os.makedirs(path, exist_ok=True)
    return path


def _title_block_lib_file(name):
    """File name for a template name: letters, digits, _ and - only (other characters become _)."""
    slug = re.sub(r"[^A-Za-z0-9_\-]+", "_", str(name or "")).strip("_-")[:60]
    return f"{slug}.json" if slug and slug[0].isalnum() else None


def _title_block_lib_read(file_name):
    """(name, clean template, modified) of a library file, or None when missing / invalid."""
    if not _TB_LIB_FILE_RE.match(str(file_name or "")):
        return None
    full = safe_join(_title_block_lib_dir(), file_name)
    if not full or not os.path.isfile(full) or os.path.getsize(full) > _TB_LIB_MAX_BYTES:
        return None
    try:
        with open(full, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError):
        return None
    tpl = _sanitize_title_block_template(data.get("template") if isinstance(data, dict) else None)
    if tpl is None:
        return None
    name = _tb_text(data.get("name"), 60) or file_name[:-5]
    modified = datetime.datetime.fromtimestamp(os.path.getmtime(full)).strftime("%Y-%m-%d %H:%M")
    return name, tpl, modified


def _title_block_lib_list():
    folder = _title_block_lib_dir()
    out = []
    if os.path.isdir(folder):
        for file_name in sorted(os.listdir(folder))[:500]:
            got = _title_block_lib_read(file_name)
            if got:
                name, tpl, modified = got
                out.append({"file": file_name, "name": name, "w": tpl["w"], "h": tpl["h"], "items": len(tpl["items"]),
                            "attributes": len(tpl["attributes"]), "modified": modified})
    return out


def _sanitize_sheet_format(obj):
    """Project default paper of pages (Request 35): size A4..A0 or custom (100-5000 mm), orientation. None if not a dict."""
    if not isinstance(obj, dict):
        return None
    size = str(obj.get("size") or "A3").upper()
    size = "custom" if size == "CUSTOM" else (size if size in ("A4", "A3", "A2", "A1", "A0") else "A3")
    out = {"size": size, "orientation": "portrait" if obj.get("orientation") == "portrait" else "landscape"}
    if size == "custom":
        out["w_mm"] = _tb_num(obj.get("w_mm"), 420, 100, 5000)
        out["h_mm"] = _tb_num(obj.get("h_mm"), 297, 100, 5000)
    return out


COVER_KEYS = ("supply", "frequency", "control_voltage", "rated_current", "sccr", "earthing", "enclosure", "ambient", "notes")


def _sanitize_cover(obj):
    """Cover sheet rated data (Request 103, BENCH-1): only known keys, text <= 60 chars (notes <= 200). None if not a dict."""
    if not isinstance(obj, dict):
        return None
    out = {}
    for k in COVER_KEYS:
        v = re.sub(r"[<>\x00-\x1f]", "", str(obj.get(k) or "")).strip()[: (200 if k == "notes" else 60)]
        if v:
            out[k] = v
    return out


def _sanitize_abbreviations(obj):
    """Project list of abbreviations (Request 98): [{abbr, meaning}], abbr 1-12 chars [A-Za-z0-9_./+-],
    meaning <= 120 chars, max 500 entries, duplicates (case-insensitive) dropped. None if not a list."""
    if not isinstance(obj, list):
        return None
    out, seen = [], set()
    for item in obj[:500]:
        if not isinstance(item, dict):
            continue
        abbr = re.sub(r"[^A-Za-z0-9_./+\-]", "", str(item.get("abbr") or ""))[:12]
        meaning = re.sub(r"[<>\x00-\x1f]", "", str(item.get("meaning") or "")).strip()[:120]
        if not abbr or abbr.upper() in seen:
            continue
        seen.add(abbr.upper())
        out.append({"abbr": abbr, "meaning": meaning})
    return out


def _sanitize_schematic_tree(obj):
    """
    Validate and normalise the Schematic Tree config sent by the UI (src/03h): groups, root order, expand state and
    the page numbering mode. Anything unexpected is dropped and sizes are capped, so the stored JSON can never grow
    or carry unexpected structure. Returns a clean dict, or None when obj is not a dict.
    """
    if not isinstance(obj, dict):
        return None

    def clean_name(value, default):
        text = re.sub(r"[\x00-\x1f<>]", "", str(value if value is not None else "")).strip()[:60]
        return text or default

    groups, seen = [], set()
    for g in (obj.get("groups") if isinstance(obj.get("groups"), list) else [])[:100]:
        if not isinstance(g, dict):
            continue
        gid = str(g.get("id") or "")
        if not _SCHEM_GROUP_ID_RE.match(gid) or gid in seen:
            continue
        seen.add(gid)
        kids = [str(k) for k in (g.get("children") if isinstance(g.get("children"), list) else [])[:500]
                if isinstance(k, str) and _SCHEM_NODE_ID_RE.match(k)]
        groups.append({"id": gid, "name": clean_name(g.get("name"), "Group"), "expanded": g.get("expanded") is not False, "children": kids})
    root = [str(e) for e in (obj.get("root") if isinstance(obj.get("root"), list) else [])[:700]
            if isinstance(e, str) and (_SCHEM_GROUP_ID_RE.match(e) or _SCHEM_NODE_ID_RE.match(e))]
    open_state = {}
    raw_open = obj.get("open") if isinstance(obj.get("open"), dict) else {}
    for key in list(raw_open)[:2000]:
        if isinstance(key, str) and 0 < len(key) <= 160:
            open_state[key] = bool(raw_open[key])
    return {
        "version": 1,
        "page_numbering": "node" if obj.get("page_numbering") == "node" else "project",
        "groups": groups,
        "root": root,
        "open": open_state,
    }


def safe_join(base_dir, rel_path):
    """
    Join an untrusted RELATIVE path onto base_dir. Returns the real absolute path, or None
    when rel_path is empty, absolute, has a Windows drive letter / UNC prefix, contains NUL,
    has any '..' segment, or resolves (symlinks included) outside base_dir.
    """
    if base_dir is None or rel_path is None or not isinstance(rel_path, str):
        return None
    if not rel_path or "\x00" in rel_path:
        return None
    if rel_path.startswith(("/", "\\")) or ntpath.splitdrive(rel_path)[0] or os.path.isabs(rel_path):
        return None
    segments = [s for s in re.split(r"[\\/]+", rel_path) if s not in ("", ".")]
    if not segments:
        return None
    for seg in segments:
        if seg == "..":
            return None
        if os.name == "nt" and (":" in seg or seg.rstrip(" .") != seg):
            return None
    try:
        base_real = os.path.realpath(base_dir)
        cand = os.path.realpath(os.path.join(base_real, *segments))
        if os.path.commonpath([base_real, cand]) != base_real or cand == base_real:
            return None
    except (ValueError, OSError):
        return None
    return cand


def _rel_to(base_dir: str, abs_path: str) -> str:
    return os.path.relpath(os.path.realpath(abs_path), os.path.realpath(base_dir)).replace("\\", "/")


def _atomic_write_bytes(path: str, data: bytes):
    """Write via temp file in the same folder + os.replace (never leaves a half-written file)."""
    folder = os.path.dirname(os.path.abspath(path))
    os.makedirs(folder, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix="." + os.path.basename(path) + ".", suffix=".tmp", dir=folder)
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
            fh.flush()
            try:
                os.fsync(fh.fileno())
            except OSError:
                pass
        os.replace(tmp, path)
    except BaseException:
        try:
            os.remove(tmp)
        except OSError:
            pass
        raise


def _read_json_file(path: str):
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _atomic_write_json(path: str, obj, keep_bak: bool = True):
    """Atomic JSON write. The previous file is kept as <file>.bak only when it is valid JSON."""
    if keep_bak and os.path.isfile(path):
        try:
            _read_json_file(path)
            shutil.copy2(path, path + ".bak")
        except (OSError, ValueError):
            pass
    _atomic_write_bytes(path, json.dumps(obj, indent=2, ensure_ascii=False).encode("utf-8"))


# ---- Safe persistence of project data (Request 35, Paket A1) --------------------------------------------
SIMIDE_DIAGRAM_SCHEMA = 3            # newest diagram.json schema this bridge understands (v2 = pages as sheets, v3 = nets)
DIAGRAM_MAX_BYTES = 32 * 1024 * 1024
_BAK_KEEP = 3                         # <file>.bak, .bak2, .bak3


class DiagramSaveRejected(Exception):
    """A diagram save that must not touch the file on disk; carries the HTTP status and JSON body."""

    def __init__(self, status: int, body: dict):
        super().__init__(body.get("message") or body.get("status"))
        self.status = status
        self.body = body


def _rotate_backups(path: str, keep: int = _BAK_KEEP):
    """Before overwriting path: .bak2 -> .bak3, .bak -> .bak2, current -> .bak. Only when the current file is valid JSON
    (a corrupt file never pushes a good backup out)."""
    if not os.path.isfile(path):
        return
    try:
        _read_json_file(path)
    except (OSError, ValueError):
        return
    for i in range(keep, 1, -1):
        older = f"{path}.bak{i}"
        newer = f"{path}.bak{i - 1}" if i > 2 else f"{path}.bak"
        if os.path.isfile(newer):
            os.replace(newer, older)
    shutil.copy2(path, path + ".bak")


def _write_text_safely(path: str, text: str, backups: bool = True):
    """Atomic write (temp file + fsync + os.replace) with rotating .bak files for JSON documents."""
    if backups:
        _rotate_backups(path)
    _atomic_write_bytes(path, text.encode("utf-8"))


def _diagram_rev_on_disk(path: str):
    """(rev, parts_count, schema_version) of the diagram on disk; (0, 0, 1) when missing or unreadable."""
    try:
        cur = _read_json_file(path)
    except (OSError, ValueError):
        return 0, 0, 1
    if not isinstance(cur, dict):
        return 0, 0, 1
    try:
        rev = int(cur.get("rev") or 0)
    except (TypeError, ValueError):
        rev = 0
    try:
        schema = int(cur.get("schema_version") or 1)
    except (TypeError, ValueError):
        schema = 1
    parts = cur.get("parts") if isinstance(cur.get("parts"), list) else []
    return rev, len(parts), schema


_NET_CLASSES = ("", "power", "control", "signal", "bus", "pe")
_NET_LIMITS = {"id": 40, "anchor": 120, "name": 80, "wireNo": 24, "potential": 24}
_NET_BAD_CHARS = re.compile(r"[<>\"'`\x00-\x1f]")
_NET_ENDPOINT = re.compile(r"^[^:\s]+:\S+$")


def _sanitize_nets(raw):
    """Package B1 (schema v3): the stored `nets` list, cleaned like src/modules/nets.mjs normalizeNets (guard only,
    no migration). None when `nets` is not a list; invalid / duplicate / empty records are dropped."""
    if not isinstance(raw, list):
        return None
    out, seen = [], set()
    for item in raw:
        if not isinstance(item, dict):
            continue
        rec = {k: _NET_BAD_CHARS.sub("", str(item.get(k) or "")).strip()[:n] for k, n in _NET_LIMITS.items()}
        cls = _NET_BAD_CHARS.sub("", str(item.get("class") or "")).strip().lower()[:12]
        rec["class"] = cls if cls in _NET_CLASSES else ""
        if not rec["id"] or not _NET_ENDPOINT.match(rec["anchor"]) or rec["id"] in seen:
            continue
        if not (rec["name"] or rec["wireNo"] or rec["class"] or rec["potential"]):
            continue
        seen.add(rec["id"])
        rec["nameSource"] = "user"
        out.append(rec)
    return out


def _prepare_diagram_save(path: str, raw, base_rev=None, force=False):
    """
    Validate a diagram.json save and return (text_to_write, new_rev). Raises DiagramSaveRejected (file untouched):
      400 invalid (not an object with parts + connections lists, or larger than 32 MiB);
      409 newer_schema (file on disk is from a newer SimIDE: read-only here);
      409 conflict (base_rev differs from the rev on disk; another tab / machine saved first) unless force;
      409 suspicious (parts drop by more than half from >= 5) unless force.
    Requests without base_rev (older clients) are accepted. Every accepted save gets rev = rev on disk + 1.
    """
    text = raw if isinstance(raw, str) else json.dumps(raw)
    if len(text.encode("utf-8")) > DIAGRAM_MAX_BYTES:
        raise DiagramSaveRejected(400, {"status": "invalid", "message": "diagram larger than 32 MiB"})
    try:
        obj = json.loads(text)
    except ValueError:
        raise DiagramSaveRejected(400, {"status": "invalid", "message": "diagram is not valid JSON"})
    if not isinstance(obj, dict) or not isinstance(obj.get("parts"), list) or not isinstance(obj.get("connections"), list):
        raise DiagramSaveRejected(400, {"status": "invalid", "message": "diagram must be an object with parts and connections lists"})
    if "nets" in obj:
        nets = _sanitize_nets(obj["nets"])
        if nets is None:
            raise DiagramSaveRejected(400, {"status": "invalid", "message": "nets must be a list"})
        obj["nets"] = nets
    cur_rev, cur_parts, cur_schema = _diagram_rev_on_disk(path)
    if cur_schema > SIMIDE_DIAGRAM_SCHEMA:
        raise DiagramSaveRejected(409, {"status": "newer_schema", "schema_version": cur_schema, "known": SIMIDE_DIAGRAM_SCHEMA,
                                        "message": "this diagram was saved by a newer SimIDE; it is read-only here"})
    if not force and base_rev is not None:
        try:
            base = int(base_rev)
        except (TypeError, ValueError):
            base = -1
        if base != cur_rev:
            raise DiagramSaveRejected(409, {"status": "conflict", "rev": cur_rev, "base_rev": base_rev,
                                            "message": "the diagram changed on disk since it was loaded"})
    new_parts = len(obj["parts"])
    if not force and cur_parts >= 5 and new_parts < cur_parts * 0.5:
        raise DiagramSaveRejected(409, {"status": "suspicious", "parts_before": cur_parts, "parts_after": new_parts,
                                        "message": "the new diagram drops more than half of the parts"})
    obj["rev"] = cur_rev + 1
    return json.dumps(obj, indent=2, ensure_ascii=False), cur_rev + 1


def _keep_pre_upgrade_copy(path: str, text: str):
    """FND-A4 (ADR-0004): before a save raises the schema of a diagram on disk, keep the old file once as
    <file>.schema-v<old>.bak. Never overwritten, so the pre-migration original survives the rotating .bak files.
    Returns the backup path, or None when nothing had to be kept."""
    if not os.path.isfile(path):
        return None
    _rev, _parts, old_schema = _diagram_rev_on_disk(path)
    try:
        new_schema = int(json.loads(text).get("schema_version") or 1)
    except (ValueError, TypeError, AttributeError):
        return None
    if new_schema <= old_schema:
        return None
    keep = f"{path}.schema-v{old_schema}.bak"
    if not os.path.exists(keep):
        shutil.copy2(path, keep)
    return keep


def _cleanup_stale_temp_files(base_dir: str, max_age_s: int = 3600):
    """Startup: remove '.<name>.<random>.tmp' files left by an interrupted atomic write (older than an hour)."""
    removed = 0
    now = time.time()
    # SimIDE's own folders + the whole active project folder (Request 51)
    roots = [(os.path.join(base_dir, "assets"), True), (base_dir, False), (os.path.join(base_dir, "projects"), True)]
    if os.path.normcase(os.path.abspath(base_dir)) == os.path.normcase(b00.SIMIDE_BASE_DIR) and is_external_project_dir():
        roots.append((get_active_project_dir(), True))
    for root, recursive in roots:
        if not os.path.isdir(root):
            continue
        walker = os.walk(root) if recursive else [(root, [], os.listdir(root))]
        for folder, dirs, files in walker:
            dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("node_modules", "vendor_packages")]
            for name in files:
                if name.startswith(".") and name.endswith(".tmp"):
                    full = os.path.join(folder, name)
                    try:
                        if now - os.path.getmtime(full) > max_age_s:
                            os.remove(full)
                            removed += 1
                    except OSError:
                        pass
    return removed


def _load_json_with_bak(path: str):
    """Returns (data, source) where source is 'file', 'bak' or '' (nothing usable)."""
    for cand, src in ((path, "file"), (path + ".bak", "bak")):
        if os.path.isfile(cand):
            try:
                return _read_json_file(cand), src
            except (OSError, ValueError):
                continue
    return None, ""


def _preserve_corrupt_file(path: str) -> str:
    """Copy an unreadable state file aside (<file>.corrupt-<ts>) so it is never lost."""
    if not os.path.isfile(path):
        return ""
    dst = f"{path}.corrupt-{time.strftime('%Y%m%d-%H%M%S')}"
    try:
        shutil.copy2(path, dst)
        print(f"⚠️  [STATE] Unreadable JSON preserved as {dst}")
        return dst
    except OSError:
        return ""


_DASHBOARD_URL_RE = re.compile(r"^http://(127\.0\.0\.1|localhost):(\d{1,5})$")


def validate_dashboard_url(url):
    """Only http://127.0.0.1:<port> or http://localhost:<port> is accepted (no path)."""
    s = str(url or "").strip().rstrip("/")
    m = _DASHBOARD_URL_RE.match(s)
    if not m:
        return None
    port = int(m.group(2))
    if not 1 <= port <= 65535:
        return None
    return f"http://{m.group(1)}:{port}"


def validate_loopback_browser_url(url):
    """/sim/open_browser: http(s) only, loopback host only, no credentials."""
    s = str(url or "").strip()
    if not s or any(ch in s for ch in ("\x00", "\r", "\n", "\t", " ")):
        return None
    try:
        p = urlparse(s)
        _ = p.port
    except ValueError:
        return None
    if p.scheme.lower() not in ("http", "https") or p.username or p.password:
        return None
    if not _is_loopback_hostname(p.hostname):
        return None
    return s


def _as_int(value, default: int = 0) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


_SIMIDE_MIME_OVERRIDES = {
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".icns": "image/icns",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".pdf": "application/pdf",
    ".csv": "text/csv; charset=utf-8",
}


def _guess_mime(path: str) -> str:
    ext = os.path.splitext(str(path))[1].lower()
    if ext in _SIMIDE_MIME_OVERRIDES:
        return _SIMIDE_MIME_OVERRIDES[ext]
    guessed = mimetypes.guess_type(str(path))[0]
    return guessed or "application/octet-stream"


def _vendor_file_for(rel_path: str):
    """Resolve a /__simide_vendor__/<rel> or /assets/vendor/<rel> request inside assets/vendor/."""
    rel = unquote(str(rel_path or "")).lstrip("/")
    if not rel or _has_hidden_segment(rel):
        return None
    target = safe_join(SIMIDE_VENDOR_DIR, rel)
    return target if (target and os.path.isfile(target)) else None


# Later parts, imported at the end so import order stays b00 → b05 → … → b80 (names are only used inside functions).
from bridge_parts import b20_boards_and_compiler as b20  # noqa: E402
