// SimIDE — Package B / B1 (P181): first-class nets on top of the conductor union-find. Pure: no DOM, no window.
//
// Stored in diagram.json (schema v3) as `nets`: only nets that carry user data —
//   { id: "net_7", anchor: "<device>:<pin>", name, nameSource: "user", wireNo, class, potential }
// Every other net is derived ("auto"). A stored net binds to the conductor component that contains its anchor
// connection point (like a net label in KiCad / a potential definition point in EPLAN), so the file does not change
// when conductors are added or removed elsewhere. Two stored nets on one component = conflict; a stored net whose
// anchor is on no conductor = orphan (both kept, reported by the Check run in B2).

import { csvCell } from "./design_export.mjs";

export const NET_CLASSES = Object.freeze(["", "power", "control", "signal", "bus", "pe"]);
const LIMITS = { id: 40, anchor: 120, name: 80, wireNo: 24, potential: 24 };

const text = (v, n) =>
  String(v === null || v === undefined ? "" : v)
    .replace(/[<>"'`\u0000-\u001f]/g, "")
    .trim()
    .slice(0, n);
const isEndpoint = (s) => /^[^:\s]+:[^\s]+$/.test(s);

// One stored net record, cleaned; null when it cannot be bound (no id or no "<device>:<pin>" anchor).
export function sanitizeNet(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const id = text(raw.id, LIMITS.id);
  const anchor = text(raw.anchor, LIMITS.anchor);
  if (!id || !isEndpoint(anchor)) return null;
  const cls = text(raw.class, 12).toLowerCase();
  return {
    id,
    anchor,
    name: text(raw.name, LIMITS.name),
    nameSource: "user",
    wireNo: text(raw.wireNo, LIMITS.wireNo),
    class: NET_CLASSES.includes(cls) ? cls : "",
    potential: text(raw.potential, LIMITS.potential),
  };
}
const hasUserData = (n) => !!(n.name || n.wireNo || n.class || n.potential);

// The stored list, cleaned: invalid entries and later duplicate ids dropped, empty records removed.
export function normalizeNets(list) {
  const seen = new Set();
  const out = [];
  (Array.isArray(list) ? list : []).forEach((raw) => {
    const n = sanitizeNet(raw);
    if (!n || seen.has(n.id) || !hasUserData(n)) return;
    seen.add(n.id);
    out.push(n);
  });
  return out;
}

function unionFind() {
  const parent = new Map();
  const find = (a) => {
    if (!parent.has(a)) parent.set(a, a);
    while (parent.get(a) !== a) {
      parent.set(a, parent.get(parent.get(a)));
      a = parent.get(a);
    }
    return a;
  };
  return { find, union: (a, b) => parent.set(find(b), find(a)), has: (a) => parent.has(a) };
}
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const autoNetName = (endpoints) => (endpoints.length ? `Net-(${endpoints[0]})` : "Net-()");

// Conductor components: [{ key, endpoints (sorted), conductors (indices into schem.connections) }] + endpoint -> key.
function conductorComponents(conns) {
  const uf = unionFind();
  conns.forEach((c) => c && c[0] && c[1] && uf.union(String(c[0]), String(c[1])));
  const map = new Map();
  conns.forEach((c, i) => {
    if (!(c && c[0] && c[1])) return;
    const key = uf.find(String(c[0]));
    const comp = map.get(key) || map.set(key, { endpoints: new Set(), conductors: [] }).get(key);
    comp.endpoints.add(String(c[0]));
    comp.endpoints.add(String(c[1]));
    comp.conductors.push(i);
  });
  const comps = [...map.values()].map((c) => {
    const endpoints = [...c.endpoints].sort(byText);
    return { key: endpoints[0], endpoints, conductors: c.conductors };
  });
  comps.sort((a, b) => byText(a.key, b.key));
  const keyOf = new Map();
  comps.forEach((c) => c.endpoints.forEach((ep) => keyOf.set(ep, c.key)));
  return { comps, keyOf };
}

// All nets of a schematic: stored data bound by anchor, the rest derived.
// -> { nets: [{ key, id, name, nameSource, wireNo, class, potential, anchor, stored, endpoints, conductors }],
//      orphans: [stored net], conflicts: [{ key, ids: [kept id, ignored id, ...] }] }
export function resolveNets(schem) {
  const conns = schem && Array.isArray(schem.connections) ? schem.connections : [];
  const stored = normalizeNets(schem && schem.nets);
  const { comps, keyOf } = conductorComponents(conns);
  const boundTo = new Map();
  const orphans = [];
  const conflicts = new Map();
  stored.forEach((n) => {
    const key = keyOf.get(n.anchor);
    if (!key) return orphans.push(n);
    if (!boundTo.has(key)) return boundTo.set(key, n);
    (conflicts.get(key) || conflicts.set(key, [boundTo.get(key).id]).get(key)).push(n.id);
  });
  const nets = comps.map((c) => {
    const n = boundTo.get(c.key);
    const base = { key: c.key, endpoints: c.endpoints, conductors: c.conductors, stored: !!n };
    if (!n) return Object.assign(base, { id: "", name: autoNetName(c.endpoints), nameSource: "auto", wireNo: "", class: "", potential: "", anchor: "" });
    return Object.assign(base, n, { name: n.name || autoNetName(c.endpoints), nameSource: n.name ? "user" : "auto" });
  });
  return { nets, orphans, conflicts: [...conflicts].map(([key, ids]) => ({ key, ids })) };
}

// The resolved net a connection point or conductor index belongs to (null when it is on no conductor).
export function netOf(schem, ref) {
  const r = resolveNets(schem);
  const hit = typeof ref === "number" ? (n) => n.conductors.includes(ref) : (n) => n.endpoints.includes(String(ref));
  return r.nets.find(hit) || null;
}

const nextNetId = (list) => "net_" + (list.reduce((m, n) => Math.max(m, Number((String(n.id).match(/^net_(\d+)$/) || [])[1]) || 0), 0) + 1);

// Set user data on the net of a connection point (or conductor index). Mutates schem.nets; returns the stored id,
// "" when the net ended up without user data (record removed), or null when the reference is on no conductor.
// patch: { name?, wireNo?, class?, potential? } — only the given fields change.
export function setNetData(schem, ref, patch) {
  if (!schem || typeof schem !== "object") return null;
  const net = netOf(schem, ref);
  if (!net) return null;
  const list = normalizeNets(schem.nets);
  let rec = net.stored ? list.find((n) => n.id === net.id) : null;
  if (!rec) {
    rec = { id: nextNetId(list), anchor: net.endpoints[0], name: "", nameSource: "user", wireNo: "", class: "", potential: "" };
    list.push(rec);
  }
  ["name", "wireNo", "class", "potential"].forEach((k) => {
    if (patch && Object.prototype.hasOwnProperty.call(patch, k)) rec[k] = patch[k];
  });
  const clean = sanitizeNet(rec);
  const idx = list.indexOf(rec);
  if (clean && hasUserData(clean)) list[idx] = clean;
  else list.splice(idx, 1);
  schem.nets = list;
  return clean && hasUserData(clean) ? clean.id : "";
}

// Schema v2 -> v3 (called by the migration owner, sheets_viewports.mjs): `nets` becomes a clean list.
export function migrateNetsToV3(d) {
  d.nets = normalizeNets(d.nets);
  return d;
}

// ------------------------------------------------------------------ B2: Check run, wire numbers (P181)
const deviceOf = (ep) => String(ep).slice(0, String(ep).lastIndexOf(":"));
const pinOf = (ep) => String(ep).slice(String(ep).lastIndexOf(":") + 1);
const focusOn = (ep) => ({ partId: deviceOf(ep), pin: pinOf(ep) });
const groupBy = (list, keyOf) => {
  const by = new Map();
  list.forEach((x) => {
    const k = keyOf(x);
    if (k !== null) (by.get(k) || by.set(k, []).get(k)).push(x);
  });
  return by;
};

// Check run messages of the nets (rule "simide-nets"):
//   ERC-NET-001 (error)   two net definitions on one conductor network — only the first is used;
//   ERC-NET-002 (warning) a net definition whose anchor point is on no conductor — its data is not shown;
//   ERC-NET-003 (error)   one wire number or user net name on two nets that are not connected.
export function netMessages(schem) {
  const r = resolveNets(schem);
  const out = [];
  r.conflicts.forEach((c) =>
    out.push(Object.assign({ severity: "error", code: "ERC-NET-001",
      text: `Net definitions ${c.ids.join(", ")} sit on one conductor network (${c.key}); only ${c.ids[0]} is used. Delete the others in Nets & wire numbers.` }, focusOn(c.key))));
  r.orphans.forEach((n) =>
    out.push(Object.assign({ severity: "warning", code: "ERC-NET-002",
      text: `Net ${n.name || n.wireNo || n.id} is bound to ${n.anchor}, which is on no conductor, so its data is not shown. Reconnect the point or delete the net in Nets & wire numbers.` }, focusOn(n.anchor))));
  [["wireNo", "Wire number"], ["name", "Net name"]].forEach(([field, label]) => {
    const by = groupBy(r.nets, (n) => (n[field] && (field !== "name" || n.nameSource === "user") ? n[field] : null));
    by.forEach((nets, value) => {
      if (nets.length < 2) return;
      out.push(Object.assign({ severity: "error", code: "ERC-NET-003",
        text: `${label} ${value} is used by ${nets.length} nets that are not connected (${nets.map((n) => n.key).join(", ")}). Each net needs its own identifier.` }, focusOn(nets[1].key)));
    });
  });
  return out;
}

// Renumber wires (EPLAN "Number connections"): each net gets prefix + counter, in the given order.
// opts: start (1), prefix (""), mode "all" | "missing" (keep existing numbers, fill only the empty ones),
//   order: [net key] (nets not listed follow in key order), skip: classes left as they are (default ["pe"]).
// Mutates schem.nets; returns the changes [{ key, from, to }] (the caller records one undo step first).
export function renumberWires(schem, opts) {
  const o = opts || {};
  const start = Number.isFinite(Number(o.start)) && Number(o.start) >= 0 && String(o.start).trim() !== "" ? Math.floor(Number(o.start)) : 1;
  const prefix = text(o.prefix, 12);
  const skip = new Set(Array.isArray(o.skip) ? o.skip : ["pe"]);
  const missingOnly = o.mode === "missing";
  const r = resolveNets(schem);
  const rank = new Map((Array.isArray(o.order) ? o.order : []).map((k, i) => [k, i]));
  const rankOf = (n) => (rank.has(n.key) ? rank.get(n.key) : rank.size);
  const todo = r.nets.filter((n) => !skip.has(n.class)).sort((a, b) => rankOf(a) - rankOf(b) || byText(a.key, b.key));
  const kept = r.nets.filter((n) => skip.has(n.class) || (missingOnly && n.wireNo));
  const used = new Set(kept.map((n) => n.wireNo).filter(Boolean));
  let k = start;
  const next = () => {
    while (used.has(prefix + k)) k++;
    used.add(prefix + k);
    return prefix + k++;
  };
  const changes = [];
  todo.forEach((n) => {
    if (missingOnly && n.wireNo) return;
    const to = next();
    if (to !== n.wireNo) changes.push({ key: n.key, from: n.wireNo, to });
  });
  changes.forEach((c) => setNetData(schem, c.key, { wireNo: c.to }));
  return changes;
}

// Wire number of each conductor: Map(conductor index -> wire number), only conductors of numbered nets.
export function conductorWireNumbers(schem) {
  const out = new Map();
  resolveNets(schem).nets.forEach((n) => n.wireNo && n.conductors.forEach((i) => out.set(i, n.wireNo)));
  return out;
}

// Delete a stored net record by id (orphans and ignored conflicting records). Returns true when one was removed.
export function deleteNet(schem, id) {
  if (!schem || typeof schem !== "object") return false;
  const list = normalizeNets(schem.nets);
  const keep = list.filter((n) => n.id !== id);
  schem.nets = keep;
  return keep.length !== list.length;
}

// ------------------------------------------------------------------ B4: potentials, wire list (P181)
// Potential navigator: nets grouped by their potential, named potentials first (name order), then "" (none).
export function potentialGroups(schem) {
  const by = groupBy(resolveNets(schem).nets, (n) => n.potential);
  return [...by]
    .map(([potential, nets]) => ({ potential, nets }))
    .sort((a, b) => Number(a.potential === "") - Number(b.potential === "") || byText(a.potential, b.potential));
}

// Wire list (EPLAN "Connection list"): one row per conductor, nets in key order.
// opts.tagOf(endpoint) -> display text of a connection point; opts.pageOf(conductor index) -> page text.
export function wireListRows(schem, opts) {
  const o = opts || {};
  const tagOf = typeof o.tagOf === "function" ? o.tagOf : (ep) => ep;
  const pageOf = typeof o.pageOf === "function" ? o.pageOf : () => "";
  const conns = schem && Array.isArray(schem.connections) ? schem.connections : [];
  const rows = [];
  resolveNets(schem).nets.forEach((n) =>
    n.conductors.forEach((i) => {
      const c = conns[i];
      const m = (c && c[4]) || {};
      rows.push({ wireNo: n.wireNo, net: n.name, potential: n.potential, class: n.class, from: tagOf(String(c[0])), to: tagOf(String(c[1])),
        xsec: m.xsec || "", ctype: m.ctype || "", ccode: m.ccode || "", page: pageOf(i), conductor: i });
    }),
  );
  return rows;
}
const WIRE_LIST_COLUMNS = [["wireNo", "Wire no."], ["net", "Net"], ["potential", "Potential"], ["class", "Class"], ["from", "From"], ["to", "To"],
  ["xsec", "Cross-section"], ["ctype", "Type"], ["ccode", "Colour"], ["page", "Page"]];
export function wireListCsv(rows) {
  const lines = [WIRE_LIST_COLUMNS.map(([, h]) => csvCell(h)).join(",")];
  (rows || []).forEach((r) => lines.push(WIRE_LIST_COLUMNS.map(([k]) => csvCell(r[k])).join(",")));
  return "\ufeff" + lines.join("\r\n") + "\r\n"; // BOM: spreadsheets read UTF-8 (mm², names)
}

export const SIMIDE_GLOBALS = Object.freeze({
  SIMIDE_NET_CLASSES: NET_CLASSES,
  simideNormalizeNets: normalizeNets,
  simideResolveNets: resolveNets,
  simideNetOf: netOf,
  simideSetNetData: setNetData,
  simideAutoNetName: autoNetName,
  simideNetMessages: netMessages,
  simideRenumberWires: renumberWires,
  simideConductorWireNumbers: conductorWireNumbers,
  simideDeleteNet: deleteNet,
  simidePotentialGroups: potentialGroups,
  simideWireListRows: wireListRows,
  simideWireListCsv: wireListCsv,
});
