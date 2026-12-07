import "./05b_project_tree_sidebar.js";
import { simState } from "./02_boards_and_subassembly_presets.js";
import { renderClusterCards, syncCodeEditorGutter } from "./04_json_sync_and_firmware_sim.js";
import { showToast } from "./03_canvas_svg_and_wiring.js";
import { simide05Shared } from "./05_project_tree_and_node_bundle.js";
import { simideBleDevice, simideCloseBleDashboard, simideOpenBleDashboard } from "./04d_ble_virtual.js";
import { simideSafeRelPath } from "./00_simide_core_utils.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let autoDiscoverAndGenerateHtmlForMainPy, discoverPythonHtmlRoutesAndTemplates, openRunningServerInBrowser, reloadRunningServerIframe, renderServerTabWorkspace, resolveWorkspaceFileLinkInBrowser, scanPythonWorkspaceDependencies, serverCreateSubfolder, serverDeleteFile, serverDeleteFolder, serverOpenBleDashboard, serverSelectFile, serverSelectFolder, serverSetMainPy, serverToggleFolderExpand, serverTriggerImportFiles, serverUpdatePortAndRoute, simide05InitServerWorkspace, simideBleStatusChanged, startPythonServerWorkspace, stopPythonServerWorkspace, toggleServerEditorMaximize, updateServerFloatingAndHeaderUi;
function simideBind__(name, value) {
  switch (name) {
    case "autoDiscoverAndGenerateHtmlForMainPy":
      autoDiscoverAndGenerateHtmlForMainPy = value;
      break;
    case "discoverPythonHtmlRoutesAndTemplates":
      discoverPythonHtmlRoutesAndTemplates = value;
      break;
    case "openRunningServerInBrowser":
      openRunningServerInBrowser = value;
      break;
    case "reloadRunningServerIframe":
      reloadRunningServerIframe = value;
      break;
    case "renderServerTabWorkspace":
      renderServerTabWorkspace = value;
      break;
    case "resolveWorkspaceFileLinkInBrowser":
      resolveWorkspaceFileLinkInBrowser = value;
      break;
    case "scanPythonWorkspaceDependencies":
      scanPythonWorkspaceDependencies = value;
      break;
    case "serverCreateSubfolder":
      serverCreateSubfolder = value;
      break;
    case "serverDeleteFile":
      serverDeleteFile = value;
      break;
    case "serverDeleteFolder":
      serverDeleteFolder = value;
      break;
    case "serverOpenBleDashboard":
      serverOpenBleDashboard = value;
      break;
    case "serverSelectFile":
      serverSelectFile = value;
      break;
    case "serverSelectFolder":
      serverSelectFolder = value;
      break;
    case "serverSetMainPy":
      serverSetMainPy = value;
      break;
    case "serverToggleFolderExpand":
      serverToggleFolderExpand = value;
      break;
    case "serverTriggerImportFiles":
      serverTriggerImportFiles = value;
      break;
    case "serverUpdatePortAndRoute":
      serverUpdatePortAndRoute = value;
      break;
    case "simide05InitServerWorkspace":
      simide05InitServerWorkspace = value;
      break;
    case "simideBleStatusChanged":
      simideBleStatusChanged = value;
      break;
    case "startPythonServerWorkspace":
      startPythonServerWorkspace = value;
      break;
    case "stopPythonServerWorkspace":
      stopPythonServerWorkspace = value;
      break;
    case "toggleServerEditorMaximize":
      toggleServerEditorMaximize = value;
      break;
    case "updateServerFloatingAndHeaderUi":
      updateServerFloatingAndHeaderUi = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 05c: Python server workspace and live dashboard engine (Tab 4)
// Split from the src/05 DOMContentLoaded handler (P143, MOD-4); src/05 calls it at the original spot. Code is unchanged;
// locals shared with the other parts: simide05.uses(...) / simide05.provide(...) (P144 MOD-6, QA S5.18).
    window.simide05InitServerWorkspace = function () {
      const simide05 = simide05Shared;
      simide05.uses("05c", ["escH", "escA", "startPythonDashboardNow", "setStartPythonDashboardNow", "renderProjectTreeSidebar", "saveTreeToLocalStorage", "syncPresetSelectDropdownFromTree"]);
      let startPythonDashboardNow = simide05.startPythonDashboardNow;
      const { escH, escA, renderProjectTreeSidebar, saveTreeToLocalStorage, syncPresetSelectDropdownFromTree } = simide05;
      simide05.provide("05c", { getServerWs });
      // ======================================================================
      // MULTIFUNCTION PYTHON SERVER WORKSPACE & LIVE DASHBOARD ENGINE (TAB 4)
      // ======================================================================
      // Neutral, project-agnostic default. Nothing is seeded: the workspace is hydrated from the bridge
      // (GET /sim/server/workspace) or filled by the user (import / + New File). Example templates live in
      // assets/examples/server_templates/ and are never copied automatically.
      function getDefaultServerWorkspace() {
        return {
          main_py: "",
          port: 5050,
          entry_route: "",
          selected_folder: "",
          editing_file: "",
          expanded_folders: {},
          folders: [],
          files: []
        };
      }

      if (!simState.projectTree.server_workspace || !Array.isArray(simState.projectTree.server_workspace.files)) {
        simState.projectTree.server_workspace = getDefaultServerWorkspace();
      }
      simState.serverRunning = false;

      // Returns the live server workspace. Never seeds, replaces or deletes user files.
      function getServerWs() {
        if (!simState.projectTree.server_workspace || !Array.isArray(simState.projectTree.server_workspace.files)) {
          simState.projectTree.server_workspace = getDefaultServerWorkspace();
        }
        const sw = simState.projectTree.server_workspace;
        if (!Array.isArray(sw.folders)) sw.folders = [];
        if (typeof sw.main_py !== "string") sw.main_py = "";
        if (typeof sw.selected_folder !== "string") sw.selected_folder = "";
        return sw;
      }

      const VAR_TO_HTML_TEMPLATE_MAP = {
        "DASHBOARD_TEMPLATE": "dashboard.html",
        "OVERVIEW_TEMPLATE": "overview.html",
        "LOGIN_TEMPLATE": "login.html",
        "SETTINGS_TEMPLATE": "settings.html"
      };

      function extractPythonMultilineVar(pySource, varName) {
        if (!pySource || !varName) return "";
        const quotes = ["'''", '""' + '"'];
        for (const q of quotes) {
          for (const sep of [" = ", "="]) {
            const marker = varName + sep + q;
            const sIdx = pySource.indexOf(marker);
            if (sIdx !== -1) {
              const afterStart = sIdx + marker.length;
              const eIdx = pySource.indexOf(q, afterStart);
              if (eIdx !== -1) {
                return pySource.slice(afterStart, eIdx);
              }
            }
          }
        }
        return "";
      }

      function normalizeRelPath(p) {
        return String(p || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").replace(/\/+$/g, "").replace(/\/+/g, "/");
      }

      function getFileIconByPath(p) {
        const low = String(p || "").toLowerCase();
        if (low.endsWith(".py")) return "🐍";
        if (low.endsWith(".json")) return "⚙️";
        if (low.endsWith(".html") || low.endsWith(".htm")) return "🌐";
        if (low.endsWith(".css")) return "🎨";
        if (low.endsWith(".js")) return "⚡";
        if (low.endsWith(".csv") || low.endsWith(".log")) return "📊";
        return "📄";
      }

      function appendServerConsole(msg) {
        const box = document.getElementById("serverConsoleOutput");
        if (!box) return;
        const ts = new Date().toTimeString().split(" ")[0];
        box.textContent += `\n[${ts}] ${msg}`;
        box.scrollTop = box.scrollHeight;
      }

      function normalizeEntryRoute(route) {
        const r = String(route || "").trim();
        if (!r) return "/";
        return r.startsWith("/") ? r : "/" + r;
      }

      // Single entry point for server-workspace bridge calls. Checks resp.ok and returns the real error
      // text, so the UI never reports a false "Saved" / "Server started".
      // Result: { ok, offline, status, data, error }  (offline = bridge not reachable at all)
      async function serverBridgeRequest(path, body, opts = {}) {
        const init = { method: body === undefined ? "GET" : "POST" };
        if (body !== undefined) {
          init.headers = { "Content-Type": "application/json" };
          init.body = JSON.stringify(body);
        }
        let timer = null;
        if (opts.timeoutMs && typeof AbortController === "function") {
          const ctrl = new AbortController();
          init.signal = ctrl.signal;
          timer = setTimeout(() => ctrl.abort(), opts.timeoutMs);
        }
        try {
          const resp = await fetch(`${simState.bridgeUrl}${path}`, init);
          const data = await resp.json().catch(() => ({}));
          simState._serverBridgeReachable = true;
          if (!resp.ok) {
            const msg = (data && (data.message || data.error)) || `HTTP ${resp.status}${resp.statusText ? " " + resp.statusText : ""}`;
            return { ok: false, offline: false, status: resp.status, data: data || {}, error: String(msg) };
          }
          return { ok: true, offline: false, status: resp.status, data: (data && typeof data === "object") ? data : {}, error: "" };
        } catch (err) {
          simState._serverBridgeReachable = false;
          return { ok: false, offline: true, status: 0, data: {}, error: "SimIDE bridge not reachable (simide_bridge.py not running)" };
        } finally {
          if (timer) clearTimeout(timer);
        }
      }

      // POST /sim/server/workspace {folders, files, entry_route} — never changes main_py (Set Main does).
      async function syncServerWorkspaceToBridge(silent = true) {
        saveTreeToLocalStorage();
        const sw = getServerWs();
        const res = await serverBridgeRequest("/sim/server/workspace", {
          port: sw.port,
          entry_route: sw.entry_route,
          folders: sw.folders,
          files: (sw.files || []).map(f => ({ path: f.path, name: f.name, folder: f.folder, content: f.content || "" }))
        });
        if (res.ok) {
          sw.last_synced_at = Date.now();
          saveTreeToLocalStorage();
          if (!silent) showToast("💾 Server workspace saved to disk (server_workspace/)", "success");
        } else if (res.offline) {
          if (!silent) showToast("⚠️ Saved in browser storage only — SimIDE bridge not reachable", "warn");
        } else {
          appendServerConsole(`❌ Saving server workspace to disk failed: ${res.error}`);
          if (!silent) showToast(`❌ Save failed: ${res.error}`, "error");
        }
        return res;
      }

      window.resolveWorkspaceFileLinkInBrowser = simideBind__("resolveWorkspaceFileLinkInBrowser", function(requestedPath, pyFolder, swFiles, customFolder) {
        const filesArr = Array.isArray(swFiles) ? swFiles : (getServerWs().files || []);
        const reqClean = normalizeRelPath(String(requestedPath || "").replace(/^[\/\\]+/, ""));
        if (!reqClean) return null;
        const folderPrefix = normalizeRelPath(pyFolder || "");
        const cf = normalizeRelPath(customFolder || "");

        // Strip leading /static/ or custom static url prefix if present
        const reqNoStaticPrefix = reqClean.replace(/^(?:static|assets)\//i, "");

        const candidateExactPaths = [];
        if (folderPrefix && cf) candidateExactPaths.push(normalizeRelPath(`${folderPrefix}/${cf}/${reqClean}`));
        if (folderPrefix) candidateExactPaths.push(normalizeRelPath(`${folderPrefix}/${reqClean}`));
        if (cf) candidateExactPaths.push(normalizeRelPath(`${cf}/${reqClean}`));
        candidateExactPaths.push(reqClean);
        if (folderPrefix) {
          candidateExactPaths.push(normalizeRelPath(`${folderPrefix}/templates/${reqClean}`));
          candidateExactPaths.push(normalizeRelPath(`${folderPrefix}/static/${reqNoStaticPrefix}`));
        }
        candidateExactPaths.push(normalizeRelPath(`templates/${reqClean}`));
        candidateExactPaths.push(normalizeRelPath(`static/${reqNoStaticPrefix}`));

        // 1. Exact path match
        for (const cand of candidateExactPaths) {
          const hit = filesArr.find(f => normalizeRelPath(f.path).toLowerCase() === cand.toLowerCase());
          if (hit) return hit;
        }

        // 2. Suffix match across all uploaded folders in sw.files
        const reqLow = reqClean.toLowerCase();
        const suffixHit = filesArr.find(f => {
          const fpLow = normalizeRelPath(f.path).toLowerCase();
          return fpLow === reqLow || fpLow.endsWith("/" + reqLow);
        });
        if (suffixHit) return suffixHit;

        // 3. Basename match across all uploaded folders in sw.files
        const baseLow = reqClean.split("/").pop().toLowerCase();
        const baseHit = filesArr.find(f => {
          const fNameLow = String(f.name || f.path.split("/").pop() || "").toLowerCase();
          return fNameLow === baseLow;
        });
        return baseHit || null;
      });

      window.discoverPythonHtmlRoutesAndTemplates = simideBind__("discoverPythonHtmlRoutesAndTemplates", function(pySource, pyFolder, swFiles) {
        const src = String(pySource || "");
        const folderPrefix = normalizeRelPath(pyFolder || "");
        const filesArr = Array.isArray(swFiles) ? swFiles : (getServerWs().files || []);
        const routesFound = [];
        const seenRoutes = new Set();

        // Detect custom template_folder and static_folder in Flask(...)
        let tplFolderName = "templates";
        const mTpl = src.match(/template_folder\s*=\s*['"]([^'"]+)['"]/);
        if (mTpl && mTpl[1]) tplFolderName = normalizeRelPath(mTpl[1]) || "templates";

        if (src.trim()) {
          const blockRegex = /((?:@[A-Za-z0-9_.]+[^\n]*\n\s*)+)(?:async\s+)?def\s+([A-Za-z0-9_]+)\s*\([^)]*\)\s*:([\s\S]*?)(?=\n@[A-Za-z0-9_.]|\n(?:async\s+)?def\s+[A-Za-z0-9_]+\s*\(|\nif\s+__name__|$)/g;
          const singleRouteRegex = /@[A-Za-z0-9_]+\.(?:route|get)\(\s*['"]([^'"]+)['"]([^)]*)\)/g;
          let match;
          while ((match = blockRegex.exec(src)) !== null) {
            const decos = match[1] || "";
            const body = match[3] || "";
            const routePaths = [];
            let rm;
            singleRouteRegex.lastIndex = 0;
            while ((rm = singleRouteRegex.exec(decos)) !== null) {
              const rPath = (rm[1] || "").trim();
              const rOpts = rm[2] || "";
              if (!rPath || rPath.startsWith("/api/") || rPath.includes("<")) continue;
              if (/methods/i.test(rOpts) && !/GET/i.test(rOpts)) continue;
              routePaths.push(rPath);
            }
            if (routePaths.length === 0) continue;

            const tplFileMatch = body.match(/render_template\(\s*['"]([^'"]+\.html?)['"]/);
            const sfdMatch = body.match(/send_from_directory\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+\.html?)['"]/);
            const sfMatch = body.match(/(?:send_file|open|Path)\(\s*['"]([^'"]+\.html?)['"]/);
            const anyHtmlArgMatch = body.match(/['"]([^'"\s]+\.html?)['"]/);
            const tplVarMatch = body.match(/render_template_string\(\s*([A-Za-z0-9_]+)/);
            const inlineLitMatch = body.match(/return\s+['"](<[a-zA-Z!][^'"]*)['"]/);

            if (tplFileMatch || sfdMatch || sfMatch || (anyHtmlArgMatch && !tplVarMatch)) {
              let rawTpl = "";
              let dirHint = tplFolderName;
              if (tplFileMatch) {
                rawTpl = tplFileMatch[1].trim();
                dirHint = tplFolderName;
              } else if (sfdMatch) {
                dirHint = normalizeRelPath(sfdMatch[1].trim());
                rawTpl = sfdMatch[2].trim();
              } else {
                rawTpl = (sfMatch ? sfMatch[1] : anyHtmlArgMatch[1]).trim();
                dirHint = rawTpl.includes("/") ? "" : tplFolderName;
              }
              rawTpl = rawTpl.replace(/^\/+/, "");
              const shortName = rawTpl.split("/").pop();
              // Resolve against user's uploaded workspace files first (Link & Match!)
              const linkedFileObj = resolveWorkspaceFileLinkInBrowser(rawTpl, folderPrefix, filesArr, dirHint);
              let resolvedWsPath = "";
              if (linkedFileObj && linkedFileObj.path) {
                resolvedWsPath = normalizeRelPath(linkedFileObj.path);
              } else {
                const subRel = (dirHint && !rawTpl.startsWith(dirHint + "/")) ? `${dirHint}/${rawTpl}` : rawTpl;
                resolvedWsPath = normalizeRelPath(folderPrefix ? `${folderPrefix}/${subRel}` : subRel);
              }
              for (const rp of routePaths) {
                if (!seenRoutes.has(rp)) {
                  seenRoutes.add(rp);
                  routesFound.push({
                    route: rp,
                    template: shortName,
                    html_path: resolvedWsPath,
                    source_type: "file",
                    inline_html: "",
                    label: `${rp} (${resolvedWsPath})`
                  });
                }
              }
            } else if (tplVarMatch) {
              const varName = tplVarMatch[1].trim();
              const shortName = VAR_TO_HTML_TEMPLATE_MAP[varName] || `${varName.toLowerCase().replace(/_template$/, "")}.html`;
              const linkedFileObj = resolveWorkspaceFileLinkInBrowser(shortName, folderPrefix, filesArr, tplFolderName);
              const defaultSubRel = `${tplFolderName}/${shortName}`;
              const resolvedWsPath = linkedFileObj
                ? normalizeRelPath(linkedFileObj.path)
                : normalizeRelPath(folderPrefix ? `${folderPrefix}/${defaultSubRel}` : defaultSubRel);
              const extractedHtml = extractPythonMultilineVar(src, varName);
              for (const rp of routePaths) {
                if (!seenRoutes.has(rp)) {
                  seenRoutes.add(rp);
                  routesFound.push({
                    route: rp,
                    template: shortName,
                    html_path: resolvedWsPath,
                    template_var: varName,
                    source_type: "inline",
                    inline_html: extractedHtml,
                    label: `${rp} (inline ${varName})`
                  });
                }
              }
            } else if (inlineLitMatch) {
              for (const rp of routePaths) {
                if (!seenRoutes.has(rp)) {
                  seenRoutes.add(rp);
                  routesFound.push({
                    route: rp,
                    template: "inline HTML",
                    html_path: "",
                    source_type: "literal",
                    inline_html: inlineLitMatch[1],
                    label: `${rp} (inline HTML)`
                  });
                }
              }
            }
          }
        }

        const routeOrder = { "/dashboard": 0, "/overview": 1, "/settings": 2, "/": 3 };
        routesFound.sort((a, b) => {
          const oa = (a.route in routeOrder) ? routeOrder[a.route] : 10;
          const ob = (b.route in routeOrder) ? routeOrder[b.route] : 10;
          if (oa !== ob) return oa - ob;
          return a.route.localeCompare(b.route);
        });

        if (routesFound.length === 0) {
          // Fallback: if no explicit route block matched, link any .html files uploaded in workspace
          const uploadedHtmls = filesArr.filter(f => String(f.path || "").toLowerCase().endsWith(".html"));
          if (uploadedHtmls.length > 0) {
            uploadedHtmls.forEach(hf => {
              const bName = hf.name.replace(/\.html?$/i, "").toLowerCase();
              const inferredRoute = (bName === "index" || bName === "login") ? "/" : `/${bName}`;
              routesFound.push({
                route: inferredRoute,
                template: hf.name,
                html_path: normalizeRelPath(hf.path),
                source_type: "file",
                inline_html: "",
                label: `${inferredRoute} (${normalizeRelPath(hf.path)})`
              });
            });
          } else {
            // Nothing detected: neutral root route without a template (no file is generated for it).
            routesFound.push({
              route: "/",
              template: "",
              html_path: "",
              source_type: "none",
              inline_html: "",
              label: "/ (no HTML route detected)"
            });
          }
        }
        return routesFound;
      });

      window.scanPythonWorkspaceDependencies = simideBind__("scanPythonWorkspaceDependencies", function(pySource, pyFolder, swFiles) {
        const src = String(pySource || "");
        const filesArr = Array.isArray(swFiles) ? swFiles : (getServerWs().files || []);
        const deps = [];
        const seen = new Set();
        const depRegex = /['"]([^'"\n]+\.(?:json|csv|yaml|yml|ini|sql|db|css|js))['"]/gi;
        let m;
        while ((m = depRegex.exec(src)) !== null) {
          const rawDep = (m[1] || "").trim();
          if (!rawDep || rawDep.startsWith("http://") || rawDep.startsWith("https://") || rawDep.startsWith("//") || rawDep.startsWith("*.")) continue;
          if (/[{}%<>]/.test(rawDep)) continue;
          if (seen.has(rawDep)) continue;
          seen.add(rawDep);
          const matched = resolveWorkspaceFileLinkInBrowser(rawDep, pyFolder, filesArr, "");
          deps.push({
            requested: rawDep,
            resolved_path: matched ? normalizeRelPath(matched.path) : "",
            status: matched ? "linked" : "runtime_or_missing"
          });
        }
        return deps;
      });

      // Neutral, offline placeholder for a template that a route renders but that is missing in the workspace.
      function buildMissingTemplatePlaceholder(routeItem, mainPy) {
        const tplPath = normalizeRelPath(routeItem && routeItem.html_path) || "(unknown)";
        const route = (routeItem && routeItem.route) || "/";
        return [
          "<!DOCTYPE html>",
          "<html lang=\"en\">",
          "<head>",
          "  <meta charset=\"utf-8\">",
          "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
          `  <title>Template missing: ${escH(tplPath)}</title>`,
          "  <style>body{margin:0;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#0f172a;color:#e2e8f0}main{max-width:760px;border:1px dashed #f59e0b;border-radius:12px;padding:20px;background:#111827}code{color:#fbbf24}</style>",
          "</head>",
          "<body>",
          "  <main>",
          "    <h1>Template missing</h1>",
          `    <p>Route <code>${escH(route)}</code> in <code>${escH(mainPy || "(main file)")}</code> renders <code>${escH(tplPath)}</code>, but this file was not found in the server workspace.</p>`,
          "    <p>SimIDE created this neutral placeholder so the route can be previewed. Replace it with your own template — SimIDE never overwrites an existing template.</p>",
          "  </main>",
          "</body>",
          "</html>",
          ""
        ].join("\n");
      }

      // Link & Match for the selected main .py. Never overwrites an existing workspace file:
      //  - templates found in the workspace            -> "kept existing" (linked as-is)
      //  - templates missing                           -> neutral offline placeholder ("generated")
      //  - inline templates (render_template_string / *_TEMPLATE strings) -> previewed from the inline
      //    string only; nothing is written to templates/*.html
      // bridgeData = confirmed response of POST /sim/server/set_main_py (bridge already generated missing
      // templates on disk). Without it (bridge unreachable) the browser generates the placeholders.
      window.autoDiscoverAndGenerateHtmlForMainPy = simideBind__("autoDiscoverAndGenerateHtmlForMainPy", async function(pyPath, bridgeData) {
        const sw = getServerWs();
        const fp = normalizeRelPath(pyPath || sw.main_py || "");
        const result = { routes: [], generatedNames: [], keptNames: [], inlineRoutes: [], dependencies: [], needsRefresh: false };
        if (!fp) return result;

        const pyFileObj = (sw.files || []).find(f => normalizeRelPath(f.path) === fp);
        const pySource = (pyFileObj && pyFileObj.content) || "";
        const pyFolder = normalizeRelPath((pyFileObj && pyFileObj.folder) || "");

        let discoveredRoutes = discoverPythonHtmlRoutesAndTemplates(pySource, pyFolder, sw.files);
        let discoveredDeps = scanPythonWorkspaceDependencies(pySource, pyFolder, sw.files);
        const pushUnique = (arr, v) => { if (v && !arr.includes(v)) arr.push(v); };

        function addWorkspaceFileIfMissing(relPath, content) {
          const cleanPath = normalizeRelPath(relPath);
          if (!cleanPath) return false;
          if ((sw.files || []).some(x => normalizeRelPath(x.path) === cleanPath)) return false; // never overwrite
          const parts = cleanPath.split("/");
          const fName = parts.pop();
          const fFolder = parts.join("/");
          if (fFolder) {
            let acc = "";
            for (const seg of fFolder.split("/")) {
              acc = acc ? `${acc}/${seg}` : seg;
              if (!sw.folders.includes(acc)) sw.folders.push(acc);
            }
            sw.expanded_folders = sw.expanded_folders || {};
            sw.expanded_folders[fFolder] = true;
          }
          sw.files.push({ path: cleanPath, name: fName, folder: fFolder, content: content || "", updated_at: Date.now() });
          return true;
        }

        discoveredRoutes.forEach(r => {
          if (r.source_type === "inline" || r.source_type === "literal") pushUnique(result.inlineRoutes, r.route);
        });

        if (bridgeData && typeof bridgeData === "object") {
          (Array.isArray(bridgeData.generated_files) ? bridgeData.generated_files : []).forEach(gf => {
            const gPath = normalizeRelPath(typeof gf === "string" ? gf : (gf && gf.path));
            if (!gPath) return;
            pushUnique(result.generatedNames, gPath);
            const gContent = (gf && typeof gf === "object" && typeof gf.content === "string") ? gf.content : null;
            if (gContent !== null) addWorkspaceFileIfMissing(gPath, gContent);
            else if (!(sw.files || []).some(x => normalizeRelPath(x.path) === gPath)) result.needsRefresh = true;
          });
          (Array.isArray(bridgeData.kept_existing) ? bridgeData.kept_existing : []).forEach(k => {
            pushUnique(result.keptNames, normalizeRelPath(typeof k === "string" ? k : (k && k.path)));
          });
          if (Array.isArray(bridgeData.routes) && bridgeData.routes.length > 0) {
            discoveredRoutes = bridgeData.routes.map(br => {
              const local = discoveredRoutes.find(x => x.route === br.route) || {};
              const htmlPath = normalizeRelPath(br.html_path || local.html_path || (br.template ? `templates/${br.template}` : ""));
              return {
                route: br.route,
                template: br.template || local.template || "",
                html_path: htmlPath,
                source_type: br.source_type || local.source_type || "file",
                template_var: br.template_var || local.template_var || "",
                inline_html: local.inline_html || "",
                label: br.label || local.label || `${br.route} (${htmlPath || br.template || "inline"})`
              };
            });
          }
          if (Array.isArray(bridgeData.dependencies)) discoveredDeps = bridgeData.dependencies;
        } else {
          // Browser fallback (bridge unreachable)
          for (const rItem of discoveredRoutes) {
            if (rItem.source_type !== "file" || !rItem.html_path) continue;
            const matchedObj = resolveWorkspaceFileLinkInBrowser(rItem.html_path, pyFolder, sw.files, "");
            if (matchedObj) {
              rItem.html_path = normalizeRelPath(matchedObj.path);
              rItem.label = `${rItem.route} (${rItem.html_path})`;
              pushUnique(result.keptNames, rItem.html_path);
            } else if (addWorkspaceFileIfMissing(rItem.html_path, buildMissingTemplatePlaceholder(rItem, fp))) {
              pushUnique(result.generatedNames, normalizeRelPath(rItem.html_path));
            }
          }
        }

        sw.discovered_routes = discoveredRoutes;
        sw.discovered_dependencies = discoveredDeps;
        simState._serverBridgeEntryRoute = "";
        if (!discoveredRoutes.some(r => r.route === sw.entry_route)) {
          sw.entry_route = discoveredRoutes[0]?.route || "/";
        }
        result.routes = discoveredRoutes;
        result.dependencies = discoveredDeps;
        return result;
      });

      function serverFileTimestampMs(f) {
        const raw = Number((f && (f.mtime ?? f.mtime_ms ?? f.modified ?? f.updated_at)) || 0);
        if (!raw || !isFinite(raw)) return 0;
        return raw < 1e12 ? raw * 1000 : raw; // seconds -> ms
      }

      // Merge GET /sim/server/workspace into the browser copy (never a blind replace):
      //  - files on both sides: newer wins (bridge mtime vs. local updated_at; without timestamps a local
      //    edit made after the last successful sync wins, otherwise the disk copy wins)
      //  - local-only files are kept; bridge-only files are added
      //  - main_py / entry_route come from the bridge (it is the only authority for main_py)
      let _serverHydrateInFlight = null;
      async function hydrateServerWorkspaceFromBridge() {
        if (_serverHydrateInFlight) return _serverHydrateInFlight;
        _serverHydrateInFlight = (async () => {
          const res = await serverBridgeRequest("/sim/server/workspace");
          if (!res.ok) {
            if (!res.offline) {
              appendServerConsole(`⚠️ Could not read server_workspace/ from the bridge: ${res.error}`);
            } else if (!simState._serverOfflineNoticeShown) {
              simState._serverOfflineNoticeShown = true;
              appendServerConsole("ℹ️ SimIDE bridge not reachable — working on the browser copy of the server workspace (Embedded Preview only).");
            }
            return false;
          }
          const data = res.data || {};
          const sw = getServerWs();
          const isHidden = (p) => p.split("/").some(seg => seg.startsWith("."));
          const folderSet = new Set((sw.folders || []).map(normalizeRelPath).filter(Boolean));
          const addFolderChain = (folder) => {
            let acc = "";
            for (const seg of normalizeRelPath(folder).split("/").filter(Boolean)) {
              acc = acc ? `${acc}/${seg}` : seg;
              folderSet.add(acc);
            }
          };
          if (Array.isArray(data.folders)) {
            data.folders.forEach(f => { const p = normalizeRelPath(f); if (p && !isHidden(p)) addFolderChain(p); });
          }

          const lastSync = Number(sw.last_synced_at || 0);
          const localByPath = new Map((sw.files || []).map(f => [normalizeRelPath(f.path), f]));
          const merged = [];
          const seen = new Set();
          const keptLocal = [];
          let added = 0;
          let updated = 0;
          if (Array.isArray(data.files)) {
            data.files.forEach(rf => {
              const rPath = normalizeRelPath(rf && rf.path);
              if (!rPath || seen.has(rPath) || isHidden(rPath)) return;
              seen.add(rPath);
              const parts = rPath.split("/");
              const fName = parts.pop();
              const fFolder = parts.join("/");
              if (fFolder) addFolderChain(fFolder);
              const remoteContent = typeof rf.content === "string" ? rf.content : "";
              const rt = serverFileTimestampMs(rf);
              const local = localByPath.get(rPath);
              if (!local) {
                merged.push({ path: rPath, name: fName, folder: fFolder, content: remoteContent, updated_at: rt });
                added++;
                return;
              }
              if ((local.content || "") === remoteContent) {
                merged.push(local);
                return;
              }
              const lt = Number(local.updated_at || 0);
              const keepLocal = (lt && rt) ? lt > rt : (lt > 0 && lt > lastSync);
              if (keepLocal) {
                keptLocal.push(rPath);
              } else {
                local.content = remoteContent;
                local.updated_at = rt;
                updated++;
              }
              local.path = rPath;
              local.name = fName;
              local.folder = fFolder;
              merged.push(local);
            });
          }
          const localOnly = [];
          (sw.files || []).forEach(f => {
            const p = normalizeRelPath(f.path);
            if (!p || seen.has(p)) return;
            seen.add(p);
            merged.push(f);
            localOnly.push(p);
            if (normalizeRelPath(f.folder)) addFolderChain(f.folder);
          });
          sw.files = merged;
          sw.folders = Array.from(folderSet).sort();

          if (typeof data.main_py === "string") {
            const bridgeMain = normalizeRelPath(data.main_py);
            const prevMain = normalizeRelPath(sw.main_py || "");
            if (prevMain && prevMain !== bridgeMain) {
              appendServerConsole(bridgeMain
                ? `ℹ️ Main Python file taken from server workspace: ${bridgeMain} (browser copy had ${prevMain}).`
                : `ℹ️ Main Python file '${prevMain}' is not confirmed by the bridge — no main file selected. Use 🎯 Set Main.`);
            }
            sw.main_py = bridgeMain; // simide-main-py: mirror-bridge (value persisted by 🎯 Set Main)
          }
          if (typeof data.entry_route === "string" && data.entry_route.trim()) {
            sw.entry_route = normalizeEntryRoute(data.entry_route);
            simState._serverBridgeEntryRoute = sw.entry_route;
          }
          if (!sw.editing_file || !sw.files.some(f => f.path === sw.editing_file)) {
            sw.editing_file = (sw.main_py && sw.files.some(f => f.path === sw.main_py)) ? sw.main_py : "";
          }
          if (added || updated || keptLocal.length || localOnly.length) {
            appendServerConsole(`🔄 Server workspace merged with disk: ${added} added, ${updated} updated from disk` +
              (keptLocal.length ? `, newer browser copy kept: ${keptLocal.join(", ")}` : "") +
              (localOnly.length ? `, browser-only (not on disk yet — 💾 Save to write): ${localOnly.join(", ")}` : ""));
          }

          const wasRunning = !!simState.serverRunning;
          if (typeof data.dashboard_running === "boolean") {
            simState.serverRunning = data.dashboard_running;
            simState.dashboardRunning = data.dashboard_running;
            if (data.dashboard_running) {
              simState._serverBridgeLiveReachable = true;
              if (data.dashboard_url) simState.dashboardUrl = data.dashboard_url;
            }
          }
          saveTreeToLocalStorage();
          renderServerTabWorkspace();
          if (!wasRunning && simState.serverRunning) reloadRunningServerIframe();
          if (wasRunning && !simState.serverRunning) stopServerPreviewStateFeed();
          return true;
        })();
        try {
          return await _serverHydrateInFlight;
        } finally {
          _serverHydrateInFlight = null;
        }
      }

      // P120: a running BLE dashboard (src/04d) owns the Server tab until it is stopped
      window.simideBleStatusChanged = simideBind__("simideBleStatusChanged", function (on, name) {
        // P130: the Server ▶ / ⋮ floating buttons must not cover the BLE dashboard's own header (its Connect button);
        // the BLE dashboard has its own ⏹ Stop.
        document.getElementById("serverFloatingControls")?.classList.toggle("hidden", !!on);
        const navDot = document.getElementById("navServerStateDot");
        if (navDot && !simState.serverRunning) {
          navDot.className = on ? "w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]" : "w-2 h-2 rounded-full bg-slate-600";
          navDot.title = on ? `BLE dashboard running (virtual ${name || "ESP32"})` : "Server stopped";
        }
      });
      function updateServerFloatingAndHeaderUi() {
        const sw = getServerWs();
        const isRun = !!simState.serverRunning;
        const port = sw.port || 5050;
        const route = normalizeEntryRoute(sw.entry_route);
        const mainPy = sw.main_py || "(no main file)";
        const hasMain = !!sw.main_py;
        const fullUrl = `http://127.0.0.1:${port}${route}`;

        const btnPlayStop = document.getElementById("btnServerPlayStop");
        const svgPlay = document.getElementById("svgPlayServerIcon");
        const svgStop = document.getElementById("svgStopServerIcon");
        const flDot = document.getElementById("serverFloatingDot");
        const flLbl = document.getElementById("serverFloatingLabel");
        const flMain = document.getElementById("serverFloatingMainPy");
        const btnReload = document.getElementById("btnServerFloatingReload");
        const lnkExt = document.getElementById("linkServerFloatingExternal");

        const navDot = document.getElementById("navServerStateDot");
        const hdrDot = document.getElementById("hdrServerDot");
        const hdrTxt = document.getElementById("hdrServerText");
        const cfgView = document.getElementById("serverWorkspaceConfigView");
        const liveView = document.getElementById("serverLiveDashboardView");

        if (flMain) flMain.textContent = `${mainPy} (:${port})`;
        if (lnkExt) lnkExt.href = fullUrl;

        if (isRun) {
          if (btnPlayStop) {
            btnPlayStop.className = "w-11 h-11 rounded-full bg-[#374151] hover:bg-[#dc2626] border-2 border-[#ef4444] active:scale-95 text-white shadow-lg shadow-black/60 flex items-center justify-center transition focus:outline-none cursor-pointer";
            btnPlayStop.title = `Stop Python Server (${mainPy} on Port ${port}) & Return to File Structure`;
          }
          if (svgPlay) svgPlay.classList.add("hidden");
          if (svgStop) svgStop.classList.remove("hidden");
          if (flDot) flDot.className = "w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse";
          if (flLbl) {
            flLbl.textContent = "RUNNING";
            flLbl.className = "font-bold text-emerald-300";
          }
          if (btnReload) btnReload.classList.remove("hidden");
          if (lnkExt) lnkExt.classList.remove("hidden");

          if (navDot) {
            navDot.className = "w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]";
            navDot.title = `Python Server RUNNING (${mainPy} on Port ${port})`;
          }
          if (hdrDot) hdrDot.className = "w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]";
          if (hdrTxt) hdrTxt.innerHTML = `🟢 Server: <span class="text-emerald-300 font-bold">${escH(mainPy)}</span> (<span id="lblActiveDashPort">Port ${escH(port)}</span>)`;

          // Switch entire Server tab to Full-Screen Live Python Dashboard View!
          if (cfgView) {
            cfgView.classList.add("hidden");
            cfgView.classList.remove("flex");
          }
          if (liveView) {
            liveView.classList.remove("hidden");
            liveView.classList.add("flex");
          }
        } else {
          if (btnPlayStop) {
            btnPlayStop.className = "w-11 h-11 rounded-full bg-[#10b981] hover:bg-[#059669] border-2 border-[#34d399] active:scale-95 text-slate-950 shadow-lg shadow-black/60 flex items-center justify-center transition focus:outline-none cursor-pointer";
            btnPlayStop.title = hasMain
              ? `Start Python Server (${mainPy} on Port ${port})`
              : "Start blocked — no main Python file selected. Click 🎯 Set Main on a .py file first.";
          }
          if (svgPlay) svgPlay.classList.remove("hidden");
          if (svgStop) svgStop.classList.add("hidden");
          if (flDot) flDot.className = "w-2 h-2 rounded-full bg-slate-500";
          if (flLbl) {
            flLbl.textContent = "STOPPED";
            flLbl.className = "font-bold text-slate-300";
          }
          if (btnReload) btnReload.classList.add("hidden");
          if (lnkExt) lnkExt.classList.add("hidden");

          if (navDot) {
            navDot.className = "w-2 h-2 rounded-full bg-slate-500";
            navDot.title = "Python Server Status: Stopped";
          }
          if (hdrDot) hdrDot.className = "w-2 h-2 rounded-full bg-slate-500";
          if (hdrTxt) hdrTxt.innerHTML = `🐍 Server: Stopped (<span id="lblActiveDashPort">Port ${escH(port)}</span>)`;

          // Switch entire Server tab back to File & Folder Structure View!
          if (liveView) {
            liveView.classList.add("hidden");
            liveView.classList.remove("flex");
          }
          const bleOn = typeof simideBleDevice === "function" && !!simideBleDevice(); // P120
          if (cfgView && !bleOn) {
            cfgView.classList.remove("hidden");
            cfgView.classList.add("flex");
          }
        }
      }
      window.updateServerFloatingAndHeaderUi = simideBind__("updateServerFloatingAndHeaderUi", updateServerFloatingAndHeaderUi);

      window.renderServerTabWorkspace = simideBind__("renderServerTabWorkspace", function() {
        const sw = getServerWs();
        sw.folders = Array.from(new Set((sw.folders || []).map(normalizeRelPath).filter(Boolean))).sort();

        // Main Python File indicator. main_py is never auto-picked here: only 🎯 Set Main assigns it.
        // The select is a read-only indicator (disabled) so a stray keyboard/scroll change can never
        // trigger Set Main (template generation on disk + server restart) by accident.
        const pyFiles = (sw.files || []).filter(f => String(f.path || f.name).toLowerCase().endsWith(".py"));
        const curMain = normalizeRelPath(sw.main_py || "");
        const mainExists = !!curMain && pyFiles.some(f => normalizeRelPath(f.path) === curMain);
        const mainSelect = document.getElementById("serverMainPySelect");
        if (mainSelect) {
          const opts = [];
          if (!mainExists) opts.push(`<option value="" selected>(not set — 🎯 Set Main)</option>`);
          pyFiles.forEach(f => {
            const isSel = mainExists && normalizeRelPath(f.path) === curMain;
            opts.push(`<option value="${escA(f.path)}" ${isSel ? "selected" : ""}>🐍 ${escH(f.path)}</option>`);
          });
          mainSelect.innerHTML = opts.join("");
          mainSelect.value = mainExists ? curMain : "";
          mainSelect.disabled = true;
          mainSelect.classList.remove("cursor-pointer");
          mainSelect.classList.add("cursor-default");
          mainSelect.title = mainExists
            ? `Main Python file: ${curMain}. To change it, click 🎯 Set Main on another .py file in the tree or in the editor header.`
            : "No main Python file selected. Click 🎯 Set Main on a .py file in the tree or in the editor header.";
        }

        const portInput = document.getElementById("serverPortInput");
        if (portInput) portInput.value = sw.port || 5050;

        let routeSelect = document.getElementById("serverRouteInput");
        if (routeSelect && routeSelect.tagName !== "SELECT" && routeSelect.parentElement) {
          const newSel = document.createElement("select");
          newSel.id = "serverRouteInput";
          newSel.className = "min-w-[180px] bg-slate-900 border border-amber-500/50 rounded-lg px-2.5 py-1 text-xs mono text-amber-300 font-bold focus:outline-none focus:border-amber-400 cursor-pointer";
          newSel.title = "Select which HTML page / route from the active Main Python file to simulate";
          newSel.addEventListener("change", () => serverUpdatePortAndRoute());
          routeSelect.parentElement.replaceChild(newSel, routeSelect);
          routeSelect = newSel;
        }
        if (routeSelect) {
          // Entry Route dropdown: routes of the confirmed main file (refreshes after 🎯 Set Main).
          const activePyObj = mainExists ? (sw.files || []).find(f => normalizeRelPath(f.path) === curMain) : null;
          const activePySrc = (activePyObj && activePyObj.content) || "";
          const activePyFolder = normalizeRelPath((activePyObj && activePyObj.folder) || "");
          const routesList = discoverPythonHtmlRoutesAndTemplates(activePySrc, activePyFolder, sw.files);
          sw.discovered_routes = routesList;
          const shownRoutes = routesList.slice();
          if (!routesList.some(r => r.route === sw.entry_route)) {
            if (sw.entry_route && sw.entry_route === simState._serverBridgeEntryRoute) {
              // Entry route persisted by the bridge but not detectable in the browser: keep it, don't overwrite.
              shownRoutes.unshift({ route: sw.entry_route, label: `${sw.entry_route} (from server workspace)` });
            } else {
              sw.entry_route = routesList[0]?.route || "/";
            }
          }
          routeSelect.innerHTML = shownRoutes.map(r =>
            `<option value="${escA(r.route)}" ${r.route === sw.entry_route ? "selected" : ""}>🌐 ${escH(r.label || r.route)}</option>`
          ).join("");
          routeSelect.value = sw.entry_route;
        }

        const badgeCount = document.getElementById("badgeServerFileCount");
        if (badgeCount) badgeCount.textContent = `${sw.folders.length} folders · ${(sw.files || []).length} files`;

        const lblDest = document.getElementById("lblServerActiveFolder");
        if (lblDest) lblDest.textContent = sw.selected_folder ? `/${sw.selected_folder}/` : "/ (root)";

        // Render Hierarchical Folder & File Tree (no inline handlers: data-srv-action + one delegated listener)
        const treeEl = document.getElementById("serverTreeContainer");
        if (treeEl) {
          if (!treeEl.dataset.srvDelegated) {
            treeEl.dataset.srvDelegated = "1";
            treeEl.addEventListener("click", onServerTreeClick);
          }
          const rows = [];
          const rootSelected = (sw.selected_folder === "");

          // Root folder header row
          rows.push(`
            <div data-srv-action="select-folder" data-srv-path="" class="px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition ${rootSelected ? 'bg-amber-500/15 border-amber-500/50 text-amber-200' : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 text-slate-300'}">
              <div class="flex items-center gap-1.5 min-w-0">
                <span>📂</span>
                <span class="font-bold truncate">/ (Server Workspace Root)</span>
              </div>
              <span class="text-[9px] px-1.5 py-0.5 rounded bg-slate-950 text-slate-400">Root</span>
            </div>
          `);

          // Render Root-level files first
          const rootFiles = (sw.files || []).filter(f => !normalizeRelPath(f.folder));
          rootFiles.forEach(fileObj => {
            rows.push(buildServerFileRowHtml(fileObj, 0, sw));
          });

          // Render Subfolders & their files
          sw.folders.forEach(folderPath => {
            const depth = folderPath.split("/").length;
            const indentPx = depth * 12;
            const isSel = (sw.selected_folder === folderPath);
            const isExp = (sw.expanded_folders?.[folderPath] !== false);
            const folderFiles = (sw.files || []).filter(f => normalizeRelPath(f.folder) === folderPath);
            const fpA = escA(folderPath);
            const fpH = escH(folderPath);

            rows.push(`
              <div style="margin-left:${indentPx}px;" data-srv-action="select-folder" data-srv-path="${fpA}" class="px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1 cursor-pointer transition ${isSel ? 'bg-amber-500/15 border-amber-500/50 text-amber-200' : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 text-slate-200'}">
                <div class="flex items-center gap-1.5 min-w-0">
                  <button type="button" data-srv-action="toggle-folder" data-srv-path="${fpA}" class="w-4 text-center text-slate-400 hover:text-white font-bold">${isExp ? '▾' : '▸'}</button>
                  <span>📁</span>
                  <span class="font-bold truncate">${escH(folderPath.split('/').pop())}/</span>
                  <span class="text-[9px] text-slate-500">(${folderFiles.length})</span>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-srv-action="create-subfolder" data-srv-path="${fpA}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-amber-300" title="Create subfolder inside /${fpH}">+Dir</button>
                  <button type="button" data-srv-action="import-files" data-srv-path="${fpA}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-cyan-300" title="Import files into /${fpH}">+Files</button>
                  <button type="button" data-srv-action="delete-folder" data-srv-path="${fpA}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-rose-900/50 text-[9px] text-rose-300" title="Delete folder /${fpH}">🗑️</button>
                </div>
              </div>
            `);

            if (isExp) {
              if (folderFiles.length === 0) {
                rows.push(`
                  <div style="margin-left:${indentPx + 18}px;" class="px-2.5 py-1 text-[10px] text-slate-500 italic">
                    (Empty folder — click +Files or + New File to add dependencies)
                  </div>
                `);
              } else {
                folderFiles.forEach(fileObj => {
                  rows.push(buildServerFileRowHtml(fileObj, depth + 1, sw));
                });
              }
            }
          });

          treeEl.innerHTML = rows.join("");
        }

        // Update Right-Pane Code Editor for currently selected file
        if (!sw.editing_file || !sw.files.some(f => f.path === sw.editing_file)) {
          sw.editing_file = sw.main_py || (sw.files[0]?.path || "");
        }
        const activeFile = sw.files.find(f => f.path === sw.editing_file);
        const lblIcon = document.getElementById("lblServerEditorIcon");
        const lblPath = document.getElementById("lblServerEditorPath");
        const badgeMain = document.getElementById("badgeServerEditorMain");
        const btnSetMain = document.getElementById("btnServerEditorSetMain");
        const editorArea = document.getElementById("serverFileEditorArea");

        if (activeFile) {
          const isPy = activeFile.path.toLowerCase().endsWith(".py");
          const isMain = (activeFile.path === sw.main_py);
          if (lblIcon) lblIcon.textContent = getFileIconByPath(activeFile.path);
          if (lblPath) lblPath.textContent = activeFile.path;
          if (badgeMain) {
            if (isMain) badgeMain.classList.remove("hidden");
            else badgeMain.classList.add("hidden");
          }
          if (btnSetMain) {
            if (isPy && !isMain) btnSetMain.classList.remove("hidden");
            else btnSetMain.classList.add("hidden");
          }
          if (editorArea && document.activeElement !== editorArea) {
            editorArea.value = activeFile.content || "";
          }
        } else {
          if (lblPath) lblPath.textContent = "(No file selected)";
          if (badgeMain) badgeMain.classList.add("hidden");
          if (btnSetMain) btnSetMain.classList.add("hidden");
          if (editorArea) editorArea.value = "";
        }

        // Ensure #serverFileEditorArea has .simide-code-box + line gutter + floating maximize button even if HTML was cached
        if (editorArea) {
          editorArea.setAttribute("wrap", "off");
          if (!editorArea.classList.contains("simide-code-textarea")) {
            editorArea.className = "simide-code-textarea w-full flex-1 p-2.5 mono text-xs focus:outline-none";
          }
          if (!document.getElementById("gutter-serverFileEditorArea") && editorArea.parentElement) {
            const parentCol = editorArea.parentElement;
            const boxWrap = document.createElement("div");
            boxWrap.id = "serverCodeBoxWrap";
            boxWrap.className = "simide-code-box relative flex-1 min-h-[320px] rounded-lg overflow-hidden flex";
            const gutEl = document.createElement("div");
            gutEl.id = "gutter-serverFileEditorArea";
            gutEl.className = "simide-line-gutter mono select-none";
            gutEl.setAttribute("aria-hidden", "true");
            gutEl.textContent = "1";
            const innerWrap = document.createElement("div");
            innerWrap.className = "relative flex-1 min-w-0 flex flex-col";
            const maxBtn = document.createElement("button");
            maxBtn.type = "button";
            maxBtn.id = "btnServerMaxEditor";
            maxBtn.className = "fw-floating-expand-btn";
            maxBtn.title = "Maximize / Restore Server Code Editor (Esc)";
            maxBtn.innerHTML = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V6a2 2 0 0 1 2-2h3"/><path d="M15 4h3a2 2 0 0 1 2 2v3"/><path d="M4 15v3a2 2 0 0 0 2 2h3"/><path d="M15 20h3a2 2 0 0 0 2-2v-3"/></svg>`;
            maxBtn.onclick = () => toggleServerEditorMaximize();
            parentCol.insertBefore(boxWrap, editorArea);
            innerWrap.appendChild(editorArea);
            boxWrap.appendChild(gutEl);
            boxWrap.appendChild(innerWrap);
            boxWrap.appendChild(maxBtn);
            editorArea.addEventListener("scroll", () => {
              gutEl.scrollTop = editorArea.scrollTop;
            });
          }
          if (typeof syncCodeEditorGutter === "function") {
            syncCodeEditorGutter("serverFileEditorArea");
          }
        }

        if (editorArea && !editorArea.dataset.dynamicTargetBound) {
          editorArea.dataset.dynamicTargetBound = "1";
          let _srvEditTimer = null;
          editorArea.addEventListener("input", () => {
            const curSw = getServerWs();
            const curFile = (curSw.files || []).find(f => f.path === curSw.editing_file);
            if (curFile && curFile.content !== editorArea.value) {
              curFile.content = editorArea.value;
              curFile.updated_at = Date.now();
            }
            if (_srvEditTimer) clearTimeout(_srvEditTimer);
            _srvEditTimer = setTimeout(() => {
              if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
              if (typeof syncPresetSelectDropdownFromTree === "function") syncPresetSelectDropdownFromTree();
              if (typeof renderClusterCards === "function") renderClusterCards();
            }, 250);
          });
        }

        updateServerFloatingAndHeaderUi();
        if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
        if (typeof syncPresetSelectDropdownFromTree === "function") syncPresetSelectDropdownFromTree();
        if (typeof renderClusterCards === "function") renderClusterCards();
      });

      window.toggleServerEditorMaximize = simideBind__("toggleServerEditorMaximize", function() {
        simState.maximizedServerEditor = !simState.maximizedServerEditor;
        const isMax = Boolean(simState.maximizedServerEditor);
        const editorArea = document.getElementById("serverFileEditorArea");
        const boxWrap = document.getElementById("serverCodeBoxWrap") || editorArea?.closest(".simide-code-box");
        const rightCol = document.getElementById("serverColRightEditor") || boxWrap?.parentElement;
        const splitGrid = document.getElementById("serverWorkspaceSplitGrid") || rightCol?.parentElement;
        const leftCol = document.getElementById("serverColLeftTree") || (splitGrid ? splitGrid.firstElementChild : null);
        const consoleWrap = document.getElementById("serverConsoleCardWrap") || document.getElementById("serverConsoleOutput")?.parentElement;
        const btn = document.getElementById("btnServerMaxEditor");

        const expandSvg = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V6a2 2 0 0 1 2-2h3"/><path d="M15 4h3a2 2 0 0 1 2 2v3"/><path d="M4 15v3a2 2 0 0 0 2 2h3"/><path d="M15 20h3a2 2 0 0 0 2-2v-3"/></svg>`;
        const collapseSvg = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v3a2 2 0 0 1-2 2H4"/><path d="M15 4v3a2 2 0 0 0 2 2h3"/><path d="M4 15h3a2 2 0 0 1 2 2v3"/><path d="M20 15h-3a2 2 0 0 0-2 2v3"/></svg>`;

        if (isMax) {
          if (leftCol && leftCol !== rightCol) leftCol.classList.add("hidden");
          if (rightCol) {
            rightCol.classList.remove("lg:col-span-7");
            rightCol.classList.add("lg:col-span-12");
          }
          if (consoleWrap) consoleWrap.classList.add("hidden");
          if (btn) {
            btn.classList.add("fw-floating-expand-btn-active");
            btn.innerHTML = collapseSvg;
          }
        } else {
          if (leftCol && leftCol !== rightCol) leftCol.classList.remove("hidden");
          if (rightCol) {
            rightCol.classList.remove("lg:col-span-12");
            rightCol.classList.add("lg:col-span-7");
          }
          if (consoleWrap) consoleWrap.classList.remove("hidden");
          if (btn) {
            btn.classList.remove("fw-floating-expand-btn-active");
            btn.innerHTML = expandSvg;
          }
        }
        if (typeof syncCodeEditorGutter === "function") {
          setTimeout(() => syncCodeEditorGutter("serverFileEditorArea"), 15);
        }
      });

      function buildServerFileRowHtml(fileObj, depth, sw) {
        const indentPx = Math.max(8, depth * 14 + 8);
        const isEdit = (sw.editing_file === fileObj.path);
        const isMain = !!sw.main_py && (normalizeRelPath(sw.main_py) === normalizeRelPath(fileObj.path));
        const isPy = String(fileObj.path || "").toLowerCase().endsWith(".py");
        const icon = getFileIconByPath(fileObj.path);
        const sizeKb = ((fileObj.content || "").length / 1024).toFixed(1);
        const pA = escA(fileObj.path);
        const pH = escH(fileObj.path);

        return `
          <div style="margin-left:${indentPx}px;" data-srv-action="select-file" data-srv-path="${pA}" class="px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 cursor-pointer transition ${isEdit ? 'bg-cyan-500/15 border-cyan-500/60 text-white shadow-sm' : 'bg-slate-950/80 border-slate-800/80 hover:border-slate-700 text-slate-300'}">
            <div class="flex items-center gap-1.5 min-w-0">
              <span>${icon}</span>
              <span class="truncate ${isMain ? 'font-bold text-emerald-300' : (isEdit ? 'font-bold text-cyan-200' : '')}" title="${pA}">${escH(fileObj.name || String(fileObj.path || "").split("/").pop())}</span>
              <span class="text-[9px] text-slate-500 shrink-0">${sizeKb}KB</span>
              ${isMain ? `<span class="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[8px] font-bold shrink-0">★ MAIN .PY</span>` : ''}
            </div>
            <div class="flex items-center gap-1 shrink-0">
              ${/\.html?$/i.test(String(fileObj.path || "")) && /navigator\.bluetooth/.test(String(fileObj.content || "")) ? `<button type="button" data-srv-action="ble-run" data-srv-path="${pA}" class="px-1.5 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/30 text-sky-200 border border-sky-500/40 text-[9px] font-bold cursor-pointer" title="Run this Web Bluetooth dashboard against a virtual BLE device built from the node's main firmware (no PC server, offline)">📡 BLE</button>` : ''}
              ${isPy ? `<button type="button" data-srv-action="set-main" data-srv-path="${pA}" class="px-1.5 py-0.5 rounded ${isMain ? 'bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 border border-emerald-400/50' : 'bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30'} text-[9px] font-bold cursor-pointer" title="Set ${pH} as Main Python file, link its HTML templates and refresh the Entry Route list">🎯 Set Main</button>` : ''}
              <button type="button" data-srv-action="delete-file" data-srv-path="${pA}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-rose-900/50 text-[9px] text-rose-300 cursor-pointer" title="Delete ${pH}">🗑️</button>
            </div>
          </div>
        `;
      }

      // One delegated click listener for the whole server tree (bound once on #serverTreeContainer).
      function onServerTreeClick(ev) {
        const el = (ev.target && ev.target.closest) ? ev.target.closest("[data-srv-action]") : null;
        if (!el || !ev.currentTarget.contains(el)) return;
        ev.stopPropagation();
        const action = el.getAttribute("data-srv-action");
        const p = el.getAttribute("data-srv-path") || "";
        switch (action) {
          case "select-folder": serverSelectFolder(p); break;
          case "toggle-folder": serverToggleFolderExpand(p); break;
          case "create-subfolder": serverCreateSubfolder(p); break;
          case "import-files": serverTriggerImportFiles(p); break;
          case "delete-folder": serverDeleteFolder(p); break;
          case "select-file": serverSelectFile(p); break;
          case "set-main": serverSetMainPy(p); break;
          case "ble-run": serverOpenBleDashboard(p); break;
          case "delete-file": serverDeleteFile(p); break;
          default: break;
        }
      }

      // BLE-1 (P119): a Web Bluetooth dashboard (.html) runs against the virtual BLE peripheral of the active node's
      // main firmware (src/04d) — no Python server needed.
      window.serverOpenBleDashboard = simideBind__("serverOpenBleDashboard", function(filePath) {
        const sw = getServerWs();
        const f = (sw.files || []).find(x => normalizeRelPath(x.path) === normalizeRelPath(filePath));
        if (!f || typeof simideOpenBleDashboard !== "function") return null;
        const node = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id) || (simState.projectTree?.nodes || [])[0];
        return simideOpenBleDashboard(f.content || "", (node && node.ino_content) || "", f.path,
          { filename: String((node && node.ino_file) || "ble_firmware.ino").split(/[\\/]/).pop(), board: (node && node.board_id) || "" }); // P132: firmware twin
      });

      window.serverSelectFolder = simideBind__("serverSelectFolder", function(folderPath) {
        const sw = getServerWs();
        sw.selected_folder = normalizeRelPath(folderPath);
        saveTreeToLocalStorage();
        renderServerTabWorkspace();
      });

      window.serverToggleFolderExpand = simideBind__("serverToggleFolderExpand", function(folderPath) {
        const sw = getServerWs();
        const fp = normalizeRelPath(folderPath);
        sw.expanded_folders = sw.expanded_folders || {};
        sw.expanded_folders[fp] = (sw.expanded_folders[fp] === false);
        saveTreeToLocalStorage();
        renderServerTabWorkspace();
      });

      window.serverCreateSubfolder = simideBind__("serverCreateSubfolder", function(parentFolder, explicitName) {
        const sw = getServerWs();
        const baseFolder = (typeof parentFolder === "string") ? normalizeRelPath(parentFolder) : normalizeRelPath(sw.selected_folder);
        const rawName = explicitName || window.prompt(
          baseFolder ? `Create new subfolder inside /${baseFolder}/:` : "Create new subfolder in Server Workspace root (/):",
          "new_folder"
        );
        if (!rawName || !rawName.trim()) return null;
        const cleanSub = simideSafeRelPath(rawName.trim());
        if (!cleanSub) {
          showToast("⚠️ Invalid folder name (absolute paths and '..' are not allowed)", "warn");
          return null;
        }
        const fullFolder = baseFolder ? `${baseFolder}/${cleanSub}` : cleanSub;
        let acc = "";
        for (const seg of fullFolder.split("/")) {
          acc = acc ? `${acc}/${seg}` : seg;
          if (!sw.folders.includes(acc)) sw.folders.push(acc);
        }
        sw.expanded_folders = sw.expanded_folders || {};
        sw.expanded_folders[fullFolder] = true;
        sw.selected_folder = fullFolder;
        syncServerWorkspaceToBridge(true);
        renderServerTabWorkspace();
        showToast(`📁 Created subfolder /${fullFolder}/`, "success");
        return fullFolder;
      });

      window.serverCreateBlankFile = function(targetFolder, explicitFilename, initialContent) {
        const sw = getServerWs();
        const destFolder = (typeof targetFolder === "string") ? normalizeRelPath(targetFolder) : normalizeRelPath(sw.selected_folder);
        const rawName = explicitFilename || window.prompt(
          destFolder ? `Enter new filename inside /${destFolder}/ (e.g. app.py, index.html, style.css, config.json):` : "Enter new filename in Root (/) (e.g. app.py, server.py, config.json):",
          "app.py"
        );
        if (!rawName || !rawName.trim()) return null;
        const cleanName = simideSafeRelPath(rawName.trim());
        if (!cleanName) {
          showToast("⚠️ Invalid file name (absolute paths and '..' are not allowed)", "warn");
          return null;
        }
        const fullPath = normalizeRelPath(destFolder ? `${destFolder}/${cleanName}` : cleanName);
        const existing = sw.files.find(f => normalizeRelPath(f.path) === fullPath);
        if (existing) {
          // Never overwrite an existing file: just open it.
          sw.editing_file = existing.path;
          saveTreeToLocalStorage();
          renderServerTabWorkspace();
          showToast(`ℹ️ ${fullPath} already exists — opened it (not overwritten)`, "info");
          return existing.path;
        }
        const parts = fullPath.split("/");
        const fName = parts.pop();
        const fFolder = parts.join("/");
        if (fFolder) {
          let acc = "";
          for (const seg of fFolder.split("/")) {
            acc = acc ? `${acc}/${seg}` : seg;
            if (!sw.folders.includes(acc)) sw.folders.push(acc);
          }
        }
        let defaultText = initialContent;
        if (typeof defaultText !== "string") {
          if (fName.toLowerCase().endsWith(".py")) {
            defaultText = [
              `# ${fullPath} — Python web server`,
              "from flask import Flask",
              "",
              "app = Flask(__name__)",
              "",
              "@app.route('/')",
              "def index():",
              `    return '<h1>Running: ${fullPath.replace(/'/g, "")}</h1>'`,
              "",
              "if __name__ == '__main__':",
              `    app.run(host='127.0.0.1', port=${sw.port || 5050})`
            ].join("\n");
          } else if (fName.toLowerCase().endsWith(".json")) {
            defaultText = JSON.stringify({ name: fName }, null, 2);
          } else {
            defaultText = "";
          }
        }
        sw.files.push({ path: fullPath, name: fName, folder: fFolder, content: defaultText, updated_at: Date.now() });
        sw.editing_file = fullPath;
        syncServerWorkspaceToBridge(true);
        renderServerTabWorkspace();
        showToast(`📄 Created file ${fullPath}`, "success");
        if (fName.toLowerCase().endsWith(".py") && !sw.main_py) {
          appendServerConsole(`ℹ️ ${fullPath} created. No main Python file is selected yet — click 🎯 Set Main to use it as the server entry point.`);
        }
        return fullPath;
      };

      window.serverTriggerImportFiles = simideBind__("serverTriggerImportFiles", function(targetFolder) {
        const sw = getServerWs();
        if (typeof targetFolder === "string") {
          sw.selected_folder = normalizeRelPath(targetFolder);
        }
        const inp = document.getElementById("inputServerMultiFiles");
        if (inp) {
          inp.value = "";
          inp.click();
        }
      });

      window.serverTriggerImportFolder = function() {
        const inp = document.getElementById("inputServerFolderUpload");
        if (inp) {
          inp.value = "";
          inp.click();
        }
      };

      document.getElementById("inputServerMultiFiles")?.addEventListener("change", async (e) => {
        const fileList = Array.from(e.target.files || []);
        if (fileList.length === 0) return;
        const sw = getServerWs();
        const destFolder = normalizeRelPath(sw.selected_folder);
        let lastPath = "";
        const replaced = [];
        let importedPy = 0;
        for (const f of fileList) {
          const safeName = simideSafeRelPath(f.name);
          if (!safeName) continue;
          const content = await f.text();
          const fullPath = normalizeRelPath(destFolder ? `${destFolder}/${safeName}` : safeName);
          const parts = fullPath.split("/");
          const fName = parts.pop();
          const fFolder = parts.join("/");
          if (fFolder && !sw.folders.includes(fFolder)) sw.folders.push(fFolder);
          const existing = sw.files.find(x => normalizeRelPath(x.path) === fullPath);
          if (existing) {
            existing.content = content;
            existing.updated_at = Date.now();
            replaced.push(fullPath);
          } else {
            sw.files.push({ path: fullPath, name: fName, folder: fFolder, content, updated_at: Date.now() });
          }
          lastPath = fullPath;
          if (fName.toLowerCase().endsWith(".py")) importedPy++;
        }
        if (lastPath) sw.editing_file = lastPath;
        await syncServerWorkspaceToBridge(true);
        renderServerTabWorkspace();
        if (replaced.length) appendServerConsole(`📥 Import replaced existing file(s): ${replaced.join(", ")}`);
        if (importedPy && !sw.main_py) appendServerConsole("ℹ️ No main Python file selected — click 🎯 Set Main on the .py file that starts your server.");
        showToast(`📂 Imported ${fileList.length} file(s) into /${destFolder || ""}`, "success");
      });

      document.getElementById("inputServerFolderUpload")?.addEventListener("change", async (e) => {
        const fileList = Array.from(e.target.files || []);
        if (fileList.length === 0) return;
        const sw = getServerWs();
        let importedCount = 0;
        let firstPy = "";
        for (const f of fileList) {
          const rel = simideSafeRelPath(f.webkitRelativePath || f.name);
          if (!rel) continue;
          const parts = rel.split("/");
          // Strip top-level wrapper folder if importing a project folder
          if (parts.length > 1) parts.shift();
          // Skip hidden files/folders (.git, .simide, .DS_Store, ...)
          if (parts.some(seg => seg.startsWith("."))) continue;
          const finalPath = parts.join("/");
          if (!finalPath) continue;
          const content = await f.text();
          const fName = parts.pop();
          const fFolder = parts.join("/");
          if (fFolder) {
            // Register all parent folders along the path
            let acc = "";
            for (const s of fFolder.split("/")) {
              acc = acc ? `${acc}/${s}` : s;
              if (!sw.folders.includes(acc)) sw.folders.push(acc);
            }
          }
          const existing = sw.files.find(x => normalizeRelPath(x.path) === finalPath);
          if (existing) {
            existing.content = content;
            existing.updated_at = Date.now();
          } else {
            sw.files.push({ path: finalPath, name: fName, folder: fFolder, content, updated_at: Date.now() });
          }
          if (!firstPy && fName.toLowerCase().endsWith(".py")) firstPy = finalPath;
          importedCount++;
        }
        // Open the first .py in the editor, but never make it the main file automatically.
        if (firstPy) sw.editing_file = firstPy;
        await syncServerWorkspaceToBridge(true);
        renderServerTabWorkspace();
        if (firstPy && !sw.main_py) appendServerConsole("ℹ️ Folder imported. No main Python file selected — click 🎯 Set Main on the .py file that starts your server.");
        showToast(`📦 Imported ${importedCount} files & folder structure into Server Workspace!`, "success");
      });

      window.serverSelectFile = simideBind__("serverSelectFile", function(filePath) {
        const sw = getServerWs();
        // Auto-save current editor content before switching files
        const editorArea = document.getElementById("serverFileEditorArea");
        if (editorArea && sw.editing_file) {
          const prevFile = sw.files.find(f => f.path === sw.editing_file);
          if (prevFile && prevFile.content !== editorArea.value) {
            prevFile.content = editorArea.value;
            prevFile.updated_at = Date.now();
          }
        }
        sw.editing_file = normalizeRelPath(filePath);
        const fObj = sw.files.find(f => f.path === sw.editing_file);
        if (fObj && editorArea) {
          editorArea.value = fObj.content || "";
        }
        saveTreeToLocalStorage();
        renderServerTabWorkspace();
      });

      function flushServerEditorBuffer(sw) {
        const editorArea = document.getElementById("serverFileEditorArea");
        if (!editorArea || !sw.editing_file) return;
        const f = (sw.files || []).find(x => x.path === sw.editing_file);
        if (f && f.content !== editorArea.value) {
          f.content = editorArea.value;
          f.updated_at = Date.now();
        }
      }

      // 🎯 Set Main — the ONLY place that assigns sw.main_py. The bridge (POST /sim/server/set_main_py) must
      // confirm first; only when the bridge is unreachable is the choice kept in the browser copy.
      let _serverSetMainInFlight = false;
      window.serverSetMainPy = simideBind__("serverSetMainPy", async function(filePath) {
        const sw = getServerWs();
        const fp = normalizeRelPath(filePath);
        if (!fp || !fp.toLowerCase().endsWith(".py")) {
          showToast("⚠️ Only Python (.py) files can be set as the main file", "warn");
          return false;
        }
        const pyFileObj = (sw.files || []).find(f => normalizeRelPath(f.path) === fp);
        if (!pyFileObj) {
          showToast(`⚠️ ${fp} is not in the server workspace`, "warn");
          return false;
        }
        if (_serverSetMainInFlight) {
          showToast("⏳ Set Main is already in progress…", "info");
          return false;
        }
        _serverSetMainInFlight = true;
        try {
          flushServerEditorBuffer(sw);
          appendServerConsole(`🎯 Set Main requested: ${fp}`);

          // 1) write the latest browser copy to disk, 2) ask the bridge to set main_py (404 if file missing)
          const syncRes = await syncServerWorkspaceToBridge(true);
          let bridgeData = null;
          if (syncRes.ok) {
            const res = await serverBridgeRequest("/sim/server/set_main_py", { main_py: fp, py_content: pyFileObj.content || "" });
            if (res.ok) {
              bridgeData = res.data || {};
            } else if (!res.offline) {
              appendServerConsole(`❌ Set Main rejected by the bridge (HTTP ${res.status}): ${res.error}. Main Python file unchanged${sw.main_py ? ` (${sw.main_py})` : " (none selected)"}.`);
              showToast(`❌ Set Main failed: ${res.error}`, "error");
              renderServerTabWorkspace();
              return false;
            }
          } else if (!syncRes.offline) {
            appendServerConsole(`❌ Set Main aborted: the workspace could not be written to disk (${syncRes.error}). Main Python file unchanged.`);
            showToast(`❌ Set Main failed: ${syncRes.error}`, "error");
            renderServerTabWorkspace();
            return false;
          }

          const confirmedMain = bridgeData && typeof bridgeData.main_py === "string" && bridgeData.main_py.trim()
            ? normalizeRelPath(bridgeData.main_py)
            : fp;
          sw.main_py = confirmedMain;
          sw.editing_file = confirmedMain;

          const disc = await autoDiscoverAndGenerateHtmlForMainPy(confirmedMain, bridgeData);
          saveTreeToLocalStorage();
          if (bridgeData && disc.needsRefresh) await hydrateServerWorkspaceFromBridge();
          renderServerTabWorkspace(); // refreshes the Entry Route dropdown

          const routeLabels = (disc.routes || []).map(r => r.label || r.route).join(" | ") || "(no HTML route detected)";
          const linkedDeps = (disc.dependencies || []).filter(d => d.status === "linked").map(d => `${d.requested} -> ${d.resolved_path}`);
          appendServerConsole(`🎯 Main Python file: ${confirmedMain} ${bridgeData ? "(confirmed by bridge)" : "(browser copy only — bridge not reachable)"} | Routes: [${routeLabels}]`);
          if (bridgeData && (bridgeData.template_folder || bridgeData.static_folder)) {
            appendServerConsole(`   template folder: ${bridgeData.template_folder || "-"} | static folder: ${bridgeData.static_folder || "-"}`);
          }
          appendServerConsole(`   kept existing: ${disc.keptNames.length ? disc.keptNames.join(", ") : "none"}`);
          appendServerConsole(`   generated (placeholder for missing template): ${disc.generatedNames.length ? disc.generatedNames.join(", ") : "none"}`);
          if (disc.inlineRoutes.length) appendServerConsole(`   inline templates (preview only, not written to disk): ${disc.inlineRoutes.join(", ")}`);
          if (linkedDeps.length) appendServerConsole(`   linked files: ${linkedDeps.join(", ")}`);
          showToast(`🎯 Main Python: ${confirmedMain} · ${(disc.routes || []).length} route(s)` + (bridgeData ? "" : " (bridge offline)"), bridgeData ? "success" : "warn");

          if (simState.serverRunning) {
            await startPythonServerWorkspace();
          }
          return true;
        } finally {
          _serverSetMainInFlight = false;
        }
      });

      // #serverMainPySelect is a disabled, read-only indicator; selection happens only via 🎯 Set Main.
      window.serverChangeMainPyFromDropdown = function() {
        showToast("ℹ️ Use 🎯 Set Main in the file tree or editor header to select the main Python file", "info");
        renderServerTabWorkspace();
      };

      window.serverSetActiveEditorFileAsMain = function() {
        const sw = getServerWs();
        if (sw.editing_file) serverSetMainPy(sw.editing_file);
      };

      function readServerPortAndRouteInputs(sw) {
        const pVal = parseInt(document.getElementById("serverPortInput")?.value || String(sw.port || 5050), 10);
        const rVal = document.getElementById("serverRouteInput")?.value || sw.entry_route || "/";
        sw.port = (pVal >= 1024 && pVal <= 65535) ? pVal : 5050;
        sw.entry_route = normalizeEntryRoute(rVal);
      }

      window.serverUpdatePortAndRoute = simideBind__("serverUpdatePortAndRoute", function() {
        const sw = getServerWs();
        readServerPortAndRouteInputs(sw);
        simState.dashboardUrl = `http://127.0.0.1:${sw.port}`;
        syncServerWorkspaceToBridge(true);
        updateServerFloatingAndHeaderUi();
        if (simState.serverRunning) {
          reloadRunningServerIframe();
        }
      });

      window.serverSaveCurrentFile = async function() {
        const sw = getServerWs();
        const editorArea = document.getElementById("serverFileEditorArea");
        if (!editorArea || !sw.editing_file) return false;
        const activeFile = sw.files.find(f => f.path === sw.editing_file);
        if (!activeFile) return false;
        flushServerEditorBuffer(sw);
        const res = await syncServerWorkspaceToBridge(false);
        renderServerTabWorkspace();
        if (res.ok) {
          appendServerConsole(`💾 Saved ${activeFile.path} (${(activeFile.content || "").length} bytes) to server_workspace/`);
        } else if (res.offline) {
          appendServerConsole(`⚠️ ${activeFile.path} kept in browser storage only — SimIDE bridge not reachable, NOT written to disk.`);
        }
        return res.ok;
      };

      window.serverDownloadCurrentFile = function() {
        const sw = getServerWs();
        const activeFile = sw.files.find(f => f.path === sw.editing_file);
        if (!activeFile) return;
        const blob = new Blob([activeFile.content || ""], { type: "text/plain;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = activeFile.name || "server_file.py";
        a.click();
        URL.revokeObjectURL(a.href);
      };

      // Applies the bridge's main_py after a delete (bridge clears it when the main file was deleted).
      function applyMainPyAfterDelete(sw, res, wasMainDeleted) {
        if (res && res.ok && res.data && typeof res.data.main_py === "string") {
          sw.main_py = normalizeRelPath(res.data.main_py); // simide-main-py: mirror-bridge (bridge cleared or kept it)
        } else if (wasMainDeleted) {
          sw.main_py = "";
        }
        if (wasMainDeleted || !sw.main_py) {
          sw.discovered_routes = [];
        }
        if (wasMainDeleted) {
          appendServerConsole("ℹ️ The main Python file was deleted — no main file is selected now. Use 🎯 Set Main on another .py file.");
        }
      }

      window.serverDeleteFile = simideBind__("serverDeleteFile", async function(filePath) {
        const sw = getServerWs();
        const fp = normalizeRelPath(filePath);
        if (!fp) return false;
        const wasMain = !!sw.main_py && normalizeRelPath(sw.main_py) === fp;
        const question = `Delete '${fp}' from the server workspace? This cannot be undone.` +
          (wasMain ? "\n\nThis is the main Python file; afterwards no main file will be selected." : "");
        if (!window.confirm(question)) return false;

        const res = await serverBridgeRequest("/sim/server/delete_file", { path: fp });
        if (!res.ok && !res.offline && res.status !== 404) {
          appendServerConsole(`❌ Delete failed for '${fp}': ${res.error}`);
          showToast(`❌ Delete failed: ${res.error}`, "error");
          return false;
        }
        sw.files = (sw.files || []).filter(f => normalizeRelPath(f.path) !== fp);
        if (sw.editing_file === fp) sw.editing_file = "";
        applyMainPyAfterDelete(sw, res, wasMain);
        saveTreeToLocalStorage();
        renderServerTabWorkspace();
        if (res.offline) {
          appendServerConsole(`⚠️ Deleted '${fp}' from the browser copy only — SimIDE bridge not reachable, the file still exists on disk.`);
          showToast(`🗑️ Deleted ${fp} (browser copy only)`, "warn");
        } else {
          appendServerConsole(`🗑️ Deleted '${fp}' from server_workspace/.`);
          showToast(`🗑️ Deleted ${fp}`, "info");
        }
        return true;
      });

      window.serverDeleteFolder = simideBind__("serverDeleteFolder", async function(folderPath) {
        const sw = getServerWs();
        const fp = normalizeRelPath(folderPath);
        if (!fp) return false;
        const inFolder = (p) => {
          const n = normalizeRelPath(p);
          return n === fp || n.startsWith(fp + "/");
        };
        const affected = (sw.files || []).filter(f => inFolder(f.folder));
        const wasMain = !!sw.main_py && inFolder(sw.main_py.split("/").slice(0, -1).join("/"));
        const question = `Delete folder '/${fp}/' and its ${affected.length} file(s) from the server workspace? This cannot be undone.` +
          (wasMain ? `\n\nIt contains the main Python file (${sw.main_py}); afterwards no main file will be selected.` : "");
        if (!window.confirm(question)) return false;

        let res = await serverBridgeRequest("/sim/server/delete_folder", { folder: fp });
        if (!res.ok && !res.offline && [404, 405, 501].includes(res.status)) {
          // Bridge without delete_folder (or folder only in the browser copy): delete file by file.
          let lastRes = res;
          for (const f of affected) {
            const r = await serverBridgeRequest("/sim/server/delete_file", { path: normalizeRelPath(f.path) });
            if (!r.ok && !r.offline && r.status !== 404) {
              appendServerConsole(`❌ Delete failed for '${f.path}': ${r.error}`);
              showToast(`❌ Delete failed: ${r.error}`, "error");
              return false;
            }
            lastRes = r;
          }
          res = (lastRes && lastRes.ok) ? lastRes : { ok: true, offline: false, status: 200, data: {}, error: "" };
        } else if (!res.ok && !res.offline) {
          appendServerConsole(`❌ Delete failed for folder '/${fp}/': ${res.error}`);
          showToast(`❌ Delete failed: ${res.error}`, "error");
          return false;
        }
        sw.folders = (sw.folders || []).filter(f => !inFolder(f));
        sw.files = (sw.files || []).filter(f => !inFolder(f.folder));
        if (sw.selected_folder && inFolder(sw.selected_folder)) sw.selected_folder = "";
        if (sw.editing_file && !sw.files.some(f => f.path === sw.editing_file)) sw.editing_file = "";
        applyMainPyAfterDelete(sw, res, wasMain);
        saveTreeToLocalStorage();
        renderServerTabWorkspace();
        if (res.offline) {
          appendServerConsole(`⚠️ Deleted folder '/${fp}/' from the browser copy only — SimIDE bridge not reachable, it still exists on disk.`);
          showToast(`🗑️ Deleted folder /${fp} (browser copy only)`, "warn");
        } else {
          appendServerConsole(`🗑️ Deleted folder '/${fp}/' from server_workspace/.`);
          showToast(`🗑️ Deleted folder /${fp}`, "info");
        }
        return true;
      });

      // JSON that is safe inside an inline <script>: '<' (and U+2028/2029) are escaped.
      function jsonForInlineScript(value) {
        return JSON.stringify(value === undefined ? null : value)
          .replace(/</g, "\\u003c")
          .replace(/\u2028/g, "\\u2028")
          .replace(/\u2029/g, "\\u2029");
      }

      // Plain-data snapshot of the simulated node state posted to the sandboxed srcdoc preview.
      function getServerPreviewStateSnapshot() {
        try {
          return JSON.parse(JSON.stringify({ mega1: simState.mega1 || {}, mega2: simState.mega2 || {} }));
        } catch (e) {
          return { mega1: {}, mega2: {} };
        }
      }

      function buildServerPreviewNoticeHtml(title, detail) {
        return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>" + escH(title) + "</title>" +
          "<style>body{margin:0;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#0f172a;color:#e2e8f0}" +
          "main{max-width:760px;border:1px dashed #64748b;border-radius:12px;padding:20px;background:#111827}code{color:#fbbf24}</style></head>" +
          "<body><main><h1>" + escH(title) + "</h1><p>" + detail + "</p></main></body></html>";
      }

      function buildFallbackLiveDashboardSrcdoc(sw) {
        const m1 = simState.mega1 || {};
        const m2 = simState.mega2 || {};
        const mainPy = normalizeRelPath(sw.main_py || "");
        const route = normalizeEntryRoute(sw.entry_route);
        if (!mainPy) {
          return buildServerPreviewNoticeHtml("No main Python file selected", "Select a <code>.py</code> file in the server tree and click 🎯 Set Main.");
        }
        const pyFileObj = (sw.files || []).find(f => normalizeRelPath(f.path) === mainPy);
        if (!pyFileObj) {
          return buildServerPreviewNoticeHtml("Main Python file not found", `<code>${escH(mainPy)}</code> is not in the server workspace.`);
        }
        const pySource = pyFileObj.content || "";
        const pyFolder = normalizeRelPath(pyFileObj.folder || "");

        // Resolve the active route's HTML from the main .py and the workspace files (no built-in templates)
        const routesList = discoverPythonHtmlRoutesAndTemplates(pySource, pyFolder, sw.files);
        const matchedRouteObj = routesList.find(r => r.route === route) || routesList[0];
        let fullDashHtml = "";

        if (!matchedRouteObj || (!matchedRouteObj.html_path && !matchedRouteObj.inline_html && matchedRouteObj.source_type !== "inline")) {
          return buildServerPreviewNoticeHtml("No HTML route detected", `No HTML page was detected for route <code>${escH(route)}</code> in <code>${escH(mainPy)}</code>.`);
        }
        if (matchedRouteObj.source_type === "inline") {
          // Inline template (render_template_string / *_TEMPLATE): preview the inline string only.
          fullDashHtml = matchedRouteObj.inline_html || "";
          if (!fullDashHtml) {
            return buildServerPreviewNoticeHtml("Inline template not readable", `Route <code>${escH(matchedRouteObj.route)}</code> uses inline template <code>${escH(matchedRouteObj.template_var || "?")}</code> in <code>${escH(mainPy)}</code>, which could not be extracted for the preview.`);
          }
        } else if (matchedRouteObj.source_type === "literal") {
          fullDashHtml = matchedRouteObj.inline_html || "";
        } else {
          const targetRel = normalizeRelPath(matchedRouteObj.html_path);
          const wsHtmlObj = (sw.files || []).find(f => normalizeRelPath(f.path) === targetRel)
            || resolveWorkspaceFileLinkInBrowser(targetRel, pyFolder, sw.files, "");
          if (wsHtmlObj && typeof wsHtmlObj.content === "string" && wsHtmlObj.content.trim()) {
            fullDashHtml = wsHtmlObj.content;
          } else {
            return buildServerPreviewNoticeHtml("Template missing", `Route <code>${escH(matchedRouteObj.route)}</code> in <code>${escH(mainPy)}</code> renders <code>${escH(targetRel)}</code>, which was not found (or is empty) in the server workspace.`);
          }
        }

        if (fullDashHtml) {
          {
            // In-preview telemetry responder: /api/* calls are answered from state snapshots that the parent
            // posts via postMessage (the srcdoc frame is sandboxed without allow-same-origin).
            const bridgeScript = `
<script>
(function() {
  try { window.localStorage.getItem("__simide_probe"); } catch (e) {
    var mkStore = function() { var d = {}; return { getItem: function(k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; }, setItem: function(k, v) { d[k] = String(v); }, removeItem: function(k) { delete d[k]; }, clear: function() { d = {}; }, key: function(i) { return Object.keys(d)[i] || null; }, get length() { return Object.keys(d).length; } }; };
    try { Object.defineProperty(window, "localStorage", { value: mkStore(), configurable: true }); } catch (e2) {}
    try { Object.defineProperty(window, "sessionStorage", { value: mkStore(), configurable: true }); } catch (e3) {}
  }
})();
(function() {
  const origFetch = window.fetch ? window.fetch.bind(window) : null;
  let simSnapshot = ${jsonForInlineScript({ mega1: m1, mega2: m2 })};
  window.addEventListener("message", function(ev) {
    if (ev.source !== window.parent) return;
    const d = ev.data;
    if (!d || d.type !== "simide:state" || !d.state || typeof d.state !== "object") return;
    simSnapshot = d.state;
  });
  try { window.parent.postMessage({ type: "simide:state-request" }, "*"); } catch (e) {}
  function buildLiveSimPayload() {
    const m1 = (simSnapshot && simSnapshot.mega1) ? simSnapshot.mega1 : {};
    const m2 = (simSnapshot && simSnapshot.mega2) ? simSnapshot.mega2 : {};
    const nowStr = new Date().toTimeString().split(" ")[0];
    const isoNow = new Date().toISOString();
    return {
      last_update: nowStr,
      history: [
        { timestamp: isoNow, type: "INFO", message: "SimIDE Live Telemetry Bridge Active (Mega 1 & Mega 2 Online)" }
      ],
      nodes: {
        mega1: {
          connected: true,
          node_id: "MEGA_1",
          location: "GROUND_TANK",
          timestamp: nowStr,
          last_update: isoNow,
          gl: m1.gl,
          sensor_active: m1.sensor_active || 2,
          error_sensor1: m1.error_sensor1 ? 1 : 0,
          error_sensor2: m1.error_sensor2 ? 1 : 0,
          flow_a: m1.flow_a ? 1 : 0,
          flow_b: m1.flow_b ? 1 : 0,
          flow_c: m1.flow_c ? 1 : 0,
          toren_kosong: m1.toren_kosong ? 1 : 0,
          pump_sub: m1.pump_sub ? 1 : 0,
          pump_tr_a: m1.pump_tr_a ? 1 : 0,
          pump_tr_b: m1.pump_tr_b ? 1 : 0,
          error_flow_a: m1.error_flow_a ? 1 : 0,
          error_flow_b: m1.error_flow_b ? 1 : 0,
          error_flow_c: m1.error_flow_c ? 1 : 0,
          state_a: m1.state_a || "NORM",
          state_b: m1.state_b || "NORM",
          retry_a: m1.retry_a || 0,
          retry_b: m1.retry_b || 0,
          perm_a: m1.perm_a ? 1 : 0,
          perm_b: m1.perm_b ? 1 : 0,
          both_fail: m1.both_fail ? 1 : 0,
          high_level: m1.high_level || 200,
          low_level: m1.low_level || 70,
          safe_level: m1.safe_level || 50,
          mode: m1.mode || "AUTO",
          error_active: m1.error_active ? 1 : 0,
          error_messages: m1.error_messages || "",
          box_temp: m1.box_temp || 31.4,
          fan_on: m1.fan_on ? 1 : 0,
          fan_threshold: m1.fan_threshold || 35,
          esp32_temp: m1.esp32_temp || 44.5,
          esp32_temp_ok: 1,
          esp32_fan_on: m1.esp32_fan_on ? 1 : 0,
          esp32_fan_mode: m1.esp32_fan_mode || "AUTO",
          esp32_fan_threshold: 55.0,
          esp32_temp_alarm: 0,
          esp32_temp_alarm_ack: 0,
          esp32_temp_alarm_th: 60.0,
          wifi_rssi: m1.wifi_rssi || -61,
          wifi_status: "UP",
          toren_lt5_level: m2.gl,
          toren_lt5_valid: 1,
          toren_lt5_low: 145,
          toren_lt5_high: 160,
          override_state: m1.override_state || "NORMAL",
          override_reason: m1.override_reason || "",
          active_pump: m1.pump_tr_a ? "A" : (m1.pump_tr_b ? "B" : "NONE"),
          relay_seri_open: m1.relay_seri_open ? 1 : 0,
          relay_paralel_a_closed: m1.relay_paralel_a_closed ? 1 : 0,
          relay_paralel_b_closed: m1.relay_paralel_b_closed ? 1 : 0
        },
        mega2: {
          connected: true,
          node_id: "MEGA_2",
          location: "TOREN_LANTAI_5",
          timestamp: nowStr,
          last_update: isoNow,
          gl: m2.gl,
          ground_level: m1.gl,
          water_level_cm: m2.gl,
          water_level_pct: Math.round((m2.gl / 200) * 100),
          high_level: m2.high_level || 175,
          low_level: m2.low_level || 70,
          safe_level: m2.safe_level || 50,
          sensor_active: m2.sensor_active || 1,
          error_sensor1: m2.error_sensor1 ? 1 : 0,
          error_sensor2: m2.error_sensor2 ? 1 : 0,
          flow_tr_lab_a: m2.flow_tr_lab_a ? 1 : 0,
          flow_tr_lab_b: m2.flow_tr_lab_b ? 1 : 0,
          pump_tr_lab_a: m2.pump_tr_lab_a ? 1 : 0,
          pump_tr_lab_b: m2.pump_tr_lab_b ? 1 : 0,
          state_tr_lab_a: m2.state_tr_lab_a || "NORM",
          state_tr_lab_b: m2.state_tr_lab_b || "NORM",
          retry_tr_lab_a: m2.retry_tr_lab_a || 0,
          retry_tr_lab_b: m2.retry_tr_lab_b || 0,
          perm_tr_lab_a: m2.perm_tr_lab_a ? 1 : 0,
          perm_tr_lab_b: m2.perm_tr_lab_b ? 1 : 0,
          both_fail: m2.both_fail ? 1 : 0,
          box_temp: m2.box_temp || 31.8,
          fan_on: m2.fan_on ? 1 : 0,
          fan_threshold: m2.fan_threshold || 35,
          mode: m2.mode || "AUTO",
          error_active: m2.error_active ? 1 : 0,
          error_messages: m2.error_messages || "",
          wifi_rssi: m2.wifi_rssi || -64,
          wifi_status: "UP"
        },
        dk1: { connected: false, node_id: "DK_1", location: "TOREN_TOILET_DK", water_level_cm: -1 },
        mega4: { connected: false, node_id: "MEGA_4", location: "TOREN_SOFTENER", gl: 0, gl2: 0 },
        mega5: { connected: false, node_id: "MEGA_5", location: "TOREN_RO", gl: 0 },
        mega6: { connected: false, node_id: "MEGA_6", location: "TOREN_DMIN", gl: 0 },
        ext_flow: { connected: false, node_id: "EXT_FLOW", location: "SOFTENER_RO_OUTLET_EXT" }
      }
    };
  }
  function makeJsonResp(obj) {
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve(obj),
      text: () => Promise.resolve(JSON.stringify(obj))
    });
  }
  window.fetch = function(url, opts) {
    const u = String(url || "");
    if (u.includes("/api/data") || u.includes("/api/public_data")) {
      return makeJsonResp(buildLiveSimPayload());
    }
    if (u.includes("/api/settings/data")) {
      const live = buildLiveSimPayload();
      const m1n = live.nodes.mega1;
      const m2n = live.nodes.mega2;
      return makeJsonResp({
        nodes: {
          mega1: {
            name: "Ground Tank (Mega 1)",
            connected: true,
            has_ip: true,
            firmware_ready: true,
            buzzer_supported: true,
            buzzer_enabled: true,
            esp32_fan_supported: true,
            esp32_fan_on: m1n.esp32_fan_on,
            esp32_fan_mode: m1n.esp32_fan_mode || "AUTO",
            esp32_temp: m1n.esp32_temp || 44.5,
            esp32_temp_ok: true,
            esp32_fan_threshold: m1n.esp32_fan_threshold || 55,
            esp32_temp_alarm: false,
            esp32_temp_alarm_ack: false,
            primary_pump_supported: true,
            primary_pump: "A",
            fields: [
              { key: "high_level", label: "High Level (cm)", value: m1n.high_level || 200 },
              { key: "low_level", label: "Low Level (cm)", value: m1n.low_level || 70 },
              { key: "safe_level", label: "Ambang Kritis (cm)", value: m1n.safe_level || 50 },
              { key: "fan_threshold", label: "Suhu Kipas Panel Mega (°C)", value: m1n.fan_threshold || 35 },
              { key: "esp32_fan_threshold", label: "Suhu Kipas Chip ESP32-C3 (°C)", value: m1n.esp32_fan_threshold || 55 }
            ]
          },
          mega2: {
            name: "Toren Lantai 5 (Mega 2)",
            connected: true,
            has_ip: true,
            firmware_ready: true,
            buzzer_supported: true,
            buzzer_enabled: true,
            esp32_fan_supported: true,
            esp32_fan_on: false,
            esp32_fan_mode: "AUTO",
            esp32_temp: 39.2,
            esp32_temp_ok: true,
            esp32_fan_threshold: 45,
            primary_pump_supported: true,
            primary_pump: "A",
            fields: [
              { key: "low_level", label: "Low Level (cm)", value: m2n.low_level || 70 },
              { key: "safe_level", label: "Ambang Kritis (cm)", value: m2n.safe_level || 50 },
              { key: "fan_threshold", label: "Suhu Kipas Panel Mega (°C)", value: m2n.fan_threshold || 35 }
            ]
          }
        },
        telegram: {
          mega1: { label: "Ground Tank", enabled: true, bot_token_set: true, bot_token_masked: "7123***:AAF***", chat_id: "-100192837465" },
          mega2: { label: "Toren Lt.5", enabled: true, bot_token_set: true, bot_token_masked: "7123***:AAF***", chat_id: "-100192837465" }
        }
      });
    }
    if (u.includes("/api/log_stats")) {
      return makeJsonResp({
        total_rows: 1420,
        total_size_mb: 0.42,
        auto_cleanup_days: 365,
        per_node: {
          mega1: { files: 3, rows: 820, size_kb: 245 },
          mega2: { files: 3, rows: 600, size_kb: 185 }
        }
      });
    }
    if (u.includes("/api/sync_status")) {
      return makeJsonResp({
        nodes: ["mega1", "mega2"],
        last_run: new Date().toISOString().replace("T", " ").substring(0, 19),
        last_status: "success",
        next_run: "02:00:00",
        running: false,
        last_detail: { mega1: { total_merged: 0 }, mega2: { total_merged: 0 } }
      });
    }
    if (u.includes("/api/chart_history")) {
      return makeJsonResp({ interval_s: 300, nodes: ["mega1","mega2","dk1","mega3","mega4","mega5","mega6"], points: [] });
    }
    if (u.includes("/api/wifi_stats/")) {
      return makeJsonResp({ status: "ok", health: "good", disc_today: 0, disc_week: 0, disc_total: 0, down_today_min: 0, rssi_min: -63, rssi_avg: -61, offline_today_count: 0, offline_today_min: 0, offline_now: false });
    }
    if (u.includes("/api/auth/login") || u.includes("/api/settings/") || u.includes("/api/reset") || u.includes("/api/hard_reset")) {
      return makeJsonResp({ status: "success" });
    }
    if (origFetch) return origFetch(url, opts);
    return makeJsonResp({});
  };
})();
<\/script>`;
            // Auto-link & inline local CSS (<link rel="stylesheet" href="...">) and JS (<script src="..."><\/script>) from sw.files across any custom folder structure
            fullDashHtml = fullDashHtml.replace(/<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi, (fullTag, hrefVal) => {
              const h = String(hrefVal || "").trim();
              if (!h || h.startsWith("http://") || h.startsWith("https://") || h.startsWith("//")) return fullTag;
              const cssFile = resolveWorkspaceFileLinkInBrowser(h.split("?")[0], pyFolder, sw.files, "");
              if (cssFile && cssFile.content) {
                return `<style data-linked-from="${escA(cssFile.path)}">\n${String(cssFile.content).replace(/<\/style/gi, "<\\/style")}\n</style>`;
              }
              return fullTag;
            });
            fullDashHtml = fullDashHtml.replace(/<script\s+[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (fullTag, srcVal) => {
              const s = String(srcVal || "").trim();
              if (!s || s.startsWith("http://") || s.startsWith("https://") || s.startsWith("//")) return fullTag;
              const jsFile = resolveWorkspaceFileLinkInBrowser(s.split("?")[0], pyFolder, sw.files, "");
              if (jsFile && jsFile.content) {
                return `<script data-linked-from="${escA(jsFile.path)}">\n${String(jsFile.content).replace(/<\/script/gi, "<\\/script")}\n<\/script>`;
              }
              return fullTag;
            });
            if (/<head[^>]*>/i.test(fullDashHtml)) {
              fullDashHtml = fullDashHtml.replace(/<head[^>]*>/i, (m) => m + bridgeScript);
            } else {
              fullDashHtml = bridgeScript + fullDashHtml;
            }
            return fullDashHtml;
          }
        }
        return buildServerPreviewNoticeHtml("Empty page", `Route <code>${escH(route)}</code> in <code>${escH(mainPy)}</code> returned no HTML.`);
      }

      window.toggleServerThreeDotMenu = function(e) {
        if (e) e.stopPropagation();
        const menu = document.getElementById("serverThreeDotMenu");
        if (!menu) return;
        menu.classList.toggle("hidden");
      };

      document.addEventListener("click", (e) => {
        const menu = document.getElementById("serverThreeDotMenu");
        const btn = document.getElementById("btnServerThreeDot");
        if (menu && !menu.classList.contains("hidden")) {
          if (!menu.contains(e.target) && (!btn || !btn.contains(e.target))) {
            menu.classList.add("hidden");
          }
        }
      });

      window.openRunningServerInBrowser = simideBind__("openRunningServerInBrowser", async function() {
        const sw = getServerWs();
        if (!simState.serverRunning) {
          const started = await startPythonServerWorkspace();
          if (!started) return;
        }
        if (!simState._serverBridgeLiveReachable) {
          showToast("⚠️ Python server is not running (Embedded Preview only) — start simide_bridge.py to open it in a browser", "warn");
          return;
        }
        const port = sw.port || 5050;
        const route = normalizeEntryRoute(sw.entry_route);
        const targetUrl = `http://127.0.0.1:${port}${route}`;

        // 1. Ask local Python bridge to open the URL in the OS default browser (works inside macOS WKWebView & Windows App mode!)
        const res = await serverBridgeRequest("/sim/open_browser", { url: targetUrl, port: port, entry_route: route });
        if (res.ok && res.data.status === "success") {
          showToast(`↗ Opened ${targetUrl} in external browser`, "success");
          return;
        }
        // 2. Fallback: always open http://127.0.0.1:<port><route> (never blob:null/...)
        window.open(targetUrl, "_blank", "noopener");
        showToast(`↗ Opening ${targetUrl} in browser tab`, "info");
      });

      window.handleServerMenuAction = async function(action) {
        const menu = document.getElementById("serverThreeDotMenu");
        if (menu) menu.classList.add("hidden");

        if (action === "reload") {
          if (!simState.serverRunning) {
            await startPythonServerWorkspace();
          } else {
            await reloadRunningServerIframe();
            showToast("↻ Reloaded Python Dashboard view", "info");
          }
        } else if (action === "open_tab") {
          await openRunningServerInBrowser();
        }
      };

      // ---- Preview iframe (#serverDashboardIframe) -------------------------------------------------------
      // Live dashboard (http://127.0.0.1:<port>, a different origin) and srcdoc fallback get different sandboxes.
      // The srcdoc preview has NO allow-same-origin: it cannot reach window.parent.simState; it receives state
      // snapshots through postMessage instead (targetOrigin "*" is required for its opaque origin; the payload
      // is plain simulated telemetry, no secrets).
      const SERVER_IFRAME_SANDBOX_LIVE = "allow-scripts allow-forms allow-same-origin allow-popups allow-modals allow-downloads";
      const SERVER_IFRAME_SANDBOX_SRCDOC = "allow-scripts allow-forms allow-modals";
      let _serverPreviewStateTimer = null;
      let _serverPreviewLoadSeq = 0;

      function postServerPreviewState() {
        const iframe = document.getElementById("serverDashboardIframe");
        if (!iframe || !iframe.contentWindow || iframe.dataset.simideMode !== "srcdoc") return;
        try {
          iframe.contentWindow.postMessage({ type: "simide:state", state: getServerPreviewStateSnapshot() }, "*");
        } catch (e) {}
      }
      function stopServerPreviewStateFeed() {
        if (_serverPreviewStateTimer) {
          clearInterval(_serverPreviewStateTimer);
          _serverPreviewStateTimer = null;
        }
      }
      function startServerPreviewStateFeed() {
        stopServerPreviewStateFeed();
        _serverPreviewStateTimer = setInterval(postServerPreviewState, 1000);
      }
      window.addEventListener("message", (ev) => {
        const iframe = document.getElementById("serverDashboardIframe");
        if (!iframe || iframe.dataset.simideMode !== "srcdoc" || ev.source !== iframe.contentWindow) return;
        if (ev.data && ev.data.type === "simide:state-request") postServerPreviewState();
      });

      // Browser-side offline rewrite (used when the bridge's /sim/server/offline_rewrite is unavailable):
      // Chart.js from any CDN -> vendored assets/vendor/chartjs/chart.umd.js, Google Fonts removed.
      function rewriteServerPreviewHtmlInBrowser(html) {
        let out = String(html || "");
        let localChart = "";
        try { localChart = new URL("assets/vendor/chartjs/chart.umd.js", document.baseURI).href; } catch (e) {}
        if (localChart) {
          out = out.replace(/<script\b([^>]*?)\bsrc\s*=\s*["']((?:https?:)?\/\/[^"']*chart(?:\.js|\.umd)[^"']*)["']([^>]*)>/gi,
            (all, pre, url, post) => `<script${pre}src="${escA(localChart)}"${post.replace(/\s(?:integrity|crossorigin)\s*=\s*["'][^"']*["']/gi, "")}>`);
        }
        out = out.replace(/<link\b[^>]*href\s*=\s*["'](?:https?:)?\/\/fonts\.(?:googleapis|gstatic)\.com[^"']*["'][^>]*>/gi, "");
        out = out.replace(/@import\s+url\(\s*["']?(?:https?:)?\/\/fonts\.googleapis\.com[^)]*\)\s*;?/gi, "");
        const remaining = [];
        out.replace(/<(?:script|link|img|iframe)\b[^>]*(?:src|href)\s*=\s*["']((?:https?:)?\/\/[^"']+)["']/gi, (all, url) => {
          if (!remaining.includes(url)) remaining.push(url);
          return all;
        });
        return { html: out, online_refs: remaining };
      }

      async function rewriteServerPreviewHtmlOffline(html) {
        const res = await serverBridgeRequest("/sim/server/offline_rewrite", { html: String(html || "") }, { timeoutMs: 3000 });
        let out;
        if (res.ok && typeof res.data.html === "string") {
          out = { html: res.data.html, online_refs: Array.isArray(res.data.online_refs) ? res.data.online_refs : [] };
        } else {
          if (!res.offline) appendServerConsole(`⚠️ Offline rewrite by the bridge failed (${res.error}) — using the browser rewrite.`);
          out = rewriteServerPreviewHtmlInBrowser(html);
        }
        if (out.online_refs.length) {
          appendServerConsole(`⚠️ Preview still references ${out.online_refs.length} online URL(s) that will not load offline: ${out.online_refs.slice(0, 5).join(", ")}${out.online_refs.length > 5 ? " …" : ""}`);
        }
        return out.html;
      }

      window.reloadRunningServerIframe = simideBind__("reloadRunningServerIframe", async function() {
        const sw = getServerWs();
        const iframe = document.getElementById("serverDashboardIframe");
        if (!iframe || !simState.serverRunning) return;
        const seq = ++_serverPreviewLoadSeq;
        const port = sw.port || 5050;
        const route = normalizeEntryRoute(sw.entry_route);
        const targetUrl = `http://127.0.0.1:${port}${route}`;
        if (simState._serverBridgeLiveReachable) {
          stopServerPreviewStateFeed();
          iframe.removeAttribute("srcdoc");
          iframe.setAttribute("sandbox", SERVER_IFRAME_SANDBOX_LIVE);
          iframe.dataset.simideMode = "live";
          iframe.src = `${targetUrl}${targetUrl.includes("?") ? "&" : "?"}_t=${Date.now()}`;
          return;
        }
        const html = await rewriteServerPreviewHtmlOffline(buildFallbackLiveDashboardSrcdoc(sw));
        if (seq !== _serverPreviewLoadSeq || !simState.serverRunning) return; // superseded by a newer load / stop
        iframe.removeAttribute("src");
        iframe.setAttribute("sandbox", SERVER_IFRAME_SANDBOX_SRCDOC);
        iframe.dataset.simideMode = "srcdoc";
        iframe.onload = () => postServerPreviewState();
        iframe.srcdoc = html;
        startServerPreviewStateFeed();
      });

      let _serverStartInFlight = false;
      window.startPythonServerWorkspace = simideBind__("startPythonServerWorkspace", async function() {
        if (typeof simideBleDevice === "function" && simideBleDevice() && typeof simideCloseBleDashboard === "function") simideCloseBleDashboard(); // P120: one dashboard at a time
        const sw = getServerWs();
        flushServerEditorBuffer(sw);
        readServerPortAndRouteInputs(sw);
        const lblStatus = document.getElementById("lblServerBridgeStatus");

        const mainPy = normalizeRelPath(sw.main_py || "");
        if (!mainPy || !(sw.files || []).some(f => normalizeRelPath(f.path) === mainPy)) {
          const why = mainPy ? `main Python file '${mainPy}' is not in the server workspace` : "no main Python file selected";
          appendServerConsole(`⛔ Start blocked: ${why}. Select the .py file that starts your server and click 🎯 Set Main.`);
          showToast(`⛔ Start blocked — ${why}. Use 🎯 Set Main first.`, "warn");
          if (lblStatus) lblStatus.textContent = "⛔ No main Python file selected";
          updateServerFloatingAndHeaderUi();
          return false;
        }
        if (_serverStartInFlight) {
          showToast("⏳ Server start already in progress…", "info");
          return false;
        }
        _serverStartInFlight = true;
        try {
          if (lblStatus) lblStatus.textContent = `⏳ Starting ${mainPy} on port ${sw.port}...`;
          appendServerConsole(`🚀 Starting Python server: ${mainPy} (port ${sw.port}, route ${sw.entry_route})…`);

          const syncRes = await syncServerWorkspaceToBridge(true);
          if (!syncRes.ok && !syncRes.offline) {
            appendServerConsole(`❌ Start aborted: the server workspace could not be written to disk (${syncRes.error}).`);
            showToast(`❌ Server start failed: ${syncRes.error}`, "error");
            if (lblStatus) lblStatus.textContent = "❌ Start failed";
            return false;
          }

          let live = false;
          if (syncRes.ok) {
            // The bridge starts its persisted main_py (set only by 🎯 Set Main); 409 when none is selected.
            const res = await serverBridgeRequest("/sim/dashboard/start", {
              port: sw.port,
              entry_route: sw.entry_route,
              open_terminal: false,
              open_browser: false
            });
            if (res.ok && res.data.dashboard_running) {
              live = true;
              simState._serverBridgeLiveReachable = true;
              simState.dashboardUrl = res.data.dashboard_url || `http://127.0.0.1:${sw.port}`;
              if (res.data.entry_route) sw.entry_route = normalizeEntryRoute(res.data.entry_route);
              appendServerConsole(`✅ ${res.data.message || ("Server active at " + simState.dashboardUrl)}`);
            } else if (!res.offline) {
              const msg = res.error || res.data.message || "the dashboard process did not start";
              simState._serverBridgeLiveReachable = false;
              if (res.status === 409) {
                appendServerConsole(`⛔ Start blocked by the bridge: ${msg}`);
                showToast(`⛔ ${msg}`, "warn");
              } else {
                appendServerConsole(`❌ Server start failed${res.status ? ` (HTTP ${res.status})` : ""}: ${msg}`);
                showToast(`❌ Server start failed: ${msg}`, "error");
              }
              if (lblStatus) lblStatus.textContent = "❌ Start failed";
              return false;
            }
          }
          if (!live) {
            simState._serverBridgeLiveReachable = false;
            appendServerConsole(`ℹ️ SimIDE bridge not reachable — Python is NOT running. Showing the Embedded Preview of ${mainPy} (route ${sw.entry_route}) with simulated /api responses.`);
          }

          simState.serverRunning = true;
          simState.dashboardRunning = live;
          updateServerFloatingAndHeaderUi();
          await reloadRunningServerIframe();

          // Automatically switch to the Server tab if triggered from elsewhere
          const serverTabSec = document.getElementById("tab-server");
          if (serverTabSec && serverTabSec.classList.contains("hidden")) {
            document.querySelector('[data-tab="server"]')?.click();
          }
          if (live) {
            if (lblStatus) lblStatus.textContent = `🟢 Running ${mainPy} on port ${sw.port}`;
            showToast(`🟢 Python server started: ${mainPy} (port ${sw.port})`, "success");
          } else {
            if (lblStatus) lblStatus.textContent = `👁 Embedded Preview (${mainPy}) — Python not running`;
            showToast(`👁 Embedded Preview of ${mainPy} — bridge not reachable, Python is not running`, "warn");
          }
          return true;
        } finally {
          _serverStartInFlight = false;
        }
      });

      window.stopPythonServerWorkspace = simideBind__("stopPythonServerWorkspace", async function() {
        const sw = getServerWs();
        const res = await serverBridgeRequest("/sim/dashboard/stop", { port: sw.port });
        if (!res.ok && !res.offline) appendServerConsole(`⚠️ Stop request failed: ${res.error}`);
        stopServerPreviewStateFeed();
        _serverPreviewLoadSeq++;
        simState.serverRunning = false;
        simState.dashboardRunning = false;
        simState._serverBridgeLiveReachable = false;
        const iframe = document.getElementById("serverDashboardIframe");
        if (iframe) {
          iframe.removeAttribute("src");
          iframe.removeAttribute("srcdoc");
          iframe.dataset.simideMode = "";
        }
        const lblStatus = document.getElementById("lblServerBridgeStatus");
        if (lblStatus) lblStatus.textContent = `⏹ Stopped (${sw.main_py || "no main file"})`;
        appendServerConsole(`⏹ Stopped Python server (${sw.main_py || "no main file"}). Returned to File & Folder Workspace.`);
        updateServerFloatingAndHeaderUi();
        renderServerTabWorkspace();
        showToast(`⏹ Python server stopped — displaying File & Folder structure`, "info");
      });

      window.toggleServerPlayStop = async function() {
        if (simState.serverRunning) {
          await stopPythonServerWorkspace();
        } else {
          await startPythonServerWorkspace();
        }
      };

      // Redirect legacy startPythonDashboardNow calls to startPythonServerWorkspace
      startPythonDashboardNow = async function() {
        return await startPythonServerWorkspace();
      };
      simide05.setStartPythonDashboardNow(startPythonDashboardNow);

      // Initialize Server Workspace UI & hydrate from local bridge if running (re-checked whenever the
      // Server tab is opened, so a project tree loaded later from /sim/tree/state cannot hide disk state).
      renderServerTabWorkspace();
      setTimeout(() => hydrateServerWorkspaceFromBridge(), 300);
      document.querySelectorAll('[data-tab="server"]').forEach(tabBtn => {
        tabBtn.addEventListener("click", () => { setTimeout(() => hydrateServerWorkspaceFromBridge(), 0); });
      });


      const linkDashEl = document.getElementById("linkOpenSimDashboard");
      if (linkDashEl) {
        linkDashEl.addEventListener("click", async (e) => {
          if (!simState.dashboardRunning) {
            e.preventDefault();
            showToast(`⏳ Starting Python Dashboard server (port ${getServerWs().port || 5050})...`, "info");
            await startPythonDashboardNow(true);
          }
        });
      }


    };
