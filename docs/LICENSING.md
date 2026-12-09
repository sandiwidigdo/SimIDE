# Licensing model (FND-11, Request 166)

SimIDE follows an **open-core model like Wokwi**: reusable building blocks are open source under MIT, the product is
proprietary. Wokwi publishes its engines and part drawings (avr8js, rp2040js, wokwi-elements) under MIT while the
simulator/IDE is a licensed product. SimIDE differs in one point chosen by the owner: **the product has no free tier —
every use needs a paid license.**

| Part | Paths | License |
| :--- | :--- | :--- |
| Host firmware shims | `assets/hostsim/` | MIT (`assets/hostsim/LICENSE`) |
| Pure core modules | `src/modules/*.mjs` | MIT (`src/modules/LICENSE`) |
| Everything else: studio UI (`src/*.js`, `simide_studio*.html`), bridge (`simide_bridge.py`, `bridge_parts/`), desktop app, launchers, tools, QA, docs, examples | all other paths | Proprietary, paid license (`LICENSE`) |
| Third-party code | `assets/vendor/`, `vendor_packages/`, captures marked `wokwi-elements@1.9.2` | Own licenses (`NOTICE`) |

## Rules for agents and contributors
- Code in an MIT path must not import or depend on proprietary code (dependency direction core → UI already holds: `src/modules` imports nothing from `src/*.js`). Moving code into an MIT path publishes it under MIT — needs the owner's approval.
- New third-party code: record name, version, license and source in `NOTICE` and a `VENDOR.json`; only permissive licenses (MIT, BSD, Apache-2.0, MPL-2.0 unmodified) without approval.
- Wokwi part drawings stay attributed (MIT notice kept in `src/02b_wokwi_offline_svgs.js`).

## Open items
- **Commercial license agreement (EULA) text**: not written yet; have it drafted or reviewed by a lawyer before any distribution. Until then `LICENSE` grants no rights at all. This document is not legal advice.
- **Repository visibility (P183, owner decision 9 Dec 2026): public.** The whole source is visible and can be forked on GitHub (GitHub's Terms of Service let other users view and fork public repositories on GitHub); outside that, the proprietary `LICENSE` still applies — the repository is source-visible, not open source. Only `assets/hostsim/` and `src/modules/` are MIT.
- **Publishing the MIT parts** as separate public repositories/packages (like `wokwi/avr8js`): roadmap item LIC-OSS, `DEFERRED` (P167). The MIT code is already readable in the public main repository; the item now only covers separate repos / packages.
- **Protection while the repository is public (advice, not legal advice):** copyright still applies but cannot be enforced technically. Options recorded in P167: keep the product repo private and publish only the MIT parts (not chosen in P183), ship the built app with an EULA; record the copyright and register the "SimIDE" trademark at DJKI; use a CLA for outside contributors; for visible product code prefer a standard source-available license (BSL 1.1, PolyForm Noncommercial) over custom text.
