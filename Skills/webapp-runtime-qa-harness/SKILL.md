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
4. Capture a verification screenshot (`save_screenshot`) whenever layout, header chrome, or canvas rendering changed, and inspect it visually to catch CSS issues (like missing `.sr-only` or clipped labels) that DOM existence checks miss.

### 3. Add Targeted Regression Tests for Every Fix

1. Whenever fixing a bug or adding a feature, append a dedicated suite (`Rxx.y`) testing both the happy path and the exact failure mode (e.g., verifying `saveCount === 1` so no duplicate floating button is injected, or verifying `dirty` dot visibility after `markDirty(true)`).
2. Never delete or weaken older suites; keep the cumulative pass count monotonic.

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
- **Forgetting to pass explicit boolean arguments to state mutators:** Verify function signatures (such as `markDirty(true)` vs `markDirty()`) so test helpers actually trigger the intended state transition.
