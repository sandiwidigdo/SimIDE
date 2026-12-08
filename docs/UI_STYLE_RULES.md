# SimIDE — UI Style Rules (mandatory, all agents)

> Single source for the SimIDE user-interface appearance rules (Request 88–91, 27 Nov 2026). Reference style: EPLAN Electric P8.
> Every change to the menubar, dialogs, popovers or panels **must** comply with this file; when a rule changes, update this file in the same session.
> Tested automatically by runtime QA **R30.6**.
> Full principles, tokens, typography, interaction and UX rules (EPLAN / ELCAD reference): **`docs/UI_UX_RULES.md`** (P127).

## 1. Menubar (Row 1, `#simideMenuBarRow1`)

| # | Rule | Value |
|---|---|---|
| 1.1 | Height of **every** menubar button | **28 px** (P62) |
| 1.2 | Gap between elements, including to/from group separators | **8 px** (P62), same in the left (`#simideQuickAccessBar`) and right (`#simideMenuBarRight`) groups |
| 1.3 | Group separator | `.mb-sep`: 1 × 16 px line `#334155`, no margin (not a "\|" character) |
| 1.4 | Icon-only buttons (New, Open, Save, Undo, Redo, Select, Pan, ⚙ Settings, ? Help) | 32 × 28 px, 18 px icon, no text; the name is in `title` + `aria-label` |
| 1.5 | Right-hand order | ERC · Uptime (simulation time) · Server status · ⚙ Settings · ? Help |
| 1.6 | Prominent Help (EPLAN style) | blue circle `#0ea5e9` containing a white "?", no button frame/background (grey background only on hover) — P92 |
| 1.7 | Sizes/spacing use CSS in `src/01` or inline `style`. Arbitrary Tailwind classes (`h-[28px]`, `text-[9.5px]`, `z-[9500]`) **are only allowed if defined** in the offline CSS (UI-CSS-1 block) — QA **S2.13** (`node tools/css_class_audit.js`) fails if any is undefined (P127). |
| 1.8 | Menubar row 38 px (P62); the 32 × 28 sizes / 8 gap from P62 are now actually enforced through CSS (previously the arbitrary classes did not exist in the offline CSS → buttons were only 18 px). |
| 1.9 | Status (ERC etc.) in one place only: the menubar button (P88). |

## 2. Dialogs (modal)

| # | Rule |
|---|---|
| 2.1 | One look for all modals: overlay `.simide-dlg-overlay` (dark 55 %), card `.simide-dlg` (4 px corners, `#64748b` border, `#1b2230` background, 12 px sans font), title bar `.simide-dlg-title` (`#2b3442`, 12.5 px semibold). |
| 2.2 | The classes are applied automatically by `src/00` (MutationObserver) for every `fixed inset-0` / `position:fixed;inset:0` overlay — required structure: overlay › card › title row (first child, without input/button). |
| 2.3 | Buttons inside a dialog: 3 px corners; primary button at the bottom right (footer). |
| 2.4 | **Settings** (not actions) live in the **⚙ Settings** dialog — category tree on the left (User › Display, Simulation; Project › Cover page, Abbreviations, Pages & sheets), content on the right, "Close" footer; changes apply immediately & are saved automatically. Side panels contain only actions/navigation. Esc closes. |

## 3. Popovers & context menus

| # | Rule |
|---|---|
| 3.1 | Class `.simide-pop`: 4 px corners, `#64748b` border, `#1b2230` background, shadow, sans font. New popovers must call `classList.add("simide-pop")`. |

| 3.2 | Component popover (P94): title + subtitle, aligned label rows (62 px label: Device tag, Abbreviation, Function, Mech. link, Page — Function/Mech. link/Page only in the Pages view), status in a single block, compact pin list (details in tooltip), secondary actions as small buttons at the bottom right. Controls specific to the Pages view (Move to page) are not shown in the Wiring view. |

## 4. One control per action (P90)

No double tab row, no Undo/Redo/Verify/View in the canvas ⋮ menu, the page bar only in the Pages view, one way back from a sub-assembly, generic status text (not the sample project), `.hidden` always wins over helper display classes.

- **Wiring/Pages toggle (P106):** the selected device moves along — Pages opens the page where that device is, and both keep the device selected and centered.
- **Selection (P107):** the popover × does not clear the selection; Esc / clicking an empty area ends it. Multiselect: Ctrl/Cmd/Shift+click, rectangle left→right (window, blue) / right→left (crossing, green dashed). Popover actions apply to the whole selection; Move to page stays only in Pages.
- **Select mode (P108–P110):** **Select** (cursor) and **Pan** (hand) buttons in the Row 1 menubar right after Undo/Redo, 32 × 28 px / 18 px icon, the active button is highlighted (P110; previously to the left of the node dropdown). Left drag on an empty area: Pan mode moves the canvas, Select mode draws a rectangle. Esc returns to Pan. Shortcuts are configured in ⚙ Settings › User › Shortcuts (defaults: Cmd/Ctrl+click adds to the selection, Shift+click on the canvas enters Select mode).
- **Group rotate (P111):** Settings › Shortcuts & selection › Rotate a multi-selection: per device in place (default) or the whole group around the selection center. A rectangle always opens the group popover.
- **Library Manager (P125):** a single entry point 📚 Libraries to view, delete, and check libraries; delete actions always use a second confirmation inside the dialog ("Delete permanently") that names the library and warns if it is still in use.
- **Firmware library dialog (P123):** a regular confirmation dialog (§2 style); a single action button "Install & Recompile" at the bottom right; no action changes the system before that button is clicked.
- **Dashboard in the Server tab (P120):** the dashboard (live Python or BLE) replaces the file list inside the Server tab, not a dialog/popover, so it keeps running while the user works in Canvas; ⏹ Stop returns to the file list; one dashboard at a time.

## 5. UI language: English only, EPLAN / ELCAD register (P126, hard rule)

Every text the user sees in SimIDE is **English**: menus, buttons, tooltips, dialogs, popovers, toasts, status badges,
placeholders, Check run messages, compiler / bridge messages shown in the app, the Serial/Server consoles' own
messages, and the **Help** pages. Indonesian (or mixed) UI text is a defect. QA **S2.12** fails on Indonesian words in
UI strings. Exceptions: user data (project, page, device and firmware text the user typed), firmware/source code,
code comments, and the agent/developer docs in `docs/` (these are English as well since DOC-EN, P162, but S2.12 does not scan them).

| # | Rule |
|---|---|
| 5.1 | **Register:** short, neutral, technical, imperative — like EPLAN Electric P8 / ELCAD / AutoCAD Electrical. No chatty phrases, no emoji-only meaning, no exclamation marks except real alarms. |
| 5.2 | **Commands** are verbs in title case: *Open*, *Save*, *Close*, *Cancel*, *Apply*, *Delete*, *Install*, *Verify / Compile*, *Check run*, *Generate*, *Export*, *Insert*, *Place*. A command that opens a dialog ends with "…" (*Settings…*, *Library Manager…*). |
| 5.3 | **Messages** follow the EPLAN message pattern: *object + state*, optional cause, optional action. Example: "Library 'OneWire' not installed. Install it to compile this firmware." Not: "Library belum ada, silakan klik tombol install!". |
| 5.4 | **Confirmations** name the object and the consequence: "Delete 2 libraries permanently? This cannot be undone." Buttons: the action verb ("Delete") + "Cancel" — never "Yes/No". |
| 5.5 | **Sentence case** for labels, messages and tooltips; **Title Case** only for commands, dialog titles and tab names. |
| 5.6 | Units with a space (12 V, 4.7 kΩ, 1.5 mm²); decimal point, not comma. |

**Glossary (use these words, not synonyms):**

| Concept | Use | Avoid |
|---|---|---|
| Drawing sheet | Page | Sheet (except paper format), Halaman |
| Component instance | Device; its name = Device tag | Part tag, Komponen |
| Pin of a device | Connection point | Terminal (unless a real terminal block) |
| Wire | Connection / Conductor | Kabel (a cable is a multi-core -W) |
| Wire set | Cable (-W) | |
| Off-page reference | Interruption point | Label titik putus |
| Page jump reference | Cross-reference | |
| ERC run / its results | Check run / Messages | Cek ERC, Error list |
| Grouped schematic of a module | Sub-assembly | Macro (unless the macro library) |
| Firmware (.ino) entry | Main firmware / Companion firmware | Firmware utama |
| Python dashboard entry | Main file (🎯 Set Main) | |
| Arduino toolchain | arduino-cli, Board core, Library | Compiler g++ |
| Simulation | Simulation (Start / Pause / Stop) | Simulasi |
| Project structure | Project, System (=), Location (+), Node | |
