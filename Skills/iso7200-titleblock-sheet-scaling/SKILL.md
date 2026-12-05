---
name: iso7200-titleblock-sheet-scaling
description: Implement ISO 7200 / EPLAN full-width strip title blocks (287x20 mm on A4 landscape) with strict ISO 3098 typography floors, uniform per-system print scaling across multi-page functional schematics. (WebKit select-all guards: see the `webkit-canvas-selection-guard` skill.) Use whenever building ISO 7200 title blocks, enforcing PROJECT vs SYSTEM (=) vs LOCATION (+) metadata semantics, fitting multi-page schematics at uniform scale, or splitting dense pages by function.
---
# ISO 7200 Title Block & Uniform Sheet Scaling

Standardize engineering drawing sheets to ISO 7200 / EPLAN conventions (A4 landscape full-width strip title block, ISO 3098 font floors, uniform per-system scale across functional pages).

## When to Use

- Designing or migrating title blocks to ISO 7200 / EPLAN format (`287 x 20 mm` full-width strip on A4 landscape, or compact `180 x 32 mm` library variants).
- Enforcing clean metadata semantics: `PROJECT` vs `SYSTEM (=)` vs `LOCATION (+)` (IEC 81346 location aspect such as `+CP1`, `+FIELD`, `+TANK`) and automatic `DOCUMENT TYPE` (`Circuit diagram` vs `Table of contents`).
- Ensuring every page inside a system prints at the exact same symbol scale (`fitFrameToContent(pageId, { scale })`) and splitting dense circuits by function instead of shrinking scale below `~75%`.
- Fixing unwanted whole-canvas blue text-selection flashes during mouse drag or double-click in macOS `WKWebView` / Safari.

## Core Architecture

1. **ISO 7200 Strip Title Block Schema (`fit: "width"`):** Anchor a `287 x 20 mm` strip across the entire bottom edge of the A4 landscape inner frame (`297 - 2*5 = 287 mm`), exposing every mandatory ISO 7200 field with ISO 3098 minimum text heights (`>= 1.8 mm` field labels, `>= 2.5 mm` field values, `3.5 mm` document title and number).
2. **Uniform System Scaling:** Compute the tightest required scale across all pages of a system (measuring devices, interruption point labels, and contact mirrors together), then apply that single scale uniformly to every page in the system so symbol sizes never jump between sheets.
3. **Functional Page Decomposition:** Follow "one page = one function" (e.g., Power Supply, Controller, Sensors & Switches, Pump Outputs, Communication). Whenever a page's fit scale would drop below `~75%`, split it into two functional pages rather than shrinking text below readable limits.

## Steps

### 1. Define the ISO 7200 / EPLAN Title Block Contract

1. Include all mandatory fields: `OWNER/COMPANY`, `PROJECT`, `PROJECT/DOC. NO.`, `TITLE` (page description), `DOCUMENT TYPE`, `SYSTEM (=)`, `LOCATION (+)`, `CREATED`, `APPROVED`, `DATE`, `REV`, `LANG`, `FORMAT`, and `PAGE x/N`.
2. Enforce strict field semantics:
   - Keep `PROJECT` (overall project description) separate from `SYSTEM (=)` (functional system object).
   - Leave `SYSTEM (=)` blank on project-level pages (such as a whole-project Table of Contents).
   - Auto-populate `DOCUMENT TYPE` from page kind (`"Table of contents"` vs `"Circuit diagram"`).
   - Never fabricate user-owned metadata (`OWNER`, `APPROVED`, `LOCATION (+)`, cable specs); leave blank until supplied by the user.
3. Support a reusable template library (`assets/title_blocks/`) with `287 x 20 mm` full-width A4 landscape strip (`fit: "width"`) as default and `180 x 32 mm` compact block as an option.

### 2. Apply Uniform Per-System Scaling and Functional Page Splits

1. Set the project default sheet format to **A4 landscape** (`sheet_format` in workspace config), allowing per-page overrides only when needed.
2. When computing page fit (`fitFrameToContent(pageId, { scale })`), measure the union bounding box of:
   - All schematic devices on the page
   - All interruption point labels
   - All relay/contactor contact mirrors
3. Compute the minimum scale needed across all pages belonging to the same system, then apply that single scale to every page of the system so symbols remain identical in physical millimeter size.
4. If the resulting scale falls below `~75%`, split the densest page by electrical function instead of accepting microscopic text.

## Verification

1. **Title block geometry & typography check:** Render the `287 x 20 mm` strip title block on A4 landscape, confirm it spans the full inner frame width cleanly, and assert label heights `>= 1.8 mm`, values `>= 2.5 mm`, and title/doc number `= 3.5 mm`.
2. **Metadata semantics check:** Verify a project-level ToC page has `SYSTEM (=)` empty and `DOCUMENT TYPE = "Table of contents"`, while circuit pages show `SYSTEM (=)` and `"Circuit diagram"`.
3. **Uniform scale test:** Run `fitFrameToContent` across a multi-page system and confirm every page uses the identical scale factor with zero devices, labels, or contact mirrors clipped outside the frame.

## Gotchas

- **Conflating `PROJECT` and `SYSTEM (=)`:** Putting the node/system name into `PROJECT` breaks multi-system project PDFs where every sheet must share one `PROJECT` title while varying `SYSTEM (=)`.
- **Fitting pages independently without a shared scale:** Independent per-page auto-fit causes symbols on a sparse page to print twice as large as symbols on a dense page; always compute and apply a uniform scale per system.
