// SimIDE — SEL-1 / SEL-2 (P181): properties of a multi-selection (AutoCAD *VARIES*) and Select similar (AutoCAD
// SELECTSIMILAR / Quick Select). Pure: no DOM, no window.
import { resolveNets } from "./nets.mjs";

export const VARIES = "*VARIES*";

const text = (v, n) =>
  String(v === null || v === undefined ? "" : v)
    .replace(/[<>"`\u0000-\u001f]/g, "")
    .trim()
    .slice(0, n);

// IEC 81346-1 location aspect: "+" + code ("S1" -> "+S1", "+cab1.r2" -> "+CAB1.R2"); "" when empty.
export function normalizeLocation(raw) {
  const body = text(raw, 24).replace(/\s+/g, "").replace(/^\++/, "").replace(/[^A-Za-z0-9.+_-]/g, "");
  return body ? "+" + body.toUpperCase() : "";
}

// (uppercase like device tags: +s1 and +S1 are one location)
// Device properties a multi-selection edits at once (part.attrs keys).
export const SELECTION_FIELDS = Object.freeze({
  funcText: { label: "Function", clean: (v) => String(v === null || v === undefined ? "" : v).replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 60) },
  location: { label: "Location (+)", clean: normalizeLocation },
  manufacturer: { label: "Manufacturer", clean: (v) => text(v, 40) },
  partNumber: { label: "Part no.", clean: (v) => text(v, 40) },
});

const attrOf = (p, key) => String((p && p.attrs && p.attrs[key]) || "");

// The value shown for a field: the shared value, or "" + varies when the devices differ.
export function commonField(parts, key) {
  const vals = [...new Set((parts || []).filter(Boolean).map((p) => attrOf(p, key)))];
  return vals.length === 1 ? { value: vals[0], varies: false } : { value: "", varies: vals.length > 1 };
}

// Set a field on every device. onFirstChange() runs once before the first change (the caller records one undo step
// there). Returns the number of devices that changed; 0 = nothing to undo.
export function setFieldOnParts(parts, key, raw, onFirstChange) {
  const field = SELECTION_FIELDS[key];
  if (!field) return 0;
  const value = field.clean(raw);
  const todo = (parts || []).filter((p) => p && attrOf(p, key) !== value);
  if (todo.length && typeof onFirstChange === "function") onFirstChange();
  todo.forEach((p) => {
    if (!p.attrs || typeof p.attrs !== "object") p.attrs = {};
    if (value) p.attrs[key] = value;
    else delete p.attrs[key];
  });
  return todo.length;
}

// Lock of a selection (AutoCAD): one state for all — lock all when any is unlocked, else unlock all.
export const groupLockTarget = (states) => !(states || []).every(Boolean);

// ------------------------------------------------------------------ SEL-2: Select similar
export const SIMILAR_BY = Object.freeze(["type", "code", "page", "net"]);
// IEC 81346-2 class letters of a device tag: "-KF3" -> "KF", "-A1-K2" -> "K" (last level), "" when none.
export function classLetters(tag) {
  const last = String(tag || "").split("-").pop() || "";
  const m = last.match(/^[A-Za-z]+/);
  return m ? m[0].toUpperCase() : "";
}
const deviceOf = (ep) => String(ep).slice(0, String(ep).lastIndexOf(":"));
// devices that share a net with the device `id`
function netPeers(schem, id) {
  const peers = new Set();
  resolveNets(schem).nets.forEach((n) => {
    const devs = n.endpoints.map(deviceOf);
    if (devs.includes(id)) devs.forEach((d) => peers.add(d));
  });
  return peers;
}

// Devices like the reference device. by: "type" | "code" (IEC class letters) | "page" | "net" (shares a net).
// ctx: { codeOf(part) -> tag, pageOf(part) -> page id, candidate(part) -> bool (e.g. shown on this canvas) }.
// -> ids, the reference first; [] when the reference or the criterion is unknown.
export function similarPartIds(schem, refId, by, ctx) {
  const c = ctx || {};
  const parts = (schem && Array.isArray(schem.parts) ? schem.parts : []).filter((p) => p && p.id !== undefined && p.id !== null);
  const ref = parts.find((p) => String(p.id) === String(refId));
  if (!ref) return [];
  const codeOf = (p) => classLetters(typeof c.codeOf === "function" ? c.codeOf(p) : "");
  const pageOf = (p) => (typeof c.pageOf === "function" ? c.pageOf(p) : "");
  const tests = {
    type: () => (p) => String(p.type) === String(ref.type),
    code: () => {
      const want = codeOf(ref);
      return (p) => !!want && codeOf(p) === want;
    },
    page: () => {
      const want = pageOf(ref);
      return (p) => !!want && pageOf(p) === want;
    },
    net: () => {
      const peers = netPeers(schem, String(ref.id));
      return (p) => peers.has(String(p.id));
    },
  };
  if (!Object.prototype.hasOwnProperty.call(tests, by)) return [];
  const like = tests[by]();
  const candidate = typeof c.candidate === "function" ? c.candidate : () => true;
  const others = parts.filter((p) => p !== ref && candidate(p) && like(p)).map((p) => String(p.id));
  return [String(ref.id)].concat(others);
}

export const SIMIDE_GLOBALS = Object.freeze({
  SIMIDE_VARIES: VARIES,
  SIMIDE_SELECTION_FIELDS: SELECTION_FIELDS,
  SIMIDE_SIMILAR_BY: SIMILAR_BY,
  simideNormalizeLocation: normalizeLocation,
  simideCommonField: commonField,
  simideSetFieldOnParts: setFieldOnParts,
  simideGroupLockTarget: groupLockTarget,
  simideClassLetters: classLetters,
  simideSimilarPartIds: similarPartIds,
});
