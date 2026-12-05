---
name: ecad-ui-style-governance
description: Establish and enforce EPLAN-style desktop CAD/ECAD UI consistency across menubars, dialogs, popovers, and settings panels in offline web apps. Use when auditing UI/UX for duplicate controls, unifying menubar heights and gaps, building a MutationObserver auto-styler for modals, designing compact component popovers with mode-scoped rows, creating tree-categorized Settings dialogs, or writing runtime QA gates for UI style rules.
---
# ECAD UI Style Governance

Enforce a single-source, high-density desktop CAD/ECAD visual system across menubars, modals, popovers, and settings dialogs without relying on external CSS CDNs or uncompiled utility classes.

## When to Use

- Auditing a complex desktop web app or ECAD workbench for duplicate buttons, conflicting status badges, or redundant menu items.
- Standardizing a 1-row or 2-row menubar with uniform button heights, icon sizing, separators, and group spacing.
- Unifying heterogeneous modal dialogs and floating popovers into one consistent theme.
- Moving scattered user/project settings out of action sidebars into a dedicated categorized Settings dialog.
- Preventing CSS specificity bugs and missing arbitrary utility classes in offline Tailwind/CSS builds.

## Steps

### 1. Create a Single-Source UI Style Spec

Write a concise `UI_STYLE_RULES.md` document that defines exact numeric geometry and behavioral rules, and pair it with a runtime QA suite that measures computed DOM geometry:

- **Menubar geometry:** Fix every menubar button height (e.g., `28px`) inside a fixed row height (e.g., `38px`), enforce uniform gaps (`8px`) between all elements including group separators, and use hairline CSS separators (`.mb-sep`: `1px x 16px`) with zero margin rather than text pipe characters.
- **Icon-only action buttons:** Size primary icon buttons uniformly (e.g., `32px x 28px`, `18px` SVG icon, no inline text, full label in `title` and `aria-label`). Keep Help visually distinct (e.g., blue circle `?` with transparent border/background and subtle hover fill).
- **Single status source:** Display each live status (such as ERC warnings/faults) in one clickable menubar button backed by a single update function that drives both the button text/color and the detailed Verify panel so verdicts never contradict each other.

### 2. Enforce Offline CSS Reliability

- Never rely on arbitrary Tailwind bracket classes (`h-[28px]`, `w-[820px]`, `z-[9500]`) when shipping a precompiled offline CSS subset, because uncompiled arbitrary classes silently fail to apply and shrink buttons or hide dialogs behind canvases.
- Define menubar sizing, spacing, modal overlays, and popover styles in explicit CSS classes in the offline stylesheet (plus critical inline fallbacks if needed).
- Guarantee visibility utility precedence: add explicit overrides like `.hidden.pro-ico-lead { display: none !important; }` whenever helper display classes (`inline-block`, `flex`) could beat `.hidden`.

### 3. Auto-Style All Modals via MutationObserver

Instead of manually retrofitting dozens of legacy dialogs:

1. Define shared modal classes: `.simide-dlg-overlay` (55% dark backdrop), `.simide-dlg` (4px radius, crisp slate border, sans-serif 12px body), and `.simide-dlg-title` (semibold title bar).
2. Install a lightweight `MutationObserver` in the core utility module that watches for any fixed full-viewport overlay (`fixed inset-0` or `position:fixed;inset:0`) and automatically attaches the dialog classes to the overlay, card container, and first-child title bar (when it contains no inputs or buttons).
3. Place primary/close actions at the bottom-right footer with 3px button radius and bind `Escape` to close.

### 4. Separate Settings from Action Panels

- Move passive configuration controls (display theme, simulation engine, page frame/paper defaults, project abbreviations) into a single **Settings** dialog opened from a menubar gear icon.
- Structure the dialog with a left category tree (`User > Display / Simulation`, `Project > Pages & sheets / Abbreviations`) and right-hand content pane that applies and saves changes immediately without a separate Apply step.
- Keep sidebars focused exclusively on navigation and direct actions.

### 5. Build Compact, Mode-Scoped Popovers

- Attach a shared `.simide-pop` class to every floating popover and context menu.
- Lay out property rows with aligned fixed-width labels (e.g., `62px`), combine power/telemetry status into one summary block, render pin lists compactly with full details in tooltips, and tuck secondary actions as small buttons at the bottom-right.
- Hide mode-specific controls when irrelevant (for example, hide page-assignment, function-text, and mechanical-link rows when in physical Wiring view; hide the schematic page bar in Wiring view).

### 6. Audit for Single Control per Action

1. Extract and group every `onclick` / action handler across the HTML shell to spot duplicate triggers.
2. Remove redundant tab strips, duplicate Undo/Redo/Verify items from canvas overflow menus, and duplicate "Back" buttons (keep one contextual breadcrumb when inside a sub-view).
3. Replace hardcoded example-project diagnostic strings with generic runtime metrics (connected nets, device count, active firmware filename).

## Verification

- Run a headless browser UI geometry test asserting menubar button height (`28px`), inter-element gap (`8px`), single ERC button verdict matching the Verify panel, modal classes applied by `MutationObserver`, and mode-scoped popover visibility.

## Gotchas

- Offline Tailwind bundles only contain classes present when the CSS was built; always verify computed pixel sizes (`getBoundingClientRect()`) in a real headless browser rather than trusting HTML class names.
- Never let a `.hidden` element remain visible because of an adjacent component class declaring `display: inline-block` or `display: flex`.
- Exclude icon-only header buttons (like Help or Settings) from generic `.tab-btn` class resets so their custom circular/frameless styling is preserved.

## Gotchas (UI language & offline CSS)

- **One UI language, enforced by QA:** write the language rule and a terminology glossary (EPLAN/ELCAD register: Page, Device tag, Connection point, Interruption point, Check run, Sub-assembly) into the UI style doc, then add a scanner that flags distinctive words of the other language in string literals and HTML text (skip comments, regex/parsing lines, and lines marked as firmware/user data). Run it as a static QA check so mixed-language text cannot come back. Split a large translation by file between parallel workers and have each report old → new strings that tests match on.
- **Tailwind arbitrary classes in an offline/subset CSS:** classes like `z-[9999]` or `text-[9.5px]` only work if the offline stylesheet defines them; a modal without z-index renders behind editor gutters. Set stacking with an explicit `style.zIndex` for JS-built dialogs, gate `z-[N]` usage against the CSS in QA, and verify "on top" at runtime with `document.elementFromPoint` at several points of the dialog.
- **Audit every arbitrary class, not just z-index:** extract `prefix-[value]` tokens (with variants like `hover:`) from class contexts in HTML/JS, escape them the CSS way (`text-\[9\.5px\]`, `hover\:bg-\[\#334155\]:hover`) and check each selector exists in the offline CSS; fail QA on any miss. Generate the missing rules mechanically (text → type scale with a legibility floor, glow shadows → the theme's flat `--shadow` token) instead of hand-writing them, then run the full runtime QA because dormant classes now start applying (menubar heights, dialog min-widths).
- **Keep two UI docs with distinct jobs:** a rulebook (principles, tokens, type scale, interaction, message and accessibility rules, review checklist, each rule tagged with its QA id) and a component-spec file with concrete pixel values; say which wins on conflict.
