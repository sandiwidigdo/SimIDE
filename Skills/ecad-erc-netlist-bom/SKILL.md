---
name: ecad-erc-netlist-bom
description: Build graph-based Electrical Rules Check (ERC), netlist extraction, Bill of Materials (BOM) CSV/table generation, and schematic-to-tree cross-probing for browser ECAD tools. Use whenever implementing Union-Find net connectivity, power/ground short detection, floating pin or voltage-domain checks, deterministic BOM aggregation with natural reference sorting, or interactive cross-probing between netlists, ERC diagnostics, and schematic canvases.
---
# ECAD ERC, Netlist & BOM Engine

Build a deterministic electrical connectivity analyzer, extensible Electrical Rules Check (ERC) engine, schematic cross-prober, and natural-sorted Netlist/BOM exporter.

## When to Use

- Computing electrical nets across multi-pin components, buses, and multi-page off-page connectors using Union-Find.
- Detecting wiring faults automatically: power-to-ground shorts, conflicting supply rails, floating inputs, unpowered ICs, or cut/disconnected wires.
- Generating engineering-grade Netlists and aggregated Bill of Materials (BOM) tables with CSV export and natural designator sorting (`R1, R2, R10` instead of `R1, R10, R2`).
- Implementing bidirectional cross-probing: clicking an ERC warning, netlist row, or tree item highlights and pans to the exact net or component on the schematic.

## Core Architecture

1. **Union-Find Connectivity Graph:** Build electrical equivalence classes (`makeUnionFind`) over canonical `partId:pinName` keys, ignoring cut/disabled wires (`toggleWireCutState`) and merging matching net labels or cross-page target port flags.
2. **Pin Electrical Role Classifier:** Classify pins by canonical name and metadata (`isGroundPin`, `isOutputSupplyPin`, `isSourcePlusPin`, `isSupplyInputPin`, `parseVolts`, `voltsFromPinName`) so rules reason about electrical intent rather than brittle string equality.
3. **Registered ERC Rule Pipeline:** Run independent, pure rule functions (`runRegisteredErcRules`) over the computed netlist and emit structured diagnostics (`severity`: error/warn/info, `code`, `message`, `netId`, `partIds`, `pageId`).
4. **Deterministic Netlist & BOM Builder:** Produce canonical net tables (`buildDesignNetlist`) and grouped BOM rows (`bomRows`) sorted with `naturalCompare`, escaping CSV fields safely (`csvCell`).

## Steps

### 1. Build the Net Connectivity Graph

1. Resolve canonical pin names (`resolveCanonicalPinName`) so aliases (`GND`, `VSS`, `0V`; `VCC`, `5V`, `+5V`) map consistently.
2. Initialize a Union-Find structure over all active component pins.
3. Union endpoints of every active (non-cut) wire, plus any pins sharing an explicit net label or matched schematic target port code (`buildSchematicTargetCodeMap`).
4. Assign human-readable net names (`formatRailName`), prioritizing explicit power/ground rails (`GND`, `+5V`, `+3V3`, `+24V`) over auto-generated net IDs (`N001`).

### 2. Implement Electrical Rules Check (ERC)

1. Check **Power/Ground Shorts:** Flag an error whenever any net contains both a ground pin and a positive supply output/source pin.
2. Check **Voltage-Domain Conflicts:** Parse rail voltages (`parseVolts`) and flag an error when two incompatible supply rails (e.g., `5V` and `3.3V` or `24V`) are tied to the same net without a level shifter or regulator.
3. Check **Unconnected / Floating Critical Pins:** Warn when required supply/ground pins or single-pin dangling nets exist.
4. Update a concise summary badge (`ERC: X/Y Net Valid` or error/warn counts) in the header and render clickable diagnostic rows (`renderErcRuleMessagesHtml`).

### 3. Wire Bidirectional Cross-Probing

1. Store `netId`, `partIds`, and `pageId` on every ERC diagnostic and netlist row.
2. When the user clicks a diagnostic or net row, switch to the target page if needed, highlight all matching wire segments and pins (`getCrossProbedNetInfo`), and smoothly focus/scroll the viewport onto the highlighted bounding box.

### 4. Generate Netlist and Aggregated BOM

1. Group identical parts by `(type, value/rating, footprint/package)` (`ratingOf`) into BOM line items.
2. Sort reference designators (`defaultDesignator`, `tagToRef`) with `naturalCompare` so `U1, U2, U10` stay in engineering order.
3. Escape every CSV cell (`csvCell`) by quoting values containing commas, quotes, or newlines and neutralizing spreadsheet formula injection prefixes (`=`, `+`, `-`, `@`) when exporting untrusted user notes.

## Verification

1. **Short-circuit test:** Connect a `+5V` output pin directly to `GND`, run ERC, and confirm an error diagnostic is emitted and reflected in the header badge.
2. **Cut-wire isolation test:** Toggle a wire to cut/open state, re-run ERC, and verify the net splits cleanly into two disconnected nets.
3. **Natural sort & BOM test:** Add `R1`, `R2`, `R10` of the same value and verify BOM aggregates `Qty: 3` with designators `"R1, R2, R10"`.
4. **Cross-probe test:** Click an ERC warning on a secondary page and verify the canvas switches pages and highlights the exact offending net.

## Gotchas

- **Alphabetical designator sorting:** Never use plain `.sort()` on reference designators (`R10` will sort before `R2`); always use a numeric-aware `naturalCompare`.
- **False voltage conflicts on unlabeled pins:** Only trigger voltage-domain errors when both rails have explicitly parsed voltage ratings; treat unknown/signal pins as neutral unless connected to conflicting power outputs.
- **Stale netlist after undo/redo or page switch:** Trigger netlist and ERC recomputation via the central schematic-changed hook (debounced) so badges never display outdated pass counts.

## Persistent net names without net ids on every conductor (verified 9 Dec 2026)
- Recompute nets from conductors every time (union-find). Store only the nets that carry user data (name, wire number,
  class, potential), each bound to ONE connection point of the net (`anchor`), like a net label. Derived nets get an
  automatic name from their first connection point (`Net-(k1:IN1)`, KiCad style).
- Benefits: the file does not change when unrelated conductors are edited; merging two named nets shows up as a
  *conflict* (two stored records on one component — first wins, report the rest) and a deleted anchor as an *orphan*
  (kept, reported) instead of silently losing or guessing data.
- Editing API: `setNetData(schem, pointOrConductorIndex, patch)` creates the record on first data, updates it, and
  removes it when all user fields are emptied — so "clear name" leaves no junk in the file.
- Bump the file schema for the new root key (migration + old-version fixture + server-side sanitiser that only cleans,
  never migrates).

## Wire numbers, renumbering and label placement (verified 9 Dec 2026)
- Renumber as a pure function over the resolved nets: `order` (net keys sorted by page index, then device x, then y)
  + `prefix` + `start`; mode "all" or "only missing"; nets of excluded classes (PE) keep their numbers and those
  numbers are reserved so no other net gets them. Return the changes; the UI records ONE undo step, and none when a
  dry run on a JSON copy changes nothing.
- Check run on top of the model: two stored records on one net (error), a record on no conductor (warning), one
  wire number or user name on two unconnected nets (error). Give each message `partId` + `pin` of the net's first
  point so the existing "click a message → highlight" works without new code.
- Wire list (connection list) CSV: one row per conductor (wire no., net, potential, class, from, to, conductor data,
  page); device tags without the IEC "-" prefix, a formula guard on every cell, UTF-8 BOM + CRLF for spreadsheets.
- Labels on dense buses: compute placement once in a shared helper used by both the SVG renderer and the
  Auto-Arrange obstacle list; rotate labels on vertical conductors; try fractions along the longest segment
  (0.5, 0.3, 0.7, …) until the box clears the boxes already placed, skipping the spot of an inline terminal.
- Gotcha: if the page draws annotation text larger than its base size (annotative scaling per page frame), compute
  the collision boxes AND the text offsets from the shown size, or labels collide on screen while the math says clear.
