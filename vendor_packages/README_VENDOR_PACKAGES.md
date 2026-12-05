# SimIDE Studio v3.0 — Local Python Library Bundle (`vendor_packages/`)

This folder holds all the Python libraries required by the **SimIDE Desktop Launcher (`simide_desktop.py`)**, the **Local HIL Bridge (`simide_bridge.py`)**, and the **Python SCADA Dashboard (`Dashboard_V13_36.py`)**, so the application can run standalone without manual installation.

## Packages Bundled in `vendor_packages/`
1. **`requests`**, **`urllib3`**, **`idna`**, **`certifi`**, **`charset_normalizer`** — HTTP client for `/api/data` telemetry and HIL synchronisation.
2. **`jinja2`**, **`click`**, **`itsdangerous`** — Template engine and CLI utilities for the Flask SCADA Dashboard server.
3. **`fallback_shims/` (`flask`, `werkzeug`, `serial`)** — Pure-Python *offline* compatibility modules, so even when the PC has no internet to download binary *wheels*, `simide_desktop.py` and the SCADA server still run 100% without `ModuleNotFoundError`.
4. **`wheels/`** — Storage folder for `.whl` install files. The first time `simide_desktop.py` runs on a computer with an internet connection, the launcher automatically downloads the `.whl` files for `pywebview`, `flask`, `werkzeug`, `requests`, and `pyserial` into `vendor_packages/wheels/`, so for later use (or when moved to another PC that is 100% offline), installation is simply taken from this `wheels/` folder.
