import "./03j_sheets_and_viewports.js";
import { closeSubAssemblyView, currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { SIMIDE_IEC_SYMBOL, createNewSchematicPage, ensureSchematicPagesInitialized, getActiveSchemPageId, getEffectivePartLayout, getPartSchemPageId, getSchematicPages, getVisiblePartsForSchematicMode, setActiveSchemPageId } from "./02d_schematic_pages_and_part_specs.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, SIMIDE_ERC_RULES, getIecDesignatorForPart, isMcuBoardPart, showToast, simideNotifySchematicChanged } from "./03_canvas_svg_and_wiring.js";
import { computeAllArrangedWirePolylines, getArrangeConfig, renderSchematicWires, simideConductorStyle } from "./03c_canvas_wire_router.js";
import { evaluateCircuitVerification, getConnSchemDisplayMode, isSchematicSymbolMode, simideUpdateErcMenuButton } from "./03e_canvas_erc_crossprobe.js";
import { simideIecPinDisplayName } from "./03b2_board_svgs_and_iec_symbols.js";
import { getPartModeLeft, getPartModeTop } from "./02c_wokwi_pin_catalog_and_layout.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideGetProjectTitleBlock, simideReorderPage, simideSetProjectTitleBlock, simideTitleBlockNodeName, simideXrefForPin } from "./03g_schematic_pages_eplan.js";
import { simideGetTitleBlockTemplate } from "./03i_title_block_editor.js";
import { simideDisplayPageNumber, simideGetTreeModel, simideSchematicIndex, simideSetPageNumbering } from "./03h_schematic_tree.js";
import { loadNodeIntoWorkspace, saveTreeToLocalStorage } from "./05b_project_tree_sidebar.js";
import { simideSaveNow } from "./03j_sheets_and_viewports.js";
import { pushSchematicHistory } from "./06_cad_paper_layout_and_custom_parts.js";
import { simideSaveTextExport } from "./03f_design_export_and_checks.js";
import { pageFrameOf } from "./modules/schematic_pages.mjs";
import { NET_CLASSES, conductorWireNumbers, deleteNet, netMessages, netOf, potentialGroups, renumberWires, resolveNets, setNetData, wireListCsv, wireListRows } from "./modules/nets.mjs";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_COMMON_ABBREVIATIONS, SIMIDE_IEC_COLOUR_CODES, SIMIDE_REPORT_PAGE_ORDER, simideAbbreviationRows, simideAddReportPage, simideAddTocPage, simideApplyTocMode, simideCableAnnotSvg, simideCableListRows, simideCableUsage, simideCablesOf, simideCloseCoverProperties, simideConductorAnnotRects, simideConductorDataText, simideContactMirrorRects, simideContactMirrorRows, simideCoverColourRows, simideCoverData, simideCoverPageSvg, simideCoverPropertiesOk, simideDeleteCable, simideDeviceAnnotSvg, simideFillConductorCableForm, simideFillConductorDataForm, simideFirmwareDeviceProposals, simideIoListRows, simideIsReportPage, simideIsTocPage, simideMcuPinIo, simideMechLinks, simideNextCableTag, simideNormalizeTerminalRef, simideOpenCablesDialog, simideOpenCoverProperties, simideOpenFirmwareGenerator, simideOrderReportPages, simidePartsListRows, simideProjectAbbreviations, simideRefreshAbbrCheck, simideRenderAbbrSettings, simideRenderCoverSettings, simideRenderIecAnnotationsSvg, simideReportDocType, simideReportKindOf, simideReportPageSvg, simideSaveCoverData, simideSaveProjectAbbreviations, simideSetCable, simideSetConductorCable, simideSetConductorData, simideSetPartAbbreviation, simideSetPartFunctionAndLink, simideSyncReportPages, simideTerminalRows, simideTocMode, simideTocPageSvg, simideTocPdfPages, simideTocRows, simideTocRowsOfShownSystem, simideTocScopeOf;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_COMMON_ABBREVIATIONS":
      SIMIDE_COMMON_ABBREVIATIONS = value;
      break;
    case "SIMIDE_IEC_COLOUR_CODES":
      SIMIDE_IEC_COLOUR_CODES = value;
      break;
    case "SIMIDE_REPORT_PAGE_ORDER":
      SIMIDE_REPORT_PAGE_ORDER = value;
      break;
    case "simideAbbreviationRows":
      simideAbbreviationRows = value;
      break;
    case "simideAddReportPage":
      simideAddReportPage = value;
      break;
    case "simideAddTocPage":
      simideAddTocPage = value;
      break;
    case "simideApplyTocMode":
      simideApplyTocMode = value;
      break;
    case "simideCableAnnotSvg":
      simideCableAnnotSvg = value;
      break;
    case "simideCableListRows":
      simideCableListRows = value;
      break;
    case "simideCableUsage":
      simideCableUsage = value;
      break;
    case "simideCablesOf":
      simideCablesOf = value;
      break;
    case "simideCloseCoverProperties":
      simideCloseCoverProperties = value;
      break;
    case "simideConductorAnnotRects":
      simideConductorAnnotRects = value;
      break;
    case "simideConductorDataText":
      simideConductorDataText = value;
      break;
    case "simideContactMirrorRects":
      simideContactMirrorRects = value;
      break;
    case "simideContactMirrorRows":
      simideContactMirrorRows = value;
      break;
    case "simideCoverColourRows":
      simideCoverColourRows = value;
      break;
    case "simideCoverData":
      simideCoverData = value;
      break;
    case "simideCoverPageSvg":
      simideCoverPageSvg = value;
      break;
    case "simideCoverPropertiesOk":
      simideCoverPropertiesOk = value;
      break;
    case "simideDeleteCable":
      simideDeleteCable = value;
      break;
    case "simideDeviceAnnotSvg":
      simideDeviceAnnotSvg = value;
      break;
    case "simideFillConductorCableForm":
      simideFillConductorCableForm = value;
      break;
    case "simideFillConductorDataForm":
      simideFillConductorDataForm = value;
      break;
    case "simideFirmwareDeviceProposals":
      simideFirmwareDeviceProposals = value;
      break;
    case "simideIoListRows":
      simideIoListRows = value;
      break;
    case "simideIsReportPage":
      simideIsReportPage = value;
      break;
    case "simideIsTocPage":
      simideIsTocPage = value;
      break;
    case "simideMcuPinIo":
      simideMcuPinIo = value;
      break;
    case "simideMechLinks":
      simideMechLinks = value;
      break;
    case "simideNextCableTag":
      simideNextCableTag = value;
      break;
    case "simideNormalizeTerminalRef":
      simideNormalizeTerminalRef = value;
      break;
    case "simideOpenCablesDialog":
      simideOpenCablesDialog = value;
      break;
    case "simideOpenCoverProperties":
      simideOpenCoverProperties = value;
      break;
    case "simideOpenFirmwareGenerator":
      simideOpenFirmwareGenerator = value;
      break;
    case "simideOrderReportPages":
      simideOrderReportPages = value;
      break;
    case "simidePartsListRows":
      simidePartsListRows = value;
      break;
    case "simideProjectAbbreviations":
      simideProjectAbbreviations = value;
      break;
    case "simideRefreshAbbrCheck":
      simideRefreshAbbrCheck = value;
      break;
    case "simideRenderAbbrSettings":
      simideRenderAbbrSettings = value;
      break;
    case "simideRenderCoverSettings":
      simideRenderCoverSettings = value;
      break;
    case "simideRenderIecAnnotationsSvg":
      simideRenderIecAnnotationsSvg = value;
      break;
    case "simideReportDocType":
      simideReportDocType = value;
      break;
    case "simideReportKindOf":
      simideReportKindOf = value;
      break;
    case "simideReportPageSvg":
      simideReportPageSvg = value;
      break;
    case "simideSaveCoverData":
      simideSaveCoverData = value;
      break;
    case "simideSaveProjectAbbreviations":
      simideSaveProjectAbbreviations = value;
      break;
    case "simideSetCable":
      simideSetCable = value;
      break;
    case "simideSetConductorCable":
      simideSetConductorCable = value;
      break;
    case "simideSetConductorData":
      simideSetConductorData = value;
      break;
    case "simideSetPartAbbreviation":
      simideSetPartAbbreviation = value;
      break;
    case "simideSetPartFunctionAndLink":
      simideSetPartFunctionAndLink = value;
      break;
    case "simideSyncReportPages":
      simideSyncReportPages = value;
      break;
    case "simideTerminalRows":
      simideTerminalRows = value;
      break;
    case "simideTocMode":
      simideTocMode = value;
      break;
    case "simideTocPageSvg":
      simideTocPageSvg = value;
      break;
    case "simideTocPdfPages":
      simideTocPdfPages = value;
      break;
    case "simideTocRows":
      simideTocRows = value;
      break;
    case "simideTocRowsOfShownSystem":
      simideTocRowsOfShownSystem = value;
      break;
    case "simideTocScopeOf":
      simideTocScopeOf = value;
      break;
  }
  return value;
}
let openNetsDialog = () => null; // set by the "Nets & wire numbers" section (P181 B2/B4), opened from the Reports menu
// SimIDE — src/03k_iec_annotations.js (Request 68, benchmark EPLAN / ELCAD, items BENCH-2/4/5/7)
// IEC 61082-1 schematic annotations drawn on schematic pages (canvas = Paper = PDF, one renderer):
//   BENCH-5  conductor data on a conductor: cross-section / type / IEC 60757 colour code (conn[4].xsec / ctype / ccode),
//            text along the longest segment (vertical text on vertical segments, read from the right), plus the project
//            default conductor note (conductorStyle.defaultNote) above the title block;
//   BENCH-7  terminal inline on a conductor (conn[4].terminal = "-X10:47"): terminal circle + strip tag + number;
//   BENCH-4  contact mirror under relay / contactor symbols: each contact (NO / NC) with its terminal numbers and
//            the device tag + /page.column the contact's load-side conductor goes to;
//   BENCH-2  table-of-contents pages for the project PDF (pure PDF content streams, Helvetica / Courier).
// Public: simideRenderIecAnnotationsSvg(schem, plotStyle), simideContactMirrorRects(schem), simideContactMirrorRows(schem, part),
//   simideConductorDataText(conn), simideNormalizeTerminalRef(raw), simideSetConductorData(idx, data), simideTocPdfPages(entries, opts),
//   SIMIDE_IEC_COLOUR_CODES.
// Depends on (runtime): currentSchematic, getEffectivePartLayout, getPinCoordinates, getIecDesignatorForPart,
//   simideXrefForPin (03g), computeAllArrangedWirePolylines / getArrangeConfig (03c), getConnSchemDisplayMode (03e).
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const IEC = () => SIMIDE_IEC_SYMBOL || { textPin: 20, textMin: 14.4, grid: 32 };

  // IEC 60757 conductor colour codes
  window.SIMIDE_IEC_COLOUR_CODES = simideBind__("SIMIDE_IEC_COLOUR_CODES", ["BK", "BN", "RD", "OG", "YE", "GN", "BU", "VT", "GY", "WH", "PK", "TQ", "GNYE"]);

  // ---------------------------------------------------------------- BENCH-5 conductor data
  const clean = (v, n) => String(v == null ? "" : v).replace(/[<>"'`]/g, "").trim().slice(0, n);
  window.simideConductorDataText = simideBind__("simideConductorDataText", function (conn) {
    const m = (conn && conn[4]) || {};
    return [clean(m.xsec, 16), clean(m.ctype, 24), clean(m.ccode, 6)].filter(Boolean).join(" ");
  });
  // "-x10:47" / "X10 47" / "x10.47" -> "-X10:47"; "" when not a strip + terminal
  window.simideNormalizeTerminalRef = simideBind__("simideNormalizeTerminalRef", function (raw) {
    const t = String(raw == null ? "" : raw).trim();
    if (!t) return "";
    const m = t.match(/^([-=+]?[A-Za-z][A-Za-z0-9.+=-]*?)\s*[:.\s]\s*([A-Za-z0-9]+)$/);
    if (!m) return "";
    let strip = m[1].toUpperCase();
    if (!/^[-=+]/.test(strip)) strip = "-" + strip;
    return `${strip}:${m[2]}`;
  });
  // Writes conductor data on a connection (undo + sync). data: { xsec, ctype, ccode, terminal }
  window.simideSetConductorData = simideBind__("simideSetConductorData", function (idx, data) {
    const s = currentSchematic;
    const conn = s && s.connections && s.connections[idx];
    if (!conn) return null;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Conductor data");
    conn[4] = conn[4] || {};
    const d = data || {};
    const set = (k, v) => { if (v) conn[4][k] = v; else delete conn[4][k]; };
    if ("xsec" in d) set("xsec", clean(d.xsec, 16));
    if ("ctype" in d) set("ctype", clean(d.ctype, 24));
    if ("ccode" in d) set("ccode", SIMIDE_IEC_COLOUR_CODES.indexOf(String(d.ccode || "").toUpperCase()) !== -1 ? String(d.ccode).toUpperCase() : "");
    if ("terminal" in d) set("terminal", simideNormalizeTerminalRef(d.terminal));
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("conductor-data", { canvas: "full", sync: true });
    return conn[4];
  });

  // longest segment of a polyline [[x,y],...] -> { a, b, len, vertical }
  function longestSeg(pts) {
    let best = null;
    for (let i = 1; i < (pts || []).length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!best || len > best.len) best = { a, b, len, vertical: Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) };
    }
    return best;
  }

  // P181 B2: wire numbers of the conductors (Map index -> number), empty when hidden in Conductor style.
  function shownWireNumbers(s) {
    let on = true;
    try { on = simideConductorStyle().wireNumbers !== false; } catch (e) { on = true; }
    return on ? conductorWireNumbers(s) : new Map();
  }
  const hasCdata = m => !!(m.xsec || m.ctype || m.ccode || m.terminal);
  // Wire number places (one helper for the renderer and Auto-Arrange): on the longest segment, the other side of the
  // conductor data, clear of the terminal; greedy along the segment until the label clears the labels already placed
  // (parallel bus conductors sit a few units apart). -> Map(idx -> { p: [x, y], vertical, rect })
  const WIRE_NO_TRIES = [0.5, 0.3, 0.7, 0.15, 0.85, 0.4, 0.6, 0.22, 0.78];
  const boxesOverlap = (a, b) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
  // Text of the page is drawn larger on a scaled page frame (annotative text, src/03j): place with the shown size.
  function pageTextScale(s) {
    try {
      const root = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || s;
      const f = pageFrameOf(root, typeof getActiveSchemPageId === "function" ? getActiveSchemPageId(root) : undefined);
      return Math.max(1, Number(f && f.scale) || 1);
    } catch (e) { return 1; }
  }
  // one place: point on the conductor, text anchor and the label box (fs = shown text size)
  function wireNoPlace(p, vertical, wn, fs) {
    const w = wn.length * fs * 0.62;
    return vertical
      ? { p, vertical, at: [p[0] + 4 + fs * 0.75, p[1]], rect: { x1: p[0] + 3, x2: p[0] + 5 + fs, y1: p[1] - w / 2, y2: p[1] + w / 2 } }
      : { p, vertical, at: [p[0], p[1] + 6 + fs * 0.8], rect: { x1: p[0] - w / 2, x2: p[0] + w / 2, y1: p[1] + 4, y2: p[1] + 6 + fs } };
  }
  function wireNoOptions(m, seg, wn, fs) {
    const termAt = m.terminal ? ([m.xsec, m.ctype, m.ccode].some(Boolean) ? 0.3 : 0.5) : -1;
    return WIRE_NO_TRIES.filter(f => Math.abs(f - termAt) > 0.12)
      .map(f => wireNoPlace([seg.a[0] + (seg.b[0] - seg.a[0]) * f, seg.a[1] + (seg.b[1] - seg.a[1]) * f], seg.vertical, wn, fs));
  }
  // longest segment of a conductor drawn as a line (not as interruption points), long enough for a label
  function labelSegment(c, poly) {
    if (typeof getConnSchemDisplayMode === "function" && getConnSchemDisplayMode(c) === "ports") return null;
    const seg = longestSeg(poly);
    return seg && seg.len >= 24 ? seg : null;
  }
  function placeWireNumbers(s, polys, wireNos, fs0) {
    const placed = new Map(), taken = [], fs = fs0 * pageTextScale(s);
    ((s && s.connections) || []).forEach((c, idx) => {
      const wn = wireNos.get(idx);
      const seg = wn ? labelSegment(c, (polys || [])[idx]) : null;
      if (!seg) return;
      const options = wireNoOptions((c && c[4]) || {}, seg, wn, fs);
      const pick = options.find(o => !taken.some(r => boxesOverlap(r, o.rect))) || options[0];
      taken.push(pick.rect);
      placed.set(idx, pick);
    });
    return placed;
  }

  // Rectangles of the conductor annotations (same geometry as the renderer below) for Auto-Arrange (Request 69):
  // [{ x1, y1, x2, y2, connIdx, partId, kind: "cdata" | "terminal", flag: true }]. polylines = router result.
  window.simideConductorAnnotRects = simideBind__("simideConductorAnnotRects", function (schem, polylines) {
    const s = schem || currentSchematic;
    const K = IEC(), fs = K.textMin || 14.4, fsT = K.textPin || 20, lh = fs * 1.15, cw = 0.62;
    const out = [];
    const wireNoPlaces = s ? placeWireNumbers(s, polylines, shownWireNumbers(s), fs) : new Map();
    ((s && s.connections) || []).forEach((c, idx) => {
      const m = (c && c[4]) || {};
      const own = String((c && c[0]) || "").slice(0, String((c && c[0]) || "").lastIndexOf(":"));
      if (wireNoPlaces.has(idx)) out.push(Object.assign({}, wireNoPlaces.get(idx).rect, { connIdx: idx, partId: own, kind: "wireno", flag: true, id: `wireno:${idx}` }));
      if (!hasCdata(m)) return;
      if (typeof getConnSchemDisplayMode === "function" && getConnSchemDisplayMode(c) === "ports") return;
      const seg = longestSeg((polylines || [])[idx]);
      if (!seg || seg.len < 24) return;
      const lines = [clean(m.xsec, 16), clean(m.ctype, 24), clean(m.ccode, 6)].filter(Boolean);
      const at = f => [seg.a[0] + (seg.b[0] - seg.a[0]) * f, seg.a[1] + (seg.b[1] - seg.a[1]) * f];
      if (lines.length) {
        const dp = at(m.terminal ? 0.7 : 0.5), w = lines.reduce((x, t) => Math.max(x, t.length), 0) * fs * cw, h = lines.length * lh;
        out.push(seg.vertical ? { x1: dp[0] - 6 - w, x2: dp[0], y1: dp[1] - h / 2 - fs * 0.5, y2: dp[1] + h / 2 } : { x1: dp[0], x2: dp[0] + 3 + w, y1: dp[1] - 6 - h, y2: dp[1] });
        Object.assign(out[out.length - 1], { connIdx: idx, partId: own, kind: "cdata", flag: true, id: `cdata:${idx}` });
      }
      if (m.terminal) {
        const tp = at(lines.length ? 0.3 : 0.5), cut = m.terminal.lastIndexOf(":");
        const w = Math.max(m.terminal.slice(0, cut).length * fsT, m.terminal.slice(cut + 1).length * fs) * cw;
        out.push(seg.vertical ? { x1: tp[0] - 6 - w, x2: tp[0] + 6 + w, y1: tp[1] - fsT * 0.6, y2: tp[1] + fsT * 0.6 }
          : { x1: tp[0] - w / 2, x2: tp[0] + w / 2, y1: tp[1] - 6 - fsT, y2: tp[1] + 6 + fs });
        Object.assign(out[out.length - 1], { connIdx: idx, partId: own, kind: "terminal", flag: true, id: `terminal:${idx}` });
      }
    });
    return out;
  });

  // ---------------------------------------------------------------- BENCH-4 contact mirror
  const isSwitching = t => /contactor|relay/.test(t);
  function contactPairs(part) {
    const t = String(part.type || "").toLowerCase();
    if (!isSwitching(t)) return [];
    const names = (getEffectivePartLayout(part).pins || []).map(p => String(p.name));
    const has = n => names.indexOf(n) !== -1;
    const pick = (...c) => c.find(has) || null;
    const out = [];
    if (/contactor/.test(t)) {
      [["L1", "T1"], ["L2", "T2"], ["L3", "T3"]].forEach(([a, b]) => { if (has(a) || has(b)) out.push({ kind: "NO", a: has(a) ? a : null, b: has(b) ? b : null, load: has(b) ? b : a, main: true }); });
      const n13 = pick("13", "13_NO"), n14 = pick("14", "14_NO"), n21 = pick("21", "21_NC"), n22 = pick("22", "22_NC");
      if (n13 || n14) out.push({ kind: "NO", a: n13, b: n14, load: n14 || n13 });
      if (n21 || n22) out.push({ kind: "NC", a: n21, b: n22, load: n22 || n21 });
      return out;
    }
    // relay: changeover contacts COMk / NOk / NCk (or COM / NO / NC)
    const chans = new Set();
    names.forEach(n => { const m = n.match(/^(?:COM|NO|NC)(\d*)$/i); if (m) chans.add(m[1]); });
    Array.from(chans).sort((x, y) => (Number(x) || 0) - (Number(y) || 0)).forEach(k => {
      const com = has("COM" + k) ? "COM" + k : null, no = has("NO" + k) ? "NO" + k : null, nc = has("NC" + k) ? "NC" + k : null;
      if (no) out.push({ kind: "NO", a: com, b: no, load: no });
      if (nc) out.push({ kind: "NC", a: com, b: nc, load: nc });
    });
    return out;
  }
  // Rows of the mirror: { kind, label: "13-14", ref: "-Y1 /2.5" | "", used }
  window.simideContactMirrorRows = simideBind__("simideContactMirrorRows", function (schem, part) {
    const s = schem || currentSchematic;
    const pairs = contactPairs(part);
    if (!pairs.length) return [];
    const conns = (s && s.connections) || [];
    const disp = n => (n == null ? "" : (typeof simideIecPinDisplayName === "function" ? simideIecPinDisplayName(n) : n));
    return pairs.map(p => {
      let ref = "";
      for (const c of conns) {
        if (!Array.isArray(c)) continue;
        const ends = [String(c[0] || ""), String(c[1] || "")];
        const mine = `${part.id}:${p.load}`;
        const k = ends.indexOf(mine);
        if (k === -1) continue;
        const other = ends[1 - k], cut = other.lastIndexOf(":");
        const oid = other.slice(0, cut), opin = other.slice(cut + 1);
        const op = (s.parts || []).find(q => q && String(q.id) === oid);
        if (!op) continue;
        const tag = (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(op, s).code : oid;
        const xr = (typeof simideXrefForPin === "function") ? simideXrefForPin(s, op, opin) : null;
        ref = `${tag}${xr ? " " + xr.text : ""}`;
        break;
      }
      return { kind: p.kind, label: [disp(p.a), disp(p.b)].filter(Boolean).join("-"), ref, used: !!ref, main: !!p.main };
    });
  });
  function mirrorGeom(part, rows) {
    const K = IEC();
    const fs = K.textMin || 14.4, rowH = fs * 1.5;
    const eff = getEffectivePartLayout(part);
    const left = ((typeof getPartModeLeft === "function") ? getPartModeLeft(part) : (part.left || 0)) + (CANVAS_PAD_X || (typeof CANVAS_PAD_X !== "undefined" ? CANVAS_PAD_X : 0));
    const top = ((typeof getPartModeTop === "function") ? getPartModeTop(part) : (part.top || 0)) + (CANVAS_PAD_Y || (typeof CANVAS_PAD_Y !== "undefined" ? CANVAS_PAD_Y : 0));
    const lead = (K.lead || 16);
    const maxRef = rows.reduce((m, r) => Math.max(m, (r.label.length + 1 + r.ref.length)), 8);
    const w = Math.max(120, 34 + maxRef * fs * 0.62);
    // under the symbol (EPLAN place) unless conductors leave the symbol downwards — then beside it, on the right
    const pins = eff.pins || [];
    const below = !pins.some(p => p && p.side === "bottom");
    const rightFree = !pins.some(p => p && p.side === "right");
    const x = below ? left + lead : (rightFree ? left + (eff.w || 200) + 6 : left - w - 6);
    const y = below ? top + (eff.h || 100) + 6 : top + lead + (K.header || 56);
    return { x, y, w, h: rows.length * rowH + 6, fs, rowH };
  }
  // Obstacles for the router / Auto-Arrange (same geometry as the drawing). Kind "mirror".
  window.simideContactMirrorRects = simideBind__("simideContactMirrorRects", function (schem) {
    const s = schem || currentSchematic;
    if (!s || !Array.isArray(s.parts)) return [];
    const parts = (typeof getVisiblePartsForSchematicMode === "function") ? getVisiblePartsForSchematicMode(s, "schematic") : s.parts;
    const out = [];
    parts.forEach(p => {
      if (!p || !isSwitching(String(p.type || "").toLowerCase())) return;
      const rows = simideContactMirrorRows(s, p);
      if (!rows.length) return;
      const g = mirrorGeom(p, rows);
      out.push({ x1: g.x, x2: g.x + g.w, y1: g.y, y2: g.y + g.h, id: `mirror:${p.id}`, flag: true, kind: "mirror", partId: p.id, pin: null });
    });
    return out;
  });

  // ---------------------------------------------------------------- renderer (canvas + Paper + PDF)
  window.simideRenderIecAnnotationsSvg = simideBind__("simideRenderIecAnnotationsSvg", function (schemObj, plotStyle) {
    const s = schemObj || currentSchematic;
    if (!s || !Array.isArray(s.parts) || typeof isSchematicSymbolMode !== "function" || !isSchematicSymbolMode()) return "";
    const light = plotStyle === "white" || plotStyle === "monochrome";
    const ink = light ? "#0f172a" : "#e2e8f0", sub = light ? "#334155" : "#94a3b8", accent = light ? "#0f172a" : "#fbbf24";
    const K = IEC(), fs = K.textMin || 14.4, fsT = K.textPin || 20;
    let svg = (typeof simideTocPageSvg === "function") ? simideTocPageSvg(s, plotStyle) : ""; // table-of-contents page
    if (typeof simideReportPageSvg === "function") svg += simideReportPageSvg(s, plotStyle); // BENCH-12 report pages (P96)
    if (typeof simideCableAnnotSvg === "function") svg += simideCableAnnotSvg(s, plotStyle); // BENCH-6 cables -W (P97)
    if (typeof simideDeviceAnnotSvg === "function") svg += simideDeviceAnnotSvg(s, plotStyle); // BENCH-10 mechanical link + function text (P101)

    // conductor data + inline terminals
    const conns = s.connections || [];
    const wireNos = shownWireNumbers(s);
    const want = wireNos.size > 0 || conns.some(c => c && c[4] && hasCdata(c[4]));
    if (want && typeof computeAllArrangedWirePolylines === "function") {
      let res = null;
      try { res = computeAllArrangedWirePolylines(s, typeof getArrangeConfig === "function" ? getArrangeConfig() : {}); } catch (e) { res = null; }
      const polys = (res && res.polylines) || [];
      const wireNoPlaces = placeWireNumbers(s, polys, wireNos, fs);
      conns.forEach((c, idx) => {
        const m = (c && c[4]) || {};
        const wn = wireNoPlaces.has(idx) ? wireNos.get(idx) : "";
        if (!hasCdata(m) && !wn) return;
        if (typeof getConnSchemDisplayMode === "function" && getConnSchemDisplayMode(c) === "ports") return;
        const seg = longestSeg(polys[idx]);
        if (!seg || seg.len < 24) return;
        const txt = simideConductorDataText(c);
        const mx = (seg.a[0] + seg.b[0]) / 2, my = (seg.a[1] + seg.b[1]) / 2;
        // terminal at 1/3 of the segment, conductor data at 2/3 (both when present)
        const at = f => [seg.a[0] + (seg.b[0] - seg.a[0]) * f, seg.a[1] + (seg.b[1] - seg.a[1]) * f];
        const tp = m.terminal ? at(txt ? 0.3 : 0.5) : null, dp = txt ? at(m.terminal ? 0.7 : 0.5) : null;
        svg += `<g class="iec-conductor-annot" data-conn-idx="${idx}">`;
        if (dp) {
          // stacked lines beside the conductor (as EPLAN / ELCAD): cross-section / type / colour, read from the bottom;
          // a short tick across the conductor marks which conductor the data belongs to
          const lines = [clean(m.xsec, 16), clean(m.ctype, 24), clean(m.ccode, 6)].filter(Boolean);
          const lh = fs * 1.15;
          if (seg.vertical) {
            svg += `<line x1="${(dp[0] - 4).toFixed(1)}" y1="${dp[1].toFixed(1)}" x2="${dp[0].toFixed(1)}" y2="${dp[1].toFixed(1)}" stroke="${ink}" stroke-width="1"/>`;
            lines.forEach((t, k) => { svg += `<text data-iec-cdata="1" x="${(dp[0] - 6).toFixed(1)}" y="${(dp[1] - (lines.length - 1) * lh / 2 + k * lh + fs * 0.35).toFixed(1)}" text-anchor="end" fill="${sub}" font-family="monospace" font-size="${fs}">${H(t)}</text>`; });
          } else {
            svg += `<line x1="${dp[0].toFixed(1)}" y1="${(dp[1] - 4).toFixed(1)}" x2="${dp[0].toFixed(1)}" y2="${dp[1].toFixed(1)}" stroke="${ink}" stroke-width="1"/>`;
            lines.forEach((t, k) => { svg += `<text data-iec-cdata="1" x="${(dp[0] + 3).toFixed(1)}" y="${(dp[1] - 6 - (lines.length - 1 - k) * lh).toFixed(1)}" text-anchor="start" fill="${sub}" font-family="monospace" font-size="${fs}">${H(t)}</text>`; });
          }
        }
        if (tp) {
          const cut = m.terminal.lastIndexOf(":"), strip = m.terminal.slice(0, cut), num = m.terminal.slice(cut + 1);
          svg += `<circle data-iec-terminal="1" cx="${tp[0].toFixed(1)}" cy="${tp[1].toFixed(1)}" r="3.2" fill="${light ? "#ffffff" : "#0f172a"}" stroke="${ink}" stroke-width="1.2"/>`;
          if (seg.vertical) {
            svg += `<text x="${(tp[0] - 6).toFixed(1)}" y="${(tp[1] + fsT * 0.35).toFixed(1)}" text-anchor="end" fill="${accent}" font-family="monospace" font-weight="bold" font-size="${fsT}">${H(strip)}</text>`;
            svg += `<text x="${(tp[0] + 6).toFixed(1)}" y="${(tp[1] + fs * 0.35).toFixed(1)}" text-anchor="start" fill="${ink}" font-family="monospace" font-size="${fs}">${H(num)}</text>`;
          } else {
            svg += `<text x="${tp[0].toFixed(1)}" y="${(tp[1] - 6).toFixed(1)}" text-anchor="middle" fill="${accent}" font-family="monospace" font-weight="bold" font-size="${fsT}">${H(strip)}</text>`;
            svg += `<text x="${tp[0].toFixed(1)}" y="${(tp[1] + 6 + fs * 0.8).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="monospace" font-size="${fs}">${H(num)}</text>`;
          }
        }
        if (wn) {
          // P181 B2: wire number (EPLAN connection designation) on the other side of the conductor data
          // vertical conductor: text rotated to read from the right (IEC 61082-1), so parallel conductors keep it apart
          const at = wireNoPlaces.get(idx).at, ax = at[0].toFixed(1), ay = at[1].toFixed(1);
          svg += `<text data-iec-wireno="1" x="${ax}" y="${ay}"${seg.vertical ? ` transform="rotate(-90 ${ax} ${ay})"` : ""} text-anchor="middle" fill="${ink}" font-family="monospace" font-size="${fs}">${H(wn)}</text>`;
        }
        svg += `</g>`;
        void mx; void my;
      });
    }

    // contact mirrors
    const parts = (typeof getVisiblePartsForSchematicMode === "function") ? getVisiblePartsForSchematicMode(s, "schematic") : s.parts;
    parts.forEach(p => {
      if (!p || !isSwitching(String(p.type || "").toLowerCase())) return;
      const rows = simideContactMirrorRows(s, p);
      if (!rows.length) return;
      const g = mirrorGeom(p, rows);
      svg += `<g class="iec-contact-mirror" data-mirror-part="${H(p.id)}">`;
      rows.forEach((r, i) => {
        const y = g.y + 4 + i * g.rowH + g.rowH / 2, x = g.x;
        // contact glyph: NO = open make contact, NC = break contact with stop (IEC 60617 07-02-01 / 07-02-03)
        svg += `<line x1="${x}" y1="${y}" x2="${x + 6}" y2="${y}" stroke="${ink}" stroke-width="1"/><line x1="${x + 18}" y1="${y}" x2="${x + 24}" y2="${y}" stroke="${ink}" stroke-width="1"/>`;
        svg += r.kind === "NO"
          ? `<line x1="${x + 6}" y1="${y}" x2="${x + 17}" y2="${y - 5}" stroke="${ink}" stroke-width="1"/>`
          : `<line x1="${x + 6}" y1="${y}" x2="${x + 19}" y2="${y + 4}" stroke="${ink}" stroke-width="1"/><line x1="${x + 18}" y1="${y}" x2="${x + 18}" y2="${y + 5}" stroke="${ink}" stroke-width="1"/>`;
        svg += `<text x="${x + 30}" y="${(y + g.fs * 0.35).toFixed(1)}" fill="${r.used ? ink : sub}" font-family="monospace" font-size="${g.fs}">${H(r.label)}${r.ref ? "  " + H(r.ref) : ""}</text>`;
      });
      svg += `</g>`;
    });

    // project default conductor note (bottom right, above the title block)
    let note = "";
    try { note = String((simideConductorStyle && simideConductorStyle().defaultNote) || ""); } catch (e) { note = ""; }
    if (note && typeof window.simidePageFrameOf === "function") {
      const fr = window.simidePageFrameOf(s);
      if (fr && fr.show) {
        const padX = typeof CANVAS_PAD_X !== "undefined" ? CANVAS_PAD_X : 0, padY = typeof CANVAS_PAD_Y !== "undefined" ? CANVAS_PAD_Y : 0;
        let ty = padY + fr.originY + fr.height - 6;
        try { if (typeof window.simideTitleBlockRect === "function" && typeof simideGetTitleBlockTemplate === "function") { const tr = window.simideTitleBlockRect(fr, padX, padY, simideGetTitleBlockTemplate()); if (tr && Number.isFinite(tr.y)) ty = tr.y - 6; } } catch (e) { /* frame only */ }
        svg += `<text data-iec-default-note="1" x="${(padX + fr.originX + fr.width - 8).toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="end" fill="${ink}" font-family="monospace" font-size="${fsT}">${H(note)}</text>`;
      }
    }
    return svg;
  });

  // ---------------------------------------------------------------- BENCH-2 table of contents (PDF)
  const pdfStr = v => String(v == null ? "" : v).replace(/[→]/g, "->").replace(/[←]/g, "<-").replace(/[—–]/g, "-").replace(/[⇄↔]/g, "<->")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  // entries: [{ title: "P.3 Main Circuit", path: ["Group", "Node", ...], ptW, ptH }] -> PDF page objects for simidePdfAssemble
  window.simideTocPdfPages = simideBind__("simideTocPdfPages", function (entries, opts) {
    const o = opts || {};
    const list = (entries || []).filter(Boolean);
    if (!list.length) return [];
    const ptW = list[0].ptW || 1190.55, ptH = list[0].ptH || 841.89;
    const m = 40, rowH = 15, headY = ptH - m - 30, first = headY - 34;
    const perPage = Math.max(5, Math.floor((first - m - 20) / rowH));
    const pages = [];
    const startNo = Number(o.startPage) || 1;
    for (let p = 0; p * perPage < list.length; p++) {
      const chunk = list.slice(p * perPage, (p + 1) * perPage);
      let c = "";
      c += `0 0 0 RG 0.8 w ${m} ${m} ${ptW - 2 * m} ${ptH - 2 * m} re S\n`;
      c += `BT /F4 16 Tf ${m + 14} ${headY} Td (${pdfStr(o.title || "Table of contents")}) Tj ET\n`;
      if (o.subtitle) c += `BT /F3 9 Tf ${m + 14} ${headY - 14} Td (${pdfStr(o.subtitle)}) Tj ET\n`;
      const cols = [m + 14, m + 70, m + 470];
      c += `BT /F4 9 Tf ${cols[0]} ${first + 6} Td (Page) Tj ET BT /F4 9 Tf ${cols[1]} ${first + 6} Td (Description) Tj ET BT /F4 9 Tf ${cols[2]} ${first + 6} Td (Structure \\(project > system > sub-assembly\\)) Tj ET\n`;
      c += `0.5 w ${m + 10} ${first + 2} m ${ptW - m - 10} ${first + 2} l S\n`;
      chunk.forEach((e, i) => {
        const y = first - (i + 1) * rowH + 4;
        const t = String(e.title || ""), mm = t.match(/^(P\.\d+)\s*(.*)$/);
        c += `BT /F1 9 Tf ${cols[0]} ${y} Td (${pdfStr(mm ? mm[1] : startNo + p * perPage + i)}) Tj ET\n`;
        c += `BT /F3 9 Tf ${cols[1]} ${y} Td (${pdfStr((mm ? mm[2] : t).slice(0, 70))}) Tj ET\n`;
        c += `BT /F3 8 Tf ${cols[2]} ${y} Td (${pdfStr((e.path || []).join(" > ").slice(0, 90))}) Tj ET\n`;
        c += `0.2 w ${m + 10} ${y - 4} m ${ptW - m - 10} ${y - 4} l S\n`;
      });
      c += `BT /F3 8 Tf ${ptW - m - 90} ${m + 8} Td (TOC ${p + 1} / ${Math.ceil(list.length / perPage)}) Tj ET\n`;
      pages.push({ content: c, ptW, ptH, title: `Table of contents${Math.ceil(list.length / perPage) > 1 ? " " + (p + 1) : ""}`, path: [], toc: true });
    }
    return pages;
  });
})();

// Wire popover form (BENCH-5 / BENCH-7) and Check run rule ERC-TRM-001 (Request 68)
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  let curIdx = null;
  window.simideFillConductorDataForm = simideBind__("simideFillConductorDataForm", function (idx) {
    curIdx = idx;
    const c = currentSchematic && currentSchematic.connections && currentSchematic.connections[idx];
    const m = (c && c[4]) || {};
    const set = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v || ""; };
    set("popWireXsec", m.xsec); set("popWireCtype", m.ctype); set("popWireCcode", m.ccode); set("popWireTerminal", m.terminal);
  });
  document.addEventListener("change", e => {
    const id = e.target && e.target.id;
    const map = { popWireXsec: "xsec", popWireCtype: "ctype", popWireCcode: "ccode", popWireTerminal: "terminal" };
    if (!map[id] || curIdx == null) return;
    const res = simideSetConductorData(curIdx, { [map[id]]: e.target.value });
    if (id === "popWireTerminal" && e.target.value && !(res && res.terminal) && typeof showToast === "function") showToast("Terminal must be <strip>:<number>, e.g. -X10:47", "warning");
    simideFillConductorDataForm(curIdx);
  }, true);

  // ERC-TRM-001: the same inline terminal (strip:number) used by two conductors of different nets on one page set
  function simideTerminalRule(ctx) {
    const s = ctx && ctx.schematic;
    if (!s || !Array.isArray(s.connections)) return [];
    const seen = new Map(), out = [];
    s.connections.forEach((c, i) => {
      const t = c && c[4] && c[4].terminal;
      if (!t) return;
      if (seen.has(t)) out.push({ severity: "warning", code: "ERC-TRM-001", text: `Terminal ${t} is placed on two conductors (#${seen.get(t)} and #${i}) — each terminal number is used once per strip.` });
      else seen.set(t, i);
    });
    return out;
  }
  simideTerminalRule.ruleId = "simide-inline-terminals";
  if (!SIMIDE_ERC_RULES.some(r => r && r.ruleId === simideTerminalRule.ruleId)) SIMIDE_ERC_RULES.push(simideTerminalRule);
})();

// BENCH-2 as a real page (Request 68, user: "halaman table of content ini juga muncul di pages seperti model eplan"):
// a schematic page with kind "toc" is a generated report page — its table is drawn from the page list each time
// (canvas = Paper = PDF through simideRenderIecAnnotationsSvg), like EPLAN's "Table of contents" report page.
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  // [{ num, title, where, pageId, sub }] of the shown node: root pages, then each sub-assembly's pages
  // Request 69: the whole project (every system of the Schematic Tree, its pages and its sub-assembly pages, in the
  // project page numbering); falls back to the shown system when the tree is not available.
  // Request 71: scope of a table of contents (IEC 61082-1 / IEC 61355: a document set belongs to an object):
  //   "system"  — the system (=) the ToC page sits in, its pages and the sub-assemblies below it (default);
  //   "project" — every system of the project.
  // opts: { scope, nodeId } (default: scope of the shown ToC page, the active system)
  window.simideTocScopeOf = simideBind__("simideTocScopeOf", function (schem, pageId) {
    const s = schem || currentSchematic;
    const pg = ((s && s.schemPages) || []).find(p => p && p.id === (pageId || (typeof getActiveSchemPageId === "function" ? getActiveSchemPageId(s) : null)));
    return (pg && pg.tocScope === "project") ? "project" : "system";
  });
  window.simideTocRows = simideBind__("simideTocRows", function (opts) {
    const o = opts || {};
    const scope = o.scope || simideTocScopeOf();
    const activeNode = o.nodeId || (simState.projectTree && simState.projectTree.active_node_id) || "";
    try {
      if (typeof simideSchematicIndex === "function" && typeof simideGetTreeModel === "function") {
        const idx = simideSchematicIndex({ counts: false }), model = simideGetTreeModel({ counts: false });
        const nums = (model && model.numbers) || {};
        const order = (model && Array.isArray(model.nodeOrder) && model.nodeOrder.length) ? model.nodeOrder : idx.nodes.map(n => n.id);
        const rows = [];
        order.forEach(id => {
          const n = idx.nodes.find(x => x.id === id);
          if (!n) return;
          if (scope === "system" && activeNode && id !== activeNode) return; // only this system and what is below it
          // system scope: the structure column is relative to the system (its name is in the heading)
          const sysName = scope === "system" ? "" : (n.name || id);
          (n.pages || []).forEach(pg => {
            const e = nums[`${id}|${pg.id}`];
            if (!e) return;
            if (pg.project) { if (scope === "project") rows.push({ num: e.num, title: pg.title || "", where: "project", pageId: pg.id, node: id, projectLevel: true }); return; } // P72
            rows.push({ num: e.num, title: pg.title || "", where: sysName || "—", pageId: pg.id, node: id });
          });
          // P76: a sub-assembly page keeps its own title (e.g. "Contactors & pump motors"); a generated title shows the sub-assembly name
          const subTitle = (sb, pg) => (!pg.title || /^Page \d+\s*[—-]\s*(Main Circuit|Sub-Circuit)$/i.test(String(pg.title))) ? (sb.title || sb.id) : pg.title;
          (n.subs || []).forEach(sb => (sb.pages || []).forEach(pg => { const e = nums[`${id}|sub:${sb.id}|${pg.id}`]; if (e) rows.push({ num: e.num, title: subTitle(sb, pg), where: sysName ? `${sysName} > ${sb.title || sb.id}` : `> ${sb.title || sb.id}`, pageId: pg.id, node: id, sub: sb.id }); }));
        });
        if (rows.length) {
          // a ToC page title edited by the user is shown as stored (the index carries page titles of every system)
          // P87: project-level pages first, then system by system in tree order, page number inside a system
          const rank = r => r.projectLevel ? -1 : order.indexOf(r.node);
          return rows.sort((a, b) => (rank(a) - rank(b)) || ((Number(a.num) || 0) - (Number(b.num) || 0)));
        }
      }
    } catch (e) { /* fall back below */ }
    return simideTocRowsOfShownSystem();
  });
  window.simideTocRowsOfShownSystem = simideBind__("simideTocRowsOfShownSystem", function () {
    const root = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
    if (!root) return [];
    const pages = s => (typeof getSchematicPages === "function" ? getSchematicPages(s) : (s.schemPages || []));
    const num = (s, pg) => (typeof simideDisplayPageNumber === "function" ? simideDisplayPageNumber(s, pg.id, pg.num) : pg.num);
    const node = (typeof simideTitleBlockNodeName === "function" && simideTitleBlockNodeName(root)) || "";
    const out = [];
    pages(root).forEach(pg => out.push({ num: num(root, pg), title: pg.title || "", where: node, pageId: pg.id, kind: pg.kind || "" }));
    (root.parts || []).forEach(h => {
      if (!h || !h.sub_schematic || !Array.isArray(h.sub_schematic.parts) || !h.sub_schematic.parts.length) return;
      const tag = (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(h, root).code : h.id;
      // a sub-assembly page still carrying the generated title is shown under the sub-assembly's name (as P56)
      const shownTitle = pg => (/^Page \d+\s*[—-]\s*(Main Circuit|Sub-Circuit)$/i.test(String(pg.title || "")) || !pg.title) ? String(h.label || h.id) : pg.title;
      pages(h.sub_schematic).forEach(pg => out.push({ num: num(h.sub_schematic, pg), title: shownTitle(pg), where: `${node} > ${tag} ${h.label || ""}`.trim(), pageId: pg.id, sub: h.id }));
    });
    return out.sort((a, b) => (Number(a.num) || 0) - (Number(b.num) || 0));
  });
  window.simideIsTocPage = simideBind__("simideIsTocPage", function (schem, pageId) {
    const s = schem || currentSchematic;
    const pg = ((s && s.schemPages) || []).find(p => p && p.id === pageId);
    return !!(pg && pg.kind === "toc");
  });
  // Creates (or opens) the table-of-contents page of the shown node, placed first.
  window.simideAddTocPage = simideBind__("simideAddTocPage", function () {
    const root = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
    if (simState.activeSubAssemblyId && typeof closeSubAssemblyView === "function") closeSubAssemblyView();
    const s = currentSchematic;
    let pg = (s.schemPages || []).find(p => p && p.kind === "toc");
    if (!pg) {
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Table of contents page");
      pg = createNewSchematicPage("Table of contents", s);
      pg.kind = "toc";
      if (typeof simideReorderPage === "function") simideReorderPage(pg.id, 0, { system: true });
      if (typeof showToast === "function") showToast("📑 Table of contents page added (first page)", "success");
    }
    setActiveSchemPageId(pg.id, s, true);
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("toc-page", { canvas: "full", sync: true });
    void root;
    return pg.id;
  });
  // Sets the scope of the ToC page of the shown system ("system" | "project"); undo + save.
  window.simideSetTocScope = function (scope) {
    const s = currentSchematic;
    const pg = ((s && s.schemPages) || []).find(p => p && p.kind === "toc");
    if (!pg) return null;
    const v = scope === "project" ? "project" : "system";
    if ((pg.tocScope || "system") === v) return v;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Table of contents scope");
    if (v === "project") pg.tocScope = "project"; else delete pg.tocScope;
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("toc-scope", { canvas: "full", sync: true });
    // P76: the page moves between PROJECT documents and its system in the Schematic Tree — redraw the tree / page bar
    ["renderProjectSchematicSubTab", "renderProjectTreeSidebar", "syncSynchronizedViewToolbarUi"].forEach(fn => { try { if (typeof window[fn] === "function") window[fn](); } catch (e) { /* panel not open */ } });
    return v;
  };
  // Request 76: one choice for the whole project (projectTree.toc_mode):
  //   "system"  — every system gets its own ToC page as its first page (its pages + sub-assemblies);
  //   "project" — one ToC at the project level (PROJECT documents), kept in the first system; the others are removed.
  // Systems without a schematic are skipped. Each changed system is saved; the shown system is restored at the end.
  window.simideTocMode = simideBind__("simideTocMode", function () { const t = simState.projectTree || {}; return t.toc_mode === "project" ? "project" : "system"; });
  window.simideApplyTocMode = simideBind__("simideApplyTocMode", async function (mode, opts) {
    const o = opts || {};
    const want = mode === "project" ? "project" : "system";
    const tree = simState.projectTree || (simState.projectTree = { nodes: [] });
    tree.toc_mode = want;
    // Request 77 (IEC 61355 / IEC 61082-1: sheets are numbered within a document): ToC per system = one document set per
    // system -> page numbers restart at 1 in every system; Whole project = one document -> numbered 1..N through the project.
    if (typeof simideSetPageNumbering === "function") simideSetPageNumbering(want === "project" ? "project" : "node");
    if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
    try { fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ toc_mode: want }) }).catch(() => {}); } catch (e) { /* offline */ }
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const model = (typeof simideGetTreeModel === "function") ? simideGetTreeModel({ counts: false }) : null;
    const idx = (typeof simideSchematicIndex === "function") ? simideSchematicIndex({ counts: false }) : { nodes: [] };
    const order = (model && model.nodeOrder) || idx.nodes.map(n => n.id);
    const withSchem = order.filter(id => { const n = idx.nodes.find(x => x.id === id); return n && n.hasDiagram; });
    const orig = tree.active_node_id;
    if (simState.activeSubAssemblyId && typeof closeSubAssemblyView === "function") closeSubAssemblyView();
    const changed = [];
    for (let i = 0; i < withSchem.length; i++) {
      const id = withSchem[i];
      if (tree.active_node_id !== id) { await loadNodeIntoWorkspace(id, false); for (let w = 0; w < 40 && tree.active_node_id !== id; w++) await sleep(100); await sleep(o.loadWait || 600); }
      const S = currentSchematic;
      if (!S || !Array.isArray(S.schemPages)) continue;
      const tocs = S.schemPages.filter(p => p && p.kind === "toc");
      let touched = false;
      if (want === "system" || i === 0) {
        let pg = tocs[0];
        if (!pg) { pg = createNewSchematicPage("Table of contents", S); pg.kind = "toc"; touched = true; }
        if (typeof simideReorderPage === "function" && S.schemPages[0] !== pg) { simideReorderPage(pg.id, 0, { system: true }); touched = true; }
        if (want === "project" && pg.tocScope !== "project") { pg.tocScope = "project"; touched = true; }
        if (want === "system" && pg.tocScope) { delete pg.tocScope; touched = true; }
        tocs.slice(1).forEach(x => { S.schemPages = S.schemPages.filter(p => p !== x); touched = true; });
      } else if (tocs.length) {
        const ids = new Set(tocs.map(x => x.id));
        S.schemPages = S.schemPages.filter(p => !ids.has(p.id));
        if (ids.has(S.activeSchemPageId) && S.schemPages[0]) S.activeSchemPageId = S.schemPages[0].id;
        touched = true;
      }
      if (touched) {
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("toc-mode", { canvas: "full", sync: true });
        if (typeof simideSaveNow === "function") { try { await simideSaveNow(); } catch (e) { /* reported by the save button */ } }
        changed.push(id);
      }
    }
    if (orig && tree.active_node_id !== orig) { await loadNodeIntoWorkspace(orig, false); for (let w = 0; w < 40 && tree.active_node_id !== orig; w++) await sleep(100); }
    ["renderProjectSchematicSubTab", "renderProjectTreeSidebar"].forEach(fn => { try { if (typeof window[fn] === "function") window[fn](); } catch (e) { /* panel not open */ } });
    if (typeof showToast === "function") showToast(want === "project" ? "📑 One table of contents for the whole project (PROJECT documents)" : `📑 Table of contents in every system (${withSchem.length})`, "success");
    return { mode: want, systems: withSchem.length, changed };
  });
  // "☰ Contents" button: opens / creates the ToC page; on the ToC page it offers the scope.
  window.simideTocButton = function (btn) {
    const s = currentSchematic;
    const pid = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(s) : null;
    if (!simideIsTocPage(s, pid)) return simideAddTocPage();
    document.getElementById("simideTocScopeMenu")?.remove();
    const cur = simideTocMode(); // P76: project-wide choice
    const m = document.createElement("div");
    m.id = "simideTocScopeMenu";
    const r = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : { left: 200, top: 400 };
    m.setAttribute("style", `position:fixed;left:${Math.max(8, r.left - 120)}px;top:${Math.max(8, r.top - 96)}px;z-index:99990;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:6px;font:11px monospace;color:#e2e8f0;min-width:250px`);
    m.classList.add("simide-pop"); // P91 EPLAN-style popover frame
    const opt = (v, label, hint) => `<label style="display:flex;gap:6px;align-items:flex-start;padding:4px;cursor:pointer"><input type="radio" name="tocScope" value="${v}" ${cur === v ? "checked" : ""}><span>${label}<br><span style="color:#64748b">${hint}</span></span></label>`;
    m.innerHTML = `<div style="color:#fbbf24;font-weight:bold;padding:2px 4px">Table of contents shows</div>` +
      opt("system", "This system only — in every system", "each system gets its own ToC (its pages + sub-assemblies); IEC: one document set per system") +
      opt("project", "Whole project", "one ToC at the project level (PROJECT documents)");
    m.addEventListener("change", e => { if (e.target && e.target.name === "tocScope") { m.remove(); simideApplyTocMode(e.target.value); } });
    setTimeout(() => document.addEventListener("pointerdown", function off(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("pointerdown", off, true); } }, true), 0);
    document.body.appendChild(m);
    return m;
  };
  // SVG of the table inside the page frame (plane coordinates)
  window.simideTocPageSvg = simideBind__("simideTocPageSvg", function (schem, plotStyle) {
    const s = schem || currentSchematic;
    const pid = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(s) : null;
    if (!simideIsTocPage(s, pid) || typeof window.simidePageFrameOf !== "function") return "";
    const fr = window.simidePageFrameOf(s, pid);
    if (!fr) return "";
    const padX = typeof CANVAS_PAD_X !== "undefined" ? CANVAS_PAD_X : 0, padY = typeof CANVAS_PAD_Y !== "undefined" ? CANVAS_PAD_Y : 0;
    const light = plotStyle === "white" || plotStyle === "monochrome";
    const ink = light ? "#0f172a" : "#e2e8f0", line = light ? "#475569" : "#475569", head = light ? "#0f172a" : "#fbbf24";
    const K = SIMIDE_IEC_SYMBOL || { textPin: 20, textTag: 28 };
    const fs = K.textPin || 20, rowH = fs * 1.6;
    const x0 = padX + fr.originX + fr.width * 0.04, x1 = padX + fr.originX + fr.width * 0.96;
    let y = padY + fr.originY + fr.height * 0.08;
    let tbTop = padY + fr.originY + fr.height - 8;
    try { if (typeof window.simideTitleBlockRect === "function") { const tr = window.simideTitleBlockRect(fr, padX, padY, simideGetTitleBlockTemplate()); if (tr && Number.isFinite(tr.y)) tbTop = tr.y - 8; } } catch (e) { /* no title block */ }
    const cPage = x0 + 8, cDesc = x0 + (x1 - x0) * 0.1, cWhere = x0 + (x1 - x0) * 0.6;
    let svg = `<g data-iec-toc-page="1">`;
    const scope = simideTocScopeOf(s, pid);
    const sysName = (typeof simideTitleBlockNodeName === "function" && simideTitleBlockNodeName((typeof getRootMainSchematic === "function" && getRootMainSchematic()) || s)) || "";
    let projName = "";
    try { projName = (simideGetProjectTitleBlock && simideGetProjectTitleBlock().project) || ""; } catch (e) { projName = ""; }
    const heading = scope === "project" ? `Table of contents — project ${projName || ""}`.trim() : `Table of contents — system =${sysName}`;
    svg += `<text data-toc-scope="${scope}" x="${x0}" y="${y}" fill="${head}" font-family="monospace" font-weight="bold" font-size="${K.textTag || 28}">${H(heading)}</text>`;
    y += rowH * 1.4;
    svg += `<text x="${cPage}" y="${y}" fill="${ink}" font-family="monospace" font-weight="bold" font-size="${fs}">Page</text><text x="${cDesc}" y="${y}" fill="${ink}" font-family="monospace" font-weight="bold" font-size="${fs}">Description</text>${scope === "project" ? `<text x="${cWhere}" y="${y}" fill="${ink}" font-family="monospace" font-weight="bold" font-size="${fs}">Structure (=)</text>` : ""}`;
    svg += `<line x1="${x0}" y1="${y + fs * 0.5}" x2="${x1}" y2="${y + fs * 0.5}" stroke="${line}" stroke-width="1.2"/>`;
    const rows = simideTocRows({ scope });
    let shown = 0;
    for (const r of rows) {
      if (y + rowH * 2 > tbTop) { svg += `<text x="${cDesc}" y="${y + rowH}" fill="${ink}" font-family="monospace" font-size="${fs}">… ${rows.length - shown} more page(s)</text>`; break; }
      y += rowH;
      svg += `<text x="${cPage}" y="${y}" fill="${ink}" font-family="monospace" font-size="${fs}">${H("/" + r.num)}</text>`;
      svg += `<text x="${cDesc}" y="${y}" fill="${ink}" font-family="monospace" font-size="${fs}">${H(String(r.title).slice(0, 60))}</text>`;
      // P105: IEC 61355 / EPLAN ToC = page, description and the structure identifier (IEC 81346 "=" of the system) only;
      // a free "sub-assembly" path is no IEC column — the system scope drops the column (the system is in the heading).
      if (scope === "project" && !r.projectLevel) { const sy = String(r.where || "").split(" > ")[0].trim(); if (sy && sy !== "—") svg += `<text x="${cWhere}" y="${y}" fill="${ink}" font-family="monospace" font-size="${fs}">${H(("=" + sy).slice(0, 48))}</text>`; }
      svg += `<line x1="${x0}" y1="${y + fs * 0.5}" x2="${x1}" y2="${y + fs * 0.5}" stroke="${line}" stroke-width="0.4"/>`;
      shown++;
    }
    return svg + `</g>`;
  });
})();

// BENCH-12 (Request 96): report pages like EPLAN — "Parts list" and "Terminal diagram" are schematic pages with
// kind "partslist" / "terminals"; their tables are generated from the system's devices every time the page is drawn
// (canvas = Paper = PDF through simideRenderIecAnnotationsSvg), exactly like the table-of-contents page (P68).
// Data is never invented: manufacturer / part number come only from part.attrs (manufacturer, partNumber/orderNumber).
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  const KINDS = {
    cover: { title: "Cover sheet", doc: "Cover sheet" },
    partslist: { title: "Parts list", doc: "Parts list" },
    terminals: { title: "Terminal diagram", doc: "Terminal diagram" },
    cables: { title: "Cable list", doc: "Cable list" },
    abbrev: { title: "List of abbreviations", doc: "List of abbreviations" },
    iolist: { title: "PLC I/O overview", doc: "PLC overview" }
  };
  window.SIMIDE_REPORT_KINDS = KINDS;
  const pageOf = (s, pid) => ((s && s.schemPages) || []).find(p => p && p.id === pid);
  const activeId = s => (typeof getActiveSchemPageId === "function" ? getActiveSchemPageId(s) : null);
  window.simideReportKindOf = simideBind__("simideReportKindOf", function (schem, pageId) {
    const s = schem || currentSchematic, pg = pageOf(s, pageId || activeId(s));
    return pg && (pg.kind === "toc" || KINDS[pg.kind]) ? pg.kind : "";
  });
  // any generated report page (ToC, parts list, terminal diagram): no devices by design
  window.simideIsReportPage = simideBind__("simideIsReportPage", function (schem, pageId) { return !!simideReportKindOf(schem, pageId); });
  window.simideReportDocType = simideBind__("simideReportDocType", function (pg) { return pg && pg.kind === "toc" ? "Table of contents" : (pg && KINDS[pg.kind] ? KINDS[pg.kind].doc : "Circuit diagram"); });

  const rootOf = () => (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
  const tagOf = (p, s) => { try { return (typeof getIecDesignatorForPart === "function" && getIecDesignatorForPart(p, s)) || {}; } catch (e) { return {}; } };
  const pageNumOf = (s, p) => {
    const pid = typeof getPartSchemPageId === "function" ? getPartSchemPageId(p, s) : null;
    const pg = pageOf(s, pid);
    if (!pg) return "";
    const n = typeof simideDisplayPageNumber === "function" ? simideDisplayPageNumber(s, pg.id, pg.num) : pg.num;
    return n ? "/" + n : "";
  };
  // devices of the shown system: main sheet + every sub-assembly (tag prefixed by its parent, IEC 81346)
  function eachDevice(fn) {
    const root = rootOf();
    if (!root) return;
    (root.parts || []).forEach(p => {
      if (!p) return;
      fn(p, root, "");
      const sub = p.sub_schematic;
      if (sub && Array.isArray(sub.parts)) sub.parts.forEach(q => { if (q && !/^sub-?terminal|harness/i.test(String(q.type || ""))) fn(q, sub, tagOf(p, root).code || p.id); });
    });
  }
  window.simidePartsListRows = simideBind__("simidePartsListRows", function () {
    const rows = [];
    eachDevice((p, s, parentTag) => {
      const d = tagOf(p, s), a = p.attrs || {};
      let tag = d.code || p.id;
      if (parentTag && tag.indexOf(parentTag) !== 0) tag = parentTag + tag;
      if (/^\+\S/.test(String(a.location || ""))) tag = String(a.location) + tag; // P181 SEL-1: location aspect +S1-K1 (IEC 81346)
      // P98: description without a legacy tag prefix ("R1: 220Ω …" -> "220Ω …"); Type = model / value or the part kind,
      // never the symbol category ("SCHEM BLOCK" / "BLOCK" are placeholders of the symbol, not a type)
      const desc = String(p.label || d.family || "").replace(/^\s*[A-Z]{1,4}[_-]?[A-Z0-9_]*\d+[A-Z0-9_]*\s*:\s*/, "").replace(/^\s*[A-Z][A-Z0-9_]{1,15}\s*:\s*/, "");
      const fam = /\bblock\b/i.test(String(d.family || "")) ? "" : String(d.family || "");
      const kind = String(p.type || "").replace(/^(simide|wokwi|board|part)-/i, "").replace(/-/g, " ").replace(/\b\w+/g, w => w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1));
      const val = a.resistance || a.value || a.ohms ? ` ${a.resistance || a.value || a.ohms}${/^\d+(\.\d+)?$/.test(String(a.resistance || a.value || a.ohms)) && /resistor/i.test(p.type) ? " Ω" : ""}` : "";
      rows.push({
        tag,
        description: desc,
        type: String(a.model || a.sensorModel || (fam ? fam : kind + val) || "").trim(),
        maker: [a.manufacturer, a.partNumber || a.orderNumber].filter(Boolean).join(" / "),
        where: pageNumOf(s, p) || "",
        partId: p.id
      });
    });
    return rows.sort((x, y) => String(x.tag).localeCompare(String(y.tag), undefined, { numeric: true }));
  });
  // one row per terminal of every terminal strip (part-terminal-block): what is connected on each side
  window.simideTerminalRows = simideBind__("simideTerminalRows", function () {
    const rows = [];
    eachDevice((p, s, parentTag) => {
      if (!p || p.type !== "part-terminal-block" || !Array.isArray(p.pins)) return;
      let strip = tagOf(p, s).code || p.id;
      if (parentTag && strip.indexOf(parentTag) !== 0) strip = parentTag + strip;
      const peers = name => (s.connections || []).filter(c => c && (c[0] === `${p.id}:${name}` || c[1] === `${p.id}:${name}`)).map(c => {
        const other = c[0] === `${p.id}:${name}` ? c[1] : c[0];
        const [pid, pin] = String(other).split(":");
        const q = (s.parts || []).find(x => x && x.id === pid);
        return (q ? (tagOf(q, s).code || pid) : pid) + ":" + (pin || "");
      });
      p.pins.forEach(pin => {
        const nm = pin && (pin.name || pin);
        const list = peers(nm);
        rows.push({ strip, terminal: String(nm), a: list[0] || "", b: list.slice(1).join(", "), where: pageNumOf(s, p) });
      });
    });
    return rows;
  });
  // Creates (or opens) a report page of the shown system, placed after the circuit pages.
  window.simideAddReportPage = simideBind__("simideAddReportPage", function (kind) {
    if (!KINDS[kind]) return null;
    if (simState.activeSubAssemblyId && typeof closeSubAssemblyView === "function") closeSubAssemblyView();
    const s = currentSchematic;
    let pg = (s.schemPages || []).find(p => p && p.kind === kind && !p.reportIndex);
    if (!pg) {
      if (typeof pushSchematicHistory === "function") pushSchematicHistory(KINDS[kind].title + " page");
      pg = createNewSchematicPage(KINDS[kind].title, s);
      pg.kind = kind;
      if (typeof showToast === "function") showToast(`📋 ${KINDS[kind].title} page added`, "success");
    }
    simideSyncReportPages(kind, s);
    setActiveSchemPageId(pg.id, s, true);
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("report-page", { canvas: "full", sync: true });
    ["renderProjectSchematicSubTab", "renderProjectTreeSidebar", "syncSynchronizedViewToolbarUi"].forEach(fn => { try { if (typeof window[fn] === "function") window[fn](); } catch (e) { /* panel not open */ } });
    return pg.id;
  });
  // "📋 Reports ▾" menu of the page bar
  window.simideReportsButton = function (btn) {
    document.getElementById("simideReportsMenu")?.remove();
    const m = document.createElement("div");
    m.id = "simideReportsMenu";
    const r = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : { left: 200, top: 400 };
    m.setAttribute("style", `position:fixed;left:${Math.max(8, r.left - 40)}px;top:${Math.max(8, r.top - 200)}px;z-index:99990;padding:4px;min-width:200px;font-size:12px;color:#e2e8f0`);
    m.classList.add("simide-pop");
    const has = k => ((currentSchematic.schemPages || []).some(p => p && p.kind === k));
    m.innerHTML = Object.keys(KINDS).map(k => `<button type="button" data-report-kind="${k}" style="display:flex;justify-content:space-between;width:100%;padding:5px 8px;background:transparent;border:0;color:inherit;cursor:pointer;text-align:left" onmouseover="this.style.background='#273041'" onmouseout="this.style.background='transparent'"><span>${H(KINDS[k].title)}</span><span style="color:#94a3b8">${has(k) ? "open" : "+ add"}</span></button>`).join("");
    m.innerHTML += `<div style="border-top:1px solid #475569;margin:3px 0"></div><button type="button" data-open-nets="1" style="display:block;width:100%;padding:5px 8px;background:transparent;border:0;color:inherit;cursor:pointer;text-align:left" onmouseover="this.style.background='#273041'" onmouseout="this.style.background='transparent'">Nets &amp; wire numbers…</button><button type="button" data-open-cables="1" style="display:block;width:100%;padding:5px 8px;background:transparent;border:0;color:inherit;cursor:pointer;text-align:left" onmouseover="this.style.background='#273041'" onmouseout="this.style.background='transparent'">Cables (-W)…</button><button type="button" data-open-fwgen="1" style="display:block;width:100%;padding:5px 8px;background:transparent;border:0;color:inherit;cursor:pointer;text-align:left" onmouseover="this.style.background='#273041'" onmouseout="this.style.background='transparent'">⚙ Generate from firmware…</button>`;
    m.addEventListener("click", e => {
      if (/** @type {HTMLElement} */ (e.target).closest("[data-open-nets]")) { m.remove(); openNetsDialog(); return; }
      if (e.target.closest && e.target.closest("[data-open-cables]")) { m.remove(); simideOpenCablesDialog && simideOpenCablesDialog(); return; }
      if (e.target.closest && e.target.closest("[data-open-fwgen]")) { m.remove(); simideOpenFirmwareGenerator && simideOpenFirmwareGenerator(); return; }
      const b = e.target.closest && e.target.closest("[data-report-kind]"); if (b) { m.remove(); simideAddReportPage(b.getAttribute("data-report-kind")); } });
    setTimeout(() => document.addEventListener("pointerdown", function off(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("pointerdown", off, true); } }, true), 0);
    document.body.appendChild(m);
    return m;
  };
  function reportGeom(s, pid) {
    const fr = window.simidePageFrameOf(s, pid);
    if (!fr) return null;
    const padX = typeof CANVAS_PAD_X !== "undefined" ? CANVAS_PAD_X : 0, padY = typeof CANVAS_PAD_Y !== "undefined" ? CANVAS_PAD_Y : 0;
    const K = SIMIDE_IEC_SYMBOL || { textPin: 20, textTag: 28 };
    const fs = K.textPin || 20, rowH = fs * 1.6;
    const yTop = padY + fr.originY + fr.height * 0.08;
    let tbTop = padY + fr.originY + fr.height - 8;
    try { if (typeof window.simideTitleBlockRect === "function") { const tr = window.simideTitleBlockRect(fr, padX, padY, simideGetTitleBlockTemplate()); if (tr && Number.isFinite(tr.y)) tbTop = tr.y - 8; } } catch (e) { /* no title block */ }
    const firstRow = yTop + rowH * 1.4;
    return { fr, padX, padY, K, fs, rowH, yTop, tbTop, cap: Math.max(1, Math.floor((tbTop - rowH - firstRow) / rowH)) };
  }
  const rowsOf = kind => kind === "partslist" ? simidePartsListRows() : (kind === "cables" ? simideCableListRows() : (kind === "abbrev" ? (typeof simideAbbreviationRows === "function" ? simideAbbreviationRows() : []) : (kind === "iolist" ? (typeof simideIoListRows === "function" ? simideIoListRows() : []) : simideTerminalRows())));
  // one row per cable (main sheet + sub-assemblies): tag, type, cores used / total, shield, from -> to devices, length, pages
  window.simideCableListRows = simideBind__("simideCableListRows", function () {
    const root = rootOf(), rows = [];
    const add = (s, parentTag) => {
      const usage = typeof simideCableUsage === "function" ? simideCableUsage(s) : {};
      const defs = (s && Array.isArray(s.cables)) ? s.cables : [];
      const tags = Array.from(new Set(defs.map(c => c.tag).concat(Object.keys(usage))));
      tags.forEach(tag => {
        const c = defs.find(x => x.tag === tag) || {}, list = usage[tag] || [];
        const devs = side => Array.from(new Set(list.map(u => { const pid = String(side(u)).split(":")[0]; const q = (s.parts || []).find(x => x && x.id === pid); return q ? (tagOf(q, s).code || pid) : pid; })));
        const pgs = Array.from(new Set(list.map(u => { const pid = String(u.from).split(":")[0]; const q = (s.parts || []).find(x => x && x.id === pid); return q ? pageNumOf(s, q) : ""; }).filter(Boolean)));
        rows.push({ tag: (parentTag && tag.indexOf(parentTag) !== 0 ? parentTag : "") + tag, type: c.type || "", cores: `${list.length}/${c.cores || "?"}`, shield: c.shield ? "yes" : "", route: `${devs(u => u.from).join(", ")} → ${devs(u => u.to).join(", ")}`, length: c.length || "", where: pgs.join(" ") });
      });
    };
    if (root) {
      add(root, "");
      (root.parts || []).forEach(p => { if (p && p.sub_schematic) add(p.sub_schematic, tagOf(p, root).code || p.id); });
    }
    return rows.sort((a, b) => String(a.tag).localeCompare(String(b.tag), undefined, { numeric: true }));
  });
  // EPLAN-like continuation pages: as many pages of a report kind as its rows need ("Parts list", "Parts list (2)" …)
  window.simideSyncReportPages = simideBind__("simideSyncReportPages", function (kind, schem) {
    const s = schem || currentSchematic;
    if (!KINDS[kind] || !s || !Array.isArray(s.schemPages)) return [];
    let pages = s.schemPages.filter(p => p && p.kind === kind);
    if (!pages.length) return [];
    const g = reportGeom(s, pages[0].id);
    const need = kind === "cover" ? 1 : Math.max(1, Math.ceil(rowsOf(kind).length / (g ? g.cap : 30))); // the cover sheet is one page
    let changed = false;
    pages.forEach((p, i) => { if ((p.reportIndex || 0) !== i) { p.reportIndex = i; changed = true; } });
    while (pages.length < need) {
      const last = pages[pages.length - 1];
      const np = createNewSchematicPage(`${KINDS[kind].title} (${pages.length + 1})`, s);
      np.kind = kind; np.reportIndex = pages.length;
      if (typeof simideReorderPage === "function") simideReorderPage(np.id, s.schemPages.indexOf(last) + 1, { system: true });
      pages.push(np); changed = true;
    }
    if (pages.length > need) {
      const drop = new Set(pages.slice(need).map(p => p.id));
      s.schemPages = s.schemPages.filter(p => !drop.has(p.id));
      if (drop.has(s.activeSchemPageId)) s.activeSchemPageId = pages[0].id;
      pages = pages.slice(0, need); changed = true;
    }
    if (changed && typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("report-pages", { canvas: "full", sync: true });
    return pages.map(p => p.id);
  });
  // SVG table of a report page inside the page frame (plane coordinates) — same metrics as the ToC page
  window.simideReportPageSvg = simideBind__("simideReportPageSvg", function (schem, plotStyle) {
    const s = schem || currentSchematic, pid = activeId(s), pg = pageOf(s, pid);
    if (!pg || !KINDS[pg.kind] || typeof window.simidePageFrameOf !== "function") return "";
    if (pg.kind === "cover") return typeof simideCoverPageSvg === "function" ? simideCoverPageSvg(s, plotStyle) : "";
    const g = reportGeom(s, pid);
    if (!g) return "";
    const { fr, padX, K, fs, rowH } = g;
    const light = plotStyle === "white" || plotStyle === "monochrome";
    const ink = light ? "#0f172a" : "#e2e8f0", line = "#475569", head = light ? "#0f172a" : "#fbbf24";
    const x0 = padX + fr.originX + fr.width * 0.04, x1 = padX + fr.originX + fr.width * 0.96, W = x1 - x0;
    let y = g.yTop;
    const sysName = (typeof simideTitleBlockNodeName === "function" && simideTitleBlockNodeName(rootOf() || s)) || "";
    const all = rowsOf(pg.kind);
    const sameKind = (s.schemPages || []).filter(p => p && p.kind === pg.kind);
    const idx = Math.max(0, sameKind.indexOf(pg)), total = Math.max(1, sameKind.length);
    const rows = all.slice(idx * g.cap, (idx + 1) * g.cap);
    const cols = pg.kind === "partslist"
      ? [["Device tag", 0, "tag", 14], ["Description", 0.13, "description", 34], ["Type", 0.45, "type", 22], ["Manufacturer / part no.", 0.66, "maker", 24], ["Page", 0.9, "where", 8]]
      : pg.kind === "iolist"
        ? [["Controller", 0, "mcu", 10], ["Pin", 0.1, "pin", 8], ["I/O", 0.18, "kind", 6], ["Firmware symbol", 0.25, "symbol", 22], ["Field device", 0.48, "dev", 34], ["Page", 0.84, "where", 14]]
      : pg.kind === "abbrev"
        ? [["Abbreviation", 0, "abbr", 14], ["Meaning", 0.16, "meaning", 56], ["Used by", 0.72, "used", 30]]
      : pg.kind === "cables"
        ? [["Cable", 0, "tag", 10], ["Type", 0.1, "type", 20], ["Cores", 0.3, "cores", 7], ["Shield", 0.37, "shield", 6], ["From → to", 0.45, "route", 44], ["Length", 0.84, "length", 8], ["Page", 0.92, "where", 8]]
        : [["Strip", 0, "strip", 12], ["Terminal", 0.12, "terminal", 12], ["Connection", 0.26, "a", 30], ["Further connections", 0.56, "b", 36], ["Page", 0.9, "where", 8]];
    const T = (x, txt, bold) => `<text x="${x}" y="${y}" fill="${ink}" font-family="monospace" font-size="${fs}"${bold ? ' font-weight="bold"' : ""}>${H(txt)}</text>`;
    let svg = `<g data-iec-report-page="${H(pg.kind)}" data-report-rows="${rows.length}">`;
    svg += `<text x="${x0}" y="${y}" fill="${head}" font-family="monospace" font-weight="bold" font-size="${K.textTag || 28}">${H(KINDS[pg.kind].title + (sysName ? " — system =" + sysName : "") + (total > 1 ? `  (${idx + 1}/${total})` : ""))}</text>`;
    y += rowH * 1.4;
    svg += cols.map(c => T(x0 + 8 + W * c[1], c[0], true)).join("");
    svg += `<line x1="${x0}" y1="${y + fs * 0.5}" x2="${x1}" y2="${y + fs * 0.5}" stroke="${line}" stroke-width="1.2"/>`;
    if (!all.length) { y += rowH; svg += T(x0 + 8, pg.kind === "terminals" ? "No terminal strips (-X) in this system." : (pg.kind === "cables" ? "No cables (-W) in this system — 📋 Reports › Cables…" : (pg.kind === "iolist" ? "No controller (MCU) or no firmware pins in this system." : pg.kind === "abbrev" ? "No abbreviations defined — device popover (Abbreviation) or ⚙ Settings › Abbreviations." : "No devices in this system."))); }
    rows.forEach(r => {
      y += rowH;
      svg += cols.map(c => { const v = String(r[c[2]] == null ? "" : r[c[2]]); return T(x0 + 8 + W * c[1], v.length > c[3] ? v.slice(0, c[3] - 1) + "…" : v); }).join("");
      svg += `<line x1="${x0}" y1="${y + fs * 0.5}" x2="${x1}" y2="${y + fs * 0.5}" stroke="${line}" stroke-width="0.4"/>`;
    });
    const rest = all.length - (idx + 1) * g.cap;
    if (rest > 0 && idx === total - 1) { y += rowH; svg += T(x0 + 8, `… ${rest} more row(s) — 📋 Reports › ${KINDS[pg.kind].title} adds continuation pages`); }
    else if (rest > 0) { y += rowH; svg += T(x0 + 8, `→ continued on the next ${KINDS[pg.kind].title} page`); }
    return svg + "</g>";
  });
})();

// BENCH-6 (Request 97): cables -W (IEC 81346-2 class W, as EPLAN cable definition).
//   schematic.cables = [{ tag: "-W1", type: "LiYCY 4x0,75", cores: 4, shield: true, length: "12 m" }] — entered by the
//   user only (never invented); a conductor joins a cable with conn[4].cable = "-W1" and conn[4].core = "1" / "BN".
//   Drawn on schematic pages as a dashed cable definition line crossing every conductor of the cable on that page
//   (tag + type at the line end, core id beside each conductor, shield = dashed outline + "SH"), canvas = Paper = PDF.
//   Check run: ERC-CBL-001 more cores used than the cable has, ERC-CBL-002 a core used twice, ERC-CBL-003 unknown cable.
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  const clean = (v, n) => String(v == null ? "" : v).replace(/[<>"'`]/g, "").trim().slice(0, n);
  const normTag = t => { let v = clean(t, 16).toUpperCase().replace(/\s+/g, ""); if (!v) return ""; if (!/^[-=+]/.test(v)) v = "-" + v; return /^-W\d+[A-Z0-9.]*$/.test(v) ? v : ""; };
  window.simideNormalizeCableTag = normTag;
  window.simideCablesOf = simideBind__("simideCablesOf", function (schem) { const s = schem || currentSchematic; return (s && Array.isArray(s.cables)) ? s.cables : []; });
  window.simideNextCableTag = simideBind__("simideNextCableTag", function (schem) {
    const used = simideCablesOf(schem).map(c => Number(String(c.tag).replace(/^-W/, "")) || 0);
    return "-W" + (used.length ? Math.max.apply(null, used) + 1 : 1);
  });
  // Adds / updates a cable definition (undo + sync). Returns the stored cable or null when the tag is invalid.
  window.simideSetCable = simideBind__("simideSetCable", function (data, schem) {
    const s = schem || currentSchematic;
    const d = data || {};
    const tag = normTag(d.tag);
    if (!s || !tag) return null;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Cable " + tag);
    s.cables = Array.isArray(s.cables) ? s.cables : [];
    let c = s.cables.find(x => x && x.tag === (d.oldTag || tag));
    if (!c) { c = { tag }; s.cables.push(c); }
    if (d.oldTag && d.oldTag !== tag) (s.connections || []).forEach(k => { if (k && k[4] && k[4].cable === d.oldTag) k[4].cable = tag; });
    c.tag = tag;
    c.type = clean(d.type != null ? d.type : c.type, 32);
    const n = parseInt(d.cores != null ? d.cores : c.cores, 10);
    if (n > 0 && n <= 200) c.cores = n; else delete c.cores;
    c.shield = d.shield != null ? !!d.shield : !!c.shield;
    c.length = clean(d.length != null ? d.length : c.length, 12);
    ["type", "length"].forEach(k => { if (!c[k]) delete c[k]; });
    if (!c.shield) delete c.shield;
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("cable", { canvas: "full", sync: true });
    return c;
  });
  window.simideDeleteCable = simideBind__("simideDeleteCable", function (tag, schem) {
    const s = schem || currentSchematic;
    if (!s || !Array.isArray(s.cables)) return false;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Delete cable " + tag);
    s.cables = s.cables.filter(c => c && c.tag !== tag);
    (s.connections || []).forEach(k => { if (k && k[4] && k[4].cable === tag) { delete k[4].cable; delete k[4].core; } });
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("cable", { canvas: "full", sync: true });
    return true;
  });
  // conductor -> cable / core (undo + sync)
  window.simideSetConductorCable = simideBind__("simideSetConductorCable", function (idx, cableTag, core) {
    const s = currentSchematic, conn = s && s.connections && s.connections[idx];
    if (!conn) return null;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Conductor cable");
    conn[4] = conn[4] || {};
    const tag = cableTag ? normTag(cableTag) : "";
    if (tag) conn[4].cable = tag; else { delete conn[4].cable; delete conn[4].core; }
    if (tag && core != null) { const v = clean(core, 6).toUpperCase(); if (v) conn[4].core = v; else delete conn[4].core; }
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("conductor-cable", { canvas: "full", sync: true });
    return conn[4];
  });
  // conductors of each cable: { "-W1": [{ idx, core, from, to }] }
  window.simideCableUsage = simideBind__("simideCableUsage", function (schem) {
    const s = schem || currentSchematic, out = {};
    ((s && s.connections) || []).forEach((c, idx) => { const m = c && c[4]; if (m && m.cable) (out[m.cable] = out[m.cable] || []).push({ idx, core: m.core || "", from: c[0], to: c[1] }); });
    return out;
  });

  // ---- drawing (called from simideRenderIecAnnotationsSvg) and obstacle rects
  function longestSeg(pts) {
    let best = null;
    for (let i = 1; i < (pts || []).length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!best || len > best.len) best = { a, b, len, vertical: Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) };
    }
    return best;
  }
  function cableGeometry(s) {
    const usage = simideCableUsage(s);
    const tags = Object.keys(usage);
    if (!tags.length || typeof computeAllArrangedWirePolylines !== "function") return [];
    let res = null;
    try { res = computeAllArrangedWirePolylines(s, typeof getArrangeConfig === "function" ? getArrangeConfig() : {}); } catch (e) { res = null; }
    const polys = (res && res.polylines) || [];
    const out = [];
    tags.forEach(tag => {
      const segs = [];
      usage[tag].forEach(u => {
        const c = s.connections[u.idx];
        if (typeof getConnSchemDisplayMode === "function" && getConnSchemDisplayMode(c) === "ports") return;
        const seg = longestSeg(polys[u.idx]);
        if (seg && seg.len >= 24) segs.push({ seg, core: u.core, idx: u.idx });
      });
      if (!segs.length) return;
      // EPLAN cable definition line: one straight line perpendicular to the cable's conductors, crossing all of them at
      // the same height (vertical conductors) or the same x (horizontal ones), inside the span they share.
      const vert = segs.filter(x => x.seg.vertical).length >= segs.length / 2;
      const use = segs.filter(x => x.seg.vertical === vert);
      const lo = Math.max.apply(null, use.map(x => Math.min(vert ? x.seg.a[1] : x.seg.a[0], vert ? x.seg.b[1] : x.seg.b[0])));
      const hi = Math.min.apply(null, use.map(x => Math.max(vert ? x.seg.a[1] : x.seg.a[0], vert ? x.seg.b[1] : x.seg.b[0])));
      const shared = hi - lo > 16;
      const pts = use.map(x => {
        const k = shared ? lo + (hi - lo) * 0.25 : null;
        const f = 0.15, A = x.seg.a, B = x.seg.b;
        return vert
          ? { x: A[0], y: shared ? k : A[1] + (B[1] - A[1]) * f, core: x.core, idx: x.idx }
          : { x: shared ? k : A[0] + (B[0] - A[0]) * f, y: A[1], core: x.core, idx: x.idx };
      });
      out.push({ tag, pts, vert, cable: simideCablesOf(s).find(c => c.tag === tag) || { tag } });
    });
    return out;
  }
  window.simideCableAnnotSvg = simideBind__("simideCableAnnotSvg", function (schem, plotStyle) {
    const s = schem || currentSchematic;
    if (!s || !Array.isArray(s.connections)) return "";
    const light = plotStyle === "white" || plotStyle === "monochrome";
    const ink = light ? "#0f172a" : "#e2e8f0", accent = light ? "#0f172a" : "#fbbf24";
    const K = SIMIDE_IEC_SYMBOL || { textPin: 20, textMin: 14.4 };
    const fs = K.textMin || 14.4, fsT = K.textPin || 20;
    let svg = "";
    cableGeometry(s).forEach(g => {
      // g.vert: conductors run vertically -> the cable line runs horizontally across them (and vice versa)
      const P = g.pts.slice().sort((a, b) => g.vert ? a.x - b.x : a.y - b.y);
      const ext = 18, a = P[0], b = P[P.length - 1];
      const x1 = g.vert ? a.x - ext : a.x, y1 = g.vert ? a.y : a.y - ext, x2 = g.vert ? b.x + ext : b.x, y2 = g.vert ? b.y : b.y + ext;
      svg += `<g class="iec-cable" data-iec-cable="${H(g.tag)}">`;
      svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${ink}" stroke-width="1.1" stroke-dasharray="6 3"/>`;
      if (g.cable.shield) {
        const pad = 6;
        const bx = Math.min(x1, x2) + (g.vert ? 6 : -pad), by = Math.min(y1, y2) + (g.vert ? -pad : 6);
        const bw = g.vert ? Math.abs(x2 - x1) - 12 : pad * 2, bh = g.vert ? pad * 2 : Math.abs(y2 - y1) - 12;
        svg += `<rect data-iec-cable-shield="1" x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${Math.max(4, bw).toFixed(1)}" height="${Math.max(4, bh).toFixed(1)}" rx="${pad}" fill="none" stroke="${ink}" stroke-width="0.9" stroke-dasharray="2 2"/>`;
      }
      P.forEach(p => {
        svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.6" fill="${ink}"/>`;
        if (p.core) svg += g.vert
          ? `<text x="${(p.x - 3).toFixed(1)}" y="${(p.y + 6).toFixed(1)}" transform="rotate(-90 ${(p.x - 3).toFixed(1)} ${(p.y + 6).toFixed(1)})" text-anchor="end" fill="${ink}" font-family="monospace" font-size="${fs}">${H(p.core)}</text>` // beside its conductor, read from the right
          : `<text x="${(p.x + 10).toFixed(1)}" y="${(p.y - 3).toFixed(1)}" fill="${ink}" font-family="monospace" font-size="${fs}">${H(p.core)}</text>`;
      });
      // tag + type at the start of the line, outside the conductors (read from the bottom / right, IEC 61082-1)
      const label = [g.tag, g.cable.type, g.cable.shield ? "SH" : ""].filter(Boolean).join("  ");
      svg += g.vert
        ? `<text data-iec-cable-tag="1" x="${(x1 - 4).toFixed(1)}" y="${(y1 + fsT * 0.35).toFixed(1)}" text-anchor="end" fill="${accent}" font-family="monospace" font-weight="bold" font-size="${fsT}">${H(label)}</text>`
        : `<text data-iec-cable-tag="1" x="${(x1).toFixed(1)}" y="${(y1 - 6).toFixed(1)}" text-anchor="middle" fill="${accent}" font-family="monospace" font-weight="bold" font-size="${fsT}">${H(label)}</text>`;
      svg += `</g>`;
    });
    return svg;
  });

  // ---- Check run
  function cableRule(ctx) {
    const s = ctx && ctx.schematic;
    if (!s) return [];
    const out = [], cables = simideCablesOf(s), usage = simideCableUsage(s);
    Object.keys(usage).forEach(tag => {
      const c = cables.find(x => x.tag === tag), list = usage[tag];
      if (!c) { out.push({ severity: "warning", code: "ERC-CBL-003", text: `Conductor(s) assigned to cable ${tag}, which is not defined — define it in Cables… (📋 Reports).` }); return; }
      if (c.cores && list.length > c.cores) out.push({ severity: "warning", code: "ERC-CBL-001", text: `Cable ${tag} has ${c.cores} cores but ${list.length} conductors are assigned.` });
      const seen = {};
      list.forEach(u => { if (!u.core) return; if (seen[u.core]) out.push({ severity: "warning", code: "ERC-CBL-002", text: `Core ${u.core} of cable ${tag} is used by two conductors (#${seen[u.core]} and #${u.idx}).` }); else seen[u.core] = u.idx; });
    });
    return out;
  }
  cableRule.ruleId = "simide-cables";
  if (!SIMIDE_ERC_RULES.some(r => r && r.ruleId === cableRule.ruleId)) SIMIDE_ERC_RULES.push(cableRule);

  // ---- Cables dialog (EPLAN-style, decorated by src/00): define / edit / delete -W
  window.simideOpenCablesDialog = simideBind__("simideOpenCablesDialog", function () {
    document.getElementById("simideCablesDialog")?.remove();
    const s = currentSchematic;
    const usage = simideCableUsage(s);
    const div = document.createElement("div");
    div.id = "simideCablesDialog";
    div.setAttribute("style", "position:fixed;inset:0;z-index:99970;display:flex;align-items:center;justify-content:center");
    const inp = "padding:3px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px";
    const row = c => `<tr data-cable-row="${H(c.tag)}"><td><input data-cf="tag" value="${H(c.tag)}" style="${inp};width:70px"></td><td><input data-cf="type" value="${H(c.type || "")}" placeholder="e.g. LiYCY 4x0,75" style="${inp};width:170px"></td><td><input data-cf="cores" type="number" min="1" max="200" value="${H(c.cores || "")}" style="${inp};width:60px"></td><td style="text-align:center"><input data-cf="shield" type="checkbox" ${c.shield ? "checked" : ""}></td><td><input data-cf="length" value="${H(c.length || "")}" placeholder="m" style="${inp};width:70px"></td><td style="color:#94a3b8;padding:0 8px">${(usage[c.tag] || []).length}</td><td><button type="button" data-cable-del="${H(c.tag)}" style="padding:2px 8px;background:#334155;border:1px solid #64748b;color:#fca5a5;cursor:pointer">Delete</button></td></tr>`;
    const draw = () => {
      const cs = simideCablesOf(currentSchematic);
      div.querySelector("tbody").innerHTML = cs.length ? cs.map(row).join("") : `<tr><td colspan="7" style="padding:10px;color:#94a3b8">No cables yet. Add one, then assign conductors in the conductor popover (Cable / Core).</td></tr>`;
    };
    div.innerHTML = `<div style="width:min(720px,94vw);max-height:86vh;display:flex;flex-direction:column">
      <div>Cables (-W) — system ${H((typeof simideTitleBlockNodeName === "function" && simideTitleBlockNodeName(s)) || "")}</div>
      <div style="padding:10px 12px;overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr style="text-align:left;color:#cbd5e1"><th>Tag</th><th>Type</th><th>Cores</th><th>Shield</th><th>Length</th><th>Used</th><th></th></tr></thead><tbody></tbody></table></div>
      <div style="display:flex;justify-content:space-between;gap:8px;padding:8px 12px;background:#2b3442;border-top:1px solid #475569">
        <button type="button" data-cable-add="1" style="padding:4px 12px;background:#334155;border:1px solid #64748b;color:#f1f5f9;cursor:pointer">+ Add cable</button>
        <button type="button" data-cable-close="1" style="padding:4px 22px;background:#0284c7;border:1px solid #38bdf8;color:#fff;font-weight:600;cursor:pointer">Close</button></div></div>`;
    document.body.appendChild(div);
    draw();
    div.addEventListener("change", e => {
      const tr = e.target.closest && e.target.closest("[data-cable-row]");
      if (!tr) return;
      const v = k => tr.querySelector(`[data-cf="${k}"]`);
      const res = simideSetCable({ oldTag: tr.getAttribute("data-cable-row"), tag: v("tag").value, type: v("type").value, cores: v("cores").value, shield: v("shield").checked, length: v("length").value });
      if (!res && typeof showToast === "function") showToast("Cable tag must be -W<number>, e.g. -W3", "warning");
      draw();
    });
    div.addEventListener("click", e => {
      const t = e.target;
      if (t === div || (t.closest && t.closest("[data-cable-close]"))) { div.remove(); return; }
      if (t.closest && t.closest("[data-cable-add]")) { simideSetCable({ tag: simideNextCableTag(currentSchematic) }); draw(); return; }
      const del = t.closest && t.closest("[data-cable-del]");
      if (del) { simideDeleteCable(del.getAttribute("data-cable-del")); draw(); }
    });
    return div;
  });
})();

// Wire popover: Cable / Core fields (BENCH-6)
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  let curIdx = null;
  window.simideFillConductorCableForm = simideBind__("simideFillConductorCableForm", function (idx) {
    curIdx = idx;
    const c = currentSchematic && currentSchematic.connections && currentSchematic.connections[idx];
    const m = (c && c[4]) || {};
    const sel = document.getElementById("popWireCable"), core = document.getElementById("popWireCore");
    if (sel && document.activeElement !== sel) {
      const H = simideEscapeHtml || String;
      sel.innerHTML = `<option value="">—</option>` + simideCablesOf(currentSchematic).map(k => `<option value="${H(k.tag)}">${H(k.tag)}${k.type ? " " + H(k.type) : ""}</option>`).join("") + `<option value="__new__">+ New cable…</option>`;
      sel.value = m.cable || "";
    }
    if (core && document.activeElement !== core) core.value = m.core || "";
  });
  document.addEventListener("change", e => {
    const id = e.target && e.target.id;
    if ((id !== "popWireCable" && id !== "popWireCore") || curIdx == null) return;
    if (id === "popWireCable" && e.target.value === "__new__") {
      const c = simideSetCable({ tag: simideNextCableTag(currentSchematic) });
      simideSetConductorCable(curIdx, c && c.tag, document.getElementById("popWireCore")?.value || "");
      simideFillConductorCableForm(curIdx);
      simideOpenCablesDialog();
      return;
    }
    simideSetConductorCable(curIdx, document.getElementById("popWireCable")?.value || "", document.getElementById("popWireCore")?.value || "");
    simideFillConductorCableForm(curIdx);
  }, true);
  const prev = simideFillConductorDataForm;
  if (typeof prev === "function" && !prev.__cable) {
    window.simideFillConductorDataForm = simideBind__("simideFillConductorDataForm", function (idx) { prev(idx); try { simideFillConductorCableForm(idx); } catch (e) { /* form not open */ } });
    simideFillConductorDataForm.__cable = true;
  }
})();

// P181 B2/B4 (Package B): nets & wire numbers — conductor popover fields (Net / Wire no. / Potential), the
// "Nets & wire numbers" dialog (net list + by-potential navigator with cross-probe, Renumber wires, Wire list CSV) and
// the Check run rule ERC-NET-001..003. The model is pure: src/modules/nets.mjs.
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  const toast = (t, k) => { if (typeof showToast === "function") showToast(t, k); };
  const notify = () => { if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("net-data", { canvas: "full", sync: true }); };
  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  // Edit the net of a conductor index or a connection point ("device:pin"): one undo step. -> stored id | "" | null
  function simideEditNet(ref, patch) {
    const s = currentSchematic;
    if (!s || !netOf(s, ref)) return null;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Net data");
    const id = setNetData(s, ref, patch);
    notify();
    return id;
  }

  // ---- where a net is: device page, page text, renumber rank (page, then left to right, then top to bottom)
  const deviceIdOf = ep => String(ep).slice(0, String(ep).lastIndexOf(":"));
  const partOf = (s, ep) => (s.parts || []).find(p => p && String(p.id) === deviceIdOf(ep));
  const pagesOf = s => (typeof getSchematicPages === "function" ? getSchematicPages(s) : s.schemPages || []);
  const pageIdOfEndpoint = (s, ep) => { const p = partOf(s, ep); return p && typeof getPartSchemPageId === "function" ? getPartSchemPageId(p, s) : ""; };
  function pageTextOf(s, pageId) {
    const pg = pagesOf(s).find(x => x && x.id === pageId);
    if (!pg) return "";
    const n = typeof simideDisplayPageNumber === "function" ? simideDisplayPageNumber(s, pg.id, pg.num) : pg.num;
    return n ? "/" + n : "";
  }
  const cmpRank = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  function rankOfNet(s, net, pageIdx) {
    let best = null;
    net.endpoints.forEach(ep => {
      const p = partOf(s, ep);
      if (!p) return;
      const pi = pageIdx.has(pageIdOfEndpoint(s, ep)) ? pageIdx.get(pageIdOfEndpoint(s, ep)) : 1e9;
      const r = [pi, getPartModeLeft(p, "schematic"), getPartModeTop(p, "schematic")];
      if (!best || cmpRank(r, best) < 0) best = r;
    });
    return best || [1e9, 0, 0];
  }
  function renumberOrder(s) {
    const pageIdx = new Map(pagesOf(s).map((pg, i) => [pg && pg.id, i]));
    return resolveNets(s).nets.map(n => ({ key: n.key, r: rankOfNet(s, n, pageIdx) }))
      .sort((a, b) => cmpRank(a.r, b.r) || byText(a.key, b.key)).map(x => x.key);
  }

  // Renumber wires, one undo step (none when nothing changes). opts { start, prefix, mode: "all" | "missing" }
  function simideRenumberProjectWires(opts) {
    const s = currentSchematic;
    if (!s) return [];
    const o = Object.assign({}, opts || {}, { order: renumberOrder(s) });
    const dry = JSON.parse(JSON.stringify({ nets: s.nets || [], connections: s.connections || [] }));
    if (!renumberWires(dry, o).length) return [];
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Renumber wires");
    const changes = renumberWires(s, o);
    notify();
    return changes;
  }

  // Cross-probe: show the net on the canvas (its conductor on the active page, else go to the page of its first one).
  function simideProbeNet(key) {
    const s = currentSchematic;
    const net = s && netOf(s, String(key));
    if (!net) return false;
    const active = typeof getActiveSchemPageId === "function" ? getActiveSchemPageId(s) : "";
    const pageOfConductor = i => pageIdOfEndpoint(s, s.connections[i][0]);
    let idx = net.conductors.find(i => pageOfConductor(i) === active);
    if (idx === undefined) {
      idx = net.conductors[0];
      const pid = pageOfConductor(idx);
      if (pid && pid !== active && typeof setActiveSchemPageId === "function") setActiveSchemPageId(pid, s, true);
    }
    simState.ercHighlight = null;
    simState.selectedPartId = null;
    simState.selectedPartIds = [];
    simState.selectedWireIdx = idx;
    if (typeof renderSchematicWires === "function") renderSchematicWires();
    return true;
  }

  // Wire list (CSV): one row per conductor; device tags without the leading "-" (as the BOM, spreadsheet-safe).
  function endpointTag(s, ep) {
    const cut = String(ep).lastIndexOf(":"), p = partOf(s, ep);
    const code = p && typeof getIecDesignatorForPart === "function" ? (getIecDesignatorForPart(p, s) || {}).code : "";
    const pin = String(ep).slice(cut + 1);
    return `${String(code || deviceIdOf(ep)).replace(/^-/, "")}:${typeof simideIecPinDisplayName === "function" ? simideIecPinDisplayName(pin) : pin}`;
  }
  async function simideExportWireList(opts) {
    const s = currentSchematic;
    const rows = s ? wireListRows(s, { tagOf: ep => endpointTag(s, ep), pageOf: i => pageTextOf(s, pageIdOfEndpoint(s, s.connections[i][0])) }) : [];
    if (!rows.length) { toast("No conductors in this system.", "warning"); return null; }
    const text = wireListCsv(rows);
    const sys = (typeof simideTitleBlockNodeName === "function" && simideTitleBlockNodeName(s)) || "system";
    const filename = `SimIDE_${sys}_WireList_${new Date().toISOString().slice(0, 10)}.csv`.replace(/[^A-Za-z0-9_.-]/g, "_");
    const result = { filename, text, rows: rows.length };
    if (opts && opts.save === false) return result;
    const where = await simideSaveTextExport(filename, text, "text/csv;charset=utf-8");
    result.saved = where.saved;
    result.path = where.rel;
    toast(where.saved ? `Wire list saved to ${where.rel} (${rows.length} conductors)` : `Wire list downloaded: ${filename}`, "success");
    return result;
  }

  // ---- conductor popover: Net / Wire no. / Potential of the selected conductor
  let curIdx = null;
  function fillNetFields(idx) {
    curIdx = idx;
    const net = currentSchematic && netOf(currentSchematic, idx);
    const set = (id, v, ph) => {
      const el = /** @type {HTMLInputElement|null} */ (document.getElementById(id));
      if (!el) return;
      if (document.activeElement !== el) el.value = v || "";
      if (ph) el.placeholder = ph;
    };
    set("popWireNetName", net && net.nameSource === "user" ? net.name : "", net && net.nameSource === "auto" ? net.name : "Net name");
    set("popWireNetNo", net && net.wireNo);
    set("popWireNetPotential", net && net.potential);
  }
  if (typeof simideFillConductorDataForm === "function" && !simideFillConductorDataForm.__net) {
    const prev = simideFillConductorDataForm;
    window.simideFillConductorDataForm = simideBind__("simideFillConductorDataForm", function (idx) { prev(idx); try { fillNetFields(idx); } catch (e) { /* form not open */ } });
    simideFillConductorDataForm.__cable = prev.__cable;
    simideFillConductorDataForm.__net = true;
  }
  const POPOVER_FIELDS = { popWireNetName: "name", popWireNetNo: "wireNo", popWireNetPotential: "potential" };
  document.addEventListener("change", e => {
    const t = /** @type {HTMLInputElement|null} */ (e.target);
    const field = t && POPOVER_FIELDS[t.id];
    if (!field || curIdx == null) return;
    simideEditNet(curIdx, { [field]: t.value });
    fillNetFields(curIdx);
  }, true);

  // ---- Check run: ERC-NET-001 (two definitions on one net), -002 (definition on no conductor), -003 (duplicate id)
  function simideNetRule(ctx) { return netMessages(ctx && ctx.schematic); }
  simideNetRule.ruleId = "simide-nets";
  if (!SIMIDE_ERC_RULES.some(r => r && r.ruleId === simideNetRule.ruleId)) SIMIDE_ERC_RULES.push(simideNetRule);

  // ---- "Nets & wire numbers" dialog (Reports menu)
  const CLASS_LABEL = { "": "—", power: "Power", control: "Control", signal: "Signal", bus: "Bus", pe: "PE" };
  const INP = "padding:2px 5px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px";
  const BTN = "padding:4px 12px;background:#334155;border:1px solid #64748b;color:#f1f5f9;cursor:pointer";
  const counts = (nets, k) => nets.reduce((m, n) => (n[k] ? m.set(n[k], (m.get(n[k]) || 0) + 1) : m), new Map());
  function netRowHtml(s, n, dupNo) {
    const pts = n.endpoints.slice(0, 3).join("  ") + (n.endpoints.length > 3 ? `  +${n.endpoints.length - 3}` : "");
    const pages = [...new Set(n.endpoints.map(ep => pageTextOf(s, pageIdOfEndpoint(s, ep))).filter(Boolean))].join(" ");
    const bad = dupNo.get(n.wireNo) > 1 ? ";border-color:#f43f5e" : "";
    return `<tr data-net-key="${H(n.key)}" style="cursor:pointer" title="Click: show this net on the canvas">
      <td><input data-nf="name" value="${H(n.nameSource === "user" ? n.name : "")}" placeholder="${H(n.nameSource === "auto" ? n.name : "")}" style="${INP};width:170px"></td>
      <td><input data-nf="wireNo" value="${H(n.wireNo)}" style="${INP};width:70px${bad}"></td>
      <td><input data-nf="potential" list="simidePotentialList" value="${H(n.potential)}" style="${INP};width:70px"></td>
      <td><select data-nf="class" style="${INP}">${NET_CLASSES.map(c => `<option value="${c}"${c === n.class ? " selected" : ""}>${CLASS_LABEL[c]}</option>`).join("")}</select></td>
      <td style="color:#cbd5e1;font-family:monospace;padding:0 6px;white-space:nowrap">${H(pts)}</td>
      <td style="color:#94a3b8;padding:0 6px;text-align:right">${n.conductors.length}</td>
      <td style="color:#94a3b8;padding:0 6px">${H(pages)}</td></tr>`;
  }
  function unboundHtml(s, r) {
    const rec = id => (Array.isArray(s.nets) ? s.nets : []).find(x => x && x.id === id) || { id };
    const list = r.orphans.map(n => ({ n, why: `point ${n.anchor} is on no conductor (ERC-NET-002)` }))
      .concat(...r.conflicts.map(c => c.ids.slice(1).map(id => ({ n: rec(id), why: `second definition on net ${c.key}, ignored (ERC-NET-001)` }))));
    if (!list.length) return "";
    return `<div style="margin-top:10px;font-size:12px;color:#fca5a5">Unbound net definitions</div><table style="border-collapse:collapse;font-size:12px">${list.map(u => `<tr data-unbound-net="${H(u.n.id)}"><td style="font-family:monospace;padding:2px 6px">${H(u.n.id)}</td><td style="padding:2px 6px">${H(u.n.name || u.n.wireNo || "")}</td><td style="color:#94a3b8;padding:2px 6px">${H(u.why)}</td><td><button type="button" data-net-del="${H(u.n.id)}" style="${BTN};padding:2px 8px;color:#fca5a5">Delete</button></td></tr>`).join("")}</table>`;
  }
  // table of the nets (all, or grouped by potential = Potential navigator), filtered by text
  function netsBodyHtml(s, filter, byPotential) {
    const r = resolveNets(s);
    const f = filter.trim().toLowerCase();
    const match = n => !f || [n.name, n.wireNo, n.potential, n.class].concat(n.endpoints).some(v => String(v).toLowerCase().includes(f));
    const dupNo = counts(r.nets, "wireNo");
    const rowsOf = nets => nets.map(n => netRowHtml(s, n, dupNo)).join("");
    const groupHtml = g => {
      const nets = g.nets.filter(match);
      const title = `${g.potential ? H(g.potential) : "No potential"} <span style="color:#94a3b8;font-weight:400">(${nets.length} net${nets.length === 1 ? "" : "s"})</span>`;
      return nets.length ? `<tr data-potential-group="${H(g.potential)}"><td colspan="7" style="padding:8px 0 2px;color:#fbbf24;font-weight:600">${title}</td></tr>${rowsOf(nets)}` : "";
    };
    const rows = byPotential ? potentialGroups(s).map(groupHtml).join("") : rowsOf(r.nets.filter(match));
    const empty = `<tr><td colspan="7" style="padding:10px;color:#94a3b8">${r.nets.length ? "No net matches the filter." : "No conductors yet. Every group of connected conductors is one net."}</td></tr>`;
    return `<table style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr style="text-align:left;color:#cbd5e1"><th>Net</th><th>Wire no.</th><th>Potential</th><th>Class</th><th>Connection points</th><th>Cond.</th><th>Page</th></tr></thead><tbody>${rows || empty}</tbody></table>` + unboundHtml(s, r);
  }
  const NETS_DIALOG_HTML = sys => `<div style="width:min(960px,96vw);max-height:88vh;display:flex;flex-direction:column">
      <div>Nets &amp; wire numbers — system ${H(sys)}</div>
      <div style="display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #475569;font-size:12px;color:#cbd5e1">
        <input data-nets-filter placeholder="Filter: name, wire no., potential, device:pin" style="${INP};flex:1">
        <label>View <select data-nets-view style="${INP}"><option value="nets">All nets</option><option value="potentials">By potential</option></select></label></div>
      <div data-nets-body style="padding:6px 12px;overflow:auto;flex:1"></div>
      <div data-nets-renumber style="display:none;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 12px;border-top:1px solid #475569;font-size:12px;color:#cbd5e1">
        Start <input data-nr="start" type="number" min="0" value="1" style="${INP};width:64px">
        Prefix <input data-nr="prefix" maxlength="12" style="${INP};width:64px">
        <label><input type="radio" name="simideNrMode" value="all" checked> All nets</label>
        <label><input type="radio" name="simideNrMode" value="missing"> Only nets without a number</label>
        <span style="color:#94a3b8">Order: page, then left to right, top to bottom; PE nets keep theirs.</span>
        <button type="button" data-ncmd="renumber-apply" style="${BTN}">Apply</button></div>
      <div style="display:flex;justify-content:space-between;gap:8px;padding:8px 12px;background:#2b3442;border-top:1px solid #475569">
        <div style="display:flex;gap:8px"><button type="button" data-ncmd="renumber" style="${BTN}">Renumber wires…</button><button type="button" data-ncmd="csv" style="${BTN}">Export wire list (CSV)</button></div>
        <button type="button" data-ncmd="close" style="padding:4px 22px;background:#0284c7;border:1px solid #38bdf8;color:#fff;font-weight:600;cursor:pointer">Close</button></div></div>`;
  // the field that has the focus inside the table: [net key, field] (kept across redraws)
  function focusedField(body) {
    const a = /** @type {HTMLElement|null} */ (document.activeElement);
    const tr = a && body.contains(a) ? a.closest("[data-net-key]") : null;
    return tr ? [tr.getAttribute("data-net-key"), a.getAttribute("data-nf")] : null;
  }
  function applyRenumber(ui) {
    const picked = /** @type {HTMLInputElement|null} */ (ui.div.querySelector('input[name="simideNrMode"]:checked'));
    const changes = simideRenumberProjectWires({ start: ui.q('[data-nr="start"]').value, prefix: ui.q('[data-nr="prefix"]').value, mode: picked ? picked.value : "all" });
    toast(changes.length ? `${changes.length} wire number(s) changed (Undo restores them)` : "Wire numbers are already in this order.", changes.length ? "success" : "info");
    ui.draw();
  }
  const NETS_COMMANDS = {
    close: ui => ui.div.remove(),
    renumber: ui => { const p = ui.q("[data-nets-renumber]"); p.style.display = p.style.display === "none" ? "flex" : "none"; },
    csv: () => { simideExportWireList(); },
    "renumber-apply": applyRenumber,
  };
  function deleteDefinition(id) {
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Delete net definition");
    deleteNet(currentSchematic, id);
    notify();
  }
  function onNetsClick(ui, e) {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t === ui.div) return ui.div.remove();
    const cmd = t.closest("[data-ncmd]"), del = t.closest("[data-net-del]"), tr = t.closest("[data-net-key]");
    if (cmd) return NETS_COMMANDS[cmd.getAttribute("data-ncmd")](ui);
    if (del) { deleteDefinition(del.getAttribute("data-net-del")); return ui.draw(); }
    if (!tr || /^(INPUT|SELECT|OPTION)$/.test(t.tagName)) return undefined;
    simideProbeNet(tr.getAttribute("data-net-key"));
    /** @type {NodeListOf<HTMLElement>} */ (ui.body.querySelectorAll("[data-net-key]")).forEach(x => { x.style.background = x === tr ? "#273041" : ""; });
    return undefined;
  }
  function onNetsChange(ui, e) {
    const t = /** @type {HTMLInputElement} */ (e.target);
    const tr = t.closest("[data-net-key]"), field = t.getAttribute("data-nf");
    if (!tr || !field) return;
    simideEditNet(tr.getAttribute("data-net-key"), { [field]: t.value });
    ui.draw();
  }
  function simideOpenNetsDialog() {
    document.getElementById("simideNetsDialog")?.remove();
    const div = document.createElement("div");
    div.id = "simideNetsDialog";
    div.setAttribute("style", "position:fixed;inset:0;z-index:99970;display:flex;align-items:center;justify-content:center");
    div.innerHTML = NETS_DIALOG_HTML((typeof simideTitleBlockNodeName === "function" && simideTitleBlockNodeName(currentSchematic)) || "");
    const q = sel => /** @type {HTMLInputElement} */ (div.querySelector(sel));
    const body = q("[data-nets-body]");
    const ui = { div, body, q, draw: () => {
      const keep = focusedField(body);
      body.innerHTML = netsBodyHtml(currentSchematic, q("[data-nets-filter]").value, q("[data-nets-view]").value === "potentials");
      if (keep) /** @type {HTMLElement|null} */ (body.querySelector(`[data-net-key="${CSS.escape(keep[0])}"] [data-nf="${keep[1]}"]`))?.focus();
    } };
    document.body.appendChild(div);
    ui.draw();
    q("[data-nets-filter]").addEventListener("input", ui.draw);
    q("[data-nets-view]").addEventListener("change", ui.draw);
    body.addEventListener("change", e => onNetsChange(ui, e));
    div.addEventListener("click", e => onNetsClick(ui, e));
    return div;
  }
  openNetsDialog = simideOpenNetsDialog;
})();

// Request 98: abbreviations (IEC 61082-1 practice: abbreviations that are not generally known are explained in the
// documentation). Two sources, both entered by the user only:
//   - per device: part.attrs.abbr + part.attrs.abbrMeaning (component popover, field "Abbreviation");
//   - project list: projectTree.abbreviations = [{ abbr, meaning }] (⚙ Settings › Project › Abbreviations, saved in
//     workspace_tree.json through /sim/tree/save_state, sanitised by the bridge).
// Report page kind "abbrev" = "List of abbreviations"; Check run ERC-ABR-001 = an upper-case abbreviation in a device
// label that is in neither list (generally known electrical abbreviations in SIMIDE_COMMON_ABBREVIATIONS are skipped).
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  const cleanAbbr = v => String(v == null ? "" : v).replace(/[^A-Za-z0-9_./+-]/g, "").slice(0, 12);
  const cleanText = v => String(v == null ? "" : v).replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 120);
  window.SIMIDE_COMMON_ABBREVIATIONS = simideBind__("SIMIDE_COMMON_ABBREVIATIONS", ["AC", "DC", "GND", "PE", "VCC", "VIN", "VOUT", "MCU", "PSU", "SMPS", "LED", "OLED", "LCD", "RTC", "SD", "USB",
    "UART", "SPI", "TTL", "CMOS", "PWM", "ADC", "DAC", "IO", "TX", "RX", "NO", "NC", "COM", "ON", "OFF", "OK", "IN", "OUT", "ID", "IEC", "EN", "IP",
    "WIFI", "BLE", "MOSFET", "GPIO", "MCC", "CPU", "RAM", "PCB", "NTC", "PTC", "IR", "RF", "AUTO", "MANUAL", "MAX", "MIN"]);
  window.simideProjectAbbreviations = simideBind__("simideProjectAbbreviations", function () { const t = simState.projectTree || {}; return Array.isArray(t.abbreviations) ? t.abbreviations : []; });
  window.simideSaveProjectAbbreviations = simideBind__("simideSaveProjectAbbreviations", function (list) {
    const seen = new Set(), clean = [];
    (list || []).forEach(x => { const a = cleanAbbr(x && x.abbr); if (!a || seen.has(a.toUpperCase())) return; seen.add(a.toUpperCase()); clean.push({ abbr: a, meaning: cleanText(x.meaning) }); });
    const tree = simState.projectTree || (simState.projectTree = { nodes: [] });
    tree.abbreviations = clean;
    if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
    try { fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ abbreviations: clean }) }).catch(() => {}); } catch (e) { /* offline */ }
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("abbreviations", { canvas: "full", sync: false });
    if (typeof simideRefreshAbbrCheck === "function") simideRefreshAbbrCheck();
    return clean;
  });
  window.simideSetPartAbbreviation = simideBind__("simideSetPartAbbreviation", function (part, abbr, meaning) {
    if (!part) return null;
    const a = cleanAbbr(abbr), m = cleanText(meaning);
    const at = part.attrs || (part.attrs = {});
    if ((at.abbr || "") === a && (at.abbrMeaning || "") === m) return at;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Abbreviation " + (a || ""));
    if (a) at.abbr = a; else delete at.abbr;
    if (m) at.abbrMeaning = m; else delete at.abbrMeaning;
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("abbreviation", { canvas: "full", sync: true });
    if (typeof simideRefreshAbbrCheck === "function") simideRefreshAbbrCheck();
    return at;
  });
  // Check run messages depend on the abbreviation lists -> re-run the verification (Verify panel + menu-bar ERC button)
  function refreshCheckRun() {
    try { if (typeof evaluateCircuitVerification === "function") evaluateCircuitVerification(); } catch (e) { /* not ready */ }
    try { if (typeof simideUpdateErcMenuButton === "function") simideUpdateErcMenuButton(); } catch (e) { /* not ready */ }
  }
  window.simideRefreshAbbrCheck = simideBind__("simideRefreshAbbrCheck", refreshCheckRun);
  const rootOf = () => (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
  const tagOf = (p, s) => { try { return ((typeof getIecDesignatorForPart === "function" && getIecDesignatorForPart(p, s)) || {}).code || p.id; } catch (e) { return p.id; } };
  function eachPart(fn) {
    const root = rootOf();
    if (!root) return;
    (root.parts || []).forEach(p => { if (!p) return; fn(p, root, ""); const sub = p.sub_schematic; if (sub && Array.isArray(sub.parts)) sub.parts.forEach(q => q && fn(q, sub, tagOf(p, root))); });
  }
  const tokensOf = label => (String(label || "").match(/(?<![A-Za-z0-9_-])[A-Z]{2,6}(?![A-Za-z0-9_-])/g) || []);
  // [{ abbr, meaning, used: "-S3, -R1", source: "project" | "device" }] sorted by abbreviation
  window.simideAbbreviationRows = simideBind__("simideAbbreviationRows", function () {
    const map = new Map();
    const put = (abbr, meaning, source) => { const k = abbr.toUpperCase(); const r = map.get(k) || { abbr, meaning: "", used: new Set(), source }; if (meaning && !r.meaning) r.meaning = meaning; map.set(k, r); return r; };
    simideProjectAbbreviations().forEach(x => put(x.abbr, x.meaning, "project"));
    eachPart((p, s, parentTag) => { const at = p.attrs || {}; if (at.abbr) put(at.abbr, at.abbrMeaning || "", "device"); });
    eachPart((p, s, parentTag) => {
      const tag = (parentTag && tagOf(p, s).indexOf(parentTag) !== 0 ? parentTag : "") + tagOf(p, s);
      const own = p.attrs && p.attrs.abbr ? [p.attrs.abbr.toUpperCase()] : [];
      tokensOf(p.label).concat(own).forEach(t => { const r = map.get(String(t).toUpperCase()); if (r) r.used.add(tag); });
    });
    return Array.from(map.values()).map(r => ({ abbr: r.abbr, meaning: r.meaning, used: Array.from(r.used).sort().join(", "), source: r.source }))
      .sort((a, b) => a.abbr.localeCompare(b.abbr));
  });
  // Check run ERC-ABR-001: abbreviations used in labels but not explained
  function abbrRule(ctx) {
    const s = ctx && ctx.schematic;
    if (!s || !Array.isArray(s.parts)) return [];
    const known = new Set(SIMIDE_COMMON_ABBREVIATIONS.concat(simideAbbreviationRows().filter(r => r.meaning).map(r => r.abbr.toUpperCase())));
    const miss = new Map();
    const scan = (parts, sch) => (parts || []).forEach(p => {
      if (!p) return;
      tokensOf(p.label).forEach(t => { if (!known.has(t)) (miss.get(t) || miss.set(t, []).get(t)).push(tagOf(p, sch)); });
      if (p.sub_schematic) scan(p.sub_schematic.parts, p.sub_schematic);
    });
    scan(s.parts, s);
    return Array.from(miss.entries()).map(([t, devs]) => ({ severity: "warning", code: "ERC-ABR-001",
      text: `Abbreviation "${t}" (${devs.slice(0, 3).join(", ")}${devs.length > 3 ? " …" : ""}) is not explained — add it in the device popover (Abbreviation) or ⚙ Settings › Abbreviations.` }));
  }
  abbrRule.ruleId = "simide-abbreviations";
  if (!SIMIDE_ERC_RULES.some(r => r && r.ruleId === abbrRule.ruleId)) SIMIDE_ERC_RULES.push(abbrRule);

  // ⚙ Settings › Project › Abbreviations
  window.simideRenderAbbrSettings = simideBind__("simideRenderAbbrSettings", function () {
    const box = document.getElementById("settingsAbbrTools");
    if (!box) return;
    const list = simideProjectAbbreviations();
    const dev = simideAbbreviationRows().filter(r => r.source === "device");
    const inp = "padding:3px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px";
    const row = (x, i) => `<tr data-abbr-row="${i}"><td><input data-af="abbr" value="${H(x.abbr)}" maxlength="12" style="${inp};width:90px;font-family:monospace"></td><td><input data-af="meaning" value="${H(x.meaning)}" maxlength="120" style="${inp};width:100%"></td><td style="width:70px"><button type="button" data-abbr-del="${i}" style="padding:2px 8px;background:#334155;border:1px solid #64748b;color:#fca5a5;cursor:pointer;border-radius:3px">Delete</button></td></tr>`;
    box.innerHTML = `<div class="text-[13px] font-semibold text-slate-100">Abbreviations</div>
      <div class="text-[11px] text-slate-400 -mt-1">Explained on the "List of abbreviations" page (📋 Reports). Generally known electrical abbreviations are not reported by Check run.</div>
      <table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr style="text-align:left;color:#cbd5e1"><th>Abbreviation</th><th>Meaning</th><th></th></tr></thead>
      <tbody>${list.map(row).join("") || `<tr><td colspan="3" style="color:#94a3b8;padding:6px 0">No project abbreviations yet.</td></tr>`}</tbody></table>
      <button type="button" data-abbr-add="1" style="padding:3px 12px;background:#334155;border:1px solid #64748b;color:#f1f5f9;cursor:pointer;border-radius:3px">+ Add abbreviation</button>
      ${dev.length ? `<div class="text-[12px] font-semibold text-slate-200 pt-2">Defined on devices</div><div class="text-[11px] text-slate-400">${dev.map(r => `<span class="mono text-amber-200">${H(r.abbr)}</span> ${H(r.meaning || "— meaning missing")} <span class="text-slate-500">(${H(r.used)})</span>`).join("<br>")}</div>` : ""}
      <div class="text-[11px] text-slate-500 pt-2">Not reported: ${H(SIMIDE_COMMON_ABBREVIATIONS.join(", "))}</div>`;
    if (!box.dataset.wired) {
      box.dataset.wired = "1";
      box.addEventListener("change", e => {
        const tr = e.target.closest && e.target.closest("[data-abbr-row]");
        if (!tr) return;
        const L = simideProjectAbbreviations().slice(), i = Number(tr.getAttribute("data-abbr-row"));
        L[i] = { abbr: tr.querySelector('[data-af="abbr"]').value, meaning: tr.querySelector('[data-af="meaning"]').value };
        simideSaveProjectAbbreviations(L.filter(x => cleanAbbr(x.abbr)));
        simideRenderAbbrSettings();
      });
      box.addEventListener("click", e => {
        const del = e.target.closest && e.target.closest("[data-abbr-del]");
        if (del) { const L = simideProjectAbbreviations().slice(); L.splice(Number(del.getAttribute("data-abbr-del")), 1); simideSaveProjectAbbreviations(L); simideRenderAbbrSettings(); return; }
        if (e.target.closest && e.target.closest("[data-abbr-add]")) {
          const tb = box.querySelector("tbody");
          if (tb.querySelector("[data-abbr-new]")) return;
          tb.insertAdjacentHTML("beforeend", `<tr data-abbr-new="1"><td><input data-af="abbr" maxlength="12" placeholder="TRA" style="${inp};width:90px;font-family:monospace"></td><td><input data-af="meaning" maxlength="120" placeholder="Transfer pump A" style="${inp};width:100%"></td><td></td></tr>`);
          const tr = tb.querySelector("[data-abbr-new]"), a = tr.querySelector('[data-af="abbr"]');
          a.focus();
          tr.addEventListener("change", ev => {
            ev.stopPropagation();
            const ab = cleanAbbr(a.value); if (!ab) return;
            simideSaveProjectAbbreviations(simideProjectAbbreviations().concat([{ abbr: ab, meaning: tr.querySelector('[data-af="meaning"]').value }]));
            simideRenderAbbrSettings();
          });
        }
      });
    }
  });
})();

// BENCH-9 (Request 101): distributed PLC / MCU I/O points (EPLAN "PLC connection point" with address) —
//   the I/O kind of an MCU pin comes from the loaded firmware (simideExtractFirmwarePinUsage): DI / DO / AI / AO(PWM) /
//   bus name; interruption-point labels that lead to an MCU pin show it ("-U1:22 DI /3.4", src/03e), and the report page
//   "PLC I/O overview" (kind "iolist") lists every used / wired MCU pin with its firmware symbol and field devices.
// BENCH-10 (Request 101): mechanical linkage (IEC 60617 02-12-01, dashed line) between two devices of one page
//   (part.attrs.mechLink = other part id) and a function text above a device (part.attrs.funcText) — both entered by
//   the user in the component popover; both are Auto-Arrange obstacles (added to simideContactMirrorRects).
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  const K = () => SIMIDE_IEC_SYMBOL || { textPin: 20, textMin: 14.4, header: 56, lead: 16 };
  const padX = () => (CANVAS_PAD_X || (typeof CANVAS_PAD_X !== "undefined" ? CANVAS_PAD_X : 0));
  const padY = () => (CANVAS_PAD_Y || (typeof CANVAS_PAD_Y !== "undefined" ? CANVAS_PAD_Y : 0));
  const rootOf = () => (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
  const tagOf = (p, s) => { try { return ((typeof getIecDesignatorForPart === "function" && getIecDesignatorForPart(p, s)) || {}).code || p.id; } catch (e) { return p.id; } };
  const isMcu = p => typeof isMcuBoardPart === "function" ? isMcuBoardPart(p) : false;

  // ---------------- BENCH-9
  const memo = {};
  function usageFor(part) {
    const t = simState.projectTree || {}, node = (t.nodes || []).find(n => n && n.id === t.active_node_id);
    if (!node || typeof window.simideExtractFirmwarePinUsage !== "function") return null;
    const norm = v => String(v || "").toLowerCase().replace(/^(simide|wokwi|board)-/, "");
    const main = !node.companion_ino_content || norm(part.type) === norm(node.board_id) || !/esp32/i.test(String(part.type || ""));
    const code = main ? (node.ino_content || "") : (node.companion_ino_content || "");
    if (!code) return null;
    const key = (main ? "m" : "c") + code.length + ":" + code.slice(0, 64);
    if (memo[key]) return memo[key];
    let u = null;
    try { u = window.simideExtractFirmwarePinUsage(code, main ? node.board_id : ""); } catch (e) { u = null; }
    memo[key] = u;
    return u;
  }
  // { kind: "DI" | "DO" | "AI" | "AO" | "UART" …, symbol } of an MCU pin, or null when the firmware does not use it
  window.simideMcuPinIo = simideBind__("simideMcuPinIo", function (part, pin) {
    if (!part || !isMcu(part)) return null;
    const u = usageFor(part);
    if (!u || !u.pins) return null;
    const P = String(pin), cand = [P, P.replace(/^(GPIO|D|IO)/i, ""), P.toUpperCase()];
    const e = cand.map(k => u.pins[k]).find(Boolean);
    if (!e) return null;
    const m = e.modes || [];
    let kind = "";
    if (m.includes("ANALOG")) kind = "AI";
    else if (m.includes("PWM")) kind = "AO";
    else if (m.includes("OUTPUT") || (e.writes && !e.reads)) kind = "DO";
    else if (m.includes("INPUT") || m.includes("INPUT_PULLUP") || e.reads) kind = "DI";
    else if ((e.buses || []).length) kind = String(e.buses[0]).toUpperCase().slice(0, 6);
    return kind ? { kind, symbol: (e.symbols || [])[0] || "" } : null;
  });
  window.simideIoListRows = simideBind__("simideIoListRows", function () {
    const root = rootOf(), rows = [];
    if (!root) return rows;
    const scan = (s, parentTag) => (s.parts || []).forEach(p => {
      if (!p) return;
      if (p.sub_schematic) scan(p.sub_schematic, tagOf(p, s));
      if (!isMcu(p)) return;
      const tag = (parentTag && tagOf(p, s).indexOf(parentTag) !== 0 ? parentTag : "") + tagOf(p, s);
      (getEffectivePartLayout(p).pins || []).forEach(pin => {
        const io = simideMcuPinIo(p, pin.name);
        const key = `${p.id}:${pin.name}`;
        const peers = (s.connections || []).filter(c => c && (c[0] === key || c[1] === key)).map(c => {
          const o = c[0] === key ? c[1] : c[0], [pid, pn] = String(o).split(":");
          const q = (s.parts || []).find(x => x && x.id === pid);
          let ref = "";
          try { if (q && typeof simideXrefForPin === "function") ref = simideXrefForPin(s, q, pn).text; } catch (e) { ref = ""; }
          return { dev: (q ? tagOf(q, s) : pid) + ":" + pn, ref };
        });
        if (!io && !peers.length) return;
        rows.push({ mcu: tag, pin: String(pin.name), kind: io ? io.kind : "", symbol: io ? io.symbol : "", dev: peers.map(x => x.dev).join(", "), where: Array.from(new Set(peers.map(x => x.ref).filter(Boolean))).join(" ") });
      });
    });
    scan(root, "");
    return rows.sort((a, b) => (a.mcu.localeCompare(b.mcu)) || String(a.pin).localeCompare(String(b.pin), undefined, { numeric: true }));
  });

  // ---------------- BENCH-10
  function box(part) {
    const eff = getEffectivePartLayout(part);
    const left = ((typeof getPartModeLeft === "function") ? getPartModeLeft(part) : (part.left || 0)) + padX();
    const top = ((typeof getPartModeTop === "function") ? getPartModeTop(part) : (part.top || 0)) + padY();
    return { x1: left, y1: top, x2: left + (eff.w || 200), y2: top + (eff.h || 100) };
  }
  const pageOf = (p, s) => (typeof getPartSchemPageId === "function" ? getPartSchemPageId(p, s) : "");
  function visible(s) { return (typeof getVisiblePartsForSchematicMode === "function") ? getVisiblePartsForSchematicMode(s, "schematic") : (s.parts || []); }
  function funcGeom(p) { const b = box(p), fs = K().textMin || 14.4, t = String(p.attrs.funcText); return { x: b.x1, y: b.y1 - 6, x1: b.x1, x2: b.x1 + t.length * fs * 0.62, y1: b.y1 - 6 - fs, y2: b.y1 - 2, fs }; }
  // dashed linkage path between two symbol boxes: straight when they face each other, else one corner
  function linkPath(a, b) {
    const A = box(a), B = box(b), cA = [(A.x1 + A.x2) / 2, (A.y1 + A.y2) / 2], cB = [(B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2];
    const oy1 = Math.max(A.y1, B.y1), oy2 = Math.min(A.y2, B.y2), ox1 = Math.max(A.x1, B.x1), ox2 = Math.min(A.x2, B.x2);
    if (oy2 - oy1 > 8) { const y = (oy1 + oy2) / 2; return A.x2 <= B.x1 ? [[A.x2, y], [B.x1, y]] : [[A.x1, y], [B.x2, y]]; }
    if (ox2 - ox1 > 8) { const x = (ox1 + ox2) / 2; return A.y2 <= B.y1 ? [[x, A.y2], [x, B.y1]] : [[x, A.y1], [x, B.y2]]; }
    const xs = cA[0] < cB[0] ? A.x2 : A.x1, ye = cA[1] < cB[1] ? B.y1 : B.y2;
    return [[xs, cA[1]], [cB[0], cA[1]], [cB[0], ye]];
  }
  window.simideMechLinks = simideBind__("simideMechLinks", function (schem) {
    const s = schem || currentSchematic, vis = visible(s), out = [];
    vis.forEach(p => {
      const id = p && p.attrs && p.attrs.mechLink;
      if (!id) return;
      const q = vis.find(x => x && x.id === id);
      if (!q || pageOf(q, s) !== pageOf(p, s)) return; // linked devices on different pages: no line (cross-reference instead)
      const mutual = q.attrs && q.attrs.mechLink === p.id;
      if (mutual && String(p.id) > String(q.id)) return; // one line per pair
      out.push({ a: p, b: q, pts: linkPath(p, q) });
    });
    return out;
  });
  window.simideDeviceAnnotSvg = simideBind__("simideDeviceAnnotSvg", function (schem, plotStyle) {
    const s = schem || currentSchematic;
    if (!s || !Array.isArray(s.parts)) return "";
    const light = plotStyle === "white" || plotStyle === "monochrome", ink = light ? "#0f172a" : "#e2e8f0", sub = light ? "#334155" : "#94a3b8";
    let svg = "";
    simideMechLinks(s).forEach(l => {
      svg += `<polyline data-iec-mechlink="${H(l.a.id)}|${H(l.b.id)}" points="${l.pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}" fill="none" stroke="${ink}" stroke-width="1.1" stroke-dasharray="7 4"/>`;
    });
    visible(s).forEach(p => {
      if (!p || !p.attrs || !p.attrs.funcText) return;
      const g = funcGeom(p);
      svg += `<text data-iec-functext="${H(p.id)}" x="${g.x.toFixed(1)}" y="${g.y.toFixed(1)}" fill="${sub}" font-family="monospace" font-style="italic" font-size="${g.fs}">${H(p.attrs.funcText)}</text>`;
    });
    return svg;
  });
  const prevRects = simideContactMirrorRects;
  if (typeof prevRects === "function" && !prevRects.__dev) {
    window.simideContactMirrorRects = simideBind__("simideContactMirrorRects", function (schem) {
      const out = prevRects(schem) || [];
      const s = schem || currentSchematic;
      try {
        visible(s).forEach(p => { if (p && p.attrs && p.attrs.funcText) { const g = funcGeom(p); out.push({ x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2, id: `functext:${p.id}`, partId: p.id, kind: "functext", flag: true }); } });
        simideMechLinks(s).forEach((l, i) => l.pts.slice(1).forEach((q, k) => { const a = l.pts[k]; out.push({ x1: Math.min(a[0], q[0]) - 3, x2: Math.max(a[0], q[0]) + 3, y1: Math.min(a[1], q[1]) - 3, y2: Math.max(a[1], q[1]) + 3, id: `mechlink:${i}:${k}`, partId: l.a.id, kind: "mechlink", flag: true }); }));
      } catch (e) { /* layout not ready */ }
      return out;
    });
    simideContactMirrorRects.__dev = true;
  }
  window.simideSetPartFunctionAndLink = simideBind__("simideSetPartFunctionAndLink", function (part, funcText, linkId) {
    if (!part) return null;
    const at = part.attrs || (part.attrs = {});
    const ft = String(funcText == null ? (at.funcText || "") : funcText).replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 60);
    const ln = linkId == null ? (at.mechLink || "") : String(linkId);
    if ((at.funcText || "") === ft && (at.mechLink || "") === ln) return at;
    if (typeof pushSchematicHistory === "function") pushSchematicHistory("Function text / mechanical link");
    if (ft) at.funcText = ft; else delete at.funcText;
    const old = at.mechLink;
    if (ln && ln !== part.id) at.mechLink = ln; else delete at.mechLink;
    // one link per pair, kept on both devices
    (currentSchematic.parts || []).forEach(q => { if (!q || q === part || !q.attrs) return; if (q.id === old && q.attrs.mechLink === part.id && old !== at.mechLink) delete q.attrs.mechLink; });
    const peer = at.mechLink && (currentSchematic.parts || []).find(q => q && q.id === at.mechLink);
    if (peer) { peer.attrs = peer.attrs || {}; peer.attrs.mechLink = part.id; }
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("device-annot", { canvas: "full", sync: true });
    return at;
  });
})();

// Request 101 (user: "generate data yang diperlukan untuk bench 9 dan bench 10 secara otomatis dari file firmware"):
//   BENCH-9 needs no stored data (I/O kind + symbol are read from the firmware on every draw). For BENCH-10 the
//   generator proposes, from the active firmware: (a) a function text for every device wired to an MCU pin — the
//   comment on the pin's #define / const line when there is one, else the symbol written out ("PUMP_TRA" -> "Pump TRA");
//   (b) mechanical links between two devices whose symbols are the two contacts of one actuator
//   (STEM_NO/STEM_NC, _ON/_OFF, _AUTO/_MAN(UAL), _UP/_DOWN, _OPEN/_CLOSE, _START/_STOP, _FWD/_REV).
//   Nothing is written until the user ticks the rows and presses Apply; existing function texts / links are never
//   overwritten (shown as "kept").
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  const WORDS = { BTN: "Button", PB: "Pushbutton", SW: "Switch", SEL: "Selector", LED: "LED", LAMP: "Lamp", BZ: "Buzzer", BUZ: "Buzzer",
    TRIG: "Trigger", ECHO: "Echo", FLOW: "Flow switch", FLOAT: "Float switch", LVL: "Level", PUMP: "Pump", FAN: "Fan", RLY: "Relay",
    RELAY: "Relay", TEMP: "Temperature", ESTOP: "Emergency stop", EMG: "Emergency", ERR: "Error", ALM: "Alarm", OVR: "Override", MOT: "Motor" };
  // "PUMP_TRA" -> "Pump TRA", "TRIG1" -> "Trigger 1", "FAN_RELAY_PIN" -> "Fan relay" (PIN / GPIO words dropped)
  const human = sym => String(sym || "").split(/_+/).filter(w => w && !/^(PIN|GPIO|IO)$/i.test(w))
    .flatMap(w => { const m = w.match(/^([A-Za-z]+)(\d+)$/); return m && WORDS[m[1].toUpperCase()] ? [m[1], m[2]] : [w]; })
    .map((w, i) => { const u = w.toUpperCase(); if (WORDS[u]) return (i && u !== "LED") ? WORDS[u].toLowerCase() : WORDS[u]; return /^([A-Z]{1,4}\d*|\d+)$/.test(u) ? u : (i ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()); }).join(" ");
  function firmwareText() {
    const t = simState.projectTree || {}, node = (t.nodes || []).find(n => n && n.id === t.active_node_id) || {};
    return String(node.ino_content || "");
  }
  // comment written on the line that defines the symbol (#define SYM 22 // ...  or  const int SYM = 22; // ...)
  function commentOf(code, sym) {
    const re = new RegExp(`^\\s*(?:#define\\s+${sym}\\b|(?:static\\s+)?(?:const|constexpr)\\s+[\\w\\s]*\\b${sym}\\s*=)[^\\n]*?(?://\\s*([^\\n]+)|/\\*\\s*([^*]+)\\*/)`, "m");
    const m = code.match(re);
    return m ? String(m[1] || m[2] || "").trim().replace(/\s+/g, " ").slice(0, 60) : "";
  }
  const PAIRS = [["NO", "NC"], ["ON", "OFF"], ["AUTO", "MAN"], ["AUTO", "MANUAL"], ["UP", "DOWN"], ["OPEN", "CLOSE"], ["START", "STOP"], ["FWD", "REV"]];
  window.simideFirmwareDeviceProposals = simideBind__("simideFirmwareDeviceProposals", function () {
    const s = currentSchematic, code = firmwareText();
    const mcus = (s.parts || []).filter(p => typeof isMcuBoardPart === "function" && isMcuBoardPart(p));
    const bySym = {}, func = [];
    mcus.forEach(m => (s.connections || []).forEach(c => {
      if (!c) return;
      const [a, b] = [String(c[0]), String(c[1])];
      const mine = a.startsWith(m.id + ":") ? a : (b.startsWith(m.id + ":") ? b : null);
      if (!mine) return;
      const other = mine === a ? b : a, [pid, pin] = other.split(":");
      const dev = (s.parts || []).find(x => x && x.id === pid);
      if (!dev || (typeof isMcuBoardPart === "function" && isMcuBoardPart(dev))) return;
      const io = typeof simideMcuPinIo === "function" ? simideMcuPinIo(m, mine.split(":")[1]) : null;
      if (!io || !io.symbol || /^Serial|^Wire|^SPI/i.test(io.symbol)) return;
      if (func.some(f => f.partId === dev.id)) return;
      const text = commentOf(code, io.symbol) || human(io.symbol);
      func.push({ partId: dev.id, pin, symbol: io.symbol, text, existing: (dev.attrs && dev.attrs.funcText) || "" });
      bySym[io.symbol.toUpperCase()] = dev.id;
    }));
    const links = [];
    Object.keys(bySym).forEach(sym => PAIRS.forEach(([x, y]) => {
      const m = sym.match(new RegExp(`^(.*)_${x}$`));
      if (!m) return;
      const other = `${m[1]}_${y}`;
      if (bySym[other] && bySym[other] !== bySym[sym]) {
        const A = (s.parts || []).find(p => p.id === bySym[sym]);
        links.push({ a: bySym[sym], b: bySym[other], why: `${sym} / ${other}`, existing: (A && A.attrs && A.attrs.mechLink) || "" });
      }
    }));
    return { func, links, firmware: !!code };
  });
  window.simideOpenFirmwareGenerator = simideBind__("simideOpenFirmwareGenerator", function () {
    document.getElementById("simideFwGenDialog")?.remove();
    const P = simideFirmwareDeviceProposals(), s = currentSchematic;
    const tag = id => { const p = (s.parts || []).find(x => x.id === id); try { return (getIecDesignatorForPart(p, s) || {}).code || id; } catch (e) { return id; } };
    const inp = "padding:2px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px;width:100%";
    const fRows = P.func.map((f, i) => `<tr><td><input type="checkbox" data-fg-func="${i}" ${f.existing ? "" : "checked"} ${f.existing ? "disabled" : ""}></td><td style="font-family:monospace">${H(tag(f.partId))}</td><td style="font-family:monospace;color:#94a3b8">${H(f.symbol)}</td><td>${f.existing ? `<span style="color:#94a3b8">kept: ${H(f.existing)}</span>` : `<input data-fg-text="${i}" value="${H(f.text)}" maxlength="60" style="${inp}">`}</td></tr>`).join("");
    const lRows = P.links.map((l, i) => `<tr><td><input type="checkbox" data-fg-link="${i}" ${l.existing ? "disabled" : "checked"}></td><td style="font-family:monospace">${H(tag(l.a))} ⇢ ${H(tag(l.b))}</td><td colspan="2" style="color:#94a3b8">${H(l.why)}${l.existing ? " — kept (already linked)" : ""}</td></tr>`).join("");
    const div = document.createElement("div");
    div.id = "simideFwGenDialog";
    div.setAttribute("style", "position:fixed;inset:0;z-index:99970;display:flex;align-items:center;justify-content:center");
    div.innerHTML = `<div style="width:min(760px,94vw);max-height:86vh;display:flex;flex-direction:column">
      <div>Generate from firmware — function texts &amp; mechanical links</div>
      <div style="padding:10px 12px;overflow:auto;font-size:12px">
        ${P.firmware ? "" : `<div style="color:#fca5a5">No firmware (.ino) loaded for this system.</div>`}
        <div style="color:#94a3b8;margin-bottom:6px">I/O kinds (DI/DO/AI/AO) and firmware symbols are read from the firmware automatically on every drawing — nothing to store. Below: proposals for this sheet; tick what to apply, edit the text if needed. Existing values are kept.</div>
        <div style="font-weight:600;margin:6px 0 2px">Function texts (${P.func.length})</div>
        <table style="width:100%;border-collapse:collapse"><tbody>${fRows || `<tr><td style="color:#94a3b8">No device wired to a firmware pin.</td></tr>`}</tbody></table>
        <div style="font-weight:600;margin:10px 0 2px">Mechanical links (${P.links.length})</div>
        <table style="width:100%;border-collapse:collapse"><tbody>${lRows || `<tr><td style="color:#94a3b8">No contact pairs found in the firmware symbols (e.g. X_NO / X_NC, X_AUTO / X_MAN). Link devices by hand in the device popover (Mech. link).</td></tr>`}</tbody></table>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;padding:8px 12px;background:#2b3442;border-top:1px solid #475569">
        <button type="button" data-fg-cancel="1" style="padding:4px 14px;background:#334155;border:1px solid #64748b;color:#f1f5f9;cursor:pointer">Cancel</button>
        <button type="button" data-fg-apply="1" style="padding:4px 22px;background:#0284c7;border:1px solid #38bdf8;color:#fff;font-weight:600;cursor:pointer">Apply</button></div></div>`;
    document.body.appendChild(div);
    div.addEventListener("click", e => {
      const t = e.target;
      if (t === div || (t.closest && t.closest("[data-fg-cancel]"))) { div.remove(); return; }
      if (!(t.closest && t.closest("[data-fg-apply]"))) return;
      let nF = 0, nL = 0;
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Generate from firmware");
      P.func.forEach((f, i) => {
        const cb = div.querySelector(`[data-fg-func="${i}"]`), tx = div.querySelector(`[data-fg-text="${i}"]`);
        const p = (s.parts || []).find(x => x.id === f.partId);
        if (!cb || !cb.checked || !tx || !p || (p.attrs && p.attrs.funcText)) return;
        const v = String(tx.value || "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 60);
        if (v) { p.attrs = p.attrs || {}; p.attrs.funcText = v; nF++; }
      });
      P.links.forEach((l, i) => {
        const cb = div.querySelector(`[data-fg-link="${i}"]`);
        const A = (s.parts || []).find(x => x.id === l.a), B = (s.parts || []).find(x => x.id === l.b);
        if (!cb || !cb.checked || !A || !B || (A.attrs && A.attrs.mechLink)) return;
        A.attrs = A.attrs || {}; B.attrs = B.attrs || {}; A.attrs.mechLink = B.id; B.attrs.mechLink = A.id; nL++;
      });
      if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("firmware-generate", { canvas: "full", sync: true });
      if (typeof showToast === "function") showToast(`⚙ From firmware: ${nF} function text(s), ${nL} mechanical link(s) applied`, "success");
      div.remove();
    });
    return div;
  });
})();

// Request 102: report pages always sit where an IEC 61355 / EPLAN document set expects them —
//   front matter: Table of contents, List of abbreviations;  then the circuit diagrams (user order kept);
//   back matter: PLC I/O overview, Terminal diagram, Cable list, Parts list (continuation pages stay together).
// Applied after a report page is added / synced, after a new page is created and after a manual reorder.
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const RANK = { cover: -1, toc: 0, abbrev: 1, "": 2, iolist: 3, terminals: 4, cables: 5, partslist: 6 };
  window.SIMIDE_REPORT_PAGE_ORDER = simideBind__("SIMIDE_REPORT_PAGE_ORDER", RANK);
  const rank = pg => (pg && Object.prototype.hasOwnProperty.call(RANK, pg.kind || "")) ? RANK[pg.kind || ""] : 2;
  let busy = false;
  window.simideOrderReportPages = simideBind__("simideOrderReportPages", function (schem, opts) {
    const s = schem || currentSchematic;
    if (!s || !Array.isArray(s.schemPages) || busy) return false;
    const cur = s.schemPages.slice();
    const sorted = cur.map((p, i) => ({ p, i })).sort((a, b) => (rank(a.p) - rank(b.p)) || (a.i - b.i)).map(x => x.p); // stable
    if (sorted.every((p, i) => p === cur[i])) return false;
    busy = true;
    try {
      s.schemPages.splice(0, sorted.length, ...sorted); // in place (references stay valid)
      if (typeof ensureSchematicPagesInitialized === "function") ensureSchematicPagesInitialized(s);
      if (!(opts && opts.silent) && typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("report-page-order", { canvas: "full", sync: true });
      ["renderProjectSchematicSubTab", "renderProjectTreeSidebar", "syncSynchronizedViewToolbarUi"].forEach(fn => { try { if (typeof window[fn] === "function") window[fn](); } catch (e) { /* panel not open */ } });
    } finally { busy = false; }
    return true;
  });
  const wrap = (name, after) => {
    const orig = window[name];
    if (typeof orig !== "function" || orig.__reportOrder) return;
    window[name] = function () { const r = orig.apply(this, arguments); try { after(arguments, r); } catch (e) { /* ordering is best effort */ } return r; };
    window[name].__reportOrder = true;
  };
  // a new circuit page goes before the back-matter reports, a dragged page cannot push reports out of place
  wrap("simideReorderPage", () => simideOrderReportPages(currentSchematic));
  wrap("simideSyncReportPages", (args) => simideOrderReportPages(args[1] || currentSchematic));
  wrap("simideAddReportPage", () => simideOrderReportPages(currentSchematic));
})();

// BENCH-1 (Request 103): cover sheet (kind "cover", first page of the document set, locked like the other report pages).
//   Shows project data from the title block, rated electrical data from projectTree.cover (⚙ Settings › Project ›
//   Cover page or double-click on the cover — entered by the user only, empty fields show "—"), and the IEC 60757
//   conductor colour codes used in the system with their IEC 60445 meaning where the standard fixes one.
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));
  const FIELDS = [["supply", "Supply", "e.g. 3/N/PE AC 400 V"], ["frequency", "Frequency", "e.g. 50 Hz"],
    ["control_voltage", "Control volt.", "e.g. DC 24 V / AC 230 V"], ["rated_current", "Rated current", "e.g. 32 A"],
    ["sccr", "Short-circuit", "e.g. Icc 10 kA"], ["earthing", "Earthing system", "e.g. TN-S"],
    ["enclosure", "Enclosure / IP", "e.g. IP54"], ["ambient", "Ambient temp.", "e.g. 0…40 °C"], ["notes", "Notes", ""]];
  window.SIMIDE_COVER_FIELDS = FIELDS;
  const COLOUR = { BK: "black", BN: "brown", RD: "red", OG: "orange", YE: "yellow", GN: "green", BU: "blue", VT: "violet", GY: "grey", WH: "white", PK: "pink", TQ: "turquoise", GNYE: "green-yellow" };
  const MEANING = { GNYE: "Protective conductor PE (IEC 60445: exclusively)", BU: "Neutral / mid-point conductor (IEC 60445, where present)" };
  window.simideCoverData = simideBind__("simideCoverData", function () { const t = simState.projectTree || {}; return (t.cover && typeof t.cover === "object") ? t.cover : {}; });
  window.simideSaveCoverData = simideBind__("simideSaveCoverData", function (data) {
    const clean = {};
    FIELDS.forEach(([k]) => { const v = String((data || {})[k] == null ? "" : data[k]).replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, k === "notes" ? 200 : 60); if (v) clean[k] = v; });
    const tree = simState.projectTree || (simState.projectTree = { nodes: [] });
    tree.cover = clean;
    if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
    try { fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cover: clean }) }).catch(() => {}); } catch (e) { /* offline */ }
    if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("cover", { canvas: "full", sync: false });
    return clean;
  });
  // IEC 60757 codes on the conductors of the system (main sheet + sub-assemblies) -> [{ code, name, meaning, count }]
  window.simideCoverColourRows = simideBind__("simideCoverColourRows", function () {
    const root = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic, n = {};
    const scan = s => { ((s && s.connections) || []).forEach(c => { const k = c && c[4] && c[4].ccode; if (k) n[k] = (n[k] || 0) + 1; }); ((s && s.parts) || []).forEach(p => p && p.sub_schematic && scan(p.sub_schematic)); };
    scan(root);
    return Object.keys(n).sort().map(k => ({ code: k, name: COLOUR[k] || "", meaning: MEANING[k] || "—", count: n[k] }));
  });
  window.simideCoverPageSvg = simideBind__("simideCoverPageSvg", function (schem, plotStyle) {
    const s = schem || currentSchematic, pid = typeof getActiveSchemPageId === "function" ? getActiveSchemPageId(s) : null;
    const pg = ((s && s.schemPages) || []).find(p => p && p.id === pid);
    if (!pg || pg.kind !== "cover" || typeof window.simidePageFrameOf !== "function") return "";
    const fr = window.simidePageFrameOf(s, pid);
    if (!fr) return "";
    const padX = typeof CANVAS_PAD_X !== "undefined" ? CANVAS_PAD_X : 0, padY = typeof CANVAS_PAD_Y !== "undefined" ? CANVAS_PAD_Y : 0;
    const light = plotStyle === "white" || plotStyle === "monochrome";
    const ink = light ? "#0f172a" : "#e2e8f0", sub = light ? "#334155" : "#94a3b8", head = light ? "#0f172a" : "#fbbf24", line = "#475569";
    const K = SIMIDE_IEC_SYMBOL || { textPin: 20, textTag: 28, textMin: 14.4 };
    const fs = K.textPin || 20, rowH = fs * 1.55;
    const X0 = padX + fr.originX + fr.width * 0.05, X1 = padX + fr.originX + fr.width * 0.95, W = X1 - X0, colB = X0 + W * 0.53;
    let tb = {}; try { tb = (simideGetProjectTitleBlock && simideGetProjectTitleBlock()) || {}; } catch (e) { tb = {}; }
    const ex = tb.extra || {};
    const sys = (typeof simideTitleBlockNodeName === "function" && simideTitleBlockNodeName((typeof getRootMainSchematic === "function" && getRootMainSchematic()) || s)) || "";
    const T = (x, y, t, o) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${(o && o.fill) || ink}" font-family="monospace" font-size="${(o && o.size) || fs}"${o && o.bold ? ' font-weight="bold"' : ""}${o && o.anchor ? ` text-anchor="${o.anchor}"` : ""}>${H(t)}</text>`;
    let svg = `<g data-iec-cover-page="1"><title>Double-click to edit the cover sheet</title>`;
    let y = padY + fr.originY + fr.height * 0.12;
    const mid = X0 + W / 2;
    const title = String(tb.project || "Project"), tSize = Math.min((K.textTag || 28) * 1.6, W / Math.max(1, title.length * 0.62));
    svg += T(mid, y, title, { size: tSize, bold: true, anchor: "middle", fill: head });
    y += tSize * 1.1;
    svg += T(mid, y, `System =${sys}`, { size: K.textTag || 28, anchor: "middle" });
    y += rowH * 1.2;
    svg += T(mid, y, "Electrical documentation (IEC 61082-1)", { anchor: "middle", fill: sub });
    y += rowH * 1.6;
    const section = (x, yy, title) => T(x, yy, title, { bold: true, fill: head }) + `<line x1="${x.toFixed(1)}" y1="${(yy + fs * 0.45).toFixed(1)}" x2="${(x + W * 0.44).toFixed(1)}" y2="${(yy + fs * 0.45).toFixed(1)}" stroke="${line}" stroke-width="1"/>`;
    const kv = (x, yy, k, v) => T(x, yy, k, { fill: sub }) + T(x + W * 0.17, yy, (v || "—").length > 26 ? v.slice(0, 25) + "…" : (v || "—"));
    // left: project data + rated data
    let yl = y;
    svg += section(X0, yl, "Project data"); yl += rowH;
    [["Owner", ex.owner], ["Doc. no.", ex.doc_no], ["Drawn by", tb.drawn_by], ["Approved", ex.approved], ["Revision", tb.revision], ["Location (+)", ex.location]].forEach(([k, v]) => { svg += kv(X0, yl, k, v); yl += rowH; });
    yl += rowH * 0.5;
    svg += section(X0, yl, "Rated data"); yl += rowH;
    const cv = simideCoverData();
    FIELDS.filter(f => f[0] !== "notes").forEach(([k, label]) => { svg += kv(X0, yl, label, cv[k]); yl += rowH; });
    if (cv.notes) { svg += kv(X0, yl, "Notes", cv.notes.slice(0, 60)); yl += rowH; }
    // right: conductor colours (P104: the applied-standards list was dropped — not required on an IEC 61355 cover sheet)
    let yr = y;
    svg += section(colB, yr, "Conductor colours (IEC 60757)"); yr += rowH;
    const cr = simideCoverColourRows();
    if (!cr.length) { svg += T(colB, yr, "No colour codes on conductors yet.", { fill: sub }); yr += rowH; }
    cr.forEach(r => { svg += T(colB, yr, r.code, { bold: true }) + T(colB + W * 0.07, yr, r.name) + T(colB + W * 0.18, yr, r.meaning.length > 30 ? r.meaning.slice(0, 29) + "…" : r.meaning, { fill: sub }) + T(colB + W * 0.43, yr, String(r.count), { fill: sub, anchor: "end" }); yr += rowH; });
    return svg + `</g>`;
  });
  // P104: double-click on the cover sheet (outside the title block) -> "Cover sheet properties", like the title block.
  //   Project data is the title block's data (one source: saved through simideSetProjectTitleBlock, shown on every page);
  //   rated data is projectTree.cover (same store as ⚙ Settings › Project › Cover page).
  const PROJ = [["project", "Project", "f"], ["owner", "Owner", "x"], ["doc_no", "Doc. no.", "x"], ["drawn_by", "Drawn by", "f"],
    ["approved", "Approved", "x"], ["revision", "Revision", "f"], ["location", "Location (+)", "x"]];
  window.SIMIDE_COVER_PROJECT_FIELDS = PROJ;
  window.simideCloseCoverProperties = simideBind__("simideCloseCoverProperties", function () { const o = document.getElementById("simideCoverProps"); if (o) o.remove(); });
  window.simideCoverPropertiesOk = simideBind__("simideCoverPropertiesOk", function () {
    const box = document.getElementById("simideCoverProps");
    if (!box) return false;
    const P = (simideGetProjectTitleBlock && simideGetProjectTitleBlock()) || {};
    const next = { project: P.project, drawn_by: P.drawn_by, revision: P.revision, extra: Object.assign({}, P.extra || {}) };
    box.querySelectorAll("[data-cover-proj]").forEach(el => { const k = el.getAttribute("data-cover-proj"), f = PROJ.find(x => x[0] === k); if (f && f[2] === "f") next[k] = el.value.trim(); else next.extra[k] = el.value.trim(); });
    if (typeof simideSetProjectTitleBlock === "function") simideSetProjectTitleBlock(next);
    const d = {}; box.querySelectorAll("[data-cover]").forEach(el => { d[el.getAttribute("data-cover")] = el.value; });
    simideSaveCoverData(d);
    simideCloseCoverProperties();
    if (typeof showToast === "function") showToast("Cover sheet saved (project data is shared with the title block).", "success");
    return true;
  });
  window.simideOpenCoverProperties = simideBind__("simideOpenCoverProperties", function () {
    simideCloseCoverProperties();
    const P = (simideGetProjectTitleBlock && simideGetProjectTitleBlock()) || {}, ex = P.extra || {}, cv = simideCoverData();
    const inp = "padding:3px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px;width:100%";
    const row = (attr, k, label, v, ph, max) => `<tr><td style="padding:3px 8px 3px 0;color:#cbd5e1;white-space:nowrap;width:130px">${H(label)}</td><td><input ${attr}="${k}" value="${H(v || "")}" placeholder="${H(ph || "")}" maxlength="${max || 60}" style="${inp}"></td></tr>`;
    const head = t => `<tr><td colspan="2" style="padding:8px 0 3px;font-weight:600;color:#fbbf24">${H(t)}</td></tr>`;
    const o = document.createElement("div");
    o.id = "simideCoverProps";
    const btn = "padding:3px 8px;border-radius:5px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font:11px monospace;cursor:pointer";
    const on = "padding:3px 8px;border-radius:5px;border:1px solid #f59e0b;background:#78350f;color:#fde68a;font:11px monospace;cursor:pointer";
    o.setAttribute("style", "position:fixed;inset:0;z-index:99995;background:rgba(2,6,23,0.6);display:flex;align-items:center;justify-content:center;font:11px monospace");
    o.innerHTML = `<div style="width:min(520px,94vw);max-height:90vh;display:flex;flex-direction:column;background:#0f172a;border:1px solid #38bdf8;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden">
      <div style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#38bdf8;font:bold 13px monospace">Cover sheet properties</div>
      <div style="overflow:auto;padding:6px 10px"><table style="width:100%;border-collapse:collapse;font-size:12px">${head("Project data (shared with the title block)")}${PROJ.map(([k, l, w]) => row("data-cover-proj", k, l, w === "f" ? P[k] : ex[k], "", 80)).join("")}
      ${head("Rated data")}${FIELDS.map(([k, l, ph]) => row("data-cover", k, l, cv[k], ph, k === "notes" ? 200 : 60)).join("")}</table></div>
      <div style="display:flex;gap:6px;justify-content:flex-end;padding:8px 10px;border-top:1px solid #1e293b"><button type="button" data-cover-cmd="cancel" style="${btn}">Cancel</button><button type="button" data-cover-cmd="ok" style="${on}">OK</button></div></div>`;
    document.body.appendChild(o);
    o.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-cover-cmd]"); if (b) { if (b.getAttribute("data-cover-cmd") === "ok") simideCoverPropertiesOk(); else simideCloseCoverProperties(); } else if (ev.target === o) simideCloseCoverProperties(); });
    o.addEventListener("keydown", ev => { ev.stopPropagation(); if (ev.key === "Escape") { ev.preventDefault(); simideCloseCoverProperties(); } else if (ev.key === "Enter") { ev.preventDefault(); simideCoverPropertiesOk(); } });
    const first = o.querySelector("input"); if (first) first.focus();
    return o;
  });
  if (typeof document !== "undefined") document.addEventListener("dblclick", ev => {
    // bubble phase: a double-click on the title block is taken first by src/03i (capture phase, stops propagation)
    if (!ev.target || !ev.target.closest || !ev.target.closest("#schematicPlane") || simState.canvasViewMode !== "schematic") return;
    const s = currentSchematic, pid = typeof getActiveSchemPageId === "function" ? getActiveSchemPageId(s) : null;
    const pg = ((s && s.schemPages) || []).find(p => p && p.id === pid);
    if (!pg || pg.kind !== "cover" || document.getElementById("simideTbProps")) return;
    ev.preventDefault();
    simideOpenCoverProperties();
  });
  // ⚙ Settings › Project › Cover page
  window.simideRenderCoverSettings = simideBind__("simideRenderCoverSettings", function () {
    const box = document.getElementById("settingsCoverTools");
    if (!box) return;
    const cv = simideCoverData();
    const inp = "padding:3px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px;width:100%";
    box.innerHTML = `<div class="text-[13px] font-semibold text-slate-100">Cover page</div>
      <div class="text-[11px] text-slate-400 -mt-1">Rated data shown on the cover sheet (📋 Reports › Cover sheet). Also editable by double-clicking the cover sheet; project data comes from the title block.</div>
      <table style="width:100%;border-collapse:collapse;font-size:12px">${FIELDS.map(([k, label, ph]) => `<tr><td style="padding:3px 8px 3px 0;color:#cbd5e1;white-space:nowrap;width:170px">${H(label)}</td><td><input data-cover="${k}" value="${H(cv[k] || "")}" placeholder="${H(ph)}" maxlength="${k === "notes" ? 200 : 60}" style="${inp}"></td></tr>`).join("")}</table>`;
    if (!box.dataset.wired) {
      box.dataset.wired = "1";
      box.addEventListener("change", () => { const d = {}; box.querySelectorAll("[data-cover]").forEach(el => { d[el.getAttribute("data-cover")] = el.value; }); simideSaveCoverData(d); });
    }
  });
})();
