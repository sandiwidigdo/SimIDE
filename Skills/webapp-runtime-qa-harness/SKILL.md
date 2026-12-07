---
name: webapp-runtime-qa-harness
description: Build deterministic in-browser runtime QA regression harnesses and headless Chromium verification pipelines for complex single-page or desktop WebView web apps. Use whenever writing structured runtime test suites (R1..Rn), DOM/SVG/canvas assertion helpers, duplicate-ID and console-error gates, bridge-proxied Selenium/Playwright headless checks, or visual screenshot regression verification.
---
# WebApp Runtime QA Harness

Build a fast, deterministic in-browser regression test suite (`R1..Rn`) paired with a headless Chromium runner that verifies live DOM, SVG/canvas state, backend bridge endpoints, and zero severe console errors on every release.

## When to Use

- Adding regression coverage to a browser CAD/IDE/dashboard app where unit tests alone cannot catch DOM, SVG layout, CSS visibility, or event-wiring regressions.
- Running automated headless Chromium verification in CI or sandboxed environments against a local HTTP bridge.
- Catching duplicate DOM IDs, broken modal/popover triggers, missing offline CSS classes, or uncaught runtime console errors before shipping.

## Core Architecture

1. **In-Browser Suite Runner (`qa/*_runtime_suites.js`):** Register named async suites (`suite("R30.7", "description", async () => ...)`) that return `true` on pass or a concise failure string listing every detected problem (`problems.join("; ")`).
2. **State Isolation & Cleanup:** Each suite snapshots or resets any temporary DOM/app state it mutates (such as simulated OS metrics, dirty flags, open modals, or test components) before returning, so suites never leak side effects into downstream checks.
3. **Headless Chromium Driver:** Launch headless Chrome/Chromium via Selenium or Playwright with `--headless=new`, `--no-sandbox`, `--disable-dev-shm-usage`, `--no-proxy-server` (for loopback testing in proxied sandboxes), and browser console log capture enabled (`goog:loggingPrefs`).
4. **Zero-Error Gate + Visual Inspection:** Fail the run on any failed assertion OR any `SEVERE` browser console/page error, and capture full-viewport PNG screenshots for visual layout checks when UI chrome changes.

## Steps

### 1. Structure Deterministic In-Browser Suites

1. Provide small, composable assertion helpers inside the harness:
   - `dupIds()`: scan `[id]` elements across `document` and fail if any ID appears more than once.
   - `waitFor(predicateFn, timeoutMs)`: poll cleanly for async UI transitions (modal open, async fetch) instead of brittle long sleeps.
   - `clickByText(selector, text)`: locate and click buttons reliably by visible label or `data-*` attribute.
   - `errorsSince(marker)`: track uncaught `window.onerror` and `unhandledrejection` events during each suite.
2. Group suites by subsystem (`R1..Rn`) and collect exact counts (`PASS`, `FAIL`, `WARN`, `SKIP`).
3. Always clean up mutated DOM/state in a `finally` block (re-hiding simulated controls, resetting dirty flags, closing popovers) so tests remain order-independent.

### 2. Wire Headless Chromium Verification Against Local Bridge

1. Start the local backend bridge on a dedicated loopback port with a test token, or serve the standalone bundle on `127.0.0.2` (with `--no-proxy-server`) when sandbox proxies intercept `127.0.0.1`.
2. Wait for `/health` to return HTTP 200 before launching the browser.
3. Load the target page at a consistent desktop viewport (e.g., `1440x900`), wait for initialization, execute the suite assertions via `execute_script` / `page.evaluate`, and collect browser `SEVERE` logs.
4. Find the browser without a person: Chrome/Edge/Chromium on PATH, then a Playwright Chromium (`$PLAYWRIGHT_BROWSERS_PATH`, `/opt/pw-browsers`, `~/.cache/ms-playwright`), then an env override. On Linux add `--disable-dev-shm-usage`, and `--no-sandbox` only when running as root (containers). When `CI` is set and no browser exists, fail the browser step at once instead of opening a desktop browser and timing out.
5. Run the same full gate in CI as its own job (headless, longer timeout, upload the JSON report as an artifact) so runtime suites guard every pull request, not only the developer's machine.
6. Capture a verification screenshot (`save_screenshot`) whenever layout, header chrome, or canvas rendering changed, and inspect it visually to catch CSS issues (like missing `.sr-only` or clipped labels) that DOM existence checks miss.

### 3. Add Targeted Regression Tests for Every Fix

1. Whenever fixing a bug or adding a feature, append a dedicated suite (`Rxx.y`) testing both the happy path and the exact failure mode (e.g., verifying `saveCount === 1` so no duplicate floating button is injected, or verifying `dirty` dot visibility after `markDirty(true)`).
2. Never delete or weaken older suites; keep the cumulative pass count monotonic.

### 4. Keep Timing Out of the Pass/Fail Gate

1. Absolute timing budgets (e.g. "tick < 16 ms") fail on slow or busy machines and shared CI runners. In the main gate report them as `WARN` with the measured numbers.
2. Measure a fixed pure-JS calibration workload in the same browser next to the timed operation and record the ratio `operation / calibration` — it is comparable between machines.
3. Run a separate performance check (several rounds, median of medians) that fails when the ratio exceeds a stored baseline × tolerance; write the baseline only on an explicit `--update`. Keep deterministic budgets (bundle size) in the main gate.
4. Prove the check works with a negative control (a deliberately strict baseline must fail).

### 5. Make Scoped Runs Self-Contained and Write Status Text From Results

1. A scoped run (`--only=Rxx`) skips earlier suites that leave the app in a state later suites rely on (e.g. the canvas tab open; a hidden tab measures 0 px). Give the harness a prelude that restores that state before the first selected suite.
2. Report a failing suite's stack on one line (`stack.replace(/\n\s*/g, " | ")`) — CLI logs often keep only the first line.
3. Never retype QA counts into status documents. Let the runner write them (`--write-banners`) after a full run whose only failures are the banner-consistency checks, then re-run just those checks.

## Verification

1. Run `node --check` on the QA suite script before executing.
2. Run the headless Chromium harness against the freshly built bundle (not just the modular HTML) and confirm:
   - Every suite reports `PASS` (`0 FAIL`, `0 WARN`).
   - `dupIds()` returns empty.
   - Zero `SEVERE` JS/page errors appear in browser console logs.
3. Inspect the saved screenshot when UI changes are involved to confirm crisp rendering.

## Gotchas

- **Loopback blocked by sandbox proxy:** In restricted VMs, Chromium may route `127.0.0.1` through an HTTP proxy and render a blank page (`title: "127.0.0.1"`). Always pass `--no-proxy-server` and bind test servers to `127.0.0.2` (or use a lightweight local proxy injecting auth headers).
- **Testing only DOM presence without computed visibility:** An element can exist in the DOM while visually broken (e.g., missing `.sr-only` class in offline CSS causing screen-reader text to overflow a button). Combine `getComputedStyle` / `getBoundingClientRect` assertions with visual screenshot checks.
- **Flaky "conflict" on save under load:** two saves of the same document in flight (auto-save after undo + a manual save) send the same base revision, so the second is refused. Serialize saves per document with a promise chain and add a suite that fires two saves with `Promise.all` and expects rev + 2 and no conflict dialog.
- **Forgetting to pass explicit boolean arguments to state mutators:** Verify function signatures (such as `markDirty(true)` vs `markDirty()`) so test helpers actually trigger the intended state transition.

## Leave no browser data behind (verified, SimIDE P169)
- Never fall back silently to the system default browser for automated runs: WebKit/Safari stores website data per origin (host + port), so a random-port local server leaves one `127.0.0.1:<port>` folder per run, inside a TCC-protected container that scripts cannot clean. Fail with an install hint instead; allow the default browser only by explicit opt-in.
- Use a fresh temp profile for headless Chromium and delete it after the run; also delete on SIGINT/SIGTERM/SIGHUP, and purge leftovers of killed runs (temp dirs matching your prefix, older than ~1 h) at the next start.

## Cross-platform (Windows) gate — lessons
- Add `.gitattributes` (`* text=auto eol=lf`, CRLF only for .bat/.cmd, binaries marked) before comparing hashes or formatter output on Windows checkouts.
- Any path written into a baseline, report or key must be POSIX: `path.relative(...).split(path.sep).join("/")` (JS), `.replace(os.sep, "/")` (Python).
- Host C++ shims: wrap `localtime_r`/`gmtime_r`/`timegm`/`tm_gmtoff`/sockets in one portability header (`localtime_s`, `_mkgmtime`, winsock2 + `ws2_32`). On Windows prefer MinGW g++ over clang++ (clang pairs with the MSVC STL) and fall through to the next compiler on a compile error.
- Keep the Windows job `workflow_dispatch`-only when runner minutes matter; run it on request.
