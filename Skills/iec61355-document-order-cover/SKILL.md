---
name: iec61355-document-order-cover
description: Enforce locked IEC 61355 / EPLAN schematic document ordering (Front cover/ToC/abbreviations, Middle circuit & sub-assembly pages, Back reports), build an editable Cover Sheet (BENCH-1) with double-click dialog and IEC 60757/60445 conductor color legend, and format IEC-compliant Table of Contents columns. Use when ordering multi-page ECAD documentation sets, locking report page positions against user reordering, adding an electrical cover sheet, or aligning ToC columns and sub-assembly page numbering with IEC 61355.
---
# IEC 61355 Document Ordering and Cover Sheet

Structure multi-page ECAD documentation sets in strict IEC 61355 / EPLAN sequence with locked report positions, an editable Cover Sheet, and properly ordered sub-assembly numbering.

## When to Use

- Enforcing a fixed IEC 61355 / EPLAN page sequence across front matter, circuit sheets, sub-assemblies, and back-matter reports.
- Preventing users from accidentally dragging or moving auto-generated report pages out of their standard document sections.
- Adding an automatic Cover Sheet (`BENCH-1`) with project metadata, user-supplied rated electrical data, and a live IEC 60757 / IEC 60445 conductor color table.
- Fixing page numbering so sub-assembly sheets appear with circuit diagrams rather than after back-matter reports.
- Cleaning up Table of Contents columns to follow IEC 61355 / IEC 81346 conventions.

## Steps

### 1. Enforce Fixed IEC 61355 Document Ordering

1. Define a canonical rank table (`SIMIDE_REPORT_PAGE_ORDER`) separating pages into three zones:
   - **Front matter:** `cover` (rank -1) -> `toc` (Table of contents) -> `abbrev` (List of abbreviations).
   - **Middle (circuit diagrams):** user schematic pages (preserving user order) followed by **sub-assembly pages**.
   - **Back matter:** `iolist` (PLC I/O overview) -> `terminals` (Terminal diagram) -> `cables` (Cable list) -> `partslist` (Parts list), keeping multi-page continuations adjacent.
2. Apply ordering **in place** inside page initialization/sync helpers (mutating the existing array so held references stay valid) across page creation, report sync, and reorder paths.
3. Update the project tree and numbering model (`numberingModel`) so sub-assembly pages are numbered immediately after their system's circuit pages and **before** back-matter reports, including `page.kind` in any numbering cache signature.
4. Lock report pages from user reordering:
   - Hide move up/down buttons and drag handles on report pages.
   - Clamp user schematic page reorders strictly between front matter and back matter.
   - Reject manual report moves with a toast message while allowing internal programmatic ordering via an explicit `{ system: true }` option.

### 2. Build an Editable Cover Sheet (`kind: "cover"`)

1. Render the Cover Sheet as a single locked first page (`DOCUMENT TYPE = "Cover sheet"`) using the same unified canvas/Paper/PDF renderer:
   - **Header:** auto-fitted project title and `System (=)` identifier.
   - **Project data:** pulled directly from the single-source title block (`owner`, `doc_no`, `drawn_by`, `approved`, `revision`, `location`).
   - **Rated data:** pulled from persisted project cover fields (`supply`, `frequency`, `control_voltage`, `rated_current`, `short_circuit`, `earthing`, `enclosure_ip`, `ambient`, `notes`), rendering `"-"` when blank (never fabricate values).
   - **Conductor colours:** live table of IEC 60757 color codes actually used in the system's conductors, paired with IEC 60445 standard meanings where defined (e.g., `GNYE` = Protective Earth / PE, `BU` = Neutral).
   - Omit boilerplate "Applied standards" lists unless explicitly requested, as IEC 61355 / EPLAN does not require them on the cover.
2. Provide two synchronized edit entrypoints:
   - **Double-click** anywhere on the cover page outside the title block to open a **Cover sheet properties** modal (editing both title block project data and rated data; `Enter`/OK saves, `Esc`/Cancel closes).
   - **Settings > Project > Cover page** panel reading/writing the exact same store.
3. Persist `projectTree.cover` through the backend bridge with input sanitization and verify the load endpoint returns `cover` on project reload.

### 3. Align Table of Contents Columns with IEC 61355

- For single-system ToC pages, include `Page` and `Description` (omit non-IEC path columns like `Sub-assembly` since the system is in the header and sub-assemblies are clear from descriptions).
- For whole-project ToC pages, add a **`Structure (=)`** column displaying `=System` (IEC 81346 aspect) rather than free-form tree paths.

## Verification

- Add Cover, ToC, Abbreviations, PLC I/O, Terminal diagram, Cable list, and Parts list to a system with sub-assemblies, then assert exact page order (Cover -> ToC -> Abbrev -> Circuit pages -> Sub-assembly pages -> I/O -> Terminals -> Cables -> Parts list).
- Attempt to reorder a report page as a user and confirm it is blocked, while moving a circuit page stays clamped between front and back matter.
- Double-click the cover page, edit rated data, save and reload through the backend bridge, and verify values round-trip intact.

## Gotchas

- Always include `page.kind` in the page-tree / numbering cache signature; otherwise adding or converting a report page can leave stale numbering until reload.
- In headless browser QA tests, never trigger UI helpers that open native `window.prompt()` (such as a `"__new__"` dropdown handler); call the underlying page-creation API directly so headless runs never hang.
- Double-check that backend project-load handlers return every new metadata field (`cover`, `abbreviations`, `toc_mode`) alongside saving them.
