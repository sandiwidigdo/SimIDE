# SimIDE — UI & UX Rulebook (mandatory, all agents)

> Detailed UI/UX rules for SimIDE, benchmarked on top-tier electrical CAD (EPLAN Electric P8, ELCAD / AUCOPLAN,
> AutoCAD Electrical, SolidWorks Electrical) — Permintaan 127, 2 Dec 2026.
> **Relationship:** this file is the *rulebook* (principles, tokens, interaction and behaviour rules).
> `docs/UI_STYLE_RULES.md` holds the *component specs* already enforced (menubar, dialog, popover pixel values,
> language & glossary §5). If the two disagree, `UI_STYLE_RULES.md` wins for a concrete value; update both in the same session.
> Every rule marked **[QA]** is checked automatically; the check id is given.

## 0. Benchmark principles (why SimIDE looks the way it does)

| # | Principle | What it means in SimIDE |
|---|---|---|
| 0.1 | **The drawing is the hero.** | Model space/page gets the most pixels; chrome (menus, panels) is compact, neutral and low-contrast. No decorative gradients, glows or animations around the canvas. |
| 0.2 | **Dense but legible.** | EPLAN-class density: 28 px command buttons, 10.5–12 px UI text, 1 px separators. Never below the legibility floor (§3). |
| 0.3 | **One door per action.** | Every action has exactly one primary place (menubar, context popover, dialog). No duplicate buttons (P90). |
| 0.4 | **Predictable, reversible, non-destructive.** | Undo per context, confirmations name object + consequence, automation never overwrites user work without preview (WORKING_METHOD principle 3). |
| 0.5 | **Keyboard and mouse muscle memory from CAD.** | Esc cancels/clears, Delete deletes, Ctrl/Cmd+Z/Y undo/redo, wheel zooms at cursor, Ctrl/Cmd/Shift+click extends selection, window vs crossing rectangle. |
| 0.6 | **Messages, not chat.** | English, EPLAN register (UI_STYLE_RULES §5). State the object, the state, the action. |
| 0.7 | **Offline and deterministic.** | All styling comes from `src/01_offline_tailwind.css`; nothing is loaded from the network. |

## 1. Layout & regions

| # | Rule |
|---|---|
| 1.1 | Fixed regions, top to bottom: **Row 1 menubar** (38 px, title bar on desktop) → **workspace** (project tree · canvas · side tabs) → no status bar clutter; transient status goes to the menubar status items or a toast. |
| 1.2 | The canvas region never scrolls the page; it pans/zooms (cursor-centred zoom, P-zoom skill). |
| 1.3 | Panels are resizable/collapsible; a collapsed panel leaves a ≥ 24 px handle. Panel widths never push the menubar into wrap — Row 1 is `flex-nowrap`, overflow scrolls horizontally. |
| 1.4 | Spacing grid: **4 px base** (2, 4, 6, 8, 12, 16, 24). Inside dense rows use 4/6 px; between groups 8 px; dialog padding 12–16 px. |
| 1.5 | Alignment: labels left, values left-aligned in a common column (popover label column 62 px, dialog label column ≥ 90 px); numbers in tables right-aligned with units. |

## 2. Colour & theme tokens

| # | Rule |
|---|---|
| 2.1 | Three themes only: **Classic CAD** (`multicolor`, black model space, grey panels), **Dark Pro**, **Light Pro** (`html[data-theme]`). New UI uses the CSS tokens (`--bg-panel`, `--bg-raised`, `--bg-hover`, `--border`, `--text`, `--muted`, `--accent`, `--ok`, `--warn`, `--err`, `--radius`, `--shadow`). |
| 2.2 | **Semantic colour only:** blue/cyan = selection, focus, active command; green = OK / running / connected; amber = warning / unsaved; red = error / destructive / stop. Colour is never the only signal — pair it with text or an icon (accessibility). |
| 2.3 | Flat CAD look: `--radius` 2–4 px, `--shadow:none` in themes. Glow shadows (`shadow-[0_0_Npx_#…]`) map to `var(--shadow)` and are therefore off — status LEDs use a solid dot, not a glow. |
| 2.4 | Contrast: text on panels ≥ 4.5:1; muted/secondary text ≥ 3:1; the canvas grid is ≤ 11 % white so it never competes with conductors. |
| 2.5 | Conductor/wire colours follow IEC 60757 / IEC 60445 and `SIMIDE_WIRE_STYLE` — UI colours must never reuse a conductor colour for an unrelated meaning on the canvas. |
| 2.6 | Destructive hover: window Close uses the OS red (`#c42b1c`); in-app destructive buttons use `--err`. |

## 3. Typography

| # | Rule |
|---|---|
| 3.1 | UI font: `--font-ui` (Segoe UI → Inter → system). Code/console: monospace. Drawings: ISO 3098 rules from `docs/IEC_SCHEMATIC_RULES.md` (not this file). |
| 3.2 | **UI type scale** (class → rendered size): `text-[7px]` 7 (canvas micro-labels only) · `text-[7.5px]` 9 · `text-[8px]`/`text-[8.5px]` 10 · `text-[9px]` 10 · `text-[9.5px]` 10.5 · `text-[10px]` 11 · `text-[10.5px]` 11.5 · `text-[11px]` 12 · `text-[12px]` 12 · `text-[13px]` 13. The offline CSS deliberately renders the tiny Tailwind sizes one step larger. |
| 3.3 | **Legibility floor:** chrome text (menus, buttons, dialogs, popovers, badges) ≥ 9 px rendered; body/list text 10.5–12 px; dialog title 12.5 px semibold. |
| 3.4 | Weight: regular for content, semibold for titles and the active item; bold only for alarms. No italic for UI except placeholders. |
| 3.5 | Truncate long names with ellipsis + full text in `title` (project name `max-w-[220px]`, device names in lists). |

## 4. Controls

| # | Rule |
|---|---|
| 4.1 | Command button: 28 px high; icon-only button 32 × 28, icon 18 px, name in `title` + `aria-label`. |
| 4.2 | States: default, hover (`--bg-hover`), active/pressed, **selected/toggled** (accent background + accent border), disabled (40–50 % opacity, `cursor:not-allowed`, tooltip says why). |
| 4.3 | Inputs: 24–28 px high, `--bg-input`, 1 px border, focus ring = accent border. Numeric inputs show the unit outside the field. |
| 4.4 | Dropdowns for closed sets (Entry Route, board, theme); free text only when the value is open. |
| 4.5 | Checkboxes/toggles for on/off settings; radio for 2–4 exclusive options; never a toggle that triggers a long action. |
| 4.6 | Primary action button: one per dialog, bottom-right, accent colour; Cancel/Close left of it. Destructive primary uses `--err` and names the action ("Delete 2 libraries"). |

## 5. Dialogs, popovers, toasts

| # | Rule |
|---|---|
| 5.1 | Modal dialog = `.simide-dlg-overlay` › `.simide-dlg` › title row (UI_STYLE_RULES §2). Title = command name without "…". |
| 5.2 | **Stacking:** dialogs use an explicit z-index (inline `style.zIndex` ≥ 10000 or a defined class). Never rely on a class that is not in the offline CSS **[QA S2.13, R32.5]**. |
| 5.3 | Esc closes the top-most dialog/popover; Enter triggers the primary action only when focus is not in a multi-line field. Focus moves into the dialog on open and back to the invoker on close. |
| 5.4 | Dialog size: content-driven, max 88 vh / 92 vw, inner scroll — the footer stays visible. |
| 5.5 | Popover (`.simide-pop`) opens next to the object, never covers it; one popover at a time; × closes the popover but keeps the selection (P107). |
| 5.6 | Toasts: info/ok disappear after 3–5 s; warnings stay until dismissed; errors are also written to the relevant console/Messages list so they are not lost. |
| 5.7 | Long work (compile, install, toolchain setup) shows progress in the dialog (streamed log + state), can be cancelled where safe, and never freezes the canvas. |

## 6. Interaction & selection (CAD muscle memory)

| # | Rule |
|---|---|
| 6.1 | Tools: **Select** and **Pan** modes in the menubar (P108–P110); Esc returns to Pan and clears the selection. |
| 6.2 | Selection: click = select; Ctrl/Cmd/Shift+click = add/remove; rectangle left→right = window (blue, solid), right→left = crossing (green, dashed). |
| 6.3 | Zoom at cursor with the wheel/pinch; no zoom drift (`cursor-centered-canvas-zoom`). |
| 6.4 | Drag on canvas never selects page text (WebKit guard, S2.10). |
| 6.5 | Context actions live in the object's popover; global actions in the menubar. Right-click never shows the browser menu on the canvas. |
| 6.6 | Undo/Redo per context (main sheet vs each sub-assembly); every model edit is undoable. |

## 7. Feedback, errors & messages (UX)

| # | Rule |
|---|---|
| 7.1 | Every action gives feedback within 100 ms (pressed state, spinner or status text). |
| 7.2 | Message pattern: *object + state* · optional cause · *action* ("Library 'OneWire' not installed. Install it to compile this firmware."). |
| 7.3 | Errors show the native tool output on demand (e.g. arduino-cli output) under a disclosure, not instead of the explanation. |
| 7.4 | Check run (ERC) messages: code + severity + device tag + page; clicking a message cross-probes to the object. |
| 7.5 | Nothing changes the user's system (install, delete, overwrite) without a confirmation that names what will change; one click after confirmation does the whole job ("user only clicks"). |
| 7.6 | Empty states explain the next step ("Main file not set — 🎯 Set Main"), never a blank panel. |

## 8. Language
English only, EPLAN register, glossary — see **UI_STYLE_RULES §5** **[QA S2.12]**.

## 9. Accessibility & platform

| # | Rule |
|---|---|
| 9.1 | Every icon-only control has `title` + `aria-label`; decorative SVG has `aria-hidden="true"`. |
| 9.2 | Keyboard focus is visible (accent outline); tab order follows visual order inside dialogs. |
| 9.3 | Desktop app: Row 1 is the OS title bar (macOS traffic-light spacer 68 px, Windows caption buttons 46 px wide); drag regions never cover buttons. |
| 9.4 | Minimum window 1280 × 720 must show the full menubar (horizontal scroll allowed, no wrap) and a usable canvas. |

## 10. Implementation rules (CSS)

| # | Rule |
|---|---|
| 10.1 | Styling comes from `src/01_offline_tailwind.css` (a hand-kept Tailwind subset). **Any Tailwind arbitrary class** (`text-[…]`, `min-w-[…]`, `hover:bg-[…]`, `z-[…]` …) used in HTML/JS **must be defined there** **[QA S2.13 — `node tools/css_class_audit.js`]**. Add the rule in the "UI-CSS-1" block, or use an existing class / CSS token. |
| 10.2 | Prefer tokens and named component classes (`.simide-dlg`, `.simide-pop`, `.mb-sep`) over new one-off arbitrary values. |
| 10.3 | `.hidden` always wins over display helpers. |
| 10.4 | After a CSS change: bump `?v=`, rebuild the bundle, run full QA, and check the three themes. |

## 11. Review checklist (copy into the report)
- [ ] Uses an existing place for the action (no duplicate control).
- [ ] Sizes/spacing on the 4 px grid; button 28 px; text ≥ floor.
- [ ] Semantic colour + text/icon; works in Classic CAD, Dark Pro, Light Pro.
- [ ] Dialog: explicit z-index, Esc, primary bottom-right, footer visible.
- [ ] English EPLAN wording; glossary terms.
- [ ] `node tools/css_class_audit.js` → 0; `node run_full_simide_qa.js` → exit 0.
