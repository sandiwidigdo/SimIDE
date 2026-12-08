// SimIDE — Package B / B1 (P181): first-class nets on top of the conductor union-find. Pure: no DOM, no window.
//
// Stored in diagram.json (schema v3) as `nets`: only nets that carry user data —
//   { id: "net_7", anchor: "<device>:<pin>", name, nameSource: "user", wireNo, class, potential }
// Every other net is derived ("auto"). A stored net binds to the conductor component that contains its anchor
// connection point (like a net label in KiCad / a potential definition point in EPLAN), so the file does not change
// when conductors are added or removed elsewhere. Two stored nets on one component = conflict; a stored net whose
// anchor is on no conductor = orphan (both kept, reported by the Check run in B2).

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

export const SIMIDE_GLOBALS = Object.freeze({
  SIMIDE_NET_CLASSES: NET_CLASSES,
  simideNormalizeNets: normalizeNets,
  simideResolveNets: resolveNets,
  simideNetOf: netOf,
  simideSetNetData: setNetData,
  simideAutoNetName: autoNetName,
});
