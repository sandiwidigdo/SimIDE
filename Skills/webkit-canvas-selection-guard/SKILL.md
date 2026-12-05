---
name: webkit-canvas-selection-guard
description: Fix accidental whole-canvas text and SVG select-all highlighting in WebKit, macOS WKWebView, and Safari CAD/node/diagram editors without breaking text selection inside popovers, search inputs, or form fields. Use whenever dragging or double-clicking on an HTML/SVG canvas triggers blue select-all highlights in macOS WebView/Safari, or when hardening interactive canvas viewports against native browser text selection and ghost image dragging.
---
# WebKit & WKWebView Canvas Selection Guard

Eliminate accidental whole-drawing "Select All" highlights and ghost element drags on interactive HTML/SVG canvases in WebKit (`WKWebView` / Safari) while keeping text selection fully functional inside form inputs, search boxes, and popovers.

## When to Use

- Dragging a component, wire, label, or canvas viewport in macOS `WKWebView` or Safari highlights the entire drawing in blue and stays stuck until re-render.
- Standard Tailwind `select-none` (`user-select: none`) alone does not stop selection in WebKit because `-webkit-user-select: none` is missing from an offline stylesheet.
- Native browser image/SVG drag ghosts interfere with custom pointer-based canvas dragging.

## Core Architecture

Combine two complementary layers so neither CSS nor JS alone can be bypassed:

1. **WebKit-Prefixed CSS Layer:** Apply `-webkit-user-select: none`, `user-select: none`, `-webkit-user-drag: none`, and `-webkit-touch-callout: none` across the canvas viewport subtree, with an explicit opt-in (`-webkit-user-select: text; user-select: text`) for interactive form fields inside the viewport.
2. **Capture-Phase JS Guard Layer:** Block `selectstart` inside the canvas for non-field targets, clear any stray `window.getSelection()` range when a drag begins or `Esc` is pressed, and suppress native HTML5 `dragstart` on canvas images/SVGs.

## Steps

### 1. Add WebKit-Prefixed CSS Rules to the Stylesheet

Add explicit `-webkit-` rules (critical for offline Tailwind builds where `.select-none` may omit vendor prefixes):

```css
.select-none { -webkit-user-select: none; user-select: none; }

#canvasViewport, #canvasViewport * {
  -webkit-user-select: none;
  user-select: none;
  -webkit-user-drag: none;
  -webkit-touch-callout: none;
}

#canvasViewport input,
#canvasViewport textarea,
#canvasViewport select,
#canvasViewport [contenteditable="true"] {
  -webkit-user-select: text;
  user-select: text;
}
```

### 2. Install the Capture-Phase JS Selection Guard

Attach lightweight document listeners scoped strictly to the canvas container:

```javascript
(function () {
  var isField = function (t) {
    return !!(t && t.closest && t.closest("input, textarea, select, [contenteditable='true']"));
  };
  var inCanvas = function (t) {
    var vp = document.getElementById("canvasViewport");
    return !!(vp && t && vp.contains(t));
  };
  var clearCanvasSelection = function () {
    try {
      var sel = window.getSelection && window.getSelection();
      if (sel && sel.rangeCount && !isField(document.activeElement)) sel.removeAllRanges();
    } catch (e) {}
  };

  window.clearCanvasSelection = clearCanvasSelection;
  document.addEventListener("selectstart", function (e) {
    if (inCanvas(e.target) && !isField(e.target)) e.preventDefault();
  }, true);
  document.addEventListener("dragstart", function (e) {
    if (inCanvas(e.target) && !isField(e.target)) e.preventDefault();
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") clearCanvasSelection();
  }, true);
})();
```

3. Call `window.clearCanvasSelection()` at the start of any part, wire, label, or pan drag handler so any stray selection created before the drag is cleared immediately.

## Verification

1. **Static CSS check:** Verify the stylesheet includes `-webkit-user-select: none` on both `.select-none` and `#canvasViewport, #canvasViewport *`, plus `-webkit-user-select: text` on form controls.
2. **Interactive WebKit/Chromium check:** Drag a part rapidly, double-click empty canvas space, and press `Shift+Click`; assert `window.getSelection().toString() === ""`.
3. **Form usability check:** Click inside a popover text input or search bar inside the viewport and confirm normal mouse text selection, copy, and paste still work.

## Gotchas

- **Omitting `-webkit-user-select` in offline CSS:** WebKit/WKWebView often ignores unprefixed `user-select: none` on nested SVG/HTML nodes; always ship the `-webkit-` prefix alongside the standard property.
- **Blocking selection globally on `document`:** Never prevent `selectstart` outside the canvas or inside `input`/`textarea`/`[contenteditable='true']`, or users cannot highlight text in property popovers or search fields.
- **Forgetting `dragstart`:** Even with `user-select: none`, dragging an `<img>` or `<svg>` without `e.preventDefault()` on `dragstart` can trigger WebKit's native translucent ghost drag preview.
