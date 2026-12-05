---
name: eplan-reports-cables-abbreviations
description: Build EPLAN-style dynamic schematic report pages (Parts List, Terminal Diagram, Cable List, List of Abbreviations) with automatic continuation pages, multi-core cable definition lines (-W) with shield outlines and cable ERC checks, and a project/device abbreviation registry with ERC-ABR-001 validation. Use when adding IEC/EPLAN report pages to an ECAD canvas and PDF exporter, modeling multi-core cables (-W), or auditing unexplained uppercase abbreviations in electrical schematics.
---
# EPLAN Reports, Multi-Core Cables (-W), and Abbreviation Registry

Extend a browser ECAD schematic engine with dynamic EPLAN report pages, structured multi-core cable modeling, and project-wide abbreviation governance using one unified renderer for canvas, Paper Space, and PDF export.

## When to Use

- Adding dynamic multi-page schematic reports (Parts list, Terminal diagram, Cable list, List of abbreviations) that live inside the schematic page tree and export cleanly to PDF.
- Implementing IEC 61082-1 multi-core cable definition lines (`-W1`, `-W2`) across conductors with core codes, shields, and electrical rules checks.
- Tracking and validating engineering abbreviations across device labels and project settings.

## Steps

### 1. Build Unified Dynamic Report Pages with Auto-Continuation

1. Represent report pages as regular schematic pages carrying a `kind` attribute (`partslist`, `terminals`, `cables`, `abbrev`, `iolist`) so they automatically inherit page frames, ISO 7200 title blocks, page numbering, and PDF export.
2. Set the title block `DOCUMENT TYPE` automatically from the page `kind` and suppress "empty page" warnings on report pages.
3. Compute table rows live from the system's devices, terminals, cables, or abbreviations on every render (ensuring canvas, Paper, and PDF stay identical).
4. Implement automatic continuation page syncing (`simideSyncReportPages`): when row count exceeds one page's printable table height, automatically split into continuation pages (`Parts list (2)`, title suffix `(1/2)`, `(2/2)`).
5. Enforce clean data hygiene in report tables:
   - **Parts list:** Columns `Device tag` (with parent prefix for sub-assembly parts), `Description` (strip legacy tag prefixes like `R1: `), `Type` (real part model/value like `Resistor 220 Ohm`, never internal symbol categories like `SCHEM BLOCK`), `Manufacturer / part no.` (strictly from explicit attributes, never fabricated), and `Page`.
   - **Terminal diagram:** Per terminal of every `part-terminal-block`: `Strip`, `Terminal`, `Connection`, `Further connections`, and `Page`.
   - **Table of Contents sorting:** When numbering is per-system, sort whole-project ToC entries by system order first, then by page number so systems never interleave.

### 2. Model and Render Multi-Core Cables (-W) with ERC

1. Store cable definitions at schematic level: `schematic.cables = [{ tag: "-W1", type, cores, shield, length }]` (strictly user-defined), and link individual conductors via `conn[4].cable` and `conn[4].core`.
2. Provide both a project-level **Cables (-W)** CRUD dialog (accessible from a Reports menu) and conductor-popover fields (`Cable (-W)` with quick `"New cable..."` + `Core`).
3. Render the cable definition line perpendicular across all conductors belonging to the same cable on that page at a shared axis:
   - Draw a straight dashed line across the conductor bundle with a dot at each intersection.
   - Place each core number/color code beside its conductor.
   - Label the line end with `tag`, `type`, and `SH` when shielded, drawing a dashed shield outline around the bundle.
   - Skip cable lines for cross-page conductors rendered only as interruption points.
4. Register three cable ERC checks:
   - `ERC-CBL-001`: assigned core count exceeds the cable's defined `cores`.
   - `ERC-CBL-002`: duplicate core code used on two conductors in the same cable.
   - `ERC-CBL-003`: conductor references an undefined cable tag.
5. Generate the **Cable list** report page (`Cable`, `Type`, `Cores (used/total)`, `Shield`, `From -> to`, `Length`, `Page`).

### 3. Implement Project and Device Abbreviation Registry

1. Allow defining abbreviations in two places:
   - Device popover (`part.attrs.abbr` / `abbrMeaning`) with undo and sync.
   - Project Settings (`projectTree.abbreviations` persisted in `workspace_tree.json` and sanitized by the backend bridge alongside `toc_mode`).
2. Render the **List of abbreviations** report page (`kind: "abbrev"`) with columns `Abbreviation`, `Meaning`, and `Used by` (device tags).
3. Register `ERC-ABR-001` (warning, one message per unique abbreviation): scan device labels for uppercase 2-6 letter tokens not explained in device/project lists, excluding a built-in common electrical whitelist (`GND`, `LED`, `DC`, `AC`, `MCU`, `UART`, `I2C`, `SPI`, `PWM`, `NO`, `NC`, `COM`, etc.). Re-evaluate the Verify panel and menubar ERC badge immediately when abbreviations change.

## Verification

- Add enough devices/terminals to exceed one report page and verify automatic `(1/2)` and `(2/2)` continuation pages render cleanly on canvas and in PDF export.
- Trigger `ERC-CBL-001`, `ERC-CBL-002`, `ERC-CBL-003`, and `ERC-ABR-001` with synthetic test data and confirm each warning appears and clears when fixed.
- Save and reload the project through the backend bridge to confirm `abbreviations` and `toc_mode` round-trip intact.

## Gotchas

- Never fabricate manufacturer names, part numbers, or project abbreviations; leave unknown fields blank until supplied by the user.
- Verify the backend bridge returns all persisted project metadata fields (like `toc_mode` and `abbreviations`) on project load, not just on save.
- Keep sub-assembly external power supplies (e.g., 220 VAC L/N) on the interface terminal strip (`-X`) and mirrored as power pins on the parent symbol rather than hiding them in an uncatalogued internal part.
