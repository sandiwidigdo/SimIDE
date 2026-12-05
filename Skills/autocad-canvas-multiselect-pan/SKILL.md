---
name: autocad-canvas-multiselect-pan
description: Implement AutoCAD-style canvas multi-selection (configurable modifier click — Cmd/Ctrl by default, Shift+click switches to Select mode — left-to-right Window vs right-to-left Crossing marquee), decoupled popover closing, dedicated Select vs Pan toolbar modes, configurable selection shortcuts, atomic group transforms (drag, in-place vs group-center 90-degree rotation, delete, duplicate, lock, mode-scoped move-to-page), and view-toggle selection follow. Use when building interactive CAD/ECAD/node-graph canvases with multi-select, marquee selection, pan/select mode switching, or group rotation.
---
# AutoCAD-Style Canvas Multi-Selection, Pan Modes, and Group Actions

Build predictable, conflict-free CAD/ECAD canvas selection supporting Window/Crossing marquees, dedicated Select/Pan modes, configurable shortcuts, atomic group edits, and view-mode selection tracking.

## When to Use

- Upgrading a single-select SVG/HTML canvas editor to AutoCAD-style multi-selection with Window (blue) and Crossing (green dashed) selection rectangles.
- Resolving conflicts between left-drag canvas panning and left-drag marquee selection.
- Supporting group operations (drag, rotate in-place or around group center, duplicate, delete, lock, move to page) as single undoable transactions.
- Preserving selected objects and auto-centering the viewport when toggling between synchronized views (such as physical Wiring and IEC Schematic pages).

## Steps

### 1. Decouple Selection Lifecycle from Popover Visibility

- Store selection as a set/array `selectedPartIds` plus a primary `selectedPartId`.
- Make the popover close button (`x`) hide the popover **only** without clearing selection.
- End selection exclusively on `Escape` or clicking empty canvas space.
- Include the selection set in the canvas render-cache signature so highlight states never go stale, and drive visual highlights through a shared `isPartSelected(id)` helper.

### 2. Implement Window vs Crossing Marquee and Select/Pan Modes

1. Add explicit **Select** (cursor icon) and **Pan** (hand icon) mode buttons to the menubar/toolbar (right after Undo/Redo so Undo/Redo stay paired), highlighting the active mode with `aria-pressed="true"`.
2. Separate left-drag behavior cleanly by mode:
   - **Pan mode (default):** left-drag on empty canvas pans the viewport.
   - **Select mode:** cursor switches to `crosshair`; left-drag on empty canvas draws the selection rectangle (middle-button drag still pans). Pressing `Escape` exits Select mode back to Pan.
3. Implement AutoCAD marquee geometry:
   - **Left-to-right drag (Window, solid blue):** selects only objects fully contained inside the rectangle.
   - **Right-to-left drag (Crossing, dashed green):** selects any object touched or intersected by the rectangle.
   - Holding the add/remove modifier during marquee drag adds to the existing selection.
4. After completing a marquee selection with one or more objects, automatically open the group popover anchored to the primary selected object (showing a `"N devices selected"` banner) so mouse users can immediately run group actions.

### 3. Support Configurable Shortcuts and Group Transforms

1. Expose user-level **Settings > User > Shortcuts & selection** (persisted in `localStorage`) with:
   - Add/remove selection modifier (`Cmd/Ctrl` default; `Shift`/`Alt` selectable).
   - Quick switch to Select mode (`Shift + canvas click` default; `Alt`/`None` selectable).
   - Optional single-key toggle for Select mode.
   - Conflict guard rejecting the same modifier assigned to two different actions, plus **Restore defaults**.
2. Execute all group actions as **one atomic undo step** and **one status message**:
   - Clicking an already-selected member preserves the group selection; dragging any member moves all selected objects together.
   - Support group **Duplicate**, **Delete**, **Lock**, and mode-scoped **Move to page** (visible only in Schematic Pages view).
   - Provide a **Rotate a multi-selection** setting with two modes:
     - **Each device in place (default):** rotates every selected object 90 degrees around its own center.
     - **Whole group around its centre:** computes the selection centre `(cx, cy)` (mean of the selected objects' centres) and rotates each object's centre 90 degrees clockwise around it along with its orientation.
3. Compute group transforms from **model coordinates** (mode-scoped position + drawn width/height), never from `getBoundingClientRect()` right after a render: the DOM may not be re-rendered yet, which makes results and tests flaky. Assert against the model in runtime tests as well.

### 4. Follow Selected Objects Across Synchronized Views

- When toggling between views (e.g., Wiring <-> Schematic Pages):
  1. Before rendering the target view, switch the active schematic page to the selected device's page (`getPartSchemPageId`) without triggering an extra intermediate render.
  2. Keep the device selected with cross-probe highlight active.
  3. Center the viewport on the selected device's DOM element (`centerOnPartDom`) in both views.

## Verification

- Test marquee selection and pan conflict using **real pointer/mouse events** (`mousedown` -> `mousemove` -> `mouseup`) in a headless browser while the Canvas tab is visible (so viewport width/height > 0), verifying canvas scroll/pan stays fixed in Select mode and pans in Pan mode.
- Verify closing the popover (`x`) keeps objects selected, marquee selection opens the group popover, `Escape` returns to Pan mode, and both rotation modes revert in a single Undo step.

## Gotchas

- Never test drag/marquee interactions solely by calling internal selection functions; direct function calls bypass DOM event listeners and miss conflicts with canvas pan handlers.
- Ensure the Canvas tab is active before running viewport-coordinate or centering tests in headless QA, because hidden tabs report `0 x 0` bounding rects.
- Keep Undo and Redo buttons directly adjacent when inserting Select/Pan controls into a menubar.
