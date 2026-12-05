---
name: iec-symbol-typography-scaling
description: Build IEC 60617 / IEC 60947-4-1 schematic symbols with ISO 3098 annotative text scaling, non-overlapping symbol header layout (device tag, ellipsized family label, and sub-assembly cross-reference), and IEC terminal-number normalization for SVG ECAD renderers. Use whenever rendering IEC schematic symbols (contactors, relays, MCUs, power modules), preventing text overlap when a drawing sheet is scaled, normalizing pin names like 14_NO to 14, or including annotative text scale in SVG render cache keys.
---
# IEC Symbol Typography & Annotative Scaling

Render IEC 60617 schematic symbols on a 4 mm grid with page-aware annotative text scaling so device tags, family names, pin terminal numbers, and sub-assembly cross-references never overlap regardless of sheet print scale.

## When to Use

- Drawing IEC 60617 electrical symbols (such as contactors with operating coil `07-15-01`, dashed mechanical link `02-12-01`, main make contacts `1-2 / 3-4 / 5-6`, and auxiliary contacts `13-14 NO` / `21-22 NC`).
- Normalizing schematic pin labels to IEC 60947-4-1 / IEC 60445 terminal numbers (`14_NO` -> `14`, `21_NC` -> `21`) while keeping full descriptive names in Wiring/Model view.
- Preventing long device tags (such as prefixed sub-assembly tags `-K1-Q1`) from colliding with the family label or right-aligned `/page` cross-reference inside a symbol header when sheet scale changes.
- Ensuring render caches invalidate automatically whenever the active page's annotative text scale changes.

## Core Architecture

1. **ISO 3098 Floor Constants:** Maintain a single typography contract on a 4 mm symbol grid: device tag `3.5 mm`, pin/label text `2.5 mm`, minimum readable text `1.8 mm`. Never render runtime status overlays inside IEC schematic symbols.
2. **Page-Aware Annotative Scale (`symbolTextScale`):** Compute the active page's print-scale text factor (`kTxt`) so header width budgets reflect the real rendered glyph width on the current sheet (returning `1` in Paper Space where viewports apply uniform transform scaling).
3. **Three-Zone Non-Overlapping Header Layout:** Lay out each symbol box header left-to-right with explicit horizontal budget math:
   - Left: device designator (`-K1-Q1`) at `textTag` size.
   - Right: optional sub-assembly cross-reference (`-> /N` or `^ -K1 /M`) at `textPin` size (`text-anchor="end"`).
   - Middle: family label sized down smoothly to `textMin` (`1.8 mm` floor) and ellipsized (`"..."`) or omitted if remaining width `< 2 * textMin * kTxt`.
4. **Scale-Aware Render Cache Key:** Include `symbolTextScale()` alongside part geometry and spec fingerprints in the structural render cache key so resizing a page frame immediately reflows symbol headers.

## Steps

### 1. Normalize Pin Display Names per View Mode

1. Implement `iecPinDisplayName(name)` to strip descriptive suffixes in Schematic mode (`14_NO` -> `14`, `21_NC` -> `21`, `A1_COIL` -> `A1`) per IEC 60947-4-1 / 60445.
2. Keep full pin names in physical/Wiring view so beginners and breadboard users still see signal roles.

### 2. Compute Non-Overlapping Symbol Headers with `symbolTextScale()`

1. Read the active page's frame scale to derive `kTxt = symbolTextScale()`.
2. Compute exact horizontal occupancy:
   - `x0 = bx + 8 + (tag.length + 1) * textTag * 0.62 * kTxt`
   - `xrefW = xrefTxt ? (xrefTxt.length + 1) * textPin * 0.62 * kTxt : 0`
   - `avail = bx + bw - 8 - x0 - xrefW`
3. Fit the family string into `avail`:
   - If `avail < textMin * 2 * kTxt`, skip drawing the family string rather than overflowing.
   - Otherwise clamp font size `fsN = Math.max(textMin, Math.min(textName, avail / (fam.length * 0.6 * kTxt)))` and truncate with `"..."` if needed.
4. Keep symbol box width/height derived from text extents so pin labels and pictograms never collide (`0` overlapping text boxes).

### 3. Render Standard IEC 60617 Contactors and Sub-Assembly Frames

1. Key symbol selection strictly off canonical part `type` (never sample project IDs).
2. For contactors, draw the operating coil (`A1/A2`), dashed mechanical linkage, three main poles (`1-2`, `3-4`, `5-6`), and auxiliary contacts (`13-14`, `21-22`) inside a tagged group (`data-iec-contactor="1"`).
3. For sub-assembly parent blocks, draw a dash-dot structural outline and right-aligned `-> /N` cross-reference (`data-iec-xref="1"`).
4. Append `symbolTextScale()` to the canvas structural cache key so frame-fit or sheet-format changes trigger a clean header re-layout.

## Verification

1. **Zero-overlap text audit:** Iterate over all `<text>` bounding boxes inside rendered IEC symbols on every page and assert zero pairwise overlaps (`0` collisions) and all text stays inside its symbol frame.
2. **Scale reflow test:** Change page fit scale from `100%` to `75%` and verify long prefixed tags (`-K1-Q1`) still never collide with family text or `-> /N` xrefs.
3. **Pin normalization test:** Verify contactor pins render as `13`, `14`, `21`, `22` in Schematic mode and retain descriptive names in Wiring mode.

## Gotchas

- **Omitting `symbolTextScale()` from the render cache key:** Without it, shrinking a page frame leaves cached headers laid out for `scale = 1`, causing long tags to collide with family text until a manual reload.
- **Shrinking text below ISO 3098 minimum:** Always clamp font size at `1.8 mm` (`textMin`) and truncate with `"..."` rather than rendering unreadable micro-text.
- **Drawing runtime LED/relay animation on IEC symbols:** Keep IEC schematic pages clean documentation drawings; show live state only in Wiring/Model view or dedicated analyzer panels.
