# ADR-0003 — Strict types across the whole codebase

- **Status:** Accepted — 5 Dec 2026 (user: "A3. Strict across the whole codebase"; P157)
- **Roadmap:** FND-A3 (replaces the CLEAN-8b target)

## Context
- `tools/typecheck.js` runs `tsc --checkJs` with `strict: false`; baseline 779 errors, core `src/modules` 0 errors (non-strict, zero tolerance since P155).
- Measured 5 Dec 2026 with `strict: true`: **10,523 errors** — TS7006 (implicit `any` parameter) 4,495, TS2339 2,015, TS7053 587,
  TS7005 445, TS18047 354; largest are `04` 922, `06` 833, `03c` 722, `03k` 621, `05` 589, `firmware_pin_usage.mjs` 525.

## Decision
1. Final target: **`strict: true` (including `noImplicitAny`, `strictNullChecks`) for the whole codebase**, 0 errors.
2. Type language: after ADR-0002 (esbuild), modules may become `.ts` (esbuild strips types; `tsc --noEmit` checks them).
   Until then types are written as JSDoc.
3. Executed with a **per-file strict ratchet**: the gate uses `strict: true`; the error count per file may only go down;
   files that are touched/added must have 0 strict errors; folders that already reach 0 become zero-tolerance.
4. Order: pure core `src/modules` first (strict zero tolerance), then files by error count, alongside the ADR-0002 migration.

## Consequences
- (+) `null`/`undefined` bugs and wrong data shapes are caught before running; refactors are safer.
- (−) Large workload (~10,500 errors) → several sessions; long JSDoc until `.ts` is available.
- (−) The typecheck baseline is replaced by a strict baseline (the number rises once at the switch, then only goes down).

## Rejected alternatives
- Stay lenient — weak guarantee.
- Strict for the core only (recommended by the agent) — the user chose the whole codebase.
- Move to TypeScript all at once without a ratchet — cannot be proven step by step.
