---
name: iec-schematic-annotations-toc
description: Implement IEC 61082-1 / IEC 60757 schematic annotations (conductor cross-section/type/colour code labels, multi-core cable definition lines -W with core codes and isolated spare cores, inline terminal circles -X10:47 with ERC-TRM-001 duplicate detection), EPLAN/ELCAD relay/contactor contact mirrors (NO, NC, and SPDT 11-12-14 pairs with /page.column cross-references), and multi-scope Table of Contents + Part List report pages (system vs whole-project numbering per IEC 61355) for SVG canvases and vector PDF export. Use whenever adding IEC conductor data, cable definition lines, inline terminals, contact mirrors, or dynamic ToC/part-list pages to an ECAD/schematic tool.
---
# IEC Schematic Annotations, Contact Mirrors & Multi-Scope ToC

Build a unified SVG + vector PDF annotation engine for IEC 61082-1 electrical schematics: conductor technical data, multi-core cable definition lines (`-W`), inline terminals, relay/contactor contact mirrors (NO/NC/SPDT), and dynamic Table of Contents plus Part List report pages with IEC 61355 scope-aware page numbering.

## When to Use

- Displaying conductor cross-section, cable type, and IEC 60757 colour codes (`BK, BN, RD, OG, YE, GN, BU, VT, GY, WH, PK, TQ, GNYE`) along the longest conductor segment on canvas and PDF.
- Drawing horizontal multi-core cable definition lines (`-W106 OLFLEX 9x1,50`) and shared conductor-group definition lines across parallel vertical wires, including `isolated` markers on unused cable cores.
- Rendering inline terminal circles (`-X10:47`) on conductors and checking duplicate terminal numbers (`ERC-TRM-001`).
- Drawing relay and contactor contact mirrors (NO `13-14`, NC `21-22`, and SPDT changeover `11-12-14` with per-branch `/page.column` cross-references) underneath or beside coil symbols.
- Generating dynamic Table of Contents (`kind: "toc"`) and Part List / Legend report pages (`LABEL | CODE | DESCRIPTION | REF. | POS. | NOTES`) that switch cleanly between per-system and whole-project scope.

## Core Architecture

1. **Single Renderer for Canvas, Paper, and PDF:** Compute annotation geometry once from routed wire polylines and component layouts (`renderIecAnnotationsSvg`) so on-screen canvas, Paper Space preview, and exported PDF stay 100% identical.
2. **Obstacle Feedback Loop:** Expose bounding-box helpers (`conductorAnnotRects`, `contactMirrorRects`) so the wire router and Auto-Arrange reserve space and never route conductors underneath annotations or contact mirrors.
3. **Dynamic Report Pages (`kind: "toc"` / `"partlist"`):** Store report pages as lightweight markers in `pages[]` and regenerate their table rows at render/PDF time from the live project hierarchy rather than storing stale static text.

## Steps

### 1. Render Conductor Data (IEC 60757), Cable Definition Lines (`-W`), and Inline Terminals

1. Store optional conductor metadata on each connection (`xsec`, `ctype`, `ccode`, `terminal`, `cableTag`) and mutate it via an undo-aware setter (`setConductorData`).
2. Normalize terminal strings with a strict parser (`normalizeTerminalRef`): accept `-x10:47`, `X10 47`, or `x10.47` and output canonical `-X10:47` (uppercase strip with leading `-`, `=`, or `+`).
3. Find the longest orthogonal segment of the routed polyline (`longestSeg`):
   - On horizontal segments, draw text horizontally above the segment.
   - On vertical segments, rotate text `-90deg` so it is always read from the right (never upside down).
4. For multi-core cables (`-W`), draw a single horizontal cable definition line crossing all cores of that cable with the cable tag, type, and core count x gauge on the left and each core's color/number (`BN`, `WH`, `BK`, `BU`, `GNYE` or `1..N`) at the intersection; terminate unused cores with a short hook labeled `isolated`.
5. Draw inline terminals as a small terminal circle centered on the conductor with strip tag and terminal number stacked cleanly beside it, and register an ERC rule (`ERC-TRM-001`) flagging duplicate strip+number references across the project.
6. Render the project's default conductor note (e.g., `0,75 H05V-K BU`) directly above the right side of the title block.

### 2. Draw Relay and Contactor Contact Mirrors (NO, NC, and SPDT)

1. Inspect relay/contactor parts for paired contact terminals:
   - Standard NO (`13-14`), NC (`21-22`), and main power poles (`1-2`, `3-4`, `5-6`).
   - Changeover SPDT contacts (`11-12-14`, `21-22-24`) displaying both NC (`12`) and NO (`14`) throw branches with their respective `/page.column` cross-references.
2. For each contact branch, trace its load-side conductor to resolve the target device tag and `/page.column` cross-reference (`contactMirrorRows`).
3. Anchor the contact mirror block below the device symbol (or beside it when the symbol has bottom pins) using ISO 3098 minimum font heights (`>= 1.8 mm` labels, `>= 2.5 mm` values).
4. Return every contact mirror bounding box from `contactMirrorRects(schem)` so both Auto-Arrange and `fitFrameToContent` include contact mirrors in collision and fit calculations.

### 3. Implement Multi-Scope Table of Contents, Part List Reports, and IEC 61355 Numbering

1. Store a project-wide `toc_mode` (`"system"` or `"project"`):
   - **`"system"` (This system only):** Place one ToC page as page 1 of each system; page numbering restarts at `1..N` inside each system (EPLAN style).
   - **`"project"` (Whole project):** Place one project-level ToC above all systems (not counted under any system, with `SYSTEM (=)` blank in its title block); page numbering runs continuously `1..N` across the entire project (ELCAD style).
2. Title each ToC explicitly with its scope (`Table of contents - system =<name>` or `Table of contents - project <name>`) and include `Sheet | System | Location | Description` columns.
3. For end-of-book Part List / Legend reports, generate sorted rows with `LABEL | CODE | DESCRIPTION | REF. (/page.col) | POS. (Location) | NOTES`.
4. Render report tables both as SVG (`tocPageSvg`) for interactive viewing and as pure vector PDF content streams (`tocPdfPages`) using standard PDF fonts (`Helvetica` / `Courier`).

## Verification

1. **Syntax check:** Run `node --check` on the annotation module.
2. **Conductor, cable & terminal test:** Set `{ xsec: "1.5mm2", ctype: "H07V-K", ccode: "RD", terminal: "x10 47" }` on a wire, confirm it normalizes to `-X10:47`, renders along the longest segment, and flags `ERC-TRM-001` when duplicated on another wire; verify multi-core `-W` lines label each core cleanly and unused cores show `isolated`.
3. **Contact mirror test:** Place both a contactor (NO/NC) and an SPDT relay (`11-12-14`) wired to remote loads and confirm contact mirrors display accurate `/page.column` xrefs and are not overlapped by Auto-Arrange.
4. **ToC mode toggle test:** Switch `toc_mode` between `"system"` and `"project"` and verify ToC titles, project-level placement, and page numbering (`1..N` per system vs project-wide) update immediately across canvas, tree, and PDF export.

## Gotchas

- **Upside-down vertical conductor labels:** Always orient vertical text at `-90deg` (read from right) and horizontal text at `0deg` (read from bottom) per IEC 61082-1.
- **Auto-Arrange ignoring annotations:** If `conductorAnnotRects` and `contactMirrorRects` are not passed into the router/auto-arrange obstacle list, wires will cut directly across conductor text and contact mirrors.
- **Stale ToC or Part List rows:** Never persist rendered report rows inside `diagram.json`; regenerate them dynamically from live page and part metadata so renames, reorders, and sub-assembly pages are always current.
