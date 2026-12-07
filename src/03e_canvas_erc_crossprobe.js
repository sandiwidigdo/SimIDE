import "./03d2_component_popover_sections.js";
import { currentSchematic, getRootMainSchematic, getSubAssemblyMetaForPart, isPartSubAssembly, simState, useEditorStore } from "./02_boards_and_subassembly_presets.js";
import { getPartModeLeft, getPartModeTop, resolveCanonicalPinForPart, resolveWokwiPinFromPinInfo } from "./02c_wokwi_pin_catalog_and_layout.js";
import { SIMIDE_IEC_SYMBOL, createNewSchematicPage, ensureSchematicModePositionsInitialized, getActiveSchemPageId, getEffectivePartLayout, getPartSchemPageId, getSchemPageNumber, getSchematicPages, getVisiblePartsForSchematicMode, setActiveSchemPageId } from "./02d_schematic_pages_and_part_specs.js";
import { WIRE_ROLE_IMPACT } from "./02e_ino_parser_and_wire_roles.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, appendSerialLog, buildSchematicNetGraph, getExpectedConnectionsForPreset, getIecDesignatorForPart, getPinCoordinates, isRoleConnected, showToast, simideA, simideExpectedConnectionsKey, simideH, simideNotifySchematicChanged, simideObjToken, simideSchematicGeometryKey } from "./03_canvas_svg_and_wiring.js";
import { renderSchematicCanvas, simideRenderPartVisual } from "./03b4_part_render_api_and_live_canvas.js";
import { renderSchematicWires, simideConductorStyle, simideInterruptionLeaderLength } from "./03c_canvas_wire_router.js";
import { drawOledScreen, pushTelemetryToLocalDashboard, saveAllNodeJsonFiles, stepFirmwareSimulation, syncDiagramJsonTextFromSchematic, syncFaultCheckboxes, updateHardwareUI } from "./04_json_sync_and_firmware_sim.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideXrefForPin } from "./03g_schematic_pages_eplan.js";
import { simideContactMirrorRects, simideMcuPinIo } from "./03k_iec_annotations.js";
import { handleCanvasMenuAction, renderActiveCadLayout } from "./06_cad_paper_layout_and_custom_parts.js";
import { simideDisplayPageInfo } from "./03h_schematic_tree.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let handleSchemFastPageSelect, simideCenterOnPartDom, simideInterruptionFlagRects, simideIpLabelCtx;
function simideBind__(name, value) {
  switch (name) {
    case "handleSchemFastPageSelect":
      handleSchemFastPageSelect = value;
      break;
    case "simideCenterOnPartDom":
      simideCenterOnPartDom = value;
      break;
    case "simideInterruptionFlagRects":
      simideInterruptionFlagRects = value;
      break;
    case "simideIpLabelCtx":
      simideIpLabelCtx = value;
      break;
  }
  return value;
}
Object.assign(window, { evaluateCircuitVerification, renderNetlistVerificationTable, toggleWireCutState, isSchematicSymbolMode, getSchemWireDisplayMode, getConnSchemDisplayMode, syncWirePopoverSchemModeUi, setSchemWireDisplayMode, toggleSchemWireDisplayMode, buildSchematicTargetCodeMap, simideIpLabelOffset, simideIpLeaderPoints, simideIpPinHasDirectConductor, simideIpLabelLayout, renderSchematicTargetPortFlagsSvg, getCrossProbedNetInfo, runRegisteredErcRules, renderErcRuleMessagesHtml, computeLiveErcSummary, simideUpdateErcMenuButton, simideToolbarErcSummary, syncSynchronizedViewToolbarUi, setCanvasViewMode, toggleCanvasViewMode, toggleRatsnestOverlay, simideErcPinMatches, simideIsConnectionHighlightEnabled, simideSetConnectionHighlightEnabled, simideGetActiveVisualFocus, simideApplyErcFocusToPartsDom, simideClearErcHighlight, simideFocusErcMessage });
Object.defineProperties(window, {
  simideFastSelState: { configurable: true, get: () => simideFastSelState, set: (v) => simideWindowValue("simideFastSelState", v) },
  simideToolbarErcCache: { configurable: true, get: () => simideToolbarErcCache, set: (v) => { simideToolbarErcCache = v; } },
  simideToolbarLiveState: { configurable: true, get: () => simideToolbarLiveState, set: (v) => { simideToolbarLiveState = v; } },
});
// SimIDE Studio v3.0 — Module 03e: Check run (ERC), cross-probe, schematic view / page toolbar
// ---------------------------------------------------------------------------------------------
// Purpose: Check run table (evaluateCircuitVerification, renderNetlistVerificationTable, toggleWireCutState),
//   IEC schematic view mode + conductor display mode, target port flags, cross-probing, pluggable Check run rules
//   (window.SIMIDE_ERC_RULES via runRegisteredErcRules) and computeLiveErcSummary, synchronized view toolbar.
// Main globals: window.computeLiveErcSummary, window.runRegisteredErcRules, window.getCrossProbedNetInfo,
//   window.isSchematicSymbolMode, window.setCanvasViewMode, window.syncSynchronizedViewToolbarUi,
//   window.toggleRatsnestOverlay, evaluateCircuitVerification.
// Depends on: src/02, src/03 core (net graph, expected connections, designators); at runtime 03b/03c (render), 04.
    export function evaluateCircuitVerification() {
      const expectedList = getExpectedConnectionsForPreset();
      const rootSchem = getRootMainSchematic();
      const connList = (rootSchem && Array.isArray(rootSchem.connections)) ? rootSchem.connections : currentSchematic.connections;
      const cutDetails = [];

      // 1. Cek semua jalur wajib dari spesifikasi firmware (.ino) menggunakan graf transitif Union-Find
      const netGraph = buildSchematicNetGraph(rootSchem);
      expectedList.forEach((exp) => {
        const expMeta = exp[4] || {};
        const role = expMeta.role;
        const foundIdx = connList.findIndex(c =>
          (c[4] && c[4].role === role) ||
          (c[0] === exp[0] && c[1] === exp[1]) ||
          (c[0] === exp[1] && c[1] === exp[0])
        );

        const isTransitConnected = netGraph.isConnected(exp[0], exp[1]);

        if (foundIdx === -1) {
          // Jika tidak ada kabel langsung, cek apakah kedua terminal tetap terhubung secara transitif (daisy-chain)
          if (!isTransitConnected) {
            cutDetails.push({
              idx: -1,
              deleted: true,
              expectedConn: JSON.parse(JSON.stringify(exp)),
              from: exp[0],
              to: exp[1],
              label: expMeta.label || `${exp[0]} ⇄ ${exp[1]}`,
              role: role || "",
              impact: WIRE_ROLE_IMPACT[role] || "Signal conductor removed from schematic (open-circuit)."
            });
          }
        } else {
          const c = connList[foundIdx];
          const meta = c[4] || {};
          if (!meta.role && role) meta.role = role;
          if (!meta.label && expMeta.label) meta.label = expMeta.label;
          if (meta.cut && !isTransitConnected) {
            cutDetails.push({
              idx: foundIdx,
              deleted: false,
              from: c[0],
              to: c[1],
              label: meta.label || `${c[0]} ⇄ ${c[1]}`,
              role: meta.role || "",
              impact: WIRE_ROLE_IMPACT[meta.role] || "Signal conductor opened (open-circuit fault)."
            });
          }
        }
      });

      // Also inspect internal Sub-Assembly connections for open-circuit faults!
      const rootSchemForErc = getRootMainSchematic();
      let subTotalNets = 0;
      if (rootSchemForErc && Array.isArray(rootSchemForErc.parts)) {
        rootSchemForErc.parts.forEach(sp => {
          if (isPartSubAssembly(sp) && sp.sub_schematic && Array.isArray(sp.sub_schematic.connections)) {
            const m = getSubAssemblyMetaForPart(sp);
            sp.sub_schematic.connections.forEach((sc, sIdx) => {
              subTotalNets++;
              const smeta = sc[4] || {};
              if (smeta.cut) {
                cutDetails.push({
                  idx: sIdx,
                  subId: sp.id,
                  deleted: false,
                  from: sc[0],
                  to: sc[1],
                  label: `[${m ? m.shortTitle : sp.id}] ${smeta.label || (sc[0] + ' ⇄ ' + sc[1])}`,
                  role: smeta.role || "",
                  impact: `Internal Sub-Assembly open-circuit fault inside ${m ? m.filename : sp.id}.`
                });
              }
            });
          }
        });
      }

      const total = expectedList.length + subTotalNets;
      const cutCount = cutDetails.length;

      const validCount = total - cutCount;
      const ercBadge = document.getElementById("ercSummaryBadge");
      const pill = document.getElementById("netlistHealthPill");
      const diagBox = document.getElementById("circuitDiagnosisBox");
      // Registered Check run rules (window.SIMIDE_ERC_RULES) on the root page, merged into badge + list.
      const ruleMessages = runRegisteredErcRules(rootSchem || currentSchematic, netGraph);
      const ruleErrCount = ruleMessages.filter(m => m.severity === "error").length;
      const ruleWarnCount = ruleMessages.filter(m => m.severity === "warning").length;
      const ruleMsgSuffix = (ruleErrCount ? ` · ${ruleErrCount} ERROR` : "") + (ruleWarnCount ? ` · ${ruleWarnCount} WARNING` : "");
      const ruleMessagesHtml = renderErcRuleMessagesHtml(ruleMessages);
      simState.lastErcRuleMessages = ruleMessages;

      if (cutCount === 0) {
        if (ercBadge) {
          simState.lastErcNetSummary = { validCount, total, cutCount, suffix: ruleMsgSuffix };
          if (typeof simideUpdateErcMenuButton === "function") simideUpdateErcMenuButton();
        }
        if (pill) {
          // UX-2 (P90): same verdict as the menu-bar ERC button (errors/warnings from the registered rules).
          pill.textContent = ruleErrCount ? `${ruleErrCount} ERROR${ruleErrCount === 1 ? "" : "S"}` : (ruleWarnCount ? `${ruleWarnCount} WARNING${ruleWarnCount === 1 ? "" : "S"}` : "ALL NETS VALID");
          pill.className = ruleErrCount
            ? "px-2 py-0.5 rounded text-[10px] mono font-bold bg-rose-500/25 text-rose-300 border border-rose-500/40 shrink-0"
            : (ruleWarnCount ? "px-2 py-0.5 rounded text-[10px] mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0"
              : "px-2 py-0.5 rounded text-[10px] mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0");
        }
        if (diagBox) {
          // UX-3 (P90): generic summary from the active project — never a sample-project text.
          const esc = simideEscapeHtml || String;
          const node = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
          const ino = node ? (node.ino_file || node.companion_ino_file || "") : "";
          const devCount = ((rootSchem || currentSchematic).parts || []).length;
          const state = ruleErrCount ? ["text-rose-300", "[ERROR]"] : (ruleWarnCount ? ["text-amber-300", "[WARN]"] : ["text-emerald-300", "[OK]"]);
          diagBox.className = "bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 text-xs space-y-1";
          diagBox.innerHTML = `
            <div class="font-semibold ${state[0]}">${state[1]} ${validCount}/${total} nets connected${ruleMsgSuffix}</div>
            <p class="text-[11px] text-slate-400">${devCount} devices on the main sheet · firmware: <span class="mono text-slate-200">${ino ? esc(String(ino).split("/").pop()) : "no firmware linked"}</span>.</p>
            ${ruleMessagesHtml}
          `;
        }
      } else {
        if (ercBadge) {
          simState.lastErcNetSummary = { validCount, total, cutCount, suffix: ruleMsgSuffix };
          if (typeof simideUpdateErcMenuButton === "function") simideUpdateErcMenuButton();
        }
        if (pill) {
          pill.textContent = `${cutCount} OPEN CONDUCTOR`;
          pill.className = "px-2 py-0.5 rounded text-[11px] mono font-bold bg-rose-500/25 text-rose-300 border border-rose-500/40 animate-pulse";
        }
        if (diagBox) {
          diagBox.className = "bg-rose-950/30 border border-rose-500/50 rounded-lg p-2.5 text-xs space-y-1.5";
          diagBox.innerHTML = `
            <div class="font-bold text-rose-300">[WARN] Open-Circuit Fault Impact Analysis (${cutCount} Conductors Opened):</div>
            <div class="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              ${cutDetails.map(d => {
                const cutKey = `cut|${d.from}|${d.to}`;
                const isAct = !!(simState.ercHighlight && simState.ercHighlight.key === cutKey);
                return `
                <div class="bg-slate-950/90 border-l-2 border-rose-500 pl-2 py-1 rounded cursor-pointer hover:bg-slate-900${isAct ? ' erc-msg-active' : ''}" data-erc-severity="error" data-erc-code="ERC-OPEN" data-erc-cut-from="${simideA(d.from)}" data-erc-cut-to="${simideA(d.to)}" data-erc-cut-idx="${simideA(d.idx ?? '')}" data-erc-key="${simideA(cutKey)}" title="Click: highlight open-circuit wire &amp; endpoints (click again to clear)">
                  <div class="font-semibold text-white mono text-[11px]">[ERR] ${simideH(d.label)} <span class="text-slate-400">(${simideH(d.from)} ↛ ${simideH(d.to)})</span></div>
                  <div class="text-[10px] text-slate-300 mt-0.5 whitespace-pre-line">${simideH(d.impact)}</div>
                </div>
              `;
              }).join("")}
            </div>
            ${ruleMessagesHtml}
          `;
        }
      }

      // Sinkronkan status error_sensor1 & error_sensor2 secara real-time dengan konektivitas netlist (termasuk saat simulasi di-pause)
      const us1WireOk = isRoleConnected("us1_vcc") && isRoleConnected("us1_gnd") && isRoleConnected("us1_trig") && isRoleConnected("us1_echo");
      const us2WireOk = isRoleConnected("us2_vcc") && isRoleConnected("us2_gnd") && isRoleConnected("us2_trig") && isRoleConnected("us2_echo");
      const m1 = simState.mega1;
      const m2 = simState.mega2;
      if (m1 && m2) {
        const prevE1 = m1.error_sensor1, prevE2 = m1.error_sensor2, prevAct = m1.sensor_active;
        if (us1WireOk && !m1.manual_fault_us1) {
          m1.error_sensor1 = 0;
          m1.us1_fail_streak = 0;
        } else if (!us1WireOk) {
          m1.error_sensor1 = 1;
          m1.us1_fail_streak = Math.max(3, m1.us1_fail_streak || 0);
        }
        if (us2WireOk && !m1.manual_fault_us2) {
          m1.error_sensor2 = 0;
          m1.us2_fail_streak = 0;
        } else if (!us2WireOk) {
          m1.error_sensor2 = 1;
          m1.us2_fail_streak = Math.max(3, m1.us2_fail_streak || 0);
        }
        m1.both_fail = (m1.error_sensor1 && m1.error_sensor2) ? 1 : 0;
        if (m1.both_fail) m1.sensor_active = 0;
        else if (m1.error_sensor1) m1.sensor_active = 2;
        else if (m1.error_sensor2) m1.sensor_active = 1;
        else if (!m1.sensor_active) m1.sensor_active = 1;

        m2.error_sensor1 = (!us1WireOk || m2.manual_fault_us1) ? 1 : 0;
        m2.error_sensor2 = (!us2WireOk || m2.manual_fault_us2) ? 1 : 0;
        m2.both_fail = (m2.error_sensor1 && m2.error_sensor2) ? 1 : 0;
        m2.sensor_active = m2.both_fail ? 0 : (m2.error_sensor1 ? 2 : 1);

        if (typeof syncFaultCheckboxes === "function") syncFaultCheckboxes();
        if (prevE1 !== m1.error_sensor1 || prevE2 !== m1.error_sensor2 || prevAct !== m1.sensor_active) {
          if (typeof updateHardwareUI === "function") updateHardwareUI();
          if (typeof drawOledScreen === "function") drawOledScreen();
          ["us1", "us2"].forEach(uid => {
            const pObj = (currentSchematic?.parts || []).find(p => p.id === uid);
            const pEl = document.querySelector(`#schematicPartsLayer .schem-part[data-part-id="${uid}"] .part-visual-body`);
            if (pObj && pEl) pEl.innerHTML = simideRenderPartVisual(pObj, { view: "canvas" });
          });
        }
      }

      renderNetlistVerificationTable();
    }

    export function renderNetlistVerificationTable() {
      const tbody = document.getElementById("netlistVerificationBody");
      if (!tbody) return;
      const expectedList = getExpectedConnectionsForPreset();
      const rootSchem = getRootMainSchematic();
      const mainConns = (rootSchem && Array.isArray(rootSchem.connections)) ? rootSchem.connections : currentSchematic.connections;
      const rowsHtml = [];

      // If currently inside a Sub-Assembly, display the active Sub-Assembly's internal nets at the top of the Verify table!
      if (simState.activeSubAssemblyId && Array.isArray(currentSchematic.connections)) {
        rowsHtml.push(`
          <tr class="bg-amber-500/15 border-b border-amber-500/30">
            <td colspan="3" class="py-1 px-2 text-[10px] font-bold text-amber-300">
              Active Sub-Assembly Internal Nets (${simideH(simState.activeSubAssemblyId)})
            </td>
          </tr>
        `);
        currentSchematic.connections.forEach((conn, sIdx) => {
          const meta = conn[4] || {};
          const isCut = !!meta.cut;
          const label = meta.label || `${conn[0]} ⇄ ${conn[1]}`;
          rowsHtml.push(`
            <tr class="${isCut ? 'bg-rose-950/30' : 'hover:bg-slate-900/60'}">
              <td class="py-1.5 px-2">
                <div class="font-semibold ${isCut ? 'text-rose-300 line-through' : 'text-amber-200'}">${simideH(label)}</div>
                <div class="text-[10px] text-slate-500">${simideH(conn[0])} ⇄ ${simideH(conn[1])}</div>
              </td>
              <td class="py-1.5 px-2">
                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${isCut ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'}">
                  ${isCut ? 'OPEN-CIRCUIT' : 'CONNECTED'}
                </span>
              </td>
              <td class="py-1.5 px-2 text-right">
                <button type="button" data-wire-toggle="${sIdx}" class="px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer ${isCut ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30'}">
                  ${isCut ? 'Reconnect' : 'Cut Open'}
                </button>
              </td>
            </tr>
          `);
        });
        rowsHtml.push(`
          <tr class="bg-cyan-500/15 border-b border-cyan-500/30">
            <td colspan="3" class="py-1 px-2 text-[10px] font-bold text-cyan-300">
              Main Assembly Nets (diagram.json)
            </td>
          </tr>
        `);
      }

      expectedList.forEach((exp) => {
        const expMeta = exp[4] || {};
        const role = expMeta.role;
        const foundIdx = mainConns.findIndex(c =>
          (c[4] && c[4].role === role) ||
          (c[0] === exp[0] && c[1] === exp[1]) ||
          (c[0] === exp[1] && c[1] === exp[0])
        );

        if (foundIdx === -1) {
          // Kabel sudah dihapus via tombol Delete
          const label = expMeta.label || `${exp[0]} ⇄ ${exp[1]}`;
          rowsHtml.push(`
            <tr class="bg-rose-950/40">
              <td class="py-1.5 px-2">
                <div class="font-semibold text-rose-300 line-through">${simideH(label)}</div>
                <div class="text-[10px] text-rose-400/80">${simideH(exp[0])} ↛ ${simideH(exp[1])} (Deleted)</div>
              </td>
              <td class="py-1.5 px-2">
                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/25 text-rose-200 border border-rose-500/50">
                  DELETED / MISSING
                </span>
              </td>
              <td class="py-1.5 px-2 text-right">
                <button type="button" data-wire-restore-role="${simideA(role)}" class="px-2 py-0.5 rounded text-[10px] font-semibold transition bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40">
                  Restore
                </button>
              </td>
            </tr>
          `);
        } else {
          const conn = mainConns[foundIdx];
          const meta = conn[4] || {};
          const isCut = !!meta.cut;
          const label = meta.label || expMeta.label || `${conn[0]} ⇄ ${conn[1]}`;
          rowsHtml.push(`
            <tr class="${isCut ? 'bg-rose-950/25' : 'hover:bg-slate-900/60'}">
              <td class="py-1.5 px-2">
                <div class="font-semibold ${isCut ? 'text-rose-300 line-through' : 'text-slate-200'}">${simideH(label)}</div>
                <div class="text-[10px] text-slate-500">${simideH(conn[0])} ⇄ ${simideH(conn[1])}</div>
              </td>
              <td class="py-1.5 px-2">
                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${isCut ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'}">
                  ${isCut ? 'OPEN-CIRCUIT' : 'CONNECTED'}
                </span>
              </td>
              <td class="py-1.5 px-2 text-right">
                <button type="button" data-wire-toggle="${foundIdx}" class="px-2 py-0.5 rounded text-[10px] font-semibold transition ${isCut ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30'}">
                  ${isCut ? 'Reconnect' : 'Cut Open'}
                </button>
              </td>
            </tr>
          `);
        }
      });

      tbody.innerHTML = rowsHtml.join("");

      tbody.querySelectorAll("[data-wire-toggle]").forEach(btn => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.getAttribute("data-wire-toggle"), 10);
          toggleWireCutState(idx);
        });
      });

      tbody.querySelectorAll("[data-wire-restore-role]").forEach(btn => {
        btn.addEventListener("click", () => {
          const role = btn.getAttribute("data-wire-restore-role");
          const exp = getExpectedConnectionsForPreset().find(c => c[4] && c[4].role === role);
          if (exp) {
            if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Restore Conductor");
            const targetSchem = getRootMainSchematic() || currentSchematic;
            const copyConn = JSON.parse(JSON.stringify(exp));
            copyConn[4] = copyConn[4] || {};
            copyConn[4].cut = false;
            const existIdx = targetSchem.connections.findIndex(c =>
              (c[4] && c[4].role === role) ||
              (c[0] === copyConn[0] && c[1] === copyConn[1]) ||
              (c[0] === copyConn[1] && c[1] === copyConn[0])
            );
            if (existIdx >= 0) {
              targetSchem.connections[existIdx][4] = targetSchem.connections[existIdx][4] || {};
              targetSchem.connections[existIdx][4].cut = false;
            } else {
              targetSchem.connections.push(copyConn);
            }
            if (role === "uart_rx" || role === "uart_tx") {
              simState.mega1.manual_toren_invalid = false;
              if (isRoleConnected("uart_rx") && isRoleConnected("uart_tx")) {
                const chkTv = document.getElementById("chkTorenValid");
                if (chkTv) chkTv.checked = true;
                simState.mega1.toren_lt5_valid = 1;
                if (simState.mega1.override_state === "FAIL_PASS") {
                  simState.mega1.override_state = "NORMAL";
                  simState.mega1.override_reason = "Data kembali valid";
                }
              }
            }
            appendSerialLog("WIRE_JOIN", `CONDUCTOR RESTORED: ${copyConn[4].label} (${copyConn[0]} ⇄ ${copyConn[1]})`, "text-emerald-300");
            showToast(`Restored conductor: ${copyConn[4].label}`, "success");
            syncDiagramJsonTextFromSchematic();
            const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
            if (actNode && typeof saveAllNodeJsonFiles === "function") {
              saveAllNodeJsonFiles(actNode.id, false);
            }
            renderSchematicCanvas();
            evaluateCircuitVerification();
            stepFirmwareSimulation(0.5);
            pushTelemetryToLocalDashboard();
          }
        });
      });
    }

    export function toggleWireCutState(idx) {
      if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Toggle Conductor");
      const conn = currentSchematic.connections[idx];
      if (!conn) return;
      if (!conn[4]) conn[4] = { label: `${conn[0]} ⇄ ${conn[1]}`, cut: false };
      conn[4].cut = !conn[4].cut;
      const isCut = conn[4].cut;
      const role = conn[4].role || "";
      const label = conn[4].label || `${conn[0]} ⇄ ${conn[1]}`;

      // Jika kabel UART RX (Pin 17) atau TX (Pin 16) dipasang kembali, otomatis pulihkan chkTorenValid = true
      // (sama seperti perilaku tombol Pasang Semua Kabel) agar tidak tertahan false di browser!
      if (!isCut && (role === "uart_rx" || role === "uart_tx")) {
        simState.mega1.manual_toren_invalid = false;
        if (isRoleConnected("uart_rx") && isRoleConnected("uart_tx")) {
          const chkTv = document.getElementById("chkTorenValid");
          if (chkTv) chkTv.checked = true;
          simState.mega1.toren_lt5_valid = 1;
          if (simState.mega1.override_state === "FAIL_PASS") {
            simState.mega1.override_state = "NORMAL";
            simState.mega1.override_reason = "Data kembali valid";
          }
        }
      }

      appendSerialLog(
        isCut ? "WIRE_CUT" : "WIRE_JOIN",
        `${isCut ? "Cut CONDUCTOR OPENED" : "CONDUCTOR RESTORED"}: ${label} (${conn[0]} ⇄ ${conn[1]})`,
        isCut ? "text-rose-400" : "text-emerald-300"
      );
      showToast(
        isCut ? `Cut Opened conductor: ${label}` : `Restored conductor: ${label}`,
        isCut ? "warn" : "success"
      );

      syncDiagramJsonTextFromSchematic();
      evaluateCircuitVerification();
      stepFirmwareSimulation(0.5);
      renderSchematicCanvas();
      pushTelemetryToLocalDashboard();
    }

    // ========================================================================
    // SYNCHRONIZED IEC 60617 / EPLAN SCHEMATIC SYMBOL VIEW, CROSS-PROBING,
    // FRITZING-STYLE RATSNEST AIR-WIRES & LIVE ERC ENGINE
    // ========================================================================
    export function isSchematicSymbolMode() {
      return (simState && simState.canvasViewMode === "schematic");
    }
    window.isSchematicSymbolMode = isSchematicSymbolMode;

    export function getSchemWireDisplayMode() {
      return (simState && simState.schemWireDisplayMode) ? simState.schemWireDisplayMode : "both";
    }
    window.getSchemWireDisplayMode = getSchemWireDisplayMode;

    export function getConnSchemDisplayMode(conn) {
      if (conn && conn[4] && (conn[4].schemDisplay === "ports" || conn[4].schemDisplay === "both")) {
        return conn[4].schemDisplay;
      }
      return getSchemWireDisplayMode();
    }
    window.getConnSchemDisplayMode = getConnSchemDisplayMode;

    export function syncWirePopoverSchemModeUi(conn) {
      if (typeof document === "undefined") return;
      const c = conn || (simState.selectedWireIdx !== null && simState.selectedWireIdx !== undefined ? currentSchematic?.connections?.[simState.selectedWireIdx] : null);
      const mode = getConnSchemDisplayMode(c);
      const badge = document.getElementById("popWireSchemModeBadge");
      const btnDirect = document.getElementById("btnWireModeDirect");
      const btnInter = document.getElementById("btnWireModeInterruption");
      if (badge) {
        badge.textContent = mode === "ports" ? "Interruption Point (-DT:Pin)" : "Direct Wire (Continuous)";
        badge.className = mode === "ports"
          ? "text-[9.5px] mono px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 font-bold"
          : "text-[9.5px] mono px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 border border-indigo-400/50 font-bold";
      }
      if (btnDirect && btnInter) {
        btnDirect.className = mode === "both"
          ? "px-2 py-1.5 rounded-lg font-bold text-[10px] mono cursor-pointer transition text-center bg-indigo-500 text-white border border-indigo-300 shadow-sm"
          : "px-2 py-1.5 rounded-lg font-semibold text-[10px] mono cursor-pointer transition text-center bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700";
        btnInter.className = mode === "ports"
          ? "px-2 py-1.5 rounded-lg font-bold text-[10px] mono cursor-pointer transition text-center bg-cyan-500 text-slate-950 border border-cyan-300 shadow-sm"
          : "px-2 py-1.5 rounded-lg font-semibold text-[10px] mono cursor-pointer transition text-center bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700";
      }
    }
    window.syncWirePopoverSchemModeUi = syncWirePopoverSchemModeUi;

    window.setSelectedWireSchemDisplay = function(mode = "both") {
      if (simState.selectedWireIdx === null || simState.selectedWireIdx === undefined) return;
      const conn = currentSchematic?.connections?.[simState.selectedWireIdx];
      if (!conn) return;
      const next = (mode === "ports") ? "ports" : "both";
      if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Change Wire ECAD Representation");
      if (!conn[4] || typeof conn[4] !== "object") conn[4] = {};
      conn[4].schemDisplay = next;
      syncDiagramJsonTextFromSchematic();
      const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
      if (actNode && typeof saveAllNodeJsonFiles === "function") {
        saveAllNodeJsonFiles(actNode.id, false);
      }
      syncWirePopoverSchemModeUi(conn);
      simideNotifySchematicChanged("conductor-display", { canvas: "wires", sync: true });
      if (typeof showToast === "function") {
        showToast(
          next === "ports"
            ? `🏷️ Kabel [${conn[0]} ⇄ ${conn[1]}] diubah ke Interruption Point (Source/Dest Arrow -DT:Pin)`
            : `📏 Connection [${conn[0]} ⇄ ${conn[1]}] set to Direct Wire (continuous line, no -DT:Pin label)`,
          "info"
        );
      }
      return next;
    };

    window.applyWireSchemDisplayToSameNet = function() {
      if (simState.selectedWireIdx === null || simState.selectedWireIdx === undefined) return;
      const conn = currentSchematic?.connections?.[simState.selectedWireIdx];
      if (!conn) return;
      const targetMode = getConnSchemDisplayMode(conn);
      const netGraph = buildSchematicNetGraph(currentSchematic);
      const seedPin = conn[0];
      let count = 0;
      (currentSchematic.connections || []).forEach(c => {
        if (netGraph.isConnected(seedPin, c[0]) || netGraph.isConnected(seedPin, c[1])) {
          if (!c[4] || typeof c[4] !== "object") c[4] = {};
          c[4].schemDisplay = targetMode;
          count++;
        }
      });
      syncDiagramJsonTextFromSchematic();
      simideNotifySchematicChanged("conductor-display-net", { canvas: "wires", sync: true });
      if (typeof showToast === "function") {
        showToast(`'${targetMode === "ports" ? "Interruption Point" : "Direct Wire"}' applied to ${count} connection segment(s) on the same net.`, "info");
      }
    };

    export function setSchemWireDisplayMode(mode = "both") {
      const next = (mode === "ports") ? "ports" : "both";
      simState.schemWireDisplayMode = next;
      if (currentSchematic && Array.isArray(currentSchematic.connections)) {
        currentSchematic.connections.forEach(c => {
          if (c && c[4] && typeof c[4] === "object") {
            delete c[4].schemDisplay;
          }
        });
      }
      renderSchematicWires();
      syncSynchronizedViewToolbarUi();
      return next;
    }
    window.setSchemWireDisplayMode = setSchemWireDisplayMode;

    export function toggleSchemWireDisplayMode() {
      return setSchemWireDisplayMode(getSchemWireDisplayMode() === "ports" ? "both" : "ports");
    }
    window.toggleSchemWireDisplayMode = toggleSchemWireDisplayMode;

    export function buildSchematicTargetCodeMap(schemObj = null) {
      const schem = schemObj || currentSchematic;
      const map = {}; // key: "partId:pinName" -> Array of { targetPartId, targetPin, targetDesignator, code, color, isCut, role }
      if (!schem || !Array.isArray(schem.connections)) return map;
      const partsMap = {};
      (schem.parts || []).forEach(p => { partsMap[p.id] = p; });

      function resolveCanonicalPinName(part, rawPin) {
        if (!part) return rawPin;
        const eff = getEffectivePartLayout(part);
        const pins = eff.pins || [];
        let found = pins.find(x => x.name === rawPin);
        if (!found && typeof resolveWokwiPinFromPinInfo === "function") {
          found = resolveWokwiPinFromPinInfo(part, rawPin, pins);
        }
        return found ? found.name : rawPin;
      }

      schem.connections.forEach((conn, idx) => {
        const [fromRef, toRef, color, , metaObj] = conn;
        const meta = metaObj || {};
        const [fId, rawFPin] = String(fromRef || "").split(":");
        const [tId, rawTPin] = String(toRef || "").split(":");
        const pA = partsMap[fId];
        const pB = partsMap[tId];
        if (!pA || !pB) return;
        const fPin = resolveCanonicalPinName(pA, rawFPin);
        const tPin = resolveCanonicalPinName(pB, rawTPin);
        const dA = getIecDesignatorForPart(pA);
        const dB = getIecDesignatorForPart(pB);
        const isCut = !!meta.cut;
        const cCol = isCut ? "#f43f5e" : (color || "#22d3ee");

        const pageA = (typeof getPartSchemPageId === "function") ? getPartSchemPageId(pA, schem) : "page_1";
        const pageB = (typeof getPartSchemPageId === "function") ? getPartSchemPageId(pB, schem) : "page_1";
        const pageNumA = (typeof getSchemPageNumber === "function") ? getSchemPageNumber(pageA, schem) : 1;
        const pageNumB = (typeof getSchemPageNumber === "function") ? getSchemPageNumber(pageB, schem) : 1;
        const isCrossPage = (pageA !== pageB);
        // EPLAN cross-reference of the other end: "/page.column" (src/03g); legacy "P.n" when 03g is absent
        const xrefText = (part, pin, pageNum) => {
          if (typeof simideXrefForPin === "function") { try { return simideXrefForPin(schem, part, pin).text; } catch (e) { /* fall back */ } }
          return `/ P.${pageNum}`;
        };
        const xrefB = isCrossPage ? xrefText(pB, tPin, pageNumB) : "";
        const xrefA = isCrossPage ? xrefText(pA, fPin, pageNumA) : "";

        const keyA = `${fId}:${fPin}`;
        const keyB = `${tId}:${tPin}`;
        if (!map[keyA]) map[keyA] = [];
        if (!map[keyB]) map[keyB] = [];

        map[keyA].push({
          wireIdx: idx,
          targetPartId: tId,
          targetPin: tPin,
          targetDesignator: dB.code,
          baseCode: `${dB.code}:${tPin}`,
          // BENCH-9 (P101): a conductor that leads to an MCU pin shows its I/O kind from the firmware ("-U1:22 DI /3.4")
          code: (() => { const io = (typeof simideMcuPinIo === "function") ? simideMcuPinIo(pB, tPin) : null; const base = `${dB.code}:${tPin}${io ? " " + io.kind : ""}`; return isCrossPage ? `${base} ${xrefB}` : base; })(),
          xref: xrefB,
          isCrossPage,
          targetPageId: pageB,
          targetPageNum: pageNumB,
          color: cCol,
          isCut,
          role: meta.role || ""
        });
        map[keyB].push({
          wireIdx: idx,
          targetPartId: fId,
          targetPin: fPin,
          targetDesignator: dA.code,
          baseCode: `${dA.code}:${fPin}`,
          code: (() => { const io = (typeof simideMcuPinIo === "function") ? simideMcuPinIo(pA, fPin) : null; const base = `${dA.code}:${fPin}${io ? " " + io.kind : ""}`; return isCrossPage ? `${base} ${xrefA}` : base; })(),
          xref: xrefA,
          isCrossPage,
          targetPageId: pageA,
          targetPageNum: pageNumA,
          color: cCol,
          isCut,
          role: meta.role || ""
        });
      });
      return map;
    }
    window.buildSchematicTargetCodeMap = buildSchematicTargetCodeMap;

    // Request 65: an interruption-point label can be dragged anywhere (IEC 61082-1: the interruption point is the
    // END of the conductor; the conductor between the pin and the label may be routed freely, as in EPLAN). The label
    // position is stored on the device, relative to its pin: part.attrs["ip:<pin>"] = "dx,dy" (plane units), so it
    // moves with the device, persists in diagram.json and sub-assembly files, and works on every page.
    export function simideIpLabelOffset(part, pinName) {
      const v = part && part.attrs && part.attrs["ip:" + pinName];
      if (!v) return null;
      const m = String(v).match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
      return m ? { dx: Number(m[1]), dy: Number(m[2]) } : null;
    }
    window.simideIpLabelOffset = simideIpLabelOffset;
    // Conductor from the pin to a moved label: perpendicular stub, then orthogonal to the label tip.
    export function simideIpLeaderPoints(pt, side, A, stub) {
      const s = { x: pt.x, y: pt.y };
      if (side === "left") s.x -= stub; else if (side === "right") s.x += stub; else if (side === "top") s.y -= stub; else s.y += stub;
      const pts = [pt, s, { x: s.x, y: A.y }, A];
      return pts.filter((q, i) => i === 0 || Math.abs(q.x - pts[i - 1].x) > 0.01 || Math.abs(q.y - pts[i - 1].y) > 0.01);
    }
    window.simideIpLeaderPoints = simideIpLeaderPoints;
    // Request 67: label rotation. IEC 61082-1 / ISO 3098: text is read from the bottom or from the right of the
    // sheet, so a label is either horizontal or vertical (read bottom -> top); "Rotate" toggles between the two.
    // part.attrs["ipr:<pin>"] = "90" turns the label 90° from its normal orientation.
    // Request 78: a pin that has an interruption point AND a drawn conductor on the same page — the label must not sit on
    // the conductor (IEC 61082-1: text is not crossed by lines). It becomes a branch: T-junction (dot) one step from the pin,
    // up one grid step, then the label beside the conductor (as EPLAN).
    export function simideIpPinHasDirectConductor(part, pinName) {
      const s = (typeof currentSchematic !== "undefined") ? currentSchematic : null;
      if (!s || !Array.isArray(s.connections) || !part) return false;
      const key = `${part.id}:${pinName}`;
      const myPage = (typeof getPartSchemPageId === "function") ? getPartSchemPageId(part, s) : null;
      return s.connections.some(c => {
        if (!Array.isArray(c) || (c[0] !== key && c[1] !== key)) return false;
        if (typeof getConnSchemDisplayMode === "function" && getConnSchemDisplayMode(c) === "ports") return false;
        const other = String(c[0] === key ? c[1] : c[0]); const oid = other.slice(0, other.lastIndexOf(":"));
        const op = (s.parts || []).find(q => q && String(q.id) === oid);
        return !!op && (!myPage || typeof getPartSchemPageId !== "function" || getPartSchemPageId(op, s) === myPage);
      });
    }
    window.simideIpPinHasDirectConductor = simideIpPinHasDirectConductor;
    export function simideIpLabelLayout(part, pin, pt, leadL) {
      const mv = simideIpLabelOffset(part, pin.name);
      const rot = !!(part && part.attrs && String(part.attrs["ipr:" + pin.name] || "") === "90");
      let A, dir, pts = null;
      if (!mv && simideIpPinHasDirectConductor(part, pin.name)) {
        const G = ((SIMIDE_IEC_SYMBOL || {}).grid) || 32;
        const side = pin.side || "right";
        const st = { x: pt.x + (side === "left" ? -16 : side === "right" ? 16 : 0), y: pt.y + (side === "top" ? -16 : side === "bottom" ? 16 : 0) };
        if (side === "left" || side === "right") { A = { x: st.x + (side === "left" ? -16 : 16), y: pt.y - G }; dir = rot ? "top" : side; pts = [pt, st, { x: st.x, y: A.y }, A]; }
        else { A = { x: pt.x + G, y: st.y + (side === "top" ? -16 : 16) }; dir = rot ? (side === "top" ? "top" : "bottom") : "right"; pts = [pt, st, { x: st.x, y: A.y }, A]; }
        return { A, dir, pts, moved: true, rotated: rot, branch: st };
      }
      if (!mv) {
        dir = pin.side || "right";
        A = { x: pt.x + (dir === "left" ? -leadL : dir === "right" ? leadL : 0), y: pt.y + (dir === "top" ? -leadL : dir === "bottom" ? leadL : 0) };
        if (rot) dir = (dir === "left" || dir === "right") ? "top" : "right";
      } else {
        A = { x: pt.x + mv.dx, y: pt.y + mv.dy };
        dir = rot ? (mv.dy > 0 ? "bottom" : "top") : (mv.dx < 0 ? "left" : "right");
        if (rot) {
          const st = { x: pt.x, y: pt.y };
          if (pin.side === "left") st.x -= 16; else if (pin.side === "right") st.x += 16; else if (pin.side === "top") st.y -= 16; else st.y += 16;
          pts = [pt, st, { x: A.x, y: st.y }, A].filter((q, i, arr) => i === 0 || Math.abs(q.x - arr[i - 1].x) > 0.01 || Math.abs(q.y - arr[i - 1].y) > 0.01);
        } else pts = simideIpLeaderPoints(pt, pin.side, A, 16);
      }
      // P78: a moved label of a pin that also has a drawn conductor branches off it — junction dot at the stub
      const branch = (mv && pts && pts.length > 2 && simideIpPinHasDirectConductor(part, pin.name)) ? pts[1] : null;
      return { A, dir, pts, moved: !!mv, rotated: rot, branch };
    }
    window.simideIpLabelLayout = simideIpLabelLayout;

    // Request 54: plane rectangles of every interruption-point flag (leader + label) on the active page — the router
    // treats them as obstacles so conductors never run underneath a label (same geometry as the renderer below).
    window.simideInterruptionFlagRects = simideBind__("simideInterruptionFlagRects", function (schemObj = null) {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.parts) || typeof buildSchematicTargetCodeMap !== "function") return [];
      const targetMap = buildSchematicTargetCodeMap(schem);
      const fsF = (SIMIDE_IEC_SYMBOL || {}).textPin || 6.1;
      let kF = 1;
      try { const f = window.simidePageFrameOf && window.simidePageFrameOf(schem); kF = (f && f.scale > 0) ? f.scale : 1; } catch (e) { kF = 1; }
      const out = [];
      const leadL = (typeof simideInterruptionLeaderLength === "function") ? simideInterruptionLeaderLength() : 16;
      const visibleParts = (typeof getVisiblePartsForSchematicMode === "function") ? getVisiblePartsForSchematicMode(schem, "schematic") : (schem.parts || []);
      visibleParts.forEach(part => {
        (getEffectivePartLayout(part).pins || []).forEach(pin => {
          const all = targetMap[`${part.id}:${pin.name}`];
          if (!all || !all.length) return;
          const targets = all.filter(t => t.isCrossPage || getConnSchemDisplayMode(schem.connections?.[t.wireIdx]) === "ports");
          if (!targets.length) return;
          const codes = targets.map(t => t.code);
          const code = codes.length <= 2 ? codes.join(",") : `${codes[0]}+${codes.length - 1}`;
          const tagW = Math.max(44 * kF, (code.length * fsF * 0.62 + fsF * 1.6) * kF), tagH = fsF * 1.6 * kF;
          const pt = getPinCoordinates(part, pin.name);
          const lay = simideIpLabelLayout(part, pin, pt, leadL), A = lay.A;
          let r = lay.dir === "left" ? { x1: A.x - tagW, x2: A.x, y1: A.y - tagH / 2, y2: A.y + tagH / 2 }
            : lay.dir === "right" ? { x1: A.x, x2: A.x + tagW, y1: A.y - tagH / 2, y2: A.y + tagH / 2 }
            : lay.dir === "top" ? { x1: A.x - tagH / 2, x2: A.x + tagH / 2, y1: A.y - tagW, y2: A.y }
            : { x1: A.x - tagH / 2, x2: A.x + tagH / 2, y1: A.y, y2: A.y + tagW };
          if (!lay.moved) r = { x1: Math.min(r.x1, pt.x, A.x), x2: Math.max(r.x2, pt.x, A.x), y1: Math.min(r.y1, pt.y, A.y), y2: Math.max(r.y2, pt.y, A.y) }; // label + its leader
          out.push(Object.assign(r, { id: `flag:${part.id}:${pin.name}`, flag: true, partId: part.id, pin: pin.name }));
        });
      });
      // Request 68: contact mirrors under relays / contactors are obstacles too (src/03k), after the labels
      try { if (typeof simideContactMirrorRects === "function") simideContactMirrorRects(schem).forEach(r => out.push(r)); } catch (e) { /* no mirrors */ }
      return out;
    });

    export function renderSchematicTargetPortFlagsSvg(schemObj = null, plotStyle = "blueprint") {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) return "";
      const targetMap = buildSchematicTargetCodeMap(schem);
      const crossProbe = getCrossProbedNetInfo(schem);
      let flagsSvg = "";
      const leadL = (typeof simideInterruptionLeaderLength === "function") ? simideInterruptionLeaderLength() : 16;
      const ipShape = (() => { try { return simideConductorStyle().ipShape || "flag"; } catch (e) { return "flag"; } })();

      const visibleParts = (typeof getVisiblePartsForSchematicMode === "function")
        ? getVisiblePartsForSchematicMode(schem, "schematic")
        : (schem.parts || []);
      visibleParts.forEach(part => {
        const eff = getEffectivePartLayout(part);
        const pins = eff.pins || [];
        pins.forEach(pin => {
          const pinKey = `${part.id}:${pin.name}`;
          const allTargets = targetMap[pinKey];
          if (!allTargets || allTargets.length === 0) return;
          // IEC 61082-1 Rule: Display Interruption Point (-DT:Pin) cross-reference arrows on Cross-Page connections (t.isCrossPage) OR interrupted connections ("ports")!
          const targets = allTargets.filter(t => {
            if (t.isCrossPage) return true;
            const cObj = schem.connections?.[t.wireIdx];
            return getConnSchemDisplayMode(cObj) === "ports";
          });
          if (targets.length === 0) return;

          const pt = getPinCoordinates(part, pin.name);
          const codes = targets.map(t => t.code);
          const primaryCode = codes.length <= 2 ? codes.join(",") : `${codes[0]}+${codes.length - 1}`;
          const anyCut = targets.some(t => t.isCut);
          const isProbed = crossProbe.active && (crossProbe.pinKeys.has(pinKey) || targets.some(t => crossProbe.wireIndices.has(t.wireIdx)));
          const baseColor = anyCut ? "#f43f5e" : (isProbed ? "#22d3ee" : (targets[0].color || "#38bdf8"));
          const bgFill = (plotStyle === "white" || plotStyle === "monochrome") ? "#f8fafc" : (anyCut ? "#450a0a" : (isProbed ? "#083344" : "#09152b"));
          const txtFill = (plotStyle === "white" || plotStyle === "monochrome") ? "#0f172a" : (anyCut ? "#fecdd3" : (isProbed ? "#67e8f9" : "#fde68a"));

          const fsF = (SIMIDE_IEC_SYMBOL || {}).textPin || 6.1; // 2.5 mm interruption-point text (Request 49)
          // the text is scaled by the page frame scale later (annotative text); the flag box follows the same scale
          const kF = (() => { try { const f = window.simidePageFrameOf && window.simidePageFrameOf(schemObj || currentSchematic); return (f && f.scale > 0) ? f.scale : 1; } catch (e) { return 1; } })();
          const tagW = Math.max(44 * kF, (primaryCode.length * fsF * 0.62 + fsF * 1.6) * kF);
          const tagH = fsF * 1.6 * kF;
          let gx = pt.x, gy = pt.y;
          let gTransform = "";
          let polyPts = "";
          let tx = 0, ty = (fsF * 0.35 * kF).toFixed(1);
          let leaderX2 = pt.x, leaderY2 = pt.y;

          // label geometry (Request 54/65/67): anchor A at the end of the conductor, direction of the label
          const lay = simideIpLabelLayout(part, pin, pt, leadL), A = lay.A;
          const leaderPts = lay.pts;
          const branchDot = lay.branch ? `<circle data-ip-branch="1" cx="${lay.branch.x.toFixed(1)}" cy="${lay.branch.y.toFixed(1)}" r="2.6" fill="${(plotStyle === "monochrome" || plotStyle === "white") ? "#0f172a" : (targets[0].color || "#38bdf8")}" stroke="none"/>` : "";
          leaderX2 = A.x; leaderY2 = A.y; gx = A.x; gy = A.y;
          if (lay.dir === "left") {
            gx = A.x - tagW;
            gTransform = `translate(${gx.toFixed(1)}, ${gy.toFixed(1)})`;
            polyPts = `0,${-tagH/2} ${tagW - tagH/2},${-tagH/2} ${tagW},0 ${tagW - tagH/2},${tagH/2} 0,${tagH/2}`;
            tx = (tagW - 2.5) / 2;
          } else if (lay.dir === "right") {
            gTransform = `translate(${gx.toFixed(1)}, ${gy.toFixed(1)})`;
            polyPts = `0,0 4.5,${-tagH/2} ${tagW},${-tagH/2} ${tagW},${tagH/2} 4.5,${tagH/2}`;
            tx = (tagW + 2.5) / 2;
          } else if (lay.dir === "top") {
            // vertical, read from the right (bottom -> top), extends upward from the conductor end
            gTransform = `translate(${gx.toFixed(1)}, ${gy.toFixed(1)}) rotate(-90)`;
            polyPts = `0,0 4.5,${-tagH/2} ${tagW},${-tagH/2} ${tagW},${tagH/2} 4.5,${tagH/2}`;
            tx = (tagW + 2.5) / 2;
          } else {
            // vertical, read from the right, extends downward from the conductor end
            gTransform = `translate(${gx.toFixed(1)}, ${gy.toFixed(1)}) rotate(-90)`;
            polyPts = `${-tagW},${-tagH/2} -4.5,${-tagH/2} 0,0 -4.5,${tagH/2} ${-tagW},${tagH/2}`;
            tx = -(tagW + 2.5) / 2;
          }
          const sideEff = lay.dir;
          // arrow head of the unframed "arrow" style: at the conductor end, pointing away from the device (outward)
          const ah = tagH * 0.32, al = tagH * 0.55;
          // Request 67: the arrow shows where the CONDUCTOR continues, so it stays in line with the last conductor
          // segment (IEC 61082-1, as EPLAN) — it does not turn with a rotated label. Drawn in page coordinates at A.
          const prevPt = (leaderPts && leaderPts.length > 1) ? leaderPts[leaderPts.length - 2] : pt;
          let ux = A.x - prevPt.x, uy = A.y - prevPt.y; const un = Math.hypot(ux, uy) || 1; ux /= un; uy /= un;
          if (!Math.hypot(A.x - prevPt.x, A.y - prevPt.y)) { ux = sideEff === "left" ? -1 : sideEff === "right" ? 1 : 0; uy = sideEff === "top" ? -1 : sideEff === "bottom" ? 1 : 0; }
          const arrowPts = `${(A.x - uy * ah).toFixed(1)},${(A.y + ux * ah).toFixed(1)} ${(A.x + ux * al).toFixed(1)},${(A.y + uy * al).toFixed(1)} ${(A.x + uy * ah).toFixed(1)},${(A.y - ux * ah).toFixed(1)}`;
          // the label runs along the conductor -> move its text past the arrow head; across it -> no shift needed
          const along = (sideEff === "left" && ux < -0.5) || (sideEff === "right" && ux > 0.5) || (sideEff === "top" && uy < -0.5) || (sideEff === "bottom" && uy > 0.5);
          if (ipShape === "arrow" && along) tx += (sideEff === "left" || sideEff === "bottom") ? -al * 0.6 : al * 0.6; // text clear of the arrow head
          const primaryWireIdx = targets[0].wireIdx;
          // counterpart of the interruption point (double-click jumps there, src/03g)
          const xrefAttrs = `data-xref-part="${simideA(targets[0].targetPartId)}" data-xref-pin="${simideA(targets[0].targetPin)}" data-xref-page="${simideA(targets[0].targetPageId || "")}"`;
          const isLightFlag = (plotStyle === "white" || plotStyle === "monochrome");
          const flagStrokeCol = (plotStyle === "monochrome") ? "#0f172a" : baseColor;
          const flagTxtCol = isLightFlag ? "#0f172a" : txtFill;
          flagsSvg += `
            <g class="iec-target-port-flag select-none" data-port-pin="${simideA(pinKey)}" data-port-wire-idx="${primaryWireIdx}" data-target-code="${simideA(primaryCode)}" data-ip-part="${simideA(part.id)}" data-ip-pin="${simideA(pin.name)}" ${xrefAttrs} onclick="event.stopPropagation(); if (typeof window.openWirePopover === 'function') window.openWirePopover(${primaryWireIdx}, event);" style="pointer-events:all; cursor:pointer;">
              ${branchDot}
              ${leaderPts ? `<polyline data-ip-moved="1" points="${leaderPts.map(q => q.x.toFixed(1) + "," + q.y.toFixed(1)).join(" ")}" fill="none" stroke="${flagStrokeCol}" stroke-width="1.35" stroke-linejoin="round"/>`
                : `<line x1="${pt.x}" y1="${pt.y}" x2="${leaderX2}" y2="${leaderY2}" stroke="${flagStrokeCol}" stroke-width="1.35"/>`}
              ${ipShape === "arrow" ? `<polygon data-ip-arrow="1" points="${arrowPts}" fill="${flagStrokeCol}" stroke="none"/>` : ""}
              <g transform="${gTransform}">
                ${ipShape === "flag" ? `<polygon points="${polyPts}" fill="${bgFill}" stroke="${flagStrokeCol}" stroke-width="${isProbed ? '1.45' : '1.0'}"/>`
                  : `<polygon points="${polyPts}" fill="transparent" stroke="none"/>`}
                <text x="${tx.toFixed(1)}" y="${ty}" text-anchor="middle" fill="${flagTxtCol}" font-family="monospace" font-weight="bold" font-size="${fsF}">${simideH(primaryCode)}</text>
              </g>
            </g>
          `;
        });
      });
      return flagsSvg;
    }
    window.renderSchematicTargetPortFlagsSvg = renderSchematicTargetPortFlagsSvg;

    // Request 65: drag an interruption-point label like a device (threshold 4 px, snapped to the 4 mm grid
    // vertically and 1 mm horizontally). Dropping it back next to its pin (< 12 units) restores the default place.
    (function () {
      if (typeof document === "undefined") return;
      let drag = null, suppressClick = false, raf = 0;
      const planeOf = e => {
        const vp = document.getElementById("schematicViewport");
        const r = vp ? vp.getBoundingClientRect() : { left: 0, top: 0 };
        const z = simState.zoom || 1;
        return { x: ((vp ? vp.scrollLeft : 0) + (e.clientX - r.left)) / z, y: ((vp ? vp.scrollTop : 0) + (e.clientY - r.top)) / z };
      };
      document.addEventListener("pointerdown", e => {
        if (e.button !== 0) return;
        const g = e.target && e.target.closest ? e.target.closest(".iec-target-port-flag[data-ip-part]") : null;
        if (!g || typeof isSchematicSymbolMode !== "function" || !isSchematicSymbolMode()) return;
        const part = (currentSchematic.parts || []).find(p => p && String(p.id) === g.getAttribute("data-ip-part"));
        if (!part) return;
        const pin = g.getAttribute("data-ip-pin");
        drag = { part, pin, start: planeOf(e), cx: e.clientX, cy: e.clientY, moved: false, pt: getPinCoordinates(part, pin), orig: simideIpLabelOffset(part, pin) };
        e.stopPropagation(); // the canvas must not pan / box-select while a label is dragged
      }, true);
      document.addEventListener("mousedown", e => {
        if (e.button === 0 && e.target && e.target.closest && e.target.closest(".iec-target-port-flag[data-ip-part]") && typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode()) e.stopPropagation();
      }, true);
      document.addEventListener("pointermove", e => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 4) return;
        if (!drag.moved) { drag.moved = true; if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Move interruption point"); }
        const p = planeOf(e), G = ((SIMIDE_IEC_SYMBOL || {}).grid) || 32;
        // the label keeps the point where it was grabbed: start from its current tip and add the pointer movement
        const L0 = (typeof simideInterruptionLeaderLength === "function") ? simideInterruptionLeaderLength() : 16;
        const pinEl = (getEffectivePartLayout(drag.part).pins || []).find(q => q && q.name === drag.pin) || {};
        const base = drag.orig || ({ left: { dx: -L0, dy: 0 }, right: { dx: L0, dy: 0 }, top: { dx: 0, dy: -L0 }, bottom: { dx: 0, dy: L0 } }[pinEl.side] || { dx: L0, dy: 0 });
        let dx = Math.round((base.dx + p.x - drag.start.x) / 8) * 8, dy = Math.round((base.dy + p.y - drag.start.y) / G) * G;
        drag.part.attrs = drag.part.attrs || {};
        if (Math.hypot(dx, dy) < 12) delete drag.part.attrs["ip:" + drag.pin];
        else drag.part.attrs["ip:" + drag.pin] = dx + "," + dy;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (typeof renderSchematicWires === "function") renderSchematicWires(); });
        e.preventDefault();
      }, true);
      document.addEventListener("pointerup", () => {
        if (!drag) return;
        const d = drag; drag = null;
        if (!d.moved) return;
        suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("ip-label", { canvas: "full", sync: true });
      }, true);
      document.addEventListener("click", e => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; } }, true);
      // Request 67: remember which label opened the wire popover; its Rotate button acts on that label only
      document.addEventListener("click", e => {
        const g = e.target && e.target.closest ? e.target.closest(".iec-target-port-flag[data-ip-part]") : null;
        const inPop = e.target && e.target.closest && e.target.closest("#wirePopover");
        if (inPop) return;
        window.simideIpLabelCtx = simideBind__("simideIpLabelCtx", g ? { part: g.getAttribute("data-ip-part"), pin: g.getAttribute("data-ip-pin") } : null);
        setTimeout(() => { const b = document.getElementById("btnRotateIpLabel"); if (b) b.classList.toggle("hidden", !simideIpLabelCtx); }, 0);
      }, true);
      window.simideRotateIpLabel = function (partId, pinName) {
        const ctx = partId ? { part: partId, pin: pinName } : simideIpLabelCtx;
        if (!ctx) return null;
        const part = (currentSchematic.parts || []).find(p => p && String(p.id) === String(ctx.part));
        if (!part) return null;
        if (typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Rotate interruption point");
        part.attrs = part.attrs || {};
        const k = "ipr:" + ctx.pin;
        if (part.attrs[k] === "90") delete part.attrs[k]; else part.attrs[k] = "90";
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("ip-label", { canvas: "full", sync: true });
        else if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
        return part.attrs[k] === "90" ? 90 : 0;
      };
    })();

    export function getCrossProbedNetInfo(schemObj = null) {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.connections)) {
        return { active: false, netLabel: "Idle", wireIndices: new Set(), pinKeys: new Set(), partIds: new Set() };
      }
      const selPartId = simState.selectedPartId || null;
      const selWireIdx = (simState.selectedWireIdx !== null && simState.selectedWireIdx !== undefined) ? Number(simState.selectedWireIdx) : null;
      const wireIndices = new Set();
      const pinKeys = new Set();
      const partIds = new Set();
      let netLabel = "Idle";

      const netGraph = buildSchematicNetGraph(schem);

      if (selWireIdx !== null && schem.connections[selWireIdx]) {
        const c = schem.connections[selWireIdx];
        const pA = String(c[0] || "");
        const pB = String(c[1] || "");
        const meta = c[4] || {};
        netLabel = meta.label || meta.role || `${pA} ⇄ ${pB}`;
        wireIndices.add(selWireIdx);
        pinKeys.add(pA);
        pinKeys.add(pB);
        partIds.add(pA.split(":")[0]);
        partIds.add(pB.split(":")[0]);
        // Find all transitively connected wires in the same electrical net
        schem.connections.forEach((other, idx) => {
          if (idx === selWireIdx) return;
          if (other[4] && other[4].cut) return;
          if (netGraph.isConnected(pA, other[0]) || netGraph.isConnected(pA, other[1]) || netGraph.isConnected(pB, other[0]) || netGraph.isConnected(pB, other[1])) {
            wireIndices.add(idx);
            pinKeys.add(String(other[0]));
            pinKeys.add(String(other[1]));
            partIds.add(String(other[0]).split(":")[0]);
            partIds.add(String(other[1]).split(":")[0]);
          }
        });
        return { active: true, mode: "wire", netLabel, wireIndices, pinKeys, partIds };
      }

      if (selPartId) {
        const pObj = (schem.parts || []).find(p => p.id === selPartId);
        const desig = getIecDesignatorForPart(pObj || { id: selPartId });
        partIds.add(selPartId);
        schem.connections.forEach((conn, idx) => {
          const [fromRef, toRef] = conn;
          const fId = String(fromRef).split(":")[0];
          const tId = String(toRef).split(":")[0];
          if (fId === selPartId || tId === selPartId) {
            wireIndices.add(idx);
            pinKeys.add(String(fromRef));
            pinKeys.add(String(toRef));
            partIds.add(fId);
            partIds.add(tId);
          }
        });
        netLabel = `${desig.code} (${selPartId}) · ${wireIndices.size} nets`;
        return { active: true, mode: "part", netLabel, wireIndices, pinKeys, partIds };
      }

      return { active: false, mode: "idle", netLabel: "Idle", wireIndices, pinKeys, partIds };
    }
    window.getCrossProbedNetInfo = getCrossProbedNetInfo;

    // Runs every rule registered in window.SIMIDE_ERC_RULES. Each returned message is normalised to
    // { severity: "error"|"warning"|"info", code, text, deviceTag?, pin?, rule }. A rule that throws
    // never breaks the Check run: it is reported as one "info" message (code ERC-RULE-FAILED).
    export function runRegisteredErcRules(schem, netGraph) {
      const rules = Array.isArray(window.SIMIDE_ERC_RULES) ? window.SIMIDE_ERC_RULES : [];
      const messages = [];
      if (rules.length === 0) return messages;
      const activeNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id) || null;
      const rootSchem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : schem;
      const ctx = {
        schematic: schem,
        netGraph,
        activeNode,
        simNode: (simState.activePreset === "mega2") ? simState.mega2 : simState.mega1,
        isRoot: schem === rootSchem
      };
      rules.forEach((rule, idx) => {
        if (typeof rule !== "function") return;
        const ruleName = rule.ruleId || rule.name || `rule_${idx + 1}`;
        let out;
        try {
          out = rule(ctx);
        } catch (err) {
          messages.push({ severity: "info", code: "ERC-RULE-FAILED", text: `Check rule '${ruleName}' could not run: ${(err && err.message) || err}`, rule: ruleName });
          return;
        }
        if (!out) return;
        (Array.isArray(out) ? out : [out]).forEach(m => {
          if (!m || (typeof m !== "object" && typeof m !== "string")) return;
          const msg = (typeof m === "string") ? { text: m } : m;
          const sev = String(msg.severity || "warning").toLowerCase();
          messages.push({
            severity: (sev === "error" || sev === "info") ? sev : "warning",
            code: String(msg.code || "ERC-RULE"),
            text: String(msg.text || msg.message || ""),
            deviceTag: msg.deviceTag !== undefined ? String(msg.deviceTag) : undefined,
            pin: msg.pin !== undefined ? String(msg.pin) : undefined,
            partId: msg.partId !== undefined ? String(msg.partId) : undefined,
            rule: ruleName
          });
        });
      });
      return messages;
    }
    window.runRegisteredErcRules = runRegisteredErcRules;

    // EPLAN-style "Message" list rendering for the Check run panel.
    export function renderErcRuleMessagesHtml(messages) {
      if (!messages || messages.length === 0) return "";
      const sevCls = { error: "border-rose-500 text-rose-300", warning: "border-amber-400 text-amber-300", info: "border-cyan-500 text-cyan-300" };
      const sevTag = { error: "E", warning: "W", info: "I" };
      return `
        <div class="mt-2 space-y-1" data-simide-erc-messages="1">
          <div class="font-semibold text-slate-200 text-[11px]">Check run messages (${messages.length}):</div>
          ${messages.map(m => {
            const targetRef = m.partId || m.deviceTag || "";
            const msgKey = [m.severity || "warning", m.code || "", targetRef, m.pin || ""].join("|");
            const isAct = !!(simState.ercHighlight && simState.ercHighlight.key === msgKey);
            return `
            <div class="bg-slate-950/90 border-l-2 ${sevCls[m.severity] || sevCls.warning} pl-2 py-1 rounded${targetRef ? " cursor-pointer hover:bg-slate-900" : ""}${isAct ? " erc-msg-active" : ""}" data-erc-severity="${simideA(m.severity)}" data-erc-code="${simideA(m.code)}" data-erc-pin="${simideA(m.pin || "")}" data-erc-key="${simideA(msgKey)}"${targetRef ? ` data-erc-goto="${simideA(targetRef)}" title="Click: highlight related part, pin &amp; wire (click again to clear)"` : ""}>
              <div class="font-semibold mono text-[11px]">[${sevTag[m.severity] || "W"}] ${simideH(m.code)}${m.deviceTag ? ` <span class="text-slate-300">-${simideH(String(m.deviceTag).replace(/^-/, ""))}${m.pin ? `:${simideH(m.pin)}` : ""}</span>` : ""}</div>
              <div class="text-[10px] text-slate-300 mt-0.5 whitespace-pre-line">${simideH(m.text)}</div>
            </div>
          `;
          }).join("")}
        </div>
      `;
    }
    window.renderErcRuleMessagesHtml = renderErcRuleMessagesHtml;

    export function computeLiveErcSummary(schemObj = null) {
      const schem = schemObj || currentSchematic;
      if (!schem || !Array.isArray(schem.parts)) {
        return { ok: true, faultCount: 0, warnCount: 0, totalIssues: 0, cutWires: [], missingRoles: [], floatingPowerParts: [], domainWarnings: [], messages: [], ruleErrors: 0, ruleWarnings: 0, ruleInfos: 0 };
      }
      const cutWires = [];
      const missingRoles = [];
      const floatingPowerParts = [];
      const domainWarnings = [];

      const netGraph = buildSchematicNetGraph(schem);

      (schem.connections || []).forEach((conn, idx) => {
        if (conn[4] && conn[4].cut) {
          cutWires.push({ idx, from: conn[0], to: conn[1], role: conn[4].role || "", label: conn[4].label || `${conn[0]} ⇄ ${conn[1]}` });
        }
      });

      const expList = (typeof getExpectedConnectionsForPreset === "function") ? getExpectedConnectionsForPreset() : [];
      expList.forEach(exp => {
        const role = exp[4]?.role;
        const ok = role ? isRoleConnected(role) : netGraph.isConnected(exp[0], exp[1]);
        if (!ok) {
          missingRoles.push({ role: role || "net", from: exp[0], to: exp[1], label: exp[4]?.label || `${exp[0]} ⇄ ${exp[1]}` });
        }
      });

      // Check direct 5V MCU to 3.3V ESP32 UART short without level shifter
      const hasDirectMcuEspShort = (schem.connections || []).some(c => {
        if (c[4] && c[4].cut) return false;
        const a = String(c[0] || "");
        const b = String(c[1] || "");
        return (a.startsWith("mcu1:16") && b.startsWith("esp_bridge:")) || (b.startsWith("mcu1:16") && a.startsWith("esp_bridge:"));
      });
      if (hasDirectMcuEspShort) {
        domainWarnings.push("5V TTL (mcu1:16) connected directly to 3.3V ESP32 RX without Level Shifter (-U3)");
      }

      const messages = runRegisteredErcRules(schem, netGraph);
      const ruleErrors = messages.filter(m => m.severity === "error").length;
      const ruleWarnings = messages.filter(m => m.severity === "warning").length;
      const ruleInfos = messages.length - ruleErrors - ruleWarnings;
      // Separate real faults/errors from warnings so toolbar badge stays aligned with evaluateCircuitVerification().
      const faultCount = cutWires.length + missingRoles.length + domainWarnings.length + ruleErrors;
      const warnCount = ruleWarnings;
      const totalIssues = faultCount + warnCount;
      return {
        ok: faultCount === 0,
        faultCount,
        warnCount,
        totalIssues,
        cutWires,
        missingRoles,
        floatingPowerParts,
        domainWarnings,
        messages,
        ruleErrors,
        ruleWarnings,
        ruleInfos
      };
    }
    window.computeLiveErcSummary = computeLiveErcSummary;

    export const simideFastSelState = new WeakMap();
    // Toolbar ERC badge: this toolbar refreshes on every live simulation tick, so the Check run summary
    // is reused while its inputs are unchanged (sheet geometry + conductors, net graphs, expected list,
    // registered rules, active node firmware) and recomputed at least every 2 s for rules that read live
    // simulation values. Explicit Check runs (computeLiveErcSummary) are never cached.
    export let simideToolbarErcCache = null;
    // P88: single ERC button in the menu bar (#ercSummaryBadge); the canvas toolbar duplicate was removed.
    export function simideUpdateErcMenuButton() {
      const ercBtn = document.getElementById("ercSummaryBadge");
      if (!ercBtn || typeof currentSchematic === "undefined") return;
      const base = "px-2 py-0.5 rounded font-bold cursor-pointer transition border ";
      const ns = simState.lastErcNetSummary;
      const netTxt = ns ? `${ns.validCount}/${ns.total} nets valid` : "";
        const erc = simideToolbarErcSummary(currentSchematic);
        const faults = Number(erc.faultCount || 0);
        const warns = Number(erc.warnCount || 0);
        if (faults > 0) {
          ercBtn.className = base + "bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 animate-pulse";
          const faultLbl = `${faults} ${faults === 1 ? "Fault" : "Faults"}`;
          ercBtn.textContent = warns > 0 ? `⚠️ ERC: ${faultLbl} · ${warns} Warn` : `⚠️ ERC: ${faultLbl}`;
          ercBtn.title = "Open Verify panel to inspect ERC faults";
        } else if (warns > 0) {
          ercBtn.className = base + "bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40";
          ercBtn.textContent = `⚠️ ERC: ${warns} ${warns === 1 ? "Warning" : "Warnings"}`;
          ercBtn.title = "All nets valid — click to review ERC warnings in Verify panel";
        } else {
          ercBtn.className = base + "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40";
          ercBtn.textContent = erc.ruleInfos ? `✅ ERC: 0 Warn · ${erc.ruleInfos} Info` : "✅ ERC: 0 Warn";
          ercBtn.title = "All nets valid — 0 ERC faults or warnings";
        }
      if (netTxt) ercBtn.title = netTxt + " — " + ercBtn.title;
    }
    window.simideUpdateErcMenuButton = simideUpdateErcMenuButton;
    window.simideOpenErcVerify = function () {
      const tab = document.querySelector('[data-tab="circuit"]');
      if (tab && !tab.classList.contains("active")) tab.click();
      if (typeof handleCanvasMenuAction === "function") handleCanvasMenuAction("verify");
    };

    export function simideToolbarErcSummary(schem) {
      const root = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : schem;
      const tree = simState.projectTree;
      const node = (tree && Array.isArray(tree.nodes)) ? tree.nodes.find(n => n.id === tree.active_node_id) : null;
      const rules = Array.isArray(window.SIMIDE_ERC_RULES) ? window.SIMIDE_ERC_RULES : [];
      let key = simideSchematicGeometryKey(schem) + "\u0000" + simideObjToken(buildSchematicNetGraph(schem)) + "|" + simideObjToken(buildSchematicNetGraph(root)) +
        "|" + simideExpectedConnectionsKey() + "|" + simState.activePreset + "|" + rules.length;
      rules.forEach(r => { key += "," + simideObjToken(r); });
      if (node) key += "|" + simideObjToken(node) + ":" + String(node.ino_file || "") + ":" + String(node.ino_content || "").length + ":" + String(node.companion_ino_content || "").length + ":" + (Array.isArray(node.ino_files) ? node.ino_files.length : -1);
      if (root && root !== schem) key += "|" + simideSchematicGeometryKey(root);
      const now = Date.now();
      if (simideToolbarErcCache && simideToolbarErcCache.key === key && (now - simideToolbarErcCache.at) < 2000) return simideToolbarErcCache.erc;
      const erc = computeLiveErcSummary(schem);
      simideToolbarErcCache = { key, erc, at: now };
      return erc;
    }
    // opts.live (simideRenderLiveCanvas, structure unchanged): skip every DOM write when nothing the
    // toolbar shows changed (view / display modes, selection + net graph for the cross-probe badge,
    // Check run summary identity from the cache above, active page).
    export let simideToolbarLiveState = null;
    export function syncSynchronizedViewToolbarUi(opts = null) {
      if (typeof document === "undefined") return;
      if (opts && opts.live) {
        const ercNow = simideToolbarErcSummary(currentSchematic);
        const liveKey = [simideObjToken(ercNow), simideObjToken(currentSchematic), simState.canvasViewMode || "", simState.showRatsnest !== false,
          getSchemWireDisplayMode(), String(simState.selectedPartId ?? ""), String(simState.selectedWireIdx ?? ""),
          simideObjToken(buildSchematicNetGraph(currentSchematic)), String(currentSchematic && currentSchematic.activeSchemPageId || "")].join("|");
        if (simideToolbarLiveState && simideToolbarLiveState.key === liveKey) {
          const fastSelEl = document.getElementById("schemFastPageSelect");
          if (fastSelEl && fastSelEl.value !== simideToolbarLiveState.fastSelValue) fastSelEl.value = simideToolbarLiveState.fastSelValue;
          return;
        }
        simideToolbarLiveState = { key: liveKey, fastSelValue: null };
      } else {
        simideToolbarLiveState = null;
      }
      const isSchem = isSchematicSymbolMode();
      const showRats = (simState.showRatsnest !== false);
      const btnRats = document.getElementById("btnToggleRatsnest");
      const btnPortMode = document.getElementById("btnToggleSchemPortMode");
      if (btnPortMode) {
        const wMode = getSchemWireDisplayMode();
        if (isSchem) {
          btnPortMode.classList.remove("hidden");
          btnPortMode.className = wMode === "ports"
            ? "px-2 py-1 rounded-lg bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 font-bold text-[10.5px] mono cursor-pointer transition"
            : "px-2 py-1 rounded-lg bg-indigo-500/25 text-indigo-200 border border-indigo-400/60 font-bold text-[10.5px] mono cursor-pointer transition";
          btnPortMode.textContent = wMode === "ports" ? "🏷️ Kode Tujuan: Port Saja" : "🏷️ Kode Tujuan + Kabel";
        } else {
          btnPortMode.classList.add("hidden");
        }
      }
      const probeBadge = document.getElementById("crossProbeNetBadge");
      const menuLblView = document.getElementById("menuLblCanvasViewMode");
      const menuBadgeView = document.getElementById("menuBadgeCanvasViewMode");

      const fastSel = document.getElementById("schemFastPageSelect");
      if (fastSel && typeof getSchematicPages === "function") {
        const pages = getSchematicPages(currentSchematic);
        const actPageId = getActiveSchemPageId(currentSchematic);
        const actPgObj = pages.find(pg => pg.id === actPageId) || pages[0] || { id: "page_1", num: 1, title: "Page 1 — Main Circuit" };
        const actCount = (currentSchematic?.parts || []).filter(p => getPartSchemPageId(p, currentSchematic) === actPgObj.id).length;
        // When in Wiring View (!isSchem), keep a hidden placeholder selected (__wiring_mode__)
        // so selecting P.1 (even when there is only 1 schematic sheet!) ALWAYS changes fastSel.value and fires onchange!
        const fastSelHtml = [
          ...(!isSchem ? [
            `<option value="__wiring_mode__" selected hidden>📄 P.${actPgObj.num} — ${actPgObj.title} (${actCount})</option>`
          ] : []),
          ...pages.map(pg => {
            const pCount = (currentSchematic?.parts || []).filter(p => getPartSchemPageId(p, currentSchematic) === pg.id).length;
            const isSel = isSchem && (pg.id === actPageId);
            return `<option value="${simideA(pg.id)}" class="bg-slate-900 text-amber-200 font-bold" ${isSel ? "selected" : ""}>📄 P.${pg.num} — ${simideH(pg.title)} (${pCount})</option>`;
          }),
          `<option value="__new__" class="bg-slate-900 text-emerald-300 font-bold">+ New Schematic Page...</option>`
        ].join("");
        // Rewrite the options only when they changed (this runs on every live simulation tick).
        const prevSel = simideFastSelState.get(fastSel);
        if (!prevSel || prevSel.html !== fastSelHtml || prevSel.first !== fastSel.firstChild || prevSel.count !== fastSel.childNodes.length) {
          fastSel.innerHTML = fastSelHtml;
          simideFastSelState.set(fastSel, { html: fastSelHtml, first: fastSel.firstChild, count: fastSel.childNodes.length });
        }
        fastSel.value = isSchem ? actPageId : "__wiring_mode__";
        if (simideToolbarLiveState) simideToolbarLiveState.fastSelValue = fastSel.value;
      }
      const btnFloatToggle = document.getElementById("btnFloatingViewModeToggle");
      const svgWiringIcon = document.getElementById("svgViewModeWiringIcon");
      const svgSchemIcon = document.getElementById("svgViewModeSchemIcon");
      const lblFloatMode = document.getElementById("lblFloatingViewModeText");
      if (btnFloatToggle) {
        if (isSchem) {
          btnFloatToggle.className = "h-11 px-3.5 rounded-full bg-[#1e293b]/95 hover:bg-[#334155] border-2 border-[#fbbf24] active:scale-95 text-amber-300 shadow-lg shadow-black/50 flex items-center justify-center gap-2 transition focus:outline-none cursor-pointer";
          btnFloatToggle.title = "Pages: schematic pages = sheets (IEC 60617 / EPLAN) — click for Wiring (physical layout)";
        } else {
          btnFloatToggle.className = "h-11 px-3.5 rounded-full bg-[#1e293b]/95 hover:bg-[#334155] border-2 border-[#06b6d4] active:scale-95 text-cyan-300 shadow-lg shadow-black/50 flex items-center justify-center gap-2 transition focus:outline-none cursor-pointer";
          btnFloatToggle.title = "Wiring: physical 1:1 layout — click for Pages (schematic sheets); put Wiring on a page with a viewport";
        }
      }
      if (svgWiringIcon) svgWiringIcon.classList.toggle("hidden", isSchem);
      if (svgSchemIcon) svgSchemIcon.classList.toggle("hidden", !isSchem);
      if (lblFloatMode) lblFloatMode.textContent = isSchem ? "📄 Pages" : "🔌 Wiring";

      // UX-4 (P90): the page bar belongs to the Pages view only — hidden in Wiring view.
      const schemBar = document.getElementById("schemBottomFloatingBar");
      if (schemBar) schemBar.style.display = isSchem ? "" : "none";
      const collapsedSchemTxt = document.getElementById("lblBottomSchemCollapsedText");
      if (collapsedSchemTxt && typeof getSchematicPages === "function") {
        const pgs = getSchematicPages(currentSchematic);
        const actId = getActiveSchemPageId(currentSchematic);
        const actPg = pgs.find(x => x.id === actId) || pgs[0] || { num: 1 };
        { const inf = (typeof simideDisplayPageInfo === "function") ? simideDisplayPageInfo(currentSchematic, actPg, pgs.length) : { num: actPg.num, total: pgs.length }; collapsedSchemTxt.textContent = `📄 P.${inf.num}/${inf.total}`; collapsedSchemTxt.classList.toggle("hidden", simState.bottomSchemBarOpen !== false); }
      }
      if (btnRats) {
        btnRats.className = showRats
          ? "px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-[10.5px] mono cursor-pointer transition"
          : "px-2 py-1 rounded-lg bg-slate-900 text-slate-400 border border-slate-700 font-semibold text-[10.5px] mono cursor-pointer transition";
        btnRats.textContent = showRats ? "🕸️ Ratsnest: ON" : "🕸️ Ratsnest: OFF";
      }
      if (probeBadge) {
        const probe = getCrossProbedNetInfo(currentSchematic);
        if (probe.active) {
          probeBadge.className = "px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 font-bold text-[10.5px] mono truncate max-w-[220px]";
          probeBadge.textContent = `🔍 Probe: ${probe.netLabel}`;
        } else {
          // UX-7 (P90): shown only while a net is probed; the hint lives in the canvas tooltip.
          probeBadge.className = "hidden";
        }
      }
      simideUpdateErcMenuButton();
      if (menuLblView) {
        menuLblView.textContent = isSchem ? "View: Pages (sheets)" : "View: Wiring (physical)";
      }
      if (menuBadgeView) {
        menuBadgeView.textContent = isSchem ? "IEC/EPLAN" : "1:1 SVG";
      }
    }
    window.syncSynchronizedViewToolbarUi = syncSynchronizedViewToolbarUi;

    export function setCanvasViewMode(mode = "physical") {
      const nextMode = (mode === "schematic") ? "schematic" : "physical";
      simState.canvasViewMode = nextMode;
      if (nextMode === "schematic" && typeof ensureSchematicModePositionsInitialized === "function") {
        ensureSchematicModePositionsInitialized(currentSchematic);
      }
      if (useEditorStore && typeof useEditorStore.getState === "function") {
        useEditorStore.getState().setCanvasViewMode(nextMode);
      }
      renderSchematicCanvas();
      if (simState.canvasSpaceMode === 'paper' && typeof renderActiveCadLayout === 'function') renderActiveCadLayout();
      syncSynchronizedViewToolbarUi();
      if (typeof showToast === "function") {
        showToast(
          nextMode === "schematic"
            ? "⚡ Switched to Synchronized Schematic Symbol View (IEC 60617 / EPLAN) — All nets, pins & cross-probes synced!"
            : "🔌 Switched to Physical 1:1 Hardware Wiring View — All nets, pins & cross-probes synced!",
          "info"
        );
      }
      return nextMode;
    }
    window.setCanvasViewMode = setCanvasViewMode;

    // UX-5 (P90): ◀ / ▶ step through the pages of the active system in tree order.
    window.simideStepSchemPage = function (dir) {
      const sel = document.getElementById("schemFastPageSelect");
      if (!sel) return;
      const vals = Array.from(sel.options).map(o => o.value).filter(v => v && v.indexOf("__") !== 0);
      const i = vals.indexOf(sel.value);
      const next = vals[Math.max(0, Math.min(vals.length - 1, (i < 0 ? 0 : i) + (dir < 0 ? -1 : 1)))];
      if (next && next !== sel.value) handleSchemFastPageSelect(next);
    };

    window.handleSchemFastPageSelect = simideBind__("handleSchemFastPageSelect", function(val) {
      if (!val || val === "__wiring_mode__") return;
      if (val === "__new__") {
        const pages = (typeof getSchematicPages === "function") ? getSchematicPages(currentSchematic) : [];
        const nextNum = pages.length + 1;
        let customTitle = `Page ${nextNum} — Sub-Circuit`;
        if (typeof window.prompt === "function") {
          try {
            const pVal = window.prompt("New schematic page name:", customTitle);
            if (pVal !== null && String(pVal).trim()) customTitle = String(pVal).trim();
          } catch (e) {}
        }
        const created = createNewSchematicPage(customTitle, currentSchematic);
        setActiveSchemPageId(created.id, currentSchematic, true);
        if (typeof showToast === "function") {
          showToast(`📄 Created & switched to "${created.title}" (P.${created.num})`, "success");
        }
        return created.id;
      }
      return setActiveSchemPageId(val, currentSchematic, true);
    });

    // P106: the selected device follows the view toggle — Wiring -> its schematic page, Pages -> Wiring —
    // stays selected (cross-probe highlight) and is centred in the viewport.
    window.simideCenterOnPartDom = simideBind__("simideCenterOnPartDom", function (partId) {
      const vp = document.getElementById("schematicViewport");
      const el = vp && Array.from(vp.querySelectorAll("[data-part-id]")).find(e => e.getAttribute("data-part-id") === String(partId));
      if (!vp || !el) return false;
      const r = el.getBoundingClientRect(), v = vp.getBoundingClientRect();
      if (!r.width && !r.height) return false;
      vp.scrollLeft = Math.max(0, vp.scrollLeft + (r.left + r.width / 2) - (v.left + v.width / 2));
      vp.scrollTop = Math.max(0, vp.scrollTop + (r.top + r.height / 2) - (v.top + v.height / 2));
      return true;
    });
    export function toggleCanvasViewMode() {
      const nextMode = isSchematicSymbolMode() ? "physical" : "schematic";
      const sel = simState.selectedPartId ? String(simState.selectedPartId) : null;
      const part = sel && ((currentSchematic && currentSchematic.parts) || []).find(p => p && String(p.id) === sel);
      if (part && nextMode === "schematic" && typeof getPartSchemPageId === "function") {
        // set the page before the one render of setCanvasViewMode (no extra render)
        const pid = getPartSchemPageId(part, currentSchematic);
        if (pid && (currentSchematic.schemPages || []).some(pg => pg && pg.id === pid)) { currentSchematic.activeSchemPageId = pid; simState.activeSchemPageId = pid; }
      }
      const r = setCanvasViewMode(nextMode);
      if (part) {
        simState.selectedPartId = part.id;
        simState.selectedWireIdx = null;
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("view-toggle-select", { sync: false });
        if (!simideCenterOnPartDom(part.id) && typeof requestAnimationFrame === "function") requestAnimationFrame(() => simideCenterOnPartDom(part.id));
      }
      return r;
    }
    window.toggleCanvasViewMode = toggleCanvasViewMode;

    window.toggleBottomSchemBarCollapse = function(forceState = null) {
      if (typeof forceState === "boolean") {
        simState.bottomSchemBarOpen = forceState;
      } else {
        simState.bottomSchemBarOpen = !(simState.bottomSchemBarOpen !== false);
      }
      const isOpen = (simState.bottomSchemBarOpen !== false);
      const bodyEl = document.getElementById("schemBottomBarCollapsibleBody");
      const arrowEl = document.getElementById("lblBottomSchemBarArrow");
      const collapsedTxt = document.getElementById("lblBottomSchemCollapsedText");
      const pages = (typeof getSchematicPages === "function") ? getSchematicPages(currentSchematic) : [{ num: 1 }];
      const actId = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(currentSchematic) : "page_1";
      const actPg = pages.find(x => x.id === actId) || pages[0] || { num: 1 };

      if (bodyEl) {
        if (isOpen) {
          bodyEl.classList.remove("hidden");
          bodyEl.classList.add("flex");
        } else {
          bodyEl.classList.add("hidden");
          bodyEl.classList.remove("flex");
        }
      }
      if (arrowEl) {
        arrowEl.textContent = isOpen ? "«" : "»";
      }
      if (collapsedTxt) {
        if (isOpen) {
          collapsedTxt.classList.add("hidden");
        } else {
          collapsedTxt.classList.remove("hidden");
          { const inf = (typeof simideDisplayPageInfo === "function") ? simideDisplayPageInfo(currentSchematic, actPg, pages.length) : { num: actPg.num, total: pages.length }; collapsedTxt.textContent = `📄 P.${inf.num}/${inf.total}`; }
        }
      }
    };

    export function toggleRatsnestOverlay() {
      simState.showRatsnest = (simState.showRatsnest === false);
      if (useEditorStore && typeof useEditorStore.getState === "function") {
        useEditorStore.getState().setShowRatsnest(simState.showRatsnest);
      }
      renderSchematicWires();
      syncSynchronizedViewToolbarUi();
      return simState.showRatsnest;
    }
    window.toggleRatsnestOverlay = toggleRatsnestOverlay;

    // ========================================================================
    // ERC FOCUS HIGHLIGHT (Request 42): severity-coded part/pin/wire highlight + dim unrelated items
    // ========================================================================
    export function simideErcPinMatches(part, connPin, targetPin) {
      const a = String(connPin || "").trim().toUpperCase();
      const b = String(targetPin || "").trim().toUpperCase();
      if (!a || !b) return false;
      if (a === b) return true;
      if (a.replace(/^D(?=\d+$)/, "") === b.replace(/^D(?=\d+$)/, "")) return true;
      if (typeof resolveCanonicalPinForPart === "function" && part) {
        try {
          const pA = resolveCanonicalPinForPart(part, connPin);
          const pB = resolveCanonicalPinForPart(part, targetPin);
          const ca = String((pA && typeof pA === "object") ? (pA.name || "") : (pA || "")).trim().toUpperCase();
          const cb = String((pB && typeof pB === "object") ? (pB.name || "") : (pB || "")).trim().toUpperCase();
          if (ca && cb && ca === cb) return true;
        } catch (e) {}
      }
      return false;
    }

    // ========================================================================
    // CONNECTION HIGHLIGHT (Request 43): toggleable selection focus for wires & parts
    // ========================================================================
    export function simideIsConnectionHighlightEnabled() {
      if (simState.connectionHighlightEnabled === undefined) {
        let saved = null;
        try { saved = localStorage.getItem("simide_connection_highlight"); } catch (e) {}
        simState.connectionHighlightEnabled = (saved === null) ? true : (saved !== "0");
      }
      return !!simState.connectionHighlightEnabled;
    }
    window.simideIsConnectionHighlightEnabled = simideIsConnectionHighlightEnabled;

    export function simideSetConnectionHighlightEnabled(enabled) {
      simState.connectionHighlightEnabled = !!enabled;
      try { localStorage.setItem("simide_connection_highlight", simState.connectionHighlightEnabled ? "1" : "0"); } catch (e) {}
      if (typeof simideApplyErcFocusToPartsDom === "function") simideApplyErcFocusToPartsDom({ force: true });
      if (typeof renderSchematicWires === "function") renderSchematicWires();
      return simState.connectionHighlightEnabled;
    }
    window.simideSetConnectionHighlightEnabled = simideSetConnectionHighlightEnabled;

    export function simideGetActiveVisualFocus(schem) {
      const s = schem || currentSchematic;
      if (simState.ercHighlight) {
        const hl = simState.ercHighlight;
        return {
          mode: "erc",
          key: "erc:" + String(hl.key || ""),
          severity: hl.severity || "warning",
          code: hl.code || "ERC",
          partIds: hl.partIds || new Set(),
          wireIndices: hl.wireIndices || new Set(),
          pins: Array.isArray(hl.pins) ? hl.pins : []
        };
      }
      if (!simideIsConnectionHighlightEnabled() || !s || !Array.isArray(s.connections)) return null;
      const conns = s.connections;
      if (simState.selectedWireIdx !== null && simState.selectedWireIdx !== undefined) {
        const wIdx = Number(simState.selectedWireIdx);
        const conn = conns[wIdx];
        if (!conn) return null;
        const [fId] = String(conn[0] || "").split(":");
        const [tId] = String(conn[1] || "").split(":");
        const partIds = new Set();
        if (fId) partIds.add(String(fId));
        if (tId) partIds.add(String(tId));
        return {
          mode: "connection",
          key: `conn:w:${wIdx}:${fId}:${tId}`,
          severity: "info",
          code: "",
          partIds,
          wireIndices: new Set([wIdx]),
          pins: []
        };
      }
      if (simState.selectedPartId) {
        const pid = String(simState.selectedPartId);
        const partIds = new Set([pid]);
        const wireIndices = new Set();
        conns.forEach((c, idx) => {
          const [fId] = String(c[0] || "").split(":");
          const [tId] = String(c[1] || "").split(":");
          if (String(fId) === pid) {
            wireIndices.add(idx);
            if (tId) partIds.add(String(tId));
          } else if (String(tId) === pid) {
            wireIndices.add(idx);
            if (fId) partIds.add(String(fId));
          }
        });
        return {
          mode: "connection",
          key: `conn:p:${pid}:${wireIndices.size}`,
          severity: "info",
          code: "",
          partIds,
          wireIndices,
          pins: []
        };
      }
      return null;
    }
    window.simideGetActiveVisualFocus = simideGetActiveVisualFocus;

    export function simideApplyErcFocusToPartsDom(opts) {
      const hl = simideGetActiveVisualFocus(currentSchematic);
      const focusKey = hl ? hl.key : "";
      const force = !!(opts && opts.force);
      if (!force && simState._lastVisualFocusDomKey === focusKey) return;
      simState._lastVisualFocusDomKey = focusKey;
      const layer = document.getElementById("schematicPartsLayer");
      if (layer) {
        const sevCls = hl ? `erc-focus-${hl.severity || "warning"}` : "";
        layer.querySelectorAll(".schem-part[data-part-id]").forEach(el => {
          el.classList.remove("erc-focus-part", "erc-focus-dim", "erc-focus-error", "erc-focus-warning", "erc-focus-info");
          if (!hl) return;
          const pid = el.getAttribute("data-part-id");
          if (hl.partIds && hl.partIds.has(pid)) {
            el.classList.add("erc-focus-part", sevCls);
          } else {
            el.classList.add("erc-focus-dim");
          }
        });
      }
      const diagBox = document.getElementById("circuitDiagnosisBox");
      if (diagBox) {
        const ercKey = simState.ercHighlight ? simState.ercHighlight.key : "";
        diagBox.querySelectorAll("[data-erc-key]").forEach(card => {
          const active = !!(ercKey && card.getAttribute("data-erc-key") === ercKey);
          card.classList.toggle("erc-msg-active", active);
        });
      }
    }
    window.simideApplyErcFocusToPartsDom = simideApplyErcFocusToPartsDom;

    export function simideClearErcHighlight(opts) {
      if (!simState.ercHighlight) return false;
      simState.ercHighlight = null;
      simideApplyErcFocusToPartsDom({ force: true });
      if (!opts || opts.render !== false) {
        if (typeof renderSchematicWires === "function") renderSchematicWires();
      }
      return true;
    }
    window.simideClearErcHighlight = simideClearErcHighlight;

    export function simideFocusErcMessage(opts) {
      const o = opts || {};
      const s = currentSchematic;
      if (!s || !Array.isArray(s.parts)) return false;
      const key = String(o.key || [o.severity || "warning", o.code || "", o.gotoRef || o.cutFrom || "", o.pin || o.cutTo || ""].join("|"));
      if (simState.ercHighlight && simState.ercHighlight.key === key) {
        simideClearErcHighlight();
        return false;
      }
      const sevRaw = String(o.severity || "warning").toLowerCase();
      const severity = (sevRaw === "error" || sevRaw === "info") ? sevRaw : "warning";
      const code = String(o.code || "ERC");
      const parts = s.parts || [];
      const conns = s.connections || [];
      const partIds = new Set();
      const wireIndices = new Set();
      const pins = [];
      let primaryPart = null;
      const dtOf = p => (p && typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(p, s).code : (p ? p.id : "");

      if (o.cutFrom || o.cutTo) {
        const [fId, fPin] = String(o.cutFrom || "").split(":");
        const [tId, tPin] = String(o.cutTo || "").split(":");
        const pA = parts.find(p => p && String(p.id) === String(fId));
        const pB = parts.find(p => p && String(p.id) === String(tId));
        primaryPart = pA || pB;
        if (pA) {
          partIds.add(String(pA.id));
          if (fPin) pins.push({ partId: String(pA.id), pin: fPin, label: `${dtOf(pA)}:${fPin}` });
        }
        if (pB) {
          partIds.add(String(pB.id));
          if (tPin) pins.push({ partId: String(pB.id), pin: tPin, label: `${dtOf(pB)}:${tPin}` });
        }
        const explicitIdx = (o.cutIdx !== undefined && o.cutIdx !== "") ? Number(o.cutIdx) : -1;
        if (Number.isInteger(explicitIdx) && explicitIdx >= 0 && explicitIdx < conns.length) {
          wireIndices.add(explicitIdx);
        }
        conns.forEach((c, idx) => {
          const cf = String(c[0] || ""), ct = String(c[1] || "");
          if ((cf === o.cutFrom && ct === o.cutTo) || (cf === o.cutTo && ct === o.cutFrom)) {
            wireIndices.add(idx);
          }
        });
      } else {
        const ref = String(o.gotoRef || "");
        primaryPart = parts.find(p => p && String(p.id) === ref);
        if (!primaryPart && typeof getIecDesignatorForPart === "function") {
          const tag = ref.startsWith("-") ? ref : "-" + ref;
          primaryPart = parts.find(p => p && getIecDesignatorForPart(p, s).code.toUpperCase() === tag.toUpperCase());
        }
        if (!primaryPart) {
          if (typeof showToast === "function") showToast(`Device '${ref}' is not on this schematic.`, "warning");
          return false;
        }
        const pid = String(primaryPart.id);
        partIds.add(pid);
        const targetPin = String(o.pin || "").trim();
        if (targetPin) {
          pins.push({ partId: pid, pin: targetPin, label: `${dtOf(primaryPart)}:${targetPin}` });
          conns.forEach((c, idx) => {
            const [fId, fPin] = String(c[0] || "").split(":");
            const [tId, tPin] = String(c[1] || "").split(":");
            if (String(fId) === pid && simideErcPinMatches(primaryPart, fPin, targetPin)) {
              wireIndices.add(idx);
              if (tId) partIds.add(String(tId));
            } else if (String(tId) === pid && simideErcPinMatches(primaryPart, tPin, targetPin)) {
              wireIndices.add(idx);
              if (fId) partIds.add(String(fId));
            }
          });
        } else {
          conns.forEach((c, idx) => {
            const [fId] = String(c[0] || "").split(":");
            const [tId] = String(c[1] || "").split(":");
            if (String(fId) === pid || String(tId) === pid) wireIndices.add(idx);
          });
        }
      }

      simState.ercHighlight = {
        key,
        severity,
        code,
        partIds,
        wireIndices,
        pins,
        primaryPartId: primaryPart ? String(primaryPart.id) : null
      };
      // Keep selectedPartId synced for cross-probe & QA R16.3 compatibility
      if (primaryPart) {
        simState.selectedPartId = primaryPart.id;
        simState.selectedWireIdx = null;
      }

      let switchedPage = false;
      if (primaryPart && typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode() && typeof getPartSchemPageId === "function" && typeof getActiveSchemPageId === "function" && typeof setActiveSchemPageId === "function") {
        const targetPage = getPartSchemPageId(primaryPart, s);
        if (targetPage && targetPage !== getActiveSchemPageId(s)) {
          setActiveSchemPageId(targetPage, s, true);
          switchedPage = true;
        }
      }

      if (!switchedPage) {
        const layer = document.getElementById("schematicPartsLayer");
        if (layer && primaryPart) {
          layer.querySelectorAll(".schem-part[data-part-id]").forEach(el => {
            el.classList.toggle("selected-part", el.getAttribute("data-part-id") === String(primaryPart.id));
          });
        }
        if (typeof renderSchematicWires === "function") renderSchematicWires();
        simideApplyErcFocusToPartsDom();
      }

      // Center viewport on the focused pin (or wire midpoint / part center)
      const vp = document.getElementById("schematicViewport");
      if (vp && primaryPart) {
        let focusPt = null;
        if (pins.length > 0 && typeof getPinCoordinates === "function") {
          const p0 = parts.find(p => p && String(p.id) === pins[0].partId);
          if (p0) focusPt = getPinCoordinates(p0, pins[0].pin);
        }
        if (!focusPt) {
          const l = (typeof getPartModeLeft === "function") ? getPartModeLeft(primaryPart) : (Number(primaryPart.left) || 0);
          const t = (typeof getPartModeTop === "function") ? getPartModeTop(primaryPart) : (Number(primaryPart.top) || 0);
          focusPt = { x: l + CANVAS_PAD_X + 60, y: t + CANVAS_PAD_Y + 40 };
        }
        const z = simState.zoom || 1;
        vp.scrollLeft = Math.max(0, focusPt.x * z - vp.clientWidth / 2);
        vp.scrollTop = Math.max(0, focusPt.y * z - vp.clientHeight / 2);
      }

      if (typeof showToast === "function" && primaryPart) {
        const pinSuffix = pins.length > 0 ? pins[0].label : dtOf(primaryPart);
        const wCount = wireIndices.size;
        showToast(`🔍 ${code} · ${pinSuffix} (${wCount} wire${wCount === 1 ? "" : "s"} ; click again or Esc to reset)`, severity === "error" ? "error" : (severity === "warning" ? "warning" : "info"));
      }
      return true;
    }
    window.simideFocusErcMessage = simideFocusErcMessage;
