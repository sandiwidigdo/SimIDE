---
name: eplan-sheets-paper-space-cad
description: Build EPLAN-style multi-page schematic workspaces, hierarchical project trees, editable IEC/ISO title blocks, AutoCAD-style Paper Space viewports, and vector PDF/SVG plotting for browser CAD/ECAD apps. Use whenever implementing multi-sheet schematics, project/group/node/page trees, cross-reference grid frames (A-H / 1-8), editable title block templates, Paper Space layout viewports, named views, or client-side vector PDF export.
---
# EPLAN Multi-Page Schematics & Paper Space CAD

Architect multi-page engineering drawings with an EPLAN-style hierarchical schematic tree, standardized sheet frames and editable title blocks, AutoCAD-style Model vs Paper Space viewports, and client-side vector PDF plotting.

## When to Use

- Organizing complex electrical or mechanical designs into a hierarchy (`Project > Group > Node > Page / Sub-Assembly`).
- Adding standardized drawing sheet formats (`A4`, `A3`, `A2`, `Letter`, landscape/portrait) with row/column grid borders (`A-H`, `1-8`) for cross-referencing (`formatXref`).
- Building an interactive Title Block template editor with bound metadata fields (project name, drawing number, revision, author, sheet `X/Y`, scale, date).
- Implementing AutoCAD-style Paper Space layouts containing one or more live viewports mapped to Model Space pages or named views, plus vector PDF export.

## Core Architecture

1. **Hierarchical Schematic Tree Model:** Represent workspace structure independently of canvas rendering (`groups`, `nodes`, `pages`, `sub-assemblies`) with deterministic numbering, search/filter, drag/move, and node-to-page resolution.
2. **Sheet Formats & Frame Geometry:** Define canonical sheet sizes and margins (`sheetFormatOf`, `pageFrameRect`), mapping any `(x, y)` world coordinate to its sheet column/row index (`pageColumnAt`, `pageRowAt`) for automatic cross-reference tags.
3. **Data-Driven Title Block Template:** Store title block cells as normalized grid rectangles bound to field keys (`project`, `pageTitle`, `sheetNum`, `rev`, `date`, `scale`), rendered as pure SVG inside both Model sheets and Paper Space layouts, and editable via a dedicated WYSIWYG template editor with undo history.
4. **Model Space vs Paper Space Viewports:** Let Paper Space layouts host one or more `viewport` rectangles pointing to a source schematic page or named view (`viewportPlaneRect`, `viewportContentRect`), transforming layout coordinates to Model coordinates cleanly (`layoutToPage`).
5. **Client-Side Vector PDF Assembler:** Convert SVG frames, title blocks, wires, symbols, and UTF-16 text into crisp vector PDF streams (`pdfAssemble`) with proper background-contrast adaptation (light vs dark sheet themes).

## Steps

### 1. Model the Hierarchical Tree and Multi-Page State

1. Normalize tree configuration on load (`normalizeConfig`) and migrate legacy single-page diagrams (`migrateDiagram`) into an explicit `pages[]` array with stable page IDs.
2. Scope every component and wire to its owning `pageId` (`partPageId`) while keeping cross-page nets linkable via off-page cross-reference flags (`sheet.col`).
3. Support page operations cleanly: create, rename, duplicate (`planDuplicatePage` remapping IDs safely), reorder, and delete with active-page fallback.

### 2. Render Sheet Frames and Editable Title Blocks

1. Compute outer trim rect, inner drawing frame, and column/row reference strips from the active sheet format (`pageFrameSvg`).
2. Render the title block (`titleBlockSvg`) anchored to the bottom-right corner of the inner frame, substituting live page/project values into template cells.
3. In the Title Block Editor, provide interactive cell hit-testing (`hitTest`), property editing (span, font size, alignment, bound key), live preview with sample values, and undo/redo history (`pushHist`).

### 3. Implement Paper Space Layouts and Viewports

1. Maintain a `cadLayouts[]` collection synced to the active node/project (`ensureCadLayoutsInitialized`), with a collapsible bottom layout tab bar switching cleanly between `Model` and named `Layout` tabs.
2. For each viewport, compute the bounding box of its target schematic source (`computeSchematicBoundingBox`), apply fit-to-viewport or explicit scale, and clip cleanly to `viewportContentRect`.
3. Refresh Paper Space thumbnails/viewports lazily via a coalesced request helper (`requestPaperRefresh`) when Model Space changes, rather than re-rendering Paper Space on every Model drag frame.

### 4. Export Print-Ready Vector PDF

1. Resolve background polarity (`isDarkBackground`) and map light-on-dark schematic colors to dark-on-white ink when plotting onto white paper.
2. Serialize SVG primitives (lines, polylines, rects, circles, paths, UTF-16/Unicode text) directly into vector PDF operators rather than rasterizing a low-DPI screenshot.
3. Include sheet frame, cross-reference grid, and populated title block on every exported page.

## Verification

1. **Migration & pagination test:** Load a single-page legacy diagram, verify automatic migration to Page 1, duplicate the page, and confirm IDs do not collide.
2. **Cross-reference test:** Place two connected terminals across pages and confirm `formatXref` resolves accurate `page.column` coordinates.
3. **Title block edit test:** Edit a title block field and confirm the updated text renders identically in Model Space, Paper Space, and exported PDF.
4. **Paper Space viewport test:** Switch between Model and Paper Space, verify viewport clipping and aspect ratio, and confirm vector PDF output opens cleanly without clipped text.

## Gotchas

- **Rasterized blurry PDFs:** Avoid `html2canvas` screenshots for technical drawings; assemble vector PDF paths and text directly from the SVG/schematic model so lines stay sharp at 400% zoom.
- **Coordinate drift between Model and Paper Space:** Always keep a single bidirectional transform (`layoutToPage`) and never mix screen-pixel zoom with paper-millimeter/unit coordinates.
- **Stale Paper Space cache:** Mark Paper Space dirty when Model Space mutates, and re-capture on tab switch or export so exported sheets never lag behind recent edits.
