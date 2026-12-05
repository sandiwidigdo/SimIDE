---
name: clean-code
description: Hard clean-code rules as applied by top-tier software teams, as one entry point — measurable limits (cognitive complexity ≤ 15, nesting ≤ 4, parameters ≤ 5, > 80 lines a hint, > 300 lines forbidden), one responsibility per function, split by nameable concept, dependency direction core → UI → I/O, behaviour tests over source-text checks, coverage ratchet, refactors only with old-vs-new equivalence proof, and a ratchet so findings only go down. Use before writing or reviewing any code, before refactoring or splitting functions, when setting up lint/type/test gates, or when asked whether code follows clean-code best practice. Points to the detailed how-to skills instead of copying them.
---
# Clean code — hard rules (top-tier team benchmark)

Single door for clean-code rules. The rules live HERE only; the how-to details live in the skills referenced below.
Proven in SimIDE P149–P151 (8 pure-core modules brought to zero findings, behaviour identical over ~400,000 old-vs-new
cases). Items marked *(recommended)* are standard practice not yet verified in that project.

## When to Use
- Writing new code, reviewing a change, or planning a refactor in any language.
- Setting up or tightening lint / type / test gates on a codebase.
- Someone asks "is this clean code?" or "does this follow best practice?".

## Hard rules (gate — a change that breaks one is not done)
1. **Measure understandability, not length.** Per function: Cognitive Complexity (SonarSource) ≤ 15, nesting depth ≤ 4,
   parameters ≤ 5. More than 80 lines is a *hint* to look again, never a gate on its own; more than 300 lines is forbidden.
2. **One responsibility per function.** If you need "and" to describe it, split it.
3. **Split by concept you can name** (`findDePins`, `createPageNumberer`, `validatePins`), with explicit inputs and a
   returned result. Forbidden: mechanical splits — context bags with many fields, `…More` / `…Part2` helpers, shims
   `a0…a10`, helpers that need > 5 caller locals. A cohesive long function beats an unreadable split: revert such splits.
4. **Dependency direction core → UI → I/O.** Pure core (parsing, rules, calculations) imports nothing from the UI and
   touches no DOM, storage, network or globals; enforce it with a lint rule at zero tolerance.
5. **Shared mutable state becomes one named object** with intent-named methods (`createUsageTracker().addUse/use/defer`,
   `createConnectivity()`), not counters and sets closed over by many lambdas.
6. **Branch tables over if/switch ladders** when the branches are kinds of the same thing: ordered resolver lists
   `(model, input, request) => result | null`, `Map` of handlers. Never index a plain object with user text (prototype keys).
7. **Refactor only with proof.** Unit tests plus a differential old-vs-new harness over real inputs and random /
   mutated inputs; 0 differences. Keep evaluation order where results are memoised and key order where objects are
   serialised. Draw each random value once and feed it to both sides.
8. **Ratchet every metric.** Lint findings, type errors, source-text QA pins and coverage have a stored baseline that may
   only improve; some rules (undefined names, unused variables, const reassignment, core-layer globals) are never accepted at all.
9. **Behaviour tests, not source-text checks.** A check that greps source for a snippet breaks on harmless refactors and
   passes when behaviour is broken; new checks test behaviour (unit, integration, runtime suite).
10. **No big-bang rewrites** (strangler fig): fix a file to the rules when you touch it; leave the rest to the ratchet.
11. **QA gate green before "done"**, and new behaviour comes with a test.

## Test & coverage rules (ratchet verified in SimIDE P154)
- Measure line AND branch coverage offline: JS/Node built-in V8 coverage (`NODE_V8_COVERAGE`, how-to in
  `legacy-js-lint-typecheck-ratchet` Step 7), `c8` or `node --test --experimental-test-coverage`; Python `coverage.py` (`coverage run --branch`). Install tools outside cloud-synced folders.
- Store a per-module baseline; coverage of a module may not drop. New or changed pure-core code: ≥ 80 % branch coverage.
- Do not chase 100 %: UI glue is covered by runtime/behaviour suites, not unit tests. Never write assertion-free tests
  to raise the number.
- Every bug fix adds a test that failed before the fix. Optional next level: mutation testing (e.g. Stryker, mutmut) on
  the pure core to check that tests actually detect changes.

## Review checklist
- [ ] Each changed function within limits (complexity / nesting / params); names say what, not how.
- [ ] No new globals, no core → UI/I/O import, no dead code or unused variables.
- [ ] Refactor: equivalence proof attached (cases, 0 differences); behaviour: test added.
- [ ] Baselines lowered when counts fell; nothing added to a zero-tolerance rule.

## Detailed how-to (referenced skills)
- `legacy-js-lint-typecheck-ratchet` — install ESLint / tsc --checkJs / ruff, ratchet baseline, the local
  cognitive-complexity rule, mechanical-split tooling and ES-module migration.
- `webapp-runtime-qa-harness` — behaviour/runtime test suites replacing source-text checks.
- `offline-modular-webapp-bundler` — modular sources, single-file bundle, drift checks.
- `scoped-qa-doc-pipeline-hygiene` — fast scoped QA runs, document and folder hygiene.
- `release-rollback-and-doc-gates` — release manifest and documentation gates.
- `capture-learnings-as-skills` — store newly proven clean-code lessons back here.

## Lessons (verified)
- Giant analyser function → named passes that return results (`preprocess` → `scanStructure` → `buildSymbols`) building
  one documented model object; later steps take the model as first argument.
- Repeated `try { x = f() } catch { x = d }` → `safeCall(f, d)`; duplicated validation → one shared normaliser.
- Accumulators across nested callbacks → helpers return `{ value, hits }` and the caller sums.
- Parser proof: mutate real input files (delete / duplicate / insert snippets, renumber literals) and compare old vs new
  over every configuration.
- A measured slowdown near a timing threshold must be re-measured old vs new under the same conditions before
  blaming the refactor (machine noise produced ±1 ms).
- Type-clean core without TypeScript files (`tsc --checkJs`): type literal row tables as JSDoc tuples
  (`Array<[string, number, {bold?: boolean}]>`), give heterogeneous item lists one typedef with an index signature,
  declare a `let` built in branches with its full shape, and write boolean arithmetic as `Number(a) - Number(b)`; then
  make the core folder zero-tolerance in the type gate so it stays clean.
