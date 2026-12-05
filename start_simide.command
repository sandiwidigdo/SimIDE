#!/bin/bash
# SimIDE Studio v3.0 — macOS / Linux 1-Click Native Desktop App Launcher
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

echo "============================================================================"
echo "  SimIDE Studio v3.0 — Microcontroller, Hierarchical CAD & IoT Suite"
echo "  Starting Localhost Server (http://localhost:5055) & Native Desktop Window"
echo "============================================================================"

# Remove any legacy browser-shim webview.py that could shadow real PyWebView
rm -f "$DIR/vendor_packages/webview.py" "$DIR/vendor_packages/fallback_shims/webview.py" 2>/dev/null

# Remove ONLY the macOS quarantine flag, and only from SimIDE's own launcher files / app bundle
# (never recursively over the project folder and never other extended attributes)
if command -v xattr >/dev/null 2>&1; then
    for f in "$DIR/start_simide.command" "$DIR/simide_desktop.py" "$DIR/simide_bridge.py"; do
        if [ -e "$f" ]; then xattr -d com.apple.quarantine "$f" 2>/dev/null || true; fi
    done
    if [ -d "$DIR/SimIDE.app" ]; then
        xattr -dr com.apple.quarantine "$DIR/SimIDE.app" 2>/dev/null || true
    fi
fi

export PYTHONPATH="$DIR:$DIR/vendor_packages:$PYTHONPATH"
# P140: no __pycache__ in the synced Drive folder (cross-OS sync conflicts); Python rebuilds bytecode in memory.
export PYTHONDONTWRITEBYTECODE=1

# Permintaan 81: ensure Xcode Command Line Tools (working clang) is installed on macOS
# so SimIDE can compile the native Universal Binary (arm64 + x86_64) SimIDE.app bundle.
has_working_clang() {
    xcode-select -p >/dev/null 2>&1 && command -v clang >/dev/null 2>&1 && clang --version >/dev/null 2>&1
}

if [ "$(uname)" = "Darwin" ] && ! has_working_clang; then
    echo "[Setup] Xcode Command Line Tools (clang) belum terpasang. Memicu instalasi otomatis (sekali saja)..."
    echo "[Setup] Klik 'Install' pada dialog macOS yang muncul. SimIDE menunggu sampai selesai (atau lanjut otomatis jika dibatalkan)..."
    xcode-select --install >/dev/null 2>&1 || true
    sleep 3
    WAIT_TRIES=0
    MISS_PROC=0
    while [ "$WAIT_TRIES" -lt 180 ]; do
        if has_working_clang; then
            echo "[Setup] Xcode Command Line Tools (clang) berhasil dipasang!"
            break
        fi
        if pgrep -fi "Install Command Line Developer Tools" >/dev/null 2>&1; then
            MISS_PROC=0
        else
            MISS_PROC=$((MISS_PROC + 1))
            if [ "$MISS_PROC" -ge 2 ]; then
                echo "[Setup] Dialog instalasi CLT ditutup/dibatalkan. Melanjutkan dengan mode fallback..."
                break
            fi
        fi
        WAIT_TRIES=$((WAIT_TRIES + 1))
        sleep 5
    done
fi

# Permintaan 60: find a WORKING Python 3 (the /usr/bin/python3 stub without Command Line Tools does not count);
# install one automatically when there is none. simide_desktop.py then installs the Python packages itself.
find_python() {
    for c in python3 /opt/homebrew/bin/python3 /usr/local/bin/python3 \
             /Library/Frameworks/Python.framework/Versions/Current/bin/python3 \
             /Library/Frameworks/Python.framework/Versions/3.12/bin/python3 python; do
        if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)' >/dev/null 2>&1; then
            PY_EXE="$(command -v "$c")"; return 0
        fi
    done
    return 1
}

PY_EXE=""
if ! find_python; then
    echo "[Setup] Python 3 belum terpasang. Memasang otomatis (sekali saja)..."
    if [ "$(uname)" = "Darwin" ]; then
        BREW="$(command -v brew || ls /opt/homebrew/bin/brew /usr/local/bin/brew 2>/dev/null | head -1)"
        if [ -n "$BREW" ]; then
            "$BREW" install python@3.12 || true
        fi
        if ! find_python; then
            PKG="/tmp/simide-python-3.12.10-macos11.pkg"
            echo "[Setup] Mengunduh installer resmi python.org (universal2)..."
            curl -fL --retry 2 -o "$PKG" "https://www.python.org/ftp/python/3.12.10/python-3.12.10-macos11.pkg" || true
            if [ -s "$PKG" ]; then
                echo "[Setup] Ikuti jendela installer Python (macOS meminta konfirmasi Anda), SimIDE menunggu sampai selesai..."
                open -W "$PKG" || true
                rm -f "$PKG"
            fi
        fi
    elif command -v apt-get >/dev/null 2>&1; then
        sudo apt-get install -y python3 python3-pip || true
    fi
    find_python || true
fi

if [ -n "$PY_EXE" ]; then
    "$PY_EXE" "$DIR/simide_desktop.py" "$@"
else
    echo "[Error] Python 3 tidak dapat dipasang otomatis (periksa koneksi internet), lalu jalankan start_simide.command lagi."
    exit 1
fi
