---
name: native-os-titlebar-webview
description: Build and debug OS-native integrated title bars (transparent full-size content view, live traffic-light geometry, native drag/zoom, and Windows 10/11 C# NativeWindow DWM/Snap Layouts) for desktop WebView apps using Objective-C WKWebView (macOS), PyWebView, or Win32/WebView2 (Windows). Use whenever merging a web menu bar or Row 1 header into the OS title bar, aligning controls with macOS traffic lights, fixing window dragging in WKWebView or PyWebView, handling macOS Full Screen spacer collapse, fixing Windows PyWebView WndProc deadlocks or WinForms restore-size drift, or implementing Windows native caption buttons with Segoe Fluent Icons / Segoe MDL2 Assets and Windows 11 Snap Layouts.
---
# Native OS Titlebar for WebView Apps

Integrate a web-rendered top menu bar (Row 1) seamlessly with native OS window controls on both macOS (Objective-C `WKWebView` / AppKit) and Windows (C# `NativeWindow` + Win32 `WM_NCCALCSIZE` / DWM / WebView2), adapting dynamically to the current OS version, DPI, maximize, and fullscreen state instead of hardcoding static chrome.

## When to Use

- Merging a desktop WebView app's top menu bar or Quick Access Toolbar into the same row as macOS traffic lights or Windows Minimize/Maximize/Close buttons.
- Fixing transparent title bar or window-drag issues where CSS classes like `pywebview-drag-region` do not work because macOS launches a compiled Objective-C `WKWebView` `.app` bundle instead of PyWebView.
- Making macOS traffic-light spacing adapt automatically to OS versions and collapse cleanly in macOS Full Screen.
- Replacing crude `frameless=True` Windows windows with a deadlock-free C# `NativeWindow` + Win32/DWM non-client frame that preserves Windows 11 rounded corners, drop shadows, edge resizing, Aero Snap, Snap Layouts, and native system icon fonts.

## Architecture Overview

Split responsibilities cleanly between the native host shell and the web UI:

- **Native Host Shell (macOS Objective-C AppKit or Windows C# `NativeWindow` + Win32/DWM):** Owns window frame styling, live geometry/DPI measurement, fullscreen/maximize state notifications, and native window drag/zoom/snap execution.
- **Web Frontend (Row 1 Title/Menu Bar):** Renders a reserved left spacer (macOS) or right OS-font caption cluster (Windows), applies pushed live metrics via a single JS entry point, and forwards non-interactive Row 1 pointer events to the native host.

## Steps

### 1. Audit Which Native Shell Actually Launches on Each OS

Before editing title bar code, verify the real entry point in `main()` for each platform:

- On macOS, check whether the launcher builds and runs a native Objective-C `NSApplication`/`WKWebView` `.app` bundle or starts `pywebview`. Changes made only to `pywebview` callbacks will never execute if `main()` spawns a compiled Objective-C app.
- On Windows, wait for `webview.windows[0].events.shown.wait(15)` and poll `window.native.Handle` (falling back to `FindWindowW`) before hooking the Win32 `HWND`, because `webview.start(func=...)` runs before the window handle is shown.

### 2. Implement macOS Native Title Bar (Objective-C AppKit + WKWebView)

Configure the `NSWindow` and `WKWebView` inside the Objective-C `AppDelegate`:

1. Conform `AppDelegate` to `WKScriptMessageHandler`.
2. Add `NSWindowStyleMaskFullSizeContentView` to the window `styleMask` so `WKWebView` extends underneath the title bar:

```objc
NSUInteger style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                   NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable |
                   NSWindowStyleMaskFullSizeContentView;
[self.window setTitle:self.windowTitle]; // kept for Mission Control & Window menu
[self.window setTitlebarAppearsTransparent:YES];
[self.window setTitleVisibility:NSWindowTitleHidden];
[self.window setBackgroundColor:[NSColor colorWithCalibratedRed:0.008 green:0.024 blue:0.090 alpha:1.0]];
```

3. Register a script message handler on `WKWebViewConfiguration` before creating `WKWebView`:

```objc
[config.userContentController addScriptMessageHandler:self name:@"appWindow"];
```

4. Measure live AppKit traffic-light geometry and fullscreen state, then push them to JS:

```objc
- (void)pushTitlebarMetrics {
    if (!self.window || !self.webView) return;
    NSButton *zoomBtn = [self.window standardWindowButton:NSWindowZoomButton];
    NSRect zf = zoomBtn ? [zoomBtn frame] : NSMakeRect(54, 0, 14, 14);
    int trafficW = (int)lround(NSMaxX(zf) + 12.0);
    int titleH = (int)lround(NSHeight([self.window frame]) - NSHeight([self.window contentLayoutRect]));
    BOOL fullscreen = ([self.window styleMask] & NSWindowStyleMaskFullScreen) != 0;
    NSString *js = [NSString stringWithFormat:
        @"window.appNativeTitlebar && window.appNativeTitlebar({traffic_lights_width_px:%d,titlebar_height_px:%d,fullscreen:%@,adaptive_source:'appkit_native_app'})",
        trafficW, MAX(32, titleH), fullscreen ? @"true" : @"false"];
    [self.webView evaluateJavaScript:js completionHandler:nil];
}
```

5. Trigger `pushTitlebarMetrics` in `webView:didFinishNavigation:` (plus a `0.8s` `dispatch_after` re-push for late header initialization) and subscribe to `NSWindowDidEnterFullScreenNotification`, `NSWindowDidExitFullScreenNotification`, and `NSWindowDidResizeNotification`.

6. Handle drag, double-click zoom, minimize, and close messages natively in `userContentController:didReceiveScriptMessage:`:

```objc
- (void)userContentController:(WKUserContentController *)ucc didReceiveScriptMessage:(WKScriptMessage *)message {
    if (![message.name isEqualToString:@"appWindow"] || ![message.body isKindOfClass:[NSDictionary class]]) return;
    NSString *cmd = [(NSDictionary *)message.body objectForKey:@"cmd"];
    if ([cmd isEqualToString:@"drag"]) {
        NSEvent *ev = [NSApp currentEvent];
        if (ev && ([ev type] == NSEventTypeLeftMouseDown || [ev type] == NSEventTypeLeftMouseDragged)) {
            [self.window performWindowDragWithEvent:ev];
        }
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
```

### 3. Implement Windows Native Title Bar (C# NativeWindow + Win32 / DWM + Snap Layouts)

Avoid `frameless=True` (`WS_POPUP`) because it strips native drop shadows, rounded corners, edge resize, Aero Snap, and Windows 11 Snap Layouts. Also NEVER subclass `GWLP_WNDPROC` with a Python `ctypes` callback on PyWebView/WinForms: running Python inside the WinForms UI thread's `WndProc` deadlocks against the GIL / `form.Invoke` and freezes the window ("Not Responding"). Instead:

1. Create the window with `frameless=False`.
2. Wait for `webview.windows[0].events.shown.wait(15)` and poll for `hwnd` (`window.native.Handle` or `FindWindowW`).
3. Apply DWM attributes via `ctypes.windll.dwmapi`:

   - `DwmSetWindowAttribute(hwnd, 20, &1, 4)` for dark mode (`DWMWA_USE_IMMERSIVE_DARK_MODE`).
   - On Windows 11 (`sys.getwindowsversion().build >= 22000`), `DwmSetWindowAttribute(hwnd, 33, &2, 4)` for rounded corners (`DWMWA_WINDOW_CORNER_PREFERENCE = DWMWCP_ROUND`).
   - `DwmExtendFrameIntoClientArea(hwnd, MARGINS(0, 0, 1, 0))` to preserve native shadows and borders.

4. Query live DPI and system metrics with `GetDpiForWindow(hwnd)` and `GetSystemMetricsForDpi(SM_CYCAPTION=4, dpi)` / `GetSystemMetricsForDpi(SM_CXSIZE=30, dpi)`.
5. Compile a small C# `NativeWindow` subclass in memory using `.NET Framework`'s `Microsoft.CSharp.CSharpCodeProvider` via `pythonnet` (`import clr`, already loaded by PyWebView) and attach it on the WinForms UI thread with `form.Invoke(Action(_attach))`. Keep a module-level reference to the hook instance keyed by `hwnd`:

   - **`WM_NCCALCSIZE` (`0x83`, `WParam != 0`):** Read `int top = Marshal.ReadInt32(m.LParam, 4);` BEFORE `base.WndProc(ref m);` so Windows keeps its native left/right/bottom resize frame and shadow while removing only the top caption. If `IsZoomed(Handle)`, add `GetSystemMetricsForDpi(33, dpi) + GetSystemMetricsForDpi(92, dpi)` (`SM_CYFRAME + SM_CXPADDEDBORDER`) to `top`, write `top` back to offset `4`, and return `0`.
   - **`WM_NCHITTEST` (`0x84`):** When not zoomed, return corner/edge resize hit-codes (`10`..`17`) within `max(5, round(6 * scale))` px of edges. Over the Maximize button rect (accounting for maximized inset: `rx >= w - 2*bw - (zoomed ? 8 : 0) && rx < w - bw - (zoomed ? 8 : 0)` and `0 <= ry <= ch`), return `HTMAXBUTTON` (`9`) so Windows 11 Snap Layouts pops up natively on hover. Return `HTCLIENT` (`1`) for everything else so Row 1 controls and drag stay responsive.
   - **`WM_NCLBUTTONDOWN` (`0xA1`) with `HTMAXBUTTON`:** Post `WM_SYSCOMMAND` (`0x112`) with `SC_RESTORE` (`0xF120`) if zoomed else `SC_MAXIMIZE` (`0xF030`), and swallow `WM_NCLBUTTONUP` (`0xA2`) for `HTMAXBUTTON`.
   - **`WM_WINDOWPOSCHANGED` (`0x47`) restore-size fix:** WinForms adds the removed caption height back to its restored height on unmaximize. Cache `lastNormal` via `GetWindowRect` whenever not zoomed and not iconic; when transitioning from `wasZoomed` to normal, call `SetWindowPos` with `lastNormal` (`SWP_NOZORDER | SWP_NOACTIVATE`) guarded by a `fixing` flag.

6. Call `SetWindowPos(hwnd, 0, 0, 0, 0, 0, SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE)` to apply the frame change.
7. Run a lightweight background daemon thread polling `IsZoomed(hwnd)` every `0.4s` and pushing `window.appSetWindowMaximized(bool)` via `evaluate_js` so the Maximize/Restore glyph stays in sync with Snap Layouts and `Win+Up` without invoking Python from `WndProc`.
8. Implement all JS-API window commands on Windows using thread-safe `user32.PostMessageW` (never call WinForms `win.restore()`/`win.minimize()` directly from PyWebView's API thread):

   - Minimize: `PostMessageW(hwnd, 0x0112, 0xF020, 0)` (`SC_MINIMIZE`).
   - Maximize/Restore: `PostMessageW(hwnd, 0x0112, 0xF120 if IsZoomed else 0xF030, 0)`.
   - Close: `PostMessageW(hwnd, 0x0010, 0, 0)` (`WM_CLOSE`).
   - Start native drag (keeps Aero Snap & Shake working): `ReleaseCapture()` then `PostMessageW(hwnd, 0x0112, 0xF012, 0)` (`SC_DRAGMOVE`).

9. Choose the native icon font by OS build: `'Segoe Fluent Icons', 'Segoe MDL2 Assets', sans-serif` on Windows 11, or `'Segoe MDL2 Assets', 'Segoe Fluent Icons', sans-serif` on Windows 10.
10. On transient WebView2 / .NET startup failure, log the full traceback to `%TEMP%/app_desktop.log` and retry once in a fresh subprocess (`APP_WEBVIEW_RETRY=1`) before falling back to a chromeless browser window.

### 4. Wire the Web Frontend (Row 1 Adapter + Cross-Platform Drag Surface)

1. Keep the app logo on Row 2 (beside navigation tabs) if Row 1 shares space with macOS traffic lights, so traffic lights never overlap branding.
2. On Row 1, include:

   - A hidden left spacer (`#macTrafficSpacer`) whose width is set dynamically to `metrics.traffic_lights_width_px + "px"`.
   - When `metrics.fullscreen === true` on macOS, hide `#macTrafficSpacer` and its divider so Row 1 reclaims the full width.
   - A hidden right Windows control cluster using native OS font glyphs (`&#xE921;` Minimize, `&#xE922;` Maximize / `&#xE923;` Restore, `&#xE8BB;` Close) sized with `var(--win-btn-w, 46px)`, plus a hidden SVG fallback toggled only if `document.fonts.check(...)` confirms neither Windows icon font is installed.

3. Wire a single capture-phase Row 1 drag/double-click handler for both native shells:

   - On macOS (`macos-wkwebview`): `mousedown` posts `{ cmd: "drag" }` immediately; `e.detail >= 2` posts `{ cmd: "zoom" }`.
   - On Windows (`windows-pywebview`): `e.detail >= 2` calls `api.window_toggle_maximize()`. For single press, record `{ x: e.screenX, y: e.screenY }` and only call `api.window_start_drag()` once `mousemove` moves at least `4px` while left button is held (`e.buttons & 1`), so clicks and double-clicks are never eaten by `SC_DRAGMOVE`.

```javascript
function isDragSurface(target) {
  var row1 = document.getElementById("menuBarRow1");
  if (!row1 || !target || !row1.contains(target)) return false;
  return !(target.closest && target.closest(
    "button, a, input, select, textarea, label, [role='button'], [contenteditable='true'], [data-no-drag]"
  ));
}
```

## Verification

Run these checks before shipping:

1. **Syntax & bundle validation:** Run `python3 -m py_compile` on the desktop launcher and `node --check` on modified JS modules.
2. **Browser DOM simulation:** Call `applyOsTitlebarMetrics` in headless Chromium with mock macOS windowed (`traffic_lights_width_px: 78`, `fullscreen: false`), macOS fullscreen (`fullscreen: true` -> spacer hidden), and Windows 11 (`button_width_px: 46`, `snap_layouts_supported: true`, `setWindowMaximized(true/false)` toggling `\uE923` and `\uE922`). Verify zero JS console errors.
3. **Live OS check:**

   - macOS: Launch the native `.app`, confirm traffic lights sit cleanly inside Row 1, drag empty Row 1 space, double-click Row 1 to zoom/minimize per System Settings, and toggle Full Screen to confirm spacer collapse/restore.
   - Windows 10/11: Confirm zero UI freeze, check `%TEMP%/simide_titlebar.log` shows `C# titlebar hook attached` and `native_ok=True`, hover Maximize for Snap Layouts (Win 11), drag Row 1 (Aero Snap) and edges (resize), double-click Row 1 to maximize/restore without height drift, and confirm glyph sync on `Win+Up`.

## Gotchas

- **Python `ctypes` `WNDPROC` deadlock on Windows:** Never hook `GWLP_WNDPROC` with a Python function on PyWebView/WinForms; it deadlocks the UI thread against the GIL and causes "Not Responding". Always run `WndProc` in a compiled C# `NativeWindow` attached via `form.Invoke`.
- **WinForms restore-height drift:** Removing the caption in `WM_NCCALCSIZE` makes WinForms grow the window height on unmaximize unless `WM_WINDOWPOSCHANGED` restores the cached `lastNormal` rect.
- **Cross-thread PyWebView API crashes on Windows:** Calling `win.restore()` or `win.minimize()` from the JS API thread can fail on WinForms; always use thread-safe `user32.PostMessageW(hwnd, WM_SYSCOMMAND / WM_CLOSE, ...)`.
- **Immediate Windows drag eats double-clicks:** Never trigger `SC_DRAGMOVE` on `mousedown`; wait for a `4px` `mousemove` threshold so double-clicking Row 1 still toggles maximize cleanly.
- **Wrong runtime target on macOS:** If `main()` compiles and runs an Objective-C `WKWebView` binary, `pywebview` APIs and `pywebview-drag-region` CSS classes are never active. Always wire `NSWindowStyleMaskFullSizeContentView` and `WKScriptMessageHandler` directly in the Objective-C shell.
- **Full Screen traffic-light gap on macOS:** Subscribe to `NSWindowDidEnterFullScreenNotification` / `NSWindowDidExitFullScreenNotification` and hide the spacer when `fullscreen` is true.

## Never recreate a generated .app bundle inside a cloud-synced folder (verified, SimIDE P168)
- `rmtree` + `copytree` of `App.app` in a Google Drive folder on every launch leaves Drive conflict copies `App (N).app` (107 in a month). Sync the bundle in place: copy only files whose bytes differ, delete files missing from the source, and skip LaunchServices re-registration when nothing changed.
