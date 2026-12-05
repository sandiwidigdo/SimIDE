---
name: iec-interruption-points-designators
description: Build draggable and rotatable IEC 61082-1 interruption point labels (same-system /page.col and cross-system =System+Location/page.col plus potential-rail continuation arrows) with EPLAN-style T-branch routing for shared pins, obstacle-aware label collision avoidance, IEC 60204-1 orange always-live wire marking, and strict IEC 81346-2 device designation with sub-assembly prefixing and ERC validation. Use whenever implementing off-page interruption point flags/arrows, interactive label drag/rotate (0/90 deg), T-junction branching for pins carrying both wires and off-page labels, or IEC 81346-2 tag validation (ERC-TAG-001/002, ERC-SUB-001).
---
# IEC Interruption Points & Device Designation Engine

Implement interactive, collision-free IEC 61082-1 interruption point (off-page) labels with EPLAN-style T-branching, scope-qualified cross-references (`=System+Location/page.col` vs `/page.col`), and strict IEC 81346-2 device designation rules across hierarchical sub-assemblies.

## When to Use

- Rendering customizable interruption point labels (`targetTag:terminal /page.column` or `=System+Location/page.column`) and potential-rail continuation arrows (`L9.5/U /42.4`) in multiple styles (flag box, arrow + text, text-only) with configurable lead-out length (`0-8 x 4mm`).
- Allowing engineers to drag interruption point labels on the schematic canvas (with orthogonal leader re-routing) and rotate them `0deg`/`90deg` while keeping arrows aligned to the conductor exit direction.
- Preventing overlap when a single pin has both a local conductor on the same page and an off-page interruption point label (EPLAN T-branch dot + perpendicular step).
- Enforcing IEC 81346-2 device class letters (`-K`/`-KA`, `-Q`/`-QF`, `-X`, `-B`, `-S`, `-P`/`-HL`, `-G`/`-GS`, `-M`, `-U`, `-A`, `-W`, `-Y`/`-YA`, `-Z`), automatic sub-assembly prefixing (`-K1-Q1`), and parent/child pin interface parity (`ERC-SUB-001`).

## Core Architecture

1. **Interruption Point Layout Solver:** Compute label anchor, orthogonal leader polyline (`ipLeaderPoints`), optional T-branch junction point, and bounding box in one pure function (`ipLabelLayout`) shared by SVG rendering, router obstacle extraction, and hit-testing.
2. **EPLAN T-Branch Rule for Shared Pins:** Detect whether a labeled pin also owns a direct conductor on the same page (`ipPinHasDirectConductor`). When true and no manual offset overrides it, place a T-junction dot (`●`) one grid step from the pin, step perpendicularly by one grid unit, and anchor the label beside the conductor so it never sits on top of its own wire.
3. **Scope-Aware Cross-Reference Formatting:** Emit short `/page.col` when source and destination share the same `=System` and `+Location`, and emit fully qualified `=System+Location/page.col` (e.g., `=A02+K1.B1/3.04`) whenever crossing system or mounting-location boundaries.
4. **Interactive Drag & Rotation State:** Persist per-pin manual offsets and rotation (`0` or `90`) on the part metadata with undo history (`pushSchematicHistory`). Keep the directional arrow aligned with the leader endpoint vector, never the rotated text axis.
5. **Type-Driven IEC 81346-2 Designator Rules:** Derive allowed class letters strictly from part type (never hardcoded sample IDs), auto-prefix devices inside sub-assemblies with their parent tag (`-K1-Q1`), and keep `=` (system/function) and `+` (location) prefixes absolute.

## Steps

### 1. Implement Configurable Interruption Point Rendering and T-Branching

1. Support three normalized display shapes (`flag`, `arrow`, `text`) and lead-out length in `4mm` grid increments (`0..8`), plus horizontal potential-rail continuation arrows (`<railName> /<page>.<col>`).
2. Format every label cleanly:
   - Same system/location: `<targetTag>:<terminal> /<page>.<col>` (e.g., `-G3:VIN_PLUS /6.4`).
   - Cross system/location: `=<System>+<Location>/<page>.<col>` (e.g., `=A02+K1.B1/3.04`).
3. Inside `ipLabelLayout(part, pin, pt, leadL)`:
   - Check `ipPinHasDirectConductor(part, pin.name)` on the active page.
   - If the pin has both a direct wire and an off-page label, route a one-step stub to a T-junction dot (`●`), branch one grid unit perpendicular, and place the label clear of the wire.
   - Otherwise, route an orthogonal leader (`ipLeaderPoints`) directly to the label anchor.
4. Always keep text readable from bottom (`0deg`) or right (`90deg`), and compute the arrow orientation solely from the last leader segment vector.
5. Mark circuits that remain energized upstream of the main breaker with IEC 60204-1 orange (`OG`/`OR`) conductor tags and warning text.

### 2. Wire Interactive Drag, Rotate, and Post-Arrange Collision Tidy

1. Attach pointer handlers on `.iec-target-port-flag[data-ip-part]` in Schematic mode:
   - Stop propagation on left-button press so canvas pan/drag does not fight label drag.
   - Push a single undo snapshot on first pointer movement (`Move interruption point`), throttle live wire redraws via `requestAnimationFrame`, and emit a full schematic-changed sync on pointer up.
2. Provide a Rotate action (`rotateIpLabel`) toggling `0deg` / `90deg` with undo support.
3. Export every interruption point label bounding box into the wire router's obstacle set so other conductors never pass underneath labels.
4. After Auto-Arrange, scan every label against all routed conductors, devices, and sibling labels; relocate any overlapping label to the nearest free grid cell.

### 3. Enforce IEC 81346-2 Device Designators and Sub-Assembly Parity

1. Validate device tags in ERC:
   - `ERC-TAG-001`: flag duplicate designators within the same scope.
   - `ERC-TAG-002`: reject lowercase or wrong IEC 81346-2 class letters for the part's electrical type (`-K`/`-KA` relay, `-Q`/`-QF` contactor/breaker, `-X` terminal, `-B` sensor, `-S` switch, `-P`/`-HL` indicator, `-G`/`-GS` power supply, `-M` motor, `-U` module, `-A` assembly/PLC, `-W` cable, `-Y`/`-YA` valve, `-Z` filter).
2. Store device tags locally inside sub-assemblies, and prepend the parent assembly tag dynamically when rendering (`-K1-Q1`) unless the tag starts with absolute `=` or `+`.
3. Render parent sub-assembly blocks with a dash-dot structural frame and `-> /N` page reference, and render internal interface terminals with `^ <parentTag> /M`.
4. Run `ERC-SUB-001` to report any mismatch between parent block pins and internal sub-assembly interface terminals.

## Verification

1. **Shared-pin T-branch test:** Wire a pin both to a local part on the same page and to a part on another page; verify a T-junction dot (`●`) appears one step from the pin and the interruption point label does not overlap any conductor.
2. **Cross-system xref test:** Connect a signal from `=A01+K1.H2` to `=A02+K1.B1` and verify the interruption point displays `=A02+K1.B1/<page>.<col>` rather than an ambiguous short `/page.col`.
3. **Drag & rotate test:** Drag an interruption point label to a new grid position, verify its orthogonal leader follows cleanly, rotate it `90deg`, confirm the arrow still points along the wire exit direction, and verify undo restores the prior state.
4. **Collision scan:** Run Auto-Arrange on a multi-page schematic and assert `label-over-conductor = 0` and `label-over-device = 0`.
5. **IEC tag & sub-assembly test:** Enter an invalid class letter (e.g., `-R1` on a relay) and verify `ERC-TAG-002` flags it; verify a contactor `-Q1` inside sub-assembly `-K1` renders as `-K1-Q1`.

## Gotchas

- **Rotating the arrow with the text:** Rotating a label `90deg` must rotate only the text/box; the arrow must remain aligned to the leader wire direction so signal flow stays unambiguous.
- **Forgetting same-page direct conductors:** Treating every labeled pin as a standalone stub causes the label to sit directly on top of the same pin's local wire; always check `ipPinHasDirectConductor` and use a T-branch dot.
- **Ambiguous short xrefs across systems:** Using `/3.04` when jumping to another `=System` causes technicians to look up page 3 of the wrong system; always qualify cross-system jumps with `=System+Location/page.col`.
- **Hardcoding part IDs for symbol/tag rules:** Always key IEC 81346-2 class validation and contactor/relay symbol rules off canonical part `type`, never example project IDs.
