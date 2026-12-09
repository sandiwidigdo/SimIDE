---
name: local-python-bridge-hil-workspace
description: Build local Python HTTP control bridges with token/origin security, folder-based project workspace managers (diagram.json, workspace_tree.json, atomic .bak backups), managed Flask/SCADA dashboard subprocesses, and live HIL /api/data telemetry pipelines for desktop WebView apps. Use whenever connecting a browser/WebView frontend to local filesystem projects, managing external project folders, launching and monitoring local Python web servers, or streaming live telemetry over HTTP.
---
# Local Python Bridge, Project Workspace & HIL Telemetry

Connect a browser or desktop WebView frontend safely to local project folders, atomic file persistence, managed Python dashboard subprocesses, and Hardware-in-the-Loop (HIL) HTTP telemetry endpoints.

## When to Use

- Serving a local desktop web app and exposing REST endpoints for reading/writing project folders (`diagram.json`, `workspace_tree.json`, firmware `.ino`, dashboard `.py`).
- Supporting both built-in workspace folders and user-selected external project directories with recent-project history and safe path traversal guards.
- Starting, stopping, port-checking, and streaming stdout/stderr logs from a child Python/Flask SCADA dashboard process.
- Pushing real-time sensor/actuator telemetry frames (`POST /api/data`) from a frontend simulator to a local Python server.

## Core Architecture

1. **Authenticated Localhost HTTP Bridge:** Bind strictly to `127.0.0.1` on a dedicated control port, require a per-session random bridge token (`X-Bridge-Token` header or query param for WebSocket/EventSource), and validate `Origin` / `Host` headers to prevent cross-site local attacks.
2. **Path-Safe Project & Workspace Store:** Resolve all relative paths through a strict `safe_join(root, rel)` guard that rejects `..` escapes, symlinks outside the workspace, and invalid filenames (`clean_name`). Perform writes atomically (`write temp -> backup .bak -> os.replace`) so power loss or crashes never corrupt project JSON files.
3. **External Project Switcher:** Detect valid project folders (`is_project_folder`), initialize new folders with required manifest files (`init_external_project`), maintain a recent-projects list (`list_recent_projects`, `record_recent_project`), and allow switching active workspaces without restarting the server.
4. **Managed Dashboard Subprocess & HIL Telemetry:** Spawn local Python dashboard scripts (`subprocess.Popen`) with isolated ports, validate target URLs (`validate_dashboard_url` restricted to localhost/loopback), expose live running/stopped status to the header, and forward `/api/data` JSON telemetry frames cleanly.

## Steps

### 1. Harden the Local HTTP Control Server

1. Bind only to `127.0.0.1` (never `0.0.0.0`) so the bridge is inaccessible from the LAN.
2. Generate or read a high-entropy token at startup (`configure_bridge_token`) and inject it into the desktop WebView or local launch URL.
3. Reject mutating requests (`POST`, `PUT`, `DELETE`) that lack the valid token or carry a non-local `Origin` header.
4. Provide a lightweight `GET /health` endpoint (returning `{ ok: true, activeProject, pid }`) for desktop launchers and QA scripts to poll readiness.

### 2. Implement Atomic Project File Persistence

1. Support both flat and nested multi-node project layouts (`project_is_nested`, `project_nodes_dir`, `project_data_dir`).
2. Before overwriting any critical JSON or firmware file, copy the previous file to a rotating `.bak` backup, write new content to a `.tmp` sibling file with UTF-8 encoding, `fsync`, and atomically swap via `os.replace()`.
3. On the frontend, track dirty state (`data-dirty="1"`), bind `Ctrl/Cmd+S` to flush pending edits to the bridge, and bind `Ctrl/Cmd+O` to open the Project Manager modal.

### 3. Manage Python Dashboard Subprocesses and Telemetry

1. Parse user Python dashboard code to detect host/port targets (`extractServerTargetsFromPyCode`) and prevent port collisions with the control bridge.
2. Track the active dashboard `Popen` handle cleanly; terminate child processes on app exit (`atexit` / `SIGTERM`) so orphan Python servers are not left holding ports.
3. Provide an immediate `Push /api/data` trigger alongside periodic telemetry streaming, displaying live HTTP status and latency in the UI without blocking the main simulation loop.

## Verification

1. **Security test:** Send a `POST` request without `X-Bridge-Token` or with `../` in a file path and confirm the bridge returns `403`/`400`.
2. **Atomic save test:** Save a modified project, verify the updated JSON parses cleanly and the `.bak` file preserves the prior state.
3. **Subprocess lifecycle test:** Start the managed Python dashboard, verify `/health` and UI status badge switch to Running, push a `/api/data` frame, then stop the server and confirm the port is released cleanly.

## Gotchas
- **Installing a portable Windows g++ from a bridge:** pin the w64devkit release URL and its SHA-256 (GitHub shows a `sha256:` digest per release asset), verify before writing, run the self-extracting archive with `-y -o<dir>`, delete it, then check `g++ --version`. Only install after the user confirms in a dialog, and put the compiler in a per-computer data folder (not a synced folder).
- **arduino-cli link error `undefined reference to main` plus `digitalWrite`/`micros` (verified fix pattern):** the core was not linked — a stale or empty cached `core.a`. Detect it in the output and rerun the same compile once with `--clean`.
- **Arduino library lookup from a header (verified):** `arduino-cli lib search <HeaderStem>` misses libraries whose name differs from the header (`U8g2lib.h` → `U8g2`; the index often has no `providesIncludes`). Search a small verified header→library map first, then the stem, then the stem without a `lib` suffix, and rank the original stem above the stripped one. Use `--omit-releases-details` (316 KB → 19 KB JSON). Run `lib update-index` before `lib install` so the newest release is installed, then `lib list --updatable` and upgrade only what you just installed (others may break existing firmware).
- **Decode subprocess output as UTF-8 explicitly** (`text=True, encoding="utf-8", errors="replace"`): on Windows `text=True` alone uses cp1252, and a single unmapped byte in a JSON result raises `UnicodeDecodeError` (a `ValueError`), which a broad `except ValueError` turns into a silent empty result.
- **Single project file + OS file association (like Inventor .ipj):** put one small JSON index file (format id + version + relative paths) in the project root and accept either it or the folder on open; refresh its index only when it changes so it never churns synced folders. For double-click: on macOS declare `CFBundleDocumentTypes` + `UTExportedTypeDeclarations` (extension tag) in the app's Info.plist, re-run `lsregister -f` on the installed bundle, and implement `application:openURLs:`; on Windows register per-user under `HKCU\Software\Classes\.<ext>` → ProgID → `shell\open\command` = `"pythonw" "launcher.py" --open-project "%1"` and send `SHChangeNotify(SHCNE_ASSOCCHANGED)`. Hand the file to an already-running instance through a per-user queue file that the token-protected bridge consumes once and the page polls (no token leaves the app).

- **Native folder dialog from a local bridge:** when the desktop shell is a plain WebView without a JS→native API, let the local bridge (running as the user) open the OS dialog: macOS `osascript` `choose folder … default location (POSIX file (item 2 of argv))` inside `tell application (path to frontmost application as text)` so it appears in front; Windows PowerShell `FolderBrowserDialog` with a TopMost owner and `-STA`. Pass prompt/start folder only as argv/env values, treat `-128`/empty output as cancel, validate the returned path, and keep an in-app browser as fallback for other platforms.
- **Never flash a placeholder model as real data:** if the UI has a built-in default state, hide the panel behind a 'Loading…' class until the real project data has loaded. Before blaming the app for slow opens, time a cold vs warm read of the project folder; cloud-streamed folders (Drive/OneDrive) can take many seconds on first read, so read once in the open endpoint before the UI reloads.

- **Orphaned child processes on exit:** Always register cleanup handlers (and use process groups where supported) so closing the desktop window also kills any spawned Flask/Python dashboard.
- **Google Drive / OneDrive file-locking races:** Cloud-sync folders can briefly lock files during `os.replace()`; add a short retry loop (3-5 attempts with `50-100ms` backoff) around atomic renames on Windows/macOS.
- **Unvalidated dashboard URLs:** Restrict preview iframes and telemetry forwarding targets via `validate_dashboard_url` to loopback addresses unless the user explicitly configures a LAN target.
