import { simState } from "./02_boards_and_subassembly_presets.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideDecorateDialogs, simideEscapeAttr, simideEscapeHtml, simideSafeRelPath, simideScopeSvgIds;
function simideBind__(name, value) {
  switch (name) {
    case "simideDecorateDialogs":
      simideDecorateDialogs = value;
      break;
    case "simideEscapeAttr":
      simideEscapeAttr = value;
      break;
    case "simideEscapeHtml":
      simideEscapeHtml = value;
      break;
    case "simideSafeRelPath":
      simideSafeRelPath = value;
      break;
    case "simideScopeSvgIds":
      simideScopeSvgIds = value;
      break;
  }
  return value;
}
// FND-A2: writing a const name on window turns its accessor into a plain property, as in a classic script.
Object.assign(globalThis, {
  simideWindowValue(n, v) {
    Object.defineProperty(window, n, { value: v, writable: true, configurable: true, enumerable: true });
  },
});
/*
 * SimIDE — Core Utilities (src/00_simide_core_utils.js)
 * ======================================================
 * Loaded FIRST (before src/02..06). Zero dependencies, 100% offline.
 *
 * Contract used by every other module (do not rename without updating QA):
 *   window.simideEscapeHtml(value)          -> text safe for element content
 *   window.simideEscapeAttr(value)          -> text safe inside "..." / '...' attributes
 *   window.simideSafeRelPath(path)          -> normalised relative path or "" if unsafe
 *   window.simideScopeSvgIds(svg, scope, o) -> SVG string whose ids/url(#)/href(#) are
 *                                              prefixed per instance (avoids duplicate ids)
 *   window.simideIsBridgeUrl(url)           -> true if url targets the local SimIDE bridge
 *   window.SIMIDE_BRIDGE_TOKEN              -> per-launch token injected by simide_bridge.py
 *
 * Bridge security: simide_bridge.py injects a per-launch token into the served page.
 * The fetch() wrapper below attaches it as "X-SimIDE-Token" to every request that targets
 * the bridge, and defaults string bodies to "application/json". Third-party web pages
 * cannot read the token, so they cannot drive the local API.
 */
(function () {
  "use strict";

  // Boot-time error log (read by the QA runtime suites and useful for support).
  // Captures errors thrown while src/02..06 load, before any other listener exists.
  if (!Array.isArray(window.__simideErrorLog)) {
    window.__simideErrorLog = [];
    window.addEventListener("error", function (e) {
      if (window.__simideErrorLog.length >= 200) return;
      window.__simideErrorLog.push({
        type: "error",
        message: String((e && e.message) || "error"),
        source: String((e && e.filename) || "").split("/").pop().split("?")[0],
        line: (e && e.lineno) || 0,
        t: Date.now()
      });
    });
    window.addEventListener("unhandledrejection", function (e) {
      if (window.__simideErrorLog.length >= 200) return;
      var r = e && e.reason;
      window.__simideErrorLog.push({ type: "unhandledrejection", message: String((r && (r.message || r)) || "rejection"), t: Date.now() });
    });
  }

  var HTML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };

  function simideEscapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value).replace(/[&<>"'`]/g, function (ch) { return HTML_ESC[ch]; });
  }

  // Attribute context uses the same escaping (quotes included), kept separate for readability.
  function simideEscapeAttr(value) {
    return simideEscapeHtml(value);
  }

  // Normalise a workspace-relative path. Returns "" when the path is absolute,
  // has a drive letter / UNC prefix, or tries to leave the workspace with "..".
  function simideSafeRelPath(path) {
    if (path === null || path === undefined) return "";
    var p = String(path).replace(/\\/g, "/").trim();
    if (!p) return "";
    if (/^[a-zA-Z]:/.test(p) || p.indexOf("//") === 0 || p.charAt(0) === "/" || p.indexOf("\0") !== -1) return "";
    var out = [];
    var parts = p.split("/");
    for (var i = 0; i < parts.length; i++) {
      var seg = parts[i];
      if (!seg || seg === ".") continue;
      if (seg === "..") return "";
      out.push(seg);
    }
    return out.join("/");
  }

  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  /*
   * Prefix every id defined inside `svg` with `scope + "__"` and rewrite the matching
   * references: url(#id), href="#id", xlink:href="#id". Ids that are NOT defined in the
   * string are left untouched (they may point to shared document-level <defs>).
   * options.keep: array of ids that must stay global (e.g. ids looked up by code).
   */
  var SCOPE_CACHE_MAX = 400;
  var scopeCache = new Map();

  function simideScopeSvgIds(svg, scope, options) {
    if (!svg || !scope) return svg || "";
    var src = String(svg);
    if (src.indexOf("id=") === -1) return src;
    var keep = (options && options.keep) || null;
    var cacheKey = scope + "\u0000" + (keep ? keep.join(",") : "") + "\u0000" + src;
    var hit = scopeCache.get(cacheKey);
    if (hit !== undefined) return hit;

    var safeScope = String(scope).replace(/[^A-Za-z0-9_-]/g, "_");
    var defined = new Set();
    var idRe = /\sid\s*=\s*(["'])([^"']+)\1/g;
    var m;
    while ((m = idRe.exec(src)) !== null) {
      if (!keep || keep.indexOf(m[2]) === -1) defined.add(m[2]);
    }
    if (defined.size === 0) return src;

    var idAlt = Array.from(defined).map(escapeRegExp).join("|");
    var re = new RegExp(
      "(\\sid\\s*=\\s*[\"'])(" + idAlt + ")([\"'])" +          // id="x"
      "|(url\\(\\s*[\"']?#)(" + idAlt + ")([\"']?\\s*\\))" +     // url(#x)
      "|((?:xlink:)?href\\s*=\\s*[\"']#)(" + idAlt + ")([\"'])", // href="#x"
      "g"
    );
    var out = src.replace(re, function (all, a1, a2, a3, b1, b2, b3, c1, c2, c3) {
      if (a2 !== undefined) return a1 + safeScope + "__" + a2 + a3;
      if (b2 !== undefined) return b1 + safeScope + "__" + b2 + b3;
      return c1 + safeScope + "__" + c2 + c3;
    });

    if (scopeCache.size >= SCOPE_CACHE_MAX) scopeCache.delete(scopeCache.keys().next().value);
    scopeCache.set(cacheKey, out);
    return out;
  }

  // ---------------------------------------------------------------------------
  // Bridge detection + token-aware fetch wrapper
  // ---------------------------------------------------------------------------
  var LOOPBACK = { "127.0.0.1": 1, "localhost": 1, "[::1]": 1, "::1": 1 };

  function bridgePort() {
    try {
      if (simState && simState.bridgeUrl) {
        var u = new URL(simState.bridgeUrl, location.href);
        if (u.port) return u.port;
      }
    } catch (e) { /* ignore */ }
    return location.port || "5055";
  }

  function simideIsBridgeUrl(url) {
    try {
      var u = new URL(String(url), location.href);
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      if (!LOOPBACK[u.hostname]) return false;
      var port = u.port || (u.protocol === "https:" ? "443" : "80");
      return port === String(location.port || "") || port === String(bridgePort());
    } catch (e) {
      return false;
    }
  }

  if (typeof window.fetch === "function" && !window.fetch.__simideTokenWrapped) {
    var nativeFetch = window.fetch.bind(window);
    var wrapped = function (input, init) {
      try {
        var url = (typeof input === "string" || input instanceof URL) ? String(input) : (input && input.url);
        if (url && simideIsBridgeUrl(url)) {
          init = Object.assign({}, init || {});
          var headers = new Headers(init.headers || (input && input.headers) || undefined);
          if (window.SIMIDE_BRIDGE_TOKEN && !headers.has("X-SimIDE-Token")) {
            headers.set("X-SimIDE-Token", window.SIMIDE_BRIDGE_TOKEN);
          }
          if (typeof init.body === "string" && !headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
          init.headers = headers;
        }
      } catch (e) { /* never block a request because of the wrapper */ }
      return nativeFetch(input, init);
    };
    wrapped.__simideTokenWrapped = true;
    window.fetch = wrapped;
  }

  window.simideEscapeHtml = simideBind__("simideEscapeHtml", simideEscapeHtml);
  window.simideEscapeAttr = simideBind__("simideEscapeAttr", simideEscapeAttr);
  window.simideSafeRelPath = simideBind__("simideSafeRelPath", simideSafeRelPath);
  window.simideScopeSvgIds = simideBind__("simideScopeSvgIds", simideScopeSvgIds);
  window.simideIsBridgeUrl = simideIsBridgeUrl;
  if (typeof window.SIMIDE_BRIDGE_TOKEN !== "string") window.SIMIDE_BRIDGE_TOKEN = "";
})();


// P91: one EPLAN-style look for every modal dialog — overlay > card > title row get shared classes
// (CSS in src/01: .simide-dlg-overlay / .simide-dlg / .simide-dlg-title). Works for static modals and
// for dialogs that modules build at runtime, without rewriting each dialog.
(function () {
  if (typeof document === "undefined" || typeof window === "undefined") return; // Node unit tests
  function isOverlay(el) {
    if (!el || el.nodeType !== 1 || el.classList.contains("simide-dlg-overlay")) return false;
    const st = (el.getAttribute("style") || "").replace(/\s+/g, "");
    return (el.classList.contains("fixed") && el.classList.contains("inset-0")) || (/position:fixed/.test(st) && /inset:0/.test(st));
  }
  function decorate(el) {
    if (!isOverlay(el)) return;
    const card = el.firstElementChild;
    if (!card) return;
    el.classList.add("simide-dlg-overlay");
    card.classList.add("simide-dlg");
    const head = card.firstElementChild;
    if (head && card.children.length > 1 && !head.querySelector("input,select,textarea,button,table") && (head.textContent || "").trim().length < 140) head.classList.add("simide-dlg-title");
  }
  window.simideDecorateDialogs = simideBind__("simideDecorateDialogs", function (root) { (root || document).querySelectorAll(".fixed.inset-0, body > div[style*='position']").forEach(decorate); });
  function start() {
    simideDecorateDialogs(document);
    if (typeof MutationObserver === "function") new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { decorate(n); if (n.querySelectorAll) n.querySelectorAll(".fixed.inset-0").forEach(decorate); } }))).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else if (document.body) start();
})();
