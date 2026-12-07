import "./03b6_part_renderers_power_panels.js";
import { WOKWI_BOARDS, currentSchematic, getRootMainSchematic, simState, updateSubAssemblyBreadcrumbBar, useEditorStore, useProjectStore } from "./02_boards_and_subassembly_presets.js";
import { getActiveSchemPageId, getActiveSchemPageObj, getEffectivePartLayout, getVisiblePartsForSchematicMode } from "./02d_schematic_pages_and_part_specs.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, SIMIDE_WIRE_STYLE, buildSchematicNetGraph, getExpectedConnectionsForPreset, getPinPadInset, isActualPartPinMode, isMcuBoardPart, isRoleConnected, simideA, simideApplyProIconsIfNeeded, simideClaimRenderedNodes, simideConnectivitySig, simideExpectedConnectionsKey, simideH, simideObjToken, simideObjTokenSeq, simideSchematicGeometryKey, simideSet__simideGeomKeyMemo, simideSet__simideObjTokenSeq, simideWokwiSpecFingerprint } from "./03_canvas_svg_and_wiring.js";
import { sanitizeSimIdeType, syncLiveWokwiElementScales } from "./03b_canvas_part_renderers.js";
import { simideIecPinDisplayName, simideSymbolTextScale } from "./03b2_board_svgs_and_iec_symbols.js";
import { buildPartVisualInner } from "./03b3_part_visual_builder.js";
import { isSchematicPartLocked, renderSchematicWires, simideCanvasPlotStyle, simideConductorStyle } from "./03c_canvas_wire_router.js";
import { attachSchematicPartEvents, generateSchematicFromActiveIno, simideIsPartSelected, toggleInoAutoGenPopover } from "./03d_canvas_component_popovers.js";
import { isSchematicSymbolMode, simideApplyErcFocusToPartsDom, syncSynchronizedViewToolbarUi } from "./03e_canvas_erc_crossprobe.js";
import { drawOledScreen, updateCodeAndConfigEditors } from "./04_json_sync_and_firmware_sim.js";
import { getPartModeLeft, getPartModeTop } from "./02c_wokwi_pin_catalog_and_layout.js";
import { simideScopeSvgIds } from "./00_simide_core_utils.js";
import { getActiveCadLayoutForQa, simideBuildViewportCapture } from "./06_cad_paper_layout_and_custom_parts.js";
import { simideIsReportPage, simideIsTocPage } from "./03k_iec_annotations.js";
import { simideCanvasTextScale } from "./03j_sheets_and_viewports.js";
Object.assign(window, { simidePartScope, simideViewKind, simideRecordPartVisual, simideIsDirectBoardPart, simideGetPartRotation, simideComputeCutPinSet, simideRenderPartVisualDetailed, simideRenderPartVisual, simideRenderPartPinsHtml, simideRenderPartElementHtml, simideBuildPartPinsSvg, simideGetVectorHost, simideCssColor, simideCssGradientMidColor, simideBakeSvgClone, simideTextLinesForNode, simideVectorizePartVisual, simideGetPartPdfSource, simideNormalizeVisualMarkup, simideFindPartAnywhere, syncTargetBoardFromCanvas, renderSchematicCanvas, simideCanvasStructureSig, simideNodeStateJson, simideLivePartInputsSig, simideLiveCanvasAdopt, simideLiveCanvasCommit, simideParseSingleElement, simideRenderLiveCanvas });
Object.defineProperties(window, {
  SIMIDE_LEGACY_GLOBAL_PART_IDS: { configurable: true, get: () => SIMIDE_LEGACY_GLOBAL_PART_IDS, set: (v) => simideWindowValue("SIMIDE_LEGACY_GLOBAL_PART_IDS", v) },
  simidePartVisualLog: { configurable: true, get: () => simidePartVisualLog, set: (v) => simideWindowValue("simidePartVisualLog", v) },
  simideVectorHostEl: { configurable: true, get: () => simideVectorHostEl, set: (v) => { simideVectorHostEl = v; } },
  SIMIDE_SVG_BAKE_PROPS: { configurable: true, get: () => SIMIDE_SVG_BAKE_PROPS, set: (v) => simideWindowValue("SIMIDE_SVG_BAKE_PROPS", v) },
  simideSnapshotTickState: { configurable: true, get: () => simideSnapshotTickState, set: (v) => { simideSnapshotTickState = v; } },
  simideLiveCanvas: { configurable: true, get: () => simideLiveCanvas, set: (v) => simideWindowValue("simideLiveCanvas", v) },
  simideCanvasRenderStats: { configurable: true, get: () => simideCanvasRenderStats, set: (v) => simideWindowValue("simideCanvasRenderStats", v) },
  SIMIDE_RENDER_UNUSED_NODE_KEYS: { configurable: true, get: () => SIMIDE_RENDER_UNUSED_NODE_KEYS, set: (v) => simideWindowValue("SIMIDE_RENDER_UNUSED_NODE_KEYS", v) },
});
// SimIDE Studio v3.0 — Module 03b4: one part renderer API (canvas / paper / PDF) + live canvas tick path
// Split from src/03b without code changes (P142, MOD-3); loaded right after src/03b, same global scope.
    // ========================================================================
    // 6B. ONE PART RENDERER — shared by Model canvas (03), Paper Layout + PDF (06)
    //   window.simideRenderPartVisual(part, ctx)      -> scoped visual markup (part-visual-body content)
    //   window.simideRenderPartElementHtml(part, ctx) -> frame + connection points + visual (canvas / paper)
    //   window.simideBuildPartPinsSvg(part, eff, ctx) -> connection points as pure SVG (PDF)
    //   window.simideGetPartPdfSource(part, ctx)      -> { markup, svg, pins, oledBoxes, rot } for the PDF writer
    //   window.simideRenderSnapshot(partId)           -> { canvas, paper, pdf, equal, diffHint } (QA)
    // ctx.view: "canvas" | "paper-<viewportId>" | "pdf"; ids are scoped per instance as "<view>-<partId>__<id>".
    // ========================================================================
    // Ids still looked up globally by other modules (src/04 drawOledScreen, mode pill, buzzer label):
    // they stay global in the Model canvas only; Paper/PDF copies are always scoped.
    export const SIMIDE_LEGACY_GLOBAL_PART_IDS = ["oledCanvas", "activeModePill", "lblBuzzerState", "oledPageBadge"];
    export const simidePartVisualLog = { canvas: {}, paper: {}, pdf: {} };

    export function simidePartScope(view, partId) {
      return String(`${view || "canvas"}-${partId}`).replace(/[^A-Za-z0-9_-]/g, "_");
    }
    window.simidePartScope = simidePartScope;

    export function simideViewKind(view) {
      const v = String(view || "canvas");
      if (v.indexOf("paper") === 0) return "paper";
      if (v.indexOf("pdf") === 0) return "pdf";
      return "canvas";
    }

    export function simideRecordPartVisual(view, partId, html) {
      simidePartVisualLog[simideViewKind(view)][partId] = { view: String(view || "canvas"), html };
    }

    export function simideIsDirectBoardPart(part, eff) {
      const e = eff || getEffectivePartLayout(part);
      return Boolean(e.isWokwiDirect) || (isActualPartPinMode() && (isMcuBoardPart(part) || (part.type === "simide-relay-module" && part.id !== "relay_failover") || ["part-terminal-block", "part-mcc-load-panel", "part-operator-panel-vertical", "part-operator-panel"].includes(part.type)));
    }
    window.simideIsDirectBoardPart = simideIsDirectBoardPart;

    export function simideGetPartRotation(part, eff) {
      const e = eff || getEffectivePartLayout(part);
      return e.isIecSchematic ? 0 : (((Number(part.rotate ?? part.attrs?.rotate) || 0) % 360 + 360) % 360);
    }
    window.simideGetPartRotation = simideGetPartRotation;

    // Connection points drawn as "opened" (cut conductor or missing expected connection).
    export function simideComputeCutPinSet(schemObj) {
      const schem = schemObj || currentSchematic;
      const cutPins = new Set();
      if (!schem || !Array.isArray(schem.connections)) return cutPins;
      const netGraph = buildSchematicNetGraph(schem);
      schem.connections.forEach(conn => {
        if (conn[4] && conn[4].cut) {
          cutPins.add(conn[0]);
          cutPins.add(conn[1]);
        }
      });
      getExpectedConnectionsForPreset().forEach(exp => {
        const role = exp[4]?.role;
        const connected = role ? isRoleConnected(role) : netGraph.isConnected(exp[0], exp[1]);
        if (!connected) {
          if (!netGraph.isConnected(exp[0], "mcu1:GND") && !netGraph.isConnected(exp[0], "mcu1:5V")) cutPins.add(exp[0]);
          if (!netGraph.isConnected(exp[1], "mcu1:GND") && !netGraph.isConnected(exp[1], "mcu1:5V")) cutPins.add(exp[1]);
        }
      });
      return cutPins;
    }
    window.simideComputeCutPinSet = simideComputeCutPinSet;

    export function simideRenderPartVisualDetailed(part, ctx = {}) {
      const eff = ctx.eff || getEffectivePartLayout(part);
      const view = ctx.view || "canvas";
      const rot = simideGetPartRotation(part, eff);
      const scope = simidePartScope(view, part.id);
      const scopeOpts = (simideViewKind(view) === "canvas") ? { keep: SIMIDE_LEGACY_GLOBAL_PART_IDS } : null;
      const rawUnscoped = buildPartVisualInner(part, ctx.plotStyle || null);
      const raw = (typeof simideScopeSvgIds === "function") ? simideScopeSvgIds(rawUnscoped, scope, scopeOpts) : rawUnscoped;
      let html = raw;
      if (rot === 90 || rot === 270) {
        html = `<div style="position:absolute; left:50%; top:50%; width:${eff.h}px; height:${eff.w}px; transform:translate(-50%, -50%) rotate(${rot}deg); transform-origin:center center;">${raw}</div>`;
      } else if (rot === 180) {
        html = `<div style="width:${eff.w}px; height:${eff.h}px; transform:rotate(180deg); transform-origin:center center;" class="w-full h-full">${raw}</div>`;
      }
      return { html, raw, rot, eff, scope };
    }

    export function simideRenderPartVisual(part, ctx = {}) {
      return simideRenderPartVisualDetailed(part, ctx).html;
    }
    window.simideRenderPartVisual = simideRenderPartVisual;

    export function simideRenderPartPinsHtml(part, eff, ctx = {}) {
      const e = eff || getEffectivePartLayout(part);
      const ws = SIMIDE_WIRE_STYLE;
      const interactive = !!ctx.interactive;
      const isDirect = (ctx.isDirect !== undefined) ? ctx.isDirect : simideIsDirectBoardPart(part, e);
      const cutPins = ctx.cutPins || null;
      const zCls = interactive ? "z-30 pointer-events-auto" : "z-20 pointer-events-none";
      return (e.pins || []).map(pin => {
        const pinKey = `${part.id}:${pin.name}`;
        const isPinCut = !!(cutPins && cutPins.has(pinKey));
        const isWiringSource = interactive && !!(simState.wiringFromPin && simState.wiringFromPin.key === pinKey);
        const hitAttrs = interactive
          ? `data-pin-key="${simideA(pinKey)}" title="${simideA(`${pinKey} (${pin.desc || pin.name}) — Click 2 terminals to route conductor`)}"`
          : `data-simide-pin="${simideA(pinKey)}"`;
        const nameH = simideH((typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode()) ? simideIecPinDisplayName(pin.name) : pin.name); // IEC-SA4: IEC terminal numbers on schematic pages
        if (pin.isExactXY) {
          const rHalf = ws.pinRadiusDirect;
          const posStyle = `left:${(pin.x - rHalf).toFixed(1)}px; top:${(pin.y - rHalf).toFixed(1)}px;`;
          const lblStyle = `left:${pin.x.toFixed(1)}px; top:${(pin.y - 19).toFixed(1)}px; transform:translateX(-50%);`;
          return `
            <div ${hitAttrs} data-simide-layer="pins" style="${posStyle}" class="pin-terminal pin-wokwi-direct absolute ${zCls} ${isWiringSource ? 'pin-active' : ''}"></div>
            <span style="${lblStyle}" data-simide-layer="labels" class="pin-label-badge pin-label-wokwi-hover absolute mono pointer-events-none select-none">${nameH}</span>
          `;
        }
        const inset = getPinPadInset(part, pin);
        const rHalf = isDirect ? ws.pinRadiusDirect : ws.pinRadius;
        let posStyle = "";
        let lblStyle = "";
        if (pin.side === "top") {
          posStyle = `left:${pin.offset - rHalf}px; top:${inset > 0 ? (inset - rHalf) : -6}px;`;
          lblStyle = `left:${pin.offset}px; top:${inset > 0 ? -14 : -17}px; transform:translateX(-50%);`;
        } else if (pin.side === "bottom") {
          posStyle = `left:${pin.offset - rHalf}px; bottom:${inset > 0 ? (inset - rHalf) : -6}px;`;
          lblStyle = `left:${pin.offset}px; bottom:${inset > 0 ? -14 : -17}px; transform:translateX(-50%);`;
        } else if (pin.side === "left") {
          posStyle = `left:${inset > 0 ? (inset - rHalf) : -6}px; top:${pin.offset - rHalf}px;`;
          lblStyle = `left:${inset > 0 ? -4 : -8}px; top:${pin.offset - 13}px; transform:translateX(-100%);`;
        } else {
          posStyle = `right:${inset > 0 ? (inset - rHalf) : -6}px; top:${pin.offset - rHalf}px;`;
          lblStyle = `right:${inset > 0 ? -4 : -8}px; top:${pin.offset - 13}px; transform:translateX(100%);`;
        }
        const compact = /^(NO|COM|NC)\d+$/i.test(pin.name);
        return `
          <div ${hitAttrs} data-simide-layer="pins" style="${posStyle}" class="pin-terminal ${isDirect ? 'pin-wokwi-direct' : ''} absolute ${zCls} ${isPinCut ? 'pin-cut' : ''} ${isWiringSource ? 'pin-active' : ''}"></div>
          <span style="${lblStyle} ${compact ? `font-size:${ws.pinLabelCompactFontSize}px; padding:0px ${ws.pinLabelCompactPadX}px; line-height:${ws.pinLabelCompactLineHeight};` : ''}" data-simide-layer="labels" class="pin-label-badge ${isDirect ? 'pin-label-wokwi-hover' : ''} absolute mono pointer-events-none select-none">${nameH}</span>
        `;
      }).join("");
    }
    window.simideRenderPartPinsHtml = simideRenderPartPinsHtml;

    // Frame + connection points + visual body. interactive=true for the Model canvas (ids, hit targets,
    // selection, lock badge); false for Paper Layout viewports (static, pointer-events:none).
    export function simideRenderPartElementHtml(part, ctx = {}) {
      const eff = getEffectivePartLayout(part);
      const view = ctx.view || "canvas";
      const interactive = !!ctx.interactive;
      const isDirect = simideIsDirectBoardPart(part, eff);
      const pinsHtml = simideRenderPartPinsHtml(part, eff, { interactive, isDirect, cutPins: ctx.cutPins });
      const det = simideRenderPartVisualDetailed(part, { view, plotStyle: ctx.plotStyle, eff });
      simideRecordPartVisual(view, part.id, det.html);
      const idA = simideA(part.id);
      const left = ((typeof getPartModeLeft === "function") ? getPartModeLeft(part) : (part.left || 0)) + CANVAS_PAD_X;
      const top = ((typeof getPartModeTop === "function") ? getPartModeTop(part) : (part.top || 0)) + CANVAS_PAD_Y;
      const directStyle = isDirect
        ? "background:transparent !important; border-color:transparent !important; box-shadow:none !important; border-radius:0 !important;"
        : "";
      let lockBadgeHtml = "";
      let cls = `schem-part ${isDirect ? 'wokwi-direct-board' : ''} pointer-events-none`;
      let idAttr = "";
      if (interactive) {
        const isSelected = (typeof simideIsPartSelected === "function" ? simideIsPartSelected(part.id) : simState.selectedPartId === part.id);
        cls = `schem-part ${isDirect ? 'wokwi-direct-board' : ''} pointer-events-auto cursor-grab active:cursor-grabbing ${isSelected ? 'selected-part' : ''}`;
        idAttr = `id="schem-part-${idA}"`;
        const isPartLocked = typeof isSchematicPartLocked === "function" && isSchematicPartLocked(part);
        if (isPartLocked) {
          lockBadgeHtml = `
          <div title="Locked — Fixed position during Auto-Arrange" style="position:absolute; top:4px; right:4px; z-index:35; background:rgba(15,23,42,0.92); border:1px solid rgba(251,191,36,0.75); border-radius:5px; padding:2px 4px; display:flex; align-items:center; gap:2px; box-shadow:0 2px 6px rgba(0,0,0,0.6);" class="pointer-events-none select-none">
            <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#fbbf24" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <rect x="5" y="11" width="14" height="10" rx="2" ry="2" fill="rgba(251,191,36,0.22)"/>
              <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
              <circle cx="12" cy="16" r="1.3" fill="#fbbf24" stroke="none"/>
            </svg>
          </div>`;
        }
      }
      return `
          <div ${idAttr} data-part-id="${idA}" data-part-rot="${det.rot}" data-simide-view="${simideA(view)}" style="left:${left}px; top:${top}px; width:${eff.w}px; height:${eff.h}px; ${directStyle}" class="${cls}">
            ${pinsHtml}
            ${lockBadgeHtml}
            <div class="part-visual-body" data-simide-layer="parts" data-simide-part-id="${idA}" style="position:relative; width:100%; height:100%; z-index:10;">
              ${det.html}
            </div>
          </div>
        `;
    }
    window.simideRenderPartElementHtml = simideRenderPartElementHtml;

    // Connection points + labels as pure SVG (PDF). Same geometry as the CSS of simideRenderPartPinsHtml:
    // .pin-terminal is an 11 px border-box circle, labels are .pin-label-badge boxes.
    // Direct-board / exact-XY connection points are hover-only (opacity 0) on canvas and paper -> not plotted.
    export function simideBuildPartPinsSvg(part, eff, ctx = {}) {
      const e = eff || getEffectivePartLayout(part);
      if (simideIsDirectBoardPart(part, e)) return null;
      const ws = SIMIDE_WIRE_STYLE;
      const cutPins = ctx.cutPins || null;
      const W = e.w;
      const H = e.h;
      const M = 72;
      const r = ws.pinRadius;
      const rDraw = r - ws.pinStrokeWidth / 2;
      let body = "";
      (e.pins || []).forEach(pin => {
        if (pin.isExactXY) return;
        const inset = getPinPadInset(part, pin);
        let cx, cy;
        if (pin.side === "top") { cx = pin.offset; cy = inset > 0 ? inset : (-6 + r); }
        else if (pin.side === "bottom") { cx = pin.offset; cy = inset > 0 ? H - inset : (H + 6 - r); }
        else if (pin.side === "left") { cx = inset > 0 ? inset : (-6 + r); cy = pin.offset; }
        else { cx = inset > 0 ? W - inset : (W + 6 - r); cy = pin.offset; }
        const isCut = !!(cutPins && cutPins.has(`${part.id}:${pin.name}`));
        body += `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${rDraw}" fill="${isCut ? ws.pinCutFill : ws.pinFill}" stroke="${isCut ? ws.pinCutStroke : ws.pinStroke}" stroke-width="${ws.pinStrokeWidth}"/>`;
        const name = String(pin.name || "");
        if (!name) return;
        const compact = /^(NO|COM|NC)\d+$/i.test(name);
        const fs = compact ? ws.pinLabelCompactFontSize : ws.pinLabelFontSize;
        const lh = compact ? ws.pinLabelCompactLineHeight : ws.pinLabelLineHeight;
        const padX = compact ? ws.pinLabelCompactPadX : ws.pinLabelPadX;
        const bw = name.length * fs * 0.6 + padX * 2 + 2;
        const bh = fs * lh + 2;
        let bx, by;
        if (pin.side === "top") { bx = pin.offset - bw / 2; by = inset > 0 ? -14 : -17; }
        else if (pin.side === "bottom") { bx = pin.offset - bw / 2; by = H + (inset > 0 ? 14 : 17) - bh; }
        else if (pin.side === "left") { bx = (inset > 0 ? -4 : -8) - bw; by = pin.offset - 13; }
        else { bx = W + (inset > 0 ? 4 : 8); by = pin.offset - 13; }
        body += `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" rx="${ws.pinLabelRadius}" fill="${ws.pinLabelFill}" stroke="${ws.pinLabelStroke}" stroke-width="1"/>`;
        body += `<text x="${(bx + 1 + padX).toFixed(2)}" y="${(by + 1 + (fs * lh) / 2 + fs * 0.35).toFixed(2)}" fill="${ws.pinLabelColor}" font-family="monospace" font-size="${fs}">${simideH(name)}</text>`;
      });
      if (!body) return null;
      return {
        x: -M, y: -M, w: W + 2 * M, h: H + 2 * M,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" data-simide-layer="pins" viewBox="${-M} ${-M} ${W + 2 * M} ${H + 2 * M}" width="${W + 2 * M}" height="${H + 2 * M}">${body}</svg>`
      };
    }
    window.simideBuildPartPinsSvg = simideBuildPartPinsSvg;

    // ---- HTML/SVG part visual -> pure SVG (for the PDF writer, which cannot paint HTML) ----
    export let simideVectorHostEl = null;
    export function simideGetVectorHost() {
      if (simideVectorHostEl && simideVectorHostEl.isConnected) return simideVectorHostEl;
      const host = document.createElement("div");
      host.setAttribute("data-simide-vector-host", "1");
      host.setAttribute("aria-hidden", "true");
      host.style.cssText = "position:fixed; left:-40000px; top:0; width:0; height:0; overflow:visible; opacity:0; pointer-events:none; z-index:-1;";
      document.body.appendChild(host);
      simideVectorHostEl = host;
      return host;
    }

    export function simideCssColor(c) {
      const s = String(c || "").trim();
      if (!s || s === "transparent" || s === "none") return null;
      const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,\/]\s*([\d.]+%?))?\s*\)/i);
      if (!m) return null;
      let a = (m[4] === undefined) ? 1 : (String(m[4]).endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
      if (!(a > 0.004)) return null;
      return `rgba(${Math.round(+m[1])},${Math.round(+m[2])},${Math.round(+m[3])},${+a.toFixed(3)})`;
    }

    export function simideCssGradientMidColor(bgImage) {
      const s = String(bgImage || "");
      if (s.indexOf("gradient") === -1) return null;
      const cols = s.match(/rgba?\([^)]*\)/gi) || [];
      if (cols.length === 0) return null;
      return simideCssColor(cols[Math.floor(cols.length / 2)]);
    }

    export const SIMIDE_SVG_BAKE_PROPS = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "fill-opacity", "stroke-opacity", "font-size", "font-weight", "font-family", "text-anchor"];
    export function simideBakeSvgClone(origSvg, cloneSvg) {
      const origAll = [origSvg, ...origSvg.querySelectorAll("*")];
      const cloneAll = [cloneSvg, ...cloneSvg.querySelectorAll("*")];
      const n = Math.min(origAll.length, cloneAll.length);
      for (let i = 0; i < n; i++) {
        const o = origAll[i];
        if (!o.hasAttribute("class") && !o.hasAttribute("style")) continue;
        const c = cloneAll[i];
        let cs;
        try { cs = getComputedStyle(o); } catch (e) { continue; }
        if (i > 0 && (cs.display === "none" || cs.visibility === "hidden")) {
          c.setAttribute("display", "none");
          continue;
        }
        SIMIDE_SVG_BAKE_PROPS.forEach(prop => {
          let v = cs.getPropertyValue(prop);
          if (!v) return;
          v = String(v).trim().replace(/url\(\s*["']?(#[^"')]+)["']?\s*\)/g, "url($1)");
          if (prop === "stroke-width" || prop === "font-size") v = String(parseFloat(v) || 0);
          if (prop === "stroke-dasharray" && v === "none") return;
          c.setAttribute(prop, v);
        });
        c.removeAttribute("style");
        c.removeAttribute("class");
      }
    }

    export function simideTextLinesForNode(textNode, rootRect) {
      const out = [];
      const txt = textNode.nodeValue || "";
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const rects = range.getClientRects();
      if (rects.length === 0) return out;
      if (rects.length === 1) {
        const r = rects[0];
        if (r.width > 0.2) out.push({ text: txt.replace(/\s+/g, " ").trim(), x: r.left - rootRect.left, y: r.top - rootRect.top, h: r.height });
        return out;
      }
      // Wrapped text: group words by line top.
      const re = /\S+/g;
      let m;
      let cur = null;
      while ((m = re.exec(txt)) !== null) {
        range.setStart(textNode, m.index);
        range.setEnd(textNode, m.index + m[0].length);
        const wr = range.getBoundingClientRect();
        if (wr.width <= 0.1) continue;
        const ty = wr.top - rootRect.top;
        if (cur && Math.abs(cur.y - ty) < 2) {
          cur.text += " " + m[0];
        } else {
          if (cur) out.push(cur);
          cur = { text: m[0], x: wr.left - rootRect.left, y: ty, h: wr.height };
        }
      }
      if (cur) out.push(cur);
      return out;
    }

    // Mounts the (unrotated) visual in an off-screen host and converts boxes, borders, text, nested
    // <svg> and <canvas> into one root <svg viewBox="0 0 W H">. Rotation is applied by the PDF writer.
    export function simideVectorizePartVisual(part, ctx = {}) {
      const eff = ctx.eff || getEffectivePartLayout(part);
      const rot = (ctx.rot !== undefined) ? ctx.rot : simideGetPartRotation(part, eff);
      const swap = (rot === 90 || rot === 270);
      const UW = swap ? eff.h : eff.w;
      const UH = swap ? eff.w : eff.h;
      const isDirect = simideIsDirectBoardPart(part, eff);
      const raw = (ctx.raw !== undefined) ? ctx.raw : simideRenderPartVisualDetailed(part, { view: "pdf", plotStyle: ctx.plotStyle, eff }).raw;
      const result = { svg: "", w: UW, h: UH, rot, oledBoxes: [], canvasBoxes: [], textCount: 0, svgCount: 0 };
      if (typeof document === "undefined" || !document.body) return result;
      const host = simideGetVectorHost();
      const directStyle = isDirect ? "background:transparent !important; border-color:transparent !important; box-shadow:none !important; border-radius:0 !important;" : "";
      host.innerHTML = `<div class="schem-part ${isDirect ? 'wokwi-direct-board' : ''} pointer-events-none" style="position:absolute; left:0; top:0; width:${UW}px; height:${UH}px; transition:none; ${directStyle}"><div class="part-visual-body" style="position:relative; width:100%; height:100%; z-index:10;">${raw}</div></div>`;
      const root = host.firstElementChild;
      const rootRect = root.getBoundingClientRect();
      let parts = [];
      const f2 = (n) => (+n).toFixed(2);

      function emitBox(el, cs, x, y, w, h, op) {
        if (w < 0.3 || h < 0.3) return;
        const fill = simideCssColor(cs.backgroundColor) || simideCssGradientMidColor(cs.backgroundImage);
        const bwT = parseFloat(cs.borderTopWidth) || 0;
        const bwR = parseFloat(cs.borderRightWidth) || 0;
        const bwB = parseFloat(cs.borderBottomWidth) || 0;
        const bwL = parseFloat(cs.borderLeftWidth) || 0;
        const colT = (cs.borderTopStyle !== "none" && bwT > 0) ? simideCssColor(cs.borderTopColor) : null;
        const colR = (cs.borderRightStyle !== "none" && bwR > 0) ? simideCssColor(cs.borderRightColor) : null;
        const colB = (cs.borderBottomStyle !== "none" && bwB > 0) ? simideCssColor(cs.borderBottomColor) : null;
        const colL = (cs.borderLeftStyle !== "none" && bwL > 0) ? simideCssColor(cs.borderLeftColor) : null;
        const uniform = colT && colT === colR && colT === colB && colT === colL && bwT === bwR && bwT === bwB && bwT === bwL;
        let rad = parseFloat(cs.borderTopLeftRadius) || 0;
        if (String(cs.borderTopLeftRadius).indexOf("%") !== -1) rad = rad / 100 * Math.min(w, h);
        rad = Math.max(0, Math.min(rad, Math.min(w, h) / 2));
        const opAttr = op < 0.999 ? ` opacity="${f2(op)}"` : "";
        if (fill || uniform) {
          const inset = uniform ? bwT / 2 : 0;
          parts.push(`<rect x="${f2(x + inset)}" y="${f2(y + inset)}" width="${f2(Math.max(0.1, w - 2 * inset))}" height="${f2(Math.max(0.1, h - 2 * inset))}"${rad > 0 ? ` rx="${f2(Math.max(0, rad - inset))}"` : ""} fill="${fill || "none"}"${uniform ? ` stroke="${colT}" stroke-width="${f2(bwT)}"` : ""}${opAttr}/>`);
        }
        if (!uniform) {
          if (colT) parts.push(`<line x1="${f2(x)}" y1="${f2(y + bwT / 2)}" x2="${f2(x + w)}" y2="${f2(y + bwT / 2)}" stroke="${colT}" stroke-width="${f2(bwT)}"${opAttr}/>`);
          if (colB) parts.push(`<line x1="${f2(x)}" y1="${f2(y + h - bwB / 2)}" x2="${f2(x + w)}" y2="${f2(y + h - bwB / 2)}" stroke="${colB}" stroke-width="${f2(bwB)}"${opAttr}/>`);
          if (colL) parts.push(`<line x1="${f2(x + bwL / 2)}" y1="${f2(y)}" x2="${f2(x + bwL / 2)}" y2="${f2(y + h)}" stroke="${colL}" stroke-width="${f2(bwL)}"${opAttr}/>`);
          if (colR) parts.push(`<line x1="${f2(x + w - bwR / 2)}" y1="${f2(y)}" x2="${f2(x + w - bwR / 2)}" y2="${f2(y + h)}" stroke="${colR}" stroke-width="${f2(bwR)}"${opAttr}/>`);
        }
      }

      function emitNestedSvg(el, x, y, w, h, op) {
        if (w < 0.3 || h < 0.3) return;
        const clone = el.cloneNode(true);
        simideBakeSvgClone(el, clone);
        clone.removeAttribute("style");
        clone.removeAttribute("class");
        clone.setAttribute("x", f2(x));
        clone.setAttribute("y", f2(y));
        clone.setAttribute("width", f2(w));
        clone.setAttribute("height", f2(h));
        if (!clone.getAttribute("viewBox")) {
          const bw = el.width && el.width.baseVal ? el.width.baseVal.value : 0;
          const bh = el.height && el.height.baseVal ? el.height.baseVal.value : 0;
          clone.setAttribute("viewBox", `0 0 ${f2(bw > 0 ? bw : w)} ${f2(bh > 0 ? bh : h)}`);
        }
        let s = new XMLSerializer().serializeToString(clone);
        if (op < 0.999) s = `<g opacity="${f2(op)}">${s}</g>`;
        parts.push(s);
        result.svgCount++;
      }

      // Simplified CSS painting order per element: own box, negative z-index positioned children,
      // in-flow children + text (DOM order), then positioned children (z auto/0, then positive z).
      // e.g. an absolutely positioned card SVG paints OVER the in-flow HTML it covers, as on the canvas.
      function walk(el, parentOp) {
        let cs;
        try { cs = getComputedStyle(el); } catch (e) { return []; }
        if (cs.display === "none") return [];
        const op = parentOp * (parseFloat(cs.opacity) || 0);
        if (op < 0.01) return [];
        const tag = el.localName;
        const visible = cs.visibility !== "hidden";
        const r = el.getBoundingClientRect();
        const x = r.left - rootRect.left;
        const y = r.top - rootRect.top;
        const saved = parts;
        const own = [];
        parts = own;
        try {
          if (tag === "svg") {
            if (visible) emitNestedSvg(el, x, y, r.width, r.height, op);
            return own;
          }
          if (tag === "canvas") {
            if (!visible) return own;
            const box = { x, y, w: r.width, h: r.height, kind: el.hasAttribute("data-simide-oled") ? "oled" : "canvas" };
            (box.kind === "oled" ? result.oledBoxes : result.canvasBoxes).push(box);
            const fill = simideCssColor(cs.backgroundColor) || "rgba(2,6,23,1)";
            own.push(`<rect x="${f2(x)}" y="${f2(y)}" width="${f2(r.width)}" height="${f2(r.height)}" fill="${fill}" data-simide-canvas="${box.kind}"/>`);
            return own;
          }
          if (["script", "style", "template", "title", "img", "input", "select", "textarea"].includes(tag)) return own;
          if (visible) emitBox(el, cs, x, y, r.width, r.height, op);
        } finally {
          parts = saved;
        }
        const neg = [];
        const inflow = [];
        const posZero = [];
        const posPos = [];
        for (const ch of el.childNodes) {
          if (ch.nodeType === 1) {
            let ccs;
            try { ccs = getComputedStyle(ch); } catch (e) { continue; }
            const sub = walk(ch, op);
            if (!sub.length) continue;
            if (ccs.position === "static") { inflow.push(...sub); continue; }
            const z = (ccs.zIndex === "auto") ? 0 : (parseInt(ccs.zIndex, 10) || 0);
            if (z < 0) neg.push({ z, sub });
            else if (z === 0) posZero.push(...sub);
            else posPos.push({ z, sub });
          } else if (ch.nodeType === 3 && visible && /\S/.test(ch.nodeValue || "")) {
            const color = simideCssColor(cs.color);
            if (!color) continue;
            const fs = parseFloat(cs.fontSize) || 10;
            const weight = parseInt(cs.fontWeight, 10) >= 600 ? "bold" : "normal";
            const upper = cs.textTransform === "uppercase";
            const fam = /mono/i.test(cs.fontFamily) ? "monospace" : "sans-serif";
            simideTextLinesForNode(ch, rootRect).forEach(line => {
              let t = line.text;
              if (!t) return;
              if (upper) t = t.toUpperCase();
              const baseline = line.y + line.h / 2 + fs * 0.35;
              inflow.push(`<text x="${f2(line.x)}" y="${f2(baseline)}" fill="${color}" font-size="${f2(fs)}" font-weight="${weight}" font-family="${fam}"${op < 0.999 ? ` opacity="${f2(op)}"` : ""}>${simideH(t)}</text>`);
              result.textCount++;
            });
          }
        }
        const byZ = (a, b) => a.z - b.z;
        neg.sort(byZ);
        posPos.sort(byZ);
        return own.concat(...neg.map(n => n.sub), inflow, posZero, ...posPos.map(n => n.sub));
      }

      try {
        parts = walk(root, 1);
      } finally {
        host.innerHTML = "";
      }
      result.svg = `<svg xmlns="http://www.w3.org/2000/svg" data-simide-layer="parts" data-simide-part-id="${simideA(part.id)}" viewBox="0 0 ${UW} ${UH}" width="${UW}" height="${UH}">${parts.join("")}</svg>`;
      return result;
    }
    window.simideVectorizePartVisual = simideVectorizePartVisual;

    // Single entry point used by the PDF writer (06) for every part on a viewport.
    export function simideGetPartPdfSource(part, ctx = {}) {
      const eff = getEffectivePartLayout(part);
      const det = simideRenderPartVisualDetailed(part, { view: "pdf", plotStyle: ctx.plotStyle, eff });
      simideRecordPartVisual("pdf", part.id, det.html);
      const vec = simideVectorizePartVisual(part, { eff, raw: det.raw, rot: det.rot });
      const pins = simideBuildPartPinsSvg(part, eff, { cutPins: ctx.cutPins || null });
      return { markup: det.html, svg: vec.svg, w: eff.w, h: eff.h, unrotW: vec.w, unrotH: vec.h, rot: det.rot, oledBoxes: vec.oledBoxes, canvasBoxes: vec.canvasBoxes, pins };
    }
    window.simideGetPartPdfSource = simideGetPartPdfSource;

    export function simideNormalizeVisualMarkup(html, scope) {
      let s = String(html || "");
      if (scope) s = s.split(`${scope}__`).join("");
      try {
        const tpl = document.createElement("template");
        tpl.innerHTML = s;
        s = tpl.innerHTML;
      } catch (e) { /* keep raw */ }
      return s.replace(/>\s+</g, "><").replace(/\s+/g, " ").trim();
    }

    export function simideFindPartAnywhere(partId) {
      const pools = [];
      if (currentSchematic) pools.push(currentSchematic);
      const root = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : null;
      if (root && root !== currentSchematic) pools.push(root);
      for (const schem of pools) {
        const p = (schem.parts || []).find(x => x.id === partId);
        if (p) return { part: p, schematic: schem };
      }
      return null;
    }

    export let simideSnapshotTickState = null;
    // QA: the three views must consume the exact same part markup (ids de-scoped, whitespace collapsed).
    // canvas = markup written by renderSchematicCanvas, paper = markup written by the Paper viewport
    // capture, pdf = markup consumed by the PDF writer (before vectorisation; see pdfSvg for the result).
    window.simideRenderSnapshot = function (partId, opts = {}) {
      const found = simideFindPartAnywhere(partId);
      if (!found) return { partId, canvas: "", paper: "", pdf: "", equal: false, diffHint: `Device tag '${partId}' not found on the active page` };
      const { part, schematic } = found;
      if (!simideSnapshotTickState) {
        simideSnapshotTickState = { canvasDone: false, paperDone: new Set() };
        setTimeout(() => { simideSnapshotTickState = null; }, 0);
      }
      const tick = simideSnapshotTickState;
      if (opts.refresh !== false && !tick.canvasDone && schematic === currentSchematic) {
        renderSchematicCanvas();
        tick.canvasDone = true;
      }
      const layout = (typeof getActiveCadLayoutForQa === "function") ? getActiveCadLayoutForQa() : null;
      const plotStyle = (opts.plotStyle) || (layout && layout.plotStyle) || "blueprint";
      if (!tick.paperDone.has(schematic) && typeof simideBuildViewportCapture === "function") {
        simideBuildViewportCapture(schematic, 900, 640, plotStyle, true, { view: "paper-qa" });
        tick.paperDone.add(schematic);
      }
      const pdfSrc = simideGetPartPdfSource(part, { plotStyle });
      const cRec = simidePartVisualLog.canvas[partId];
      const pRec = simidePartVisualLog.paper[partId];
      const dRec = simidePartVisualLog.pdf[partId];
      const canvas = cRec ? simideNormalizeVisualMarkup(cRec.html, simidePartScope(cRec.view, partId)) : "";
      const paper = pRec ? simideNormalizeVisualMarkup(pRec.html, simidePartScope(pRec.view, partId)) : "";
      const pdf = dRec ? simideNormalizeVisualMarkup(dRec.html, simidePartScope(dRec.view, partId)) : "";
      const equal = !!canvas && canvas === paper && paper === pdf;
      let diffHint = "";
      if (!equal) {
        const pairs = [["canvas", canvas, "paper", paper], ["paper", paper, "pdf", pdf], ["canvas", canvas, "pdf", pdf]];
        for (const [an, a, bn, b] of pairs) {
          if (a === b) continue;
          let i = 0;
          while (i < a.length && i < b.length && a[i] === b[i]) i++;
          diffHint = `${an} vs ${bn} differ at char ${i}: ${an}="${a.slice(Math.max(0, i - 30), i + 50)}" ${bn}="${b.slice(Math.max(0, i - 30), i + 50)}"`;
          break;
        }
        if (!canvas) diffHint = "Model canvas has not rendered this Device tag (other page / sub-assembly not open)";
      }
      const out = { partId, canvas, paper, pdf, equal, diffHint };
      if (opts.includePdfSvg) out.pdfSvg = pdfSrc.svg;
      return out;
    };

    export function syncTargetBoardFromCanvas() {
      const rootSchem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
      if (!rootSchem || !Array.isArray(rootSchem.parts)) return;
      const mcuPart = rootSchem.parts.find(p => p.id === "mcu1") ||
        rootSchem.parts.find(p => WOKWI_BOARDS.some(b => b.id === p.type)) ||
        rootSchem.parts.find(p => /arduino|esp32|pico|nucleo|stm32|attiny/i.test(p.type || ""));
      if (mcuPart && mcuPart.type) {
        const matchedBoard = WOKWI_BOARDS.find(b => b.id === mcuPart.type);
        const resolvedId = matchedBoard ? matchedBoard.id : mcuPart.type;
        const boardChanged = (simState.activeBoardId !== resolvedId);
        simState.activeBoardId = resolvedId;
        const bSel = document.getElementById("boardSelect");
        if (bSel) bSel.value = resolvedId;
        const bInfo = matchedBoard || WOKWI_BOARDS[0];
        const tagLbl = document.getElementById("mcuElementTag");
        if (tagLbl && bInfo) tagLbl.textContent = `${sanitizeSimIdeType(bInfo.id)} (${bInfo.pioBoard})`;
        const adjLbl = document.getElementById("lblDetectedCanvasBoard");
        if (adjLbl && bInfo) adjLbl.textContent = `Auto-MCU: ${bInfo.name.split("(")[0].trim()}`;
        if (simState.projectTree && Array.isArray(simState.projectTree.nodes)) {
          const actNode = simState.projectTree.nodes.find(n => n.id === simState.projectTree.active_node_id);
          if (actNode) actNode.board_id = resolvedId;
        }
        if (boardChanged && typeof updateCodeAndConfigEditors === "function") {
          updateCodeAndConfigEditors();
        }
      } else {
        const adjLbl = document.getElementById("lblDetectedCanvasBoard");
        if (adjLbl) adjLbl.textContent = "Auto-MCU: None on Canvas";
      }
    }

    function renderSchematicCanvas__base() {
      if (useProjectStore && typeof useProjectStore.syncFromLegacy === "function") {
        useProjectStore.syncFromLegacy();
      }
      if (useEditorStore && typeof useEditorStore.syncFromLegacy === "function") {
        useEditorStore.syncFromLegacy();
      }
      syncTargetBoardFromCanvas();
      updateSubAssemblyBreadcrumbBar();
      if (typeof syncSynchronizedViewToolbarUi === 'function') syncSynchronizedViewToolbarUi();
      const layer = document.getElementById("schematicPartsLayer");
      if (!layer) return;

      // Ensure 3-Dot Menu has "Auto-Generate from .ino" split row + its own ⋮ options button
      const threeDotMenuEl = document.getElementById("floatingThreeDotMenu");
      if (threeDotMenuEl && !document.getElementById("btnMenuAutoGenInoRow")) {
        const oldSimpleBtn = document.getElementById("btnMenuAutoGenIno");
        if (oldSimpleBtn) oldSimpleBtn.remove();
        const genRow = document.createElement("div");
        genRow.id = "btnMenuAutoGenInoRow";
        genRow.className = "w-full px-4 py-1.5 hover:bg-[#3a3d41] flex items-center justify-between transition border-b border-[#383a3e]/60";
        genRow.innerHTML = `
          <button id="btnMenuAutoGenIno" type="button" class="flex-1 flex items-center gap-3 text-left py-0.5 cursor-pointer text-cyan-300 font-semibold">
            <svg class="w-4 h-4 text-cyan-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            <span>Auto-Generate from .ino</span>
          </button>
          <button id="menuBtnInoAutoGenDots" type="button" class="p-1.5 -mr-1.5 rounded-md hover:bg-slate-600/80 text-slate-300 hover:text-cyan-300 transition cursor-pointer flex items-center justify-center" title="Configure Auto-Generate Schematic Options">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="2"></circle>
              <circle cx="12" cy="12" r="2"></circle>
              <circle cx="12" cy="19" r="2"></circle>
            </svg>
          </button>
        `;
        threeDotMenuEl.insertBefore(genRow, threeDotMenuEl.firstChild);
        document.getElementById("btnMenuAutoGenIno")?.addEventListener("click", () => {
          threeDotMenuEl.classList.add("hidden");
          generateSchematicFromActiveIno();
        });
        document.getElementById("menuBtnInoAutoGenDots")?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          toggleInoAutoGenPopover(ev);
        });
      }

      const blankOverlayEl = document.getElementById("blankCanvasOverlayCard");
      if (blankOverlayEl) blankOverlayEl.remove();
      if (!currentSchematic.parts || currentSchematic.parts.length === 0) {
        layer.innerHTML = "";
        simideLiveCanvasAdopt(layer, "empty", [], []);
        renderSchematicWires();
        drawOledScreen();
        simideLiveCanvasCommit(layer);
        return;
      }

      // Connection points drawn as opened (cut conductor / missing expected connection) — shared with Paper + PDF
      const cutPins = simideComputeCutPinSet(currentSchematic);

      const visibleCanvasParts = (typeof getVisiblePartsForSchematicMode === "function")
        ? getVisiblePartsForSchematicMode(currentSchematic)
        : currentSchematic.parts;
      const isTocPg = (typeof getActiveSchemPageId === "function") && (typeof simideIsReportPage === "function" ? simideIsReportPage(currentSchematic, getActiveSchemPageId(currentSchematic)) : (typeof simideIsTocPage === "function" && simideIsTocPage(currentSchematic, getActiveSchemPageId(currentSchematic)))); // P68/P96: report page, empty by design
      if (isSchematicSymbolMode() && visibleCanvasParts.length === 0 && !isTocPg) {
        const actPgObj = (typeof getActiveSchemPageObj === "function") ? getActiveSchemPageObj(currentSchematic) : { num: 1, title: "Page" };
        const emptyPageHtml = `
          <div style="left:${CANVAS_PAD_X + 260}px; top:${CANVAS_PAD_Y + 180}px; width:460px;" class="absolute z-30 bg-slate-900/95 border-2 border-dashed border-amber-400/60 rounded-xl p-4 text-center mono space-y-2 shadow-2xl pointer-events-auto">
            <div class="text-amber-300 font-bold text-sm">📄 ${simideH(actPgObj.title)} (P.${actPgObj.num}) — Halaman Kosong</div>
            <div class="text-slate-300 text-[11px] leading-relaxed">Belum ada komponen pada halaman skematik ini. Klik komponen di halaman lain lalu pilih <strong>Move to Page</strong> pada popup menu, atau tambahkan komponen baru.</div>
            <div class="pt-1 flex items-center justify-center gap-2">
              <button type="button" onclick="window.setActiveSchemPageId('page_1')" class="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/50 font-bold text-[11px] cursor-pointer">⬅ Kembali ke Page 1</button>
            </div>
          </div>
        `;
        layer.innerHTML = emptyPageHtml;
        simideLiveCanvasAdopt(layer, "empty-page", [], [], emptyPageHtml);
      } else {
        const canvasPlotStyle = (typeof simideCanvasPlotStyle === "function" ? simideCanvasPlotStyle() : null); // Request 52: canvas = print palette on paper
        const partHtmlList = visibleCanvasParts.map(part => simideRenderPartElementHtml(part, { view: "canvas", interactive: true, cutPins, plotStyle: canvasPlotStyle }));
        layer.innerHTML = partHtmlList.join("");
        simideLiveCanvasAdopt(layer, "parts", visibleCanvasParts, partHtmlList);
      }

      if (typeof syncLiveWokwiElementScales === "function") {
        syncLiveWokwiElementScales();
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => syncLiveWokwiElementScales());
        }
      }
      renderSchematicWires();
      attachSchematicPartEvents();
      drawOledScreen();
      if (typeof window.updateCadPropertyManager === 'function') window.updateCadPropertyManager();
      if (typeof simideApplyErcFocusToPartsDom === "function") simideApplyErcFocusToPartsDom({ force: true });
      simideLiveCanvasCommit(layer);
    }

    // ========================================================================
    // 6B. LIVE CANVAS UPDATE (simulation ticks) — revision-based rendering
    //    renderSchematicCanvas() = structural render (always rebuilds every part; used by every edit and
    //    by simideNotifySchematicChanged(..., {canvas:"full"})). It records the structure signature.
    //    simideRenderLiveCanvas() = tick path: if the structure signature changed (parts, positions,
    //    rotations, geometry attrs, conductors / waypoints, view mode, pin mode, page, sub-assembly,
    //    node, theme) it falls back to the structural render; otherwise it rebuilds each part's markup
    //    string (cheap), patches in place only the parts whose markup changed (LED, relay, OLED,
    //    readings...) and lets renderSchematicWires() skip the DOM when the conductor markup is equal.
    // ========================================================================
    export const simideLiveCanvas = {
      valid: false, forceFull: false, layerEl: null, mode: "", structSig: "", revision: 0,
      partHtml: new Map(), partEls: new Map(), partInputsSig: ""
    };
    export const simideCanvasRenderStats = { full: 0, live: 0, patchedParts: 0, inputsChanged: 0, lastMode: "", lastMs: 0, revision: 0 };
    window.simideCanvasRenderStats = simideCanvasRenderStats;

    export function simideCanvasStructureSig() {
      const schem = currentSchematic;
      const root = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : schem;
      const tree = simState.projectTree;
      const nodes = (tree && Array.isArray(tree.nodes))
        ? tree.nodes.map(n => [n.id, n.name, n.target_key, n.board_id, !!String(n.ino_file || "").trim(), !!String(n.companion_ino_file || "").trim(), !!String(n.diagram_file || "").trim()])
        : [];
      let rootParts = "";
      if (root && root !== schem && Array.isArray(root.parts)) {
        rootParts = simideObjToken(root);
        root.parts.forEach(p => { rootParts += "|" + (p && p.id) + ":" + (p && p.type); });
      }
      const de = document.documentElement;
      return JSON.stringify([
        simState.activeSubAssemblyId || "", simState.canvasViewMode || "", simState.pinPlacementMode || "", !!simState.showAllBoardPins,
        simState.schemWireDisplayMode || "", simState.showRatsnest !== false, simState.activePreset || "", simState.activeBoardId || "",
        tree ? (tree.active_node_id || "") : "", nodes, de ? de.className : "", de ? (de.getAttribute("data-theme") || "") : "", rootParts,
        (typeof simideCanvasPlotStyle === "function" ? simideCanvasPlotStyle() : null) || "", typeof simideConductorStyle === "function" ? JSON.stringify(simideConductorStyle()) : ""
      ]) + "\u0000" + simideSymbolTextScale() + "\u0000" + simideWokwiSpecFingerprint() + "\u0000" + simideSchematicGeometryKey(schem); // P68: header layout depends on the annotative text scale
    }

    // Live-state signature of every part visual: everything the part renderers (this file) read besides
    // the structure — simulator node state, selection / routing source, pin mode, peripheral telemetry,
    // every part's attrs (renderers may show another part's state), sub-assembly contents, connectivity
    // (isRoleConnected / cut connection points) and the expected-connection list. Unchanged signature ->
    // no part markup is rebuilt on that tick. Keys below are step counters that no renderer draws
    // (verified: not referenced in src/02 or src/03*); remove a key here if a renderer starts to show it.
    // Failover / flow-retry timers of the firmware-aligned model (src/04) count every tick while a state is held;
    // no renderer draws them. QA R11.3 fails when a steady-state tick still changes the live signature.
    export const SIMIDE_RENDER_UNUSED_NODE_KEYS = new Set(["cnt", "rotation_timer_s", "override_timer_s", "fo_verify_s", "fo_cooldown_s",
      "fo_seri_done", "flow_lost_s", "emergency_clear_s", "test_timer_a_s", "test_timer_b_s", "fo_retry_a", "fo_retry_b", "force_off_cut_radar"]);
    window.SIMIDE_RENDER_UNUSED_NODE_KEYS = SIMIDE_RENDER_UNUSED_NODE_KEYS;
    export function simideNodeStateJson(node) {
      if (!node || typeof node !== "object") return String(node);
      const o = {};
      for (const k in node) if (!SIMIDE_RENDER_UNUSED_NODE_KEYS.has(k)) o[k] = node[k];
      return JSON.stringify(o);
    }
    export function simideLivePartInputsSig() {
      try {
        const root = (typeof getRootMainSchematic === "function") ? (getRootMainSchematic() || currentSchematic) : currentSchematic;
        let s = simideNodeStateJson(simState.mega1) + "\u0001" + simideNodeStateJson(simState.mega2) + "\u0001" +
          JSON.stringify([simState.activePreset || "", !!simState.running, simState.selectedPartId ?? null, (simState.selectedPartIds || []).join(","),
            simState.wiringFromPin ? String(simState.wiringFromPin.key || "") : null, isActualPartPinMode(), simState.ercMode || ""]) +
          "\u0001" + JSON.stringify(simState.peripheralTelemetry || null) + "\u0001" + simideConnectivitySig(root) +
          "\u0001" + simideExpectedConnectionsKey();
        const sheets = (root && root !== currentSchematic) ? [root, currentSchematic] : [currentSchematic];
        sheets.forEach(sh => (sh && Array.isArray(sh.parts) ? sh.parts : []).forEach(p => {
          if (!p) return;
          s += "\u0002" + p.id + JSON.stringify(p.attrs || null);
          if (p.sub_schematic) s += "\u0003" + simideObjToken(p.sub_schematic) + JSON.stringify(p.sub_schematic);
        }));
        if (root && root !== currentSchematic) s += "\u0004" + simideSchematicGeometryKey(root);
        return s;
      } catch (e) {
        return "!unsigned:" + (simideSet__simideObjTokenSeq(simideObjTokenSeq + 1));
      }
    }

    // Called by the structural render right after it rewrote #schematicPartsLayer.
    export function simideLiveCanvasAdopt(layer, mode, parts, htmlList, overlayHtml = "") {
      const st = simideLiveCanvas;
      st.layerEl = layer;
      st.mode = mode;
      st.partHtml = new Map();
      st.partEls = new Map();
      st.partInputsSig = "";
      simideClaimRenderedNodes(layer.childNodes);
      if (mode === "parts") {
        layer.querySelectorAll(":scope > .schem-part[data-part-id]").forEach(el => st.partEls.set(el.getAttribute("data-part-id"), el));
        parts.forEach((p, i) => st.partHtml.set(String(p.id), htmlList[i]));
        // Duplicate Device tags or unexpected markup: never patch, always rebuild.
        if (st.partEls.size !== parts.length || st.partHtml.size !== parts.length) st.mode = "unsafe";
        parts.forEach((p, i) => {
          const el = st.partEls.get(String(p.id));
          if (el) simideApplyProIconsIfNeeded(el, htmlList[i]);
        });
        st.partInputsSig = simideLivePartInputsSig();
      } else if (overlayHtml) {
        simideApplyProIconsIfNeeded(layer, overlayHtml);
      }
    }

    export function simideLiveCanvasCommit(layer) {
      const st = simideLiveCanvas;
      const sig = simideCanvasStructureSig();
      if (sig !== st.structSig) st.revision++;
      st.structSig = sig;
      st.valid = true;
      st.forceFull = false;
      st.layerEl = layer;
      simideCanvasRenderStats.full++;
      simideCanvasRenderStats.revision = st.revision;
    }

    // Structure revision (increments each time a structural render sees a new structure signature).
    window.simideSchematicRevision = function () {
      return { structural: simideLiveCanvas.revision, valid: simideLiveCanvas.valid, mode: simideLiveCanvas.mode };
    };
    // Force the next live update to do a structural render (for code that changes something the
    // signature cannot see).
    window.simideInvalidateCanvasStructure = function () {
      simideLiveCanvas.forceFull = true;
    };

    export function simideParseSingleElement(html) {
      const box = document.createElement("div");
      box.innerHTML = html;
      return (box.childElementCount === 1) ? box.firstElementChild : null;
    }

    export function simideRenderLiveCanvas(reason = "tick") {
      const now = () => ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now());
      const t0 = now();
      const layer = document.getElementById("schematicPartsLayer");
      if (!layer) return "none";
      const st = simideLiveCanvas;
      let mode = "live";
      const goFull = () => {
        simideSet__simideGeomKeyMemo(null);
        mode = "full";
        renderSchematicCanvas();
        return mode;
      };
      try {
        simideSet__simideGeomKeyMemo(null);
        simideSet__simideGeomKeyMemo({ schem: currentSchematic, key: simideSchematicGeometryKey(currentSchematic) });
        const sig = simideCanvasStructureSig();
        if (!st.valid || st.forceFull || st.mode === "unsafe" || st.layerEl !== layer || sig !== st.structSig) return goFull();

        if (useProjectStore && typeof useProjectStore.syncFromLegacy === "function") useProjectStore.syncFromLegacy();
        if (useEditorStore && typeof useEditorStore.syncFromLegacy === "function") useEditorStore.syncFromLegacy();

        if (st.mode === "parts") {
          const visible = (typeof getVisiblePartsForSchematicMode === "function")
            ? getVisiblePartsForSchematicMode(currentSchematic)
            : currentSchematic.parts;
          if (!Array.isArray(visible) || visible.length !== st.partHtml.size) return goFull();
          const inputsSig = simideLivePartInputsSig();
          const inputsChanged = inputsSig !== st.partInputsSig;
          if (inputsChanged) simideCanvasRenderStats.inputsChanged++;
          const cutPins = inputsChanged ? simideComputeCutPinSet(currentSchematic) : null;
          const canvasPlotStyle = (typeof simideCanvasPlotStyle === "function" ? simideCanvasPlotStyle() : null);
          const replaced = [];
          if (inputsChanged) for (const part of visible) {
            const id = String(part.id);
            const prev = st.partHtml.get(id);
            const oldEl = st.partEls.get(id);
            if (prev === undefined || !oldEl || oldEl.parentNode !== layer) return goFull();
            const html = simideRenderPartElementHtml(part, { view: "canvas", interactive: true, cutPins, plotStyle: canvasPlotStyle });
            if (html === prev) continue;
            const newEl = simideParseSingleElement(html);
            if (!newEl) return goFull();
            layer.replaceChild(newEl, oldEl);
            st.partHtml.set(id, html);
            st.partEls.set(id, newEl);
            replaced.push({ el: newEl, html });
          }
          if (inputsChanged) st.partInputsSig = inputsSig;
          if (replaced.length) {
            simideSet__simideGeomKeyMemo(null);
            const els = replaced.map(r => r.el);
            simideClaimRenderedNodes(els);
            replaced.forEach(r => simideApplyProIconsIfNeeded(r.el, r.html));
            attachSchematicPartEvents(els);
            if (typeof syncLiveWokwiElementScales === "function") {
              syncLiveWokwiElementScales();
              if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => syncLiveWokwiElementScales());
            }
            if (els.some(el => el.querySelector("canvas"))) drawOledScreen();
            simideCanvasRenderStats.patchedParts += replaced.length;
            if (typeof simideCanvasTextScale === "function") simideCanvasTextScale(); // annotative text (src/03j)
          }
        }
        renderSchematicWires();
        if (typeof syncSynchronizedViewToolbarUi === "function") syncSynchronizedViewToolbarUi({ live: true });
        simideCanvasRenderStats.live++;
        return mode;
      } finally {
        simideSet__simideGeomKeyMemo(null);
        simideCanvasRenderStats.lastMode = mode;
        simideCanvasRenderStats.lastReason = String(reason || "");
        simideCanvasRenderStats.lastMs = Math.round((now() - t0) * 100) / 100;
      }
    }
    window.simideRenderLiveCanvas = simideRenderLiveCanvas;

// FND-A2 M2 step B: renderSchematicCanvas is a replaceable hook. Callers always call renderSchematicCanvas(); a module that wraps or silences it swaps the
// implementation with simideSwap__renderSchematicCanvas(fn), which returns the previous one (classic code did this through window.renderSchematicCanvas).
// The current implementation lives on the hoisted function itself, so the hook works from the first line of any module.
export function renderSchematicCanvas(...args) {
  return (/** @type {any} */ (renderSchematicCanvas).__impl || renderSchematicCanvas__base).apply(this, args);
}
export function simideSwap__renderSchematicCanvas(fn) {
  const prev = /** @type {any} */ (renderSchematicCanvas).__impl || renderSchematicCanvas__base;
  /** @type {any} */ (renderSchematicCanvas).__impl = fn;
  return prev;
}
