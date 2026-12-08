---
name: iec-industrial-schematic-compliance
description: Design, audit, and generate industrial electrical schematics compliant with IEC 61082-1, IEC 81346-1/-2, IEC 60617, IEC 60204-1, IEC 60757, IEC 61355-1, and ISO 7200 based on EPLAN and ELCAD engineering benchmarks. Use whenever creating or reviewing multi-page industrial circuit diagrams, 3-aspect =System+Location-Device designations, multi-core cable definition lines (-W), IEC 60204-1 orange always-live wiring, PLC I/O-to-relay ladder sheets, potential rails, or complete electrical documentation sets (cover, ToC, legends, revision table, and part lists).
---
# IEC Industrial Schematic Compliance (EPLAN & ELCAD Benchmark)

Apply proven industrial electrical drafting standards (IEC 61082-1, IEC 81346-1/-2, IEC 60617, IEC 60204-1, IEC 60757, IEC 61355-1, ISO 7200) derived from production EPLAN and ELCAD plant schematics when designing, reviewing, or generating ECAD drawings.

## When to Use

- Designing or auditing multi-page industrial control-panel, machine, or plant electrical schematics.
- Structuring full IEC 81346-1 3-aspect designations (`=System`, `+Location`, `-Device`) and cross-system references (`=A02+K1.B1/3.04`).
- Drawing multi-core cables (`-W`), shielded/bundled conductors, unused isolated cores, and IEC 60204-1 safety/always-live circuits.
- Laying out top-to-bottom power distribution, PLC I/O-to-relay control sheets, potential rails, and complete end-of-book part/cable legends.

## Core Compliance Pillars

### 1. Document Architecture & IEC 61355-1 Numbering

Organize an industrial electrical documentation book in a predictable engineering sequence:

1. **Cover Page & Default Conductor Spec:** Project title, document number, revision table (`Rev | Description | Date | Author | Approved`), and a global default wire note (e.g., `0.75 mm2 H05V-K BU` or UL equivalent) placed above the title block on circuit pages.
2. **Table of Contents (Multi-Column):** Lists `Sheet | System (=) | Location (+) | Description | Safety/Rev flag`. Support either **per-system page numbering** (EPLAN style: each `=System` restarts at sheet `1..N`, e.g., `=A01` 1-6, `=A02` 1-26) or **continuous project numbering** (ELCAD style: `1..N` across the whole book).
3. **Structure Legend Pages (`=A0`):** Dedicated legend sheets defining every `=System` functional group code, every `+Location` mounting code (`+K1`, `+K1.B1`, `+K1.H2`, `+S1`), and safety/interlock abbreviations (`BMK`).
4. **Functional Circuit Sheets:** One function per page (Incoming Supply & Main Breaker, Power Measurement, Safety Interlock, Control Voltage DC24V, Grounding/PE & Shielding, PLC Rack Overview, PLC DO/DI-to-Relay Sheets, Sensor/Actuator Channels).
5. **End-of-Book Reports:** Bilingual or structured Part List / Legend (`LABEL | CODE | DESCRIPTION | REF. | POS. | NOTES`), terminal plan, and cable schedule.

### 2. Three-Aspect Designation & Cross-Referencing (IEC 81346-1/-2)

1. Use all three aspects consistently:
   - **`=System` (Function):** Top-level functional group (e.g., `=A01`, `=A02`, `=Q01`, `=V01`).
   - **`+Location` (Mounting site):** Hierarchical dot-separated physical location (e.g., `+K1` cabinet, `+K1.B1` bay B1, `+K1.H2` power section, `+S1` field/chamber).
   - **`-Device` (Product class):** Mandatory IEC 81346-2 letter code + number (`-Q`/`-QF` breaker/contactor, `-K`/`-KA` relay, `-F` fuse, `-G`/`-GS` power supply, `-T` transformer/CT, `-X` terminal strip, `-W` cable, `-B` sensor, `-S` switch, `-A` PLC/module, `-P`/`-HL` indicator, `-Y`/`-YA` solenoid valve, `-Z` filter).
2. Format cross-references by scope:
   - **Same system & location:** Short form `/page.col` (e.g., `/1.12`, `/24.02`, `/35.7`).
   - **Different system or location:** Full qualified path `=System+Location/page.col` (e.g., `=A02+K1.B1/3.04`, `=A01+K1.H2/5.04`).

### 3. Multi-Core Cables (`-W`), Conductors & Safety (IEC 61082-1 / IEC 60204-1 / IEC 60757)

1. **Cable Definition Line (`-W`):** Draw a horizontal line crossing all conductors belonging to one multi-core cable, labeled on the left with location, cable tag, cable type, and core count x cross-section (e.g., `+K1 -W106 OLFLEX-Tray II 9x1,50`), with individual core numbers (`1..8`, `GNYE`) or IEC 60757 color codes (`BN`, `WH`, `BK`, `BU`, `OG`, `GNYE`) annotated at each intersection.
2. **Unused Cable Cores:** Terminate unused cores cleanly with a short hook/bar labeled `isolated` rather than leaving dangling unannotated lines.
3. **Conductor Group Lines & Sleeving:** When multiple single wires share identical gauge/type or bundling (e.g., spiral wrap), cross them with a thin horizontal definition line carrying one shared label (`1,50 H07V-K BK`) to avoid repetitive text clutter.
4. **IEC 60204-1 Always-Live & Safety Markings:**
   - Color circuits that remain energized when the main disconnecting switch is OFF in **orange (`OG`/`OR`)** and place an explicit warning note on the supply sheet (`ATTENTION: some electrical circuits are under voltage even at main breaker off - ORANGE WIRES`).
   - Include high-leakage-current / PE-first warnings where EMI filters (`Z1`) are installed.
   - Show mechanical linkages (dashed line) across multi-pole breakers/RCBOs (`QF1`, `QF3`, `QF4` with trip rating `C 6 A, Id=30mA`) and route protective earth (`PE`, `GNYE`) directly to named grounding bars (`PWR CAB GROUND`, `CNT CAB GROUND`).

### 4. Vertical Signal Flow, Potential Rails & PLC-to-Relay Sheets

1. Maintain clean **top-to-bottom vertical signal flow** across an 8-column or 12-column coordinate grid (`01..12` or `1..8`):
   - Top: power feed, potential source, or PLC output/input card (`A8D01`, `-A4`) with numbered terminals.
   - Middle: vertical conductors carrying gauge + IEC 60757 color (`0.5mm2 WH`), passing through inline terminal strips (`-X1:19`, `-X10:8`).
   - Bottom: relay coils (`KA21 A1/A2`) or field actuators tied to a horizontal common potential rail (`0 Vdc`, `L9.5/U`) using T-junction dots (`●`) and right-edge continuation arrows (`/42.4`).
2. Beneath every relay/contactor coil, draw its **Contact Mirror** (NO `13-14`, NC `21-22`, or SPDT changeover `11-12-14`) with each contact branch carrying its exact `/page.col` cross-reference (`/16.6`, `/35.7`) and functional description.

## Verification

Audit any generated or reviewed industrial schematic against this checklist:

1. **Structure & legends:** Cover, ToC, `=System`/`+Location` legends, and end-of-book Part List exist and match page numbering mode.
2. **Designations & xrefs:** Zero unqualified cross-system references; every device uses valid IEC 81346-2 class letters; every contact mirror matches its remote contact page/column.
3. **Cables & safety:** Multi-core cables use horizontal `-W` definition lines; unused cores are marked `isolated`; always-live circuits upstream of the main switch are marked `OG`/`OR` with warning text; PE conductors use `GNYE`.
4. **Readability:** Vertical flow is clean with zero text-over-conductor collisions, ISO 3098 text floors are respected, and all title blocks show `PROJECT`, `SYSTEM (=)`, `LOCATION (+)`, `REV`, and `PAGE x/N`.

## Gotchas

- **Mixing project name into `SYSTEM (=)`:** On cover, ToC, and project-level legend sheets, leave `SYSTEM (=)` blank so functional system indices stay clean.
- **Unmarked spare cable cores:** Leaving an unused core of a 4-core sensor cable unconnected without an `isolated` marker triggers ERC floating-net ambiguity and confuses panel wiremen.
- **Missing orange-wire warning on pre-main-breaker circuits:** Auxiliary lighting, service sockets, or UPS feeds tapped ahead of `QF1` must be marked `OG`/`OR` with a clear warning banner per IEC 60204-1.

## Report pages and IEC 60445 colour checks (verified 9 Dec 2026)
- Generated report pages (cover, ToC, parts / terminal / cable lists, abbreviations, I/O overview) never hold devices.
  Mark them with a page `kind`; "circuit page" = page without a kind. Every fallback that assigns a page to a device
  without one (page initialisation, "page of part", "Move to…") must use the **first circuit page**, not `pages[0]` —
  once a cover / ToC is sorted to the front, `pages[0]` silently becomes the cover. Add a Check run error
  (e.g. ERC-PAGE-001) for devices explicitly placed on a report page instead of moving them silently.
- Refuse a move to a report page **before** pushing the undo snapshot, or the refusal leaves an empty undo step.
- IEC 60445 colour rule on the conductor colour code (not the canvas stroke colour): build nets with union-find over
  conductor ends; a net is PE when any end is a PE/PEN pin and neutral when any end is an N pin. Error when GNYE is on a
  non-PE net or a coded PE conductor is not GNYE; info when BU is used off the neutral while the design has a neutral.
  Uncoded conductors are skipped (no noise on DC designs).
- A browser runtime test that creates a cover page and checks the fallback found the real root cause; a pure unit
  test of the helper alone would not have.
