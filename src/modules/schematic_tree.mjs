// SimIDE ES module (P148 CLEAN-4b): schematic tree config, operations, index and numbering model (pure)
// Pure core moved verbatim from src/03h_schematic_tree.js (block @@SIMIDE_SCHEM_TREE_BEGIN/_END). Linked into src/00b_esm_modules.gen.js by
// tools/build_esm_modules.py; src/03h_schematic_tree.js publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.


const GROUP_RE = /^grp_[A-Za-z0-9_]{1,40}$/;
const clean = (s, d) => { const t = String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60); return t || d; };
const clone = o => JSON.parse(JSON.stringify(o));

// ------------------------------------------------------------------ configuration
// Always returns a complete, consistent config for the nodes that exist: every node exactly once (in a group
// or in root), unknown ids dropped, groups unique, root = ordered group ids + ungrouped node ids.
// Every existing node is placed exactly once: in the first group that lists it, else in root.
function createPlacement(nodeIds) {
  const ids = (Array.isArray(nodeIds) ? nodeIds : []).map(String);
  const idSet = new Set(ids), placed = new Set();
  return {
    ids,
    canPlace: n => idSet.has(n) && !placed.has(n),
    place: n => { placed.add(n); },
    isPlaced: n => placed.has(n)
  };
}
// Valid, unique groups (at most 100) with their not-yet-placed children.
function normalizeGroups(list, placement) {
  const groups = [], usedG = new Set();
  (Array.isArray(list) ? list : []).slice(0, 100).forEach(g => {
    if (!g || typeof g !== "object") return;
    const id = String(g.id || "");
    if (!GROUP_RE.test(id) || usedG.has(id)) return;
    usedG.add(id);
    const children = [];
    (Array.isArray(g.children) ? g.children : []).map(String).forEach(n => { if (placement.canPlace(n)) { placement.place(n); children.push(n); } });
    groups.push({ id, name: clean(g.name, "Group"), expanded: g.expanded !== false, children });
  });
  return { groups, usedG };
}
// Root order: the saved order first (groups once, ungrouped nodes once), then missing groups, then missing nodes.
function orderRoot(savedRoot, grouping, placement) {
  const rootList = [], inRoot = new Set();
  const addRoot = e => { inRoot.add(e); rootList.push(e); };
  (Array.isArray(savedRoot) ? savedRoot : []).map(String).forEach(e => {
    if (grouping.usedG.has(e)) { if (!inRoot.has(e)) addRoot(e); }
    else if (placement.canPlace(e)) { placement.place(e); addRoot(e); }
  });
  grouping.groups.forEach(g => { if (!inRoot.has(g.id)) addRoot(g.id); });
  placement.ids.forEach(n => { if (!placement.isPlaced(n)) { placement.place(n); rootList.push(n); } });
  return rootList;
}
function normalizeOpenState(saved) {
  const open = {};
  if (saved && typeof saved === "object") Object.keys(saved).slice(0, 2000).forEach(k => { if (k.length <= 160) open[k] = !!saved[k]; });
  return open;
}
export function normalizeConfig(cfg, nodeIds) {
  const c = (cfg && typeof cfg === "object") ? cfg : {};
  const placement = createPlacement(nodeIds);
  const grouping = normalizeGroups(c.groups, placement);
  const root = orderRoot(c.root, grouping, placement);
  return { version: 1, page_numbering: c.page_numbering === "node" ? "node" : "project", groups: grouping.groups, root, open: normalizeOpenState(c.open) };
}

function removeNode(c, nodeId) {
  c.root = c.root.filter(x => x !== nodeId);
  c.groups.forEach(g => { g.children = g.children.filter(x => x !== nodeId); });
}
function nextGroupId(c) {
  const used = new Set(c.groups.map(g => g.id));
  let n = c.groups.length + 1, id = `grp_${n}`;
  while (used.has(id)) id = `grp_${++n}`;
  return id;
}
// returns { cfg, id }
export function addGroup(cfg, name, nodeIds) {
  const c = clone(cfg);
  const id = nextGroupId(c);
  const moving = (nodeIds || []).map(String);
  let at = c.root.length;
  const firstIdx = moving.map(n => c.root.indexOf(n)).filter(i => i >= 0);
  if (firstIdx.length) at = Math.min.apply(null, firstIdx);
  moving.forEach(n => removeNode(c, n));
  at = Math.min(at, c.root.length);
  c.groups.push({ id, name: clean(name, "Group"), expanded: true, children: moving.filter(n => !c.groups.some(g => g.children.indexOf(n) !== -1)) });
  c.root.splice(at, 0, id);
  return { cfg: c, id };
}
export function renameGroup(cfg, id, name) {
  const c = clone(cfg);
  const g = c.groups.find(x => x.id === id);
  if (g) g.name = clean(name, g.name);
  return c;
}
// Deleting a group never deletes nodes: they take the group's place in root.
export function deleteGroup(cfg, id) {
  const c = clone(cfg);
  const g = c.groups.find(x => x.id === id);
  if (!g) return c;
  const at = c.root.indexOf(id);
  c.groups = c.groups.filter(x => x.id !== id);
  c.root.splice(at < 0 ? c.root.length : at, at < 0 ? 0 : 1, ...g.children);
  delete c.open["grp:" + id];
  return c;
}
// Move a node to a group (groupId) or to root (null), before beforeId (a node id in that container, or a group id in root).
export function moveNode(cfg, nodeId, target) {
  const c = clone(cfg);
  const t = target || {};
  const known = c.root.indexOf(nodeId) !== -1 || c.groups.some(g => g.children.indexOf(nodeId) !== -1);
  if (!known) return c;
  removeNode(c, nodeId);
  const list = t.groupId ? (c.groups.find(g => g.id === t.groupId) || {}).children : c.root;
  if (!list) { c.root.push(nodeId); return c; }
  const at = t.beforeId ? list.indexOf(t.beforeId) : -1;
  if (at >= 0) list.splice(at, 0, nodeId); else list.push(nodeId);
  return c;
}
export function moveGroup(cfg, groupId, beforeId) {
  const c = clone(cfg);
  if (c.root.indexOf(groupId) === -1) return c;
  c.root = c.root.filter(x => x !== groupId);
  const at = beforeId ? c.root.indexOf(beforeId) : -1;
  if (at >= 0) c.root.splice(at, 0, groupId); else c.root.push(groupId);
  return c;
}
// key: "grp:<id>" | "<nodeId>" | "<nodeId>/<subPartId>"
export function setOpen(cfg, key, value) {
  const c = clone(cfg);
  if (key.indexOf("grp:") === 0) { const g = c.groups.find(x => x.id === key.slice(4)); if (g) g.expanded = !!value; }
  else c.open[key] = !!value;
  return c;
}
export function setNumbering(cfg, mode) {
  const c = clone(cfg);
  c.page_numbering = mode === "node" ? "node" : "project";
  return c;
}

// ------------------------------------------------------------------ index of ONE schematic (no mutation)
function pageList(schem) {
  const raw = (schem && Array.isArray(schem.schemPages) && schem.schemPages.length) ? schem.schemPages : null;
  if (!raw) return [{ id: "page_1", title: "Page 1 — Main Circuit", desc: "" }];
  return raw.map((pg, i) => ({ id: String((pg && pg.id) || `page_${i + 1}`), title: String((pg && pg.title) || `Page ${i + 1}`).slice(0, 120), desc: String((pg && pg.desc) || "").slice(0, 200) , project: !!(pg && pg.kind === "toc" && pg.tocScope === "project"), back: ["iolist","terminals","cables","partslist"].indexOf(pg && pg.kind) >= 0 }));
}
function partPageId(part, pages) {
  const raw = part.schemPageId || (part.attrs && part.attrs.schemPageId) || pages[0].id;
  return pages.some(p => p.id === raw) ? raw : pages[0].id;
}
const safeCall = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };
// The part's embedded sub-assembly, else the one the caller resolves (e.g. from its sub file).
function subSchematicOf(p, o) {
  const sub = (p.sub_schematic && Array.isArray(p.sub_schematic.parts)) ? p.sub_schematic : null;
  if (!sub && o.resolveSub) return safeCall(() => o.resolveSub(p), null);
  return sub;
}
function subEntry(p, sub) {
  return { id: String(p.id), title: String(p.label || p.id).slice(0, 80), file: String(p.sub_file || ""), devices: sub.parts.length, connections: (sub.connections || []).length,
    pages: pageList(sub).map(pg => ({ id: pg.id, title: pg.title })) }; // Permintaan 56: numbered like other pages; P76: titles for the ToC
}
const hasPartId = (p) => p && p.id !== undefined && p.id !== null;
const designatorOf = (p, schem, o) => o.designator ? safeCall(() => o.designator(p, schem), "") : "";
// Index entry of one page: its device count and tags, plus the project / back-matter markers.
const pageEntry = (pg, tally) => Object.assign({ id: pg.id, title: pg.title, desc: pg.desc, devices: tally.devices, tags: tally.tags }, pg.project ? { project: true } : {}, pg.back ? { back: true } : {});
const emptyEntry = (meta) => ({ id: String(meta.id), name: String(meta.name || meta.id), folder: String(meta.folder || ""), hasDiagram: false, pages: [], subs: [], devices: 0, connections: 0, errors: null, warnings: null });
// meta: { id, name, folder }; opts: { designator(part, schem) -> tag, resolveSub(part) -> sub schematic | null }
export function indexNode(meta, schem, opts) {
  const o = opts || {};
  const entry = emptyEntry(meta);
  if (!schem || !Array.isArray(schem.parts)) return entry;
  entry.hasDiagram = true;
  const pages = pageList(schem);
  const per = {};
  pages.forEach(pg => { per[pg.id] = { devices: 0, tags: [] }; });
  schem.parts.forEach(p => {
    if (!hasPartId(p)) return;
    const pid = partPageId(p, pages);
    per[pid].devices++;
    entry.devices++;
    const tag = designatorOf(p, schem, o);
    if (tag) per[pid].tags.push(String(tag).toUpperCase());
    const sub = subSchematicOf(p, o);
    if (sub && Array.isArray(sub.parts)) entry.subs.push(subEntry(p, sub));
  });
  entry.connections = (schem.connections || []).length;
  entry.pages = pages.map(pg => pageEntry(pg, per[pg.id]));
  return entry;
}

// ------------------------------------------------------------------ model + project-wide page numbers
// Hands out page numbers in tree order: project = running number over the whole project, local = per system;
// num is the one shown for the chosen numbering mode. Every entry is also stored in numbers[key].
function createPageNumberer(mode) {
  const numbers = {};
  let counter = 0;
  return {
    numbers,
    get total() { return counter; },
    assign(key, local) {
      counter++;
      const e = { local, project: counter, num: mode === "project" ? counter : local };
      numbers[key] = e;
      return e;
    }
  };
}
// Node ids listed at the top level, groups expanded into their children (tree order).
const topLevelNodeIds = (c) => c.root.flatMap(e => { const g = c.groups.find(x => x.id === e); return g ? g.children : [e]; });
// Permintaan 72: project-level pages (a Whole-project table of contents) belong to the top-level object —
// shown above every system and numbered first (IEC 61355 / EPLAN: project documents before the systems).
function projectDocPages(c, byId, numberer) {
  const projectPages = [];
  topLevelNodeIds(c).forEach(id => { const n = byId.get(id); if (n) (n.pages || []).forEach(pg => { if (pg.project) projectPages.push({ n, pg }); }); });
  return projectPages.map(({ n, pg }, i) => {
    const e = numberer.assign(`${n.id}|${pg.id}`, i + 1);
    e.projectLevel = true;
    return { kind: "page", id: pg.id, nodeId: n.id, title: pg.title, desc: pg.desc, devices: 0, tags: [], local: e.local, project: e.project, num: e.num, projectLevel: true };
  });
}
// P104: IEC 61355 / EPLAN order inside a system — front matter + circuit pages, then the sub-assembly
// circuit pages, then the back-matter reports (PLC I/O overview, terminals, cables, parts list) last.
function buildNodeEntry(n, c, numberer) {
  let localN = 0;
  const mkPage = pg => {
    const e = numberer.assign(`${n.id}|${pg.id}`, ++localN);
    return { kind: "page", id: pg.id, nodeId: n.id, title: pg.title, desc: pg.desc, devices: pg.devices, tags: pg.tags || [], local: e.local, project: e.project, num: e.num, back: !!pg.back };
  };
  const mkSub = s => {
    const sp = (Array.isArray(s.pages) && s.pages.length ? s.pages : [{ id: "page_1" }])
      .map(pg => Object.assign({ id: pg.id }, numberer.assign(`${n.id}|sub:${s.id}|${pg.id}`, ++localN)));
    return { kind: "sub", id: s.id, nodeId: n.id, title: s.title, file: s.file, devices: s.devices, connections: s.connections, open: c.open[`${n.id}/${s.id}`] === true,
      pages: sp, num: sp.length ? sp[0].num : null };
  };
  const own = n.pages.filter(pg => !pg.project);
  const pages = own.filter(pg => !pg.back).map(mkPage);
  const subs = n.subs.map(mkSub);
  own.filter(pg => pg.back).forEach(pg => pages.push(mkPage(pg)));
  return {
    kind: "node", id: n.id, name: n.name, folder: n.folder, hasDiagram: n.hasDiagram, open: c.open[n.id] !== false,
    devices: n.devices, connections: n.connections, errors: n.errors, warnings: n.warnings, pageCount: pages.length, pages, subs
  };
}
const sumOf = (list, f) => list.reduce((s, k) => s + f(k), 0);
const pagesWithSubs = (k) => k.pages.length + sumOf(k.subs, x => x.pages ? x.pages.length : 0);
function groupCounts(kids) {
  return { nodes: kids.length, pages: sumOf(kids, pagesWithSubs), devices: sumOf(kids, k => k.devices),
    errors: sumOf(kids, k => k.errors || 0), warnings: sumOf(kids, k => k.warnings || 0) };
}
// index: { nodes: [indexNode result] }  ->  { config, roots, numbers, totalPages, nodeOrder, mode }
export function buildModel(index, cfg) {
  const nodes = (index && Array.isArray(index.nodes)) ? index.nodes : [];
  const byId = new Map(nodes.map(n => [n.id, n]));
  const c = normalizeConfig(cfg, nodes.map(n => n.id));
  const mode = c.page_numbering;
  const numberer = createPageNumberer(mode);
  const nodeOrder = [];
  const projDocs = projectDocPages(c, byId, numberer);
  const mkNode = n => { nodeOrder.push(n.id); return buildNodeEntry(n, c, numberer); };
  const roots = [];
  if (projDocs.length) roots.push({ kind: "project-docs", id: "__project__", name: "Project documents", pages: projDocs });
  c.root.forEach(e => {
    const g = c.groups.find(x => x.id === e);
    if (g) {
      const kids = g.children.map(id => byId.get(id)).filter(Boolean).map(mkNode);
      roots.push({ kind: "group", id: g.id, name: g.name, open: g.expanded, children: kids, counts: groupCounts(kids) });
    } else if (byId.has(e)) roots.push(mkNode(byId.get(e)));
  });
  const totalPages = numberer.total;
  return { config: c, roots, numbers: numberer.numbers, totalPages, nodeOrder, mode, total: mode === "project" ? totalPages : null };
}

// Search matcher: names / descriptions contain q (case-insensitive); device tags contain Q (upper case).
function createMatcher(q) {
  const qu = q.toUpperCase();
  const has = s => String(s || "").toLowerCase().indexOf(q) !== -1;
  return { has, tag: t => t.indexOf(qu) !== -1 };
}
// A node stays when it matches itself (then all its pages / subs stay) or through some page / sub-assembly.
function filterNode(n, m) {
  const selfHit = m.has(n.name) || m.has(n.folder);
  const pages = n.pages.filter(p => selfHit || m.has(p.title) || m.has(p.desc) || p.tags.some(m.tag));
  const subs = n.subs.filter(s => selfHit || m.has(s.title) || m.has(s.file));
  if (!selfHit && !pages.length && !subs.length) return null;
  return { node: Object.assign({}, n, { open: true, pages, subs, hit: selfHit }), hits: (selfHit ? 1 : 0) + pages.length + subs.length };
}
// A group that matches keeps every node; otherwise it keeps the nodes that match.
function filterGroup(r, m) {
  const gHit = m.has(r.name);
  let hits = gHit ? 1 : 0;
  const kids = r.children.map(k => {
    if (gHit) return Object.assign({}, k, { open: k.open });
    const f = filterNode(k, m);
    if (f) hits += f.hits;
    return f && f.node;
  }).filter(Boolean);
  return gHit || kids.length ? { root: Object.assign({}, r, { open: true, children: kids, hit: gHit }), hits } : { root: null, hits };
}
// One top-level entry -> { root|null, hits }.
function filterRoot(r, m) {
  if (r.kind === "group") return filterGroup(r, m);
  if (r.kind === "project-docs") {
    const pg = r.pages.filter(p => m.has(p.title));
    return pg.length ? { root: Object.assign({}, r, { pages: pg }), hits: pg.length } : { root: null, hits: 0 };
  }
  const f = filterNode(r, m);
  return f ? { root: f.node, hits: f.hits } : { root: null, hits: 0 };
}
// Case-insensitive search over group / node / page / sub-assembly names, page descriptions and device tags.
export function filterModel(model, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return Object.assign({}, model, { query: "", hits: 0 });
  const m = createMatcher(q);
  let hits = 0;
  const roots = [];
  model.roots.forEach(r => { const f = filterRoot(r, m); hits += f.hits; if (f.root) roots.push(f.root); });
  return Object.assign({}, model, { roots, query: q, hits });
}

// Node ids (tree order) of a scope: { type: "project" } | { type: "group", id } | { type: "node", id }
export function scopeNodes(model, scope) {
  const s = scope || { type: "project" };
  if (s.type === "node") return model.nodeOrder.indexOf(String(s.id)) >= 0 ? [String(s.id)] : [];
  if (s.type === "group") {
    const g = model.roots.find(r => r.kind === "group" && r.id === s.id);
    return g ? g.children.map(k => k.id) : [];
  }
  return model.nodeOrder.slice();
}
// Bookmark path of a node: [group name?, node name]
export function pathOfNode(model, nodeId) {
  for (const r of model.roots) {
    if (r.kind === "group" && r.children.some(k => k.id === nodeId)) return [r.name, r.children.find(k => k.id === nodeId).name];
    if (r.kind === "node" && r.id === nodeId) return [r.name];
  }
  return [];
}

export const SIMIDE_GLOBALS = Object.freeze({
  simideNormalizeTreeConfig: normalizeConfig,
  simideTreeAddGroup: addGroup,
  simideTreeRenameGroup: renameGroup,
  simideTreeDeleteGroup: deleteGroup,
  simideTreeMoveNode: moveNode,
  simideTreeMoveGroup: moveGroup,
  simideTreeSetOpen: setOpen,
  simideTreeSetNumbering: setNumbering,
  simideIndexNode: indexNode,
  simideBuildTreeModel: buildModel,
  simideFilterTreeModel: filterModel,
  simideTreeScopeNodes: scopeNodes,
  simideTreePathOfNode: pathOfNode
});
