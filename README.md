# sap-mock

**SAP-backend contract-mock and contract-testing service — realistic, stateful fixtures for CPQ/CPS/S4/CRM so you can develop and test offline.**

**🌐 Live site: https://alextsvetkov.github.io/sap-mock/**

> ✅ **Status:** working core. A real, tested implementation of the core capability runs offline (no live SAP Commerce instance needed); unit tests pass in CI. Not yet a production product — see [Roadmap](#roadmap) for what would make it one.

**Stack:** Node 20 + TypeScript.

---

## The problem

Every project rebuilds mocks for the SAP backend landscape (CPQ, CPS, S/4, CRM, C4C, MDG) and has no contract testing across the OCC ↔ microservice ↔ lambda ↔ SAP boundaries. WireMock/Pact are generic; the value is the curated SAP fixtures nobody wants to rebuild.

## The solution

A **library of SAP-backend mock templates** (stateful, realistic fixtures per system) plus a **contract-testing framework** that validates the boundaries in CI, driven from OpenAPI/AsyncAPI specs.

See the [project site](https://alextsvetkov.github.io/sap-mock/) for the full benefits narrative.

## Design principles

1. **Curated fixtures are the asset** — Realistic, stateful SAP responses out of the box — not blank stubs.
2. **Offline-first development** — Run the whole mesh with no backend connectivity.
3. **Contracts in CI** — Validate every integration boundary against its spec on every build.
4. **Spec-driven** — Mocks and contract tests derive from the same OpenAPI/AsyncAPI source.

## Core abstraction

`MockServer` — Serves curated, stateful SAP-backend fixtures and records interactions for contract verification.

## Features

| Capability | Description |
|------------|-------------|
| `Mock packs` | Stateful CPQ/CPS/S4/CRM fixtures. |
| `Mock server` | Serve fixtures with scenario state. |
| `Contract broker` | Pact-style boundary verification. |
| `CI runners` | Fail builds on contract breaks. |

## Quick start

```bash
npm install
npm run build
npm test
```

## Roadmap

- [x] Implement the core capability with real logic + unit tests.
- [ ] Broaden coverage (more rules/edge cases) beyond the first working version.
- [ ] Wire against a live SAP Commerce / BTP environment.
- [ ] Publish artifacts and usage docs.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Conventional commits; generated code stays out of version control.

## License

[MIT](./LICENSE) © 2026 Aliaksandr Tsviatkou

## Honest assessment

> From the v2 self-critical analysis. Scores use **Gap · Value · Moat · Time-to-revenue · Risk** (for Risk, **higher = safer**). Prior art is named deliberately — "no competitor" is almost never true.

**Scores:** Gap 3 · Value 3 · Moat 3 · TTR 3 · Risk 3

- **Prior art / competition.** WireMock / Pact / Microcks are generic. The asset is curated SAP fixtures.
- **True differentiator.** The curated (synthetic) SAP-backend fixture library + contract testing across boundaries.
- **Kill criterion.** If teams keep hand-rolling WireMock stubs, the fixture library isn't compelling enough.
- **Verdict.** **OSS + fixtures.** Keep all fixtures synthetic/generic — never customer or internal payloads.

See the full landscape, go-to-market and the **IP / conflict-of-interest** discussion in [sap-commerce-general-ideas-for-startup.md](https://github.com/AlexTsvetkov/sap-commerce-ideas-for-projects/blob/main/ideas-for-startup/sap-commerce-general-ideas-for-startup.md).

---

*Part of a backend tooling suite for SAP Commerce Cloud. See [`commerce-mcp`](https://github.com/AlexTsvetkov/commerce-mcp) for the AI-native flagship.*
