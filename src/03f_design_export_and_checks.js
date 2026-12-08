import "./03e_canvas_erc_crossprobe.js";
import { simideEsmPublish } from "./00b_esm_core.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { SIMIDE_ERC_RULES, getIecDesignatorForPart, isMcuBoardPart, showToast, simideBuildDesignNetGraph, simideEnforceIecDeviceTag, simideNotifySchematicChanged, simideSchematicGeometryKey, simideSubAssemblyParentOfPage } from "./03_canvas_svg_and_wiring.js";
import { resolveWokwiElementTag } from "./03b_canvas_part_renderers.js";
import { evaluateCircuitVerification } from "./03e_canvas_erc_crossprobe.js";
import { WOKWI_NATIVE_PIN_INFO } from "./02c_wokwi_pin_catalog_and_layout.js";
import { pushSchematicHistory } from "./06_cad_paper_layout_and_custom_parts.js";
import { conductorColourMessages, reportPageDeviceMessages } from "./modules/design_export.mjs";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideCollectDesign, simideDesignCheckRule, simideExportDesign, simideRenumberDuplicateDeviceTags, simideSaveTextExport;
function simideBind__(name, value) {
  switch (name) {
    case "simideCollectDesign":
      simideCollectDesign = value;
      break;
    case "simideDesignCheckRule":
      simideDesignCheckRule = value;
      break;
    case "simideExportDesign":
      simideExportDesign = value;
      break;
    case "simideRenumberDuplicateDeviceTags":
      simideRenumberDuplicateDeviceTags = value;
      break;
    case "simideSaveTextExport":
      simideSaveTextExport = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 03f: design export (BOM, netlist) + design Check run rules
// ---------------------------------------------------------------------------------------------
// Purpose: build a design netlist from the schematic page (static design topology: opened conductors and
//   switch / relay states are ignored), export it as a BOM (CSV), a KiCad netlist (.net, S-expression
//   version "E") or a structural SPICE netlist (.cir, pin-only subcircuit stubs), and register the design
//   Check run rules (ERC-CON / ERC-PWR / ERC-DRC / ERC-TAG) in SIMIDE_ERC_RULES.
// Layout: the block between @@SIMIDE_DESIGN_EXPORT_BEGIN / _END is pure (no DOM, no globals except the
//   optional board pin catalogue from src/04) and is loaded by tests_js/test_design_export.js in Node.
//   The browser glue after it wires the block to the live schematic, the bridge and the Verify tab.
// Main globals: simideBuildDesignNetlist, simideBuildDesignCheckMessages, simideDesignBomCsv,
//   simideDesignKicadNetlist, simideDesignSpiceNetlist, SIMIDE_SUPPLY_PIN_LIMITS (pure);
//   window.simideCollectDesign, window.simideExportDesign, window.simideRenumberDuplicateDeviceTags,
//   window.simideDesignCheckRule (browser).
// Depends on: src/02 (simState, currentSchematic, getRootMainSchematic, WOKWI_NATIVE_PIN_INFO),
//   src/03 (simideBuildDesignNetGraph, getIecDesignatorForPart, simideSchematicGeometryKey),
//   03b (resolveWokwiElementTag); at runtime src/04 (simideResolveBoardPinSpec, simideMapBoardPinNameToGpio)
//   and src/06 (pushSchematicHistory).

    // @@SIMIDE_DESIGN_EXPORT_BEGIN
    simideEsmPublish("design_export"); // pure core: src/modules/design_export.mjs (P148 CLEAN-4b)
    // @@SIMIDE_DESIGN_EXPORT_END
    simideEsmPublish("nets"); // Package B1 (P181): src/modules/nets.mjs — simideResolveNets, simideSetNetData
    simideEsmPublish("selection"); // SEL-1/2 (P181): src/modules/selection.mjs — *VARIES* fields, Select similar

    // ========================================================================
    // Browser glue: live schematic -> design netlist, exports, Check run rule, Verify tab actions
    // ========================================================================
    (function () {
      if (typeof window === "undefined" || typeof document === "undefined") return;

      function rootSchematic() {
        return (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
      }
      function designatorOf(p, page) {
        try { return (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(p, page || null) : null; } catch (e) { return null; }
      }
      // Connection points of a part: its own pin list plus the native board pin table (full header).
      function pinsOf(part) {
        const names = [];
        const seen = new Set();
        const add = n => { const s = String(n || ""); if (s && !seen.has(s)) { seen.add(s); names.push(s); } };
        (Array.isArray(part.pins) ? part.pins : []).forEach(p => add(p && typeof p === "object" ? p.name : p));
        try {
          const tag = (typeof resolveWokwiElementTag === "function") ? resolveWokwiElementTag(part) : "";
          const info = (WOKWI_NATIVE_PIN_INFO || {})[tag];
          if (Array.isArray(info)) info.forEach(p => add(p && p.name));
        } catch (e) { /* no native table */ }
        return names;
      }
      function isMcu(part) {
        if (typeof isMcuBoardPart === "function") { try { return !!isMcuBoardPart(part); } catch (e) { /* fall through */ } }
        return /arduino|esp32|pico|nucleo|stm32|attiny/i.test(String(part && part.type || ""));
      }
      function baseOpts(schem) {
        const o = { pinsOf, designator: p => designatorOf(p, schem), isMcu };
        const g = (typeof simideBuildDesignNetGraph === "function") ? simideBuildDesignNetGraph(schem) : null;
        if (g && typeof g.getRoot === "function") o.getRoot = k => g.getRoot(String(k));
        if (g && g.aliasDeviceIds) o.aliasDeviceIds = g.aliasDeviceIds;
        o.boardSpec = p => (typeof window.simideResolveBoardPinSpec === "function") ? window.simideResolveBoardPinSpec(String(p.type || "")) : null;
        o.mapPin = (pin, spec) => (typeof window.simideMapBoardPinNameToGpio === "function") ? window.simideMapBoardPinNameToGpio(pin, spec) : null;
        return o;
      }
      function activeNode() {
        const t = simState && simState.projectTree;
        return (t && Array.isArray(t.nodes)) ? (t.nodes.find(n => n.id === t.active_node_id) || null) : null;
      }
      function designTitle() {
        const n = activeNode();
        return (n && (n.name || n.folder)) || "SimIDE design";
      }

      // { root: netlist, pages: [{ netlist, assembly }] } — root page plus every sub-assembly page
      window.simideCollectDesign = simideBind__("simideCollectDesign", function (opts) {
        const o = opts || {};
        const root = o.schematic || rootSchematic();
        if (!root || !Array.isArray(root.parts)) return null;
        const title = o.title || designTitle();
        const rootNl = window.simideBuildDesignNetlist(root, Object.assign(baseOpts(root), { title, page: "/" }));
        const pages = [{ netlist: rootNl, assembly: "" }];
        if (o.includeSubPages !== false) {
          root.parts.forEach(p => {
            const sub = p && p.sub_schematic;
            if (!sub || !Array.isArray(sub.parts) || sub.parts.length === 0) return;
            const tag = String(((designatorOf(p, root) || {}).code) || p.id);
            pages.push({ netlist: window.simideBuildDesignNetlist(sub, Object.assign(baseOpts(sub), { title: `${title} ${tag}`, page: tag })), assembly: tag });
          });
        }
        return { title, root: rootNl, pages };
      });

      function stamp() {
        const d = new Date();
        const pad = n => String(n).padStart(2, "0");
        return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
      }
      function safeName(s) { return String(s || "design").replace(/[^A-Za-z0-9_.-]+/g, "_").replace(/^_+|_+$/g, "") || "design"; }

      // Saves into projects/<node folder>/exports/ through the bridge; without a bridge the browser downloads it.
      async function saveExport(filename, text, mime) {
        const node = activeNode();
        const folder = node ? (node.folder || node.name) : "";
        if (folder && simState && simState.bridgeUrl) {
          try {
            const rel = `projects/${folder}/exports/${filename}`;
            const resp = await fetch(`${simState.bridgeUrl}/sim/save_disk_file`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rel_path: rel, content: text })
            });
            if (resp.ok) return { saved: true, rel };
          } catch (e) { /* fall back to a download */ }
        }
        const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return { saved: false, rel: filename };
      }

      window.simideSaveTextExport = simideBind__("simideSaveTextExport", saveExport); // used by src/03h (project / group / node BOM)
      // kind: "bom" | "kicad" | "spice". opts.save === false returns the text only (QA / preview).
      window.simideExportDesign = simideBind__("simideExportDesign", async function (kind, opts) {
        const o = opts || {};
        const design = simideCollectDesign(o);
        if (!design) { if (typeof showToast === "function") showToast("No schematic to export.", "error"); return null; }
        const date = new Date().toISOString().replace(/\.\d+Z$/, "Z");
        const base = safeName(design.title) + "_" + stamp();
        let text = "", filename = "", mime = "text/plain;charset=utf-8", label = "";
        if (kind === "bom") {
          text = window.simideDesignBomCsv(design.pages);
          filename = `${base}_BOM.csv`; mime = "text/csv;charset=utf-8"; label = "BOM (CSV)";
        } else if (kind === "kicad") {
          text = window.simideDesignKicadNetlist(design.root, { date, source: design.title });
          filename = `${base}.net`; label = "KiCad netlist";
        } else if (kind === "spice") {
          text = window.simideDesignSpiceNetlist(design.root, { date });
          filename = `${base}.cir`; label = "SPICE netlist (structural)";
        } else {
          throw new Error(`Unknown export kind '${kind}'`);
        }
        const result = { kind, filename, text, warnings: design.root.warnings.slice(), components: design.root.components.length, nets: design.root.nets.length };
        if (o.save === false) return result;
        const where = await saveExport(filename, text, mime);
        result.saved = where.saved;
        result.path = where.rel;
        if (typeof showToast === "function") {
          const warn = result.warnings.length ? ` · ${result.warnings.length} warning(s): duplicate device tags renamed` : "";
          showToast(where.saved ? `💾 ${label} saved to ${where.rel} (${result.components} devices, ${result.nets} nets)${warn}` : `💾 ${label} downloaded: ${filename}${warn}`, result.warnings.length ? "warning" : "success");
        }
        return result;
      });

      // Gives every duplicate device tag on the current page the next free number (first device keeps it).
      window.simideRenumberDuplicateDeviceTags = simideBind__("simideRenumberDuplicateDeviceTags", function (schem) {
        const s = schem || currentSchematic;
        if (!s || !Array.isArray(s.parts)) return [];
        const plan = window.simidePlanDeviceTagRenumber(s.parts, p => designatorOf(p, s));
        if (!plan.length) {
          if (typeof showToast === "function") showToast("No duplicate device tags on this page.", "info");
          return plan;
        }
        if (s === currentSchematic && typeof pushSchematicHistory === "function") pushSchematicHistory("Renumber device tags");
        plan.forEach(step => {
          const p = s.parts.find(x => x && x.id === step.partId);
          if (!p) return;
          p.attrs = p.attrs || {};
          p.attrs.deviceTag = step.to;
        });
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("device-tags", { sync: true });
        if (typeof evaluateCircuitVerification === "function") { try { evaluateCircuitVerification(); } catch (e) { /* panel refresh only */ } }
        if (typeof showToast === "function") showToast(`🔢 Renumbered ${plan.length} device tag(s): ` + plan.map(x => `${x.partId} ${x.from}→${x.to}`).join(", "), "success");
        return plan;
      });

      // Check run rule. Cached per page content (geometry key covers parts, attrs and conductors).
      const ruleCache = new WeakMap();
      function simideDesignCheckRule(ctx) {
        const schem = ctx && ctx.schematic;
        if (!schem || !Array.isArray(schem.parts)) return [];
        let key = "";
        try { key = (typeof simideSchematicGeometryKey === "function") ? simideSchematicGeometryKey(schem) : ""; } catch (e) { key = ""; }
        const hit = key ? ruleCache.get(schem) : null;
        if (hit && hit.key === key) return hit.messages;
        const messages = window.simideBuildDesignCheckMessages(schem, baseOpts(schem));
        if (key) ruleCache.set(schem, { key, messages });
        return messages;
      }
      simideDesignCheckRule.ruleId = "simide-design-checks";
      window.simideDesignCheckRule = simideBind__("simideDesignCheckRule", simideDesignCheckRule);
      if (!SIMIDE_ERC_RULES.some(r => r && r.ruleId === simideDesignCheckRule.ruleId)) SIMIDE_ERC_RULES.push(simideDesignCheckRule);

      // IEC sub-assembly rule (IEC-SA1/SA2): enforced IEC 81346 tags + parent <-> sub-assembly interface.
      //  ERC-TAG-002 (warning): a manual Device tag whose letter code is not the IEC 81346-2 class of the device.
      //  ERC-SUB-001 (warning): a parent pin with no terminal of that name inside the sub-assembly, or an inner
      //                         interface terminal (terminal strip) the parent symbol does not expose.
      function simideSubAssemblyIecRule(ctx) {
        const schem = ctx && ctx.schematic;
        if (!schem || !Array.isArray(schem.parts)) return [];
        const out = [];
        schem.parts.forEach(p => {
          if (!p || !p.attrs || !p.attrs.deviceTag || typeof simideEnforceIecDeviceTag !== "function") return;
          const r = simideEnforceIecDeviceTag(p, p.attrs.deviceTag, schem);
          if (!r.ok) out.push({ severity: "warning", code: "ERC-TAG-002", deviceTag: (designatorOf(p, schem) || {}).code || p.id,
            text: `Device tag ${p.attrs.deviceTag} of ${p.id} does not follow IEC 81346-2 for this device type (expected ${r.expected || "letter code + number"}).` });
        });
        const root = rootSchematic();
        const parents = [];
        if (root && schem === root) (root.parts || []).forEach(p => { if (p && p.sub_schematic) parents.push(p); });
        else if (typeof simideSubAssemblyParentOfPage === "function") { const info = simideSubAssemblyParentOfPage(schem); if (info) parents.push(info.parent); }
        const pinNames = p => (Array.isArray(p && p.pins) ? p.pins : []).map(x => String((x && x.name) || x || "").trim()).filter(Boolean);
        parents.forEach(parent => {
          const sub = parent.sub_schematic;
          if (!sub || !Array.isArray(sub.parts)) return;
          const strips = sub.parts.filter(q => q && /terminal/i.test(String(q.type || "")));
          if (!strips.length) return;
          const inner = new Map();
          strips.forEach(q => pinNames(q).forEach(n => inner.set(n.toUpperCase(), n)));
          const outer = new Map(pinNames(parent).map(n => [n.toUpperCase(), n]));
          const missingIn = [...outer.keys()].filter(k => !inner.has(k)).map(k => outer.get(k));
          const missingOut = [...inner.keys()].filter(k => !outer.has(k)).map(k => inner.get(k));
          const tag = (designatorOf(parent, root) || {}).code || parent.id;
          if (missingIn.length) out.push({ severity: "warning", code: "ERC-SUB-001", deviceTag: tag,
            text: `Sub-assembly ${tag}: ${missingIn.length} parent pin(s) have no interface terminal inside (${missingIn.slice(0, 8).join(", ")}${missingIn.length > 8 ? ", …" : ""}).` });
          if (missingOut.length) out.push({ severity: "warning", code: "ERC-SUB-001", deviceTag: tag,
            text: `Sub-assembly ${tag}: ${missingOut.length} interface terminal(s) inside are not pins of the parent symbol (${missingOut.slice(0, 8).join(", ")}${missingOut.length > 8 ? ", …" : ""}).` });
        });
        return out;
      }
      simideSubAssemblyIecRule.ruleId = "simide-subassembly-iec";
      window.simideSubAssemblyIecRule = simideSubAssemblyIecRule;
      if (!SIMIDE_ERC_RULES.some(r => r && r.ruleId === simideSubAssemblyIecRule.ruleId)) SIMIDE_ERC_RULES.push(simideSubAssemblyIecRule);

      // IEC-G1 / IEC-G2 (P181): ERC-PAGE-001 device on a report page; ERC-COL-001/002 IEC 60445 conductor colours.
      function simideIecPageColourRule(ctx) {
        const schem = ctx && ctx.schematic;
        if (!schem) return [];
        return reportPageDeviceMessages(schem).concat(conductorColourMessages(schem));
      }
      simideIecPageColourRule.ruleId = "simide-iec-page-colour";
      if (!SIMIDE_ERC_RULES.some(r => r && r.ruleId === simideIecPageColourRule.ruleId)) SIMIDE_ERC_RULES.push(simideIecPageColourRule);

      // Verify tab buttons (delegated, no inline handlers)
      document.addEventListener("click", ev => {
        const btn = ev.target && ev.target.closest ? ev.target.closest("[data-design-action]") : null;
        if (!btn) return;
        ev.preventDefault();
        const action = btn.getAttribute("data-design-action");
        if (action === "renumber-tags") { simideRenumberDuplicateDeviceTags(); return; }
        if (action === "export-bom" || action === "export-kicad" || action === "export-spice") {
          simideExportDesign(action.slice(7)).catch(err => {
            if (typeof showToast === "function") showToast(`Export failed: ${(err && err.message) || err}`, "error");
          });
        }
      });
    })();
