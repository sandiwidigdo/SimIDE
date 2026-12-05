---
name: cursor-centered-canvas-zoom
description: Implement smooth, zero-drift cursor-centered pinch-to-zoom and wheel zoom on scrollable HTML/SVG/CAD canvases (Model Space and Paper Space) using a Sizer + Transform Plane architecture with locked focal-point anchoring. Use whenever building or fixing zoomable schematic editors, CAD viewports, infinite canvases, node editors, or paper-space layout sheets.
---
# Cursor-Centered Canvas Zoom (Benchmark Architecture)

This skill provides the proven, zero-drift cursor-centered pinch-in/out and mouse-wheel zoom architecture benchmarked from `SimIDE Studio`. It guarantees that the world point directly underneath the user's cursor stays locked at the exact same screen pixel during continuous trackpad pinch-zoom (`ctrlKey` wheel / Gesture events) and mouse-wheel zoom.

## Root Cause of Top-Left Zoom Drift (Critical Pitfall)

When implementing `worldX = (viewport.scrollLeft + cursorX) / oldZoom` and `viewport.scrollLeft = worldX * newZoom - cursorX`, the math **strictly requires** the scaled plane (`#schematicPlane`) to have `transform-origin: 0px 0px` (top-left).
- By default, CSS `transform-origin` is `50% 50%` (center).
- If Tailwind CDN is replaced with an offline stylesheet or custom CSS, `.origin-top-left` is often accidentally omitted, causing `transform-origin` to fall back to `50% 50%` and making the focal point drift toward the top-left corner.
- **Rule 1**: Always set BOTH explicit CSS (`transform-origin: 0px 0px !important;`) AND inline JS (`plane.style.transformOrigin = '0px 0px'`) on the scaled plane element.

---

## 1. DOM & CSS Structure (Viewport + Sizer + Scaled Plane)

Use a 3-layer hierarchy inside a scrollable viewport container:
1. **Viewport (`#canvasViewport`)**: `overflow: auto; position: relative;` — handles native scrollbars and receives wheel/gesture events.
2. **Scroll Sizer (`#schematicSizer`)**: Explicitly sized to `(WORLD_W * zoom) px` by `(WORLD_H * zoom) px` so the viewport's scrollable area always matches the scaled world size.
3. **Transform Plane (`#schematicPlane`)**: Fixed at unscaled world dimensions (`WORLD_W` x `WORLD_H`), scaled via `transform: scale(zoom)` with `transform-origin: 0px 0px !important;`.

```html
<!-- Scrollable Viewport -->
<div id="canvasViewport" class="relative overflow-auto select-none" style="cursor: grab;">
  <!-- Sizer: Dynamically resized to (WORLD_W * zoom) x (WORLD_H * zoom) -->
  <div id="schematicSizer" style="width: 3100px; height: 2450px; position: relative;">
    <!-- Plane: Fixed world size, scaled from (0, 0) top-left origin -->
    <div id="schematicPlane" class="origin-top-left"
         style="width: 3100px; height: 2450px; position: absolute; left: 0; top: 0; transform-origin: 0px 0px !important; will-change: transform;">
      <!-- SVG Wire Layer + Interactive Nodes / Paper Sheet go here -->
    </div>
  </div>
</div>
```

### Mandatory CSS Rules

```css
.origin-top-left,
#schematicPlane {
  transform-origin: 0px 0px !important;
}
```

---

## 2. Core Zoom & Focal-Point Locking Implementation

To prevent integer `scrollLeft`/`scrollTop` rounding drift during rapid trackpad pinch gestures (`deltaY` arriving every 8–16ms), cache the initial `pinchAnchor` (`worldX`, `worldY`, `cursorX`, `cursorY`) on the first frame of a pinch/wheel gesture and maintain it for `180ms` after the last wheel tick.

```javascript
const WORLD_W = 3100;
const WORLD_H = 2450;
const MIN_ZOOM = 0.28;
const MAX_ZOOM = 2.60;

let currentZoom = 1.0;
let pinchAnchor = null;
let pinchTimer = null;

/**
 * Applies zoom and optionally locks a world coordinate (worldX, worldY)
 * under the local viewport pixel (cursorX, cursorY).
 */
function applyZoom(newZoom, cursorX, cursorY, worldX, worldY) {
  const vp = document.getElementById('canvasViewport');
  const plane = document.getElementById('schematicPlane');
  const sizer = document.getElementById('schematicSizer');
  if (!vp || !plane) return;

  const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, newZoom));
  currentZoom = clamped;

  // 1. Resize sizer FIRST so scrollLeft/scrollTop clamping uses the new scroll bounds
  if (sizer) {
    sizer.style.width = Math.round(WORLD_W * currentZoom) + 'px';
    sizer.style.height = Math.round(WORLD_H * currentZoom) + 'px';
  }

  // 2. Enforce top-left transform origin and scale the plane
  plane.style.transformOrigin = '0px 0px';
  plane.style.transform = `scale(${currentZoom})`;

  // 3. Reposition scrollbars so (worldX, worldY) stays under (cursorX, cursorY)
  if (cursorX !== undefined && cursorY !== undefined && worldX !== undefined && worldY !== undefined) {
    vp.scrollLeft = Math.max(0, Math.round(worldX * currentZoom - cursorX));
    vp.scrollTop = Math.max(0, Math.round(worldY * currentZoom - cursorY));
  }
}

/**
 * Zooms by a step/target while centering on the current viewport center (for UI buttons).
 */
function zoomAtViewportCenter(targetZoom) {
  const vp = document.getElementById('canvasViewport');
  if (!vp) return;
  const rect = vp.getBoundingClientRect();
  const cx = rect.width / 2;
  const cy = rect.height / 2;
  const wx = (vp.scrollLeft + cx) / currentZoom;
  const wy = (vp.scrollTop + cy) / currentZoom;
  applyZoom(targetZoom, cx, cy, wx, wy);
}
```

---

## 3. Wheel & Trackpad Pinch-to-Zoom Listener (`passive: false`)

Attach a non-passive `wheel` listener and Safari `gesturestart`/`gesturechange` listeners to `#canvasViewport`:
- **Exponential scaling (`Math.exp(-e.deltaY * sensitivity)`)** produces silky-smooth trackpad pinch zooming proportional to finger movement.
- **Locked `pinchAnchor` across gesture frames** eliminates cumulative sub-pixel rounding drift when `scrollLeft` is rounded to integers by the browser.

```javascript
(function initCursorCenteredZoom() {
  const vp = document.getElementById('canvasViewport');
  if (!vp) return;

  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = vp.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    // Normalize deltaY across pixel, line, and page wheel modes
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= 100;

    // Lock focal point on the first frame of a pinch/wheel stream, or if cursor moved > 6px
    if (
      !pinchAnchor ||
      Math.hypot(cursorX - pinchAnchor.cursorX, cursorY - pinchAnchor.cursorY) > 6
    ) {
      pinchAnchor = {
        worldX: (vp.scrollLeft + cursorX) / currentZoom,
        worldY: (vp.scrollTop + cursorY) / currentZoom,
        cursorX,
        cursorY
      };
    }

    clearTimeout(pinchTimer);
    pinchTimer = setTimeout(() => {
      pinchAnchor = null;
    }, 180);

    // Trackpad pinch sets e.ctrlKey = true; use higher sensitivity for pinch vs regular wheel
    const sensitivity = e.ctrlKey ? 0.0085 : 0.0022;
    const factor = Math.exp(-dy * sensitivity);
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, currentZoom * factor));

    applyZoom(
      nextZoom,
      pinchAnchor.cursorX,
      pinchAnchor.cursorY,
      pinchAnchor.worldX,
      pinchAnchor.worldY
    );
  }, { passive: false });

  // Safari WebKit GestureEvent fallback for trackpad pinch
  let gestureStartZoom = 1;
  let gestureAnchor = null;

  vp.addEventListener('gesturestart', (e) => {
    e.preventDefault();
    gestureStartZoom = currentZoom;
    const rect = vp.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    gestureAnchor = {
      worldX: (vp.scrollLeft + cx) / currentZoom,
      worldY: (vp.scrollTop + cy) / currentZoom,
      cx,
      cy
    };
  }, { passive: false });

  vp.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    if (!gestureAnchor) return;
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, gestureStartZoom * e.scale));
    applyZoom(nextZoom, gestureAnchor.cx, gestureAnchor.cy, gestureAnchor.worldX, gestureAnchor.worldY);
  }, { passive: false });

  vp.addEventListener('gestureend', (e) => {
    e.preventDefault();
    gestureAnchor = null;
  }, { passive: false });
})();
```

---

## 4. Paper Space / CAD Sheet Layout Padding Rule (Preventing Top/Left Clipping)

When applying this architecture to a CAD Paper Space sheet (`#layoutPaperSheet`), **never** use `display: flex; align-items: center; justify-content: center;` on the scroll container—flexbox centering clips the top and left edges of the paper when `sheetHeight * zoom > viewport.clientHeight` (`scrollTop = 0` cannot reach above the flex-centered overflow).

Instead:
1. Place `#layoutPaperSheet` inside `#layoutPaperPlane` at a fixed padding offset (`left: 180px; top: 120px;`).
2. Set `WORLD_W = sheetW + 360` and `WORLD_H = sheetH + 240`.
3. Size `#layoutPaperSizer` to `(WORLD_W * paperZoom)` x `(WORLD_H * paperZoom)` and scale `#layoutPaperPlane` with `transform-origin: 0px 0px`.
4. To center the paper initially, set `vp.scrollLeft` and `vp.scrollTop` programmatically after computing the fit zoom.
