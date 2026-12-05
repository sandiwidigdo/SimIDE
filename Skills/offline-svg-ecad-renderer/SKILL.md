---
name: offline-svg-ecad-renderer
description: Build zero-CDN offline SVG hardware component catalogs, dual-mode Model/Schematic symbol renderers, interactive pin hit-testing, property popovers, and live state overlays for browser ECAD and microcontroller simulators. Use whenever creating offline hardware part libraries, rendering physical vs IEC schematic symbols, mapping interactive pins with rotation transforms, positioning non-overlapping component popovers, or animating live LED/OLED/LCD/relay/servo states on an SVG/HTML canvas.
---
# Offline SVG ECAD Component Renderer

Render rich physical and schematic electronic components 100% offline with zero external CDN dependencies, accurate rotated pin coordinates, non-overlapping inspection popovers, and decoupled live-state overlays.

## When to Use

- Building a zero-CDN hardware catalog (MCUs, sensors, displays, relays, drivers, passives) that works completely offline inside a desktop WebView or standalone HTML bundle.
- Supporting dual visual modes on the same diagram: physical/breadboard Model view and clean IEC/EPLAN Schematic symbol view.
- Implementing pin hit-testing, part rotation/duplication/locking, and smart popovers that never cover the selected part.
- Updating live hardware visuals (LED brightness, 7-segment digits, OLED/LCD pixels, servo angle, relay contacts) without rebuilding the component DOM.

## Architecture Overview

1. **Static Offline SVG Asset Registry:** Pre-capture or author pure SVG strings in a dedicated asset module (loaded after board specs and before canvas renderers) so no external fonts, scripts, or web-component CDNs are required at runtime.
2. **Structural vs Live Render Split:** Build component DOM/SVG nodes once per structural change (add, delete, move, rotate, mode toggle), and apply simulation state updates strictly via lightweight property/attribute mutations on targeted child elements.
3. **Canonical Pin Coordinate Contract:** Store unrotated part dimensions (`w`, `h`) and pin offsets in a single source of truth; derive world pin coordinates by applying part translation and 90-degree rotation math consistently for both rendering and wire attachment.
4. **Hierarchical Sub-Assembly Abstraction:** Allow a complex subsystem to appear as a single block on the parent schematic while opening its own internal schematic sheet via a breadcrumb navigation bar.

## Steps

### 1. Structure the Offline Part Catalog

1. Define each part's specification once: canonical `type`, `label`, unrotated dimensions (`w`, `h`), `pins` (id, name, local `x`/`y`, electrical role), default attributes, and optional sub-assembly metadata.
2. Store offline SVG drawings in a lookup map keyed by part type (`offlinePartSvg(type)`) with a deterministic pure-SVG fallback renderer for custom or procedural parts (resistors, relays, MOSFETs, terminal blocks, level shifters).
3. Sanitize part types and strip external CDN tags so every component renders offline identically.

### 2. Implement Dual-Mode Rendering (Model vs Schematic Symbol)

1. Branch on display mode inside the part renderer: render realistic SVG artwork in Model view, or clean rectangular/IEC symbols with labeled pin stubs and reference designators (`U1`, `R1`, `K1`) in Schematic view.
2. Keep pin anchor coordinates deterministic and aligned to the wiring grid in both modes so toggling modes never disconnects nets.
3. Apply CSS/SVG `transform` rotation around the part center and transform pin coordinates with the exact same rotation formula.

### 3. Wire Interactive Events and Smart Popovers

1. Attach pointer handlers for part selection, drag-to-move (skipping locked parts), pin terminal click-to-wire, rotate (`R`), duplicate, and delete.
2. Position component and wire popovers with a collision-avoidance helper (`positionPopoverWithoutCoveringRect`) that checks viewport bounds and flips above/below/left/right so the popover never obscures the selected part or pin.
3. Synchronize device tags (`refDes`), pin labels, and lock button states bidirectionally between the popover UI and the schematic store.

### 4. Drive Live Simulation Overlays Without Rebuilding DOM

1. Tag dynamic SVG sub-elements with stable selectors or data attributes (LED lens fill/filter, 7-segment bitmask paths, relay armature transform, OLED canvas context).
2. On simulation ticks, mutate only those targeted attributes (`syncLiveElementProps`) rather than calling full canvas re-renders.

### Live circuit effects (voltage colours, moving current dots, pin labels)
EveryCircuit-style feedback without a circuit solver, driven by the firmware's real GPIO outputs:
1. Classify each conductor from its endpoints: MCU numeric pin = GPIO (level from firmware output, or input level from
   the wired switch / button, pull-up default HIGH); supply pin names (5V, 3V3, VCC, V_PLUS …) = supply; GND names =
   0 V; temperature/1-Wire part = data; otherwise a switched load conductor (pulled to 0 V while its driver is on).
2. Decide current flow per conductor from part activity: an output pin flows when the driven input is active (source
   MCU → part; an active-LOW relay input *sinks*: part → MCU); a pulled-up input flows when the contact is closed;
   supply / 0 V conductors flow when the part on the load side is active; loads behind a MOSFET LOAD / relay contact are
   active when the driver is. Direction = path start → end (the router draws from connection[0]); flip with
   `animation-direction: reverse`.
3. Draw an overlay `<g>` as the LAST child of the wire SVG layer: a wide translucent copy of each conductor path
   (colour by class) + a dotted copy (`stroke-dasharray: 0.1 11; stroke-linecap: round`) animated with a CSS keyframe on
   `stroke-dashoffset`, + small label pills at the MCU end (HIGH / LOW / PWM n% / IN / °C / V). Reuse the existing path
   `d` from the DOM — no re-routing.
4. The wire layer is re-rendered by the app: a MutationObserver (childList) puts the overlay back; rebuild the overlay
   only when the state signature changes. Dots move by CSS, so the simulation tick is untouched. Keep exports (PDF /
   paper) model-based so the overlay never prints.
5. Firmware-driven part states are written to part attrs for the existing renderers and RESTORED on stop (remember the
   original values), so nothing a simulation wrote is saved in the project.

## Verification

1. **Offline check:** Load the app with network disabled and confirm all catalog parts render with zero broken images or failed network requests.
2. **Rotation & pin alignment check:** Rotate a multi-pin part through 0, 90, 180, and 270 degrees and confirm attached wires snap cleanly to every pin terminal.
3. **Mode toggle check:** Switch between Model view and Schematic Symbol view and verify all parts, labels, and net connections remain intact.
4. **Live update check:** Toggle LED, relay, or display state during simulation and verify DOM node count stays constant (no structural teardown).

## Gotchas

- **Scaling custom elements unevenly:** Keep explicit `width`/`height` and `viewBox` on every SVG asset; avoid CSS transforms that desynchronize `getBoundingClientRect()` from logical schematic coordinates.
- **Popovers clipping off-screen or hiding the target:** Always clamp popover coordinates to viewport margins and offset away from the selected component's bounding rectangle.
- **Tight coupling between live ticks and structural renders:** Rebuilding part HTML on every 30-60 Hz simulation frame destroys active drag/hover states and causes severe CPU spikes.
