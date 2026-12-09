# Architecture Decision Records (ADR) — SimIDE

One file per **binding** architecture decision (Nygard format: Status · Context · Decision · Consequences · Alternatives).
An ADR is not edited after `Accepted`; a new decision that changes it = a new ADR with `Supersedes ADR-NNNN`.
Change history and old rationale move here, not to the anti-regression list (FND-15).

| ADR | Title | Status | Roadmap |
| :--- | :--- | :--- | :--- |
| [0001](0001-git-github-source-of-truth.md) | Private Git + GitHub as the source of truth, Drive as a mirror | Accepted (5 Dec 2026), amended 9 Dec 2026: public remote (P183) | FND-A1, FND-1 |
| [0002](0002-esbuild-full-es-modules.md) | esbuild + ES modules for the entire codebase (single migration) | Accepted (5 Dec 2026) | FND-A2 |
| [0003](0003-strict-types-everywhere.md) | Strict types across the entire codebase | Accepted (5 Dec 2026) | FND-A3 |
| [0004](0004-project-data-schema-migrations.md) | Project data: migrations mandatory during pre-final, format 1.0 later | Accepted (5 Dec 2026) | FND-A4 |

"Foundation complete" checklist: [`docs/FOUNDATION_CHECKLIST.md`](../FOUNDATION_CHECKLIST.md).
Template for a new ADR: copy the structure of 0001, use the next number, add a row to this table.
