// SimIDE refactor helper (P150 CLEAN-6b): differential fuzz of an old vs new ES module. Random nested inputs built from
// the key names you pass (KEYS=a,b,c); each function is called on identical deep copies and results + mutated args compared.
// Usage: KEYS=id,type,x node tools/refactor/fuzz_equiv.mjs <old.mjs> <new.mjs> fnA,fnB [argCount]
// For functions that need callbacks or a specific shape, write a targeted generator (see docs/WORKING_METHOD.md §4.8).
let seed = 12345;
export const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const KEYS = (process.env.KEYS || "").split(",").filter(Boolean);
const atoms = [
  undefined,
  null,
  0,
  1,
  -3,
  2.5,
  1e9,
  NaN,
  "",
  "x",
  "A3",
  "A4",
  "B2",
  "portrait",
  "landscape",
  "sub",
  "main",
  "parts",
  "all",
  "named_view",
  "schematic",
  "wiring",
  "page",
  true,
  false,
  "id_1",
  "vp2",
  "p 9",
  "#fff",
  "active:sub:s1",
  "active:main",
  "rect",
  "text",
  "attr",
  "rect",
  "text",
  "attr",
  "center",
  "right",
  "top",
  "bottom",
  "accent",
  "muted",
  "white",
  "monochrome",
  "width",
  "drawn_by",
  "a_b",
  120,
  3.3,
];
function gen(d = 0) {
  const r = rnd();
  if (d > 3 || r < 0.45) return pick(atoms);
  if (r < 0.6) return Array.from({ length: Math.floor(rnd() * 4) }, () => gen(d + 1));
  const o = {};
  const n = Math.floor(rnd() * 7);
  for (let i = 0; i < n; i++) o[pick(KEYS.length ? KEYS : ["a"])] = gen(d + 1);
  return o;
}
const [oldP, newP, fns, nArgs] = process.argv.slice(2);
const A = await import(oldP),
  B = await import(newP);
const ser = (f) => {
  try {
    const r = f();
    return JSON.stringify(r, (k, v) => (v instanceof Set ? [...v] : typeof v === "number" && isNaN(v) ? "NaN" : v));
  } catch (e) {
    return "THROW " + e.message;
  }
};
let n = 0,
  bad = 0;
for (const fn of fns.split(","))
  for (let i = 0; i < 20000; i++) {
    const args = Array.from({ length: +nArgs || 2 }, () => gen());
    const a1 = structuredClone(args),
      a2 = structuredClone(args);
    n++;
    const r1 = ser(() => [A[fn](...a1), a1]),
      r2 = ser(() => [B[fn](...a2), a2]);
    if (r1 !== r2) {
      if (bad++ < 3) console.log("DIFF", fn, JSON.stringify(args).slice(0, 300), "\n ", r1.slice(0, 200), "\n ", r2.slice(0, 200));
    }
  }
console.log(`${fns}: ${n} cases, ${bad} differ`);
process.exit(bad ? 1 : 0);
