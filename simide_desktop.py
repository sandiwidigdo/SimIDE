#!/usr/bin/env python3
"""
SimIDE - Microcontroller Studio (simide_desktop.py)
===================================================
Smart Desktop App Launcher, Auto-Dependency Manager & Native OS Branding Engine
- Window Title       : "SimIDE - Microcontroller Studio"
- macOS Menu & Dock  : "SimIDE" + Official SimIDE Logo Icon (.icns / NSImage / SimIDE.app bundle)
- Windows Taskbar    : "SimIDE - Microcontroller Studio" + Official SimIDE Logo Icon (.ico + AppUserModelID + WM_SETICON)
- Localhost Server   : Always starts and connects to http://localhost:5055 (simide_bridge.py)
"""
import argparse
import sys, os
sys.dont_write_bytecode = True  # P140: no __pycache__ in the synced Drive folder (cross-OS sync conflicts)
os.environ["PYTHONIOENCODING"] = "utf-8"
os.environ["PYTHONUTF8"] = "1"
for _st in (sys.stdout, sys.stderr):
    if hasattr(_st, "reconfigure"):
        try:
            _st.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
import base64
import ctypes
import importlib
import importlib.util
import json
import os
import platform
import shutil
from simide_app_bundle import sync_app_bundle as _sync_app_bundle  # P168
import subprocess
import traceback
import sys
import threading
import time
import urllib.request
import urllib.error
import ntpath
import re

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
VENDOR_DIR = os.path.join(BASE_DIR, "vendor_packages")
WHEELS_DIR = os.path.join(VENDOR_DIR, "wheels")
SHIMS_DIR = os.path.join(VENDOR_DIR, "fallback_shims")
ASSETS_DIR = os.path.join(BASE_DIR, "assets")

APP_SHORT_NAME = "SimIDE"
APP_WINDOW_TITLE = "SimIDE - Microcontroller Studio"
APP_BUNDLE_ID = "com.sandiwidigdo.simide.studio"

# Embedded Official SimIDE Logo Assets (Auto-extracted if assets/ folder is missing) — data in simide_desktop_icons.py (P185)
from simide_desktop_icons import EMBEDDED_ICNS_B64, EMBEDDED_ICO_B64, EMBEDDED_PNG_B64  # noqa: E402  (P185)

os.makedirs(WHEELS_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)
if VENDOR_DIR not in sys.path:
    sys.path.insert(0, VENDOR_DIR)

# Remove any legacy fake webview.py shim that could shadow real pywebview
for legacy_shim in (
    os.path.join(VENDOR_DIR, "webview.py"),
    os.path.join(SHIMS_DIR, "webview.py"),
):
    if os.path.isfile(legacy_shim):
        try:
            os.remove(legacy_shim)
        except Exception:
            pass


def ensure_brand_icons_exist() -> dict:
    """Ensures assets/simide_icon.png, .ico (Windows), and .icns (macOS) exist on disk and match the latest SimIDE-logo9 brand icon."""
    os.makedirs(ASSETS_DIR, exist_ok=True)
    png_path = os.path.join(ASSETS_DIR, "simide_icon.png")
    ico_path = os.path.join(ASSETS_DIR, "simide_icon.ico")
    icns_path = os.path.join(ASSETS_DIR, "simide_icon.icns")

    for target_path, b64_data in (
        (png_path, EMBEDDED_PNG_B64),
        (ico_path, EMBEDDED_ICO_B64),
        (icns_path, EMBEDDED_ICNS_B64),
    ):
        expected_bytes = base64.b64decode(b64_data)
        need_write = True
        if os.path.isfile(target_path):
            try:
                with open(target_path, "rb") as rf:
                    if rf.read() == expected_bytes:
                        need_write = False
            except Exception:
                need_write = True
        if need_write:
            try:
                with open(target_path, "wb") as wf:
                    wf.write(expected_bytes)
            except Exception:
                pass

    return {"png": png_path, "ico": ico_path, "icns": icns_path}


def apply_windows_taskbar_branding(ico_path: str, window_title: str = APP_WINDOW_TITLE):
    """
    Sets Windows 10/11 AppUserModelID and applies the SimIDE .ico icon to both
    the window title bar and the Windows Taskbar via Win32 WM_SETICON.
    """
    if platform.system() != "Windows":
        return
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_BUNDLE_ID)
    except Exception:
        pass

    def _set_win32_icon_loop():
        try:
            user32 = ctypes.windll.user32
            IMAGE_ICON = 1
            LR_LOADFROMFILE = 0x00000010
            LR_DEFAULTSIZE = 0x00000040
            WM_SETICON = 0x0080
            ICON_SMALL = 0
            ICON_BIG = 1

            hicon_big = user32.LoadImageW(None, ico_path, IMAGE_ICON, 256, 256, LR_LOADFROMFILE)
            hicon_small = user32.LoadImageW(None, ico_path, IMAGE_ICON, 32, 32, LR_LOADFROMFILE)
            if not hicon_big:
                hicon_big = user32.LoadImageW(None, ico_path, IMAGE_ICON, 0, 0, LR_LOADFROMFILE | LR_DEFAULTSIZE)
            if not hicon_small:
                hicon_small = hicon_big

            WNDENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
            for _ in range(40):
                matched_hwnds = []
                def _enum_cb(hwnd, lparam):
                    if user32.IsWindowVisible(hwnd):
                        length = user32.GetWindowTextLengthW(hwnd)
                        if length > 0:
                            buf = ctypes.create_unicode_buffer(length + 1)
                            user32.GetWindowTextW(hwnd, buf, length + 1)
                            if "SimIDE" in buf.value:
                                matched_hwnds.append(hwnd)
                    return True
                user32.EnumWindows(WNDENUMPROC(_enum_cb), 0)
                if matched_hwnds:
                    for hwnd in matched_hwnds:
                        if hicon_big:
                            user32.SendMessageW(hwnd, WM_SETICON, ICON_BIG, hicon_big)
                        if hicon_small:
                            user32.SendMessageW(hwnd, WM_SETICON, ICON_SMALL, hicon_small)
                        try:
                            user32.SetClassLongPtrW(hwnd, -14, hicon_big)
                            user32.SetClassLongPtrW(hwnd, -34, hicon_small)
                        except Exception:
                            pass
                    break
                time.sleep(0.25)
        except Exception:
            pass

    threading.Thread(target=_set_win32_icon_loop, daemon=True).start()


def apply_macos_inprocess_branding(png_path: str, icns_path: str, app_name: str = APP_SHORT_NAME):
    """
    Overrides macOS LaunchServices Display Name ('SimIDE'), NSBundle CFBundleName ('SimIDE'),
    Main Menu bar title ('SimIDE'), and Dock Icon (SimIDE Logo) when running inside Python/PyWebView.
    """
    if platform.system() != "Darwin":
        return

    # 1. Override LaunchServices Process Display Name so Dock & Menu Bar show 'SimIDE' instead of 'python3.12'
    try:
        app_services = ctypes.CDLL("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices")
        core_foundation = ctypes.CDLL("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")

        CFStringCreateWithCString = core_foundation.CFStringCreateWithCString
        CFStringCreateWithCString.restype = ctypes.c_void_p
        CFStringCreateWithCString.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_uint32]
        kCFStringEncodingUTF8 = 0x08000100

        _LSGetCurrentApplicationASN = app_services._LSGetCurrentApplicationASN
        _LSGetCurrentApplicationASN.restype = ctypes.c_void_p
        _LSGetCurrentApplicationASN.argtypes = []

        _LSSetApplicationInformationItem = app_services._LSSetApplicationInformationItem
        _LSSetApplicationInformationItem.restype = ctypes.c_int32
        _LSSetApplicationInformationItem.argtypes = [
            ctypes.c_int,
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_void_p,
        ]

        asn = _LSGetCurrentApplicationASN()
        display_key = CFStringCreateWithCString(None, b"_kLSDisplayNameKey", kCFStringEncodingUTF8)
        cf_name = CFStringCreateWithCString(None, app_name.encode("utf-8"), kCFStringEncodingUTF8)
        _LSSetApplicationInformationItem(-2, asn, display_key, cf_name, None)
    except Exception:
        pass

    # 2. Override NSBundle mainBundle infoDictionary & NSApplication Dock Icon via PyObjC
    try:
        from Foundation import NSBundle
        from AppKit import NSApplication, NSImage

        bundle = NSBundle.mainBundle()
        if bundle:
            for dict_obj in (bundle.localizedInfoDictionary(), bundle.infoDictionary()):
                if dict_obj is not None:
                    dict_obj["CFBundleName"] = app_name
                    dict_obj["CFBundleDisplayName"] = app_name

        app = NSApplication.sharedApplication()
        icon_file = icns_path if os.path.isfile(icns_path) else png_path
        if os.path.isfile(icon_file):
            ns_img = NSImage.alloc().initWithContentsOfFile_(icon_file)
            if ns_img:
                app.setApplicationIconImage_(ns_img)
    except Exception:
        pass


_OS_TITLEBAR_METRICS = {}
_WIN_SUBCLASS_REFS = {}


def get_macos_native_titlebar_metrics(ns_win=None) -> dict:
    """Reads live native macOS traffic-light button geometry from AppKit so the UI spacer adapts to any macOS version."""
    metrics = {
        "platform": "Darwin",
        "macos_transparent_titlebar": True,
        "macos_version": platform.mac_ver()[0] or "",
        "traffic_lights_width_px": 72,
        "titlebar_height_px": 34,
        "adaptive_source": "default_fallback",
    }
    if platform.system() != "Darwin":
        return metrics
    try:
        from AppKit import NSApplication
        app = NSApplication.sharedApplication()
        if ns_win is None:
            wins = list(app.windows() or [])
            ns_win = wins[0] if wins else None
        if ns_win is not None:
            # NSWindowCloseButton=0, NSWindowMiniaturizeButton=1, NSWindowZoomButton=2
            zoom_btn = ns_win.standardWindowButton_(2)
            close_btn = ns_win.standardWindowButton_(0)
            if zoom_btn is not None:
                z_frame = zoom_btn.frame()
                # Right edge of green Zoom button + balanced 12px breathing room before Quick Access Toolbar
                right_edge = float(z_frame.origin.x) + float(z_frame.size.width)
                computed_w = int(round(right_edge + 12.0))
                if 54 <= computed_w <= 116:
                    metrics["traffic_lights_width_px"] = computed_w
                    metrics["adaptive_source"] = "appkit_live_frame"
            if close_btn is not None:
                c_frame = close_btn.frame()
                metrics["close_btn_x"] = round(float(c_frame.origin.x), 1)
                metrics["close_btn_size"] = round(float(c_frame.size.width), 1)
            try:
                win_h = float(ns_win.frame().size.height)
                layout_h = float(ns_win.contentLayoutRect().size.height)
                tb_h = int(round(win_h - layout_h))
                if 28 <= tb_h <= 44:
                    metrics["titlebar_height_px"] = max(32, tb_h)
            except Exception:
                pass
    except Exception:
        pass
    return metrics


def _get_windows_version_info() -> tuple:
    try:
        v = sys.getwindowsversion()
        return (int(v.major), int(v.minor), int(v.build))
    except Exception:
        return (10, 0, 19045)


def get_windows_native_titlebar_metrics(hwnd=None, native_nc_frame: bool = False) -> dict:
    """Queries live Win32 DPI & caption metrics and chooses native Segoe Fluent Icons (Win11) or Segoe MDL2 Assets (Win10)."""
    major, minor, build = _get_windows_version_info()
    is_win11 = (major >= 10 and build >= 22000)
    dpi = 96
    caption_h = 34
    btn_w = 46
    is_max = False
    source = "default_fallback"
    if platform.system() == "Windows":
        try:
            import ctypes
            user32 = ctypes.windll.user32
            if hwnd:
                try:
                    dpi_val = int(user32.GetDpiForWindow(hwnd))
                    if dpi_val >= 72:
                        dpi = dpi_val
                except Exception:
                    pass
                try:
                    is_max = bool(user32.IsZoomed(hwnd))
                except Exception:
                    pass
            try:
                # SM_CYCAPTION = 4, SM_CXSIZE = 30
                raw_cap = int(user32.GetSystemMetricsForDpi(4, dpi))
                logical_cap = int(round(raw_cap * 96.0 / float(dpi))) + 11
                caption_h = max(32, min(42, logical_cap))
                source = "win32_dpi_metrics"
            except Exception:
                pass
            try:
                raw_cx = int(user32.GetSystemMetricsForDpi(30, dpi))
                logical_cx = int(round(raw_cx * 96.0 / float(dpi)))
                # Windows 10/11 UWP/Fluent standard caption button width is 46 DIPs
                btn_w = max(46, min(54, logical_cx))
            except Exception:
                pass
        except Exception:
            pass
    font_family = (
        "'Segoe Fluent Icons', 'Segoe MDL2 Assets', sans-serif"
        if is_win11
        else "'Segoe MDL2 Assets', 'Segoe Fluent Icons', sans-serif"
    )
    return {
        "platform": "Windows",
        "windows_build": build,
        "is_win11": is_win11,
        "dpi": dpi,
        "caption_height_px": caption_h,
        "button_width_px": btn_w,
        "icon_font_family": font_family,
        "native_nc_frame": bool(native_nc_frame),
        "frameless": bool(native_nc_frame),
        "snap_layouts_supported": bool(is_win11 and native_nc_frame),
        "is_maximized": is_max,
        "adaptive_source": source,
    }


def _find_pywebview_hwnd(window_title: str = APP_WINDOW_TITLE):
    """Locates the native Win32 HWND of the PyWebView desktop window."""
    if platform.system() != "Windows":
        return None
    try:
        import ctypes
        import webview
        if webview.windows:
            w = webview.windows[0]
            native = getattr(w, "native", None)
            if native is not None and hasattr(native, "Handle"):
                try:
                    return int(native.Handle.ToInt64())
                except Exception:
                    return int(native.Handle)
        user32 = ctypes.windll.user32
        hwnd = user32.FindWindowW(None, window_title)
        if hwnd:
            return int(hwnd)
    except Exception:
        pass
    return None


def _titlebar_log(msg: str):
    """Request 60: one-line diagnostics of the Windows title bar setup (%TEMP%/simide_titlebar.log)."""
    try:
        import tempfile
        with open(os.path.join(tempfile.gettempdir(), "simide_titlebar.log"), "a", encoding="utf-8") as fh:
            fh.write(time.strftime("%H:%M:%S ") + str(msg) + "\n")
    except Exception:
        pass


_WIN_TITLEBAR_HOOK_CS = r"""
using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;
public class SimideTitlebarHook : NativeWindow {
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
    [DllImport("user32.dll")] static extern int GetSystemMetricsForDpi(int i, uint dpi);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    readonly int btnW, capH;
    RECT lastNormal; bool haveNormal, wasZoomed, fixing;
    public SimideTitlebarHook(IntPtr hwnd, int buttonWidth, int captionHeight) { btnW = buttonWidth; capH = captionHeight; AssignHandle(hwnd); }
    uint Dpi() { try { uint d = GetDpiForWindow(Handle); return d < 72 ? 96u : d; } catch { return 96u; } }
    protected override void WndProc(ref Message m) {
        const int WM_NCCALCSIZE = 0x83, WM_NCHITTEST = 0x84, WM_NCLBUTTONDOWN = 0xA1, WM_NCLBUTTONUP = 0xA2, HTMAXBUTTON = 9;
        if (m.Msg == WM_NCCALCSIZE && m.WParam != IntPtr.Zero) {
            // keep Windows' left / right / bottom frame (resize, shadow, rounded corners); remove only the caption
            int top = Marshal.ReadInt32(m.LParam, 4);
            base.WndProc(ref m);
            if (IsZoomed(Handle)) { uint d = Dpi(); top += GetSystemMetricsForDpi(33, d) + GetSystemMetricsForDpi(92, d); }
            Marshal.WriteInt32(m.LParam, 4, top);
            m.Result = IntPtr.Zero;
            return;
        }
        if (m.Msg == WM_NCHITTEST) {
            long lp = m.LParam.ToInt64();
            int x = (short)(lp & 0xFFFF), y = (short)((lp >> 16) & 0xFFFF);
            RECT rc; GetWindowRect(Handle, out rc);
            double s = Dpi() / 96.0;
            int bw = (int)Math.Round(btnW * s), ch = (int)Math.Round(capH * s), bd = Math.Max(5, (int)Math.Round(6 * s));
            bool zoomed = IsZoomed(Handle);
            if (!zoomed) {
                bool l = x < rc.L + bd, r = x >= rc.R - bd, t = y < rc.T + bd, b = y >= rc.B - bd;
                if (t && l) { m.Result = (IntPtr)13; return; } if (t && r) { m.Result = (IntPtr)14; return; }
                if (b && l) { m.Result = (IntPtr)16; return; } if (b && r) { m.Result = (IntPtr)17; return; }
                if (l) { m.Result = (IntPtr)10; return; } if (r) { m.Result = (IntPtr)11; return; }
                if (t) { m.Result = (IntPtr)12; return; } if (b) { m.Result = (IntPtr)15; return; }
            }
            int topEdge = zoomed ? Math.Max(rc.T, 0) : rc.T, w = rc.R - rc.L, rx = x - rc.L, ry = y - topEdge;
            // Windows 11 Snap Layouts: the page's Maximize button area answers HTMAXBUTTON
            if (ry >= 0 && ry <= ch && rx >= w - 2 * bw - (zoomed ? 8 : 0) && rx < w - bw - (zoomed ? 8 : 0)) { m.Result = (IntPtr)HTMAXBUTTON; return; }
            m.Result = (IntPtr)1; // HTCLIENT: Row 1 and everything else belong to the page
            return;
        }
        if (m.Msg == WM_NCLBUTTONDOWN && m.WParam.ToInt64() == HTMAXBUTTON) {
            PostMessage(Handle, 0x112, (IntPtr)(IsZoomed(Handle) ? 0xF120 : 0xF030), IntPtr.Zero); // SC_RESTORE / SC_MAXIMIZE
            m.Result = IntPtr.Zero;
            return;
        }
        if (m.Msg == WM_NCLBUTTONUP && m.WParam.ToInt64() == HTMAXBUTTON) { m.Result = IntPtr.Zero; return; }
        base.WndProc(ref m);
        if (m.Msg == 0x47 && !fixing) { // WM_WINDOWPOSCHANGED
            // WinForms adds the (removed) caption height to its restore size: put back the last normal rectangle instead
            if (IsZoomed(Handle)) { wasZoomed = true; }
            else if (!IsIconic(Handle)) {
                if (wasZoomed && haveNormal) {
                    wasZoomed = false; fixing = true;
                    SetWindowPos(Handle, IntPtr.Zero, lastNormal.L, lastNormal.T, lastNormal.R - lastNormal.L, lastNormal.B - lastNormal.T, 0x0004 | 0x0010); // NOZORDER|NOACTIVATE
                    fixing = false;
                } else { wasZoomed = false; GetWindowRect(Handle, out lastNormal); haveNormal = true; }
            }
        }
    }
}
"""


def _install_windows_titlebar_hook(hwnd: int, button_width: int, caption_height: int) -> bool:
    """Compiles SimideTitlebarHook (C#) with the .NET Framework CodeDom and attaches it on the window's UI thread."""
    try:
        import clr  # pythonnet, already loaded by pywebview (WinForms)
        clr.AddReference("System")
        clr.AddReference("System.Windows.Forms")
        from System import IntPtr, Action
        from System.CodeDom.Compiler import CompilerParameters
        from Microsoft.CSharp import CSharpCodeProvider
        params = CompilerParameters()
        params.GenerateInMemory = True
        params.ReferencedAssemblies.Add("System.dll")
        params.ReferencedAssemblies.Add("System.Windows.Forms.dll")
        res = CSharpCodeProvider().CompileAssemblyFromSource(params, _WIN_TITLEBAR_HOOK_CS)
        if res.Errors.HasErrors:
            _titlebar_log("hook compile errors: " + "; ".join(str(e) for e in res.Errors))
            return False
        hook_type = res.CompiledAssembly.GetType("SimideTitlebarHook")
        import webview
        form = getattr(webview.windows[0], "native", None) if webview.windows else None
        holder = {}

        def _attach():
            from System import Activator, Array, Object, Int32, Int64
            ctor_args = Array[Object]([IntPtr(Int64(int(hwnd))), Int32(int(button_width)), Int32(int(caption_height))])
            holder["hook"] = Activator.CreateInstance(hook_type, ctor_args)

        if form is not None and getattr(form, "InvokeRequired", False):
            form.Invoke(Action(_attach))  # NativeWindow must be attached on the window's own thread
        else:
            _attach()
        _WIN_SUBCLASS_REFS[hwnd] = holder.get("hook")
        _titlebar_log("C# titlebar hook attached")
        return holder.get("hook") is not None
    except Exception as err:
        _titlebar_log(f"hook failed: {err!r}")
        return False


def _start_windows_maximize_watch(hwnd: int, api_instance=None):
    """Keeps the page's Maximize / Restore glyph in sync (Snap, Win+Up, double-click) from a background thread."""
    def _watch():
        import ctypes
        last = None
        while True:
            try:
                if not ctypes.windll.user32.IsWindow(hwnd):
                    return
                zoomed = bool(ctypes.windll.user32.IsZoomed(hwnd))
                if zoomed != last:
                    last = zoomed
                    _OS_TITLEBAR_METRICS["is_maximized"] = zoomed
                    if api_instance is not None:
                        api_instance._is_maximized = zoomed
                    import webview
                    if webview.windows:
                        webview.windows[0].evaluate_js(f"window.simideSetWindowMaximized && window.simideSetWindowMaximized({'true' if zoomed else 'false'});")
            except Exception:
                pass
            time.sleep(0.4)
    threading.Thread(target=_watch, name="simide-maximize-watch", daemon=True).start()


def apply_windows_native_titlebar(api_instance=None):
    """Applies Windows 10/11 native DWM Dark Mode, Win11 Rounded Corners, DPI caption metrics, and WM_NCCALCSIZE/HTMAXBUTTON Snap Layouts."""
    global _OS_TITLEBAR_METRICS
    if platform.system() != "Windows":
        return
    # Request 60: webview.start(func=...) runs this right away — wait until the window really exists and is shown
    hwnd = None
    try:
        import webview
        if webview.windows:
            try:
                webview.windows[0].events.shown.wait(15)
            except Exception:
                pass
    except Exception:
        pass
    for _i in range(40):
        hwnd = _find_pywebview_hwnd(APP_WINDOW_TITLE)
        if hwnd:
            break
        time.sleep(0.25)
    _titlebar_log(f"hwnd={hwnd}")
    native_ok = False
    if hwnd:
        try:
            import ctypes

            user32 = ctypes.windll.user32
            dwmapi = ctypes.windll.dwmapi

            # 1. DWM Dark Mode (DWMWA_USE_IMMERSIVE_DARK_MODE = 20) & Win11 Rounded Corners (33 -> DWMWCP_ROUND = 2)
            dark_val = ctypes.c_int(1)
            try:
                dwmapi.DwmSetWindowAttribute(hwnd, 20, ctypes.byref(dark_val), ctypes.sizeof(dark_val))
            except Exception:
                pass
            major, _minor, build = _get_windows_version_info()
            if major >= 10 and build >= 22000:
                corner_round = ctypes.c_int(2)
                try:
                    dwmapi.DwmSetWindowAttribute(hwnd, 33, ctypes.byref(corner_round), ctypes.sizeof(corner_round))
                except Exception:
                    pass

            # 2. Extend 1px DWM frame into client area so native shadow + rounded corners stay crisp
            class MARGINS(ctypes.Structure):
                _fields_ = [
                    ("cxLeftWidth", ctypes.c_int),
                    ("cxRightWidth", ctypes.c_int),
                    ("cyTopHeight", ctypes.c_int),
                    ("cyBottomHeight", ctypes.c_int),
                ]
            try:
                m = MARGINS(0, 0, 1, 0)
                dwmapi.DwmExtendFrameIntoClientArea(hwnd, ctypes.byref(m))
            except Exception:
                pass

            # 3. Request 60: caption removal + hit-testing in a C# NativeWindow (compiled at runtime by the .NET
            #    Framework that pywebview already uses). The window procedure must NOT run Python: a Python WNDPROC on the
            #    WinForms UI thread deadlocks with pywebview threads (GIL / Invoke) — the app went "Not Responding".
            metrics_init = get_windows_native_titlebar_metrics(hwnd, native_nc_frame=True)
            native_ok = _install_windows_titlebar_hook(hwnd, int(metrics_init.get("button_width_px", 46)), int(metrics_init.get("caption_height_px", 34)))
            if native_ok:
                user32.SetWindowPos(hwnd, 0, 0, 0, 0, 0, 0x0020 | 0x0002 | 0x0001 | 0x0004 | 0x0010)  # SWP_FRAMECHANGED|NOMOVE|NOSIZE|NOZORDER|NOACTIVATE
                _start_windows_maximize_watch(hwnd, api_instance)
        except Exception as err:
            native_ok = False
            _titlebar_log(f"subclass failed: {err!r}")
    _titlebar_log(f"native_ok={native_ok}")

    _OS_TITLEBAR_METRICS = get_windows_native_titlebar_metrics(hwnd, native_nc_frame=native_ok)
    try:
        import webview
        if webview.windows:
            payload = json.dumps(_OS_TITLEBAR_METRICS)
            webview.windows[0].evaluate_js(
                f"window.simideApplyOsTitlebarMetrics && window.simideApplyOsTitlebarMetrics({payload});"
            )
    except Exception:
        pass


def update_macos_menubar_title_after_start(png_path: str, icns_path: str, app_name: str = APP_SHORT_NAME, api_instance=None):
    """Configures OS-native adaptive titlebar & branding after PyWebView starts (macOS AppKit + Windows Win32/DWM)."""
    global _OS_TITLEBAR_METRICS
    sys_name = platform.system()
    if sys_name == "Windows":
        apply_windows_native_titlebar(api_instance=api_instance)
        return
    if sys_name != "Darwin":
        return
    try:
        apply_macos_inprocess_branding(png_path, icns_path, app_name)
        from AppKit import NSApplication, NSImage
        app = NSApplication.sharedApplication()
        icon_file = icns_path if os.path.isfile(icns_path) else png_path
        if os.path.isfile(icon_file):
            ns_img = NSImage.alloc().initWithContentsOfFile_(icon_file)
            if ns_img:
                app.setApplicationIconImage_(ns_img)
        # Merge native macOS traffic lights cleanly into Row 1 integrated menu bar (Request 57 & 58)
        primary_ns_win = None
        try:
            NSWindowStyleMaskFullSizeContentView = 1 << 15
            NSWindowTitleHidden = 1
            for ns_win in list(app.windows() or []):
                if primary_ns_win is None:
                    primary_ns_win = ns_win
                try:
                    ns_win.setStyleMask_(ns_win.styleMask() | NSWindowStyleMaskFullSizeContentView)
                    ns_win.setTitlebarAppearsTransparent_(True)
                    ns_win.setTitleVisibility_(NSWindowTitleHidden)
                    ns_win.setMovableByWindowBackground_(False)
                except Exception:
                    pass
        except Exception:
            pass
        main_menu = app.mainMenu()
        if main_menu and main_menu.numberOfItems() > 0:
            first_item = main_menu.itemAtIndex_(0)
            if first_item:
                first_item.setTitle_(app_name)
                sub = first_item.submenu()
                if sub:
                    sub.setTitle_(app_name)
        # Measure live native macOS traffic-lights width & titlebar height via AppKit and push to UI
        _OS_TITLEBAR_METRICS = get_macos_native_titlebar_metrics(primary_ns_win)
        try:
            import webview
            if webview.windows:
                payload = json.dumps(_OS_TITLEBAR_METRICS)
                webview.windows[0].evaluate_js(
                    f"window.simideApplyOsTitlebarMetrics && window.simideApplyOsTitlebarMetrics({payload});"
                )
        except Exception:
            pass
    except Exception:
        pass


REQUIRED_PACKAGES = [
    ("requests", "requests>=2.28.0", "HTTP Client for SCADA Telemetry & HIL Bridge", "Core HIL"),
    ("flask", "flask>=2.2.0", "Web Server for Python SCADA Dashboard (Port 5050)", "SCADA Dashboard"),
    ("werkzeug", "werkzeug>=2.2.0", "WSGI Engine for Flask Dashboard", "SCADA Dashboard"),
    ("serial", "pyserial>=3.5", "Hardware USB/COM Serial Port Communication (Arduino/ESP32)", "Hardware Serial"),
    ("webview", "pywebview>=4.0", "Native GPU-Accelerated Desktop Window (WKWebView / WebView2)", "Desktop GUI"),
]

def is_module_available(mod_name: str, allow_shims: bool = False) -> bool:
    if mod_name in sys.modules:
        mod = sys.modules[mod_name]
        if not allow_shims and getattr(mod, "__is_offline_shim__", False):
            return False
        return True

    search_dirs = [VENDOR_DIR] + ([SHIMS_DIR] if allow_shims else [])
    for sdir in search_dirs:
        for candidate in (
            os.path.join(sdir, f"{mod_name}.py"),
            os.path.join(sdir, mod_name, "__init__.py"),
        ):
            if os.path.isfile(candidate):
                try:
                    spec = importlib.util.spec_from_file_location(mod_name, candidate)
                    if spec and spec.loader:
                        mod = importlib.util.module_from_spec(spec)
                        if not allow_shims and getattr(mod, "__is_offline_shim__", False):
                            continue
                        sys.modules[mod_name] = mod
                        spec.loader.exec_module(mod)
                        return True
                except Exception:
                    pass

    try:
        mod = __import__(mod_name)
        if not allow_shims and getattr(mod, "__is_offline_shim__", False):
            return False
        return True
    except Exception:
        return False


def try_install_from_local_wheels(pip_spec: str) -> bool:
    pkg_base = pip_spec.split(">")[0].split("=")[0].split("<")[0].strip().lower()
    if not os.path.isdir(WHEELS_DIR):
        return False
    wheel_files = [f for f in os.listdir(WHEELS_DIR) if f.endswith(".whl") or f.endswith(".tar.gz")]
    if not wheel_files:
        return False
    matching = [f for f in wheel_files if pkg_base.replace("-", "_") in f.lower().replace("-", "_")]
    if not matching:
        return False
    print(f"  [Vendor Offline] Installing '{pkg_base}' from local folder vendor_packages/wheels/...")
    cmd = [
        sys.executable, "-m", "pip", "install",
        "--no-index", f"--find-links={WHEELS_DIR}",
        pip_spec,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    importlib.invalidate_caches()
    return res.returncode == 0


def try_auto_pip_install_and_cache(pip_spec: str) -> bool:
    print(f"  [Auto-Installer] Installing '{pip_spec}' via pip (and caching wheel to vendor_packages/wheels/)...")
    try:
        subprocess.run(
            [sys.executable, "-m", "pip", "download", "-d", WHEELS_DIR, pip_spec],
            capture_output=True,
            text=True,
            timeout=90,
        )
    except Exception:
        pass

    for extra_flags in ([], ["--user"], ["--break-system-packages"]):
        try:
            cmd = [sys.executable, "-m", "pip", "install", "--upgrade"] + extra_flags + [pip_spec]
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=150)
            if res.returncode == 0:
                importlib.invalidate_caches()
                return True
        except Exception:
            continue
    return False


def ensure_python_dependencies(auto_install: bool = True) -> dict:
    report = {}
    print("=" * 76)
    print("  SimIDE - Microcontroller Studio — Python Dependency & Vendor Scanner")
    print(f"  Local Vendor Folder : {VENDOR_DIR}")
    print(f"  Local Wheel Cache   : {WHEELS_DIR}")
    print("=" * 76)

    for mod_name, pip_spec, desc, role in REQUIRED_PACKAGES:
        found = is_module_available(mod_name, allow_shims=False)
        status = "INSTALLED" if found else "MISSING"

        if not found and auto_install:
            if try_install_from_local_wheels(pip_spec) and is_module_available(mod_name, allow_shims=False):
                found = True
                status = "INSTALLED_FROM_LOCAL_WHEELS"
            elif try_auto_pip_install_and_cache(pip_spec) and is_module_available(mod_name, allow_shims=False):
                found = True
                status = "AUTO_INSTALLED_VIA_PIP"

        if not found and mod_name in ("serial", "flask", "werkzeug"):
            if os.path.isdir(SHIMS_DIR) and SHIMS_DIR not in sys.path:
                sys.path.append(SHIMS_DIR)
            importlib.invalidate_caches()
            if is_module_available(mod_name, allow_shims=True):
                found = True
                status = "BUNDLED_OFFLINE_SHIM"

        icon = "[OK]" if found else "[--]"
        print(f"  {icon} {mod_name:<10} ({pip_spec:<18}) -> {status} [{role}]")
        report[mod_name] = {
            "available": found,
            "status": status,
            "pip_spec": pip_spec,
            "description": desc,
        }

    print("=" * 76)
    return report


def _desktop_safe_join(base_dir: str, rel_path: str):
    """Relative path inside base_dir only (no absolute/drive/UNC/NUL/'..'); returns the real path or None."""
    if not isinstance(rel_path, str) or not rel_path or "\x00" in rel_path:
        return None
    if rel_path.startswith(("/", "\\")) or ntpath.splitdrive(rel_path)[0] or os.path.isabs(rel_path):
        return None
    segments = [s for s in re.split(r"[\\/]+", rel_path) if s not in ("", ".")]
    if not segments or any(s == ".." for s in segments):
        return None
    base_real = os.path.realpath(base_dir)
    cand = os.path.realpath(os.path.join(base_real, *segments))
    try:
        if os.path.commonpath([base_real, cand]) != base_real or cand == base_real:
            return None
    except ValueError:
        return None
    return cand


class SimIdeDesktopApi:
    """Native Python API exposed to JavaScript inside PyWebView as `window.pywebview.api`."""

    def __init__(self, workspace_root: str = BASE_DIR):
        self.workspace_root = os.path.abspath(workspace_root)

    def get_os_titlebar_metrics(self) -> dict:
        sys_name = platform.system()
        if _OS_TITLEBAR_METRICS and _OS_TITLEBAR_METRICS.get("platform") == sys_name:
            return dict(_OS_TITLEBAR_METRICS)
        if sys_name == "Darwin":
            return get_macos_native_titlebar_metrics()
        if sys_name == "Windows":
            hwnd = _find_pywebview_hwnd(APP_WINDOW_TITLE)
            return get_windows_native_titlebar_metrics(hwnd, native_nc_frame=bool(_WIN_SUBCLASS_REFS))
        return {"platform": sys_name, "adaptive_source": "non_desktop_titlebar"}

    def get_runtime_info(self) -> dict:
        sys_name = platform.system()
        os_tb = self.get_os_titlebar_metrics()
        return {
            "mode": "pywebview_desktop_gpu",
            "app_name": APP_SHORT_NAME,
            "window_title": APP_WINDOW_TITLE,
            "workspace_root": self.workspace_root,
            "platform": sys_name,
            "frameless": bool(os_tb.get("native_nc_frame", False)) if sys_name == "Windows" else False,
            "macos_transparent_titlebar": (sys_name == "Darwin"),
            "os_titlebar": os_tb,
            "python_version": sys.version.split()[0],
        }

    def window_minimize(self) -> dict:
        if platform.system() == "Windows":
            # Request 60: Win32 directly (thread-safe), like window_toggle_maximize
            try:
                import ctypes
                hwnd = _find_pywebview_hwnd(APP_WINDOW_TITLE)
                if hwnd:
                    ctypes.windll.user32.PostMessageW(hwnd, 0x0112, 0xF020, 0)  # WM_SYSCOMMAND SC_MINIMIZE
                    return {"ok": True}
            except Exception as e:
                return {"ok": False, "error": str(e)}
        try:
            import webview
            if webview.windows:
                webview.windows[0].minimize()
                return {"ok": True}
        except Exception as e:
            return {"ok": False, "error": str(e)}
        return {"ok": False}

    def window_start_drag(self) -> dict:
        """Request 60: Row 1 is the title bar — start the native Windows move loop (Aero Snap / shake keep working)."""
        if platform.system() != "Windows":
            return {"ok": False}
        try:
            import ctypes
            hwnd = _find_pywebview_hwnd(APP_WINDOW_TITLE)
            if not hwnd:
                return {"ok": False}
            user32 = ctypes.windll.user32
            WM_SYSCOMMAND, SC_DRAGMOVE = 0x0112, 0xF012
            user32.ReleaseCapture()
            user32.PostMessageW(hwnd, WM_SYSCOMMAND, SC_DRAGMOVE, 0)
            return {"ok": True}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    def window_toggle_maximize(self) -> dict:
        _titlebar_log("window_toggle_maximize called")
        if platform.system() == "Windows":
            # Request 60: Win32 directly (thread-safe); pywebview's restore() raised from the API thread on WinForms
            try:
                import ctypes
                hwnd = _find_pywebview_hwnd(APP_WINDOW_TITLE)
                if hwnd:
                    user32 = ctypes.windll.user32
                    zoomed = bool(user32.IsZoomed(hwnd))
                    user32.PostMessageW(hwnd, 0x0112, 0xF120 if zoomed else 0xF030, 0)  # WM_SYSCOMMAND SC_RESTORE / SC_MAXIMIZE
                    self._is_maximized = not zoomed
                    _OS_TITLEBAR_METRICS["is_maximized"] = self._is_maximized
                    _titlebar_log(f"window_toggle_maximize -> maximized={self._is_maximized}")
                    return {"ok": True, "maximized": self._is_maximized}
            except Exception as e:
                _titlebar_log(f"window_toggle_maximize failed: {e!r}")
                return {"ok": False, "error": str(e)}
        try:
            import webview
            if webview.windows:
                win = webview.windows[0]
                is_max = getattr(self, "_is_maximized", False)
                if platform.system() == "Windows":
                    hwnd = _find_pywebview_hwnd(APP_WINDOW_TITLE)
                    if hwnd:
                        try:
                            import ctypes
                            is_max = bool(ctypes.windll.user32.IsZoomed(hwnd))
                        except Exception:
                            pass
                if is_max and hasattr(win, "restore"):
                    win.restore()
                    self._is_maximized = False
                elif hasattr(win, "maximize"):
                    win.maximize()
                    self._is_maximized = True
                elif hasattr(win, "toggle_fullscreen"):
                    win.toggle_fullscreen()
                    self._is_maximized = not is_max
                _OS_TITLEBAR_METRICS["is_maximized"] = self._is_maximized
                _titlebar_log(f"window_toggle_maximize -> maximized={self._is_maximized}")
                return {"ok": True, "maximized": self._is_maximized}
        except Exception as e:
            return {"ok": False, "error": str(e)}
        return {"ok": False}

    def window_close(self) -> dict:
        if platform.system() == "Windows":
            # Request 60: WM_CLOSE (thread-safe) — WinForms closes the form normally and pywebview shuts down
            try:
                import ctypes
                hwnd = _find_pywebview_hwnd(APP_WINDOW_TITLE)
                if hwnd:
                    ctypes.windll.user32.PostMessageW(hwnd, 0x0010, 0, 0)
                    return {"ok": True}
            except Exception as e:
                return {"ok": False, "error": str(e)}
        try:
            import webview
            if webview.windows:
                webview.windows[0].destroy()
                return {"ok": True}
        except Exception as e:
            return {"ok": False, "error": str(e)}
        return {"ok": False}

    def select_workspace_folder(self) -> dict:
        try:
            import webview
            if webview.windows:
                result = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG, directory=self.workspace_root)
                if result and len(result) > 0:
                    self.workspace_root = result[0]
                    return {"ok": True, "folder_path": self.workspace_root}
        except Exception as err:
            return {"ok": False, "error": str(err), "folder_path": self.workspace_root}
        return {"ok": True, "folder_path": self.workspace_root}

    def pick_project_folder(self, initial_dir: str = None) -> dict:
        """Open native OS folder picker without mutating workspace_root (Paket A-PROJ)."""
        try:
            import webview
            start_dir = initial_dir if (initial_dir and os.path.isdir(initial_dir)) else os.path.expanduser("~")
            if webview.windows:
                result = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG, directory=start_dir)
                if result and len(result) > 0:
                    return {"ok": True, "cancelled": False, "folder_path": os.path.abspath(result[0])}
                return {"ok": True, "cancelled": True, "folder_path": ""}
        except Exception as err:
            return {"ok": False, "cancelled": False, "error": str(err), "folder_path": ""}
        return {"ok": False, "cancelled": True, "folder_path": ""}

    def write_workspace_file(self, rel_path: str, content_str: str) -> dict:
        full_path = _desktop_safe_join(self.workspace_root, rel_path)
        if full_path is None:
            return {"ok": False, "error": "Invalid relative path"}
        os.makedirs(os.path.dirname(full_path), exist_ok=True)
        with open(full_path, "w", encoding="utf-8") as f:
            f.write(content_str)
        return {"ok": True, "path": full_path, "bytes": len(content_str)}

    def save_custom_library(self, json_str: str) -> dict:
        target = os.path.join(self.workspace_root, "custom_parts_library.json")
        with open(target, "w", encoding="utf-8") as f:
            f.write(json_str)
        return {"ok": True, "path": target}

    def list_serial_ports(self) -> list:
        try:
            import serial.tools.list_ports
            return [
                {"device": p.device, "description": p.description, "hwid": p.hwid}
                for p in serial.tools.list_ports.comports()
            ]
        except Exception:
            return []


def is_localhost_bridge_alive(port: int = 5055) -> bool:
    """Liveness check via the token-free GET /sim/health (an older bridge without it is replaced)."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/sim/health", timeout=0.8) as resp:
            if resp.status == 200:
                data = json.loads(resp.read().decode("utf-8") or "{}")
                return data.get("service") == "simide-bridge"
    except urllib.error.HTTPError:
        return False
    except Exception:
        pass
    return False


def start_bridge_in_background(port: int = 5055) -> bool:
    if is_localhost_bridge_alive(port):
        print(f"  [Localhost Server] SimIDE Bridge already active at http://localhost:{port}")
        return True

    bridge_path = os.path.join(BASE_DIR, "simide_bridge.py")
    try:
        spec = importlib.util.spec_from_file_location("simide_bridge", bridge_path)
        if spec and spec.loader:
            bridge_mod = importlib.util.module_from_spec(spec)
            sys.modules["simide_bridge"] = bridge_mod
            spec.loader.exec_module(bridge_mod)
            if hasattr(bridge_mod, "run_bridge_server"):
                bridge_mod.run_bridge_server(host="127.0.0.1", port=port, open_browser=False, block=False)
    except Exception as err:
        print(f"  [Bridge In-Process Notice] {err}; starting subprocess fallback...")

    for _ in range(15):
        if is_localhost_bridge_alive(port):
            print(f"  [Localhost Server] SimIDE Studio ready at http://localhost:{port}")
            return True
        time.sleep(0.15)

    try:
        subprocess.Popen(
            [sys.executable, bridge_path, "--control-port", str(port)],
            cwd=BASE_DIR,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        for _ in range(25):
            if is_localhost_bridge_alive(port):
                print(f"  [Localhost Server] SimIDE Studio subprocess ready at http://localhost:{port}")
                return True
            time.sleep(0.2)
    except Exception as err:
        print(f"  [Bridge Subprocess Warning] {err}")

    return is_localhost_bridge_alive(port)


def build_and_launch_macos_simide_app_bundle(target_url: str, window_title: str, icons: dict) -> bool:
    """
    Builds a true macOS Universal Binary (`arm64` + `x86_64`, fallback native) Application Bundle (`~/.simide_desktop_cache/SimIDE.app`) with:
      - `CFBundleName = "SimIDE"` & `CFBundleDisplayName = "SimIDE"` (so Menu Bar & Dock show `SimIDE`, NEVER `python3` or `python3.12`)
      - `CFBundleIconFile = "SimIDE.icns"` + `[NSApp setApplicationIconImage:]` (so Dock displays the Official SimIDE Logo Icon)
      - Window Title Bar = `SimIDE - Microcontroller Studio`
      - Native Apple Metal GPU-Accelerated `WKWebView` with pinch-to-zoom (`allowsMagnification = YES`),
        full `window.prompt`/`confirm`/`alert`, file open panel `<input type="file">`, and `Edit`/`View` menus.
    """
    if platform.system() != "Darwin":
        return False

    def _has_working_clang(candidate: str) -> bool:
        if not candidate or not os.path.exists(candidate):
            return False
        try:
            xc = subprocess.run(["xcode-select", "-p"], capture_output=True, text=True, timeout=5)
            if xc.returncode != 0:
                return False
            ver = subprocess.run([candidate, "--version"], capture_output=True, text=True, timeout=5)
            return ver.returncode == 0
        except Exception:
            return False

    clang_bin = shutil.which("clang") or ("/usr/bin/clang" if os.path.exists("/usr/bin/clang") else None)
    if not _has_working_clang(clang_bin):
        # No working clang (CLT not installed / user skipped): reuse a pre-built Universal ./SimIDE.app if compatible with host CPU
        prebuilt_bin = os.path.join(BASE_DIR, "SimIDE.app", "Contents", "MacOS", "SimIDE")
        if os.path.isfile(prebuilt_bin):
            host_arch = platform.machine()
            compatible = True
            lipo_bin = shutil.which("lipo") or ("/usr/bin/lipo" if os.path.exists("/usr/bin/lipo") else None)
            if lipo_bin and host_arch:
                try:
                    ar = subprocess.run([lipo_bin, "-archs", prebuilt_bin], capture_output=True, text=True, timeout=5)
                    if ar.returncode == 0:
                        compatible = host_arch in set(ar.stdout.strip().split())
                except Exception:
                    pass
            if compatible:
                try:
                    proj_txt = os.path.join(BASE_DIR, "SimIDE.app", "Contents", "Resources", "simide_project_dir.txt")
                    with open(proj_txt, "w", encoding="utf-8") as fh:
                        fh.write(BASE_DIR + "\n")
                except Exception:
                    pass
                print(f"  [macOS SimIDE.app] clang unavailable; launching pre-built compatible SimIDE.app -> {target_url}")
                proc = subprocess.Popen([prebuilt_bin, target_url, window_title, icons["png"]])
                proc.wait()
                return True
        return False

    cache_dir = os.path.expanduser("~/.simide_desktop_cache")
    app_bundle_dir = os.path.join(cache_dir, "SimIDE.app")
    contents_dir = os.path.join(app_bundle_dir, "Contents")
    macos_dir = os.path.join(contents_dir, "MacOS")
    resources_dir = os.path.join(contents_dir, "Resources")
    os.makedirs(macos_dir, exist_ok=True)
    os.makedirs(resources_dir, exist_ok=True)

    # Copy official SimIDE.icns and simide_icon.png into SimIDE.app/Contents/Resources/
    icns_dst = os.path.join(resources_dir, "SimIDE.icns")
    png_dst = os.path.join(resources_dir, "simide_icon.png")
    shutil.copyfile(icons["icns"], icns_dst)
    shutil.copyfile(icons["png"], png_dst)
    try:
        os.utime(app_bundle_dir, None)
        lsreg = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
        if os.path.exists(lsreg):
            subprocess.run([lsreg, "-f", app_bundle_dir], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=5)
    except Exception:
        pass

    # Write SimIDE.app/Contents/Info.plist
    info_plist_path = os.path.join(contents_dir, "Info.plist")
    info_plist_xml = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key>
    <string>SimIDE</string>
    <key>CFBundleDisplayName</key>
    <string>SimIDE</string>
    <key>CFBundleIdentifier</key>
    <string>com.sandiwidigdo.simide.studio</string>
    <key>CFBundleVersion</key>
    <string>3.2.0</string>
    <key>CFBundleShortVersionString</key>
    <string>3.0</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleExecutable</key>
    <string>SimIDE</string>
    <key>CFBundleIconFile</key>
    <string>SimIDE.icns</string>
    <key>NSHighResolutionCapable</key>
    <true/>
    <key>CFBundleDocumentTypes</key>
    <array>
        <dict>
            <key>CFBundleTypeName</key>
            <string>SimIDE Project</string>
            <key>CFBundleTypeRole</key>
            <string>Editor</string>
            <key>LSHandlerRank</key>
            <string>Owner</string>
            <key>CFBundleTypeIconFile</key>
            <string>SimIDE.icns</string>
            <key>LSItemContentTypes</key>
            <array>
                <string>com.sandiwidigdo.simide.project</string>
            </array>
        </dict>
    </array>
    <key>UTExportedTypeDeclarations</key>
    <array>
        <dict>
            <key>UTTypeIdentifier</key>
            <string>com.sandiwidigdo.simide.project</string>
            <key>UTTypeDescription</key>
            <string>SimIDE Project</string>
            <key>UTTypeIconFile</key>
            <string>SimIDE.icns</string>
            <key>UTTypeConformsTo</key>
            <array>
                <string>public.json</string>
                <string>public.data</string>
            </array>
            <key>UTTypeTagSpecification</key>
            <dict>
                <key>public.filename-extension</key>
                <array>
                    <string>sim</string>
                </array>
            </dict>
        </dict>
    </array>
    <key>NSAppTransportSecurity</key>
    <dict>
        <key>NSAllowsArbitraryLoads</key>
        <true/>
    </dict>
</dict>
</plist>
"""
    with open(info_plist_path, "w", encoding="utf-8") as fh:
        fh.write(info_plist_xml)

    src_file = os.path.join(cache_dir, "simide_mac_app_v3.m")
    bin_file = os.path.join(macos_dir, "SimIDE")

    objc_source = r"""
// SimIDE macOS App Wrapper — Universal Binary (arm64 + x86_64, macOS 11+ min deployment; native fallback on older SDKs)
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface AppDelegate : NSObject <NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler>
@property (strong) NSWindow *window;
@property (strong) WKWebView *webView;
@property (strong) NSString *targetUrl;
@property (strong) NSString *windowTitle;
@property (strong) NSString *iconPath;
@end

@implementation AppDelegate
// Request 59: the window's title bar is transparent and full-size, so the page's Row 1 IS the title bar.
// Push the live traffic-light geometry (AppKit) to the page so Row 1 leaves exactly the right space.
- (void)pushTitlebarMetrics {
    if (!self.window || !self.webView) return;
    NSButton *zoomBtn = [self.window standardWindowButton:NSWindowZoomButton];
    NSRect zf = zoomBtn ? [zoomBtn frame] : NSMakeRect(54, 0, 14, 14);
    int trafficW = (int)lround(NSMaxX(zf) + 12.0);
    int titleH = (int)lround(NSHeight([self.window frame]) - NSHeight([self.window contentLayoutRect]));
    BOOL fullscreen = ([self.window styleMask] & NSWindowStyleMaskFullScreen) != 0;
    NSString *js = [NSString stringWithFormat:@"window.simideNativeTitlebar && window.simideNativeTitlebar({traffic_lights_width_px:%d,titlebar_height_px:%d,fullscreen:%@,adaptive_source:'appkit_native_app'})",
                    trafficW, MAX(32, titleH), fullscreen ? @"true" : @"false"];
    [self.webView evaluateJavaScript:js completionHandler:nil];
}
// Row 1 asks the window to move / zoom (drag region of the integrated title bar)
- (void)userContentController:(WKUserContentController *)ucc didReceiveScriptMessage:(WKScriptMessage *)message {
    if (![message.name isEqualToString:@"simideWindow"] || ![message.body isKindOfClass:[NSDictionary class]]) return;
    NSString *cmd = [(NSDictionary *)message.body objectForKey:@"cmd"];
    if ([cmd isEqualToString:@"drag"]) {
        NSEvent *ev = [NSApp currentEvent];
        if (ev && ([ev type] == NSEventTypeLeftMouseDown || [ev type] == NSEventTypeLeftMouseDragged)) [self.window performWindowDragWithEvent:ev];
    } else if ([cmd isEqualToString:@"zoom"]) {
        NSString *action = [[NSUserDefaults standardUserDefaults] stringForKey:@"AppleActionOnDoubleClick"];
        if ([action isEqualToString:@"Minimize"]) [self.window performMiniaturize:nil];
        else if (![action isEqualToString:@"None"]) [self.window performZoom:nil];
    } else if ([cmd isEqualToString:@"minimize"]) {
        [self.window performMiniaturize:nil];
    } else if ([cmd isEqualToString:@"close"]) {
        [self.window performClose:nil];
    }
}
- (void)setupMainMenu {
    NSMenu *menubar = [[NSMenu alloc] initWithTitle:@"MainMenu"];

    // 1. SimIDE Application Menu (Top-Left next to Apple logo)
    NSMenuItem *appMenuItem = [[NSMenuItem alloc] initWithTitle:@"SimIDE" action:nil keyEquivalent:@""];
    [menubar addItem:appMenuItem];
    NSMenu *appMenu = [[NSMenu alloc] initWithTitle:@"SimIDE"];
    [appMenu addItemWithTitle:@"About SimIDE - Microcontroller Studio" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [appMenu addItem:[NSMenuItem separatorItem]];
    [appMenu addItemWithTitle:@"Hide SimIDE" action:@selector(hide:) keyEquivalent:@"h"];
    [appMenu addItem:[NSMenuItem separatorItem]];
    [appMenu addItemWithTitle:@"Quit SimIDE" action:@selector(terminate:) keyEquivalent:@"q"];
    [appMenuItem setSubmenu:appMenu];

    // 2. Edit Menu (Cmd+Z, Cmd+X, Cmd+C, Cmd+V, Cmd+A)
    NSMenuItem *editMenuItem = [[NSMenuItem alloc] initWithTitle:@"Edit" action:nil keyEquivalent:@""];
    [menubar addItem:editMenuItem];
    NSMenu *editMenu = [[NSMenu alloc] initWithTitle:@"Edit"];
    [editMenu addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [editMenu addItemWithTitle:@"Redo" action:@selector(redo:) keyEquivalent:@"Z"];
    [editMenu addItem:[NSMenuItem separatorItem]];
    [editMenu addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [editMenu addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [editMenu addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [editMenu addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    [editMenuItem setSubmenu:editMenu];

    // 3. View Menu (Reload & Full Screen)
    NSMenuItem *viewMenuItem = [[NSMenuItem alloc] initWithTitle:@"View" action:nil keyEquivalent:@""];
    [menubar addItem:viewMenuItem];
    NSMenu *viewMenu = [[NSMenu alloc] initWithTitle:@"View"];
    [viewMenu addItemWithTitle:@"Reload Workspace" action:@selector(reloadWorkspace:) keyEquivalent:@"r"];
    [viewMenu addItemWithTitle:@"Toggle Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"];
    [viewMenuItem setSubmenu:viewMenu];

    [NSApp setMainMenu:menubar];
}

// PROJ-FILE-1 (P129): a .sim project file opened from Finder (double-click / Open With) is queued in
// ~/.simide/open_request.json; the page asks the bridge for it (POST /sim/project/open_request) and reloads.
- (void)queueProjectFile:(NSString *)path {
    if (![[[path pathExtension] lowercaseString] isEqualToString:@"sim"]) return;
    NSString *dir = [NSHomeDirectory() stringByAppendingPathComponent:@".simide"];
    [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
    NSData *json = [NSJSONSerialization dataWithJSONObject:@{@"path": path} options:0 error:nil];
    if (json) [json writeToFile:[dir stringByAppendingPathComponent:@"open_request.json"] atomically:YES];
    if (self.webView) [self.webView evaluateJavaScript:@"window.simidePollOpenRequest && window.simidePollOpenRequest()" completionHandler:nil];
}
- (void)application:(NSApplication *)application openURLs:(NSArray<NSURL *> *)urls {
    for (NSURL *u in urls) {
        if ([u isFileURL]) { [self queueProjectFile:[u path]]; break; }
    }
    [NSApp activateIgnoringOtherApps:YES];
    if (self.window) [self.window makeKeyAndOrderFront:nil];
}

- (void)reloadWorkspace:(id)sender {
    if (self.webView) {
        [self.webView reload];
    }
}

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    [self setupMainMenu];

    // Set Official SimIDE Dock & Application Icon
    if (self.iconPath && [[NSFileManager defaultManager] fileExistsAtPath:self.iconPath]) {
        NSImage *iconImg = [[NSImage alloc] initWithContentsOfFile:self.iconPath];
        if (iconImg) {
            [NSApp setApplicationIconImage:iconImg];
        }
    }

    NSRect frame = NSMakeRect(50, 50, 1480, 920);
    NSUInteger style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                       NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable |
                       NSWindowStyleMaskFullSizeContentView; // Request 59: content under a transparent title bar
    self.window = [[NSWindow alloc] initWithContentRect:frame
                                              styleMask:style
                                                backing:NSBackingStoreBuffered
                                                  defer:NO];
    [self.window setTitle:self.windowTitle]; // kept for Mission Control / Window menu, not drawn
    [self.window setTitlebarAppearsTransparent:YES];
    [self.window setTitleVisibility:NSWindowTitleHidden];
    [self.window setBackgroundColor:[NSColor colorWithCalibratedRed:0.008 green:0.024 blue:0.090 alpha:1.0]];
    [self.window setMinSize:NSMakeSize(1024, 680)];
    [self.window center];

    WKWebViewConfiguration *config = [[WKWebViewConfiguration alloc] init];
    [config.preferences setValue:@YES forKey:@"developerExtrasEnabled"];
    [config.userContentController addScriptMessageHandler:self name:@"simideWindow"];
    self.webView = [[WKWebView alloc] initWithFrame:[[self.window contentView] bounds] configuration:config];
    [self.webView setAutoresizingMask:(NSViewWidthSizable | NSViewHeightSizable)];
    [self.webView setAllowsMagnification:YES];
    self.webView.UIDelegate = self;
    self.webView.navigationDelegate = self;

    // Auto-start simide_bridge.py in background if SimIDE.app is launched directly from /Applications or Dock!
    NSString *projectDir = [[NSProcessInfo processInfo] environment][@"SIMIDE_PROJECT_DIR"];
    if (!projectDir || [projectDir length] == 0) {
        NSString *cfgPath = [[NSBundle mainBundle] pathForResource:@"simide_project_dir" ofType:@"txt"];
        if (cfgPath) {
            projectDir = [[NSString stringWithContentsOfFile:cfgPath encoding:NSUTF8StringEncoding error:nil]
                          stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
        }
    }
    NSURL *probeUrl = [NSURL URLWithString:@"http://127.0.0.1:5055/sim/health"];
    NSURLRequest *probeReq = [NSURLRequest requestWithURL:probeUrl cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:0.35];
    NSURLResponse *probeResp = nil;
    NSError *probeErr = nil;
    [NSURLConnection sendSynchronousRequest:probeReq returningResponse:&probeResp error:&probeErr];
    if (probeErr != nil && projectDir && [projectDir length] > 0) {
        NSString *bridgePy = [projectDir stringByAppendingPathComponent:@"simide_bridge.py"];
        if ([[NSFileManager defaultManager] fileExistsAtPath:bridgePy]) {
            NSTask *bridgeTask = [[NSTask alloc] init];
            [bridgeTask setLaunchPath:@"/usr/bin/env"];
            [bridgeTask setCurrentDirectoryPath:projectDir];
            [bridgeTask setArguments:@[@"python3", bridgePy, @"--control-port", @"5055"]];
            @try {
                [bridgeTask launch];
                [NSThread sleepForTimeInterval:0.85];
            } @catch (NSException *ex) {}
        }
    }

    [[self.window contentView] addSubview:self.webView];
    NSURL *url = [NSURL URLWithString:self.targetUrl];
    NSURLRequest *req = [NSURLRequest requestWithURL:url];
    [self.webView loadRequest:req];

    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
    for (NSString *n in @[NSWindowDidEnterFullScreenNotification, NSWindowDidExitFullScreenNotification, NSWindowDidResizeNotification]) {
        [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(pushTitlebarMetrics) name:n object:self.window];
    }
}

// Keep window title locked to "SimIDE - Microcontroller Studio"
- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    if (self.window && self.windowTitle) {
        [self.window setTitle:self.windowTitle];
    }
    [self pushTitlebarMetrics];
    // the page may still be initialising its header: push once more shortly after
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.8 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{ [self pushTitlebarMetrics]; });
}

// Support <input type="file"> and <input webkitdirectory> inside WKWebView
- (void)webView:(WKWebView *)webView runOpenPanelWithParameters:(WKOpenPanelParameters *)parameters initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSArray<NSURL *> * _Nullable))completionHandler {
    NSOpenPanel *panel = [NSOpenPanel openPanel];
    [panel setAllowsMultipleSelection:parameters.allowsMultipleSelection];
    if (@available(macOS 10.13.4, *)) {
        [panel setCanChooseDirectories:parameters.allowsDirectories];
        [panel setCanChooseFiles:!parameters.allowsDirectories];
    } else {
        [panel setCanChooseDirectories:YES];
        [panel setCanChooseFiles:YES];
    }
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse result) {
        if (result == NSModalResponseOK) {
            completionHandler([panel URLs]);
        } else {
            completionHandler(nil);
        }
    }];
}

// Support window.alert()
- (void)webView:(WKWebView *)webView runJavaScriptAlertPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(void))completionHandler {
    NSAlert *alert = [[NSAlert alloc] init];
    [alert setMessageText:@"SimIDE - Microcontroller Studio"];
    [alert setInformativeText:message ?: @""];
    [alert addButtonWithTitle:@"OK"];
    [alert runModal];
    completionHandler();
}

// Support window.confirm()
- (void)webView:(WKWebView *)webView runJavaScriptConfirmPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))completionHandler {
    NSAlert *alert = [[NSAlert alloc] init];
    [alert setMessageText:@"SimIDE - Microcontroller Studio"];
    [alert setInformativeText:message ?: @""];
    [alert addButtonWithTitle:@"OK"];
    [alert addButtonWithTitle:@"Cancel"];
    NSModalResponse resp = [alert runModal];
    completionHandler(resp == NSAlertFirstButtonReturn);
}

// Support window.prompt()
- (void)webView:(WKWebView *)webView runJavaScriptTextInputPanelWithPrompt:(NSString *)prompt defaultText:(NSString *)defaultText initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSString * _Nullable))completionHandler {
    NSAlert *alert = [[NSAlert alloc] init];
    [alert setMessageText:@"SimIDE - Microcontroller Studio"];
    [alert setInformativeText:prompt ?: @""];
    [alert addButtonWithTitle:@"OK"];
    [alert addButtonWithTitle:@"Cancel"];
    NSTextField *input = [[NSTextField alloc] initWithFrame:NSMakeRect(0, 0, 320, 24)];
    [input setStringValue:defaultText ?: @""];
    [alert setAccessoryView:input];
    [[alert window] setInitialFirstResponder:input];
    NSModalResponse resp = [alert runModal];
    if (resp == NSAlertFirstButtonReturn) {
        [input validateEditing];
        completionHandler([input stringValue]);
    } else {
        completionHandler(nil);
    }
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {
    return YES;
}
@end

int main(int argc, const char * argv[]) {
    @autoreleasepool {
        NSString *urlStr = (argc > 1) ? [NSString stringWithUTF8String:argv[1]] : @"http://localhost:5055";
        NSString *titleStr = (argc > 2) ? [NSString stringWithUTF8String:argv[2]] : @"SimIDE - Microcontroller Studio";
        NSString *iconStr = (argc > 3) ? [NSString stringWithUTF8String:argv[3]] : @"";
        NSApplication *app = [NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        AppDelegate *delegate = [[AppDelegate alloc] init];
        delegate.targetUrl = urlStr;
        delegate.windowTitle = titleStr;
        delegate.iconPath = iconStr;
        [app setDelegate:delegate];
        [app run];
    }
    return 0;
}
"""
    try:
        arch_marker_file = os.path.join(cache_dir, "simide_mac_app_v3.arch")
        need_compile = not os.path.isfile(bin_file)
        if not need_compile and os.path.isfile(src_file):
            with open(src_file, "r", encoding="utf-8") as fh:
                if fh.read() != objc_source:
                    need_compile = True
        if not need_compile:
            lipo_bin = shutil.which("lipo") or ("/usr/bin/lipo" if os.path.exists("/usr/bin/lipo") else None)
            if lipo_bin:
                try:
                    arch_res = subprocess.run([lipo_bin, "-archs", bin_file], capture_output=True, text=True, timeout=5)
                    if arch_res.returncode == 0:
                        built_archs = set(arch_res.stdout.strip().split())
                        host_arch = platform.machine()
                        cached_mode = ""
                        if os.path.isfile(arch_marker_file):
                            with open(arch_marker_file, "r", encoding="utf-8") as fh:
                                cached_mode = fh.read().strip()
                        if host_arch and host_arch not in built_archs:
                            need_compile = True
                        elif not {"arm64", "x86_64"}.issubset(built_archs) and cached_mode != "native_fallback":
                            need_compile = True
                except Exception:
                    pass
        if need_compile:
            with open(src_file, "w", encoding="utf-8") as fh:
                fh.write(objc_source)
            print("  [macOS SimIDE.app] Building Universal Binary (arm64 + x86_64) SimIDE.app bundle (Menu Bar & Dock: 'SimIDE' + Official Logo)...")
            comp = subprocess.run(
                [
                    clang_bin, "-x", "objective-c",
                    "-arch", "arm64", "-arch", "x86_64",
                    "-mmacosx-version-min=11.0",
                    "-framework", "Cocoa", "-framework", "WebKit",
                    "-O2", src_file, "-o", bin_file,
                ],
                capture_output=True,
                text=True,
                timeout=45,
            )
            build_mode = "universal"
            if comp.returncode != 0:
                print("  [macOS SimIDE.app] Universal build unavailable on this macOS SDK; falling back to native host architecture...")
                comp = subprocess.run(
                    [clang_bin, "-x", "objective-c", "-framework", "Cocoa", "-framework", "WebKit", "-O2", src_file, "-o", bin_file],
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                build_mode = "native_fallback"
            if comp.returncode != 0:
                return False
            try:
                with open(arch_marker_file, "w", encoding="utf-8") as fh:
                    fh.write(build_mode + "\n")
            except Exception:
                pass
            if build_mode == "universal":
                print("  [macOS SimIDE.app] Built Universal Binary (Apple Silicon arm64 + Intel x86_64, macOS 11+).")
            else:
                print(f"  [macOS SimIDE.app] Built native {platform.machine()} binary.")
            os.chmod(bin_file, 0o755)
            # Touch SimIDE.app so macOS LaunchServices refreshes the .icns icon cache
            try:
                os.utime(app_bundle_dir, None)
            except Exception:
                pass

        # Save project path inside SimIDE.app/Contents/Resources/simide_project_dir.txt so launching SimIDE.app directly from Dock or /Applications auto-starts simide_bridge.py!
        try:
            proj_txt = os.path.join(resources_dir, "simide_project_dir.txt")
            with open(proj_txt, "w", encoding="utf-8") as fh:
                fh.write(BASE_DIR + "\n")
        except Exception:
            pass

        # Clear quarantine on SimIDE.app and start_simide.command
        subprocess.run(["xattr", "-dr", "com.apple.quarantine", app_bundle_dir], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        cmd_file = os.path.join(BASE_DIR, "start_simide.command")
        if os.path.isfile(cmd_file):
            subprocess.run(["xattr", "-d", "com.apple.quarantine", cmd_file], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            subprocess.run(["chmod", "+x", cmd_file], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        # Auto-install permanent SimIDE.app into /Applications/SimIDE.app (and project folder ./SimIDE.app) so the user never needs start_simide.command, chmod, or xattr again!
        for target_apps_dir in ["/Applications", os.path.expanduser("~/Applications"), BASE_DIR]:
            try:
                os.makedirs(target_apps_dir, exist_ok=True)
                dest_app = os.path.join(target_apps_dir, "SimIDE.app")
                if os.path.abspath(dest_app) == os.path.abspath(app_bundle_dir):
                    continue
                if not _sync_app_bundle(app_bundle_dir, dest_app):
                    continue  # P168: unchanged — leave it alone (no Drive conflict copies)
                subprocess.run(["xattr", "-dr", "com.apple.quarantine", dest_app], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                _register_macos_app_bundle(dest_app)  # P129: LaunchServices learns the .sim document type
                print(f"  [macOS SimIDE.app] Updated permanent Quarantine-Free App Bundle -> {dest_app}")
            except Exception:
                pass

        print(f"  [macOS SimIDE.app] Launching SimIDE.app -> {target_url} ({window_title})")
        proc = subprocess.Popen([bin_file, target_url, window_title, png_dst])
        proc.wait()
        return True
    except Exception:
        return False


def _register_macos_app_bundle(app_path: str) -> None:
    lsreg = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
    try:
        if os.path.exists(lsreg):
            subprocess.run([lsreg, "-f", app_path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
    except Exception:
        pass


# ---------------------------------------------------------------------------
# PROJ-FILE-1 (P129): .sim project files — open request queue + Windows file association
# ---------------------------------------------------------------------------
SIMIDE_PROJECT_EXT = ".sim"
SIMIDE_PROGID = "SimIDE.Project"


def _simide_user_config_dir() -> str:
    override = os.environ.get("SIMIDE_USER_CONFIG_DIR")
    return os.path.abspath(override) if override else os.path.join(os.path.expanduser("~"), ".simide")


def queue_open_project_request(project_file: str) -> bool:
    """Queue a .sim file for the running (or next) SimIDE window; the page takes it via /sim/project/open_request."""
    ap = os.path.abspath(project_file or "")
    if not ap.lower().endswith(SIMIDE_PROJECT_EXT) or not os.path.isfile(ap):
        return False
    cfg = _simide_user_config_dir()
    os.makedirs(cfg, exist_ok=True)
    tmp = os.path.join(cfg, "open_request.json.tmp")
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump({"path": ap}, fh)
    os.replace(tmp, os.path.join(cfg, "open_request.json"))
    return True


def _bridge_is_running(port: int) -> bool:
    try:
        import urllib.request
        with urllib.request.urlopen(f"http://127.0.0.1:{int(port)}/sim/health", timeout=0.6) as r:
            return r.status == 200
    except Exception:
        return False


def windows_file_association_command(python_exe: str = None, script_path: str = None) -> str:
    exe = python_exe or sys.executable
    pyw = os.path.join(os.path.dirname(exe), "pythonw.exe")
    if os.path.isfile(pyw):
        exe = pyw
    script = script_path or os.path.abspath(__file__)
    return f'"{exe}" "{script}" --open-project "%1"'


def register_windows_file_association() -> bool:
    """Per-user (HKCU, no admin) association: double-clicking a .sim file opens it in SimIDE."""
    if platform.system() != "Windows":
        return False
    try:
        import winreg
        cmd = windows_file_association_command()
        icon = os.path.join(ASSETS_DIR, "simide_icon.ico")
        base = r"Software\Classes"
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, base + "\\" + SIMIDE_PROGID + r"\shell\open\command") as k:
                if winreg.QueryValueEx(k, "")[0] == cmd:
                    return True
        except OSError:
            pass
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base + "\\" + SIMIDE_PROJECT_EXT) as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, SIMIDE_PROGID)
            winreg.SetValueEx(k, "Content Type", 0, winreg.REG_SZ, "application/json")
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base + "\\" + SIMIDE_PROGID) as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, "SimIDE Project")
        if os.path.isfile(icon):
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base + "\\" + SIMIDE_PROGID + r"\DefaultIcon") as k:
                winreg.SetValueEx(k, "", 0, winreg.REG_SZ, f'"{icon}",0')
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base + "\\" + SIMIDE_PROGID + r"\shell\open\command") as k:
            winreg.SetValueEx(k, "", 0, winreg.REG_SZ, cmd)
        try:
            import ctypes
            ctypes.windll.shell32.SHChangeNotify(0x08000000, 0, None, None)  # SHCNE_ASSOCCHANGED
        except Exception:
            pass
        print("  [Windows] .sim project files open with SimIDE (per-user file association).")
        return True
    except Exception as err:
        print(f"  [Windows] File association not registered: {err}")
        return False


def launch_chromeless_app_window(target_url: str):
    app_profile_dir = os.path.expanduser("~/.simide_chromeless_app_profile")
    os.makedirs(app_profile_dir, exist_ok=True)
    ico_path = os.path.join(ASSETS_DIR, "simide_icon.ico")
    if platform.system() == "Windows" and os.path.isfile(ico_path):
        apply_windows_taskbar_branding(ico_path, APP_WINDOW_TITLE)
    os.makedirs(app_profile_dir, exist_ok=True)
    candidates = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
        "google-chrome",
        "chromium",
        "chromium-browser",
        "msedge",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    ]
    for bin_name in candidates:
        exe = bin_name if os.path.isfile(bin_name) else shutil.which(bin_name)
        if exe:
            try:
                print(f"  [Desktop App Mode] Opening standalone chromeless window -> {target_url}")
                proc = subprocess.Popen([
                    exe,
                    f"--app={target_url}",
                    f"--user-data-dir={app_profile_dir}",
                    "--window-size=1480,920",
                    "--no-first-run",
                    "--no-default-browser-check",
                ])
                proc.wait()
                return
            except Exception:
                pass


def main():
    parser = argparse.ArgumentParser(description="SimIDE - Microcontroller Studio Desktop Launcher")
    parser.add_argument("--self-test", action="store_true", help="Run dependency check, icon & localhost server check, and exit")
    parser.add_argument("--no-auto-install", action="store_true", help="Skip automatic pip installation")
    parser.add_argument("--port", type=int, default=5055, help="Local HIL bridge port (default: 5055)")
    parser.add_argument("--open-project", default="", help="Open this SimIDE project file (.sim) — used by the file association")
    args = parser.parse_args()

    # P129: a .sim file opened from Explorer/Finder. If SimIDE is already running, hand it over and exit.
    if args.open_project:
        queued = queue_open_project_request(args.open_project)
        if queued and _bridge_is_running(args.port):
            print(f"  [SimIDE] Project file handed to the running SimIDE: {args.open_project}")
            return
    if platform.system() == "Windows":
        register_windows_file_association()

    # 1. Ensure official SimIDE icons (.png, .ico for Windows, .icns for macOS) exist on disk
    icons = ensure_brand_icons_exist()

    # 2. simide_studio.html is a release artifact (rebuilt by build_simide_bundle.py) and is never deleted here.

    # 3. Check & auto-install required Python packages
    dep_report = ensure_python_dependencies(auto_install=not args.no_auto_install)

    # 4. Always start the localhost server on http://localhost:5055!
    bridge_ok = start_bridge_in_background(port=args.port)
    target_url = f"http://localhost:{args.port}"
    window_title = APP_WINDOW_TITLE

    if args.self_test:
        api = SimIdeDesktopApi(BASE_DIR)
        print("  [Self-Test] Icons Verified:", json.dumps({k: os.path.isfile(v) for k, v in icons.items()}))
        print("  [Self-Test] Localhost Bridge Alive:", bridge_ok, f"({target_url})")
        print("  [Self-Test] Runtime Info:", json.dumps(api.get_runtime_info()))
        assert bridge_ok, f"Localhost server failed to start on {target_url}"
        print("  [Self-Test] PASSED 100%.")
        return

    # 5. On macOS: Prefer launching through the native `SimIDE.app` bundle first so that
    #    macOS WindowServer & Dock natively display 'SimIDE' (never 'python3' or 'python3.12')
    #    with the Official SimIDE Logo Icon!
    if platform.system() == "Darwin":
        if build_and_launch_macos_simide_app_bundle(target_url, window_title, icons):
            return
        # If clang isn't available on macOS, apply in-process PyObjC branding before PyWebView starts
        apply_macos_inprocess_branding(icons["png"], icons["icns"], APP_SHORT_NAME)

    # 6. On Windows (or macOS/Linux PyWebView): Apply Windows Taskbar Icon + AppUserModelID and start PyWebView
    if platform.system() == "Windows":
        apply_windows_taskbar_branding(icons["ico"], window_title)

    if dep_report.get("webview", {}).get("available"):
        try:
            import webview
            if not getattr(webview, "__is_offline_shim__", False):
                api = SimIdeDesktopApi(BASE_DIR)
                print(f"  [PyWebView] Opening '{window_title}' -> {target_url}")
                # Keep native OS frame (frameless=False) on Windows so WM_NCCALCSIZE + HTMAXBUTTON preserves
                # native Win11 Rounded Corners, Drop Shadow, Edge Resize, and Snap Layouts; macOS uses AppKit full-size content view.
                webview.create_window(
                    title=window_title,
                    url=target_url,
                    js_api=api,
                    width=1480,
                    height=920,
                    min_size=(1024, 680),
                    text_select=True,
                    frameless=False,
                    easy_drag=False,
                )
                icon_arg = icons["ico"] if platform.system() == "Windows" else icons["png"]
                webview.start(
                    func=lambda: update_macos_menubar_title_after_start(icons["png"], icons["icns"], APP_SHORT_NAME, api_instance=api),
                    debug=False,
                    icon=icon_arg,
                )
                return
        except TypeError:
            # Older pywebview versions may not accept `icon=` keyword in webview.start()
            import webview
            webview.start(
                func=lambda: update_macos_menubar_title_after_start(icons["png"], icons["icns"], APP_SHORT_NAME, api_instance=api),
                debug=False,
            )
            return
        except Exception as err:
            print(f"  [PyWebView Notice] {err}")
            # Request 61: never fall back silently — keep the full reason, then try the desktop window once more in a
            # fresh process (WebView2 / .NET start-up can fail transiently) before using the browser window.
            try:
                import tempfile
                with open(os.path.join(tempfile.gettempdir(), "simide_desktop.log"), "a", encoding="utf-8") as fh:
                    fh.write(time.strftime("%Y-%m-%d %H:%M:%S ") + "desktop window failed:\n" + traceback.format_exc() + "\n")
            except Exception:
                pass
            if not os.environ.get("SIMIDE_WEBVIEW_RETRY"):
                print("  [PyWebView] Retrying the desktop window once in a fresh process...")
                env = dict(os.environ, SIMIDE_WEBVIEW_RETRY="1")
                rc = subprocess.call([sys.executable, os.path.abspath(__file__)] + sys.argv[1:], env=env)
                if rc == 0:
                    return
            print("  [PyWebView] Desktop window unavailable (see %TEMP%\\simide_desktop.log) - opening the browser window instead.")

    # 7. Final Fallback: Dedicated Chromeless App Window (--app=http://localhost:5055)
    launch_chromeless_app_window(target_url)


if __name__ == "__main__":
    main()
