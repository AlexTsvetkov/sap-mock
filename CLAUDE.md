# CLAUDE.md

Guidance for Claude Code (and other AI agents) working in this repository.

## What this project is

**sap-mock** — SAP-backend contract-mock and contract-testing service — realistic, stateful fixtures for CPQ/CPS/S4/CRM so you can develop and test offline.

Every project rebuilds mocks for the SAP backend landscape (CPQ, CPS, S/4, CRM, C4C, MDG) and has no contract testing across the OCC ↔ microservice ↔ lambda ↔ SAP boundaries. WireMock/Pact are generic; the value is the curated SAP fixtures nobody wants to rebuild.

**Solution:** A **library of SAP-backend mock templates** (stateful, realistic fixtures per system) plus a **contract-testing framework** that validates the boundaries in CI, driven from OpenAPI/AsyncAPI specs.

> Status: early scaffold. The core abstraction, a starter implementation and tests are real; most capabilities are documented intent, not yet built. Do not claim features exist that aren't in the code.

## Stack

Node 20 + TypeScript (strict), Vitest, ESLint.

## Project layout

- `src/**` — production code (core abstraction: `MockServer` in `src/index.ts`).
- `test/**` — Vitest tests.
- `package.json`, `tsconfig.json` — build config.
- `docs/` — GitHub Pages site (`index.html`, `.nojekyll`). Served at https://alextsvetkov.github.io/sap-mock/.
- `.github/workflows/ci.yml` — CI (build + test on push/PR).

## Common commands

```bash
npm install
npm run build
npm test
npm run typecheck
```

## Conventions

- Strict TypeScript; no `any` without justification.
- Model new concepts as types/interfaces first; keep `MockServer` swappable.
- ESM modules; `.js` extensions in relative imports (NodeNext).
- **Conventional commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`).
- Generated code (if any) stays out of version control.
- Keep `README.md`, `docs/index.html` and this file in sync when the scope changes.

## Working agreements for agents

- This is part of a **suite of SAP Commerce backend tools**; keep terminology consistent with the sibling repos (e.g. `commerce-mcp`, `flow-context`).
- When adding real behaviour, update the Roadmap in `README.md` and add tests in the same PR.
- Don't introduce a live-backend dependency into the default build — keep the scaffold green on a clean checkout.
- If you change the public contract, reflect it in the docs site and the README capability table.
