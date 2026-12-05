---
name: ecad-orthogonal-wire-router
description: Build and optimize orthogonal ECAD wire routing, conductor styling, route locking, and connectivity-aware component auto-arrange for browser SVG schematic canvases. Use whenever implementing Manhattan/orthogonal wire routing, obstacle avoidance around schematic parts, lane spacing and jump-arcs, IEC/industrial conductor color and stroke rules, per-wire route locking, geometry-hash route caching, or automatic schematic layout arrangement.
---
# ECAD Orthogonal Wire Router

Implement deterministic, cached orthogonal wire routing, industrial conductor styling, per-conductor route locking, and connectivity-aware component auto-arrangement on SVG schematic canvases.

## When to Use

- Building orthogonal (Manhattan) wire routing between component pins with obstacle avoidance and parallel-lane spacing.
- Adding per-conductor route locking so manual bends survive re-layout or auto-arrange passes.
- Implementing IEC/industrial conductor stroke styles (color, width, dash, signal vs power classes) and jump-arcs or target-port flags.
- Optimizing interactive canvas pan/drag performance by caching computed wire polylines keyed on schematic geometry.

## Core Architecture

Separate routing into four deterministic layers so UI interactions never trigger redundant full-graph reroutes:

1. **Geometry & Connectivity Fingerprinting:** Compute lightweight keys (`geometryKey` from part coordinates, rotations, dimensions, and locked waypoints; `connectivitySig` from endpoint pairs) so unchanged nets reuse cached polylines in O(1).
2. **Connectivity-Aware Auto-Arrange:** Group parts by electrical role (MCU/core, power rails, sensors, actuators, buses), skip user-locked parts, and place groups with deterministic grid/margin clearance before routing.
3. **Orthogonal Wire Router:** Route pin-to-pin connections using grid-aligned orthogonal segments that clear part bounding boxes with configurable padding, distribute parallel segments onto distinct lanes to prevent overlap, and honor locked user waypoints verbatim.
4. **Conductor Styling & SVG Layering:** Render wires into a dedicated non-blocking SVG layer (`pointer-events: none` on the container, hit-stroke enabled only on individual wire paths) with normalized conductor style metadata (color, stroke width, dash pattern, wire tag/label) and CSS-variable overrides for light/dark or print plot modes.

## Steps

### 1. Define Render Contracts and Geometry Cache Keys

1. Normalize part geometry into a minimal view (`id`, `x`, `y`, `w`, `h`, `rotation`, `pins`) before computing the cache key.
2. Separate structural re-renders (part added/moved/rotated or wire changed) from live simulation ticks (LED glow, voltage level) so live ticks never invalidate the wire-route cache.
3. Throttle canvas redraws with a `requestAnimationFrame` coalescer (`rafThrottle`) so rapid drag events produce at most one layout pass per frame.

### 2. Implement Obstacle-Aware Orthogonal Routing

1. Extract pin exit stubs perpendicular to each component edge so wires never immediately cut across part bodies.
2. Treat every component bounding box (inflated by clearance padding) as a routing obstacle.
3. Allocate parallel lane offsets for wires sharing the same horizontal or vertical corridor so conductors remain visually distinct and readable.
4. Preserve user-edited waypoints whenever a conductor is marked locked (`isConductorLocked`), bypassing automatic rerouting for that wire while still allowing unlocked wires to route around it.

### 3. Support Conductor Styling and Plot Modes

1. Normalize conductor style objects (`color`, `width`, `dash`, `label`, `wireClass`) so legacy diagrams migrate cleanly without missing properties.
2. Expose a plot-mode resolver that maps dark-canvas wire colors (such as white or light cyan) to high-contrast ink colors when rendering onto white schematic sheets or PDF plots.
3. Keep hit-testing responsive by pairing each visible conductor path with a slightly wider transparent hit path, while keeping the parent SVG container `pointer-events: none` so underlying parts remain clickable.

### 4. Implement Connectivity-Aware Auto-Arrange

1. Respect per-part lock flags (`isSchematicPartLocked`) so pinned components stay fixed.
2. Partition unlocked components into functional zones (power, MCU/controller, inputs/sensors, outputs/actuators, communication buses) based on pin/net connectivity.
3. Lay out zones on a consistent grid snap increment, then run a single batched wire-routing pass across all unlocked conductors.

## Verification

1. **Syntax check:** Run `node --check` on the router module.
2. **Cache stability test:** Verify two consecutive renders without geometry changes hit the route cache and produce identical polylines.
3. **Lock & obstacle test:** Move an unlocked part and confirm unlocked wires reroute around its bounding box while locked wires retain exact waypoints and locked parts do not move during auto-arrange.
4. **Hit-testing check:** Confirm clicking a wire opens its properties popover without blocking clicks on adjacent component pins.

## Gotchas

- **Parent SVG swallowing pointer events:** Always keep `#schematicSvgLayer` and `.wire-group` set to `pointer-events: none` and enable `pointer-events: stroke` only on actual wire hit paths, otherwise wires block component dragging.
- **Re-routing during live simulation ticks:** Never recompute A*/orthogonal paths on simulation frames; update only stroke color/class or animated flow overlays on existing SVG paths.
- **White-on-white print invisibility:** Always run conductor strokes through a canvas/plot contrast resolver before exporting to light-background Paper Space or PDF.
