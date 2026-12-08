import "./02c_wokwi_pin_catalog_and_layout.js";
import { currentSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { DEFAULT_EPLAN_SCHEM_COORDS, WOKWI_DIRECT_NATURAL_SIZES, WOKWI_NATIVE_PIN_INFO, buildFullMcuPins, getBoardProportionalSpec, getWokwiDirectEffectiveLayout, isWokwiDirectPart, resolveCanonicalPinForPart } from "./02c_wokwi_pin_catalog_and_layout.js";
import { isSchematicSymbolMode, setCanvasViewMode, syncSynchronizedViewToolbarUi } from "./03e_canvas_erc_crossprobe.js";
import { syncDiagramJsonTextFromSchematic } from "./04_json_sync_and_firmware_sim.js";
import { openComponentPopover } from "./03d_canvas_component_popovers.js";
import { getIecDesignatorForPart, showToast } from "./03_canvas_svg_and_wiring.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { SIMIDE_REPORT_PAGE_ORDER } from "./03k_iec_annotations.js";
import { renderProjectSchematicSubTab, renderProjectTreeSidebar } from "./05b_project_tree_sidebar.js";
import { isSchematicPartLocked } from "./03c_canvas_wire_router.js";
import { pushSchematicHistory } from "./06_cad_paper_layout_and_custom_parts.js";
import { firstCircuitPageId, isCircuitPage } from "./modules/design_export.mjs";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_IEC_SYMBOL;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_IEC_SYMBOL":
      SIMIDE_IEC_SYMBOL = value;
      break;
  }
  return value;
}
Object.assign(window, { ensureSchematicPagesInitialized, getSchematicPages, getActiveSchemPageId, getActiveSchemPageObj, getPartSchemPageId, getSchemPageObjById, getSchemPageNumber, getVisiblePartsForSchematicMode, isConnectionCrossPageInSchematic, setActiveSchemPageId, createNewSchematicPage, movePartToSchematicPage, renameSchematicPage, isWiringDerivedSchematicPart, getWiringDerivedPartsOnPage, canDeleteSchematicPage, deleteSchematicPage, resolveSchematicModePartOverlaps, ensureSchematicModePositionsInitialized, getIecSchematicEffectiveLayout, getEffectivePartLayout });
Object.defineProperties(window, {
  PART_CATALOG_SPECS: { configurable: true, get: () => PART_CATALOG_SPECS, set: (v) => simideWindowValue("PART_CATALOG_SPECS", v) },
});
// SimIDE Studio — Module 02d: multi-page schematic engine, schematic-mode layout, PART_CATALOG_SPECS.
// P140 MOD-2: split out of src/02 without changes; loads right after src/02 (classic script, shared global scope).
    // ========================================================================
    // MULTI-PAGE ELECTRICAL SCHEMATIC ENGINE (IEC 61082-1 / EPLAN STYLE)
    // Allows dividing a complex schematic into multiple pages in Schematic Mode
    // while keeping 100% of components & netlists synchronized with Wiring View!
    // ========================================================================
    export function ensureSchematicPagesInitialized(schemObj = null) {
      const schem = schemObj || currentSchematic;
      if (!schem || typeof schem !== "object") return [];
      if (!Array.isArray(schem.schemPages) || schem.schemPages.length === 0) {
        schem.schemPages = [
          { id: "page_1", num: 1, title: "Page 1 — Main Circuit" }
        ];
      }
      // P102: report pages in IEC 61355 / EPLAN document order (front matter, circuit diagrams, back matter) — stable,
      // the user's order of circuit pages is kept. Ranks: window.SIMIDE_REPORT_PAGE_ORDER (src/03k).
      const RK = SIMIDE_REPORT_PAGE_ORDER;
      if (RK && schem.schemPages.some(pg => pg && pg.kind)) {
        const rk = pg => (pg && Object.prototype.hasOwnProperty.call(RK, pg.kind || "")) ? RK[pg.kind || ""] : RK[""];
        const sorted = schem.schemPages.map((pg, i) => ({ pg, i })).sort((a, b) => (rk(a.pg) - rk(b.pg)) || (a.i - b.i)).map(x => x.pg);
        // in place: callers may hold a reference to schem.schemPages (e.g. delete / splice right after this call)
        if (sorted.some((pg, i) => pg !== schem.schemPages[i])) schem.schemPages.splice(0, sorted.length, ...sorted);
      }
      schem.schemPages.forEach((pg, idx) => {
        pg.num = idx + 1;
        if (!pg.id) pg.id = `page_${idx + 1}`;
        if (!pg.title) pg.title = `Page ${idx + 1}`;
      });
      const validIds = new Set(schem.schemPages.map(pg => pg.id));
      const firstId = schem.schemPages[0].id;
      const partFallbackId = firstCircuitPageId(schem.schemPages); // IEC-G1: a device without a page never lands on Cover / ToC
      if (!schem.activeSchemPageId || !validIds.has(schem.activeSchemPageId)) {
        if (typeof simState === "object" && simState && simState.activeSchemPageId && validIds.has(simState.activeSchemPageId)) {
          schem.activeSchemPageId = simState.activeSchemPageId;
        } else {
          schem.activeSchemPageId = firstId;
        }
      }
      if (typeof simState === "object" && simState) {
        simState.activeSchemPageId = schem.activeSchemPageId;
      }
      if (Array.isArray(schem.parts)) {
        schem.parts.forEach(p => {
          if (!p) return;
          p.attrs = p.attrs || {};
          const rawPid = p.schemPageId || p.attrs.schemPageId || partFallbackId;
          const cleanPid = validIds.has(rawPid) ? rawPid : partFallbackId;
          p.schemPageId = cleanPid;
          p.attrs.schemPageId = cleanPid;
        });
      }
      return schem.schemPages;
    }
    window.ensureSchematicPagesInitialized = ensureSchematicPagesInitialized;

    export function getSchematicPages(schemObj = null) {
      return ensureSchematicPagesInitialized(schemObj || currentSchematic);
    }
    window.getSchematicPages = getSchematicPages;

    export function getActiveSchemPageId(schemObj = null) {
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      if (!pages.length) return "page_1";
      return schem.activeSchemPageId || pages[0].id;
    }
    window.getActiveSchemPageId = getActiveSchemPageId;

    export function getActiveSchemPageObj(schemObj = null) {
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      const actId = getActiveSchemPageId(schem);
      return pages.find(pg => pg.id === actId) || pages[0] || { id: "page_1", num: 1, title: "Page 1 — Main Circuit" };
    }
    window.getActiveSchemPageObj = getActiveSchemPageObj;

    export function getPartSchemPageId(part, schemObj = null) {
      if (!part) return "page_1";
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      const firstId = firstCircuitPageId(pages); // IEC-G1: never a report page (cover, ToC, lists)
      const raw = part.schemPageId || part.attrs?.schemPageId || firstId;
      return pages.some(pg => pg.id === raw) ? raw : firstId;
    }
    window.getPartSchemPageId = getPartSchemPageId;

    export function getSchemPageObjById(pageId, schemObj = null) {
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      return pages.find(pg => pg.id === pageId) || pages[0] || { id: "page_1", num: 1, title: "Page 1 — Main Circuit" };
    }
    window.getSchemPageObjById = getSchemPageObjById;

    export function getSchemPageNumber(pageId, schemObj = null) {
      const pg = getSchemPageObjById(pageId, schemObj);
      return pg ? (pg.num || 1) : 1;
    }
    window.getSchemPageNumber = getSchemPageNumber;

    export function getVisiblePartsForSchematicMode(schemObj = null, forceMode = null, forcePageId = null) {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return [];
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (!isSchem) return schem.parts;
      ensureSchematicPagesInitialized(schem);
      const targetPageId = forcePageId || getActiveSchemPageId(schem);
      return schem.parts.filter(p => getPartSchemPageId(p, schem) === targetPageId);
    }
    window.getVisiblePartsForSchematicMode = getVisiblePartsForSchematicMode;

    export function isConnectionCrossPageInSchematic(conn, schemObj = null) {
      const schem = schemObj || currentSchematic;
      if (!conn || !schem || !Array.isArray(schem.parts)) return false;
      const [fromRef, toRef] = conn;
      const [fId] = String(fromRef || "").split(":");
      const [tId] = String(toRef || "").split(":");
      const pA = schem.parts.find(p => p.id === fId);
      const pB = schem.parts.find(p => p.id === tId);
      if (!pA || !pB) return false;
      return getPartSchemPageId(pA, schem) !== getPartSchemPageId(pB, schem);
    }
    window.isConnectionCrossPageInSchematic = isConnectionCrossPageInSchematic;

    export function setActiveSchemPageId(pageId, schemObj = null, switchModeToSchem = true) {
      const schem = schemObj || currentSchematic;
      if (!schem) return "page_1";
      const pages = ensureSchematicPagesInitialized(schem);
      const found = pages.find(pg => pg.id === pageId) || pages[0];
      if (!found) return "page_1";
      schem.activeSchemPageId = found.id;
      if (typeof simState === "object" && simState) {
        simState.activeSchemPageId = found.id;
      }
      if (switchModeToSchem && typeof isSchematicSymbolMode === "function" && !isSchematicSymbolMode()) {
        if (typeof setCanvasViewMode === "function") {
          setCanvasViewMode("schematic");
          return found.id;
        }
      }
      if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
      if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
      if (typeof syncSynchronizedViewToolbarUi === "function") syncSynchronizedViewToolbarUi();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
      return found.id;
    }
    window.setActiveSchemPageId = setActiveSchemPageId;
    window.selectSchematicPage = function(pageId) {
      return setActiveSchemPageId(pageId, currentSchematic, true);
    };

    export function createNewSchematicPage(customTitle = "", schemObj = null) {
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      const nextNum = pages.length + 1;
      let newId = `page_${nextNum}`;
      if (pages.some(pg => pg.id === newId)) {
        newId = `page_${nextNum}_${Date.now().toString(36).slice(-3)}`;
      }
      const cleanTitle = String(customTitle || "").trim() || `Page ${nextNum} — Sub-Circuit`;
      const newPage = {
        id: newId,
        num: nextNum,
        title: cleanTitle
      };
      pages.push(newPage);
      if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
      if (typeof syncSynchronizedViewToolbarUi === "function") syncSynchronizedViewToolbarUi();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
      return newPage;
    }
    window.createNewSchematicPage = createNewSchematicPage;

    export function movePartToSchematicPage(partId, targetPageId, newPageTitle = "", options = {}) {
      const schem = options.schematic || currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return null;
      const part = schem.parts.find(p => p.id === partId);
      if (!part) return null;
      const pages = ensureSchematicPagesInitialized(schem);
      const reportTarget = pages.find(pg => pg.id === targetPageId && !isCircuitPage(pg));
      if (reportTarget) { // IEC-G1: report pages are generated, devices stay on circuit pages
        if (typeof showToast === "function" && !options.silent) showToast(`"${reportTarget.title}" is a report page — devices can only be placed on circuit pages.`, "warning");
        return null;
      }
      if (typeof pushSchematicHistory === "function" && !options.skipHistory) {
        pushSchematicHistory(`Move ${part.id} to Schematic Page`);
      }
      let targetPage = null;
      if (targetPageId === "__new__" || (!pages.some(pg => pg.id === targetPageId) && newPageTitle)) {
        targetPage = createNewSchematicPage(newPageTitle, schem);
      } else {
        targetPage = pages.find(pg => pg.id === targetPageId) || pages.find(isCircuitPage) || pages[0];
      }
      if (!targetPage) return null;

      const prevPageId = getPartSchemPageId(part, schem);
      part.schemPageId = targetPage.id;
      part.attrs = part.attrs || {};
      part.attrs.schemPageId = targetPage.id;

      // Clear custom schematic route on wires connected to this part so cross-page / new-page routing updates cleanly
      if (Array.isArray(schem.connections)) {
        const prefix = `${part.id}:`;
        schem.connections.forEach(c => {
          if (c && c[4] && (String(c[0]).startsWith(prefix) || String(c[1]).startsWith(prefix))) {
            delete c[4].schemCustomRoute;
            delete c[4].schemLocked; // a route on another page no longer applies
          }
        });
      }

      // If moved to a page where it overlaps another part on that page, resolve overlaps on that page
      resolveSchematicModePartOverlaps(schem, 84, 72);

      if (options.followToPage) {
        schem.activeSchemPageId = targetPage.id;
        if (typeof simState === "object" && simState) simState.activeSchemPageId = targetPage.id;
      }

      if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
      if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
      if (typeof syncSynchronizedViewToolbarUi === "function") syncSynchronizedViewToolbarUi();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();

      if (!options.keepPopoverOpen && prevPageId !== targetPage.id && !options.followToPage) {
        const pop = (typeof document !== "undefined") ? document.getElementById("componentPopover") : null;
        if (pop) pop.classList.add("hidden");
        if (typeof simState === "object" && simState) simState.selectedPartId = null;
      } else if (options.keepPopoverOpen && typeof openComponentPopover === "function") {
        openComponentPopover(part.id, null, true);
      }

      if (typeof showToast === "function" && !options.silent) {
        showToast(
          `📄 Moved "${part.label || part.id}" to ${targetPage.title} (P.${targetPage.num}) — Cross-page connections linked via -DT:Pin / P.${targetPage.num} & synced with Wiring View!`,
          "info"
        );
      }
      return targetPage;
    }
    window.movePartToSchematicPage = movePartToSchematicPage;

    export function renameSchematicPage(pageId, newTitle, schemObj = null) {
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      const pg = pages.find(x => x.id === pageId);
      if (!pg) return false;
      const clean = String(newTitle || "").trim();
      if (!clean) return false;
      pg.title = clean;
      if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
      if (typeof syncSynchronizedViewToolbarUi === "function") syncSynchronizedViewToolbarUi();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
      if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
      return true;
    }
    window.renameSchematicPage = renameSchematicPage;

    export function isWiringDerivedSchematicPart(part) {
      if (!part || typeof part !== "object") return false;
      if (part.nonWiring === true || part.schematicOnly === true) return false;
      if (part.attrs && (part.attrs.nonWiring === "1" || part.attrs.nonWiring === true || part.attrs.schematicOnly === "1" || part.attrs.schematicOnly === true)) return false;
      const t = String(part.type || "").toLowerCase();
      if (t.startsWith("annotation-") || t === "viewport" || t === "sheet-viewport") return false;
      return true;
    }
    window.isWiringDerivedSchematicPart = isWiringDerivedSchematicPart;

    export function getWiringDerivedPartsOnPage(pageId, schemObj = null) {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return [];
      ensureSchematicPagesInitialized(schem);
      return schem.parts.filter(p => isWiringDerivedSchematicPart(p) && getPartSchemPageId(p, schem) === pageId);
    }
    window.getWiringDerivedPartsOnPage = getWiringDerivedPartsOnPage;

    export function canDeleteSchematicPage(pageId, schemObj = null) {
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      if (pages.length <= 1) {
        return {
          allowed: false,
          reason: "last_page",
          wiringCount: getWiringDerivedPartsOnPage(pageId, schem).length,
          message: "At least one schematic page is required; the last page cannot be deleted."
        };
      }
      const pg = pages.find(x => x.id === pageId);
      if (!pg) {
        return { allowed: false, reason: "not_found", wiringCount: 0, message: "Page not found." };
      }
      const wiringParts = getWiringDerivedPartsOnPage(pageId, schem);
      if (wiringParts.length > 0) {
        return {
          allowed: false,
          reason: "has_wiring_parts",
          wiringCount: wiringParts.length,
          message: `Page "${pg.title}" cannot be deleted: it contains ${wiringParts.length} schematic device(s) derived from Wiring. Move or delete them first.`
        };
      }
      return { allowed: true, reason: "ok", wiringCount: 0, message: "" };
    }
    window.canDeleteSchematicPage = canDeleteSchematicPage;

    export function deleteSchematicPage(pageId, schemObj = null) {
      const schem = schemObj || currentSchematic;
      const pages = ensureSchematicPagesInitialized(schem);
      const check = canDeleteSchematicPage(pageId, schem);
      if (!check.allowed) {
        if (typeof showToast === "function") {
          showToast(`⚠️ ${check.message}`, "warn");
        }
        return false;
      }
      const idx = pages.findIndex(x => x.id === pageId);
      if (idx === -1) return false;
      if (typeof pushSchematicHistory === "function") {
        pushSchematicHistory("Delete Schematic Page");
      }
      const removed = pages.splice(idx, 1)[0];
      const vpCount = Array.isArray(removed.viewports) ? removed.viewports.length : 0;
      pages.forEach((pg, i) => { pg.num = i + 1; });
      const fallbackId = pages[0].id;
      // Remove any non-Wiring / schematic-only items assigned solely to the deleted page
      if (Array.isArray(schem.parts)) {
        schem.parts = schem.parts.filter(p => !( !isWiringDerivedSchematicPart(p) && (p.schemPageId === removed.id || (p.attrs && p.attrs.schemPageId === removed.id)) ));
      }
      if (schem.activeSchemPageId === removed.id) {
        schem.activeSchemPageId = fallbackId;
        if (typeof simState === "object" && simState) simState.activeSchemPageId = fallbackId;
      }
      resolveSchematicModePartOverlaps(schem, 84, 72);
      if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
      if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
      if (typeof syncSynchronizedViewToolbarUi === "function") syncSynchronizedViewToolbarUi();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
      if (typeof showToast === "function") {
        showToast(`🗑️ Deleted "${removed.title}"${vpCount ? ` (beserta ${vpCount} viewport)` : ""}.`, "info");
      }
      return true;
    }
    window.deleteSchematicPage = deleteSchematicPage;

    // Request 52: symbols move in whole 4 mm grid steps (IEC 61082 / EPLAN) so connection points stay on the grid
    export function simideCeilToSymbolGrid(v) {
      const g = (SIMIDE_IEC_SYMBOL && SIMIDE_IEC_SYMBOL.grid) || 32;
      return Math.ceil(Math.round(v) / g) * g;
    }
    export function resolveSchematicModePartOverlaps(schemObj = null, minGapX = 96, minGapY = 84) {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return;
      ensureSchematicPagesInitialized(schem);
      const parts = schem.parts;
      // P87: never move a locked device (part lock 🔒 or an end of a locked conductor, Request 53) — move the other one
      const locked = p => typeof isSchematicPartLocked === "function" && isSchematicPartLocked(p, "schematic");
      for (let pass = 0; pass < 16; pass++) {
        let moved = false;
        for (let i = 0; i < parts.length; i++) {
          for (let j = i + 1; j < parts.length; j++) {
            const pa = parts[i], pb = parts[j];
            if (getPartSchemPageId(pa, schem) !== getPartSchemPageId(pb, schem)) continue;
            const ea = getIecSchematicEffectiveLayout(pa) || { w: pa.w || 220, h: pa.h || 120 };
            const eb = getIecSchematicEffectiveLayout(pb) || { w: pb.w || 220, h: pb.h || 120 };
            const ax1 = Number(pa.schemLeft) || 0, ay1 = Number(pa.schemTop) || 0;
            const ax2 = ax1 + ea.w, ay2 = ay1 + ea.h;
            const bx1 = Number(pb.schemLeft) || 0, by1 = Number(pb.schemTop) || 0;
            const bx2 = bx1 + eb.w, by2 = by1 + eb.h;
            const ox = Math.min(ax2, bx2) - Math.max(ax1, bx1);
            const oy = Math.min(ay2, by2) - Math.max(ay1, by1);
            if (ox > -minGapX && oy > -minGapY) {
              const la = locked(pa), lb = locked(pb);
              if (la && lb) continue; // both pinned: leave them (Check run / page fit report the overlap)
              const needX = ox + minGapX;
              const needY = oy + minGapY;
              moved = true;
              if (needY <= needX * 1.25) {
                if ((by1 >= ay1 && !lb) || la) {
                  pb.schemTop = simideCeilToSymbolGrid(ay2 + minGapY);
                  if (pb.attrs) pb.attrs.schemTop = String(pb.schemTop);
                } else {
                  pa.schemTop = simideCeilToSymbolGrid(by2 + minGapY);
                  if (pa.attrs) pa.attrs.schemTop = String(pa.schemTop);
                }
              } else {
                if ((bx1 >= ax1 && !lb) || la) {
                  pb.schemLeft = simideCeilToSymbolGrid(ax2 + minGapX);
                  if (pb.attrs) pb.attrs.schemLeft = String(pb.schemLeft);
                } else {
                  pa.schemLeft = simideCeilToSymbolGrid(bx2 + minGapX);
                  if (pa.attrs) pa.attrs.schemLeft = String(pa.schemLeft);
                }
              }
            }
          }
        }
        if (!moved) break;
      }
    }
    window.resolveSchematicModePartOverlaps = resolveSchematicModePartOverlaps;

    export function ensureSchematicModePositionsInitialized(schemObj = null) {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return;
      schem.parts.forEach((p, idx) => {
        if (!Number.isFinite(Number(p.schemLeft)) || !Number.isFinite(Number(p.schemTop))) {
          if (p.attrs && Number.isFinite(Number(p.attrs.schemLeft)) && Number.isFinite(Number(p.attrs.schemTop))) {
            p.schemLeft = Number(p.attrs.schemLeft);
            p.schemTop = Number(p.attrs.schemTop);
          } else if (DEFAULT_EPLAN_SCHEM_COORDS[p.id]) {
            p.schemLeft = DEFAULT_EPLAN_SCHEM_COORDS[p.id].left;
            p.schemTop = DEFAULT_EPLAN_SCHEM_COORDS[p.id].top;
          } else {
            p.schemLeft = Math.round((Number(p.left) || (60 + (idx % 4) * 320)));
            p.schemTop = Math.round((Number(p.top) || (40 + Math.floor(idx / 4) * 210)));
          }
        }
        // Automatically migrate legacy overlapping default coords (e.g., mcc_load_panel top=190 overlapping tb_pwr_dist bottom=220)
        if (p.id === "mcc_load_panel" && !(typeof isSchematicPartLocked === "function" && isSchematicPartLocked(p, "schematic")) && Number(p.schemTop) < 300) {
          p.schemLeft = DEFAULT_EPLAN_SCHEM_COORDS.mcc_load_panel.left;
          p.schemTop = DEFAULT_EPLAN_SCHEM_COORDS.mcc_load_panel.top;
          if (p.attrs) { p.attrs.schemLeft = String(p.schemLeft); p.attrs.schemTop = String(p.schemTop); }
        }
        if (p.id === "relay_pumps" && !(typeof isSchematicPartLocked === "function" && isSchematicPartLocked(p, "schematic")) && Number(p.schemTop) < 520) {
          p.schemLeft = DEFAULT_EPLAN_SCHEM_COORDS.relay_pumps.left;
          p.schemTop = DEFAULT_EPLAN_SCHEM_COORDS.relay_pumps.top;
          if (p.attrs) { p.attrs.schemLeft = String(p.schemLeft); p.attrs.schemTop = String(p.schemTop); }
        }
        if (p.id === "mcu1" && !(typeof isSchematicPartLocked === "function" && isSchematicPartLocked(p, "schematic")) && Number(p.schemTop) < 280) {
          p.schemLeft = DEFAULT_EPLAN_SCHEM_COORDS.mcu1.left;
          p.schemTop = DEFAULT_EPLAN_SCHEM_COORDS.mcu1.top;
          if (p.attrs) { p.attrs.schemLeft = String(p.schemLeft); p.attrs.schemTop = String(p.schemTop); }
        }
      });
      resolveSchematicModePartOverlaps(schem, 84, 72);
    }
    window.ensureSchematicModePositionsInitialized = ensureSchematicModePositionsInitialized;

    // IEC symbol standard (Request 49): plane units at 8 units per mm on a 1:1 page frame. ISO 3098 text height h is
    // the CAPITAL height (~0.72 of the font em), so em = h / 0.72: 2.5 mm -> 28 units, 3.5 mm -> 39, 1.8 mm minimum -> 20.
    window.SIMIDE_IEC_SYMBOL = simideBind__("SIMIDE_IEC_SYMBOL", Object.freeze({ grid: 32, lead: 16, header: 56, charW: 16.8, centerGap: 160, minBodyW: 224, centerMinW: 160, centerMinH: 96,
      textPin: 28, textTag: 39, textName: 28, textMin: 20, capRatio: 0.72 })); // 4 mm grid · 2 mm lead · h 2.5 / 3.5 mm · floor 1.8 mm
    export function getIecSchematicEffectiveLayout(part) {
      if (!part) return null;
      const pid = String(part.id || "");
      const t = String(part.type || "").toLowerCase();

      // Collect all pins needed by this part (from part.pins + any active schematic connections)
      const basePins = Array.isArray(part.pins) && part.pins.length > 0 ? part.pins.slice() : [];
      const seenNames = new Set(basePins.map(p => String(p.name)));
      if (typeof currentSchematic === "object" && currentSchematic && Array.isArray(currentSchematic.connections)) {
        currentSchematic.connections.forEach(c => {
          [c[0], c[1]].forEach(ref => {
            const [rId, rPin] = String(ref || "").split(":");
            if (rId === pid && rPin && !seenNames.has(rPin)) {
              const canon = resolveCanonicalPinForPart(part, rPin, basePins);
              if (canon) {
                seenNames.add(rPin);
              } else {
                seenNames.add(rPin);
                basePins.push({ name: rPin, side: "right", offset: 24, desc: `Pin ${rPin}` });
              }
            }
          });
        });
      }

      // Helper to build exact boundary pin list from side groups
      // IEC 61082 / ISO 3098 symbol geometry (Request 49): pins on a 4 mm grid (32 plane units at 8 units/mm),
      // pin designations 2.5 mm (20 units), device tag 3.5 mm in a header row; the box grows with pin count and label
      // length so nothing overlaps. w / h from the caller are minimums only. Constants: window.SIMIDE_IEC_SYMBOL.
      function buildBoundarySpec(w, h, sideGroups) {
        const K = SIMIDE_IEC_SYMBOL;
        const G = K.grid, LEAD = K.lead, HEAD = K.header, CH = K.charW;
        const L = sideGroups.left || [], R = sideGroups.right || [], T = sideGroups.top || [], B = sideGroups.bottom || [];
        const maxLen = list => list.reduce((m, p) => Math.max(m, String(p.name || "").length), 0);
        const rows = Math.max(L.length, R.length);
        const vertLabel = Math.max(maxLen(T), maxLen(B)) * CH; // top / bottom labels are vertical
        let headW = 0;
        try { const d = (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(part) : null;
          if (d) headW = 16 + (String(d.code || "").length + 1) * K.textTag * 0.62 + String(d.family || "").length * K.textName * 0.6 + 8; } catch (e) { headW = 0; }
        const bodyW = Math.max(K.minBodyW, headW, maxLen(L) * CH + maxLen(R) * CH + K.centerGap, Math.max(T.length, B.length) * G + G);
        // SYMBOL TEXT RULE (P49): the box is sized from its TEXT — header (tag + function text), pin-label columns and the
        // rotated top/bottom label bands — plus a free centre area (K.centerMinW x K.centerMinH) for the pictogram, so no
        // text ever covers the part drawing or another text.
        const bands = (T.length ? vertLabel + G / 2 : 0) + (B.length ? vertLabel + G / 2 : 0);
        const bodyH = Math.max(HEAD + Math.max(rows, 1) * G + bands, HEAD + bands + K.centerMinH);
        const snap = v => Math.ceil(v / G) * G;
        const bw = snap(Math.max(bodyW, (Number(w) || 0) - 2 * LEAD)), bh = snap(Math.max(bodyH, (Number(h) || 0) - 2 * LEAD, HEAD + G));
        w = bw + 2 * LEAD; h = bh + 2 * LEAD;
        const topBand = T.length ? vertLabel + G / 2 : 0;
        const outPins = [];
        const add = (p, side, x, y, off) => outPins.push({ name: p.name, side, offset: off, x, y, isExactXY: true, desc: p.desc || `Terminal ${p.name}` });
        L.forEach((p, i) => { const y = LEAD + HEAD + topBand + G / 2 + i * G; add(p, "left", 0, y, y); });
        R.forEach((p, i) => { const y = LEAD + HEAD + topBand + G / 2 + i * G; add(p, "right", w, y, y); });
        T.forEach((p, i) => { const x = LEAD + G + i * G; add(p, "top", x, 0, x); });
        B.forEach((p, i) => { const x = LEAD + G + i * G; add(p, "bottom", x, h, x); });
        return { w, h, w0: w, h0: h, rot: 0, isWokwiDirect: true, isIecSchematic: true, pins: outPins };
      }

      // 1. Ultrasonic Sensors (us1, us2, AJ-SR04M, HC-SR04): 4 Right-Side IEC Terminals (VCC, TRIG, ECHO, GND)
      if (t.includes("aj-sr04m") || t.includes("hc-sr04")) {
        return buildBoundarySpec(212, 116, {
          right: [
            { name: "VCC",  desc: "1: +5V Supply" },
            { name: "TRIG", desc: "2: Trigger / RX Input" },
            { name: "ECHO", desc: "3: Echo / TX Output" },
            { name: "GND",  desc: "4: Common 0V Ground" }
          ]
        });
      }

      // 2. Switches (Flow, Float/Radar, Pressure): 2 Right-Side IEC Terminals (OUT, GND)
      if (t.includes("slide-switch")) {
        return buildBoundarySpec(188, 84, {
          right: [
            { name: "OUT", desc: "14: NO Signal Contact" },
            { name: "GND", desc: "13: Common Ground Return" }
          ]
        });
      }

      // 3. LM2596 DC-DC Buck Converter (buck_5v / buck_3v3): Left = VIN_PLUS/VIN_GND, Right = VOUT/VOUT_GND
      if (t.includes("lm2596") || t.includes("stepdown")) {
        const is3v3 = /3[.,]?3/.test(String(part.attrs && part.attrs.vout || "")) || (part.pins || []).some(hp => hp.name === "VOUT_3V3");
        const voutPinName = is3v3 ? "VOUT_3V3" : ((part.pins || []).some(hp => hp.name === "VOUT+") ? "VOUT+" : "VOUT_5V");
        const voutLabel = part.attrs?.vout || (is3v3 ? "3.3V" : "5.0V");
        return buildBoundarySpec(236, 104, {
          left: [
            { name: "VIN_PLUS", desc: "1: DC Input + (IN+)" },
            { name: "VIN_GND",  desc: "2: DC Input - (IN-)" }
          ],
          right: [
            { name: voutPinName, desc: `3: Regulated ${voutLabel} (OUT+)` },
            { name: "VOUT_GND",  desc: "4: Regulated 0V (OUT-)" }
          ]
        });
      }

      // 3B. HW-532 / LR7843 Opto-Isolated MOSFET Driver (mosfet_fan): Left = Control/Power In, Right = Load Out
      if (t.includes("lr7843") || t.includes("mosfet")) {
        return buildBoundarySpec(236, 128, {
          left: [
            { name: "PWM",     desc: "1: PWM Trigger In (GPIO6)" },
            { name: "GND_IN",  desc: "2: Control Ground (0V)" },
            { name: "GND_OUT", desc: "3: Power Ground (- 0V)" }
          ],
          right: [
            { name: "V_PLUS",  desc: "4: +12VDC Supply / Load V+" },
            { name: "LOAD",    desc: "5: Switched Drain Output (LOAD-)" }
          ]
        });
      }

      // 3C. 12VDC Cooling Fan (fan_esp32): Left = V_PLUS / LOAD_NEG
      if (t === "part-dc-cooling-fan") {
        return buildBoundarySpec(196, 104, {
          left: [
            { name: "V_PLUS",   desc: "1: +12VDC Fan Positive (M+)" },
            { name: "LOAD_NEG", desc: "2: Switched Fan Negative (M-)" }
          ]
        });
      }

      // 4. 4-Channel Logic Level Shifter (level_shifter): Left = HV (5V), Right = LV (3.3V)
      if (t.includes("level-shifter")) {
        const leftPins = [];
        const rightPins = [];
        basePins.forEach(p => {
          const nm = String(p.name || "");
          if (nm.startsWith("LV")) rightPins.push(p);
          else leftPins.push(p);
        });
        return buildBoundarySpec(236, 142, {
          left: leftPins.length ? leftPins : [
            { name: "HV_5V", desc: "HV +5V Reference" },
            { name: "GND",   desc: "Common Ground (0V)" },
            { name: "HV_TX", desc: "HV1 Ch1 (5V)" },
            { name: "HV_RX", desc: "HV2 Ch2 (5V)" }
          ],
          right: rightPins.length ? rightPins : [
            { name: "LV_3V3", desc: "LV +3.3V Reference" },
            { name: "LV_DI",  desc: "LV1 Ch1 (3.3V)" },
            { name: "LV_RO",  desc: "LV2 Ch2 (3.3V)" }
          ]
        });
      }

      // 5. UART TTL to RS485 Converter (rs485_mod): Left = TTL (VCC, DI_IN, RO_OUT, GND), Right = Differential Bus (BUS_A, BUS_B)
      if (t.includes("rs485")) {
        const leftPins = [];
        const rightPins = [];
        basePins.forEach(p => {
          const nm = String(p.name || "");
          if (nm.startsWith("BUS_") || nm === "A" || nm === "B" || nm === "EARTH_GND") rightPins.push(p);
          else leftPins.push(p);
        });
        return buildBoundarySpec(236, 122, {
          left: leftPins.length ? leftPins : [
            { name: "VCC",    desc: "+5V Supply" },
            { name: "DI_IN",  desc: "TTL TXD / DI" },
            { name: "RO_OUT", desc: "TTL RXD / RO" },
            { name: "GND",    desc: "TTL Ground 0V" }
          ],
          right: rightPins.length ? rightPins : [
            { name: "BUS_A", desc: "RS-485 A+ Non-Inverting" },
            { name: "BUS_B", desc: "RS-485 B- Inverting" }
          ]
        });
      }

      // 6. 8-Channel 5V Relay Module with Optocoupler (relay_pumps) & MCC Load Panel (mcc_load_panel)
      if (t === "simide-relay-module") {
        const topPins = [];
        const botPins = [];
        basePins.forEach(p => {
          if (p.side === "top" || /^(NO|COM|NC)\d+$/i.test(p.name)) topPins.push(p);
          else botPins.push(p);
        });
        const w = Math.max(540, topPins.length * 22 + 44);
        return buildBoundarySpec(w, 176, { top: topPins, bottom: botPins });
      }
      if (t === "part-mcc-load-panel") {
        const w = Math.max(540, basePins.length * 36 + 44);
        return buildBoundarySpec(w, 108, { bottom: basePins });
      }

      // 7. Operator Pushbutton & Pilot Station (btn_panel): Standard EPLAN Left-Side Terminal Block
      if (t.includes("operator-panel")) {
        return buildBoundarySpec(248, Math.max(168, basePins.length * 24 + 44), {
          left: basePins
        });
      }

      // 8. SSD1306 OLED Display (oled1) & DS1307/DS3231 RTC (rtc1): All pins on Left side
      if (t.includes("ssd1306") || t.includes("ds1307") || t.includes("ds3231")) {
        return buildBoundarySpec(220, Math.max(116, basePins.length * 22 + 44), {
          left: basePins
        });
      }

      // 9. Main MCU (mcu1) & ESP32 Bridge (esp_bridge): Standard EPLAN PLC Black-Box (Inputs on Left, Outputs on Right)
      if (t.includes("arduino") || t.includes("esp32")) {
        const leftPins = [];
        const rightPins = [];
        const inputPinSet = new Set(["VIN_5V", "GND_IN", "5V", "3.3V", "3V3", "VIN", "22", "23", "24", "25", "19", "2", "3", "4", "18", "5", "GND_L", "A0", "A1", "A2", "A3", "A4", "A5", "RX", "RX0", "RX4", "TX3", "20", "21", "IO20"]);
        basePins.forEach(p => {
          const nm = String(p.name || "");
          if (t.includes("esp32")) {
            // Put power & RS485/LV pins that connect to left-side modules on the left of ESP32-C3 (-U2)
            if (["5V", "GND", "3V3", "RX4", "TX3", "4", "3", "RX16", "TX17", "DE4"].includes(nm)) {
              leftPins.push(p);
            } else {
              rightPins.push(p);
            }
          } else if (inputPinSet.has(nm) || p.side === "left" || p.side === "top") {
            leftPins.push(p);
          } else {
            rightPins.push(p);
          }
        });
        if (leftPins.length === 0 && rightPins.length > 2) {
          const half = Math.ceil(rightPins.length / 2);
          leftPins.push(...rightPins.splice(0, half));
        } else if (rightPins.length === 0 && leftPins.length > 2) {
          const half = Math.floor(leftPins.length / 2);
          rightPins.push(...leftPins.splice(half));
        }
        const maxSideCount = Math.max(leftPins.length, rightPins.length, 4);
        const h = Math.max(156, maxSideCount * 22 + 48);
        const w = t.includes("mega") ? 280 : 228;
        return buildBoundarySpec(w, h, { left: leftPins, right: rightPins });
      }

      // 9B. DIN-Rail Power Distribution Terminal Strip (tb_pwr_dist / -X1):
      // Orient pins toward their target zones so left/bottom targets never U-turn around -X1 body!
      if (t.includes("terminal-strip") || t.includes("pwr-dist") || (t.includes("terminal") && !!(part.attrs && (part.attrs.busMode || part.attrs.busGroups)))) {
        const leftPins = [];
        const rightPins = [];
        basePins.forEach(p => {
          const nm = String(p.name || "");
          // V5_RLY / GND_RLY feed right-zone/RTC/OLED; US1/US2/IN/MCU/AUX face left toward buck_5v, us1, us2, mcu1
          if (nm.includes("RLY") || nm.includes("OUT") || nm.includes("RTC") || nm.includes("OLED")) {
            rightPins.push(p);
          } else {
            leftPins.push(p);
          }
        });
        if (rightPins.length === 0 && leftPins.length > 4) {
          rightPins.push(...leftPins.splice(Math.ceil(leftPins.length / 2)));
        }
        const maxLR = Math.max(leftPins.length, rightPins.length, 4);
        const h = Math.max(184, maxLR * 20 + 48);
        return buildBoundarySpec(248, h, { left: leftPins, right: rightPins });
      }

      // 10. Generic / Sub-Assembly / Power Supply / Terminal Strip
      const sideGroups = { left: [], right: [], top: [], bottom: [] };
      basePins.forEach(p => {
        const s = ["left", "right", "top", "bottom"].includes(p.side) ? p.side : "right";
        sideGroups[s].push(p);
      });
      const maxLR = Math.max(sideGroups.left.length, sideGroups.right.length);
      const maxTB = Math.max(sideGroups.top.length, sideGroups.bottom.length);
      const w = Math.max(part.w || 228, maxTB * 26 + 48, (sideGroups.left.length && sideGroups.right.length) ? 248 : 220);
      const h = Math.max(part.h || 104, maxLR * 22 + 48);
      return buildBoundarySpec(w, h, sideGroups);
    }
    window.getIecSchematicEffectiveLayout = getIecSchematicEffectiveLayout;

    export function getEffectivePartLayout(part) {
      if (!part) return { w: 185, h: 105, pins: [] };
      // 0. In Synchronized IEC 60617 / EPLAN Schematic Symbol Mode, use standard schematic boundary pins!
      if (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode()) {
        const iecLayout = getIecSchematicEffectiveLayout(part);
        if (iecLayout) return iecLayout;
      }
      // 1. In "Actual Part (Wokwi)" mode, use the 1:1 native Wokwi `element.pinInfo` geometry!
      if (isWokwiDirectPart(part)) {
        const directLayout = getWokwiDirectEffectiveLayout(part);
        if (directLayout) return directLayout;
      }

      // 2. Otherwise ("Bounding Box" mode or custom/industrial part), use perimeter bounding box pins
      const pType = String(part.type || "");
      const isMcu = part.id === "mcu1" || part.id === "esp_bridge" || pType.includes("arduino") || pType.includes("esp32") || pType.includes("pico") || pType.includes("nucleo") || pType.includes("stm32") || pType.includes("attiny");
      const forceFull = Boolean(simState.showAllBoardPins) || Boolean(part.attrs && part.attrs.showAllPins === "1");

      if (isMcu) {
        const propSpec = getBoardProportionalSpec(pType);
        let rot = ((Number(part.rotate ?? part.attrs?.rotate) || 0) % 360 + 360) % 360;
        if (rot === 0 && part.w && part.h && part.w < part.h && propSpec.w > propSpec.h) {
          rot = 270;
          part.rotate = 270;
          part.attrs = part.attrs || {};
          part.attrs.rotate = "270";
        }
        const isRot90 = (rot === 90 || rot === 270);
        const targetW = isRot90 ? propSpec.h : propSpec.w;
        const targetH = isRot90 ? propSpec.w : propSpec.h;
        if (part.w !== targetW || part.h !== targetH) {
          const oldW = part.w || targetW;
          const oldH = part.h || targetH;
          part.w = targetW;
          part.h = targetH;
          if (!Array.isArray(part.pins) || part.pins.length === 0) {
            part.pins = buildFullMcuPins(pType, targetW, targetH);
          } else {
            (part.pins || []).forEach(p => {
              const isTB = (p.side === "top" || p.side === "bottom");
              const rawOff = (typeof p.offset === "number" && !Number.isNaN(p.offset))
                ? p.offset
                : (isTB ? (Number(p.x) || 24) : (Number(p.y) || 24));
              if (isTB) {
                p.offset = Math.max(12, Math.min(targetW - 12, Math.round((rawOff / oldW) * targetW)));
              } else {
                p.offset = Math.max(12, Math.min(targetH - 12, Math.round((rawOff / oldH) * targetH)));
              }
            });
          }
        }
      }

      const basePins = (part.pins || []).map((p, idx) => {
        const side = p.side || "bottom";
        const isTB = (side === "top" || side === "bottom");
        const rawOff = (typeof p.offset === "number" && !Number.isNaN(p.offset))
          ? p.offset
          : (isTB ? (Number(p.x) || (20 + idx * 14)) : (Number(p.y) || (20 + idx * 14)));
        return Object.assign({}, p, { side, offset: Math.round(rawOff * 10) / 10 });
      });
      // Ensure no two pins on the same side have the exact same offset in bbox mode
      const seenSideOffsets = new Set();
      basePins.forEach(p => {
        let off = p.offset;
        while (seenSideOffsets.has(p.side + ":" + Math.round(off))) {
          off += 10;
        }
        p.offset = off;
        seenSideOffsets.add(p.side + ":" + Math.round(off));
      });
      const existingNames = new Set(basePins.map(p => p.name));
      const connectedPinNames = new Set();

      const activeConns = (currentSchematic && Array.isArray(currentSchematic.connections)) ? currentSchematic.connections : [];
      activeConns.forEach(conn => {
        if (!Array.isArray(conn)) return;
        [conn[0], conn[1]].forEach(ep => {
          const [pid, pname] = String(ep || "").split(":");
          if (pid === part.id && pname) {
            connectedPinNames.add(pname);
            if (!existingNames.has(pname)) {
              const canon = resolveCanonicalPinForPart(part, pname, basePins);
              if (canon) {
                connectedPinNames.add(canon.name);
                existingNames.add(pname);
              } else {
                existingNames.add(pname);
                const botPins = basePins.filter(bp => bp.side === "bottom");
                const nextOff = Math.min((part.w || 220) - 18, 24 + botPins.length * 22);
                basePins.push({ name: pname, side: "bottom", offset: nextOff, desc: `Pin ${pname}` });
              }
            }
          }
        });
      });

      if (simState.wiringFromPin && simState.wiringFromPin.key) {
        const [wpid, wpname] = String(simState.wiringFromPin.key).split(":");
        if (wpid === part.id && wpname) connectedPinNames.add(wpname);
      }

      if (!isMcu) {
        return { w: part.w || 185, h: part.h || 105, pins: basePins, isWokwiDirect: false };
      }

      const propSpec = getBoardProportionalSpec(pType);
      const effW = part.w || propSpec.w;
      const effH = part.h || propSpec.h;

      const isC3SuperMini = pType.includes("esp32-c3") || pType.includes("supermini") || (part.id === "esp_bridge" && !pType.includes("devkit-v1"));
      const showAllMcuPins = forceFull || isC3SuperMini || Boolean(simState.wiringFromPin) || connectedPinNames.size === 0;
      if (!showAllMcuPins) {
        const activePins = basePins.filter(p => connectedPinNames.has(p.name));
        return { w: effW, h: effH, pins: activePins, isWokwiDirect: false };
      }

      if (basePins.length >= 16) {
        return { w: effW, h: effH, pins: basePins, isWokwiDirect: false };
      }

      return {
        w: effW,
        h: effH,
        isWokwiDirect: false,
        pins: buildFullMcuPins(pType, effW, effH)
      };
    }
    window.getEffectivePartLayout = getEffectivePartLayout;

    export const PART_CATALOG_SPECS = {
      "part-industrial-contactor": {
        label: "3-Phase AC Contactor + Aux NO/NC",
        w: 245, h: 155,
        attrs: { coilVolt: "220VAC/24VDC", energized: "0", trip: "0", model: "Schneider LC1D18" },
        pins: [
          { name: "A1", side: "left", offset: 28, desc: "Coil A1 (+ / Line Control)" },
          { name: "A2", side: "left", offset: 56, desc: "Coil A2 (- / Neutral)" },
          { name: "13", side: "left", offset: 95, desc: "Aux Contact 13 (NO, make)" },
          { name: "21", side: "left", offset: 128, desc: "Aux Contact 21 (NC, break)" },
          { name: "L1", side: "top", offset: 55, desc: "Main Power L1 (R)" },
          { name: "L2", side: "top", offset: 120, desc: "Main Power L2 (S)" },
          { name: "L3", side: "top", offset: 185, desc: "Main Power L3 (T)" },
          { name: "T1", side: "bottom", offset: 55, desc: "Motor Load T1 (U)" },
          { name: "T2", side: "bottom", offset: 120, desc: "Motor Load T2 (V)" },
          { name: "T3", side: "bottom", offset: 185, desc: "Motor Load T3 (W)" },
          { name: "14", side: "right", offset: 95, desc: "Aux Contact 14 (NO, make)" },
          { name: "22", side: "right", offset: 128, desc: "Aux Contact 22 (NC, break)" }
        ]
      },
      "part-dc-dc-stepdown": {
        label: "Step-Down DC-to-DC Buck (LM2596)",
        w: 210, h: 102,
        attrs: { vin: "12.0", vout: "5.0", enabled: "1", chip: "LM2596S" },
        pins: [
          { name: "VIN_PLUS", side: "left", offset: 14, desc: "Input DC + (4.5V..40V)" },
          { name: "VIN_GND", side: "left", offset: 91, desc: "Input GND (-)" },
          { name: "VOUT_5V", side: "right", offset: 14, desc: "Regulated Output DC + (1.25V..35V)" },
          { name: "VOUT_GND", side: "right", offset: 91, desc: "Output GND (-)" }
        ]
      },
      "part-dcdc-stepdown": {
        label: "LM2596S Step-Down Buck Converter",
        w: 210, h: 102,
        attrs: { vin: "12.0", vout: "5.0", enabled: "1", ic: "LM2596S" },
        pins: [
          { name: "VIN_PLUS", side: "left", offset: 14, desc: "Input DC + (4.5V..40V)" },
          { name: "VIN_GND", side: "left", offset: 91, desc: "Input GND (-)" },
          { name: "VOUT_5V", side: "right", offset: 14, desc: "Regulated Output DC + (1.25V..35V)" },
          { name: "VOUT_GND", side: "right", offset: 91, desc: "Output GND (-)" }
        ]
      },
      "part-lr7843-mosfet": {
        label: "HW-532 / LR7843 Opto-Isolated MOSFET Driver (Black PCB)",
        w: 220, h: 112,
        attrs: { model: "HW-532 / LR7843", opto: "EL817 / PC817", pcbColor: "black", activeHigh: "1" },
        pins: [
          { name: "V_PLUS", side: "left", offset: 20.5, desc: "Blue Terminal Top Screw: V+ (+12V..24V Supply & Load +)" },
          { name: "LOAD", side: "left", offset: 52.5, desc: "Blue Terminal Middle Screw: LOAD (Switched Low-Side Drain)" },
          { name: "GND_OUT", side: "left", offset: 84.5, desc: "Blue Terminal Bottom Screw: GND (- 0V Power Ground)" },
          { name: "PWM", side: "right", offset: 45.5, desc: "Green Terminal Top Screw: PWM / Trigger Input (Active HIGH)" },
          { name: "GND_IN", side: "right", offset: 64.5, desc: "Green Terminal Bottom Screw: Control GND (0V)" }
        ]
      },
      "part-dc-cooling-fan": {
        label: "12V DC Brushless Cooling Fan (ESP32-C3 Enclosure)",
        w: 116, h: 116,
        attrs: { volt: "12.0V", currentA: "0.18", rpm: "3200" },
        pins: [
          { name: "V_PLUS", side: "right", offset: 34, desc: "Fan +12VDC Positive Lead (Red)" },
          { name: "LOAD_NEG", side: "right", offset: 82, desc: "Fan Switched Negative Lead (Blue/Black)" }
        ]
      },
      "part-logic-level-shifter": {
        label: "Logic Level Shifter 4-Ch (5V ⇄ 3.3V)",
        w: 235, h: 150,
        attrs: { hv: "5.0", lv: "3.3", mode: "BI-DIRECTIONAL BSS138" },
        pins: [
          { name: "HV", side: "left", offset: 22, desc: "High Voltage Ref (5V Mega)" },
          { name: "HV1", side: "left", offset: 48, desc: "Channel 1 High Side (5V)" },
          { name: "HV2", side: "left", offset: 72, desc: "Channel 2 High Side (5V)" },
          { name: "HV3", side: "left", offset: 96, desc: "Channel 3 High Side (5V)" },
          { name: "HV4", side: "left", offset: 120, desc: "Channel 4 High Side (5V)" },
          { name: "GND", side: "bottom", offset: 115, desc: "Common Ground (GND)" },
          { name: "LV", side: "right", offset: 22, desc: "Low Voltage Ref (3.3V ESP32)" },
          { name: "LV1", side: "right", offset: 48, desc: "Channel 1 Low Side (3.3V)" },
          { name: "LV2", side: "right", offset: 72, desc: "Channel 2 Low Side (3.3V)" },
          { name: "LV3", side: "right", offset: 96, desc: "Channel 3 Low Side (3.3V)" },
          { name: "LV4", side: "right", offset: 120, desc: "Channel 4 Low Side (3.3V)" }
        ]
      },
      "part-rs485-max485": {
        label: "MAX485 TTL-to-RS485 Transceiver",
        w: 210, h: 125,
        attrs: { baud: "115200" },
        pins: [
          { name: "RO", side: "left", offset: 25, desc: "Receiver Output (to MCU RX)" },
          { name: "RE", side: "left", offset: 50, desc: "Receiver Enable (Active LOW)" },
          { name: "DE", side: "left", offset: 75, desc: "Driver Enable (Active HIGH)" },
          { name: "DI", side: "left", offset: 100, desc: "Driver Input (from MCU TX)" },
          { name: "VCC", side: "right", offset: 25, desc: "VCC 5V" },
          { name: "B", side: "right", offset: 55, desc: "RS485 Differential B (-)" },
          { name: "A", side: "right", offset: 80, desc: "RS485 Differential A (+)" },
          { name: "GND", side: "right", offset: 105, desc: "Ground" }
        ]
      },
      "simide-pump-motor": {
        label: "Industrial Water Pump (1/3-Phase Motor)",
        w: 205, h: 115,
        attrs: { running: "0", flowLpm: "45.0" },
        pins: [
          { name: "L", side: "left", offset: 35, desc: "Supply Line / Contactor T1" },
          { name: "N", side: "left", offset: 70, desc: "Neutral / T2" },
          { name: "PE", side: "bottom", offset: 100, desc: "Protective Earth Ground" },
          { name: "FLOW_OUT", side: "right", offset: 55, desc: "Discharge Pipe Port" }
        ]
      },
      "simide-solenoid-valve": {
        label: "Solenoid Valve 24VDC / 220VAC",
        w: 195, h: 105,
        attrs: { open: "0" },
        pins: [
          { name: "IN+", side: "left", offset: 35, desc: "Coil + / Relay NO" },
          { name: "GND", side: "left", offset: 70, desc: "Coil - / Neutral" },
          { name: "PIPE", side: "right", offset: 52, desc: "Valve Fluid Port" }
        ]
      },
      "part-power-supply": {
        label: "Industrial Power Supply (24V/12V/5V)",
        w: 215, h: 120,
        attrs: { v24: "24.0", v12: "12.0", v5: "5.0" },
        pins: [
          { name: "AC_L", side: "left", offset: 40, desc: "220VAC Line" },
          { name: "AC_N", side: "left", offset: 80, desc: "220VAC Neutral" },
          { name: "24V+", side: "right", offset: 25, desc: "+24VDC Output" },
          { name: "12V+", side: "right", offset: 50, desc: "+12VDC Output" },
          { name: "5V+", side: "right", offset: 75, desc: "+5VDC Output" },
          { name: "GND", side: "right", offset: 100, desc: "DC Common Ground (0V)" }
        ]
      },
      "simide-hc-sr04": {
        label: "HC-SR04 Ultrasonic Sensor",
        w: 185, h: 115,
        attrs: { distance: "95", waterLevelCm: "165", tankHeightCm: "260" },
        pins: [
          { name: "VCC", side: "bottom", offset: 30, desc: "VCC 5V" },
          { name: "TRIG", side: "bottom", offset: 75, desc: "Trigger Input" },
          { name: "ECHO", side: "bottom", offset: 120, desc: "Echo Output" },
          { name: "GND", side: "bottom", offset: 160, desc: "Ground" }
        ]
      },
      "simide-aj-sr04m": {
        label: "AJ-SR04M Waterproof Ultrasonic (Separate Driver Module & Probe)",
        w: 205, h: 132,
        attrs: { distance: "95", waterLevelCm: "165", tankHeightCm: "260", sensorModel: "AJ-SR04M", cableLenM: "2.5" },
        pins: [
          { name: "VCC", side: "bottom", offset: 28, desc: "VCC +5V Power" },
          { name: "TRIG", side: "bottom", offset: 78, desc: "Trigger Input (RX)" },
          { name: "ECHO", side: "bottom", offset: 128, desc: "Echo Output (TX)" },
          { name: "GND", side: "bottom", offset: 178, desc: "Ground 0V" }
        ]
      },
      "simide-dht22": {
        label: "DHT22 Temp & Humidity Sensor",
        w: 185, h: 115,
        attrs: { temperature: "28.5", humidity: "65.0" },
        pins: [
          { name: "VCC", side: "bottom", offset: 45, desc: "VCC 3.3V..5V" },
          { name: "SDA", side: "bottom", offset: 95, desc: "Digital Data Signal" },
          { name: "GND", side: "bottom", offset: 145, desc: "Ground" }
        ]
      },
      "board-ds18b20": {
        label: "DS18B20 Waterproof Temp Sensor",
        w: 185, h: 105,
        attrs: { temperature: "34.2" },
        pins: [
          { name: "GND", side: "bottom", offset: 45, desc: "Ground" },
          { name: "DQ", side: "bottom", offset: 95, desc: "1-Wire Data (DQ)" },
          { name: "VDD", side: "bottom", offset: 145, desc: "VDD 3.3V..5V" }
        ]
      },
      "part-sub-assembly": {
        label: "Custom Hierarchical Sub-Assembly Module",
        w: 255, h: 175,
        attrs: { subModule: "custom" },
        pins: [
          { name: "VCC_5V", side: "left", offset: 32, desc: "+5V / +24V Supply Input" },
          { name: "GND_0V", side: "left", offset: 72, desc: "Common Ground (0V)" },
          { name: "IN_1", side: "left", offset: 112, desc: "Control Input 1" },
          { name: "IN_2", side: "left", offset: 148, desc: "Control Input 2" },
          { name: "OUT_1", side: "right", offset: 55, desc: "Actuator / Signal Output 1" },
          { name: "OUT_2", side: "right", offset: 115, desc: "Actuator / Signal Output 2" }
        ]
      },
      "part-operator-panel": {
        label: "Operator Pushbutton & Pilot Station (Horizontal v1)",
        w: 300, h: 245,
        attrs: { node: "MEGA_1" },
        pins: [
          { name: "A0", side: "top", offset: 32, desc: "OLED Page / Alarm ACK Pushbutton (Pin A0)" },
          { name: "A1", side: "top", offset: 80, desc: "AUTO / MANUAL Selector Pushbutton (Pin A1)" },
          { name: "A2", side: "top", offset: 128, desc: "Manual Pump A Pushbutton (Pin A2)" },
          { name: "A3", side: "top", offset: 176, desc: "Manual Pump B Pushbutton (Pin A3)" },
          { name: "A4", side: "top", offset: 224, desc: "Manual Submersible Pushbutton (Pin A4)" },
          { name: "GND", side: "top", offset: 270, desc: "Operator Station Common Ground (0V)" }
        ]
      },
      "part-operator-panel-vertical": {
        label: "Operator Pushbutton & Pilot Station (Vertical Door)",
        w: 235, h: 365,
        attrs: { node: "MEGA_1", layout: "vertical" },
        pins: [
          { name: "A0", side: "top", offset: 28, desc: "OLED Page / Alarm ACK Pushbutton (Pin A0)" },
          { name: "A1", side: "top", offset: 66, desc: "AUTO / MANUAL Selector Pushbutton (Pin A1)" },
          { name: "A2", side: "top", offset: 104, desc: "Manual Pump A Pushbutton (Pin A2)" },
          { name: "A3", side: "top", offset: 142, desc: "Manual Pump B Pushbutton (Pin A3)" },
          { name: "A4", side: "top", offset: 180, desc: "Manual Submersible Pushbutton (Pin A4)" },
          { name: "GND", side: "top", offset: 212, desc: "Operator Station Common Ground (0V)" }
        ]
      },
      "part-terminal-block": {
        label: "Customizable Barrier Terminal Strip (+5V / GND Bus)",
        w: 195, h: 145,
        attrs: { strip: "TB-1", poles: "8", busMode: "split_5v_gnd", busGroups: "V5_1,V5_2,V5_3,V5_4;GND_1,GND_2,GND_3,GND_4" },
        pins: [
          { name: "V5_1", side: "left", offset: 28, desc: "+5V Parallel Bus Terminal 1" },
          { name: "V5_2", side: "left", offset: 58, desc: "+5V Parallel Bus Terminal 2" },
          { name: "GND_1", side: "left", offset: 92, desc: "0V GND Parallel Bus Terminal 1" },
          { name: "GND_2", side: "left", offset: 122, desc: "0V GND Parallel Bus Terminal 2" },
          { name: "V5_3", side: "right", offset: 28, desc: "+5V Parallel Bus Terminal 3" },
          { name: "V5_4", side: "right", offset: 58, desc: "+5V Parallel Bus Terminal 4" },
          { name: "GND_3", side: "right", offset: 92, desc: "0V GND Parallel Bus Terminal 3" },
          { name: "GND_4", side: "right", offset: 122, desc: "0V GND Parallel Bus Terminal 4" }
        ]
      },
      "simide-ssd1306": {
        label: "SH1106 128x64 I2C OLED (0x3C)",
        w: 285, h: 225,
        attrs: { i2cAddr: "0x3C", driver: "SH1106" },
        pins: [
          { name: "GND", side: "top", offset: 45, desc: "OLED Ground (0V)" },
          { name: "VCC", side: "top", offset: 105, desc: "OLED VCC (+5V)" },
          { name: "SCL", side: "top", offset: 175, desc: "I2C Clock (Pin 21)" },
          { name: "SDA", side: "top", offset: 240, desc: "I2C Data (Pin 20)" }
        ]
      },
      "simide-lcd1602": {
        label: "LCD 16x2 I2C Display",
        w: 220, h: 115,
        attrs: { i2cAddr: "0x27" },
        pins: [
          { name: "GND", side: "left", offset: 25, desc: "Ground" },
          { name: "VCC", side: "left", offset: 50, desc: "VCC 5V" },
          { name: "SDA", side: "left", offset: 75, desc: "I2C SDA" },
          { name: "SCL", side: "left", offset: 100, desc: "I2C SCL" }
        ]
      },
      "simide-lcd2004": {
        label: "LCD 20x4 I2C Display",
        w: 235, h: 125,
        attrs: { i2cAddr: "0x27" },
        pins: [
          { name: "GND", side: "left", offset: 25, desc: "Ground" },
          { name: "VCC", side: "left", offset: 55, desc: "VCC 5V" },
          { name: "SDA", side: "left", offset: 80, desc: "I2C SDA" },
          { name: "SCL", side: "left", offset: 105, desc: "I2C SCL" }
        ]
      },
      "simide-relay-module": {
        label: "Relay Module (Customizable 1–16 Ch)",
        w: 240, h: 220,
        attrs: { mode: "ACTIVE_LOW", channels: "1", pinLayoutVer: "4" },
        pins: [
          { name: "GND", side: "bottom", offset: 48, desc: "Ground (0V)" },
          { name: "IN1", side: "bottom", offset: 84, desc: "CH1 Trigger Input (IN1)" },
          { name: "VCC", side: "bottom", offset: 120, desc: "VCC (+5V Opto / Coil Supply)" },
          { name: "NO1", side: "top", offset: 96, desc: "CH1 Normally Open (NO1)" },
          { name: "COM1", side: "top", offset: 120, desc: "CH1 Common Terminal (COM1)" },
          { name: "NC1", side: "top", offset: 144, desc: "CH1 Normally Closed (NC1)" }
        ]
      },
      "simide-slide-switch": {
        label: "Flow / Radar / Pressure Switch",
        w: 195, h: 70,
        attrs: { value: "0" },
        pins: [
          { name: "VCC", side: "left", offset: 22, desc: "Terminal 1 / Pull-up" },
          { name: "OUT", side: "right", offset: 22, desc: "Switch Output Signal" },
          { name: "GND", side: "right", offset: 48, desc: "Ground Return (0V)" }
        ]
      },
      "simide-ntc-temperature-sensor": {
        label: "NTC Temperature Sensor",
        w: 190, h: 105,
        attrs: { temperature: "26.0" },
        pins: [
          { name: "VCC", side: "bottom", offset: 40, desc: "VCC +5V/3.3V" },
          { name: "OUT", side: "bottom", offset: 95, desc: "Analog Output" },
          { name: "GND", side: "bottom", offset: 150, desc: "Ground (0V)" }
        ]
      },
      "simide-mpu6050": {
        label: "MPU6050 6-Axis Accel & Gyro",
        w: 215, h: 115,
        attrs: {},
        pins: [
          { name: "VCC", side: "bottom", offset: 25, desc: "VCC +3.3V/5V" },
          { name: "GND", side: "bottom", offset: 68, desc: "Ground (0V)" },
          { name: "SCL", side: "bottom", offset: 112, desc: "I2C Clock" },
          { name: "SDA", side: "bottom", offset: 155, desc: "I2C Data" },
          { name: "INT", side: "bottom", offset: 192, desc: "Interrupt Out" }
        ]
      },
      "simide-pir-motion-sensor": {
        label: "PIR Motion Sensor (HC-SR501)",
        w: 190, h: 110,
        attrs: {},
        pins: [
          { name: "VCC", side: "bottom", offset: 40, desc: "VCC +5V" },
          { name: "OUT", side: "bottom", offset: 95, desc: "Digital Trigger Out" },
          { name: "GND", side: "bottom", offset: 150, desc: "Ground (0V)" }
        ]
      },
      "simide-photoresistor-sensor": {
        label: "LDR Photoresistor Sensor",
        w: 195, h: 110,
        attrs: {},
        pins: [
          { name: "VCC", side: "bottom", offset: 28, desc: "VCC +5V/3.3V" },
          { name: "GND", side: "bottom", offset: 75, desc: "Ground (0V)" },
          { name: "DO", side: "bottom", offset: 122, desc: "Digital Threshold Out" },
          { name: "AO", side: "bottom", offset: 168, desc: "Analog Light Out" }
        ]
      },
      "simide-hx711": {
        label: "HX711 Load Cell Amplifier",
        w: 205, h: 115,
        attrs: {},
        pins: [
          { name: "VCC", side: "left", offset: 22, desc: "VCC +5V" },
          { name: "SCK", side: "left", offset: 48, desc: "Serial Clock" },
          { name: "DT", side: "left", offset: 74, desc: "Serial Data Out" },
          { name: "GND", side: "left", offset: 98, desc: "Ground (0V)" },
          { name: "E+", side: "right", offset: 25, desc: "Excitation +" },
          { name: "E-", side: "right", offset: 50, desc: "Excitation -" },
          { name: "A-", side: "right", offset: 75, desc: "Signal -" },
          { name: "A+", side: "right", offset: 98, desc: "Signal +" }
        ]
      },
      "simide-ky-040": {
        label: "KY-040 Rotary Encoder",
        w: 195, h: 115,
        attrs: {},
        pins: [
          { name: "CLK", side: "bottom", offset: 25, desc: "Output A (CLK)" },
          { name: "DT", side: "bottom", offset: 62, desc: "Output B (DT)" },
          { name: "SW", side: "bottom", offset: 100, desc: "Pushbutton Switch" },
          { name: "VCC", side: "bottom", offset: 138, desc: "VCC +5V" },
          { name: "GND", side: "bottom", offset: 172, desc: "Ground (0V)" }
        ]
      },
      "simide-analog-joystick": {
        label: "Analog 2-Axis Joystick",
        w: 195, h: 115,
        attrs: {},
        pins: [
          { name: "GND", side: "bottom", offset: 25, desc: "Ground (0V)" },
          { name: "VCC", side: "bottom", offset: 62, desc: "VCC +5V" },
          { name: "VRX", side: "bottom", offset: 100, desc: "Analog X-Axis" },
          { name: "VRY", side: "bottom", offset: 138, desc: "Analog Y-Axis" },
          { name: "SW", side: "bottom", offset: 172, desc: "Center Button" }
        ]
      },
      "simide-ili9341": {
        label: "ILI9341 2.8 TFT SPI Display",
        w: 245, h: 140,
        attrs: {},
        pins: [
          { name: "VCC", side: "top", offset: 25, desc: "VCC +3.3V/5V" },
          { name: "GND", side: "top", offset: 55, desc: "Ground (0V)" },
          { name: "CS", side: "top", offset: 85, desc: "SPI Chip Select" },
          { name: "RST", side: "top", offset: 115, desc: "Reset" },
          { name: "DC", side: "top", offset: 145, desc: "Data/Command" },
          { name: "MOSI", side: "top", offset: 175, desc: "SPI MOSI" },
          { name: "SCK", side: "top", offset: 205, desc: "SPI Clock" },
          { name: "MISO", side: "top", offset: 230, desc: "SPI MISO" }
        ]
      },
      "simide-tm1637-7segment": {
        label: "TM1637 4-Digit 7-Segment",
        w: 205, h: 105,
        attrs: {},
        pins: [
          { name: "CLK", side: "right", offset: 22, desc: "Clock Input" },
          { name: "DIO", side: "right", offset: 45, desc: "Data I/O" },
          { name: "VCC", side: "right", offset: 68, desc: "VCC +5V" },
          { name: "GND", side: "right", offset: 90, desc: "Ground (0V)" }
        ]
      },
      "simide-servo": {
        label: "Servo Motor (SG90 / MG996R)",
        w: 190, h: 110,
        attrs: {},
        pins: [
          { name: "PWM", side: "left", offset: 28, desc: "PWM Control Signal (Orange)" },
          { name: "V+", side: "left", offset: 55, desc: "VCC +5V Power (Red)" },
          { name: "GND", side: "left", offset: 82, desc: "Ground 0V (Brown)" }
        ]
      },
      "simide-stepper-motor": {
        label: "Stepper Motor Bipolar NEMA17",
        w: 205, h: 120,
        attrs: {},
        pins: [
          { name: "A-", side: "bottom", offset: 35, desc: "Coil A-" },
          { name: "A+", side: "bottom", offset: 78, desc: "Coil A+" },
          { name: "B+", side: "bottom", offset: 122, desc: "Coil B+" },
          { name: "B-", side: "bottom", offset: 165, desc: "Coil B-" }
        ]
      },
      "simide-a4988": {
        label: "A4988 Stepper Motor Driver",
        w: 215, h: 135,
        attrs: {},
        pins: [
          { name: "EN", side: "left", offset: 25, desc: "Enable (Active LOW)" },
          { name: "STEP", side: "left", offset: 55, desc: "Step Pulse Input" },
          { name: "DIR", side: "left", offset: 85, desc: "Direction Input" },
          { name: "GND", side: "left", offset: 115, desc: "Logic Ground" },
          { name: "VMOT", side: "right", offset: 25, desc: "Motor Supply (8..35V)" },
          { name: "1A", side: "right", offset: 55, desc: "Coil 1A" },
          { name: "1B", side: "right", offset: 85, desc: "Coil 1B" },
          { name: "VDD", side: "right", offset: 115, desc: "Logic +5V/3.3V" }
        ]
      },
      "simide-buzzer": {
        label: "Piezo Buzzer / Alarm Siren",
        w: 175, h: 95,
        attrs: {},
        pins: [
          { name: "VCC", side: "left", offset: 32, desc: "Signal / Positive (+)" },
          { name: "GND", side: "left", offset: 68, desc: "Ground (-)" }
        ]
      },
      "simide-led": {
        label: "Pilot Indicator LED",
        w: 165, h: 90,
        attrs: { color: "red" },
        pins: [
          { name: "A", side: "bottom", offset: 50, desc: "Anode (+)" },
          { name: "C", side: "bottom", offset: 115, desc: "Cathode (- / GND)" }
        ]
      },
      "simide-rgb-led": {
        label: "RGB LED (4-Pin)",
        w: 185, h: 95,
        attrs: {},
        pins: [
          { name: "R", side: "bottom", offset: 30, desc: "Red Anode" },
          { name: "COM", side: "bottom", offset: 72, desc: "Common Cathode/GND" },
          { name: "G", side: "bottom", offset: 115, desc: "Green Anode" },
          { name: "B", side: "bottom", offset: 155, desc: "Blue Anode" }
        ]
      },
      "simide-potentiometer": {
        label: "Rotary Potentiometer (10kΩ)",
        w: 185, h: 105,
        attrs: {},
        pins: [
          { name: "GND", side: "bottom", offset: 38, desc: "Ground (0V)" },
          { name: "SIG", side: "bottom", offset: 92, desc: "Wiper Analog Output" },
          { name: "VCC", side: "bottom", offset: 148, desc: "VCC +5V/3.3V" }
        ]
      },
      "simide-microsd-card": {
        label: "MicroSD Card SPI Module",
        w: 215, h: 120,
        attrs: {},
        pins: [
          { name: "VCC", side: "left", offset: 20, desc: "VCC +5V" },
          { name: "GND", side: "left", offset: 40, desc: "Ground (0V)" },
          { name: "MISO", side: "left", offset: 60, desc: "SPI MISO (Pin 50)" },
          { name: "MOSI", side: "left", offset: 80, desc: "SPI MOSI (Pin 51)" },
          { name: "SCK", side: "left", offset: 98, desc: "SPI SCK (Pin 52)" },
          { name: "CS", side: "right", offset: 60, desc: "SPI Chip Select (Pin 53)" }
        ]
      },
      "simide-esp32-c3-supermini": {
        label: "ESP32-C3 SuperMini (16-Pin USB-C IoT Board)",
        w: 108, h: 141,
        attrs: { boardModel: "ESP32-C3 SuperMini" },
        pins: [
          { name: "5", side: "left", offset: 16, desc: "GPIO5 / A5 / MISO" },
          { name: "6", side: "left", offset: 31, desc: "GPIO6 / MOSI" },
          { name: "7", side: "left", offset: 46, desc: "GPIO7 / SS" },
          { name: "8", side: "left", offset: 61, desc: "GPIO8 / SDA / LED" },
          { name: "9", side: "left", offset: 77, desc: "GPIO9 / SCL / BOOT" },
          { name: "10", side: "left", offset: 92, desc: "GPIO10" },
          { name: "20", side: "left", offset: 107, desc: "GPIO20 / RX" },
          { name: "21", side: "left", offset: 122, desc: "GPIO21 / TX" },
          { name: "5V", side: "right", offset: 16, desc: "5V Power" },
          { name: "GND", side: "right", offset: 31, desc: "Ground" },
          { name: "3V3", side: "right", offset: 46, desc: "3.3V Power" },
          { name: "4", side: "right", offset: 61, desc: "GPIO4 / A4 / SCK" },
          { name: "3", side: "right", offset: 77, desc: "GPIO3 / A3" },
          { name: "2", side: "right", offset: 92, desc: "GPIO2 / A2" },
          { name: "1", side: "right", offset: 107, desc: "GPIO1 / A1" },
          { name: "0", side: "right", offset: 122, desc: "GPIO0 / A0" }
        ]
      },
      "simide-pushbutton": {
        label: "12mm Tactile Pushbutton Switch (4-Pin)",
        w: 165, h: 90,
        attrs: { color: "green" },
        pins: [
          { name: "1.l", side: "left", offset: 28, desc: "Terminal 1a" },
          { name: "2.l", side: "left", offset: 62, desc: "Terminal 2a" },
          { name: "1.r", side: "right", offset: 28, desc: "Terminal 1b" },
          { name: "2.r", side: "right", offset: 62, desc: "Terminal 2b" }
        ]
      },
      "simide-pushbutton-6mm": {
        label: "6mm Mini Tactile Pushbutton (4-Pin)",
        w: 150, h: 80,
        attrs: { color: "red" },
        pins: [
          { name: "1.l", side: "left", offset: 24, desc: "Terminal 1a" },
          { name: "2.l", side: "left", offset: 56, desc: "Terminal 2a" },
          { name: "1.r", side: "right", offset: 24, desc: "Terminal 1b" },
          { name: "2.r", side: "right", offset: 56, desc: "Terminal 2b" }
        ]
      },
      "simide-resistor": {
        label: "Axial Through-Hole Resistor",
        w: 165, h: 70,
        attrs: { value: "1000" },
        pins: [
          { name: "1", side: "left", offset: 35, desc: "Lead 1" },
          { name: "2", side: "right", offset: 35, desc: "Lead 2" }
        ]
      },
      "simide-dip-switch-8": {
        label: "8-Position DIP Switch",
        w: 210, h: 95,
        attrs: {},
        pins: [
          ...["1a","2a","3a","4a","5a","6a","7a","8a"].map((n, i) => ({ name: n, side: "bottom", offset: 20 + i * 24, desc: `Switch ${i+1} In` })),
          ...["1b","2b","3b","4b","5b","6b","7b","8b"].map((n, i) => ({ name: n, side: "top", offset: 20 + i * 24, desc: `Switch ${i+1} Out` }))
        ]
      },
      "simide-slide-potentiometer": {
        label: "Linear Slide Potentiometer (10kΩ)",
        w: 220, h: 95,
        attrs: { value: "50" },
        pins: [
          { name: "VCC", side: "left", offset: 30, desc: "+5V / 3.3V" },
          { name: "SIG", side: "left", offset: 65, desc: "Wiper Output" },
          { name: "GND", side: "right", offset: 48, desc: "Ground" }
        ]
      },
      "simide-ds1307": {
        label: "DS1307 / DS3231 Real-Time Clock (I2C)",
        w: 185, h: 110,
        attrs: {},
        pins: [
          { name: "5V", side: "left", offset: 20, desc: "+5V Supply" },
          { name: "GND", side: "left", offset: 38, desc: "Ground" },
          { name: "SDA", side: "left", offset: 56, desc: "I2C SDA" },
          { name: "SCL", side: "left", offset: 74, desc: "I2C SCL" },
          { name: "SQW", side: "left", offset: 92, desc: "Square Wave Out" }
        ]
      },
      "simide-ks2e-m-dc5": {
        label: "KS2E-M-DC5 DPDT 5V Signal Relay",
        w: 185, h: 95,
        attrs: {},
        pins: [
          { name: "COIL1", side: "bottom", offset: 25, desc: "Coil +" },
          { name: "COM1", side: "bottom", offset: 68, desc: "Pole 1 Common" },
          { name: "NC1", side: "bottom", offset: 112, desc: "Pole 1 NC" },
          { name: "NO1", side: "bottom", offset: 155, desc: "Pole 1 NO" },
          { name: "COIL2", side: "top", offset: 25, desc: "Coil -" },
          { name: "COM2", side: "top", offset: 68, desc: "Pole 2 Common" },
          { name: "NC2", side: "top", offset: 112, desc: "Pole 2 NC" },
          { name: "NO2", side: "top", offset: 155, desc: "Pole 2 NO" }
        ]
      },
      "simide-neopixel": {
        label: "WS2812B Addressable RGB NeoPixel",
        w: 150, h: 85,
        attrs: {},
        pins: [
          { name: "VDD", side: "left", offset: 25, desc: "+5V VDD" },
          { name: "DOUT", side: "left", offset: 60, desc: "Data Out" },
          { name: "DIN", side: "right", offset: 25, desc: "Data In" },
          { name: "VSS", side: "right", offset: 60, desc: "Ground VSS" }
        ]
      },
      "simide-neopixel-matrix": {
        label: "NeoPixel 8x8 Addressable RGB Matrix",
        w: 210, h: 165,
        attrs: { rows: "8", cols: "8" },
        pins: [
          { name: "VCC", side: "bottom", offset: 55, desc: "+5V Supply" },
          { name: "DIN", side: "bottom", offset: 105, desc: "Data Input" },
          { name: "GND", side: "bottom", offset: 155, desc: "Ground" }
        ]
      },
      "simide-led-ring": {
        label: "NeoPixel 16-LED Addressable Ring",
        w: 210, h: 165,
        attrs: { pixels: "16" },
        pins: [
          { name: "GND", side: "bottom", offset: 45, desc: "Ground" },
          { name: "VCC", side: "bottom", offset: 85, desc: "+5V Supply" },
          { name: "DIN", side: "bottom", offset: 125, desc: "Data In" },
          { name: "DOUT", side: "bottom", offset: 165, desc: "Data Out" }
        ]
      },
      "simide-led-bar-graph": {
        label: "10-Segment LED Bar Graph Display",
        w: 215, h: 95,
        attrs: {},
        pins: [
          ...["A1","A2","A3","A4","A5","A6","A7","A8","A9","A10"].map((n, i) => ({ name: n, side: "top", offset: 18 + i * 20, desc: `Anode ${i+1}` })),
          ...["C1","C2","C3","C4","C5","C6","C7","C8","C9","C10"].map((n, i) => ({ name: n, side: "bottom", offset: 18 + i * 20, desc: `Cathode ${i+1}` }))
        ]
      },
      "simide-7segment": {
        label: "7-Segment Numeric LED Display",
        w: 175, h: 115,
        attrs: { digits: "1" },
        pins: [
          { name: "G", side: "top", offset: 25, desc: "Segment G" },
          { name: "F", side: "top", offset: 55, desc: "Segment F" },
          { name: "COM.1", side: "top", offset: 88, desc: "Common" },
          { name: "A", side: "top", offset: 120, desc: "Segment A" },
          { name: "B", side: "top", offset: 150, desc: "Segment B" },
          { name: "E", side: "bottom", offset: 25, desc: "Segment E" },
          { name: "D", side: "bottom", offset: 55, desc: "Segment D" },
          { name: "COM.2", side: "bottom", offset: 88, desc: "Common" },
          { name: "C", side: "bottom", offset: 120, desc: "Segment C" },
          { name: "DP", side: "bottom", offset: 150, desc: "Decimal Point" }
        ]
      },
      "simide-max7219-matrix": {
        label: "MAX7219 8x8 LED Dot Matrix Module",
        w: 195, h: 145,
        attrs: {},
        pins: [
          { name: "VCC", side: "top", offset: 35, desc: "+5V Supply" },
          { name: "GND", side: "top", offset: 68, desc: "Ground" },
          { name: "DIN", side: "top", offset: 100, desc: "SPI Data In" },
          { name: "CS", side: "top", offset: 132, desc: "Chip Select" },
          { name: "CLK", side: "top", offset: 165, desc: "SPI Clock" }
        ]
      },
      "simide-membrane-keypad": {
        label: "4x4 Matrix Membrane Keypad",
        w: 215, h: 175,
        attrs: {},
        pins: [
          ...["R1","R2","R3","R4","C1","C2","C3","C4"].map((n, i) => ({ name: n, side: "bottom", offset: 24 + i * 24, desc: `Keypad ${n}` }))
        ]
      },
      "simide-biaxial-stepper": {
        label: "Biaxial Dual-Shaft Stepper Motor",
        w: 195, h: 145,
        attrs: {},
        pins: [
          { name: "A1", side: "bottom", offset: 38, desc: "Coil A1" },
          { name: "A2", side: "bottom", offset: 78, desc: "Coil A2" },
          { name: "B1", side: "bottom", offset: 118, desc: "Coil B1" },
          { name: "B2", side: "bottom", offset: 158, desc: "Coil B2" }
        ]
      },
      "simide-flame-sensor": {
        label: "IR Flame Detection Sensor Module",
        w: 195, h: 105,
        attrs: {},
        pins: [
          { name: "VCC", side: "right", offset: 20, desc: "+5V / 3.3V" },
          { name: "GND", side: "right", offset: 42, desc: "Ground" },
          { name: "DO", side: "right", offset: 64, desc: "Digital Out" },
          { name: "AO", side: "right", offset: 86, desc: "Analog Out" }
        ]
      },
      "simide-gas-sensor": {
        label: "MQ-2 / MQ-Series Gas & Smoke Sensor",
        w: 195, h: 115,
        attrs: {},
        pins: [
          { name: "VCC", side: "right", offset: 22, desc: "+5V Supply" },
          { name: "GND", side: "right", offset: 46, desc: "Ground" },
          { name: "DO", side: "right", offset: 70, desc: "Digital Threshold Out" },
          { name: "AO", side: "right", offset: 94, desc: "Analog Gas Concentration" }
        ]
      },
      "simide-heart-beat-sensor": {
        label: "Optical Heartbeat / Pulse Sensor",
        w: 185, h: 100,
        attrs: {},
        pins: [
          { name: "GND", side: "right", offset: 25, desc: "Ground" },
          { name: "VCC", side: "right", offset: 50, desc: "+5V / 3.3V" },
          { name: "SIG", side: "right", offset: 75, desc: "Pulse Signal Out" }
        ]
      },
      "simide-big-sound-sensor": {
        label: "KY-037 High-Sensitivity Sound Sensor",
        w: 195, h: 105,
        attrs: {},
        pins: [
          { name: "AO", side: "right", offset: 20, desc: "Analog Audio Out" },
          { name: "GND", side: "right", offset: 42, desc: "Ground" },
          { name: "VCC", side: "right", offset: 64, desc: "+5V Supply" },
          { name: "DO", side: "right", offset: 86, desc: "Digital Threshold Out" }
        ]
      },
      "simide-small-sound-sensor": {
        label: "KY-038 Small Microphone Sound Sensor",
        w: 195, h: 105,
        attrs: {},
        pins: [
          { name: "VCC", side: "right", offset: 20, desc: "+5V Supply" },
          { name: "GND", side: "right", offset: 42, desc: "Ground" },
          { name: "DO", side: "right", offset: 64, desc: "Digital Out" },
          { name: "AO", side: "right", offset: 86, desc: "Analog Out" }
        ]
      },
      "simide-ir-receiver": {
        label: "TSOP38238 38kHz Infrared Receiver",
        w: 165, h: 100,
        attrs: {},
        pins: [
          { name: "DAT", side: "bottom", offset: 40, desc: "Demodulated Data Out" },
          { name: "GND", side: "bottom", offset: 82, desc: "Ground" },
          { name: "VCC", side: "bottom", offset: 125, desc: "+5V / 3.3V" }
        ]
      },
      "simide-ir-remote": {
        label: "NEC Infrared Remote Control",
        w: 165, h: 210,
        attrs: {},
        pins: [
          { name: "IR", side: "top", offset: 82, desc: "IR Beam Output" }
        ]
      },
      "simide-rotary-dialer": {
        label: "Pulse Telephone Rotary Dialer",
        w: 195, h: 155,
        attrs: {},
        pins: [
          { name: "GND", side: "bottom", offset: 45, desc: "Ground" },
          { name: "READY", side: "bottom", offset: 98, desc: "Dialing Active Signal" },
          { name: "PULSE", side: "bottom", offset: 150, desc: "Pulse Train Output" }
        ]
      },
      "simide-tilt-switch": {
        label: "SW-520D Tilt / Vibration Switch Module",
        w: 185, h: 95,
        attrs: {},
        pins: [
          { name: "VCC", side: "right", offset: 24, desc: "+5V / 3.3V" },
          { name: "GND", side: "right", offset: 48, desc: "Ground" },
          { name: "DO", side: "right", offset: 72, desc: "Digital Tilt Output" }
        ]
      },
      "simide-pi-pico": {
        label: "Raspberry Pi Pico (RP2040)",
        w: 236, h: 104,
        attrs: {},
        pins: [
          ...["GP0","GP1","GND.1","GP2","GP3","GP4","GP5","GND.2","GP6","GP7"].map((n, i) => ({ name: n, side: "top", offset: 22 + i * 21, desc: `Pico ${n}` })),
          ...["VBUS","VSYS","3V3","GP28","GP27","GP26","GP22","GP21","GP20","GP16"].map((n, i) => ({ name: n, side: "bottom", offset: 22 + i * 21, desc: `Pico ${n}` }))
        ]
      },
      "simide-franzininho": {
        label: "Franzininho DIY ATtiny85 Board",
        w: 185, h: 120,
        attrs: {},
        pins: [
          { name: "PB5", side: "left", offset: 24, desc: "PB5 / RESET" },
          { name: "PB3", side: "left", offset: 48, desc: "PB3 / ADC3" },
          { name: "PB4", side: "left", offset: 72, desc: "PB4 / ADC2" },
          { name: "GND", side: "left", offset: 96, desc: "Ground" },
          { name: "VCC", side: "right", offset: 24, desc: "+5V VCC" },
          { name: "PB2", side: "right", offset: 48, desc: "PB2 / SCK / SCL" },
          { name: "PB1", side: "right", offset: 72, desc: "PB1 / MISO / PWM" },
          { name: "PB0", side: "right", offset: 96, desc: "PB0 / MOSI / SDA" }
        ]
      },
      "simide-nano-rp2040-connect": {
        label: "Arduino Nano RP2040 Connect",
        w: 212, h: 100,
        attrs: {},
        pins: [
          ...["1","0","GND.1","2","3","4","5","6","7","8","9","10","11","12"].map((n, i) => ({ name: n, side: "top", offset: 18 + i * 13, desc: `Pin ${n}` })),
          ...["13","3.3V","AREF","A0","A1","A2","A3","A4","A5","A6","A7","5V","GND.2","VIN"].map((n, i) => ({ name: n, side: "bottom", offset: 18 + i * 13, desc: `Pin ${n}` }))
        ]
      }
    };


    // Auto-populate PART_CATALOG_SPECS for all 54 WOKWI_NATIVE_PIN_INFO tags under both `wokwi-*` and `simide-*`
    Object.keys(WOKWI_NATIVE_PIN_INFO).forEach(wTag => {
      const base = wTag.replace(/^(wokwi|simide)-/, "");
      const simKey = "simide-" + base;
      const natSz = WOKWI_DIRECT_NATURAL_SIZES[wTag] || { w: 120, h: 90 };
      const natPins = (WOKWI_NATIVE_PIN_INFO[wTag] || []).map(p => {
        const side = p.side || (p.y <= 16 ? "top" : (p.y >= natSz.h - 16 ? "bottom" : (p.x <= 16 ? "left" : "right")));
        const offset = (typeof p.offset === "number" && !Number.isNaN(p.offset))
          ? p.offset
          : Math.round((side === "top" || side === "bottom") ? (Number(p.x) || 20) : (Number(p.y) || 20));
        return {
          name: String(p.name),
          side,
          offset,
          x: p.x,
          y: p.y,
          desc: p.desc || `Pin ${p.name}`
        };
      });
      if (!PART_CATALOG_SPECS[simKey]) {
        PART_CATALOG_SPECS[simKey] = {
          label: base.toUpperCase(),
          w: natSz.w,
          h: natSz.h,
          pins: natPins
        };
      }
      if (!PART_CATALOG_SPECS[wTag]) {
        PART_CATALOG_SPECS[wTag] = PART_CATALOG_SPECS[simKey];
      }
    });
    window.PART_CATALOG_SPECS = PART_CATALOG_SPECS;
